# PDF Manager

PDF Manager is a desktop app for browsing local PDFs and finding YouTube videos by filename.

Use **Choose Folder** to select a parent folder, then click **Get SubFolders**.
Select a subfolder to list its `.pdf` files.

- Use the PDF icon to open a file or the trash icon to delete it. Right-click a filename to rename it.
- The red YouTube button in the viewer opens a browser search without an API key.
  **Player** lets you search and watch videos inside the app.
- Choose a user with the download icon beside **Latest**. Use the save icon to mark a PDF as
  last played. Click the filename beside **Latest** to highlight it in the current list.

## Optional setup

Local PDF browsing needs no credentials. For optional services, edit `.env` in the project root
during development. On Windows, the installed app uses `%APPDATA%\pdf-manager-v2\.env`.
Keep credentials out of version control. Restart PDF Manager after changes.

- For **Player**, enable [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com).
  [Create a key](https://console.cloud.google.com/apis/credentials), restrict it to that API and
  set `YOUTUBE_API_KEY`. Player searches for the filename without `.pdf` and shows results for Greece.
- For the user list and last played files, set `API_KEY`, `CF_ACCESS_CLIENT_ID` and
  `CF_ACCESS_CLIENT_SECRET` for the PDF Manager API.

## Commands

Use pnpm 11. pnpm downloads Node.js 24 for the project, so the Node.js version on your machine
does not matter.

```sh
pnpm install
pnpm dev

pnpm lint
pnpm typecheck
pnpm format        # Rewrite files with Prettier

pnpm build         # Typecheck and build the app
pnpm start         # Preview the build
pnpm build:unpack  # Package without an installer

pnpm build:win
pnpm build:mac
pnpm build:linux
```
