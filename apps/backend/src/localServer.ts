import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { URL } from 'node:url';
import { handleApiRequest } from './apiRouter.js';
import { MemoryStore } from './memoryStore.js';
import { MockNotifier } from './notifier.js';
import { FogModeService } from './service.js';

// Zero-dependency .env loader for local server (reads RAILRADAR_API_KEY server-side)
function loadDotEnv() {
  for (const candidate of [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'apps/backend/.env'),
    path.resolve(process.cwd(), '../../.env'),
  ]) {
    if (!fs.existsSync(candidate)) continue;
    const content = fs.readFileSync(candidate, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!(key in process.env)) process.env[key] = val;
    }
  }
}
loadDotEnv();

const PORT = Number(process.env.PORT ?? 4000);
const TICK_INTERVAL_MS = 3_000; // Real-time local monitor tick every 3s (scaled by sim speed)

async function main() {
  const store = new MemoryStore();
  const notifier = new MockNotifier();
  const service = new FogModeService(store, notifier);

  await service.ensureDemoSeeded();

  // Background simulation monitor tick matching EventBridge Monitor Lambda behavior
  setInterval(() => {
    service.tickActiveSimulations(TICK_INTERVAL_MS / 1000).catch((err) => {
      console.error('[fog-mode-local] monitor tick error:', err);
    });
  }, TICK_INTERVAL_MS);

  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const query: Record<string, string | undefined> = {};
    url.searchParams.forEach((v, k) => {
      query[k] = v;
    });

    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', async () => {
      const body = chunks.length > 0 ? Buffer.concat(chunks).toString('utf8') : null;
      const response = await handleApiRequest(service, {
        method: req.method ?? 'GET',
        path: url.pathname,
        query,
        body,
      });
      res.writeHead(response.statusCode, response.headers);
      res.end(response.body);
    });
  });

  server.listen(PORT, () => {
    console.log(`[fog-mode-local] API & SIMULATED monitor running at http://localhost:${PORT}`);
    console.log('[fog-mode-local] Hero journey seeded: SC -> BZA -> MAS (12728 -> 12622)');
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
