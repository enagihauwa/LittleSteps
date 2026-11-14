import js from "@eslint/js";
import nextVitals from "eslint-config-next/core-web-vitals";
import prettier from "eslint-config-prettier";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * eslint-config-next is a list of config objects, some of which have no `files` (they would
 * apply to the whole repo). Scope every entry to the web app so API and shared code are
 * unaffected. The global-ignores entry is passed through unchanged.
 */
const scopeToWeb = (config) => {
  if (Object.keys(config).every((key) => key === "ignores" || key === "name")) return config;
  const files = config.files ? config.files.map((glob) => `apps/web/${glob}`) : ["apps/web/**"];
  const settings = config.settings
    ? { ...config.settings, next: { rootDir: "apps/web/" } }
    : undefined;
  return { ...config, files, ...(settings ? { settings } : {}) };
};

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/build/**",
      "**/.next/**",
      "**/next-env.d.ts",
      "**/coverage/**",
      "**/generated/**",
      "**/playwright-report/**",
      "**/test-results/**",
      "pnpm-lock.yaml",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx,mts,cts,js,mjs,cjs}"],
    plugins: { "simple-import-sort": simpleImportSort },
    languageOptions: { globals: { ...globals.node } },
    rules: {
      "simple-import-sort/imports": "error",
      "simple-import-sort/exports": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      eqeqeq: ["error", "always"],
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  },
  ...nextVitals.map(scopeToWeb),
  {
    // Next's config swaps in its own parser for web files, and this rule needs the
    // typescript-eslint parser's services. Type-only imports are still checked by tsc.
    files: ["apps/web/**"],
    rules: { "@typescript-eslint/consistent-type-imports": "off" },
  },
  {
    // Nest's dependency injection reads constructor parameter types at runtime
    // (emitDecoratorMetadata), so injected classes must stay real value imports.
    // This rule's autofix would turn them into type-only imports and break DI.
    files: ["apps/api/**/*.ts"],
    rules: { "@typescript-eslint/consistent-type-imports": "off" },
  },
  prettier,
);
