import http from 'node:http';
import { URL } from 'node:url';
import { handleApiRequest } from './apiRouter.js';
import { MemoryStore } from './memoryStore.js';
import { MockNotifier } from './notifier.js';
import { FogModeService } from './service.js';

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
        headers: req.headers as Record<string, string | undefined>,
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
