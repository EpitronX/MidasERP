import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "drizzle/**",
      "public/sw.js",
      "infra/**",
      "docs/**",
    ],
  },
);
