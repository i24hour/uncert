import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export async function verifyGoogle(token: string, audience: string, nonce: string, keys: JWTVerifyGetKey = googleKeys) {
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ["RS256"],
    issuer: ["accounts.google.com", "https://accounts.google.com"],
    audience,
    requiredClaims: ["exp", "iat", "sub"],
    maxTokenAge: "10m",
  });
  const { email, name, sub } = payload;
  if (!nonce || payload.nonce !== nonce || !sub || typeof email !== "string" ||
      payload.email_verified !== true || (!/@gmail\.com$/i.test(email) && !payload.hd)) {
    throw new Error("Expected a verified Gmail or Google Workspace account");
  }
  return { sub, email, name: typeof name === "string" ? name.slice(0, 100) : "" };
}
