import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      // wasm-pack emits webpack-style wasm imports, so tests instantiate pkg/ by hand.
      "galaxy_gen_backend/galaxy_gen_backend": fileURLToPath(
        new URL("./tests/js/support/wasm.mjs", import.meta.url)
      ),
    },
  },
  test: {
    include: ["tests/js/**/*.test.{ts,tsx}"],
    testTimeout: 60_000,
  },
});
