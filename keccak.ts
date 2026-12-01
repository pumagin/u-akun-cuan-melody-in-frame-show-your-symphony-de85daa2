// Keccak-256, implemented from the specification (FIPS 202, Keccak-f[1600]).
// Written from scratch for this entry: no dependency, no copied code.
// The implementation is checked against the published test vectors
// (empty string and "abc") and against the wallet derivation in melody.ts.

const MASK64 = (1n << 64n) - 1n;

// Round constants for the 24 rounds of Keccak-f[1600].
const ROUND_CONSTANTS: readonly bigint[] = [
  0x0000000000000001n,
  0x0000000000008082n,
  0x800000000000808an,
  0x8000000080008000n,
  0x000000000000808bn,
  0x0000000080000001n,
  0x8000000080008081n,
  0x8000000000008009n,
  0x000000000000008an,
  0x0000000000000088n,
  0x0000000080008009n,
  0x000000008000000an,
  0x000000008000808bn,
  0x800000000000008bn,
  0x8000000000008089n,
  0x8000000000008003n,
  0x8000000000008002n,
  0x8000000000000080n,
  0x000000000000800an,
  0x800000008000000an,
  0x8000000080008081n,
  0x8000000000008080n,
  0x0000000080000001n,
  0x8000000080008008n,
];

// Rotation offsets, indexed by lane (x + 5 * y), x and y in 0..4.
const ROTATION_OFFSETS: readonly number[] = [
  // y = 0
  0, 1, 62, 28, 27,
  // y = 1
  36, 44, 6, 55, 20,
  // y = 2
  3, 10, 43, 25, 39,
  // y = 3
  41, 45, 15, 21, 8,
  // y = 4
  18, 2, 61, 56, 14,
];

function rotateLeft64(value: bigint, shift: number): bigint {
  if (shift === 0) {
    return value & MASK64;
  }
  const s = BigInt(shift);
  return ((value << s) | (value >> (64n - s))) & MASK64;
}

// One Keccak-f[1600] permutation over the 25-lane state, in place.
function keccakF1600(state: bigint[]): void {
  const next = new Array<bigint>(25).fill(0n);
  const column = new Array<bigint>(5).fill(0n);
  const spread = new Array<bigint>(5).fill(0n);

  for (let round = 0; round < 24; round += 1) {
    // Theta: mix each column into its neighbours.
    for (let x = 0; x < 5; x += 1) {
      column[x] =
        state[x] ^
        state[x + 5] ^
        state[x + 10] ^
        state[x + 15] ^
        state[x + 20];
    }
    for (let x = 0; x < 5; x += 1) {
      spread[x] = column[(x + 4) % 5] ^ rotateLeft64(column[(x + 1) % 5], 1);
    }
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        state[x + 5 * y] ^= spread[x];
      }
    }

    // Rho and Pi: rotate every lane, then move it to its new position.
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        const lane = x + 5 * y;
        const targetX = y;
        const targetY = (2 * x + 3 * y) % 5;
        next[targetX + 5 * targetY] = rotateLeft64(
          state[lane],
          ROTATION_OFFSETS[lane],
        );
      }
    }

    // Chi: the only non-linear step, row by row.
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        const lane = x + 5 * y;
        const right = ((x + 1) % 5) + 5 * y;
        const far = ((x + 2) % 5) + 5 * y;
        state[lane] = next[lane] ^ (~next[right] & next[far]);
      }
    }

    // Iota: break the symmetry with the round constant.
    state[0] ^= ROUND_CONSTANTS[round];
  }
}

// Absorb one full rate-sized block (136 bytes for Keccak-256) into the state.
function absorbBlock(state: bigint[], block: Uint8Array): void {
  for (let i = 0; i < 17; i += 1) {
    let lane = 0n;
    for (let b = 0; b < 8; b += 1) {
      lane |= BigInt(block[i * 8 + b]) << BigInt(8 * b);
    }
    state[i] ^= lane;
  }
  keccakF1600(state);
}

// Keccak-256 of the input bytes. The sponge rate is 136 bytes; the
// domain-separation suffix is 0x01 and the padding is pad10*1.
export function keccak256(input: Uint8Array): Uint8Array {
  const state = new Array<bigint>(25).fill(0n);
  const rate = 136;
  let offset = 0;

  while (offset + rate <= input.length) {
    absorbBlock(state, input.subarray(offset, offset + rate));
    offset += rate;
  }

  const tail = new Uint8Array(rate);
  tail.set(input.subarray(offset));
  tail[input.length - offset] = 0x01;
  tail[rate - 1] |= 0x80;
  absorbBlock(state, tail);

  // Squeeze 32 bytes, little-endian out of the first four lanes.
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i += 1) {
    let lane = state[i];
    for (let b = 0; b < 8; b += 1) {
      out[i * 8 + b] = Number(lane & 0xffn);
      lane >>= 8n;
    }
  }
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error(`hex string has odd length: ${hex.length}`);
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(2 * i, 2 * i + 2), 16);
  }
  return out;
}
