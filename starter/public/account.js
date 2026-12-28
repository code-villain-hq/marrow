// Prebuilt pages show the signed-out menu. This puts the visitor's own in its
// place. Without JavaScript the "Sign in" link still works.
fetch('/_account', { credentials: 'same-origin' })
  .then(response => response.ok ? response.text() : null)
  .then(menu => {
    const place = document.querySelector('body > [data-account]');
    if (place && menu) place.innerHTML = menu;
  })
  .catch(() => {});
