# Marrow

A small Rails/Laravel-style web framework written in Blood (first slice).

- `marrow/`: the framework: resource routes, form params, validation, auto-escaped layout and form helpers, responses, signed-cookie sessions and CSRF tokens.
- `blog/`: an example app: a `Post` model on SQLite, a controller, views, migrations and tests.

```bash
blood test
```

```bash
cd blog && blood run
```

The app listens on http://localhost:3000 and keeps its data in `blog.db` in the directory you run it from.

## Sessions and CSRF

- Sessions live in a cookie signed with `APP_KEY` (at least 32 bytes). Without it the app uses a temporary key and sessions end on restart. The cookie is signed, not encrypted: never put a secret in it.
- `session.flash("Saved.")` shows a message on the next page that calls `session.take_notice()`.
- After a rejected form, `session.remember(..)` keeps the errors and input and `session.old(..)` brings them back.
- Every write needs the session's token: add `marrow.csrf_field(session.token())` to each form, or send an `X-CSRF-Token` header.
- The blog sends the cookie over plain HTTP for localhost. Set `secure: true` in `SessionConfig` behind HTTPS.

## Layout

The example app follows Laravel Rust's folders:

```text
blog/
  main.blood               starts the server
  app.blood                the application and its middleware
  routes/web.blood         URL patterns and which handler answers each
  http/handlers/           one module per resource
  models/                  table structs, queries, validation
  database/migrations/     one file per migration, listed in database/migrations.blood
  resources/views/         one module per resource
  tests/
```

Blood does not tie namespaces to folders; each file declares its own.

## Adding a resource

1. Model in `models/`, migration in `database/migrations/` (add it to `database/migrations.blood`).
2. Views in `resources/views/` under `namespace views.<name>`.
3. Handlers in `http/handlers/` under `namespace <name>`: `index`, `create`, `store`, `show`, `edit`, `update`, `destroy`.
4. In `routes/web.blood`: a route id base, `marrow.resources(..)`, and the `match` over `marrow.Action`.

## Not there yet

Code generator, sign-in, model associations, static assets, server-side session storage.
