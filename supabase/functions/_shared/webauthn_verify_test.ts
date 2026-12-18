import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { asBufferSource, coseToCryptoKey, parseAttestationObject, parseAuthenticatorData, verifyAssertion } from "./webauthn_verify.ts";

// --- CBOR mínimo para montar as estruturas de teste ------------------------

function cborHead(major: number, arg: number): number[] {
  if (arg < 24) return [(major << 5) | arg];
  if (arg < 0x100) return [(major << 5) | 24, arg];
  if (arg < 0x10000) return [(major << 5) | 25, (arg >> 8) & 0xff, arg & 0xff];
  return [(major << 5) | 26, (arg >>> 24) & 0xff, (arg >> 16) & 0xff, (arg >> 8) & 0xff, arg & 0xff];
}

function cborInt(value: number): number[] {
  return value >= 0 ? cborHead(0, value) : cborHead(1, -1 - value);
}

function cborBytes(value: Uint8Array): number[] {
  return [...cborHead(2, value.length), ...value];
}

function cborText(value: string): number[] {
  const encoded = new TextEncoder().encode(value);
  return [...cborHead(3, encoded.length), ...encoded];
}

function cborMap(entries: Array<[number | string, number[] | Uint8Array]>): Uint8Array {
  const out: number[] = cborHead(5, entries.length);
  for (const [key, value] of entries) {
    out.push(...(typeof key === "string" ? cborText(key) : cborInt(key)));
    out.push(...value);
  }
  return new Uint8Array(out);
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function uint32(value: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value);
  return out;
}

function toB64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

/** WebCrypto devolve r||s (P1363); o autenticador envia DER. */
function p1363ToDer(signature: Uint8Array, size: number): Uint8Array {
  const ints: number[][] = [];
  for (let i = 0; i < 2; i++) {
    let chunk = Array.from(signature.slice(i * size, (i + 1) * size));
    while (chunk.length > 1 && chunk[0] === 0) chunk = chunk.slice(1);
    if (chunk[0] & 0x80) chunk = [0, ...chunk];
    ints.push([0x02, chunk.length, ...chunk]);
  }
  const bodyLen = ints[0].length + ints[1].length;
  if (bodyLen >= 0x80) {
    return new Uint8Array([0x30, 0x81, bodyLen, ...ints[0], ...ints[1]]);
  }
  return new Uint8Array([0x30, bodyLen, ...ints[0], ...ints[1]]);
}

// --- Fixture: credencial ES256 sintética --------------------------------

interface Fixture {
  attestationObject: Uint8Array;
  challenge: string;
  rpId: string;
  origin: string;
  sign: (authData: Uint8Array, clientDataJSON: Uint8Array, counter: number) => Promise<Uint8Array>;
  authDataFor: (counter: number) => Uint8Array;
  clientDataJSON: Uint8Array;
}

const rpId = "supply.promo.test";
const origin = `https://${rpId}`;
const challenge = "Y2hhbGxlbmdlLWRlLXRlc3Rl";

async function buildFixture(): Promise<Fixture> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const x = new Uint8Array(Buffer.from(jwk.x!, "base64url"));
  const y = new Uint8Array(Buffer.from(jwk.y!, "base64url"));
  const cose = cborMap([
    [1, cborInt(2)],
    [3, cborInt(-7)],
    [-1, cborInt(1)],
    [-2, cborBytes(x)],
    [-3, cborBytes(y)],
  ]);

  const rpIdHash = new Uint8Array(await crypto.subtle.digest("SHA-256", asBufferSource(new TextEncoder().encode(rpId))));
  const credentialId = new Uint8Array(16).fill(7);
  const authDataFor = (counter: number) =>
    concat(rpIdHash, new Uint8Array([0x05]), uint32(counter));

  const attested = concat(
    rpIdHash,
    new Uint8Array([0x45]),
    uint32(0),
    new Uint8Array(16),
    new Uint8Array([0x00, credentialId.length]),
    credentialId,
    cose,
  );
  const attestationObject = cborMap([
    ["fmt", cborText("none")],
    ["attStmt", cborMap([])],
    ["authData", cborBytes(attested)],
  ]);

  const clientDataJSON = new TextEncoder().encode(
    JSON.stringify({ type: "webauthn.get", challenge, origin, crossOrigin: false }),
  );

  const sign = async (authData: Uint8Array, clientData: Uint8Array, counter: number) => {
    const clientHash = new Uint8Array(await crypto.subtle.digest("SHA-256", asBufferSource(clientData)));
    const signedData = concat(authDataFor(counter), clientHash);
    const raw = new Uint8Array(
      await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, asBufferSource(signedData)),
    );
    return p1363ToDer(raw, 32);
  };

  return { attestationObject, challenge, rpId, origin, sign, authDataFor, clientDataJSON };
}

// --- Testes -------------------------------------------------------------

Deno.test("coseToCryptoKey extrai chave EC2 do attestationObject", async () => {
  const fixture = await buildFixture();
  const { authData } = parseAttestationObject(fixture.attestationObject);
  const handle = await coseToCryptoKey(
    (await import("./webauthn_verify.ts")).parseAuthenticatorData(authData, { requireAttestedCredential: true })
      .credentialPublicKey!,
  );
  assertEquals(handle.algorithm, "ES256");
  assertEquals(handle.signatureSize, 32);
});

Deno.test("verifyAssertion aceita assinatura legítima e devolve o contador", async () => {
  const fixture = await buildFixture();
  const counter = 12;
  const authData = fixture.authDataFor(counter);
  const signature = await fixture.sign(authData, fixture.clientDataJSON, counter);

  const result = await verifyAssertion({
    attestationObject: fixture.attestationObject,
    clientDataJSON: fixture.clientDataJSON,
    authenticatorData: authData,
    signature,
    expectedChallenge: challenge,
    expectedRpId: rpId,
    expectedOrigin: origin,
    storedCounter: 4,
    requireUserVerification: true,
  });

  assertEquals(result.signCount, counter);
  assertEquals(result.userVerified, true);
  assertEquals(result.algorithm, "ES256");
});

Deno.test("verifyAssertion recusa challenge divergente", async () => {
  const fixture = await buildFixture();
  const authData = fixture.authDataFor(1);
  const signature = await fixture.sign(authData, fixture.clientDataJSON, 1);
  await assertRejects(
    () =>
      verifyAssertion({
        attestationObject: fixture.attestationObject,
        clientDataJSON: fixture.clientDataJSON,
        authenticatorData: authData,
        signature,
        expectedChallenge: "outro-challenge",
        expectedRpId: rpId,
      }),
    Error,
    "Challenge mismatch",
  );
});

Deno.test("verifyAssertion recusa assinatura adulterada", async () => {
  const fixture = await buildFixture();
  const authData = fixture.authDataFor(3);
  const signature = await fixture.sign(authData, fixture.clientDataJSON, 3);
  signature[signature.length - 1] ^= 0xff;
  await assertRejects(
    () =>
      verifyAssertion({
        attestationObject: fixture.attestationObject,
        clientDataJSON: fixture.clientDataJSON,
        authenticatorData: authData,
        signature,
        expectedChallenge: challenge,
        expectedRpId: rpId,
      }),
    Error,
    "Assinatura da passkey inválida",
  );
});

Deno.test("verifyAssertion recusa rpId de outro domínio", async () => {
  const fixture = await buildFixture();
  const authData = fixture.authDataFor(2);
  const signature = await fixture.sign(authData, fixture.clientDataJSON, 2);
  await assertRejects(
    () =>
      verifyAssertion({
        attestationObject: fixture.attestationObject,
        clientDataJSON: fixture.clientDataJSON,
        authenticatorData: authData,
        signature,
        expectedChallenge: challenge,
        expectedRpId: "outro.dominio.test",
      }),
    Error,
    "rpIdHash não corresponde ao domínio",
  );
});

Deno.test("verifyAssertion recusa contador regredido (clonagem)", async () => {
  const fixture = await buildFixture();
  const authData = fixture.authDataFor(2);
  const signature = await fixture.sign(authData, fixture.clientDataJSON, 2);
  await assertRejects(
    () =>
      verifyAssertion({
        attestationObject: fixture.attestationObject,
        clientDataJSON: fixture.clientDataJSON,
        authenticatorData: authData,
        signature,
        expectedChallenge: challenge,
        expectedRpId: rpId,
        storedCounter: 9,
      }),
    Error,
    "Contador de assinatura regrediu",
  );
});

Deno.test("verifyAssertion recusa origem diferente da esperada", async () => {
  const fixture = await buildFixture();
  const authData = fixture.authDataFor(1);
  const signature = await fixture.sign(authData, fixture.clientDataJSON, 1);
  await assertRejects(
    () =>
      verifyAssertion({
        attestationObject: fixture.attestationObject,
        clientDataJSON: fixture.clientDataJSON,
        authenticatorData: authData,
        signature,
        expectedChallenge: challenge,
        expectedRpId: rpId,
        expectedOrigin: "https://malicioso.test",
      }),
    Error,
    "Origem não permitida",
  );
});