# Pondmates

Blend your music with a friend, even if one of you uses Apple Music and the other uses Spotify. Each person uploads their whole library. Every song and play is compared: totals, top artists, songs and albums, genres, forgotten favourites, most skipped, what you share, and what each of you should hear next. You get a 50-song playlist, then you each dress a duck, and the two swim off onto a shared pond with the record you have most in common on their backs.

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

## Put it online

[`render.yaml`](render.yaml) sets it up on Render's free plan, with a free Postgres on Neon. In Render choose **New > Blueprint**, pick this repo, and paste Neon's connection string when it asks for `DATABASE_URL`. Tables are created on the first start. Any host that runs a Dockerfile works too.

## How it works

1. The first person creates a blend and gets a link with a random code. The friend opens it and joins. There are no accounts: each browser keeps a secret token, and the database stores only its hash.
2. The services spell songs differently ("Get You (feat. Kali Uchis)" and "Get You"), so songs, artists and albums are matched on a [cleaned key](shared/normalize.ts).
3. The [`listening` view](server/migrations/001_init.sql) turns plays into a share of each person's listening, so 20,000 plays and 2,000 plays compare fairly.
4. [`match.sql`](server/sql/match.sql) ranks shared albums by the smaller of the two shares, so one person's obsession can't win alone. With no shared album, it falls back to a shared artist.
5. [`playlist.sql`](server/sql/playlist.sql) builds 50 songs by the four rules [Spotify's engineers published for Blend](https://engineering.atspotify.com/2021/12/a-look-behind-blend-the-personalized-playlist-for-youand-you/): relevant, democratic, equal and coherent. It's redrawn daily with a weighted random draw that is seeded by the date.
6. The playlist downloads as a CSV that playlist tools can load into Apple Music or Spotify.
7. Every number on the result page is its own query in [`server/sql`](server/sql).
8. The pond uses keyset pagination, so late pages cost the same as the first.

| Endpoint | What it does |
| --- | --- |
| `GET /api/pond?cursor=` | One page of public pairs |
| `POST /api/blends` | Start a blend |
| `GET /api/blends/:code` | See a blend |
| `POST /api/blends/:code/join` | Join it and get the result |
| `PATCH /api/blends/:code/duck` | Dress your own duck, and choose whether the pair is public |
| `DELETE /api/blends/:code` | Delete it (needs one of the two tokens) |

## Why there's no "Log in with Spotify"

Spotify limits small apps to five approved users, and Apple's equivalent needs a paid developer account. Both services let anyone download their own data, and that holds more than the login would: full play counts, and for Spotify every stream ever.

## Privacy

Exports are read in the browser, and only the song list with its play data is sent. A pair appears on the public pond only if both people agree, and either one can delete it.
