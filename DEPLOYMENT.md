# Deploying Home, Made

Home, Made is a single-player project app. Local profiles, project saving, Build, Decorate, and compact snapshot links work without a world server, WebSockets, or a hosted database. Image-heavy share links use optional Vercel Blob storage.

## Vercel

1. Commit and push the application changes.
2. Use the Vite framework preset, build command `npm run build`, and output directory `dist` (configured in `vercel.json`).
3. Remove the old `VITE_WORLD_URL` environment variable if it was added. It is no longer used.
4. Redeploy the Vercel project. No Render service or persistent server is required. Use Node.js 22 or newer for the included server and Blob SDK.

## Projects and sharing

- Enter a username to open the project library. This is a local profile, not a password-protected account.
- Projects and avatar preferences save in IndexedDB on this browser, grouped by username. Signing in with the same username on a different device does not transfer them.
- Create a new project or open a saved project for editing or viewing.
- Invite creates a snapshot link. View-only links open the view-only project; editable links open an independent editable copy. Later edits do not update an existing shared link. View-only is a UI mode, not DRM: recipients can download the snapshot or make a copy.
- Small snapshots are compressed into the URL fragment. With hosted sharing configured, a new link exceeding 8,000 characters uploads the full snapshot directly from the browser to Vercel Blob instead. Without it, the previous 64,000-character inline limit remains available. The short hosted link contains only the store/file reference, never an API token or publishing password. Both older inline links and hosted links can be opened.
- Hosted snapshots preserve furniture, floors, blueprints, stickers, and original sticker images. The full uncompressed snapshot must fit within the existing 24 MiB project import limit. No images are silently dropped or reduced.
- If hosted sharing is not configured, small links still work. The dialog explains the missing setup for image-heavy projects; project-file downloads remain available.
- Download project files to keep backups or transfer projects between devices. Clearing site storage removes local projects.

## Enable image-heavy project links on Vercel

1. Open this project in the Vercel dashboard, then **Storage → Create Database → Blob**. Create a **Public** store and connect it to the project and deployment environments you use. Do not select Private: recipients download snapshots directly from Blob using their shared link.
2. In the project's **Settings → Environment Variables**, confirm `BLOB_READ_WRITE_TOKEN` is present for those environments. Client uploads need this read/write token even if the store also offers OIDC credentials. Keep it server-only; never prefix it with `VITE_` or paste it into the sharing dialog.
3. Add `PROJECT_SHARING_PASSWORD`: a unique, hard-to-guess password with 16–128 characters. Do not reuse your Vercel password or the Blob token. The app only has local usernames, not authenticated accounts, so this publishing password prevents anonymous visitors from obtaining upload tokens for your store. Share it only with people you trust to publish snapshots using your storage.
4. Redeploy after connecting the store and adding both variables. Merely editing the environment does not configure an existing deployment.
5. Open **Invite**, choose view-only or editable copy, and enter the publishing password for a larger project. Press **Copy project link**. Upload progress appears while the browser sends the snapshot directly to Blob; recipients do not need the publishing password.

The upload endpoint issues ten-minute tokens scoped to a randomly named JSON snapshot, limits each upload to 24 MiB, disables overwrites, and applies a best-effort per-instance request limit. The Blob read/write token never leaves the server. For a multi-user public publishing service, replace the shared publishing password with real authentication and durable per-account quotas; the password is intended for a trusted set of publishers, not an open upload service.

Public means anyone who obtains the link can read the snapshot and its images. Do not publish sensitive images or secrets. Snapshots use unguessable filenames and are not automatically listed in the app, but they are not private account storage. To stop future downloads, delete the corresponding `projects/…json` object in the Blob dashboard; already imported or downloaded copies cannot be revoked, and cached copies may remain briefly. Repeatedly copying the completed link in the same dialog reuses the upload. Opening Invite again and publishing creates a new snapshot. Storage and transfer count toward your Vercel usage; check your plan's limits and spending controls.

Official setup and security details: [Vercel Blob client uploads](https://vercel.com/docs/vercel-blob/client-upload) and [Blob security](https://vercel.com/docs/vercel-blob/security).

## Optional background removal

The browser remover works without API keys. To enable the optional hosted remover, add `LEONARDO_API_KEY` or `REMOVE_BG_API_KEY` in Vercel Environment Variables and redeploy. The included `api/background-removal.js` is a Vercel Function; keys never go into the browser bundle. Without a provider, the browser remover is used automatically.

## Local development

Run `npm ci` and `npm run dev`, then open http://localhost:3000. Use `npm run build` and `npm start` to check the production build.

For local hosted sharing, copy `.env.example` to `.env` and supply the same public store's `BLOB_READ_WRITE_TOKEN` and your `PROJECT_SHARING_PASSWORD`. Restart the development server after changing them. Nothing is uploaded until you explicitly create a hosted project link. Links created on localhost still point to localhost; use the deployed app when sharing with another person. Without these variables, compact links and project-file imports/exports work as before.

Existing local world data is left untouched in `data/world.json`. On the first local login for a username, development mode imports that user's old house and browser draft into the project library. This migration is local only and is not exposed in the Vercel deployment. Previously downloaded home backups can also be opened as project files.
