# Chirper

A small message board, the app of Laravel's Chirper tutorial written with Marrow. Visitors sign up and sign in; signed-in people post chirps of up to 255 characters, read everyone's newest first, edit and delete their own, and get a mail when somebody else posts. An admin (`marrow user:admin <email>`) may edit and delete any chirp.

## Run it

Needs Blood 0.0.28 and the `marrow` command (see [the root README](../../README.md#install)). From this folder:

```bash
mkdir -p vendor/marrow
rsync -a --delete --exclude '*_tests.blood' ../../marrow/ vendor/marrow/
printf 'APP_ENV=local\n' > .env    # only if there is no .env yet
marrow key:generate                # once: stay signed in across restarts
marrow dev
```

Open http://localhost:3000 (another port: `APP_PORT=3917 marrow dev`). `marrow dev` migrates, serves and works the queue. Register two accounts, post from one, and the mail to the other is printed in that terminal: nothing is sent until `MAIL_PORT` names a mail server.

With `marrow serve` instead of `dev`, run `marrow migrate` first and `marrow queue:work` beside it, or no mail goes out.

## Tests

```bash
marrow test
```

The first build takes a few minutes.

## The copy of the framework

An app made by `marrow new` carries Marrow in `vendor/marrow/`. Here that folder is left out of git and copied from `../../marrow`, so the example is built against the framework beside it; repeat the `rsync` after the framework changes. It cannot be a member of the repository's workspace, because its names (`routes`, `app`, `models`) are those of `blog/`.

## How it was made

```bash
marrow new chirper
marrow make:resource chirp message:string timestamps
marrow make:job notify_others
marrow make:mail new_chirp
```

Then by hand:

- `http/handlers/chirps.blood`: the feed with the compose box, redirects back to it, and the job queued by `store`
- `resources/views/chirps.blood`: the feed and each chirp with its writer and age
- `models/chirp_authors.blood`: the writers' names in one query
- `jobs/notify_others.blood`, `mail/new_chirp.blood`: the mail to everyone else
- `routes/web.blood`: the shared public pages taken out, since chirps are private
- `resources/views/home.blood`, `public/app.css`: words and looks
- `tests/chirps_tests.blood`: the app's behaviour
