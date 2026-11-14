/**
 * Generous timeouts for every API test and hook.
 *
 * Timeouts exist to catch genuine hangs, not to assert speed. On a busy developer machine
 * (antivirus scanning node_modules, Docker/WSL2 containers, an IDE) setup hooks such as
 * "boot the app" or "clone the worker database" can take many times longer than usual, and
 * Jest's 5-second default turned that into false failures. Override with JEST_TIMEOUT_MS.
 */
jest.setTimeout(Number(process.env["JEST_TIMEOUT_MS"] ?? 60_000));
