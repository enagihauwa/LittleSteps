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

/** Code the child can reach: the child area, the games, the rewards and the break reminder. */
export const CHILD_FILES = [
  "apps/web/app/(child)/**/*.{ts,tsx}",
  "apps/web/features/play/**/*.{ts,tsx}",
  "apps/web/features/rewards/**/*.{ts,tsx}",
  "apps/web/features/break/**/*.{ts,tsx}",
  "apps/web/components/ui-child/**/*.{ts,tsx}",
];
// A regular expression written inside an ESLint selector, so each slash needs a backslash there
// (and the backslash itself needs doubling in this string).
const OFF_SITE = "/^(https?:|\\/\\/|mailto:|tel:|javascript:|data:)/i";
const CHILD_RESTRICTIONS = [
  {
    selector: `JSXAttribute[name.name=/^(href|src|action)$/] > Literal[value=${OFF_SITE}]`,
    message: "Child pages must not link to or load anything from another site.",
  },
  {
    selector: `JSXAttribute[name.name=/^(href|src|action)$/] JSXExpressionContainer > Literal[value=${OFF_SITE}]`,
    message: "Child pages must not link to or load anything from another site.",
  },
  {
    selector: `JSXAttribute[name.name=/^(href|src|action)$/] TemplateLiteral > TemplateElement:first-child[value.raw=${OFF_SITE}]`,
    message: "Child pages must not link to or load anything from another site.",
  },
  {
    selector: "JSXOpeningElement[name.name=/^(iframe|frame|embed|object)$/]",
    message: "Child pages must not embed other pages.",
  },
  {
    selector: "JSXAttribute[name.name='target'][value.value='_blank']",
    message: "Child pages must not open new windows.",
  },
  {
    selector: "CallExpression[callee.object.name='window'][callee.property.name='open']",
    message: "Child pages must not open new windows.",
  },
  {
    selector: `CallExpression[callee.property.name=/^(push|replace|assign)$/] > Literal.arguments[value=${OFF_SITE}]`,
    message: "Child pages must not navigate to another site.",
  },
  {
    selector:
      "AssignmentExpression[left.type='MemberExpression'][left.property.name='href'][left.object.property.name='location']",
    message:
      "Child pages must not navigate by setting the location. Use the router with our own routes.",
  },
];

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
  {
    // TKT-071: nothing a child can reach may lead off the site, open a window, or embed another
    // page. Child code links only to our own routes (paths starting with a single slash).
    // tests/lint-child-links.test.ts proves each selector fires.
    files: CHILD_FILES,
    rules: { "no-restricted-syntax": ["error", ...CHILD_RESTRICTIONS] },
  },
  prettier,
);
