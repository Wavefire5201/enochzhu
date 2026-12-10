/**
 * One-time Spotify login: authorize in the browser, then store client id,
 * secret and refresh token as worker secrets. Nothing is printed or written to disk.
 * App setup: developer.spotify.com/dashboard → Web API, redirect URI below.
 */
const PORT = 8791;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const SCOPES = "user-read-currently-playing user-read-recently-played";

const id = process.env.SPOTIFY_CLIENT_ID || prompt("Spotify client ID:")?.trim();
const secret = process.env.SPOTIFY_CLIENT_SECRET || prompt("Spotify client secret:")?.trim();
if (!id || !secret) throw new Error("client id and secret are required");

const state = crypto.randomUUID();
const auth = new URL("https://accounts.spotify.com/authorize");
auth.search = new URLSearchParams({ client_id: id, response_type: "code", redirect_uri: REDIRECT, scope: SCOPES, state }).toString();

const code = await new Promise<string>((resolve, reject) => {
	const server = Bun.serve({
		hostname: "127.0.0.1",
		port: PORT,
		fetch(req) {
			const u = new URL(req.url);
			if (u.pathname !== "/callback") return new Response("not found", { status: 404 });
			const c = u.searchParams.get("code");
			setTimeout(() => server.stop(), 100);
			if (u.searchParams.get("state") !== state || !c) {
				reject(new Error(`authorize failed: ${u.searchParams.get("error") ?? "bad state"}`));
				return new Response("Login failed, see terminal.");
			}
			resolve(c);
			return new Response("Logged in. You can close this tab.");
		},
	});
	console.log(`Open this URL and approve:\n\n${auth}\n`);
});

const res = await fetch("https://accounts.spotify.com/api/token", {
	method: "POST",
	headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${btoa(`${id}:${secret}`)}` },
	body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT }),
});
const j = (await res.json()) as { refresh_token?: string; scope?: string; error?: string };
if (!res.ok || !j.refresh_token) throw new Error(`token exchange failed: ${res.status} ${j.error ?? ""}`);
console.log(`Granted scopes: ${j.scope}`);

const proc = Bun.spawn(["bunx", "wrangler", "secret", "bulk"], { cwd: `${import.meta.dir}/..`, stdin: "pipe", stdout: "inherit", stderr: "inherit" });
proc.stdin.write(JSON.stringify({ SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: j.refresh_token }));
proc.stdin.end();
process.exit(await proc.exited);
