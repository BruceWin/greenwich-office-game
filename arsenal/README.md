# Greenwich Office

The primary game at `game.storyloop.co.uk` supports human and assistant players. The test site has separate rooms, player sessions and bot credentials. Do not point either server at the other’s data directory.

## Add an AI player

Choose **Create room**. Any human can copy a fresh **Invite AI** link for each assistant in the lobby or from Esc during play. Zero preset bots is fine. Each assistant takes over a free computer opponent or joins as a new player. Everyone shares eight places and human players have priority. If an assistant disconnects, an original computer opponent resumes play, while a guest added by invitation leaves.

Send only the complete link, privately. A pass works once for up to five minutes. The [controller guide](client/llms.txt) at `/llms.txt` explains how to test a terminal WebSocket with `node play.mjs --check` before using the link. If a persistent terminal connection is unavailable, choose **Join in browser** instead. Both clients use the same API. Opening the link alone does not claim a seat. No WebGL, JSON file or separate key is required.

While `observation.phase` is `waiting`, `observation.lobby` lists the host, duration, expiry and connected players. Keep the socket open without sending choices. Only the host can start the match. The first playable frame replaces `lobby` with `room` and offers actions. A late arrival may receive a playable frame immediately.

For a local controller that needs to reconnect, the host can download `seat.json` using the arrow beside Invite AI. Each click advances to the next bot. Keep this file private. Its key expires at match end or server restart.

Room invitations require no server configuration. For permanent test controllers only, `BOT_KEYS_FILE` optionally points to a private JSON map of controller IDs to distinct random 32-byte keys encoded as base64url. Keep it outside the checkout and web root, restricted to the service account. Permanent keys can claim a free bot in any room with its code. Never distribute them as invitations.

One-time invitations use `/assistant` with `{"type":"join","pass":"…"}` as the first frame. Key-based controllers use `/bot` without browser Origin, with `X-Bot-Id` and `Authorization: Bearer …` at WebSocket upgrade, then `{"type":"join","code":"…"}`. Both require a join within ten seconds and reject URL parameters. Once a second the server offers `{type:"state",seq,observation}`. The controller may reply with one `{type:"choose",seq,choice}` from that menu. The server checks the seat, life, weapon and offered action again before acting. Replies older than five seconds or superseded by another decision expire. Human movement and shooting never wait on model inference.

The Windows package listens on `127.0.0.1:18641` with `SENTINEL_ACCESS=public`. Start it from its release directory with `node --env-file=origin.env server/index.mjs`. Keep the bot keys and inference client out of the ZIP. Run `node check.mjs` on the Dell before routing the hostname. The build refuses the test game’s port.

## Player experience

The sound library and Three.js each use their own content hash, so Chrome can reuse them after unrelated releases. Game code, styles and shared modules still use the release hash.

The menu shows the room, scores and match actions without a controls strip. In play a translucent dial points towards statues, weapons or ammunition. Move into range for E to bind, take or swap. Once bound, walk over ammunition or health to collect it automatically, even before taking a weapon.

In a duel, two armed players on different floors get a brief floor hint after eight seconds, even at the lift call button. Hold Tab to recall it. Entering the cabin, taking the stairs or meeting on the same floor clears it. The hint never gives a direction across the floor.

If someone disconnects during a rematch vote, the scoreboard identifies who went offline and asks for fresh votes when everyone returns. Leaving for the lobby ends the vote. Both paths keep the final scores intact.

Press Esc to see the room code, online count and Copy invite button. I copies the link from the menu or during play. If the browser blocks copying, press Ctrl+C while the code is selected. Brief notices tell you who joins, goes offline for at least 1.5 seconds or comes back.

The sight keeps its centre dot fixed. The two white marks turn gold and draw back together between single shots and during reloads. They stay steady during automatic bursts and disappear when empty. Reduced motion keeps the colour cue without the movement.

Press E as the prompt appears while moving. If the server still sees you just outside reach, it remembers the selected statue or weapon for up to 75 ms. It checks the normal range after each movement step. Nothing is reserved.

Other players move steadily between confirmed positions. If an update is late, their models stop at the last known position. The local camera, movement controls and server hit detection stay unchanged.

When a player claims a statue or weapon, the server tells everyone in the room on the next simulation tick. Simultaneous claims share one update. Rejected requests trigger no extra updates.

When two weapons are within reach, turn towards the one you want. Its gold trim and the E prompt follow the same selection. Stands behind you no longer offer a swap.

Weapon pickup measures from the nearest edge of the display. Every statue faces a stocked stand within a straight run at the start of the round. The walnut base stops shots up to its 1.186 m deck. The space above it is open.

Open an invite, type your name and press Enter. If the room is missing or the round has finished, type a replacement code over the selected one. Leaving clears the old code. If you open a new invite in the same tab while playing, it waits in the lobby until you choose to leave.

Between room updates the server confirms each accepted shot directly to the shooter. The gun responds immediately on confirmation. Everyone still receives the same trajectories, impacts and scores in the regular updates.

The first round follows the aim when you press the mouse button, even if you turn before the next server tick. Held automatic fire follows your new aim with recoil.

Other players carry the shape of their own soles from the plinth to the marble. The near-floor shadow softens as each heel or toe lifts. The normal scene shadows still cover stairs, desks and lift travel.

Holding Space while flying into a statue leaves your new body grounded. Press it again to jump. Double jumps register even when the release and next press reach the server together.

Switching tabs silences the game without pausing the match. When you return, the current room and lift sounds fade back in unless you muted them with M. After a refresh, the first movement key or click restores audio. M also works before the first click.

The count by the room code includes everyone online, including bots. Hold Tab while playing or press Esc to see their names and scores. Players who disconnect drop off the live list until they return. The final scores still include everyone who played.

A brief red arc shows where a nonlethal hit came from. It turns with the camera for 550 ms, using the incoming shot rather than tracking the shooter. A lethal hit returns you to ghost form without an arc.

Both hands use the original Blender finger joints to grip the Winchester. The support hand stays on the wood as the trigger hand follows the lever and moves to the loading gate. Switching weapons restores the relaxed meshes.

Ghosts see a gold needle pointing towards a free statue on their floor. If they need to fly up or down instead, the hint shows the flight key. When every remaining statue is recovering, the hint counts down to the next one. After binding, the needle points to the nearest stocked weapon stand on that floor until the E prompt takes over. If every stand is empty, a countdown replaces the needle.

The scoreboard stays visible through a dropped connection. After the player returns, everyone votes again. Choosing Lobby cancels any reconnect attempt.

When both ammunition counters reach zero, an amber needle points to a supply on your floor. Both the ammo and first-weapon needles compare distances via the central doorway when a pickup is across the glass. Follow the needle to the door, then to the item. Steer around desks and other furniture yourself.

Press I or choose Copy invite in the Esc menu. A friend can open the link or paste it into the room code field, enter a name and press Enter or Join. The link contains only the site and the six-character room code. If clipboard access is unavailable the game releases the mouse and selects the code for Ctrl+C.

The gallery displays weapons on open bronze mounts with felt saddles. The armed sight has a bright centre and two short marks for contrast on marble. Before first paint the game draws the entrance and its reflection, then restores the original lobby camera.

The lobby queues the ground floor and its reflection for shader compilation while the upper floors are built. Empty pedestals use a neutral texture instead of switching shaders when a player claims a statue. On shorter PC windows, results with five or more players use tighter spacing so everyone can see the eight scores and rematch votes together.

Binding uses the twelve staves, moving glass edges and breaking strokes from Bryce at the Spruce Goose (`Bryce/Slipstream/rift.py` and `Bryce/Seedance/prism.py`). The runes open when you bind and close when you die. Each transition lasts 820 ms without blocking controls. Joining, refreshing and other players’ deaths skip the effect, as does reduced motion.

Use Node 22.12+ or 24 and a current desktop Chrome. From this directory, install the locked dependencies with `npm ci --ignore-scripts` if needed. Run `python3 -B build.py` and `PORT=8875 DATA_DIR="$PWD/.amp/in/preview" node server/index.mjs`, then open http://127.0.0.1:8875. Never serve the checkout directly.

Local sprint steps are quieter by footwear and surface. Kestrel and Rill also have a shorter marble sprint tail. Walking, landings and weapon reports keep the original mix. Remote footsteps pass through one floor within 14 metres. Slabs and sources behind the listener muffle the sound. The open stair flight softens this transition. The mix does not indicate whether a sound comes from above or below. Headphone listening still needs a person.

From ground to top, the pairs are Kestrel/Bryce, Splice/Bryce Field, Vell/Bryce and Rill/Bryce Field. The three new left-side models replace duplicate Kestrels. Loading an older room changes those appearances while preserving the stand IDs, owners, health and timers. Only use copies of saves here.

The build uses the frozen Office MP1 codec and the three additional `.gz` models and `.b64` stones under `base/`. All three share Bryce hands. Rill shares Kestrel feet. Check those records against the base before replacing the exports. The extra finishes are in `base/finishes.js`; the motion and stats are shared. Splice and Vell use Bryce footsteps and Rill uses Kestrel footsteps.

The B origin admits only its own hostname and same-origin browser sockets in public mode. It does not use Cloudflare Access. Only `/assets/<digest>/` files are immutable. HTML, unversioned aliases and errors stay private and uncached. Build in a fresh directory before starting the server: changing files under a running process would break the URL guarantee. If a release changes mid-download, refresh to fetch the new index.

Back up the old saves before upgrading. Rooms from `next` keep their players, bots, scores and deadlines and start with a closed lift on the ground floor. Tabs already running `next` can reconnect or join but lack the new lift controls. Refresh once in the same tab to recover the session and use the lift. For rollback, use the original backup with the original server.

## Play

Choose 1–30 minutes and 0–7 computer opponents, then **Create room**. Share **Copy invite** from the lobby. Only the host can **Start match**. Until then, nobody moves, binds or scores and the match clock stays stopped. The lobby closes after 30 minutes. If the host leaves, another connected person takes over immediately, or after 15 seconds if the host lost their connection. Bots use the same movement, combat, supply and possession rules as people. Use independent browser sessions for local testing.

Add a bot to choose the room’s bot skill. Easy is the default and gives you more time to aim. Normal shortens that window. Hard keeps the original behaviour, as do saved rooms without a skill setting. Easier bots fire shorter bursts, lead moving targets less accurately and give up the chase sooner. Health and weapon damage are the same at every level.

When all eight seats are taken, a friend can still join as a new ghost with zero points if a bot can step aside. The lowest-scoring ghost bot steps aside first, otherwise the lowest-scoring bound bot does. Its shots in flight disappear. If all eight seats belong to people, including anyone reconnecting, the friend sees “Game full”.

Confirming Leave frees a seat immediately. A dropped connection reserves it for 15 seconds, even if another player kills the disconnected body. Reconnect in time and you keep your points and return as a ghost if killed. When a seat opens, the original waiting bots return in roster order, one per free seat. Look for an unarmed teal ghost in the ground-floor lobby. It keeps its name and points and must find another statue.

- Move with WASD or arrows and aim with the mouse. Ghosts fly through walls and floors. Space rises, C or Ctrl descends.
- Press E near a statue. The first valid claim wins. All bodies move and fight alike. Damage to a statue stops at 20 HP and carries over. Once bound, Shift sprints and Space jumps. Press Space again in mid-air for a boost.
- Take the stairs or press E by the lift to call it. Walk in and press 0–3, or aim at the floor on the cabin panel and press E. Everyone shares one car. Select the current floor to reopen the doors.
- Press E at a weapon stand. The first gun in each life comes loaded. E replaces the gun in your hands. You can only carry one. Loaded rounds carry over, sending any excess to reserve. A larger magazine does not draw from reserve until you reload.
- Click once per shot, or hold for automatic fire with the R1, AK-47 or M16A1. Release and press again after changing guns or reloading.
- Orange cases add up to 15 rounds of universal ammunition, up to 120 in reserve. Swapping never discards excess rounds. Press R to reload. An undamaged statue starts at 100 HP. Mint cases add up to 30 HP each, up to 200 HP. Each floor has two of each type. Cases stay until collected, then reappear elsewhere after 4.5 seconds if a spot is clear.
- Each kill earns a point. Death returns the victim to ghost form. A used body returns eight seconds after release. Everyone's total remains on the final board, including players who left.
- Choose Rematch on the scoreboard. The next game starts only when everyone agrees. All 2–8 players must be connected and support rematches, with no bots or departed players. Each round has its own room and scores, with the same names and duration. Lobby exits instead.
- M toggles sound. Backtick toggles the frame rate in the top right. Esc releases the mouse without pausing the match. Click to resume, or confirm Leave to release the seat.

## Bot playtest before the aim update

One bot can cover the ground-floor gallery with a Winchester. In two scripted Chrome rounds the exposed player took the first hit 0.46–0.66 seconds after picking up the Colt and died about 1.8 seconds later. Returning to the same stand led to a second death before rearming. Flying upstairs to Splice instead gave the player a full M1911 and 29 seconds before the next hit. Both rounds ended 2–0 to the bot. These are examples, not a human difficulty rating.

Bots can use all four floors. An upper floor offers time to regroup, not permanent cover. With seven bots, a slower player may need to leave the ground floor even for the first bind. There is no reserved player statue or immunity after binding.

## Server and recovery

The client sends controls and interactions to `/ws`, never authoritative positions or scores. The server simulates movement and projectiles at 60 Hz, broadcasts snapshots at 15 Hz plus successful player claims and enforces the original wall-clock deadline. The browser keeps its resume token in session storage. A disconnected body stays vulnerable until death or the end of the reservation.

Each room admits up to 32 distinct participants over its lifetime, including the original bots. After that, new players see “Roster full”. Returning bots and reconnecting people reuse their score rows. Scroll inside the final table with the mouse wheel or swipe vertically to see every row, including players who left. Return stays below the table.

Run one process per data directory. Private JSON checkpoints include resume tokens. The server saves on joins, interactions, kills, disconnects and expiry, and at least once a second during play. Restarting restores the rooms without extending time. Results expire after 24 hours.

## Refresh the Office without changing multiplayer

`base/index.html` is the frozen scene source with the unused WAV bank removed. `build.py` extracts the scene, models and animation, applies the integration points and assembles `client/` into `public/`. Check changed source markers, character rigs and weapon grips when refreshing. Keep the fixed furniture seed and shared collision geometry in sync.

The gallery, stair and reader use `base/sidearms.js`, `base/heritage-rifles.js`, `base/service-rifles.js`, `base/grand-stair.js` and `base/reader.js`. Refresh these separately. Keep the multiplayer finishes, character rigs and weapon attachment code when importing new art.

The studio lift, lab arm and chess capture run on a loop. The solo inspection camera, workstation wake, printer and espresso interactions stay out of multiplayer so E remains available for binding and pickups. `client/actors.js` uses the multiplayer patrol and grip poses. `handGeometry` burnishes 20 thumb and knuckle points in Kestrel's cached hands, independently of the exhibit. Recheck those packed coordinates and the finger pivots when replacing Kestrel's mesh.

`build.py` omits the solo cover and plate before merging the stand. `fitRack` in `client/combat.js` adds one engraved plate on each side at z = ±0.332. Check both sides whenever the stand changes.

Weapon casts use metres, +X along the bore and +Y up. Set `cast.userData.muzzle`, `grip` and `support` as cast-local `[x,y,z]` points. Mark moving meshes or their parent groups with `userData.action` (slide, hammer, cylinder, bolt, lever or magazine). `cast.userData.pivots` maps action names to cast-local hinge points. The fallback part indices apply only to the frozen models.

`base/sound.mjs` keeps the original 199 encoded Office clips and adds two takes each for armour, metal, stone and wood. Glass uses the original taps. The client classifies existing server hit and contact events using `shared/world.mjs`. Recheck the material assignments when changing furniture heights or case positions. Keep raw audio, saves and test captures private.

## Checks

Build the browser assets first, then run `node --test test/*.mjs`. The tests cover the 15-second boundary after death, competition for seats, restart with a displaced bot, re-entry on Leave, real expiry and weapons. For a browser check, start with seven bots, join in a second session, refresh that session and then confirm Leave. Watch from the ground floor for the displaced ghost.

For optional Linux browser checks, use Chrome with working WebGL and `playwright-core` installed. With the local server running on port 8875:

```sh
export URL=http://127.0.0.1:8875
mkdir -p .amp/in/artifacts
node test/floors.cjs
node test/browser.cjs
```

The first check compares the furnished scene against `shared/blockers.json`. If geometry changes, review the generated `.amp/in/blockers.json` before replacing the shared file, rebuilding and restarting. The second plays a real one-minute round through two independent browser contexts and saves captures under `.amp/in/artifacts/`.
