# Deploying Home, Made

Home, Made is a single-player project app. Username login, project saving, Build, Decorate, Explore, and project sharing work without a world server, WebSockets, or a hosted database.

## Vercel

1. Commit and push the application changes.
2. Use the Vite framework preset, build command `npm run build`, and output directory `dist` (configured in `vercel.json`).
3. Remove the old `VITE_WORLD_URL` environment variable if it was added. It is no longer used.
4. Redeploy the Vercel project. No Render service or persistent server is required.

## Projects and sharing

- Enter a username to open the project library. This is a local profile, not a password-protected account.
- Projects and avatar preferences save in IndexedDB on this browser, grouped by username. Signing in with the same username on a different device does not transfer them.
- Create a new project or open a saved project for editing or viewing.
- Invite creates a compressed snapshot link. View-only links open in Explore; editable links open an independent editable copy. Later edits do not update an existing shared link.
- Links contain the project data in the URL fragment. Large image-heavy projects may exceed the link size limit; download a project file and use Open project file instead.
- Download project files to keep backups or transfer projects between devices. Clearing site storage removes local projects.

## Optional background removal

The browser remover works without API keys. To enable the optional hosted remover, add `LEONARDO_API_KEY` or `REMOVE_BG_API_KEY` in Vercel Environment Variables and redeploy. The included `api/background-removal.js` is a Vercel Function; keys never go into the browser bundle. Without a provider, the browser remover is used automatically.

## Local development

Run `npm ci` and `npm run dev`, then open http://localhost:3000. Use `npm run build` and `npm start` to check the production build.

Existing local world data is left untouched in `data/world.json`. On the first local login for a username, development mode imports that user's old house and browser draft into the project library. This migration is local only and is not exposed in the Vercel deployment. Previously downloaded home backups can also be opened as project files.
