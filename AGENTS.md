# Project guidelines

Use plain, direct language. Do not write code comments.

Keep documentation minimal: record decisions and constraints, not what the code
already shows.

Prefer simpler architecture over backward compatibility. Remove obsolete code,
schemas, data, and tests. Do not keep tests only to record past bugs.

Read [ARCHITECTURE.md](ARCHITECTURE.md) before changing the website, the server,
the app, or the artwork, and [BOT.md](BOT.md) before changing the bot or its
training.

After making changes, run `npm run lint` and fix all errors. After changing the
website's screens or player flows, also run `npm run test:ui`.

In matches on the live server, name automated players `bot_1` to `bot_6` and keep
the match data unless the user asks to delete it.
