# Greenwich Office: Opening Shift

A fully local single-player edition of Greenwich Office for Microsoft Power Apps code apps. Wake a Dell on each of the four floors, then return to ground-floor reception within eight minutes. Each restored floor earns 1,000 points; finishing adds 10 points per remaining second. A personal best is stored only in this browser, when storage is available. Untimed exploration keeps the original office interactions and optional relay.

The app includes the actual solo v38 office, Kestrel and both Bryce characters, animations, furniture, exhibits, lift, stairs, desk switches, printer, espresso machine and sounds. It makes no WebSocket, fetch, connector or external asset requests at runtime. It needs no game server, Azure resource or app registration. Power Apps itself supplies its normal authentication and hosting.

## Build and preview

Use Node.js LTS 22.12+ or 24, npm, Python 3.10+, and `libdeflate-gzip` on PATH. FFmpeg and Blender are not required. From this directory:

```sh
npm ci
npm run build
npm run preview
```

The deployment directory is **`power-apps/dist/`**, with **`index.html`** as its entry point. Keep the entire directory together. All script, style and image references are relative, including at a nested hosting URL. `npm run dev` rebuilds the generated sources and starts Vite with Microsoft's Power Apps plugin; after initialization, it also prints the tenant's Local Play link.

WASD or arrows move, Shift runs, dragging the scene turns the camera, E uses the nearby switch or door, Space jumps, F opens the floor plan, and P or Escape pauses. The lift is left of the glass office doors; stairs are right. Inside the lift, use G/0, 1, 2 or 3. V cycles characters. The app never requests pointer lock or fullscreen, and pauses when focus leaves the app or the tab becomes hidden. Desktop Chrome/Edge with WebGL 2 and graphics acceleration is the intended platform.

## Initialize and publish locally

This project pins `@microsoft/power-apps-cli` 1.6.0, SDK 1.7.0, and Microsoft's Vite plugin. Use the current npm CLI, not the older `pac code` commands. The owner must enable code apps in the target environment and complete Microsoft sign-in. From this directory, initialize using your environment through the CLI's interactive prompts:

```sh
npm run pa -- app init --display-name "Greenwich Office" --build-path dist --file-entry-point index.html
npm run build
npm run pa -- app push
```

Initialization writes `power.config.json`. This file and `.power/` are ignored; keep tenant, environment, app IDs and all credentials local. Do not add connector configuration or secret values to this repository. Publishing, identity setup, sharing, licensing and testing in the actual tenant remain the deployment owner's responsibility. The game has no custom identity or persistence service.

## Host contract

- Serve `dist/index.html`, `dist/three.min.js`, `dist/icon.svg` and `dist/assets/*` from the app's own origin. Do not serve source files, node_modules or local Power Apps configuration as part of the deployment.
- No CSP exceptions are needed: `script-src 'self'; connect-src 'none'; worker-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; media-src 'self' data:`. Game scripts are external; packed meshes and tracks decompress from in-memory Blob streams, not data-URL fetches. Module preload is disabled.
- An iframe needs script execution and its ordinary origin. Pointer lock, fullscreen, popups, top navigation and external-game network access are not required. Development Local Play may separately require Chrome/Edge local-network permission, as documented by Microsoft.
- Build output is about 6.1 MiB uncompressed, including the existing sound bank and Three.js. Sound starts only after a user gesture. No score, identity or telemetry is sent by the game.

`solo/` freezes the approved v38 source from the existing Greenwich Office solo edition. `build.py` retains its lossless mesh and animation packing, and reuses the bundled Three.js and sound bank from `../arsenal/base`. `shift.js` adds only the solo objective; `shift.css` styles its small HUD. Generated files are ignored. The multiplayer `arsenal` build and server are unchanged.

See [asset credits](../NOTICES.md), [Microsoft's code-app quickstart](https://learn.microsoft.com/en-us/power-apps/developer/code-apps/how-to/create-an-app-from-scratch) and [CSP reference](https://learn.microsoft.com/en-us/power-apps/developer/code-apps/how-to/content-security-policy).
