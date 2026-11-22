import { request } from "@playwright/test";

// The dev server compiles each route on demand the first time it's hit.
// When parallel workers race to be the first to request an uncompiled
// route (e.g. clicking into /quote), Turbopack can hang the request
// indefinitely instead of just answering slowly. Requesting every route
// once here, before workers start, forces that compile to happen serially
// so no test ever has to be first.
const ROUTES = ["/", "/survey/joes-auto-repair", "/survey/joes-auto-repair/quote"];

export default async function globalSetup() {
  const context = await request.newContext({ baseURL: "http://localhost:3100" });
  for (const route of ROUTES) {
    await context.get(route);
  }
  await context.dispose();
}
