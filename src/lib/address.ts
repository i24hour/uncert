import { createHash } from "node:crypto";
import { keccak_256 } from "@noble/hashes/sha3.js";
import type { Chain } from "./types";

const BASE58 =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const SEED_WORD_COUNTS = new Set([12, 15, 18, 21, 24]);

export type AddressCheck =
  | { ok: true; address: string; normalized: string; chain: Chain }
  | { ok: false; error: string };

export function truncateAddress(address: string): string {
  if (address.length <= 14) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function inspectAddress(raw: string, chain: unknown): AddressCheck {
  const input = raw.trim();
  if (input === "") {
    return { ok: false, error: "Enter a public wallet address." };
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

  if (chain === "ethereum" || chain === "bnb") {
    if (/^0x[0-9a-fA-F]{40}$/.test(input)) {
      if (!hexChecksumValid(input)) {
        return {
          ok: false,
          error: "That address looks mistyped. Copy it from your wallet and paste it again.",
        };
      }
      return { ok: true, address: input, normalized: input.toLowerCase(), chain };
    }
    return { ok: false, error: "Enter a 0x address with 40 hexadecimal characters." };
  }
  if (chain === "tron") {
    const bytes = input.length === 34 ? decodeBase58(input) : null;
    if (bytes && bytes.length === 25 && bytes[0] === 0x41 && checksumValid(bytes)) {
      return { ok: true, address: input, normalized: input, chain };
    }
    return { ok: false, error: "Enter a valid TRON address starting with T." };
  }
  if (chain === "solana") {
    return parseSolana(input) ?? { ok: false, error: "Enter a valid Solana address." };
  }
  return { ok: false, error: "Choose BNB Smart Chain, TRON, Solana or Ethereum." };
}

// EIP-55: the letter case of a mixed-case 0x address encodes a checksum. All-lowercase and all-uppercase
// addresses carry none, so they are accepted as they are.
function hexChecksumValid(address: string): boolean {
  const hex = address.slice(2);
  const lower = hex.toLowerCase();
  if (hex === lower || hex === hex.toUpperCase()) return true;
  const hash = Buffer.from(keccak_256(Buffer.from(lower, "ascii"))).toString("hex");
  return [...lower].every((char, i) => hex[i] === (parseInt(hash[i]!, 16) >= 8 ? char.toUpperCase() : char));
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
