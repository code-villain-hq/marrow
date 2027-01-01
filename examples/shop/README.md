# Shop

A demo shop written with Marrow. Catalogue pages are public and cached; the cart belongs to the visitor, guest or signed in; ordering and order history need an account. There is no payment and there are no card fields. Every product and account is made up.

## Run it

Needs Blood 0.0.30 and the `marrow` command (see [the root README](../../README.md#install)).

```bash
cd examples/shop
mkdir -p vendor/marrow
rsync -a --delete --exclude '*_tests.blood' ../../marrow/ vendor/marrow/
printf 'APP_ENV=local\n' > .env    # only if there is no .env yet
marrow key:generate                # once: stay signed in across restarts
marrow migrate
marrow db:seed                     # products, pictures and two accounts
marrow products:fill               # optional: 50 made-up products more
marrow dev                         # server and queue worker
```

Open http://localhost:3000. The two made-up accounts and their passwords are in `database/seeders.blood`: a shopper, and an admin who can add, edit and delete products and upload pictures. The order confirmation is printed in the terminal by the queue worker.

`marrow test` runs the tests.

## Where things are

| | |
|---|---|
| Public pages (`/`, `/categories`, `/products`) | `http/handlers/shop.blood`, `routes/web.blood` |
| Filtering, sorting, pagination | `services/catalog.blood` |
| Cart (in the session) | `services/cart.blood`, `http/handlers/basket.blood` |
| Checkout and order history | `http/handlers/checkout.blood` |
| Confirmation job and mail | `jobs/order_confirmation.blood`, `mail/order_placed.blood` |
| Further pictures | `http/handlers/photos.blood` |
| Styles and script | `public/app.css`, `public/shop.js`, served with a content hash in the address |

A shared page holds no CSRF token, so the add-to-cart form is a lazy personal part; without JavaScript a link opens it on its own page.
