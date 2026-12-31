// The shop's extras. Everything here also works without this file: the forms
// post normally, the cart has its own page and the pictures are plain links.
(() => {
  const root = document.documentElement;
  root.classList.add('js');

  // Those of the page shown: `page` sets them.
  let drawer, body, badge;
  // Each cart request waits for the one before: the cart is in a cookie, so two
  // at once would each save over the other.
  let queue = Promise.resolve();
  let opener = null;

  // `held` names the product whose row had the keyboard, or is null.
  function show(markup, held) {
    if (!body) return;
    body.innerHTML = markup;
    const count = Number(body.firstElementChild?.dataset.count ?? 0);
    if (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
      badge.parentElement.setAttribute('aria-label', `Cart, ${count} ${count === 1 ? 'item' : 'items'}`);
    }
    // Keep the keyboard where it was, or in the drawer if that line is gone.
    if (held !== null && drawer.open) {
      const again = body.querySelector(`input[name="product"][value="${CSS.escape(held)}"]`)?.form;
      (again?.querySelector('input[type="number"]') ?? drawer.querySelector('[data-drawer-close]')).focus();
    }
  }

  function cartRequest(url, form) {
    // Read now: a disabled button loses the focus before the answer arrives.
    const held = form && drawer.contains(form) ? form.elements.product.value : null;
    const send = async () => {
      const options = { credentials: 'same-origin', headers: { 'X-Shop': 'drawer' } };
      if (form) {
        options.method = 'POST';
        options.body = new URLSearchParams(new FormData(form));
      }
      const response = await fetch(url, options);
      const type = response.headers.get('content-type') || '';
      if (!response.ok || response.redirected || !type.startsWith('text/html')) throw new Error(`cart: ${response.status}`);
      show(await response.text(), held);
    };
    queue = queue.then(send, send);
    return queue;
  }

  function openDrawer(from) {
    if (!drawer.open) {
      opener = from;
      drawer.showModal();
    }
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('[data-cart-open]');
    // On the cart page itself the link stays a link.
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || location.pathname === '/cart') return;
    if (typeof drawer?.showModal !== 'function') return;
    event.preventDefault();
    openDrawer(link);
    cartRequest('/cart/drawer').catch(() => { location.href = link.href; });
  });

  // Quantity steppers.
  function limit(input) {
    const stepper = input.closest('[data-stepper]');
    if (!stepper) return;
    const value = Number(input.value);
    stepper.querySelector('[data-step="-1"]').disabled = value <= Number(input.min);
    stepper.querySelector('[data-step="1"]').disabled = value >= Number(input.max);
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-step]');
    if (!button) return;
    const input = button.closest('[data-stepper]').querySelector('input');
    const next = (Number(input.value) || 0) + Number(button.dataset.step);
    input.value = String(Math.min(Number(input.max), Math.max(Number(input.min), next)));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    limit(input);
    if (button.disabled) input.focus();
  });
  // In the cart a changed quantity is saved at once.
  let pending;
  document.addEventListener('change', event => {
    const input = event.target;
    if (!input.matches?.('[data-stepper] input')) return;
    const form = input.closest('form[data-set]');
    if (!form) return;
    clearTimeout(pending);
    pending = setTimeout(() => { if (form.isConnected && form.checkValidity()) form.requestSubmit(); }, 500);
  });

  // Form feedback: the browser's own rules, said beside the field.
  function problem(field) {
    const v = field.validity;
    if (v.valueMissing) return 'Fill this in.';
    if (v.rangeOverflow) return `At most ${field.max}.`;
    if (v.rangeUnderflow) return `At least ${field.min}.`;
    if (v.stepMismatch || v.badInput) return 'Enter a whole number.';
    if (!v.valid) return field.validationMessage;
    if (field.required && field.type === 'text' && !field.value.trim()) return 'Fill this in.';
    return '';
  }
  function check(field) {
    const form = field.form;
    const id = `${field.id || field.name}-error`;
    let note = form.querySelector(`#${CSS.escape(id)}`);
    const text = problem(field);
    if (!text) {
      note?.remove();
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
      return true;
    }
    if (!note) {
      note = document.createElement('p');
      note.id = id;
      note.className = 'field-error';
      (field.closest('[data-stepper]') ?? field).after(note);
    }
    note.textContent = text;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', id);
    return false;
  }
  const checked = form => Array.from(form.elements).filter(f => f.willValidate && f.type !== 'hidden');
  const quiet = () => document.querySelectorAll('form[data-validate]').forEach(form => { form.noValidate = true; });
  // Parts fetched after this ran, and the drawer's rows, have forms too.
  document.addEventListener('marrow:part', quiet);
  document.addEventListener('focusout', event => {
    const field = event.target;
    if (field.form?.matches('[data-validate]') && field.willValidate && field.value !== '') check(field);
  });
  document.addEventListener('input', event => {
    if (event.target.getAttribute?.('aria-invalid')) check(event.target);
    if (event.target.matches?.('[data-stepper] input')) limit(event.target);
  });

  document.addEventListener('submit', event => {
    const form = event.target;
    if (form.matches('[data-validate]')) {
      const bad = checked(form).filter(field => !check(field));
      if (bad.length) {
        event.preventDefault();
        bad[0].focus();
        return;
      }
    }
    const inDrawer = drawer?.contains(form);
    if ((form.matches('[data-add]') || (inDrawer && form.matches('[data-set]'))) && drawer && typeof drawer.showModal === 'function') {
      event.preventDefault();
      const button = event.submitter ?? form.querySelector('button:not([data-step])');
      if (button) button.disabled = true;
      cartRequest(form.getAttribute('action'), form)
        .then(() => { if (form.matches('[data-add]')) openDrawer(button); })
        // Signed out elsewhere, or offline: let the browser post the form.
        .catch(() => form.submit())
        .finally(() => { if (button) button.disabled = false; });
      return;
    }
    // The cart page: an ordinary post, sent once.
    if (form.method === 'post') {
      if (form.dataset.sent) { event.preventDefault(); return; }
      form.dataset.sent = '1';
    }
  });
  addEventListener('pageshow', () => document.querySelectorAll('form[data-sent]').forEach(f => delete f.dataset.sent));

  // What is set up anew on each page Marrow shows.
  function page() {
    drawer = document.getElementById('cart-drawer');
    body = drawer?.querySelector('[data-drawer-body]');
    badge = document.querySelector('[data-cart-count]');
    quiet();
    if (drawer) {
      cartRequest('/cart/drawer').catch(() => {});
      drawer.addEventListener('click', event => {
        // A click on the backdrop lands on the dialog itself.
        if (event.target === drawer || event.target.closest('[data-drawer-close]')) drawer.close();
      });
      drawer.addEventListener('close', () => opener?.focus?.());
    }

    // Filters apply as they are chosen; typing still waits for Enter or Apply.
    const filters = document.querySelector('[data-filters]');
    if (filters) {
      filters.classList.add('auto');
      filters.addEventListener('change', event => {
        if (event.target.matches('select, input[type="checkbox"]')) filters.requestSubmit();
      });
      filters.addEventListener('submit', event => {
        // Leave unset filters out of the address.
        event.preventDefault();
        const query = new URLSearchParams(new FormData(filters));
        for (const [key, value] of Array.from(query)) {
          if (value === '' || (key === 'sort' && value === 'newest')) query.delete(key);
        }
        const rest = query.toString();
        const address = filters.getAttribute('action') + (rest ? `?${rest}` : '');
        if (window.Marrow) window.Marrow.visit(address);
        else location.assign(address);
      });
    }

    // The gallery: thumbnails change the large picture; arrows move along them.
    const gallery = document.querySelector('[data-gallery]');
    if (gallery) {
      const main = gallery.querySelector('[data-main]');
      const thumbs = Array.from(gallery.querySelectorAll('[data-thumb]'));
      const pick = thumb => {
        main.src = thumb.getAttribute('href');
        main.alt = thumb.querySelector('img').alt;
        thumbs.forEach(t => t === thumb ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'));
      };
      gallery.addEventListener('click', event => {
        const thumb = event.target.closest('[data-thumb]');
        if (!thumb || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        pick(thumb);
      });
      gallery.addEventListener('keydown', event => {
        const at = thumbs.indexOf(event.target.closest('[data-thumb]'));
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (at < 0 || !step) return;
        event.preventDefault();
        const next = thumbs[(at + step + thumbs.length) % thumbs.length];
        next.focus();
        pick(next);
      });
    }
  }
  page();
  // Marrow swaps pages in without running this file again.
  document.addEventListener('marrow:navigated', page);
})();
