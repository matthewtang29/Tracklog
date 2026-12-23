# Pondmates

Blend your music with a friend, even if one of you uses Apple Music and the other uses Spotify. Each person picks songs they love (or uploads their music export) and designs a duck. If your tastes meet, your two ducks float onto a shared pond carrying the record you have most in common, and you get a 30-song mix.

## Stack

- **Front end:** React, TypeScript, Vite, hand-drawn SVG
- **Back end:** Node.js, Express, Zod
- **Database:** PostgreSQL, plain SQL (no ORM)
- **Testing and delivery:** Vitest, Playwright, Docker, GitHub Actions

## Run it

Needs Node 24 or newer. There is no database to install: without a `DATABASE_URL`, the app runs Postgres compiled to WebAssembly (PGlite) and keeps its data in `.data/`.

```
npm install
npm run dev        # http://localhost:5173
npm run seed       # optional: made-up pairs for the local pond (stop the app first)
npm test           # API, SQL and file import tests
npm run build && npm run test:e2e
```

Or run it as it would be in production, with a real Postgres: `docker compose up --build`

## How it works

1. The first person creates a blend and gets a link with a random code. The friend opens it and joins. There are no accounts: each browser keeps a secret token, and the database stores only its hash.
2. The services spell songs differently ("Get You (feat. Kali Uchis)" and "Get You"), so songs, artists and albums are matched on a [cleaned key](shared/normalize.ts).
3. The [`listening` view](server/migrations/001_init.sql) turns plays into a share of each person's listening, so 20,000 plays and 10 hand-picked songs compare fairly.
4. [`match.sql`](server/sql/match.sql) ranks shared albums by the smaller of the two shares, so one person's obsession can't win alone. With no shared album, it falls back to a shared artist.
5. [`playlist.sql`](server/sql/playlist.sql) builds the mix with window functions: songs you both play, then shared artists, then turns between your favourites.
6. The pond uses keyset pagination, so late pages cost the same as the first.

| Endpoint | What it does |
| --- | --- |
| `GET /api/pond?cursor=` | One page of public pairs |
| `POST /api/blends` | Start a blend |
| `GET /api/blends/:code` | See a blend |
| `POST /api/blends/:code/join` | Join it and get the result |
| `DELETE /api/blends/:code` | Delete it (needs one of the two tokens) |

## Why there's no "Log in with Spotify"

Spotify limits small apps to five approved users, and Apple's equivalent needs a paid developer account. Searching for songs works for everyone.

## Privacy

Exports are read in the browser, and only the top 400 songs are sent. A pair appears on the public pond only if both people agree, and either one can delete it.
