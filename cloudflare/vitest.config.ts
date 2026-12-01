import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Wrangler importa los .yaml como texto (regla «Text» en wrangler.jsonc); aquí se imita lo mismo.
export default defineConfig({
  plugins: [
    {
      name: "yaml-como-texto",
      load(id) {
        if (id.endsWith(".yaml")) return `export default ${JSON.stringify(readFileSync(id, "utf8"))};`;
        return null;
      },
    },
  ],
  test: { include: ["test/**/*.test.ts"] },
});
