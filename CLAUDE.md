# 2peer

Archived Electron screen sharing app. See [README](README.md) for run commands and [architecture](docs/architecture.md) for design and privacy details.

- Use Node.js 24. Run npm from the repository root.
- Keep TypeScript strict. The main process and sandboxed preload are bundled separately as CommonJS. Vite builds the React renderer.
- Keep system access in src/main and expose narrow operations through src/preload. Share settings and ID rules through src/shared.
- Keep call resources scoped to a Session. Exercise stale events, duplicate messages and teardown when changing the protocol.
- Use the existing palette and typography in src/renderer/colormap.css and src/renderer/index.css.
- Run npm run check, npm test, npm run build and npm run test:rtc. Test real capture and public discovery separately when changing those paths.
- Keep the project source-only. Do not publish installers or bump versions for maintenance.
