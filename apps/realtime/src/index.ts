import { DEFAULT_REALTIME_PORT } from "@party-games/protocol";
import { games } from "./game-registry";
import { createRealtimeServer } from "./server";

function resolvePort(raw: string | undefined): number {
  const port = Number(raw);
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_REALTIME_PORT;
}

async function main(): Promise<void> {
  const port = resolvePort(process.env.PORT);
  const server = createRealtimeServer({ games });
  await server.listen(port);
  console.log(`[realtime] listening on :${port} (${games.length} games)`);

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[realtime] ${signal} received, shutting down`);
    server.gracefullyShutdown(false).then(
      () => process.exit(0),
      (error: unknown) => {
        console.error("[realtime] shutdown failed", error);
        process.exit(1);
      },
    );
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error: unknown) => {
  console.error("[realtime] failed to start", error);
  process.exit(1);
});
