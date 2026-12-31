// Listens to broadcasts (marrow.broadcast), as Laravel Echo does. Load it
// before your own script:
//
//   <script src="/channels.js" defer></script>
//   <script src="/board.js" defer></script>
//
//   Marrow.channel('board.1')            // or Marrow.private('board.1')
//     .listen('card.moved', data => ...)
//     .reload(() => ...)                 // fetch the current state again
//     .error(() => ...);                 // refused: it keeps trying
//
// What is sent while a stream is closed is lost, so `reload` runs every time
// one opens, the first included, and once when one is refused. Channels are
// left when instant navigation shows another page.
(() => {
  if (window.Marrow?.channel) return;

  // The server's limit on the channels of one stream.
  const MOST = 8;
  const channels = new Map();
  let streams = [];
  let pending = false;
  let retry = 0;
  let timer = 0;

  function connect() {
    pending = false;
    clearTimeout(timer);
    for (const stream of streams) stream.close();
    streams = [];
    const names = Array.from(channels.keys());
    for (let at = 0; at < names.length; at += MOST) open(names.slice(at, at + MOST));
  }

  function open(names) {
    const source = new EventSource('/broadcasting?channel=' + names.map(encodeURIComponent).join(','));
    const joined = () => names.map(name => channels.get(name)).filter(Boolean);
    const heard = new Set();
    const hear = event => {
      if (heard.has(event)) return;
      heard.add(event);
      source.addEventListener(event, message => {
        const sent = JSON.parse(message.data);
        const channel = channels.get(sent.channel);
        let data = sent.data;
        try { data = JSON.parse(data); } catch { /* plain text */ }
        for (const handler of channel?.events.get(event) ?? []) handler(data);
      });
    };
    for (const channel of joined()) for (const event of channel.events.keys()) hear(event);
    source.addEventListener('open', () => {
      retry = 0;
      for (const channel of joined()) for (const handler of channel.reloads) handler();
    });
    source.addEventListener('error', () => {
      // A dropped stream is opened again by the browser. A refused one is not.
      if (source.readyState !== EventSource.CLOSED) return;
      for (const channel of joined()) {
        for (const handler of channel.errors) handler();
        if (retry === 0) for (const handler of channel.reloads) handler();
      }
      clearTimeout(timer);
      timer = setTimeout(connect, Math.min(1000 * 2 ** retry++, 30000));
    });
    streams.push({ close: () => source.close(), hear: (name, event) => names.includes(name) && hear(event) });
  }

  // Once, after the script has said all it listens to.
  function soon() {
    if (pending) return;
    pending = true;
    queueMicrotask(connect);
  }

  function join(name) {
    if (!channels.has(name)) {
      channels.set(name, { events: new Map(), reloads: [], errors: [] });
      soon();
    }
    const channel = channels.get(name);
    const handle = {
      listen(event, handler) {
        if (!channel.events.has(event)) channel.events.set(event, []);
        channel.events.get(event).push(handler);
        for (const stream of streams) stream.hear(name, event);
        return handle;
      },
      reload(handler) { channel.reloads.push(handler); return handle; },
      error(handler) { channel.errors.push(handler); return handle; },
      leave() { channels.delete(name); soon(); },
    };
    return handle;
  }

  function leaveAll() {
    if (!channels.size) return;
    channels.clear();
    soon();
  }

  document.addEventListener('marrow:navigating', leaveAll);
  window.Marrow = Object.assign(window.Marrow || {}, {
    channel: name => join(name),
    private: name => join('private-' + name),
    leave: name => { channels.delete(name); channels.delete('private-' + name); soon(); },
  });
})();
