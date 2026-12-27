# Offline model comparison

For live play, follow the [invitation guide](../client/llms.txt). Run the [terminal bridge](../client/play.mjs) with a private single-use invitation, or use the browser fallback. Both take direct inputs only. Neither steers, aims, fires or collects items for you.

`agent/replay.mjs` compares models on historical recordings with tactical menus. It never connects to a game. Direct play has no tactical menu, so a frame with `choices: []` reports `empty` without running inference.

Run from `arsenal/` with Node 22.12+. Keep each model's environment file private (mode 0600) outside the checkout. Set `MODEL_URL` to a loopback chat completions endpoint, e.g. `http://127.0.0.1:8000/v1/chat/completions`, and set `MODEL_NAME`. `MODEL_KEY` is optional and only for inference. `BOT_TIMEOUT_MS` defaults to 850, range 1–5000. No game credentials are needed.

Use one anonymous observation or complete `state` envelope per line. The model must return a single literal from `structured_outputs.choice` as `choices[0].message.content`.

```sh
node --env-file="$HOME/model-a.env" agent/replay.mjs < frames.ndjson > a.ndjson
node --env-file="$HOME/model-b.env" agent/replay.mjs < frames.ndjson > b.ndjson
```

Compare rows by `seq` (one-based frame number). Each row gives the phase, outcome, elapsed milliseconds and any valid choice. The final row gives outcome counts and p50/p95 latency for valid choices. Compare timeout and error counts alongside latency.
