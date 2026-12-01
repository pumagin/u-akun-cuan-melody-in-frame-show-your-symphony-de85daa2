// The SYMPHONY Prelude melody for one wallet, derived at runtime.
// The recipe comes from SYMPHONY's FAQ: take the keccak-256 of the
// wallet's 20 address bytes; the first eight bytes choose notes from the
// C major pentatonic scale across two octaves (byte % 10); the next eight
// bytes set each note's length (byte % 2: even = 1 beat, odd = 1/2 beat).
// The wallet below registered on Prelude on 2026-12-01; its Pass number
// (830) was read back on-chain with passOf() the same evening, and the
// expected hash and notes are pinned here so a wrong derivation throws
// instead of rendering a melody that is not the wallet's.

import { bytesToHex, hexToBytes, keccak256 } from "./keccak.ts";

export interface MelodyNote {
  readonly name: string;
  readonly beats: 1 | 0.5;
}

// The C major pentatonic scale across two octaves, ten notes in all.
const PENTATONIC: readonly string[] = [
  "C4",
  "D4",
  "E4",
  "G4",
  "A4",
  "C5",
  "D5",
  "E5",
  "G5",
  "A5",
];

export const WALLET_ADDRESS = "0x6AA5c8C039164D85Af6F83aA661B36C8731e1330";

// Prelude Pass number of this wallet, read on-chain 2026-12-01 19:51 +07:
// passOf(wallet) = 830, totalRegistered = 830, registration tx in block
// 136809248. The number is shown on the image as "MELODY NO. 830".
export const MELODY_NO = 830;

// keccak-256 of the wallet's 20 address bytes, pinned so the runtime
// derivation can be checked against it before anything is drawn.
export const EXPECTED_HASH =
  "50143007300c1da2b40cc2e2525c1d2177d0d746efa01abbbaec790fbf12ff56";

// The melody the recipe gives for this wallet, pinned the same way.
export const EXPECTED_NOTES: readonly MelodyNote[] = [
  { name: "C4", beats: 1 },
  { name: "C4", beats: 1 },
  { name: "G5", beats: 1 },
  { name: "E5", beats: 1 },
  { name: "G5", beats: 1 },
  { name: "E4", beats: 1 },
  { name: "A5", beats: 0.5 },
  { name: "E4", beats: 0.5 },
];

export function walletAddressBytes(): Uint8Array {
  const hex = WALLET_ADDRESS.slice(2).toLowerCase();
  if (hex.length !== 40) {
    throw new Error(`wallet address is not 20 bytes: ${WALLET_ADDRESS}`);
  }
  return hexToBytes(hex);
}

// Derive the eight notes from the address, exactly as the recipe says.
export function deriveMelody(): { hashHex: string; notes: MelodyNote[] } {
  const hash = keccak256(walletAddressBytes());
  const hashHex = bytesToHex(hash);
  const notes: MelodyNote[] = [];
  for (let i = 0; i < 8; i += 1) {
    const name = PENTATONIC[hash[i] % 10];
    const beats: 1 | 0.5 = hash[8 + i] % 2 === 0 ? 1 : 0.5;
    notes.push({ name, beats });
  }
  return { hashHex, notes };
}

// Derive the melody and check it against the pinned values. Anything
// wrong here means the image would show someone else's melody, so the
// program stops instead of drawing.
export function verifiedMelody(): { hashHex: string; notes: MelodyNote[] } {
  const derived = deriveMelody();
  if (derived.hashHex !== EXPECTED_HASH) {
    throw new Error(
      `keccak-256 mismatch: computed ${derived.hashHex}, expected ${EXPECTED_HASH}`,
    );
  }
  if (derived.notes.length !== EXPECTED_NOTES.length) {
    throw new Error(`expected 8 notes, derived ${derived.notes.length}`);
  }
  for (let i = 0; i < EXPECTED_NOTES.length; i += 1) {
    const want = EXPECTED_NOTES[i];
    const got = derived.notes[i];
    if (got.name !== want.name || got.beats !== want.beats) {
      throw new Error(
        `note ${i + 1} mismatch: derived ${got.name} (${got.beats}), expected ${want.name} (${want.beats})`,
      );
    }
  }
  return derived;
}

// Short form of the wallet for the footer line: 0x6AA5...1330.
export function walletShort(): string {
  return `${WALLET_ADDRESS.slice(0, 6)}...${WALLET_ADDRESS.slice(-4)}`;
}
