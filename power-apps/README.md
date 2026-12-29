# Greenwich Office for Power Apps

The office opens directly at reception, with no lobby or shift timer. Explore all four floors at your own pace, visit the riverside through either open vault entrance or inspect the museum’s collection of British computing and communications technology.

Press **R** near a desk chair to sit, use **WASD** or the arrow keys to roll around the office and press **R** again to stand. The chair stays where you leave it.

Press **E** to wake a Dell and **E** again to use it, standing or seated. Its simulated maker portal accepts mouse clicks or arrow keys and Enter. Appearance offers six characters, twelve looks and three custom colours per look. The browser remembers your choice when storage is available. Escape returns to the office.

Choose **Travel with everyone** to visit Hotel Aurelia. The trip ends any active challenges and brings all connected players to the grand hall. Upstairs, the two suites overlook the lagoon. To go back, press **E** at the reception Dell to the right of the stairs and choose **Return everyone**. A new arrival joins the group on its current map. The relay does not store a destination after everyone leaves.

Only the games on the Dell run against a clock. Weave through gates in **Aisle slalom**, deliver packages across three floors in **Parcel relay**, or catch moving targets in **Signal sweep**. Stop at any Dell to end an activity. Your best time for each game lasts until you close or reload the app, even if you visit the hotel or return to the entrance.

## Install in another environment

Open [install.html](install.html) in a browser or open **Configuration** on the imported Greenwich Office solution. Import the managed ZIP, not the source tree. Solo play requires no Azure resource. For multiplayer, the destination administrator must supply the new team, secure step configuration and exact WebSocket policy exception. The installed guide can look up the two IDs without reading or storing a key.

The managed ZIP comes from the solution owner separately. Microsoft includes the originating application and environment IDs in the export. Keep that export private. GitHub’s **Download ZIP** contains source code and cannot be imported into Dataverse.

For setup without a command line, follow **Azure portal** in the checklist. It covers provider registration, creating a Free F1 relay, optional administrator access and opening the Windows Plug-in Registration Tool without installing a CLI. Players need app sharing and Dataverse team membership, never Azure management roles.

Alternatively, use [setup-azure.sh](setup-azure.sh) in Azure Cloud Shell (Bash). It previews by default. With `--apply` it registers the provider if necessary, creates a dedicated resource group and requests one Free F1 Web PubSub unit. There is no paid fallback. [grant-relay-admin.sh](grant-relay-admin.sh) is optional and only for a second administrator who needs control of this relay. Neither script reads a key. Follow the checklist for the commands, verification and the remaining administrator steps.

### Rebuild the managed ZIP

Use the source environment’s unmanaged `GreenwichOffice` solution. Check the current code app is in the solution, update and publish `gw_greenwich/install.html` from this directory as its configuration page, and increment the solution version for updates. Export **Managed** to `source_managed.zip`. Do not export the default solution. The source environment may still run an earlier broker, so include the locally tested package before distributing. From this directory with the Power Platform CLI and .NET 10 SDK:

```sh
dotnet pack broker/Greenwich.OfficeBroker.csproj -c Release -o broker/artifacts
dotnet run --project broker/tests/ContractTests.csproj -c Release
work=$(mktemp -d)
pac solution unpack --packagetype Managed --zipfile source_managed.zip --folder "$work"
cmp install.html "$work/WebResources/gw_greenwich/install.html"
cp broker/artifacts/Greenwich.OfficeBroker.1.0.0.nupkg "$work/pluginpackages/gw_Greenwich.OfficeBroker/package/gw_Greenwich.OfficeBroker.nupkg"
pac solution pack --packagetype Managed --folder "$work" --zipfile GreenwichOffice_managed.zip
```

Stop on any failure. Keep both exports outside version control. Check for missing dependencies, verify the files under `CanvasApps/*_CodeAppPackages` against the published build, and inspect the nested NuGet package for the tested assembly. The assembly ships inside the package, not as a loose DLL. Test the result in a different sandbox before rollout. Keep the package identity stable when advancing the solution version.

## Shared office

Without the Dataverse join API the build runs solo and makes no external requests. With the API configured, the app starts immediately and joins one shared office in the background. Players see each other move, change clothes, sit, scan through doors and wake Dells. The lift, desktop controls, challenges and scores remain personal. Closing or hiding the tab leaves the shared office. Returning reconnects with a fresh pseudonym. If the service is unavailable you can keep playing solo.

After registering the [join broker](broker/README.md) and configuring the environment, run `npm run pa -- app add dataverse-api --api-name gw_JoinOffice` in the initialized app before building. The CLI supplies `.power/schemas/appschemas/dataSourcesInfo.ts`. The app calls the action through the Power Apps SDK and uses the short-lived URL in memory. Never put a service key or client URL in Vite variables, the bundle or Git.

Each arrival requests a fresh snapshot. With peers present the app sends changes at most ten times a second, sends a heartbeat every five seconds while idle and removes silent visitors after fifteen seconds. Connected players see occupied chairs roll and park. Clients use Azure’s session IDs to settle simultaneous claims and release chairs when riders leave. Azure Web PubSub relays these updates without storing the furniture layout for later arrivals.

## Build and preview

Use Node.js LTS 22.12+ or 24, npm, Python 3.10+, and `libdeflate-gzip` on PATH. FFmpeg and Blender are not required. From this directory:

```sh
npm ci
npm run build
npm run preview
```

The deployment directory is **`power-apps/dist/`**, with **`index.html`** as its entry point. Keep the entire directory together. All script, style and image references are relative, including at a nested hosting URL. `npm run dev` rebuilds the generated sources and starts Vite with Microsoft's Power Apps plugin; after initialization, it also prints the tenant's Local Play link.

WASD or arrows move, Shift runs, dragging turns the camera, E interacts, R sits or stands, Space jumps, F opens the floor plan, V cycles looks and backtick toggles FPS. The lift is left of the glass office doors; stairs are right. Inside the lift, use G/0, 1, 2 or 3. The game resumes when you return to the tab unless you paused it yourself with P or Escape. Use desktop Chrome or Edge with WebGL 2 and graphics acceleration. No pointer lock or fullscreen permission is needed.

## Initialize and publish locally

This project pins `@microsoft/power-apps-cli` 1.6.0, SDK 1.7.0, and Microsoft's Vite plugin. Use the current npm CLI, not the older `pac code` commands. The owner must enable code apps in the target environment and complete Microsoft sign-in. From this directory, initialize using your environment through the CLI's interactive prompts:

```sh
npm run pa -- app init --display-name "Greenwich Office" --build-path dist --file-entry-point index.html
npm run build
npm run pa -- app push
```

Initialization writes `power.config.json`. This file, `.power/` and `src/generated/` are ignored; keep tenant, environment, app IDs and all credentials local. Publishing, identity setup, sharing, licensing and testing in the actual tenant remain the deployment owner's responsibility.

## Host contract

- Serve `dist/index.html`, `dist/three.min.js`, `dist/icon.svg` and `dist/assets/*` from the app's own origin. Do not serve source files, node_modules or local Power Apps configuration as part of the deployment.
- Solo works with `connect-src 'none'`. Multiplayer requires the exact relay origin in the environment’s Code Apps `connect-src` policy. Keep the rest of the default CSP enforced. Packed meshes and tracks decompress from in-memory Blob streams. Module preload is disabled.
- An iframe needs script execution and its ordinary origin. Pointer lock, fullscreen, popups and top navigation are not required. Development Local Play may separately require Chrome/Edge local-network permission, as documented by Microsoft.
- Build output is about 7 MiB uncompressed, including the sound bank and Three.js. Sound starts only after a user gesture. The relay does not need the user’s email, Entra ID or score.

`solo/` owns the third-person office and controls. `build.py` packs meshes and animations, reuses models, finishes, Three.js and sounds from `../arsenal/base`, and extracts the workstation, marble and paint changes from `../arsenal/client/main.js`. The solo build does not start the multiplayer client or server. Generated files are ignored.

See [asset credits](../NOTICES.md), [Microsoft's code-app quickstart](https://learn.microsoft.com/en-us/power-apps/developer/code-apps/how-to/create-an-app-from-scratch) and [CSP reference](https://learn.microsoft.com/en-us/power-apps/developer/code-apps/how-to/content-security-policy).
