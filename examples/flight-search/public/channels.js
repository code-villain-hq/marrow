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
// `reload` runs each time a channel starts to be heard, the first included,
// after every gap, and once when it is refused. Channels are left when instant
// navigation shows another page. islands.js listens through this file too.
//
// A browser opens only six HTTP/1.1 connections to a host, so all tabs of one
// signed-in user share one: the tab holding a Web Lock opens the stream and
// passes what it hears to the others over a BroadcastChannel. When it is
// closed or stops answering, another takes the lock, and every tab reloads.
// Without those APIs (they need HTTPS or localhost) each tab listens itself.
(() => {
  if (window.Marrow?.stream) return;

  // The server's limits on the channels of one stream.
  const MOST = 8, MOST_SHARED = 32;
  // How often a tab asks the leader whether it is there, and how long it waits.
  const ASK_MS = 5000, ANSWER_MS = 2000;
  const random = () => Math.random().toString(36).slice(2);
  const tab = random();
  // What this tab listens to.
  const subs = new Set();

  const wanted = () => ({
    type: 'want',
    tab,
    names: [...new Set([...subs].flatMap(sub => sub.names))],
    events: [...new Set([...subs].flatMap(sub => [...sub.events]))],
  });

  const run = (handler, ...args) => {
    try { handler?.(...args); } catch (error) { setTimeout(() => { throw error; }); }
  };

  // --- What the leader says ---------------------------------------------------

  // The leader heard last, the number of its last message and of its losses.
  let leader, last, losses;
  // Those before it. One that was asleep may speak once more before it learns.
  const past = new Set();

  function forget() {
    leader = undefined;
    for (const sub of subs) Object.assign(sub, { seen: new Map(), no: new Map() });
  }

  // Messages were not delivered to this tab: what it shows may be old.
  function missed() {
    for (const sub of subs) if (sub.seen.size) run(sub.on.open);
  }

  function apply(message) {
    if (past.has(message.epoch)) return;
    if (message.type === 'event') {
      // A new leader is followed once it has said what is live.
      if (message.epoch !== leader || message.seq <= last) return;
      if (message.seq > last + 1) missed();
      last = message.seq;
      for (const sub of subs) {
        if (sub.names.includes(message.channel) && sub.events.has(message.event)) {
          run(sub.on.event, message.event, message.channel, message.data);
        }
      }
      return;
    }
    if (message.epoch !== leader) {
      if (leader) past.add(leader);
      [leader, last, losses] = [message.epoch, message.seq, message.lost];
    }
    if (message.seq > last) missed();
    last = message.seq;
    const dropped = message.lost !== losses;
    losses = message.lost;
    for (const sub of subs) {
      if (dropped && sub.seen.size) run(sub.on.lost);
      let opened = false;
      for (const name of sub.names) {
        const live = message.live[name], refused = message.refused[name];
        if (live && sub.seen.get(name) !== live) {
          sub.seen.set(name, live);
          sub.no.delete(name);
          opened = true;
        }
        if (refused && sub.no.get(name) !== refused) {
          const first = !sub.no.has(name);
          sub.no.set(name, refused);
          run(sub.on.refused, first);
        }
      }
      if (opened) run(sub.on.open);
    }
  }

  // --- The streams, in the leader ----------------------------------------------

  // `who` is the signed-in user every tab here was shown to, or null for a tab
  // on its own. `say` tells those tabs.
  function streams(who, say) {
    const epoch = random();
    const wants = new Map(); // tab -> what it listens to
    const live = {}, refused = {};
    const heard = new Set(); // ids relayed, as two streams overlap for a moment
    let current = null, next = null, asked = new Set();
    let seq = 0, count = 0, lost = 0, retries = 0, retry = 0, soon = 0;

    const union = key => [...new Set([...wants.values()].flatMap(want => want[key]))];
    const state = () => say({ type: 'state', epoch, seq, lost, live: { ...live }, refused: { ...refused } });
    const on = name => { live[name] = `${epoch}.${++count}`; delete refused[name]; };
    const off = name => { refused[name] = `${epoch}.${++count}`; delete live[name]; };

    function relay(event, message) {
      const id = message.lastEventId;
      if (id) {
        if (heard.has(id)) return;
        heard.add(id);
        if (heard.size > 1000) heard.delete(heard.values().next().value);
      }
      const sent = JSON.parse(message.data);
      say({ type: 'event', epoch, seq: ++seq, channel: sent.channel, event, data: sent.data });
    }

    function later() {
      clearTimeout(retry);
      retry = setTimeout(open, Math.min(1000 * 2 ** retries++, 30000));
    }

    function source(set, names) {
      const es = new EventSource('/broadcasting?channel=' + names.map(encodeURIComponent).join(',')
        + (who === null ? '' : `&shared=1&as=${who}`));
      const part = { es, names, ready: false, no: [], events: new Set() };
      part.hear = event => {
        if (part.events.has(event)) return;
        part.events.add(event);
        es.addEventListener(event, message => relay(event, message));
      };
      const ready = no => {
        part.ready = true;
        part.no = no;
        if (set === current) {
          // The browser opened it again: what was sent meanwhile is lost.
          for (const name of names) (no.includes(name) ? off : on)(name);
          set.broken = !set.parts.every(other => other.ready);
          if (no.length) later();
          state();
        } else if (set === next && set.parts.every(other => other.ready)) {
          take(set);
        }
      };
      // A shared stream says which channels it refused; another opens or not.
      if (who === null) es.addEventListener('open', () => ready([]));
      else es.addEventListener('@marrow', message => ready(JSON.parse(message.data).refused));
      es.addEventListener('error', () => {
        part.ready = false;
        if (es.readyState === EventSource.CLOSED) return failed(set);
        if (set === current) {
          set.broken = true;
          lost++;
          state();
        }
      });
      for (const event of union('events')) part.hear(event);
      return part;
    }

    const close = set => set?.parts.forEach(part => part.es.close());

    // The new streams are all open: the old ones go a moment later, so that
    // nothing is lost between them.
    function take(set) {
      const old = current;
      [current, next] = [set, null];
      const no = set.parts.flatMap(part => part.no);
      for (const name of set.names) {
        if (no.includes(name)) off(name);
        else if (!old || old.broken || !live[name]) on(name);
      }
      for (const name of Object.keys(live)) if (!set.names.includes(name)) delete live[name];
      if (old && !old.broken) setTimeout(() => close(old), 2000);
      else close(old);
      if (no.length) later();
      else retries = 0;
      state();
    }

    // Refused as a whole, which the browser does not try again.
    function failed(set) {
      if (set !== current && set !== next) return;
      close(set);
      for (const name of set.names) if (set === current || !current?.names.includes(name)) off(name);
      if (set === next) next = null;
      else { current = null; lost++; }
      later();
      state();
    }

    function open() {
      clearTimeout(retry);
      clearTimeout(soon);
      soon = 0;
      close(next);
      next = null;
      const names = union('names');
      asked = new Set(names);
      if (!names.length) {
        close(current);
        current = null;
        for (const name of Object.keys(live)) delete live[name];
        return;
      }
      const most = who === null ? MOST : MOST_SHARED;
      next = { names, parts: [], broken: false };
      for (let at = 0; at < names.length; at += most) next.parts.push(source(next, names.slice(at, at + most)));
    }

    // Opens anew only for a channel not asked for yet. The wait lets several
    // tabs say what they want first.
    function need() {
      for (const set of [current, next]) {
        for (const part of set?.parts ?? []) for (const event of union('events')) part.hear(event);
      }
      const names = union('names');
      if (!soon && (names.some(name => !asked.has(name)) || (!names.length && asked.size))) {
        soon = setTimeout(open, who === null ? 0 : 100);
      }
    }

    return {
      want(message) {
        wants.set(message.tab, { names: message.names, events: message.events, at: Date.now() });
        // A tab that crashed said no goodbye. Hidden ones still ask each minute.
        for (const [id, want] of wants) if (Date.now() - want.at > 180000) wants.delete(id);
        need();
        state();
      },
      bye(id) {
        wants.delete(id);
        need();
      },
      close() {
        clearTimeout(retry);
        clearTimeout(soon);
        close(current);
        close(next);
        current = next = null;
      },
    };
  }

  // --- Sharing between tabs ------------------------------------------------------

  function alone() {
    const own = streams(null, apply);
    return { who: null, update: () => own.want(wanted()), check() {}, close: own.close };
  }

  function together(who) {
    const name = 'marrow-live:' + who;
    const bus = new BroadcastChannel(name);
    let own = null, release = null, queued = null, turn = 0;
    let timer = 0, unanswered = 0, closed = false;

    const say = message => {
      bus.postMessage(message);
      apply(message);
    };

    function resign() {
      own?.close();
      own = null;
      release?.();
      release = null;
    }

    // Waits for the lock, or takes it from a tab that no longer answers.
    function queue(steal) {
      queued?.abort();
      queued = steal ? null : new AbortController();
      const mine = ++turn;
      let held = false;
      navigator.locks.request(name, steal ? { steal: true } : { signal: queued.signal }, () => {
        if (closed || mine !== turn) return;
        held = true;
        queued = null;
        clearTimeout(timer);
        own = streams(who, say);
        bus.postMessage({ type: 'lead' });
        own.want(wanted());
        return new Promise(done => { release = done; });
      }).catch(() => {
        // Taken by another tab. (A wait given up ends here too.)
        if (!held || closed || mine !== turn) return;
        resign();
        queue(false);
      });
    }

    function check() {
      clearTimeout(timer);
      if (closed || own) return;
      bus.postMessage(wanted());
      timer = setTimeout(() => {
        if (own) return;
        if (++unanswered < 2) return check();
        unanswered = 0;
        queue(true);
      }, ANSWER_MS);
    }

    function answered() {
      unanswered = 0;
      clearTimeout(timer);
    }

    bus.onmessage = ({ data }) => {
      if (data.type === 'want') own?.want(data);
      else if (data.type === 'bye') own?.bye(data.tab);
      else if (data.type === 'lead') {
        // Only a tab that was asleep still thinks it leads.
        if (own) {
          resign();
          queue(false);
        }
        answered();
        bus.postMessage(wanted());
      } else if (!own) {
        if (data.type === 'state') answered();
        // A leader not heard from yet: ask it what is live.
        else if (data.epoch !== leader) bus.postMessage(wanted());
        apply(data);
      }
    };

    queue(false);
    const asking = setInterval(check, ASK_MS);

    return {
      who,
      update() {
        if (own) own.want(wanted());
        else check();
      },
      check,
      close() {
        closed = true;
        clearInterval(asking);
        clearTimeout(timer);
        queued?.abort();
        resign();
        bus.postMessage({ type: 'bye', tab });
        bus.close();
      },
    };
  }

  // --- This tab ------------------------------------------------------------------

  let link = null;
  // Who the page shown was made for; asked once per page.
  let identity = null;
  let pending = false;

  async function identify() {
    if (!window.isSecureContext || !navigator.locks || !window.BroadcastChannel) return null;
    for (let wait = 1000; ; wait = Math.min(wait * 2, 30000)) {
      try {
        const response = await fetch('/broadcasting?who=1', { credentials: 'same-origin', cache: 'no-store' });
        if (response.status < 500) {
          const text = await response.text();
          // A server without shared streams says something else.
          return response.ok && /^\d+$/.test(text) ? text : null;
        }
      } catch { /* the server is away */ }
      await new Promise(done => setTimeout(done, wait));
    }
  }

  // Once, after the script has said all it listens to.
  function changed() {
    if (pending) return;
    pending = true;
    queueMicrotask(async () => {
      let who;
      while (subs.size) {
        const asked = identity ??= identify();
        who = await asked;
        // Another page may have been shown meanwhile.
        if (asked === identity) break;
      }
      pending = false;
      if (subs.size && link && link.who !== who) {
        link.close();
        link = null;
        forget();
      }
      if (subs.size) link ??= who === null ? alone() : together(who);
      link?.update();
    });
  }

  // Listens on `names`, as sent to the server, for `events`. `on` has
  // `event(name, channel, data)`, `open()`, `lost()` and `refused(first)`.
  function stream(names, events, on) {
    const sub = { names, events: new Set(events), on, seen: new Map(), no: new Map() };
    subs.add(sub);
    changed();
    return {
      listen(event) {
        sub.events.add(event);
        changed();
      },
      close() {
        if (subs.delete(sub)) changed();
      },
    };
  }

  const channels = new Map();

  function join(name) {
    if (!channels.has(name)) {
      const events = new Map(), reloads = [], errors = [];
      const reload = () => reloads.forEach(handler => run(handler));
      const source = stream([name], [], {
        event(event, channel, text) {
          let data = text;
          try { data = JSON.parse(text); } catch { /* plain text */ }
          for (const handler of events.get(event) ?? []) run(handler, data);
        },
        open: reload,
        refused(first) {
          errors.forEach(handler => run(handler));
          if (first) reload();
        },
      });
      const handle = {
        listen(event, handler) {
          if (!events.has(event)) events.set(event, []);
          events.get(event).push(handler);
          source.listen(event);
          return handle;
        },
        reload(handler) { reloads.push(handler); return handle; },
        error(handler) { errors.push(handler); return handle; },
        leave() { drop(name); },
      };
      channels.set(name, { handle, source });
    }
    return channels.get(name).handle;
  }

  function drop(name) {
    channels.get(name)?.source.close();
    channels.delete(name);
  }

  document.addEventListener('marrow:navigating', () => {
    for (const name of Array.from(channels.keys())) drop(name);
    identity = null;
  });

  // A page put away (closed, kept for Back, or frozen) gives up the lead.
  const stop = () => {
    link?.close();
    link = null;
    forget();
  };
  addEventListener('pagehide', stop);
  document.addEventListener('freeze', stop);
  addEventListener('pageshow', event => { if (event.persisted) changed(); });
  document.addEventListener('resume', changed);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') link?.check(); });

  window.Marrow = Object.assign(window.Marrow || {}, {
    channel: name => join(name),
    private: name => join('private-' + name),
    leave: name => { drop(name); drop('private-' + name); },
    stream,
  });
})();
