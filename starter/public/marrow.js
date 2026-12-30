// Fetches the lazy parts of a page: see marrow.lazy. Without this script each
// keeps its fallback. Nothing here is trusted by the server.
(() => {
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

  // A link to one of the pages the server listed is fetched as soon as it is
  // pointed at. They are public pages: fetching one changes nothing.
  const listed = document.querySelector('meta[name="marrow-prefetch"]')?.content.split(' ') ?? [];
  const fetched = new Set();
  function ahead(event) {
    const link = event.target.closest?.('a[href]');
    const path = link?.getAttribute('href');
    if (!path || !listed.includes(path) || fetched.has(path)) return;
    fetched.add(path);
    const hint = document.createElement('link');
    hint.rel = 'prefetch';
    hint.href = path;
    document.head.append(hint);
  }
  addEventListener('pointerover', ahead, { passive: true });
  addEventListener('touchstart', ahead, { passive: true });

  for (const place of places()) fallbacks.set(place, place.innerHTML);
  load();

  // Back from the browser's memory, perhaps after signing out: start again.
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    for (const slot of document.querySelectorAll('[data-slot]')) slot.replaceChildren();
    for (const place of places()) place.innerHTML = fallbacks.get(place) ?? '';
    load();
  });
})();
