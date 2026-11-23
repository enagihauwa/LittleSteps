/**
 * The Content Security Policy (TKT-071). One strict policy that only allows what the app really
 * loads, all from its own address:
 *
 * - scripts: our own files and the inline scripts Next.js adds, each carrying a fresh nonce, and
 *   scripts those load (`strict-dynamic`). **No `unsafe-inline` and no `unsafe-eval` in production**
 *   (the lottie-web light build has no eval, see ADR-042). WebAssembly is not allowed.
 * - styles: our own stylesheets and nonce-marked style tags. Style *attributes* (React `style={}`,
 *   used for bar widths, puzzle pieces and colour swatches) cannot carry a nonce, so only
 *   `style-src-attr` allows them; that cannot run script.
 * - images, media, fonts, API calls, workers: the same origin only (images also `data:` and
 *   `blob:` for the WebGL scene). No other site can be loaded or called, and nothing can frame us.
 * - development needs `unsafe-eval` (React rebuilds server error stacks) and `unsafe-inline`
 *   styles and web sockets for hot reload, so those are added only when `dev` is true.
 */
export function buildCsp({ nonce, dev }: { nonce: string; dev: boolean }): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": dev ? ["'self'", "'unsafe-inline'"] : ["'self'", `'nonce-${nonce}'`],
    "style-src-attr": ["'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    "media-src": ["'self'"],
    "connect-src": ["'self'", ...(dev ? ["ws:", "wss:"] : [])],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "frame-src": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/** A fresh, unpredictable value for one response (16 random bytes, base64). */
export function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}
