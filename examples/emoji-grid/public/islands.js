// Loads each island's WebAssembly module and drives its places. What an island
// does is in the island; this only carries things in and out of it.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
let token;

// Makes `old`'s children look like `next`'s, keeping every node it can. An
// element with `data-key` or `id` is followed to its new place; the others are
// matched in order.
function morph(old, next) {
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
      from = keyed.get(`${to.nodeName} ${key(to)}`);
      keyed.delete(`${to.nodeName} ${key(to)}`);
    } else {
      const at = rest.findIndex(node => node.nodeName === to.nodeName);
      if (at >= 0) from = rest.splice(at, 1)[0];
    }
    if (from) update(from, to);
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
function update(from, to) {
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
  morph(from, to);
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
  morph(element, next);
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
async function request(flags, method, path, body) {
  if (new URL(path, location.origin).origin !== location.origin) return [0, ''];
  const writes = method !== 'GET' && method !== 'HEAD';
  const once = async fresh => {
    const headers = { Accept: 'application/json' };
    if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
    if (writes && !(flags & 1)) headers['X-CSRF-Token'] = await csrf(fresh);
    return fetch(path, { method, headers, body: body || undefined, credentials: 'same-origin', keepalive: !!(flags & 2) });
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
  const env = {
    dom_patch: (id, at, length) => {
      const next = document.createElement('template');
      next.innerHTML = text(at, length);
      patch(places[id].element, next.content);
    },
    dom_send: (id, flags, ...at) => {
      // Read now: the memory is only lent for this call.
      const method = text(at[0], at[1]), path = text(at[2], at[3]), body = text(at[4], at[5]);
      request(flags, method, path, body).then(([status, answer]) => receive(id, `reply:${status}:${path}`, answer));
    },
    dom_now: () => Date.now(),
  };
  wasm = (await WebAssembly.instantiate(await compile(url), { env })).exports;
  wasm.__wasm_call_ctors?.();
  return { wasm, lend, receive };
}

function mount(module, places, id, signal) {
  const { wasm, lend, receive } = module;
  const place = places[id];
  const element = place.element;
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
    send(event.target, new URLSearchParams(new FormData(event.target)).toString());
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
  let dragged = null;
  element.addEventListener('dragstart', event => {
    const source = near(event.target, '[data-drag]');
    if (!source) return;
    dragged = source.dataset.drag;
    event.dataTransfer.effectAllowed = 'move';
    // Firefox drags nothing without data.
    event.dataTransfer.setData('text/plain', dragged);
  });
  element.addEventListener('dragover', event => {
    if (dragged !== null && near(event.target, '[data-drop]')) event.preventDefault();
  });
  element.addEventListener('drop', event => {
    const zone = dragged !== null && near(event.target, '[data-drop]');
    if (!zone) return;
    event.preventDefault();
    const box = zone.getBoundingClientRect();
    const after = zone.dataset.axis === 'x' ? event.clientX > box.left + box.width / 2 : event.clientY > box.top + box.height / 2;
    const item = dragged;
    dragged = null;
    send(zone, JSON.stringify({ item, target: zone.dataset.arg || '', after }), zone.dataset.drop);
  });
  element.addEventListener('dragend', () => { dragged = null; });
  // Selecting text in a field must not drag the row around it.
  element.addEventListener('pointerdown', event => {
    const source = control(event.target) && near(event.target, '[data-drag]');
    if (!source) return;
    source.draggable = false;
    const back = () => { source.draggable = true; };
    addEventListener('pointerup', back, { once: true });
    addEventListener('pointercancel', back, { once: true });
  });

  const { subscribe, events, resync, tick } = element.dataset;
  if (subscribe) {
    const stream = new EventSource('/broadcasting?channel=' + subscribe.split(',').map(encodeURIComponent).join(','));
    signal.addEventListener('abort', () => stream.close());
    for (const name of (events || '').split(',').filter(Boolean)) {
      stream.addEventListener(name, event => receive(id, `event:${name}`, JSON.parse(event.data).data));
    }
    // Also the first time: the server drew the page before the stream opened.
    stream.addEventListener('open', () => {
      if (resync) request(1, 'GET', resync, '').then(([status, answer]) => receive(id, `reply:${status}:${resync}`, answer));
    });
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
