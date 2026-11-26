export function checkBasicAuth(
  authorizationHeader: string | null,
  expectedUser: string,
  expectedPassword: string
): boolean {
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

  return user === expectedUser && password === expectedPassword;
}
