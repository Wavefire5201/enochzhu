# listening worker

Spotify proxy behind the site's live listening feed (chip, `/now` widgets,
terminal `nowplaying`). Standalone Cloudflare Worker — the SvelteKit build
stays 100% static (ADR 001); this is the only stateful piece and it is
deliberately removable.

- One endpoint: `GET /` → `{ nowPlaying, tracks: [{ name, artist, album, cover, url, nowPlaying, playedAt }] }`
- Upstream is Spotify's `currently-playing` + `recently-played`, polled by a
  cron (every minute; every 5 once idle for 30 min; `recently-played` only when
  the track changes) into KV (`spotify:state`). Visitors only read KV, so
  Spotify traffic is ~1.5k calls a day however many tabs are open. The old
  per-request fetch exhausted the account's Development Mode quota (HTTP 429,
  `QUOTA_EXCEEDED`, 2026-12); on a 429 the cron now backs off (an hour for
  quota, else `Retry-After`).
- **Re-login every 6 months.** Spotify expires refresh tokens 6 months after
  login. With `NTFY_URL` set, the worker sends a daily reminder from day 165,
  and a notice if the token is rejected; then run `bun run spotify-login`.
  (Was Last.fm until 2026-12-01, when `user.getRecentTracks` started requiring
  a Pro subscription: HTTP 403, error 33.)
- CORS is scoped to the origins in `ALLOWED_ORIGINS`.
- Any failure returns a non-200; the site treats that as "hidden", never an
  error state.

## setup

```sh
bun install
bun run types          # regenerate worker-configuration.d.ts after config edits
```

1. Create an app at developer.spotify.com/dashboard (Web API), redirect URI
   `http://127.0.0.1:8791/callback`.
2. `bun run spotify-login`: enter the client ID/secret, approve in the browser;
   it stores `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN`
   as worker secrets, clears any rotated token / cached access token / back-off
   from KV, and records the login time (`spotify:authorized_at`).
3. `bun run deploy`, then paste the deployed URL into `LISTENING_ENDPOINT`
   in `src/lib/listening/store.svelte.ts` back in the site.

## dev / test

```sh
bun run dev     # wrangler dev
bun run check   # tsc
bun test        # trim.ts, feed-state.ts, visit unit tests
```
