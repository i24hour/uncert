import { createHash } from "node:crypto";
import type { Chain } from "./types";

const BASE58 =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BECH32 = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const SEED_WORD_COUNTS = new Set([12, 15, 18, 21, 24]);

export type AddressCheck =
  | { ok: true; address: string; normalized: string; chain: Chain }
  | { ok: false; error: string };

export function truncateAddress(address: string): string {
  if (address.length <= 14) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function inspectAddress(raw: string): AddressCheck {
  const input = raw.trim();
  if (input === "") {
    return { ok: false, error: "Enter a public Bitcoin, Ethereum, or Solana address." };
  }
  if (input.length > 120) {
    return { ok: false, error: "That input is too long to be a public address." };
  }

  const words = input.split(/\s+/).filter(Boolean);
  if (words.length >= 12 || (words.length > 1 && SEED_WORD_COUNTS.has(words.length))) {
    return {
      ok: false,
      error: "Seed phrases are not accepted. Submit only a public address.",
    };
  }
  if (/\s/.test(input)) {
    return {
      ok: false,
      error: "Addresses do not contain spaces. Submit a single public address.",
    };
  }

  const lower = input.toLowerCase();
  if (
    lower.includes("private") ||
    lower.includes("mnemonic") ||
    lower.startsWith("xprv") ||
    lower.startsWith("yprv") ||
    lower.startsWith("zprv") ||
    lower.startsWith("tprv") ||
    input.includes("BEGIN")
  ) {
    return {
      ok: false,
      error: "Private keys and seed phrases are not accepted. Submit only a public address.",
    };
  }

  if (looksLikeHexPrivateKey(input)) {
    return {
      ok: false,
      error: "That looks like a private key. Submit only a public address.",
    };
  }

  if (looksLikeWif(input)) {
    return {
      ok: false,
      error: "That looks like a private key. Submit only a public address.",
    };
  }

  if (looksLikeSolanaSecret(input)) {
    return {
      ok: false,
      error: "That looks like a private key. Submit only a public address.",
    };
  }

  const evm = parseEvm(input);
  if (evm) return evm;

  const bitcoin = parseBitcoin(input);
  if (bitcoin) return bitcoin;

  const solana = parseSolana(input);
  if (solana) return solana;

  return {
    ok: false,
    error: "That is not a recognized Bitcoin, Ethereum, or Solana public address.",
  };
}

function looksLikeHexPrivateKey(input: string): boolean {
  const hex = input.startsWith("0x") || input.startsWith("0X") ? input.slice(2) : input;
  return /^[0-9a-fA-F]{64}$/.test(hex);
}

function looksLikeWif(input: string): boolean {
  if (!/^[5KL][1-9A-HJ-NP-Za-km-z]{50,51}$/.test(input)) return false;
  const decoded = decodeBase58(input);
  return decoded !== null && decoded.length >= 37 && checksumValid(decoded);
}

function looksLikeSolanaSecret(input: string): boolean {
  if (input.length < 80 || input.length > 90) return false;
  const decoded = decodeBase58(input);
  return decoded !== null && (decoded.length === 64 || decoded.length === 32);
}

function parseEvm(input: string): AddressCheck | null {
  if (!/^0x[0-9a-fA-F]{40}$/.test(input)) return null;
  return {
    ok: true,
    address: input,
    normalized: input.toLowerCase(),
    chain: "evm",
  };
}

function parseBitcoin(input: string): AddressCheck | null {
  if (input.toLowerCase().startsWith("bc1")) {
    if (!bech32Valid(input, "bc")) {
      return {
        ok: false,
        error: "That Bitcoin address is not valid. Check the characters and try again.",
      };
    }
    return {
      ok: true,
      address: input.toLowerCase(),
      normalized: input.toLowerCase(),
      chain: "bitcoin",
    };
  }

  if (/^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(input)) {
    const decoded = decodeBase58(input);
    if (decoded && decoded.length === 25 && checksumValid(decoded)) {
      const version = decoded[0];
      if (version === 0x00 || version === 0x05) {
        return {
          ok: true,
          address: input,
          normalized: input,
          chain: "bitcoin",
        };
      }
    }
  }

  return null;
}

function parseSolana(input: string): AddressCheck | null {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(input)) return null;
  const decoded = decodeBase58(input);
  if (!decoded || decoded.length !== 32) return null;
  return {
    ok: true,
    address: input,
    normalized: input,
    chain: "solana",
  };
}

function decodeBase58(input: string): Uint8Array | null {
  if (input.length === 0) return null;
  let zeros = 0;
  while (zeros < input.length && input[zeros] === "1") zeros += 1;

  const bytes: number[] = [];
  for (const char of input) {
    const value = BASE58.indexOf(char);
    if (value < 0) return null;
    let carry = value;
    for (let i = 0; i < bytes.length; i += 1) {
      carry += bytes[i]! * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }

  const decoded = new Uint8Array(zeros + bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    decoded[decoded.length - 1 - i] = bytes[i] ?? 0;
  }
  return decoded;
}

function checksumValid(decoded: Uint8Array): boolean {
  if (decoded.length < 5) return false;
  const payload = decoded.subarray(0, decoded.length - 4);
  const checksum = decoded.subarray(decoded.length - 4);
  const hash = sha256(sha256(payload)).subarray(0, 4);
  return hash.every((byte, i) => byte === checksum[i]);
}

function sha256(data: Uint8Array): Buffer {
  return createHash("sha256").update(data).digest();
}

function bech32Valid(address: string, expectedHrp: string): boolean {
  const lower = address.toLowerCase();
  if (address !== lower && address !== address.toUpperCase()) return false;
  const pos = lower.lastIndexOf("1");
  if (pos < 1 || pos + 7 > lower.length) return false;
  const hrp = lower.slice(0, pos);
  if (hrp !== expectedHrp) return false;
  const data: number[] = [];
  for (const char of lower.slice(pos + 1)) {
    const value = BECH32.indexOf(char);
    if (value < 0) return false;
    data.push(value);
  }
  if (bech32Polymod([...hrpExpand(hrp), ...data]) !== 1) return false;
  const payload = data.slice(0, -6);
  if (payload.length === 0) return false;
  const witnessVersion = payload[0] ?? 99;
  if (witnessVersion > 16) return false;
  const program = convertBits(payload.slice(1), 5, 8, false);
  if (!program) return false;
  if (witnessVersion === 0 && program.length !== 20 && program.length !== 32) return false;
  if (program.length < 2 || program.length > 40) return false;
  return true;
}

function hrpExpand(hrp: string): number[] {
  const chars = [...hrp].map((c) => c.charCodeAt(0));
  return [...chars.map((c) => c >> 5), 0, ...chars.map((c) => c & 31)];
}

function bech32Polymod(values: number[]): number {
  const generators = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const value of values) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ value;
    for (let i = 0; i < 5; i += 1) {
      if ((top >> i) & 1) chk ^= generators[i] ?? 0;
    }
  }
  return chk;
}

function convertBits(
  data: number[],
  from: number,
  to: number,
  pad: boolean,
): number[] | null {
  let acc = 0;
  let bits = 0;
  const result: number[] = [];
  const maxv = (1 << to) - 1;
  for (const value of data) {
    if (value < 0 || value >> from !== 0) return null;
    acc = (acc << from) | value;
    bits += from;
    while (bits >= to) {
      bits -= to;
      result.push((acc >> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) result.push((acc << (to - bits)) & maxv);
  } else if (bits >= from || ((acc << (to - bits)) & maxv) !== 0) {
    return null;
  }
  return result;
}
