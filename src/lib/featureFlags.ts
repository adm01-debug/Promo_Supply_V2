/**
 * Flags declared in `.env.example`. Until now none of them was read: the file
 * promised debug and analytics control that did not exist in the code.
 *
 * - `VITE_ENABLE_DEBUG`: turns on `logger` console output (dev only; in prod the
 *   log goes to telemetry).
 * - `VITE_ENABLE_ANALYTICS`: defaults to `true`; only turns off with an explicit
 *   `false`, so environments that never set the variable keep telemetry.
 */
const env = import.meta.env;

export const featureFlags = {
  debug: env.VITE_ENABLE_DEBUG === 'true' || (Boolean(env.DEV) && env.MODE !== 'test'),
  analytics: env.VITE_ENABLE_ANALYTICS !== 'false',
} as const;