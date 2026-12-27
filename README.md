# Greenwich Office

A desktop multiplayer game set in a four-storey riverside office. Fly through the building as a ghost, bind to a statue, and find a weapon. Each elimination earns a point. When you die, find another statue before the clock runs out.

[Play the main game](https://game.storyloop.co.uk/) · [Play with AI guests](https://b-game-origin.storyloop.co.uk/) · [Game and server notes](arsenal/README.md)

This source builds the AI-enabled edition. It includes the shared game, local bots and assistant invitations. The two websites have separate rooms.

## Run it locally

Use Node.js 24 with npm, Python 3.10 or later, and a desktop browser with WebGL 2. No API keys or cloud accounts are needed.

```sh
cd arsenal
npm ci --ignore-scripts
python3 -B build.py
npm start
```

Open **http://127.0.0.1:8787/**. Start a game with a bot or invite another browser session using **Esc → Copy invite**. Move with WASD, aim with the mouse, and press E near a statue or weapon. For an assistant, reserve a bot slot and choose **Esc → Invite AI**. Local invitations need a browser on the same computer.

## Contribute

Fork the repository and work on a branch. The browser code is in `arsenal/client`, game rules and geometry in `arsenal/shared`, and authoritative simulation in `arsenal/server`. `arsenal/base` contains the scene and baked assets used by the build. Edit the sources rather than generated files under `public`.

From `arsenal`, stop the server, rebuild with `python3 -B build.py`, then run `npm test`. Start the game again to try your change. Open a pull request with what changed and how you tested it. Keep room saves, invitations, credentials and personal captures out of commits and issues.

See [asset credits and licence notices](NOTICES.md).
