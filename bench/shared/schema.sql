-- Applied to each app's database by run.sh: identical for both.
-- AUTOINCREMENT because both frameworks' `id` columns have it, and because
-- `marrow.migrate` rebuilds plain `INTEGER PRIMARY KEY` tables that way: with
-- plain keys here, only Marrow's inserts would write sqlite_sequence too.
CREATE TABLE posts(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, body TEXT NOT NULL, author TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE notes(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, body TEXT NOT NULL);
CREATE TABLE members(id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i < 1000)
INSERT INTO posts(title, body, author, created_at)
SELECT 'Post number ' || i, 'This is the body of post ' || i || '. It is long enough to look like a short paragraph of text in a list of posts.', 'Ada Lovelace', '2026-01-01 12:00:00' FROM n;
