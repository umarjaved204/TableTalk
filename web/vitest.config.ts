import { defineConfig } from "vitest/config";
import { privateArtPlugin } from "./src/identity/art-plugin.ts";

export default defineConfig({
  // Unit tests see the owner's supplied artwork wherever it is present
  // (private mode); a public checkout and CI have none, so they test the
  // public crests. Public-mode builds are tested on their own in
  // tests/unit/art-mode.test.ts, which runs real Vite builds in both modes.
  plugins: [privateArtPlugin("private")],
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
