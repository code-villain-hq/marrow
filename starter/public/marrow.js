// Marrow's page script: it fetches the lazy parts of a page (marrow.lazy) and,
// with `r.instant_navigation()`, swaps pages in for links and forms. Without it
// lazy parts keep their fallback and every link and form works as usual.
// Nothing here is trusted by the server.
(() => {
  if (window.marrowLoaded) return;
  window.marrowLoaded = true;

  // --- Lazy parts -------------------------------------------------------------

  const places = () => Array.from(document.querySelectorAll('[data-part]'));
  const signedIn = () => document.cookie.split('; ').includes('marrow_signed_in=1');
  const fallbacks = new WeakMap();
  let round = 0;

  function fill(place) {
    for (const source of place.querySelectorAll('[data-fill]')) {
      const name = CSS.escape(source.dataset.fill);
      for (const slot of document.querySelectorAll(`[data-slot="${name}"]`)) {
        slot.replaceChildren(...source.cloneNode(true).childNodes);
      }
      source.remove();
    }
  }

  async function load() {
    const mine = ++round;
    for (const place of places()) if (!fallbacks.has(place)) fallbacks.set(place, place.innerHTML);
    // One at a time: a guest's first part makes the session the next one uses.
    for (const place of places()) {
      const url = place.dataset.part;
      if (!url.startsWith('/') || url.startsWith('//')) continue;
      if (!place.hasAttribute('data-guests') && !signedIn()) continue;
      try {
        const response = await fetch(url, { credentials: 'same-origin', headers: { 'Marrow-Part': '1' } });
        const type = response.headers.get('content-type') || '';
        if (mine !== round) return;
        if (response.status !== 200 || response.redirected || !type.startsWith('text/html')) continue;
        const markup = await response.text();
        if (mine !== round) return;
        place.innerHTML = markup;
        fill(place);
        place.dispatchEvent(new CustomEvent('marrow:part', { bubbles: true }));
      } catch {
        // The fallback stays.
      }
    }
  }

  // Back from the browser's memory, perhaps after signing out: start again.
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    for (const slot of document.querySelectorAll('[data-slot]')) slot.replaceChildren();
    for (const place of places()) place.innerHTML = fallbacks.get(place) ?? '';
    load();
  });

  const needs = root => root.querySelector('meta[name="marrow-navigate"]')?.content;

  // --- Without instant navigation ---------------------------------------------

  if (needs(document) === undefined) {
    // A link to one of the public pages the server listed is fetched as soon
    // as it is pointed at.
    const listed = document.querySelector('meta[name="marrow-prefetch"]')?.content.split(' ') ?? [];
    const fetched = new Set();
    const ahead = event => {
      const path = event.target.closest?.('a[href]')?.getAttribute('href');
      if (!path || !listed.includes(path) || fetched.has(path)) return;
      fetched.add(path);
      const hint = document.createElement('link');
      hint.rel = 'prefetch';
      hint.href = path;
      document.head.append(hint);
    };
    addEventListener('pointerover', ahead, { passive: true });
    addEventListener('touchstart', ahead, { passive: true });
    load();
    return;
  }

  // --- Fetching ahead ---------------------------------------------------------

  // Pages fetched ahead are held here only, for a few seconds, and are dropped
  // by any write, in this tab or another.
  const FRESH_MS = 10000;
  const ahead = new Map();
  const forget = () => ahead.clear();
  const wrote = () => {
    forget();
    try { localStorage.setItem('marrow:wrote', String(Date.now())); } catch { /* no storage */ }
  };
  addEventListener('storage', event => { if (event.key === 'marrow:wrote') forget(); });
  addEventListener('submit', forget, true);

  const reads = method => ['GET', 'HEAD', 'OPTIONS'].includes(String(method || 'GET').toUpperCase());
  const plainFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (reads(init?.method ?? input?.method)) return plainFetch(input, init);
    wrote();
    return plainFetch(input, init).finally(wrote);
  };
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, ...rest) {
    if (!reads(method)) {
      wrote();
      this.addEventListener('loadend', wrote);
    }
    return open.call(this, method, ...rest);
  };

  async function ask(url, init = {}, early = false) {
    const headers = { Accept: 'text/html,application/xhtml+xml', 'Marrow-Navigate': needs(document) ?? '' };
    if (early) headers['Marrow-Prefetch'] = '1';
    const response = await plainFetch(url, { credentials: 'same-origin', ...init, headers });
    const type = response.headers.get('content-type') || '';
    const file = /^\s*attachment/i.test(response.headers.get('content-disposition') || '');
    const markup = !file && type.startsWith('text/html') ? await response.text() : null;
    return { response, markup, file, asked: url };
  }

  const key = url => url.pathname + url.search;
  // The address of the page shown.
  let shown = location.pathname + location.search;

  function early(url) {
    const at = key(url);
    const held = ahead.get(at);
    if (at === shown || (held && Date.now() - held.at < FRESH_MS) || navigator.connection?.saveData) return;
    const stop = new AbortController();
    const page = ask(url, { signal: stop.signal }, true).then(found => {
      const { response, markup } = found;
      // A redirect or a refusal is asked for again, when it is wanted.
      if (markup !== null && response.status === 200 && !response.redirected) return found;
      stop.abort();
      return null;
    }).catch(() => null);
    ahead.set(at, { page, at: Date.now() });
    if (ahead.size > 10) ahead.delete(ahead.keys().next().value);
  }

  async function takeEarly(url) {
    const held = ahead.get(key(url));
    ahead.delete(key(url));
    return held && Date.now() - held.at < FRESH_MS ? held.page : null;
  }

  // The address of a link this script follows, or null for the browser's own.
  function followed(link) {
    if (!link || link.closest('[data-no-navigate]') || link.hasAttribute('download')) return null;
    const target = link.getAttribute('target');
    const href = link.getAttribute('href');
    if ((target && target !== '_self') || typeof href !== 'string' || href.startsWith('#')) return null;
    const url = new URL(href, document.baseURI);
    if (url.origin !== location.origin) return null;
    // A name with an extension is a file.
    if (/\.[a-z0-9]{1,8}$/i.test(url.pathname)) return null;
    return url;
  }

  // Signed links do something when opened, and are never fetched ahead.
  const mayFetch = (link, url) => url && !link.closest('[data-no-prefetch]') &&
    !url.searchParams.has('signature') && url.pathname !== '/logout';

  let hover = 0;
  const point = event => {
    const link = event.target.closest?.('a[href]');
    const url = link && followed(link);
    clearTimeout(hover);
    if (!mayFetch(link, url)) return;
    // A pointer only passing over asks for nothing.
    if (event.type === 'pointerover') hover = setTimeout(early, 65, url);
    else early(url);
  };
  addEventListener('pointerover', point, { passive: true });
  addEventListener('pointerout', () => clearTimeout(hover), { passive: true });
  addEventListener('focusin', point);
  addEventListener('touchstart', point, { passive: true });

  // --- Showing a page ---------------------------------------------------------

  const emit = (name, detail = {}, cancelable = false) =>
    document.dispatchEvent(new CustomEvent(`marrow:${name}`, { detail, cancelable }));

  let turn = 0;
  let stopping = null;
  const ran = new Set(Array.from(document.scripts, script => script.getAttribute('src')));
  const own = new WeakSet(document.head.children);

  // Says the new page's title to a screen reader.
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  Object.assign(status.style, { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' });
  document.body.append(status);

  const bar = document.createElement('div');
  bar.setAttribute('aria-hidden', 'true');
  Object.assign(bar.style, { position: 'fixed', top: '0', left: '0', height: '2px', width: '0', background: '#3b82f6', zIndex: '2147483647', transition: 'width 8s cubic-bezier(.1,.8,.2,1)' });
  let waiting = 0;
  function busy(on) {
    clearTimeout(waiting);
    bar.remove();
    bar.style.width = '0';
    if (!on) return;
    waiting = setTimeout(() => {
      document.documentElement.append(bar);
      bar.getBoundingClientRect();
      bar.style.width = '90%';
    }, 150);
  }

  // Loads the document itself. Going back, the address is already there.
  function leave(url, how) {
    if (how.back) location.reload();
    else location.assign(url);
  }

  const savePlace = () => history.replaceState({ ...history.state, marrow: { x: scrollX, y: scrollY } }, '');
  let saving = 0;
  addEventListener('scroll', () => {
    clearTimeout(saving);
    saving = setTimeout(savePlace, 120);
  }, { passive: true });
  // The browser restores the scrolling of a document it loads itself.
  addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; });

  // Whether the script or stylesheet of a new page is another version of one
  // already here, as after a deploy.
  function outdated(next) {
    const versions = root => new Map(Array.from(root.querySelectorAll('link[rel="stylesheet"][href], script[src]'), tag => {
      const url = new URL(tag.getAttribute('href') ?? tag.getAttribute('src'), location.href);
      return [url.origin + url.pathname, url.search];
    }));
    const have = versions(document);
    return Array.from(versions(next)).some(([path, version]) => version && have.get(path) && have.get(path) !== version);
  }

  // Adds what the new head has and this one lacks, waits for new stylesheets,
  // and gives what takes the rest away.
  async function headFor(next) {
    const have = Array.from(document.head.children);
    const loading = [];
    const kept = new Set();
    let after = null;
    for (const wanted of Array.from(next.head.children)) {
      if (wanted.tagName === 'SCRIPT' || wanted.tagName === 'NOSCRIPT') continue;
      let tag = have.find(old => !kept.has(old) && old.outerHTML === wanted.outerHTML);
      if (!tag) {
        tag = document.importNode(wanted, true);
        if (tag.matches('link[rel="stylesheet"]')) {
          loading.push(new Promise(done => {
            tag.onload = tag.onerror = done;
            setTimeout(done, 3000);
          }));
        }
        if (after) after.after(tag);
        else document.head.prepend(tag);
        own.add(tag);
      }
      kept.add(tag);
      after = tag;
    }
    await Promise.all(loading);
    // What scripts added to the head stays.
    return () => {
      for (const tag of have) if (own.has(tag) && !kept.has(tag) && tag.tagName !== 'SCRIPT') tag.remove();
    };
  }

  // Scripts of a swapped page do not run by themselves. Those in the body run
  // on every visit, unless marked data-navigate-once; those in the head once.
  function run(script, inHead) {
    const type = (script.getAttribute('type') || '').toLowerCase();
    if (type && type !== 'module' && type !== 'text/javascript') return;
    const src = script.getAttribute('src');
    if (src !== null) {
      const once = inHead || script.hasAttribute('data-navigate-once') || src.split('?')[0] === '/marrow.js';
      if (once && ran.has(src)) return;
      ran.add(src);
    }
    const again = document.createElement('script');
    for (const { name, value } of script.attributes) again.setAttribute(name, value);
    again.async = false;
    again.textContent = script.textContent;
    if (inHead) document.head.append(again);
    else script.replaceWith(again);
  }

  async function show(next, mine) {
    const dropOld = await headFor(next);
    if (mine !== turn) return false;
    emit('navigating');
    dropOld();
    for (const name of ['lang', 'dir']) {
      const value = next.documentElement.getAttribute(name);
      if (value === null) document.documentElement.removeAttribute(name);
      else document.documentElement.setAttribute(name, value);
    }
    next.body.querySelectorAll('noscript').forEach(tag => tag.remove());
    const scripts = Array.from(next.body.querySelectorAll('script'));
    document.body.replaceWith(document.adoptNode(next.body));
    for (const script of next.head.querySelectorAll('script[src]')) run(script, true);
    for (const script of scripts) run(script, false);
    document.body.append(status);
    return true;
  }

  function settle(url, how) {
    const body = document.body;
    const focus = body.querySelector('[autofocus]') || (how.sent && body.querySelector('[aria-invalid="true"]')) ||
      body.querySelector('main') || body.querySelector('h1') || body;
    if (!focus.matches('a[href], button, input, select, textarea, [tabindex]')) focus.setAttribute('tabindex', '-1');
    focus.focus({ preventScroll: true });
    const anchor = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (how.place) scrollTo({ left: how.place.x, top: how.place.y, behavior: 'instant' });
    else if (anchor) anchor.scrollIntoView({ behavior: 'instant' });
    else scrollTo({ left: 0, top: 0, behavior: 'instant' });
    status.textContent = '';
    setTimeout(() => { status.textContent = document.title; }, 100);
  }

  // Does with an answer what the browser would. `how.sent` is a form's post,
  // which is never sent a second time.
  async function answer(found, how, mine) {
    const { response, markup, file, asked } = found;
    const elsewhere = response.headers.get('marrow-location');
    if (elsewhere) return location.assign(elsewhere);
    const url = new URL(response.url || asked, location.href);
    if (!response.redirected) url.hash = new URL(asked, location.href).hash;
    if (response.headers.get('marrow-reload')) return leave(url, how);
    if (response.status === 204) return;
    // Whether asking for `url` again does no harm.
    const again = !how.sent || response.redirected;
    if (file) {
      if (!how.sent) return leave(url, how);
      const name = /filename="?([^";]+)/i.exec(response.headers.get('content-disposition'))?.[1];
      const save = document.createElement('a');
      save.href = URL.createObjectURL(await response.blob());
      save.download = name || '';
      save.click();
      setTimeout(() => URL.revokeObjectURL(save.href), 60000);
      return;
    }
    if (markup === null) {
      if (again) return leave(url, how);
      const text = document.createElement('pre');
      text.textContent = await response.text();
      document.body.replaceChildren(text);
      return;
    }
    const next = new DOMParser().parseFromString(markup, 'text/html');
    const islands = next.querySelector('link[data-island-module]') || document.querySelector('link[data-island-module]');
    // What a swap cannot do, a new document does.
    if (again && (needs(next) !== needs(document) || outdated(next) || (islands && !window.marrowIslands))) {
      return leave(url, how);
    }
    savePlace();
    if (!await show(next, mine)) return;
    // A page a post was answered with keeps the address of the form's page.
    if (again) {
      history.scrollRestoration = 'manual';
      if (!how.back) history[key(url) === shown ? 'replaceState' : 'pushState']({ marrow: { x: 0, y: 0 } }, '', url);
      // Going back was redirected, as after signing out.
      else if (response.redirected) history.replaceState(history.state, '', url);
      shown = key(url);
    }
    settle(url, how);
    load();
    emit('navigated', { url: url.href });
  }

  async function visit(address, how = {}) {
    const url = new URL(address, document.baseURI);
    if (url.origin !== location.origin) return location.assign(url);
    if (!emit('navigate', { url: url.href }, true)) return;
    const mine = ++turn;
    stopping?.abort();
    stopping = new AbortController();
    clearTimeout(hover);
    busy(true);
    try {
      let found = how.back ? null : await takeEarly(url);
      if (!found) found = await ask(url, { signal: stopping.signal });
      if (mine !== turn) return;
      found.asked = url;
      await answer(found, how, mine);
    } catch (error) {
      if (mine !== turn) return;
      console.error(error);
      leave(url, how);
    } finally {
      if (mine === turn) busy(false);
    }
  }

  addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.isContentEditable) return;
    const url = followed(link);
    // A link to a place on this page scrolls, as always.
    if (!url || (url.hash && key(url) === shown)) return;
    event.preventDefault();
    savePlace();
    visit(url);
  });

  addEventListener('popstate', event => {
    const here = location.pathname + location.search;
    const place = event.state?.marrow;
    if (here === shown) {
      if (place) scrollTo({ left: place.x, top: place.y, behavior: 'instant' });
      return;
    }
    // Asked for again, so nothing from before a sign-out is shown.
    visit(location.href, { back: true, place });
  });

  // --- Forms ------------------------------------------------------------------

  // The fields as a browser posts them: line breaks as CRLF, a file by name.
  function fields(data) {
    const query = new URLSearchParams();
    for (const [name, value] of data) {
      query.append(name, typeof value === 'string' ? value.replace(/\r?\n/g, '\r\n') : value.name);
    }
    return query;
  }

  async function post(form, button, url, body) {
    if (form.getAttribute('aria-busy') === 'true') return;
    const mine = ++turn;
    stopping?.abort();
    form.setAttribute('aria-busy', 'true');
    form.querySelectorAll('[data-marrow-failed]').forEach(note => note.remove());
    const held = button && !button.disabled;
    if (held) button.disabled = true;
    busy(true);
    wrote();
    try {
      const found = await ask(url, { method: 'POST', body });
      wrote();
      if (mine === turn) await answer(found, { sent: true }, mine);
    } catch (error) {
      console.error(error);
      // Perhaps the server got it: sending again is for the visitor to choose.
      if (mine !== turn || !emit('error', { url: url.href }, true)) return;
      const note = document.createElement('p');
      note.setAttribute('role', 'alert');
      note.setAttribute('data-marrow-failed', '');
      note.textContent = 'No answer from the server. Check whether it was saved before sending again.';
      form.prepend(note);
    } finally {
      if (mine === turn) busy(false);
      form.removeAttribute('aria-busy');
      if (held) button.disabled = false;
    }
  }

  // After the page's own handlers, which may have dealt with it.
  addEventListener('submit', event => {
    const form = event.target;
    const button = event.submitter;
    if (event.defaultPrevented || form.closest('[data-no-navigate]') || button?.closest('[data-no-navigate]')) return;
    const attr = name => button?.getAttribute(`form${name}`) ?? form.getAttribute(name);
    const method = (attr('method') || 'get').toLowerCase();
    const target = attr('target');
    if ((method !== 'get' && method !== 'post') || (target && target !== '_self')) return;
    const url = new URL(attr('action') || location.href, document.baseURI);
    if (url.origin !== location.origin) return;
    const data = new FormData(form, button);
    event.preventDefault();
    if (method === 'get') {
      url.search = fields(data).toString();
      savePlace();
      visit(url);
    } else {
      post(form, button, url, attr('enctype') === 'multipart/form-data' ? data : fields(data));
    }
  });

  window.Marrow = Object.assign(window.Marrow || {}, { visit: url => visit(url), forget });
  history.replaceState({ ...history.state, marrow: { x: scrollX, y: scrollY } }, '');
  load();
})();
