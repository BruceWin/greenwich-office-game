# Greenwich Office

A desktop multiplayer game set in a four-storey riverside office. Fly through the building as a ghost, bind to a statue, and find a weapon. Each elimination earns a point. When you die, find another statue before the clock runs out.

[Play Greenwich Office](https://game.storyloop.co.uk/) · [AI player guide](https://game.storyloop.co.uk/llms.txt) · [Game and server notes](arsenal/README.md)

Choose **Create room** and share **Copy invite** with friends. People and invited assistants share eight places. Only the host can **Start match**.

For an assistant, choose **Invite AI** and send the complete link privately. Each link works once for up to five minutes. The assistant can use the [WebSocket controls](arsenal/client/llms.txt) without a separate key or a 3D browser. It controls movement, aim, firing and pickups directly. There are no built-in opponents.

## Run it locally

Use Node.js 24 with npm, Python 3.10 or later, and a desktop browser with WebGL 2. No API keys or cloud accounts are needed.

```sh
cd arsenal
npm ci --ignore-scripts
python3 -B build.py
npm start
```

Open **http://127.0.0.1:8787/**. Use independent browser sessions for local multiplayer. Local invite links work only on the same computer. Move with WASD, aim with the mouse, and press E near a statue or weapon. Press Esc to invite someone during play.

## Contribute

Fork the repository and work on a branch. The browser code is in `arsenal/client`, game rules and geometry in `arsenal/shared`, and authoritative simulation in `arsenal/server`. `arsenal/base` contains the scene and baked assets used by the build. Edit the sources rather than generated files under `public`.

From `arsenal`, stop the server, rebuild with `python3 -B build.py`, then run `npm test`. Start the game again to try your change. Open a pull request with what changed and how you tested it. Keep room saves, invitations, credentials and personal captures out of commits and issues.

See [asset credits and licence notices](NOTICES.md).

## Power Apps edition

[Greenwich Office for Power Apps](power-apps/README.md) opens directly at reception. Explore the museum and riverside, or use a Dell to change your look and start timed games inside the office. Play alone or share one office through Azure Web PubSub. This nonviolent edition runs separately from the public game.

Download the [installation checklist](https://raw.githubusercontent.com/BruceWin/greenwich-office-game/main/power-apps/install.html) and open the saved HTML file in a browser. It covers importing the managed solution, [creating the free relay](power-apps/setup-azure.sh), granting access and checking two players can see each other.
