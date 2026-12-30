// The task board's own script. Every action is a plain form or link without
// it; this adds the dialog, drag and drop, keyboard moves, optimistic updates,
// toasts and live updates from other windows.
(() => {
  'use strict';
  document.documentElement.classList.add('js');

  const toasts = document.getElementById('toasts');
  const dialog = document.getElementById('card-dialog');
  const dialogBody = document.getElementById('card-body');
  const board = () => document.getElementById('board');

  function toast(message, kind = '') {
    if (!toasts) return;
    const note = document.createElement('p');
    note.className = 'toast ' + kind;
    note.textContent = message;
    // An error waits to be dismissed; anything else leaves by itself.
    note.addEventListener('click', () => note.remove());
    if (kind !== 'error') setTimeout(() => note.remove(), 4000);
    toasts.append(note);
    while (toasts.children.length > 4) toasts.firstElementChild.remove();
  }

  // Messages the server flashed after a plain form post.
  for (const notice of document.querySelectorAll('.notice')) {
    toast(notice.textContent.trim());
    notice.remove();
  }

  const token = () => document.querySelector('input[name="_token"]')?.value || '';

  // A request from this script: the server answers a write with a status alone.
  async function ask(url, options = {}) {
    try {
      const response = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        // Accept html: Marrow would otherwise replace the text of a 422 with its own JSON.
        headers: { Accept: 'text/html', 'X-Requested-With': 'XMLHttpRequest', ...options.headers },
      });
      // Sent to sign in: the session has ended.
      if (response.redirected && new URL(response.url).pathname === '/login') {
        location.href = '/login';
      }
      const text = await response.text();
      let message = text;
      if (!response.ok && response.status !== 422) {
        message = response.status === 404 ? 'That is gone, or no longer shared with you.'
          : response.status === 403 ? 'Not allowed. Reload the page and try again.'
          : response.status === 413 ? 'That file is too large.'
          : 'Something went wrong on the server.';
      }
      return { ok: response.ok, status: response.status, text: message };
    } catch {
      return { ok: false, status: 0, text: 'Could not reach the server.' };
    }
  }

  const post = (url, data) => ask(url, { method: 'POST', body: data });

  // --- Keeping the columns current -----------------------------------------

  let dragged = null;
  let fetching = false;
  let again = false;
  let writes = 0;

  function recount() {
    for (const lane of document.querySelectorAll('.lane')) {
      const count = lane.querySelector('.count');
      if (count) count.textContent = lane.querySelectorAll('.card').length;
    }
  }

  // Fetches the columns and puts them in, keeping what is typed and focused.
  // While a write is under way or a card is held, it waits.
  async function refresh() {
    const shown = board();
    if (!shown) return;
    if (fetching || writes || dragged) { again = true; return; }
    fetching = true;
    again = false;
    const answer = await ask('/boards/' + shown.dataset.board);
    fetching = false;
    if (writes || dragged) { again = true; return; }
    if (!answer.ok) {
      if (answer.status === 404) location.href = '/boards';
      return;
    }
    const template = document.createElement('template');
    template.innerHTML = answer.text;
    const next = template.content.querySelector('#board');
    if (!next) return;

    const active = shown.contains(document.activeElement) ? document.activeElement : null;
    const focus = active && {
      card: active.closest('.card')?.dataset.card,
      lane: active.closest('.lane')?.dataset.lane,
      name: active.getAttribute('name'),
      tag: active.tagName,
    };
    const typed = new Map();
    for (const input of shown.querySelectorAll('.add-card input[name="title"]')) {
      if (input.value) typed.set(input.closest('.lane').dataset.lane, input.value);
    }
    const open = [...shown.querySelectorAll('.card details[open]')].map(d => d.closest('.card').dataset.card);

    shown.replaceChildren(...next.childNodes);

    for (const [lane, value] of typed) {
      const input = shown.querySelector(`.lane[data-lane="${lane}"] .add-card input[name="title"]`);
      if (input) input.value = value;
    }
    for (const id of open) {
      const details = shown.querySelector(`.card[data-card="${id}"] details`);
      if (details) details.open = true;
    }
    if (focus) {
      const target = focus.card
        ? shown.querySelector(`.card[data-card="${focus.card}"] ${focus.tag}`)
        : shown.querySelector(`.lane[data-lane="${focus.lane}"] ${focus.tag}[name="${focus.name}"]`);
      target?.focus();
    }
    if (again) refresh();
  }

  // Runs a write. The page already shows its result; a refusal is told and the
  // columns are fetched again, which puts things back.
  async function write(url, data, onRefusal) {
    writes += 1;
    const answer = await post(url, data);
    writes -= 1;
    if (!answer.ok) {
      onRefusal?.();
      toast(answer.text, 'error');
    }
    refresh();
    return answer.ok;
  }

  // --- Moving cards ---------------------------------------------------------

  // Puts `card` at `index` of `lane` at once, then tells the server.
  function move(card, lane, index) {
    const list = lane.querySelector('.cards');
    const from = card.parentElement, after = card.nextElementSibling;
    const others = [...list.children].filter(other => other !== card);
    list.insertBefore(card, others[index] || null);
    const select = card.querySelector('select[name="lane_id"]');
    if (select) select.value = lane.dataset.lane;
    card.querySelector('input[name="lane_id"]')?.setAttribute('value', lane.dataset.lane);
    recount();
    const data = new URLSearchParams({ _token: token(), lane_id: lane.dataset.lane, index });
    write(`/cards/${card.dataset.card}/move`, data, () => { from.insertBefore(card, after); recount(); });
  }

  document.addEventListener('keydown', event => {
    if (event.key === '/' && !event.target.closest('input, textarea, select') && !dialog?.open) {
      const search = document.getElementById('finder-q');
      if (search) { event.preventDefault(); search.focus(); }
      return;
    }
    const link = event.target.closest?.('.card > a');
    if (!link || !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    const card = link.parentElement;
    const lanes = [...board().querySelectorAll('.lane')];
    const lane = card.closest('.lane');
    const at = lanes.indexOf(lane);
    const index = [...card.parentElement.children].indexOf(card);
    let to = lane, place = index;
    if (event.key === 'ArrowLeft') { to = lanes[at - 1]; place = index; }
    else if (event.key === 'ArrowRight') { to = lanes[at + 1]; place = index; }
    else if (event.key === 'ArrowUp') place = index - 1;
    else if (event.key === 'ArrowDown') place = index + 1;
    else return;
    event.preventDefault();
    if (!to || place < 0 || (to === lane && place >= card.parentElement.children.length)) return;
    place = Math.min(place, to.querySelectorAll('.card').length);
    move(card, to, place);
    link.focus();
    toast(`Moved to ${to.getAttribute('aria-label')}, place ${place + 1}.`);
  });

  document.addEventListener('dragstart', event => {
    const card = event.target.closest?.('.card');
    if (!card) return;
    dragged = card;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.card);
    card.classList.add('dragging');
  });

  // The card of `list` the pointer is above, to go before it.
  const below = (list, y) => [...list.querySelectorAll('.card:not(.dragging)')]
    .find(card => { const box = card.getBoundingClientRect(); return y < box.top + box.height / 2; });

  function marker(lane, before) {
    clearMarks();
    if (before) before.classList.add('before');
    else lane.querySelector('.cards').classList.add('at-end');
    lane.classList.add('over');
  }
  function clearMarks() {
    for (const mark of document.querySelectorAll('.before, .at-end, .over')) mark.classList.remove('before', 'at-end', 'over');
  }

  document.addEventListener('dragover', event => {
    const lane = dragged && event.target.closest?.('.lane');
    if (!lane) return;
    event.preventDefault();
    marker(lane, below(lane.querySelector('.cards'), event.clientY));
  });

  document.addEventListener('drop', event => {
    const lane = dragged && event.target.closest?.('.lane');
    if (!lane) return;
    event.preventDefault();
    const card = dragged;
    const list = lane.querySelector('.cards');
    const before = below(list, event.clientY);
    const others = [...list.children].filter(other => other !== card);
    const index = before ? others.indexOf(before) : others.length;
    card.classList.remove('dragging');
    dragged = null;
    clearMarks();
    move(card, lane, index);
  });

  document.addEventListener('dragend', () => {
    dragged?.classList.remove('dragging');
    dragged = null;
    clearMarks();
    if (again) refresh();
  });

  // --- The card dialog ------------------------------------------------------

  let openCard = null;
  let opener = null;

  async function loadCard(id) {
    const answer = await ask('/cards/' + id);
    if (!answer.ok) {
      toast(answer.text, 'error');
      dialog.close();
      refresh();
      return false;
    }
    dialogBody.innerHTML = answer.text;
    return true;
  }

  document.addEventListener('click', async event => {
    if (event.target.closest('[data-close]')) { dialog.close(); return; }
    const link = event.target.closest('a[data-card]');
    if (!link || !board() || !dialog?.showModal || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    opener = link;
    openCard = link.dataset.card;
    dialogBody.textContent = 'Loading...';
    dialog.showModal();
    if (await loadCard(openCard)) dialogBody.querySelector('input[name="title"]')?.focus();
  });

  dialog?.addEventListener('close', () => {
    const id = openCard;
    openCard = null;
    dialogBody.textContent = '';
    // The columns may have been redrawn since the dialog opened.
    const back = opener?.isConnected ? opener : document.querySelector(`.card[data-card="${id}"] > a`);
    back?.focus();
  });

  // --- Forms ----------------------------------------------------------------

  document.addEventListener('submit', event => {
    const form = event.target;
    if (event.defaultPrevented || form.method !== 'post' || !board()) return;
    const path = new URL(form.action).pathname;
    const inDialog = dialogBody?.contains(form);
    const data = new FormData(form, event.submitter);
    const body = form.enctype === 'multipart/form-data' ? data : new URLSearchParams(data);
    const card = form.closest('.card');

    if (card && path.endsWith('/move')) {
      event.preventDefault();
      const lane = board().querySelector(`.lane[data-lane="${data.get('lane_id')}"]`);
      const count = lane.querySelectorAll('.card').length;
      const wanted = data.has('index') ? Number(data.get('index')) : count;
      if (wanted >= 0) move(card, lane, Math.min(wanted, count));
      card.querySelector('details').open = false;
      card.querySelector('a').focus();
    } else if (form.matches('.add-card')) {
      event.preventDefault();
      const input = form.querySelector('input[name="title"]');
      const title = input.value.trim();
      if (!title) return;
      const pending = document.createElement('li');
      pending.className = 'card pending';
      pending.textContent = title;
      form.closest('.lane').querySelector('.cards').append(pending);
      input.value = '';
      recount();
      write(path, body, () => { pending.remove(); input.value = title; recount(); });
    } else if (inDialog && /^\/cards\/\d+\/delete$/.test(path)) {
      event.preventDefault();
      const shown = board().querySelector(`.card[data-card="${openCard}"]`);
      if (shown) shown.hidden = true;
      dialog.close();
      write(path, body, () => { if (shown) shown.hidden = false; }).then(ok => ok && toast('Card deleted.'));
    } else if (inDialog) {
      event.preventDefault();
      const button = event.submitter;
      if (button) button.disabled = true;
      const id = openCard;
      write(path, body).then(async ok => {
        if (button) button.disabled = false;
        if (!ok || openCard !== id) return;
        toast(path.endsWith('/attachments') ? 'File attached.' : path.startsWith('/attachments') ? 'File removed.' : 'Card saved.');
        await loadCard(id);
      });
    } else if (form.matches('.add-lane') || path.startsWith('/lanes/')) {
      event.preventDefault();
      write(path, body).then(ok => ok && form.reset());
    }
  });

  // --- Other windows --------------------------------------------------------

  const shown = board();
  if (shown && window.EventSource) {
    const me = Number(shown.dataset.user);
    const stream = new EventSource('/broadcasting?channel=private-board.' + shown.dataset.board);
    // On every opening, the first included: what was sent while closed is lost.
    stream.addEventListener('open', refresh);
    stream.addEventListener('changed', event => {
      let by = 0;
      try { by = JSON.parse(JSON.parse(event.data).data).by; } catch { /* still refresh */ }
      refresh();
      if (by !== me) toast('Someone else changed the board.');
    });
    // A stream that was refused or dropped: the board may no longer be shared
    // with this account, which the fetch finds out.
    stream.addEventListener('error', () => setTimeout(refresh, 1000));
  }
})();
