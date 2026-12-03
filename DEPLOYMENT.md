# Deploying Home, Made

The Vite website can run on Vercel. The current world server stores players and houses in a JSON file and broadcasts live changes within one Node process. Run that server as one persistent instance with a persistent disk; a static Vite deployment does not run it. Do not run this file-based world on ephemeral function storage or multiple replicas.

## Current Vercel site: connect the missing backend

The website is `https://home-made-ecru.vercel.app`. On inspection, both `/api/health` and `POST /api/session` returned Vercel's `404 NOT_FOUND`. The website deployed successfully; the world API is not present at that address. Rebuilding this static website alone does not start the world server.

The included `render.yaml` prepares a single Node service in Singapore with a 1 GB persistent disk, health checks, and the correct allowed website origin. **Deploying this Blueprint creates paid resources.** Review [Render's pricing](https://render.com/pricing) before confirming creation; [persistent disks require a paid service](https://render.com/docs/disks). No cloud resources have been created by adding this file.

1. Commit and push `render.yaml` and the application changes to the GitHub repository.
2. In Render, choose **New → Blueprint**, connect `mdluspo/home-made`, review the service and disk, and deploy it. See [Render Blueprints](https://render.com/docs/infrastructure-as-code).
3. Copy the service's actual HTTPS URL from Render. Do not assume the service name determines the final URL.
4. Open `https://YOUR-ACTUAL-SERVER/api/health` and confirm it returns `{"service":"home-made","ready":true}`.
5. In this Vercel project's **Settings → Environment Variables**, set `VITE_WORLD_URL` to that actual HTTPS server URL for **Production**. No `/api` suffix and no `localhost` address.
6. Redeploy the Vercel website, then join at `https://home-made-ecru.vercel.app`.

The backend starts a new empty hosted world unless you migrate an existing world as described below. Browser drafts stay on their existing device. If you use a different backend host, keep the same environment settings and persistent disk arrangement.

## World server

Use a Node web service on a host with persistent disks (or your own server):

- Node version: 22 or newer.
- Install/build command: `npm ci && npm run build`.
- Start command: `npm start`.
- Instances: one. Enable WebSocket connections; forward `/live` to the same process as `/api`.
- Set `WORLD_DATA_DIR` to the mounted persistent directory, for example `/var/data/home-made`.
- Set `ALLOWED_ORIGINS` to your exact Vercel production origin, for example `https://your-project.vercel.app`. Add a custom domain or preview origin with commas if needed. Wildcards are not accepted.
- Let the host supply `PORT`.
- Optionally set `LEONARDO_API_KEY` or `REMOVE_BG_API_KEY` on this server. These keys must never have a `VITE_` prefix.

Visit `https://YOUR-SERVER/api/health`. It should return `{"service":"home-made","ready":true}`. An HTML page or 404 means the Node API is not being reached.

To carry local houses over, stop the local server, back up `data/world.json`, and copy it to `world.json` in the persistent directory **before** starting the hosted server. Do not commit this file or overwrite an existing live world.

## Vercel website

1. Keep the Vite framework preset. The included `vercel.json` builds the frontend into `dist`.
2. In Project Settings → Environment Variables, add `VITE_WORLD_URL=https://YOUR-SERVER` for Production (and Preview if desired). Use HTTPS with no `/api` suffix.
3. Redeploy. Vite embeds this public address at build time, so changing it requires a new build.
4. Open the Vercel URL. The username screen appears first on each page load, including when a username is remembered. The game opens only after the live server confirms the connection.
5. Join from a second tab with a different username, then walk outside and check both players can see each other. Claim a lot, build, refresh, and join with the same username to verify persistence.

The world server can also host the complete website itself with `npm start`; in that setup leave `VITE_WORLD_URL` empty.

## Troubleshooting

- Login reports unavailable: check `/api/health` on the world server and confirm the Vercel build contains the correct `VITE_WORLD_URL`.
- Login cannot connect after the API succeeds: check `/live` WebSocket forwarding, HTTPS, and `ALLOWED_ORIGINS`. Use the exact frontend origin without a trailing slash.
- Houses disappear after a restart: `WORLD_DATA_DIR` must point at a persistent mounted disk. Local temporary storage does not persist between deployments.
- Background removal: browser processing downloads its resources on first use, then reuses cached resources. A configured server provider is used automatically; its key belongs on the world server.
