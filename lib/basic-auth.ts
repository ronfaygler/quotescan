// Uses the Web Crypto API (crypto.subtle), not node:crypto — this file
// runs under Next.js middleware's Edge runtime in local dev, which has no
// node:crypto, as well as under Cloudflare Workers in production. Web
// Crypto is available in both.
async function sha256(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(digest);
}

function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const [digestA, digestB] = await Promise.all([sha256(a), sha256(b)]);
  return constantTimeEqualBytes(digestA, digestB);
}

export async function checkBasicAuth(
  authorizationHeader: string | null,
  expectedUser: string,
  expectedPassword: string
): Promise<boolean> {
  if (!expectedUser || !expectedPassword) return false;
  if (!authorizationHeader?.startsWith("Basic ")) return false;

  const encoded = authorizationHeader.slice("Basic ".length);
  let decoded: string;
  try {
    decoded = Buffer.from(encoded, "base64").toString("utf-8");
  } catch {
    return false;
  }

  const separatorIndex = decoded.indexOf(":");
  if (separatorIndex === -1) return false;

  const user = decoded.slice(0, separatorIndex);
  const password = decoded.slice(separatorIndex + 1);

  const [userMatches, passwordMatches] = await Promise.all([
    constantTimeEqual(user, expectedUser),
    constantTimeEqual(password, expectedPassword),
  ]);

  return userMatches && passwordMatches;
}
