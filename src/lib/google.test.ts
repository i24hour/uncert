import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPair, SignJWT } from "jose";
import { verifyGoogle } from "./google.ts";

test("Google sign-in requires a trusted signature, verified address, audience and browser nonce", async () => {
  const keys = await generateKeyPair("RS256");
  const claims = { email: "person@gmail.com", email_verified: true, nonce: "challenge" };
  const sign = (changes = {}) => new SignJWT({ ...claims, ...changes })
    .setProtectedHeader({ alg: "RS256" }).setIssuedAt().setExpirationTime("5m")
    .setSubject("123").setIssuer("https://accounts.google.com").setAudience("client")
    .sign(keys.privateKey);
  const verify = (token: string) => verifyGoogle(token, "client", "challenge", async () => keys.publicKey);
  const valid = await sign();
  assert.equal((await verify(valid)).email, claims.email);
  await assert.rejects(verify(await sign({ email_verified: false })));
  await assert.rejects(verify(await sign({ nonce: "other" })));
  await assert.rejects(verify(await sign({ email: "user@example.org" })));
  await assert.rejects(verifyGoogle(valid, "another", "challenge", async () => keys.publicKey));
  const other = await generateKeyPair("RS256");
  await assert.rejects(verifyGoogle(valid, "client", "challenge", async () => other.publicKey));
});
