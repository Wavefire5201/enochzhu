# listening worker

Spotify proxy behind the site's live listening feed (chip, `/now` widgets,
terminal `nowplaying`). Standalone Cloudflare Worker — the SvelteKit build
stays 100% static (ADR 001); this is the only stateful piece and it is
deliberately removable.

- One endpoint: `GET /` → `{ nowPlaying, tracks: [{ name, artist, album, cover, url, nowPlaying, playedAt }] }`
- Upstream is Spotify's `currently-playing` + `recently-played`; the assembled
  feed is cached per colo for 10s, so visitor traffic does not fan out to Spotify.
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
   as worker secrets. A rotated refresh token is kept in KV (`spotify:refresh`).
3. `bun run deploy`, then paste the deployed URL into `LISTENING_ENDPOINT`
   in `src/lib/listening/store.svelte.ts` back in the site.

## dev / test

```sh
bun run dev     # wrangler dev
bun run check   # tsc
bun test        # trim.ts unit tests
```
