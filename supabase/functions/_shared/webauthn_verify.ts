/**
 * Verificação de asserções WebAuthn (passkey) sem dependências externas.
 *
 * No registro, `webauthn_credentials.public_key` guarda o attestationObject cru
 * (CBOR) — dele extraímos a chave pública COSE. Aqui ficam: leitor CBOR mínimo,
 * parser do authenticatorData, conversão COSE -> CryptoKey e a verificação da
 * assinatura (ECDSA/RSA/EdDSA) com detecção de clonagem por contador.
 */

export type CborValue =
  | number
  | string
  | boolean
  | null
  | Uint8Array
  | CborValue[]
  | Map<number | string, CborValue>;

export interface CborDecodeResult {
  value: CborValue;
  offset: number;
}

const CBOR_MAX_DEPTH = 16;

export function decodeCborItem(bytes: Uint8Array, offset = 0, depth = 0): CborDecodeResult {
  if (depth > CBOR_MAX_DEPTH) throw new Error("CBOR: profundidade excessiva");
  if (offset < 0 || offset >= bytes.length) throw new Error("CBOR: leitura fora do buffer");

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const initial = bytes[offset];
  const major = initial >> 5;
  const info = initial & 0x1f;
  let pos = offset + 1;
  let arg: number;

  if (info < 24) {
    arg = info;
  } else if (info === 24) {
    if (pos + 1 > bytes.length) throw new Error("CBOR: truncado");
    arg = view.getUint8(pos);
    pos += 1;
  } else if (info === 25) {
    if (pos + 2 > bytes.length) throw new Error("CBOR: truncado");
    arg = view.getUint16(pos);
    pos += 2;
  } else if (info === 26) {
    if (pos + 4 > bytes.length) throw new Error("CBOR: truncado");
    arg = view.getUint32(pos);
    pos += 4;
  } else if (info === 27) {
    if (pos + 8 > bytes.length) throw new Error("CBOR: truncado");
    const hi = view.getUint32(pos);
    const lo = view.getUint32(pos + 4);
    const combined = hi * 0x100000000 + lo;
    if (!Number.isSafeInteger(combined)) throw new Error("CBOR: inteiro fora do intervalo suportado");
    arg = combined;
    pos += 8;
  } else {
    throw new Error(`CBOR: cabeçalho não suportado (info=${info})`);
  }

  switch (major) {
    case 0:
      return { value: arg, offset: pos };
    case 1:
      return { value: -1 - arg, offset: pos };
    case 2: {
      if (pos + arg > bytes.length) throw new Error("CBOR: byte string truncada");
      return { value: bytes.slice(pos, pos + arg), offset: pos + arg };
    }
    case 3: {
      if (pos + arg > bytes.length) throw new Error("CBOR: text string truncada");
      const text = new TextDecoder().decode(bytes.slice(pos, pos + arg));
      return { value: text, offset: pos + arg };
    }
    case 4: {
      const items: CborValue[] = [];
      let cursor = pos;
      for (let i = 0; i < arg; i++) {
        const item = decodeCborItem(bytes, cursor, depth + 1);
        items.push(item.value);
        cursor = item.offset;
      }
      return { value: items, offset: cursor };
    }
    case 5: {
      const map = new Map<number | string, CborValue>();
      let cursor = pos;
      for (let i = 0; i < arg; i++) {
        const key = decodeCborItem(bytes, cursor, depth + 1);
        if (typeof key.value !== "number" && typeof key.value !== "string") {
          throw new Error("CBOR: chave de mapa não suportada");
        }
        const value = decodeCborItem(bytes, key.offset, depth + 1);
        map.set(key.value, value.value);
        cursor = value.offset;
      }
      return { value: map, offset: cursor };
    }
    case 6: {
      // Tag: ignorada (não é usada nas estruturas que consumimos).
      return decodeCborItem(bytes, pos, depth + 1);
    }
    case 7: {
      if (arg === 20) return { value: false, offset: pos };
      if (arg === 21) return { value: true, offset: pos };
      if (arg === 22) return { value: null, offset: pos };
      throw new Error("CBOR: valor simples não suportado");
    }
    default:
      throw new Error("CBOR: tipo maior inválido");
  }
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

export function base64UrlDecode(input: string): Uint8Array {
  let str = input.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Alguns runtimes tipam Uint8Array como ArrayBufferLike; WebCrypto exige BufferSource. */
export function asBufferSource(bytes: Uint8Array): BufferSource {
  return bytes as unknown as BufferSource;
}

function constantTimeEquals(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export interface AttestationObjectData {
  fmt: string;
  authData: Uint8Array;
}

export function parseAttestationObject(raw: Uint8Array): AttestationObjectData {
  const { value } = decodeCborItem(raw, 0);
  if (!(value instanceof Map)) throw new Error("attestationObject inválido");
  const fmt = value.get("fmt");
  const authData = value.get("authData");
  if (typeof fmt !== "string" || !(authData instanceof Uint8Array)) {
    throw new Error("attestationObject inválido");
  }
  return { fmt, authData };
}

export interface AuthenticatorDataParsed {
  rpIdHash: Uint8Array;
  flags: number;
  signCount: number;
  aaguid?: string;
  credentialId?: string;
  credentialPublicKey?: Map<number | string, CborValue>;
}

export function parseAuthenticatorData(
  data: Uint8Array,
  options: { requireAttestedCredential?: boolean } = {},
): AuthenticatorDataParsed {
  if (data.length < 37) throw new Error("authenticatorData inválido");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const rpIdHash = data.slice(0, 32);
  const flags = data[32];
  const signCount = view.getUint32(33);
  const parsed: AuthenticatorDataParsed = { rpIdHash, flags, signCount };

  if (flags & 0x40) {
    if (data.length < 55) throw new Error("authenticatorData truncado");
    const aaguidBytes = data.slice(37, 53);
    const hex = Array.from(aaguidBytes).map((b) => b.toString(16).padStart(2, "0")).join("");
    parsed.aaguid = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    const credIdLen = view.getUint16(53);
    const credIdStart = 55;
    const credIdEnd = credIdStart + credIdLen;
    if (data.length < credIdEnd) throw new Error("authenticatorData truncado");
    parsed.credentialId = base64UrlEncode(data.slice(credIdStart, credIdEnd));
    const cose = decodeCborItem(data, credIdEnd);
    if (!(cose.value instanceof Map)) throw new Error("chave pública COSE inválida");
    parsed.credentialPublicKey = cose.value;
  } else if (options.requireAttestedCredential) {
    throw new Error("authData sem chave pública atestada");
  }

  return parsed;
}

export interface CoseKeyHandle {
  key: CryptoKey;
  verifyParams: AlgorithmIdentifier | RsaPssParams | EcdsaParams;
  algorithm: string;
  signatureSize?: number;
}

const EC_CURVES: Record<number, { name: string; hash: string; size: number; alg: number }> = {
  1: { name: "P-256", hash: "SHA-256", size: 32, alg: -7 },
  2: { name: "P-384", hash: "SHA-384", size: 48, alg: -35 },
  3: { name: "P-521", hash: "SHA-512", size: 66, alg: -36 },
};

export async function coseToCryptoKey(cose: Map<number | string, CborValue>): Promise<CoseKeyHandle> {
  const kty = cose.get(1);
  const alg = cose.get(3);

  if (kty === 2) {
    const crvId = cose.get(-1);
    const x = cose.get(-2);
    const y = cose.get(-3);
    if (typeof crvId !== "number" || !(x instanceof Uint8Array) || !(y instanceof Uint8Array)) {
      throw new Error("chave COSE EC2 inválida");
    }
    const curve = EC_CURVES[crvId];
    if (!curve) throw new Error(`curva EC não suportada (crv=${crvId})`);
    if (typeof alg === "number" && alg !== curve.alg) {
      throw new Error("algoritmo COSE incompatível com a curva");
    }
    const key = await crypto.subtle.importKey(
      "jwk",
      { kty: "EC", crv: curve.name, x: base64UrlEncode(x), y: base64UrlEncode(y), ext: true },
      { name: "ECDSA", namedCurve: curve.name },
      false,
      ["verify"],
    );
    return {
      key,
      verifyParams: { name: "ECDSA", hash: curve.hash },
      algorithm: `ES${curve.size * 8}`,
      signatureSize: curve.size,
    };
  }

  if (kty === 3) {
    const n = cose.get(-1);
    const e = cose.get(-2);
    if (!(n instanceof Uint8Array) || !(e instanceof Uint8Array)) throw new Error("chave COSE RSA inválida");
    const jwk = { kty: "RSA", n: base64UrlEncode(n), e: base64UrlEncode(e), ext: true };
    if (alg === -257 || alg === undefined) {
      const key = await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
      return { key, verifyParams: { name: "RSASSA-PKCS1-v1_5" }, algorithm: "RS256" };
    }
    if (alg === -37) {
      const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSA-PSS", hash: "SHA-256" }, false, ["verify"]);
      return { key, verifyParams: { name: "RSA-PSS", saltLength: 32 }, algorithm: "PS256" };
    }
    throw new Error(`algoritmo RSA não suportado (alg=${alg})`);
  }

  if (kty === 1) {
    const crvId = cose.get(-1);
    const x = cose.get(-2);
    if (crvId !== 6 || !(x instanceof Uint8Array)) throw new Error("chave COSE OKP inválida");
    const key = await crypto.subtle.importKey(
      "jwk",
      { kty: "OKP", crv: "Ed25519", x: base64UrlEncode(x), ext: true },
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    return { key, verifyParams: { name: "Ed25519" }, algorithm: "EdDSA" };
  }

  throw new Error(`tipo de chave COSE não suportado (kty=${String(kty)})`);
}

/** Converte assinatura ECDSA DER (formato do autenticador) para IEEE P1363 (formato do WebCrypto). */
export function derToP1363(der: Uint8Array, coordinateSize: number): Uint8Array {
  if (der.length === coordinateSize * 2) return der;
  if (der.length < 8 || der[0] !== 0x30) throw new Error("assinatura ECDSA inválida");

  let pos = 1;
  let seqLen = der[pos++];
  if (seqLen & 0x80) {
    const n = seqLen & 0x7f;
    if (n === 0 || n > 2) throw new Error("assinatura ECDSA inválida");
    seqLen = 0;
    for (let i = 0; i < n; i++) seqLen = (seqLen << 8) | der[pos++];
  }
  if (pos + seqLen !== der.length) throw new Error("assinatura ECDSA inválida");

  const out = new Uint8Array(coordinateSize * 2);
  for (let i = 0; i < 2; i++) {
    if (der[pos] !== 0x02) throw new Error("assinatura ECDSA inválida");
    pos += 1;
    let intLen = der[pos++];
    if (intLen & 0x80) {
      const n = intLen & 0x7f;
      if (n === 0 || n > 2) throw new Error("assinatura ECDSA inválida");
      intLen = 0;
      for (let k = 0; k < n; k++) intLen = (intLen << 8) | der[pos++];
    }
    let integer = der.slice(pos, pos + intLen);
    pos += intLen;
    while (integer.length > coordinateSize && integer[0] === 0) integer = integer.slice(1);
    if (integer.length > coordinateSize) throw new Error("assinatura ECDSA inválida");
    out.set(integer, i * coordinateSize + (coordinateSize - integer.length));
  }
  return out;
}

export interface AssertionVerificationInput {
  /** attestationObject cru salvo no registro (contém a chave pública COSE). */
  attestationObject: Uint8Array;
  clientDataJSON: Uint8Array;
  authenticatorData: Uint8Array;
  signature: Uint8Array;
  expectedChallenge: string;
  expectedRpId: string;
  expectedOrigin?: string | null;
  storedCounter?: number;
  requireUserVerification?: boolean;
}

export interface AssertionVerificationResult {
  signCount: number;
  userVerified: boolean;
  algorithm: string;
}

export async function verifyAssertion(input: AssertionVerificationInput): Promise<AssertionVerificationResult> {
  let clientData: { type?: unknown; challenge?: unknown; origin?: unknown };
  try {
    clientData = JSON.parse(new TextDecoder().decode(input.clientDataJSON));
  } catch {
    throw new Error("clientDataJSON inválido");
  }
  if (clientData.type !== "webauthn.get") throw new Error("Tipo de credencial inválido");
  if (typeof clientData.challenge !== "string" || clientData.challenge !== input.expectedChallenge) {
    throw new Error("Challenge mismatch");
  }
  if (input.expectedOrigin && typeof clientData.origin === "string" && clientData.origin !== input.expectedOrigin) {
    throw new Error("Origem não permitida");
  }

  const registered = parseAuthenticatorData(parseAttestationObject(input.attestationObject).authData, {
    requireAttestedCredential: true,
  });
  if (!registered.credentialPublicKey) throw new Error("Credencial sem chave pública");

  const assertion = parseAuthenticatorData(input.authenticatorData);
  const expectedRpIdHash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", asBufferSource(new TextEncoder().encode(input.expectedRpId))),
  );
  if (!constantTimeEquals(assertion.rpIdHash, expectedRpIdHash)) {
    throw new Error("rpIdHash não corresponde ao domínio");
  }
  if ((assertion.flags & 0x01) === 0) throw new Error("Presença do usuário não verificada");
  const userVerified = (assertion.flags & 0x04) !== 0;
  if (input.requireUserVerification && !userVerified) {
    throw new Error("Verificação do usuário exigida");
  }

  const cose = await coseToCryptoKey(registered.credentialPublicKey);
  const clientDataHash = new Uint8Array(await crypto.subtle.digest("SHA-256", asBufferSource(input.clientDataJSON)));
  const signedData = new Uint8Array(input.authenticatorData.length + clientDataHash.length);
  signedData.set(input.authenticatorData, 0);
  signedData.set(clientDataHash, input.authenticatorData.length);

  const signature = cose.signatureSize
    ? derToP1363(input.signature, cose.signatureSize)
    : input.signature;

  const valid = await crypto.subtle.verify(cose.verifyParams, cose.key, asBufferSource(signature), asBufferSource(signedData));
  if (!valid) throw new Error("Assinatura da passkey inválida");

  const storedCounter = input.storedCounter ?? 0;
  if (storedCounter > 0 && assertion.signCount > 0 && assertion.signCount <= storedCounter) {
    throw new Error("Contador de assinatura regrediu (possível clonagem da credencial)");
  }

  return { signCount: assertion.signCount, userVerified, algorithm: cose.algorithm };
}