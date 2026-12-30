// Loads each island's WebAssembly module and drives its places. What an island
// does is in the island; this only carries things in and out of it.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
let token;

// Makes `old`'s children look like `next`'s, keeping every node it can, so a
// focused input stays the same element. Children are matched by position.
function morph(old, next) {
  const have = [...old.childNodes], want = [...next.childNodes];
  want.forEach((to, i) => {
    const from = have[i];
    if (!from) old.appendChild(to);
    else if (from.nodeName !== to.nodeName) old.replaceChild(to, from);
    else if (from.nodeType !== 1) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; }
    else {
      for (const a of [...from.attributes]) if (!to.hasAttribute(a.name)) from.removeAttribute(a.name);
      for (const a of to.attributes) if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value);
      const value = to.value;
      morph(from, to);
      if (from.type === 'checkbox' || from.type === 'radio') from.checked = from.hasAttribute('checked');
      else if (/^(INPUT|TEXTAREA|SELECT)$/.test(from.nodeName) && from.type !== 'file' && from.value !== value) from.value = value;
    }
  });
  have.slice(want.length).forEach(node => node.remove());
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
      morph(places[id].element, next.content);
    },
    dom_send: (id, flags, ...at) => {
      // Read now: the memory is only lent for this call.
      const method = text(at[0], at[1]), path = text(at[2], at[3]), body = text(at[4], at[5]);
      request(flags, method, path, body).then(([status, answer]) => receive(id, `reply:${status}:${path}`, answer));
    },
    dom_now: () => Date.now(),
  };
  const bytes = await (await fetch(url)).arrayBuffer();
  wasm = (await WebAssembly.instantiate(bytes, { env })).instance.exports;
  wasm.__wasm_call_ctors?.();
  return { wasm, lend, receive };
}

function mount(module, places, id) {
  const { wasm, lend, receive } = module;
  const place = places[id];
  const element = place.element;
  place.handle = lend([element.dataset.props], (...at) => wasm.island_mount(id, ...at));
  if (!place.handle) return;
  const send = (target, value) => {
    if (wasm.island_event) lend([value], (...at) => wasm.island_event(id, place.handle, Number(target.dataset.msg), ...at));
  };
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

  const { subscribe, events, resync, tick } = element.dataset;
  if (subscribe) {
    const stream = new EventSource('/broadcasting?channel=' + subscribe.split(',').map(encodeURIComponent).join(','));
    for (const name of (events || '').split(',').filter(Boolean)) {
      stream.addEventListener(name, event => receive(id, `event:${name}`, JSON.parse(event.data).data));
    }
    // Also the first time: the server drew the page before the stream opened.
    stream.addEventListener('open', () => {
      if (resync) request(1, 'GET', resync, '').then(([status, answer]) => receive(id, `reply:${status}:${resync}`, answer));
    });
  }
  if (Number(tick)) setInterval(() => receive(id, 'page:tick', ''), Math.max(Number(tick), 1000));
  document.addEventListener('visibilitychange', () => receive(id, `page:${document.visibilityState}`, ''));
  addEventListener('pagehide', () => receive(id, 'page:leave', ''));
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

for (const link of document.querySelectorAll('link[data-island-module]')) {
  const name = link.dataset.islandModule;
  const places = [...document.querySelectorAll(`div[data-island="${name}"]`)].map(element => ({ element, handle: 0 }));
  let module;
  places.forEach(async (place, id) => {
    try {
      await ready(place.element);
      // One copy of the module for all its places.
      module ??= load(link.getAttribute('href'), places);
      mount(await module, places, id);
    } catch (error) {
      // The server's HTML stays.
      console.error(error);
    }
  });
}
