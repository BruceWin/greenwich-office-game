import { createInterface } from 'node:readline';
import { decide, metrics, modelConfig, observation } from './model.mjs';

try {
  const config = modelConfig(), stats = metrics();
  let seq = 0;
  for await (const line of createInterface({ input: process.stdin })) {
    if (!line.trim()) continue;
    const data = JSON.parse(line);
    const frame = observation(data.type === 'state' ? data.observation : data);
    if (!frame) throw Error();
    const started = performance.now();
    const decision = frame.choices.length ? await decide(config, frame, started) : { result: 'empty' };
    stats.log(++seq, frame.phase, started, decision);
  }
  stats.summary();
} catch {
  console.error('Check MODEL_URL, MODEL_NAME, BOT_TIMEOUT_MS and NDJSON observations.');
  process.exitCode = 1;
}
