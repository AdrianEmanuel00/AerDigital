import path from "node:path";
import { defineConfig } from "vitest/config";

// Verificare pe surse reale, pornită de mână. Are nevoie de internet; nu folosește baza de date.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src"), "server-only": path.resolve(import.meta.dirname, "tests/empty.ts") } },
  test: { include: ["tests/live/*.live.ts"], testTimeout: 280_000, disableConsoleIntercept: true },
});
