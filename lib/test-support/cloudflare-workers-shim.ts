// Vitest/Vite cannot resolve the "cloudflare:workers" protocol specifier that
// only exists inside the workerd runtime. This shim stands in for it in tests;
// vitest.config.ts aliases "cloudflare:workers" to this file, and tests mock it
// with vi.mock("cloudflare:workers", ...).
export const env: Record<string, unknown> = {};
