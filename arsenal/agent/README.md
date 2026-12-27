# Headless player

Run from `arsenal/` with Node 22.12+ and the game's installed `ws` dependency. Create a match with a free bot seat first. Keep settings in private files outside the checkout (mode 0600), or inject them through the environment. Never pass keys or the room as arguments.

- The game file needs `BOT_URL` (e.g. `ws://127.0.0.1:8875/bot`), `BOT_ID`, `BOT_KEY` and `BOT_ROOM`. Use `wss:` outside loopback. Use exactly `/bot` with no query or embedded credentials.
- The model file needs `MODEL_URL` (e.g. `http://127.0.0.1:8000/v1/chat/completions` on the local end of the tunnel) and `MODEL_NAME`. Set `MODEL_KEY` only for a separate inference bearer key. `BOT_TIMEOUT_MS` defaults to 850, range 1–5000, including queue time.
- Recording is off by default. To record, set `BOT_RECORD` in the game file to a **new** local file path. It stores only anonymous observations, one JSON object per line, mode 0600. It never overwrites an existing file.

```sh
node --env-file="$HOME/game.env" --env-file="$HOME/model-a.env" agent/play.mjs
```

The client asks for one literal from `structured_outputs.choice` (up to 26 unique actions in server order). It disables streaming and thinking, sets temperature 0 and allows 16 tokens. The model must return the action as `choices[0].message.content`. There is one request in flight and at most one newer observation waiting. The client skips stale, late or invalid answers and leaves the server's bot in control. It exits when the seat is released.

## Compare the same observations

Replay needs only the model file. It also accepts one complete `state` envelope per line. Run each model on the same recording and compare the decision rows by `seq` (one-based frame number in replay).

```sh
node --env-file="$HOME/model-a.env" agent/replay.mjs < frames.ndjson > a.ndjson
node --env-file="$HOME/model-b.env" agent/replay.mjs < frames.ndjson > b.ndjson
```

Each output row gives the phase, outcome, elapsed milliseconds and any valid choice. The final row gives outcome counts and p50/p95 latency for valid or sent choices. Compare timeout and error counts alongside latency. Live `sent` means submitted, not acknowledged. A server `error` counts as `rejected` and play continues.
