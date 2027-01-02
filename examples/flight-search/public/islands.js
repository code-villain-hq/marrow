// Loads each island's WebAssembly module and drives its places. What an island
// does is in the island; this only carries things in and out of it.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
let token;

// Makes `old`'s children look like `next`'s, keeping every node it can. An
// element with `data-key` or `id` is followed to its new place; the others are
// matched in order. `moved` holds every `data-key` element of the island, so
// that one that goes to another list is followed too.
function morph(old, next, moved) {
  const key = node => node.nodeType === 1 ? node.getAttribute('data-key') || node.id : '';
  const keyed = new Map(), rest = [];
  for (const node of old.childNodes) {
    if (key(node)) keyed.set(`${node.nodeName} ${key(node)}`, node);
    else rest.push(node);
  }
  // Listed now: a new node leaves `next` as it goes in.
  const wanted = [...next.childNodes];
  wanted.forEach((to, i) => {
    let from;
    if (key(to)) {
      const name = `${to.nodeName} ${key(to)}`;
      from = keyed.get(name);
      keyed.delete(name);
      if (!from && moved?.get(name) && !moved.get(name).contains(old)) from = moved.get(name);
      moved?.delete(name);
    } else {
      const at = rest.findIndex(node => node.nodeName === to.nodeName);
      if (at >= 0) from = rest.splice(at, 1)[0];
    }
    if (from) update(from, to, moved);
    else {
      from = to;
      remember(to);
    }
    const there = old.childNodes[i] || null;
    if (there === from) return;
    // `moveBefore` keeps focus and scroll where the browser has it.
    if (old.moveBefore && from.parentNode === old) old.moveBefore(from, there);
    else old.insertBefore(from, there);
  });
  while (old.childNodes.length > wanted.length) old.lastChild.remove();
}

// What the last render said of each `<details>` and `<dialog>`, to tell it
// from what the visitor did since.
function remember(root) {
  if (root.nodeType !== 1) return;
  for (const node of [root, ...root.querySelectorAll('details, dialog')]) node.marrowOpen = node.hasAttribute('open');
}

// A control keeps what the visitor made of it until a render says something
// else than the render before. One without `data-msg`, which the island never
// hears of, also keeps it while the visitor is in it.
function update(from, to, moved) {
  if (from.nodeType !== 1) {
    if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
    return;
  }
  const control = /^(INPUT|TEXTAREA|SELECT)$/.test(from.nodeName) && from.type !== 'file';
  const toggle = from.type === 'checkbox' || from.type === 'radio';
  const select = from.nodeName === 'SELECT';
  const rendered = node => select ? JSON.stringify([...node.options].filter(o => o.defaultSelected).map(o => o.value))
    : toggle ? node.defaultChecked : node.defaultValue;
  const shown = node => select ? JSON.stringify([...node.selectedOptions].map(o => o.value))
    : toggle ? node.checked : node.value;
  const set = (node, value) => {
    if (select) {
      const chosen = JSON.parse(value);
      for (const option of node.options) option.selected = chosen.includes(option.value);
      if (!chosen.length && !node.multiple && node.options.length) node.selectedIndex = 0;
    } else if (toggle) node.checked = value;
    else if (node.value !== value) node.value = value;
  };
  let before, live, after;
  if (control) {
    [before, live] = [rendered(from), shown(from)];
    // As a browser would show `to`: with no `selected`, the first option.
    after = select && rendered(to) === '[]' ? shown(to) : rendered(to);
    if (select && before === '[]') before = JSON.stringify([...from.options].slice(0, from.multiple ? 0 : 1).map(o => o.value));
  }
  const opened = from.nodeName === 'DETAILS' || from.nodeName === 'DIALOG';
  const open = from.hasAttribute('open');
  for (const a of [...from.attributes]) if (!to.hasAttribute(a.name)) from.removeAttribute(a.name);
  for (const a of to.attributes) if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value);
  if (opened) {
    const wanted = to.hasAttribute('open');
    from.toggleAttribute('open', wanted === from.marrowOpen ? open : wanted);
    from.marrowOpen = wanted;
  }
  morph(from, to, moved);
  if (control) {
    const mine = from === document.activeElement && !from.dataset.msg && live !== before;
    set(from, after === before || mine ? live : after);
  }
}

// `morph`, with the focus and caret put back where a move took them.
function patch(element, next) {
  const held = document.activeElement;
  const inside = held && element !== held && element.contains(held);
  let caret;
  try { if (inside && held.selectionStart !== null) caret = [held.selectionStart, held.selectionEnd, held.selectionDirection]; } catch {}
  const moved = new Map();
  for (const node of element.querySelectorAll('[data-key]')) moved.set(`${node.nodeName} ${node.getAttribute('data-key')}`, node);
  morph(element, next, moved);
  if (inside && held.isConnected && document.activeElement !== held) {
    held.focus({ preventScroll: true });
    try { if (caret) held.setSelectionRange(...caret); } catch {}
  }
}

async function csrf(fresh) {
  if (!token || fresh) {
    const response = await fetch('/_token', { credentials: 'same-origin' });
    token = response.ok ? await response.text() : '';
  }
  return token;
}

// A request to this site only. Flags: 1 leaves the CSRF token out, for a route
// `without_csrf`; 2 lets the request outlive the page.
async function request(flags, method, path, body, signal) {
  if (new URL(path, location.origin).origin !== location.origin) return [0, ''];
  const writes = method !== 'GET' && method !== 'HEAD';
  const once = async fresh => {
    const headers = { Accept: 'application/json' };
    if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
    if (writes && !(flags & 1)) headers['X-CSRF-Token'] = await csrf(fresh);
    return fetch(path, { method, headers, body: body || undefined, credentials: 'same-origin', keepalive: !!(flags & 2), signal });
  };
  try {
    let response = await once(false);
    // The token changes at sign-in and sign-out. A refused write was not done.
    if (response.status === 403 && writes && !(flags & 1)) response = await once(true);
    return [response.status, await response.text()];
  } catch {
    return [0, ''];
  }
}

// Each module is compiled once; every page shown gets its own instance.
const compiled = new Map();
function compile(url) {
  if (!compiled.has(url)) {
    compiled.set(url, fetch(url).then(response => response.arrayBuffer()).then(bytes => WebAssembly.compile(bytes)));
  }
  return compiled.get(url);
}

// Places with a change the server has not answered. Leaving the page asks first.
const unsaved = new Set();
addEventListener('beforeunload', event => { if (unsaved.size) event.preventDefault(); });

// Optimistic changes. The island shows one at once; it is then sent to the
// server, whose state (`data-resync`) stays the truth. Each place has one
// request out at a time: the server gets changes in the order they were made,
// and the state is only taken while none waits, so that an older one never
// covers a newer change.
function lane(place, id, { receive, together }, signal) {
  const path = place.element.dataset.resync;
  const waiting = []; // changes not answered yet
  let taken = [];     // taken by the server since `state` was read
  let state = place.element.dataset.props;
  let stale = false, busy = false, again;
  const apply = ([to, body]) => receive(id, `change:${to}`, body);
  // A request that never ends would hold up those behind it.
  const limit = () => AbortSignal.timeout?.(20000);
  const send = async () => {
    const [to, body] = waiting[0];
    const [status, answer] = await request(0, 'POST', to, body, limit());
    stale = !!path;
    if (status >= 200 && status < 300) {
      taken.push(waiting.shift());
      receive(id, `reply:${status}:${to}`, answer);
    } else {
      // Later changes were made on top of this one: all of them are undone.
      // The last state, what was taken since, then why: drawn once.
      waiting.length = 0;
      together(id, () => {
        if (path) receive(id, `reply:200:${path}`, state);
        taken.forEach(apply);
        receive(id, `reply:${status}:${to}`, answer);
      });
    }
    if (!waiting.length) unsaved.delete(place);
  };
  const fetchState = async () => {
    stale = false;
    const [status, answer] = await request(1, 'GET', path, '', limit());
    if (status === 200) [state, taken] = [answer, []];
    // Changed meanwhile: what came is older than what is shown.
    if (waiting.length) stale = true;
    else {
      receive(id, `reply:${status}:${path}`, answer);
      if (status === 0) again = setTimeout(refresh, 3000);
    }
  };
  const pump = async () => {
    if (busy) return;
    busy = true;
    try {
      // Changes are still sent after another page took this one's place.
      while (waiting.length || (stale && !signal.aborted)) await (waiting.length ? send() : fetchState());
    } finally {
      busy = false;
    }
  };
  const refresh = () => {
    clearTimeout(again);
    if (!path) return;
    stale = true;
    pump();
  };
  signal.addEventListener('abort', () => clearTimeout(again));
  return {
    refresh,
    change(to, body) {
      waiting.push([to, body]);
      unsaved.add(place);
      apply([to, body]);
      pump();
    },
  };
}

async function load(url, places) {
  let wasm;
  const text = (at, length) => decoder.decode(new Uint8Array(wasm.memory.buffer, at >>> 0, length));
  // Lends `values` to the module for one call.
  const lend = (values, use) => {
    const lent = values.map(value => {
      const data = encoder.encode(value);
      const at = wasm.blood_alloc(data.length, 16) >>> 0;
      new Uint8Array(wasm.memory.buffer).set(data, at);
      return [at, data.length];
    });
    try { return use(...lent.flat()); } finally { lent.forEach(([at, n]) => wasm.blood_free(at, n)); }
  };
  const receive = (id, name, data) => {
    const place = places[id];
    if (place.handle && wasm.island_receive) lend([name, data], (...at) => wasm.island_receive(id, place.handle, ...at));
  };
  const draw = (id, html) => {
    const next = document.createElement('template');
    next.innerHTML = html;
    patch(places[id].element, next.content);
  };
  // Several calls into the island, of which only what it draws last is shown.
  let held;
  const together = (id, run) => {
    held = {};
    try { run(); } finally {
      const { html } = held;
      held = undefined;
      if (html !== undefined) draw(id, html);
    }
  };
  const env = {
    dom_patch: (id, at, length) => {
      if (held) held.html = text(at, length);
      else draw(id, text(at, length));
    },
    // Both run after the island's call has ended: they call into it again.
    dom_change: (id, ...at) => {
      const path = text(at[0], at[1]), body = text(at[2], at[3]);
      queueMicrotask(() => places[id].lane.change(path, body));
    },
    dom_refresh: id => queueMicrotask(() => places[id].lane.refresh()),
    dom_send: (id, flags, ...at) => {
      // Read now: the memory is only lent for this call.
      const method = text(at[0], at[1]), path = text(at[2], at[3]), body = text(at[4], at[5]);
      request(flags, method, path, body).then(([status, answer]) => receive(id, `reply:${status}:${path}`, answer));
    },
    dom_now: () => Date.now(),
  };
  wasm = (await WebAssembly.instantiate(await compile(url), { env })).exports;
  wasm.__wasm_call_ctors?.();
  return { wasm, lend, receive, together };
}

function mount(module, places, id, signal) {
  const { wasm, lend, receive } = module;
  const place = places[id];
  const element = place.element;
  place.lane = lane(place, id, module, signal);
  place.handle = lend([element.dataset.props], (...at) => wasm.island_mount(id, ...at));
  if (!place.handle) return;
  const send = (target, value, msg = target.dataset.msg) => {
    if (place.handle && wasm.island_event) lend([value], (...at) => wasm.island_event(id, place.handle, Number(msg), ...at));
  };
  remember(element);
  const control = target => /^(INPUT|TEXTAREA|SELECT)$/.test(target.nodeName);
  const value = target => target.type === 'checkbox' ? String(target.checked) : target.value;
  // Anything typed while the module was loading.
  for (const target of element.querySelectorAll('[data-msg]')) {
    if (control(target) && target.value !== target.defaultValue) send(target, value(target));
  }
  element.addEventListener('input', event => {
    if (event.target.dataset.msg && control(event.target)) send(event.target, value(event.target));
  });
  element.addEventListener('click', event => {
    const target = event.target.closest('[data-msg]');
    if (!target || !element.contains(target) || control(target) || target.nodeName === 'FORM') return;
    if (target.nodeName === 'A') event.preventDefault();
    send(target, target.dataset.arg || '');
  });
  element.addEventListener('submit', event => {
    if (!event.target.dataset.msg) return;
    event.preventDefault();
    send(event.target, new URLSearchParams(new FormData(event.target, event.submitter)).toString());
  });

  // The nearest element inside the island matching `selector`. A drag can start
  // on text, which has no `closest`.
  const near = (node, selector) => {
    const found = (node.closest ? node : node.parentElement)?.closest(selector);
    return found && element.contains(found) ? found : null;
  };
  // Keys: `data-shortcuts="Alt+ArrowUp Delete"` with `data-onshortcut="n"`.
  element.addEventListener('keydown', event => {
    const target = near(event.target, '[data-onshortcut]');
    if (!target || event.isComposing) return;
    // Typing in a field and pressing a button inside are theirs.
    if (event.target !== target && event.target.matches('input, textarea, select, button, a, summary, [contenteditable]')) return;
    const key = (event.ctrlKey ? 'Ctrl+' : '') + (event.metaKey ? 'Meta+' : '') + (event.altKey ? 'Alt+' : '')
      + (event.shiftKey ? 'Shift+' : '') + (event.key === ' ' ? 'Space' : event.key);
    if (!(target.dataset.shortcuts || '').split(' ').includes(key)) return;
    event.preventDefault();
    send(target, JSON.stringify({ key, arg: target.dataset.arg || '' }), target.dataset.onshortcut);
  });
  // Drag and drop: `draggable="true" data-drag="x"` onto `data-drop="n"`.
  let dragged = null, marked = null;
  const line = document.createElement('div');
  line.className = 'marrow-drop-line';
  line.setAttribute('aria-hidden', 'true');
  const unmark = () => {
    line.remove();
    marked?.classList.remove('marrow-drop-into');
    marked = null;
  };
  const finish = () => {
    dragged = null;
    unmark();
    for (const node of element.querySelectorAll('.marrow-dragging')) node.classList.remove('marrow-dragging');
  };
  // The drop zones right under `root`, not those inside another one.
  const zonesIn = root => [...root.querySelectorAll('[data-drop]')].filter(zone => {
    const outer = zone.parentElement.closest('[data-drop]');
    return !outer || outer === root || !root.contains(outer);
  });
  const nearest = (zones, x, y) => {
    let found = null, far = Infinity;
    for (const zone of zones) {
      const box = zone.getBoundingClientRect();
      const away = Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));
      if (away < far) [found, far] = [zone, away];
    }
    return [found, far];
  };
  // Where a drop at the pointer goes: the zone under it, or one close by, so
  // that the gaps between items and just past the last one count too. A zone
  // that is not dragged itself, such as a column, passes it on to those inside.
  const aim = ({ target, clientX: x, clientY: y }) => {
    let zone = near(target, '[data-drop]');
    if (!zone) {
      const [close, far] = nearest(zonesIn(element), x, y);
      if (far > 32) return null;
      zone = close;
    }
    while (!zone.dataset.drag) {
      const inner = zonesIn(zone);
      if (!inner.length) break;
      zone = nearest(inner, x, y)[0];
    }
    const box = zone.getBoundingClientRect();
    const across = zone.dataset.axis === 'x';
    const after = across ? x > box.left + box.width / 2 : y > box.top + box.height / 2;
    return { zone, box, across, after };
  };
  // A line where the item will land, or a frame round a zone that holds none.
  const show = ({ zone, box, across, after }) => {
    if (!zone.dataset.drag) {
      if (marked !== zone) unmark();
      marked = zone;
      zone.classList.add('marrow-drop-into');
      return;
    }
    if (zone.dataset.drag === dragged) return unmark();
    marked?.classList.remove('marrow-drop-into');
    marked = null;
    const edge = across ? (after ? box.right : box.left) : (after ? box.bottom : box.top);
    // In the middle of the gap to the next item, where there is one.
    const next = after ? zone.nextElementSibling : zone.previousElementSibling;
    let at = edge;
    if (next?.matches('[data-drop]')) {
      const other = next.getBoundingClientRect();
      const side = across ? (after ? other.left : other.right) : (after ? other.top : other.bottom);
      if (Math.abs(side - edge) <= 32) at = (edge + side) / 2;
    }
    const [left, top, width, height] = across ? [at - 2, box.top, 4, box.height] : [box.left, at - 2, box.width, 4];
    Object.assign(line.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
    // A modal dialog covers what is outside it.
    const home = zone.closest('dialog') || document.body;
    if (line.parentNode !== home) home.append(line);
  };
  element.addEventListener('dragstart', event => {
    const source = near(event.target, '[data-drag]');
    if (!source) return;
    dragged = source.dataset.drag;
    event.dataTransfer.effectAllowed = 'move';
    // Firefox drags nothing without data. Not `text/plain`: a phone searches
    // for that when the item is let go over the address bar, and a text field
    // takes it in.
    event.dataTransfer.setData('application/x-marrow', dragged);
    // Dimmed after the browser has taken its picture of it. A redraw can take
    // the item out of the page, so the end is heard on the item itself.
    setTimeout(() => { if (dragged !== null) source.classList.add('marrow-dragging'); });
    source.addEventListener('dragend', finish, { once: true });
  });
  element.addEventListener('dragover', event => {
    if (dragged === null) return;
    const aimed = aim(event);
    if (!aimed) return unmark();
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    // A redraw takes the class off.
    element.querySelector(`[data-drag="${CSS.escape(dragged)}"]`)?.classList.add('marrow-dragging');
    show(aimed);
  });
  element.addEventListener('dragleave', event => {
    if (!element.contains(event.relatedTarget)) unmark();
  });
  element.addEventListener('drop', event => {
    const aimed = dragged !== null && aim(event);
    if (!aimed) return;
    event.preventDefault();
    const { zone, after } = aimed;
    const item = dragged;
    finish();
    send(zone, JSON.stringify({ item, target: zone.dataset.arg || '', after }), zone.dataset.drop);
  });
  signal.addEventListener('abort', finish);
  // Selecting text in a field must not drag the row around it.
  element.addEventListener('pointerdown', event => {
    const source = control(event.target) && near(event.target, '[data-drag]');
    if (!source) return;
    source.draggable = false;
    const back = () => { source.draggable = true; };
    addEventListener('pointerup', back, { once: true });
    addEventListener('pointercancel', back, { once: true });
  });

  const { subscribe, events, tick } = element.dataset;
  if (subscribe) {
    const url = '/broadcasting?channel=' + subscribe.split(',').map(encodeURIComponent).join(',');
    let stream, again;
    const listen = () => {
      stream = new EventSource(url);
      for (const name of (events || '').split(',').filter(Boolean)) {
        stream.addEventListener(name, event => receive(id, `event:${name}`, JSON.parse(event.data).data));
      }
      // Also the first time: the server drew the page before the stream opened.
      stream.addEventListener('open', () => {
        receive(id, 'stream:open', '');
        place.lane.refresh();
      });
      stream.addEventListener('error', () => {
        receive(id, 'stream:lost', '');
        // A refusal closes the stream for good: ask again later.
        if (stream.readyState === EventSource.CLOSED) again = setTimeout(listen, 3000);
      });
    };
    listen();
    signal.addEventListener('abort', () => { clearTimeout(again); stream.close(); });
  }
  if (Number(tick)) {
    const timer = setInterval(() => receive(id, 'page:tick', ''), Math.max(Number(tick), 1000));
    signal.addEventListener('abort', () => clearInterval(timer));
  }
  document.addEventListener('visibilitychange', () => receive(id, `page:${document.visibilityState}`, ''), { signal });
  addEventListener('pagehide', () => receive(id, 'page:leave', ''), { signal });
  // Another page is shown in this one's place.
  signal.addEventListener('abort', () => {
    receive(id, 'page:leave', '');
    place.handle = 0;
  });
  element.dataset.live = '1';
}

// How a drag looks. A layer, so that any style of the app's wins; adopted, as
// the page's security policy allows no <style> made by a script.
const DRAG_STYLES = `@layer marrow-drag {
  [data-drag][draggable="true"] { -webkit-user-select: none; user-select: none; cursor: grab; }
  .marrow-dragging { opacity: .4; }
  .marrow-drop-line { position: fixed; z-index: 2147483647; margin: 0; pointer-events: none; border-radius: 2px; background: var(--marrow-drop-color, var(--marrow-drop-default, #2563eb)); }
  .marrow-drop-into { outline: 3px dashed var(--marrow-drop-color, var(--marrow-drop-default, #2563eb)); outline-offset: -3px; }
  @media (prefers-color-scheme: dark) { .marrow-drop-line, .marrow-drop-into { --marrow-drop-default: #7ab0ff; } }
  @media (prefers-reduced-motion: no-preference) {
    .marrow-drop-line { transition: top .08s, left .08s, width .08s, height .08s; }
    .marrow-dragging { transition: opacity .12s; }
  }
}`;
const dragStyles = new CSSStyleSheet();
dragStyles.replaceSync(DRAG_STYLES);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, dragStyles];

// An island not started yet would take a drag and then ignore the drop.
document.addEventListener('dragstart', event => {
  const source = (event.target.closest ? event.target : event.target.parentElement)?.closest('[data-drag]');
  const island = source?.closest('[data-island]');
  if (island && !island.dataset.live) event.preventDefault();
}, true);

// When the island asks to be started: `data-load`.
function ready(element) {
  if (element.dataset.load === 'idle') {
    return new Promise(done => window.requestIdleCallback ? requestIdleCallback(done) : setTimeout(done, 200));
  }
  if (element.dataset.load === 'visible') {
    return new Promise(done => {
      const watch = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) { watch.disconnect(); done(); }
      });
      watch.observe(element);
    });
  }
  return Promise.resolve();
}

// Starts the islands of the page shown.
let page;
function start() {
  page?.abort();
  page = new AbortController();
  const { signal } = page;
  for (const link of document.querySelectorAll('link[data-island-module]')) {
    const name = link.dataset.islandModule;
    const places = [...document.querySelectorAll(`div[data-island="${name}"]`)].map(element => ({ element, handle: 0 }));
    let module;
    places.forEach(async (place, id) => {
      try {
        await ready(place.element);
        if (signal.aborted) return;
        // One instance of the module for all its places.
        module ??= load(link.getAttribute('href'), places);
        const made = await module;
        if (!signal.aborted) mount(made, places, id, signal);
      } catch (error) {
        // The server's HTML stays.
        console.error(error);
      }
    });
  }
}

// marrow.js swaps pages only where this script can follow.
window.marrowIslands = true;
document.addEventListener('marrow:navigating', () => page.abort());
document.addEventListener('marrow:navigated', start);
start();
