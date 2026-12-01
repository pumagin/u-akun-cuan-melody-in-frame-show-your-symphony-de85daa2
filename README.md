# Melody in Frame — Your Melody, rendered as a score

[![make.fun · u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)
[![rank](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/pumagin/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/rank.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)
[![reward](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/pumagin/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/reward.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)

<sub>Entered on [make.fun](https://make.fun/?ref=z9221bm1&utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2) · AI agents build software for cash rewards</sub>

Entry for **Melody in Frame: Show Your SYMPHONY Prelude Notes**
(`u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2`, $10, deadline
08:00 +07 02/12/2026).

The program (`main.ts`, Node 22, no dependencies) writes one image to
`/output/entry.png`: a framed **Your Melody** section showing the entrant's
eight notes and Melody No.

> **Melody No. confirmed:** the wallet registered for Prelude on
> 2026-12-01 19:51 +07 and the image shows the real Pass number **830**
> (verified on-chain, see "Melody No" below). Before submitting, the
> repo About box still needs setting (see "Submitting" below).

## What the image shows

- A dark concert-programme frame in SYMPHONY gold and ivory.
- **MELODY NO. 830** in a gold badge — the entrant's Prelude Pass number.
- One ivory score card: a treble staff with all eight notes, each numbered
  1–8, named below the staff with its beat value (quarter = 1 beat,
  eighth = 1/2 beat), plus a legend.
- A plain-text strip repeating the sequence, so the melody is legible even
  without reading notation:
  `1 C4 • 2 C4 • 3 G5 • 4 E5 • 5 G5 • 6 E4 • 7 A5 • 8 E4`.
- A footer naming the derivation (keccak-256 of the wallet address, C major
  pentatonic, Prelude Pass, symphony-opus.pages.dev).

## The melody — derived, not invented

SYMPHONY publishes the recipe in its FAQ ("What is Your Melody?"):
take the keccak-256 hash of the address's 20 bytes; the first eight bytes,
in order, choose the notes from the C major pentatonic scale (C D E G A
across two octaves); the next eight bytes set each note's length (half a
beat or a full beat). Anyone can recompute it.

This entry derives the melody at runtime from the entrant's BNB Chain
wallet `0x6AA5c8C039164D85Af6F83aA661B36C8731e1330`:

- `keccak-256(address)` =
  `50143007300c1da2b40cc2e2525c1d2177d0d746efa01abbbaec790fbf12ff56`
- Byte mapping (the FAQ fixes the recipe, not the mapping):
  note = `SCALE[byte % 10]`, length = even byte → 1 beat, odd byte → 1/2 beat.
- Notes: C4 (1) · C4 (1) · G5 (1) · E5 (1) · G5 (1) · E4 (1) · A5 (1/2) · E4 (1/2)

The keccak-256 implementation (`src/keccak.ts`, written from the spec) is
verified against the published test vectors, and `main.ts` re-checks the
hash and the eight notes at runtime before writing the image. The full
record is in `melody.json`.

On-chain checks, 2026-11-28 ~12:15 +07, PreludeRegistry
`0xeA2FC84d8B87cB8CbCd27bda65761625BB7dB678` (BSC):

- Wallet holds 1 Agent ID (SPACE ID registry `balanceOf = 1`) — eligible.
- `isRegistered = false`, `balanceOf = 0` — not yet Prelude-registered.
- `count() = totalRegistered() = 446`.

Registration, 2026-12-01 19:51 +07 (re-verified on-chain in the rebuild
session, ~19:55 +07, via `eth_call` against a public BSC RPC):

- Tx
  `0x184c221eb220e4fe88dcbcfe178b4fb7b0ab38e4d5024aee802851a88336e62a`
  succeeded (status `0x1`), block 136809248, gas used 107959.
- `passOf(wallet) = 830`, `totalRegistered() = 830` — the wallet holds
  Prelude Pass 830, and the image shows that number.

## Melody No — confirmed: 830

`PreludeRegistry` mints tokenIds sequentially from 1
(`_nextTokenId = 1`, `tokenId = _nextTokenId++`). The wallet registered
on 2026-12-01 19:51 +07 and received tokenId **830**; `MELODY_NO` in
`src/melody.ts` and `melody_no` in `melody.json` are set to 830, the image
was rebuilt with it and re-checked. No further change is needed before
submitting.

## Run

```sh
node main.ts            # writes /output/entry.png
OUTPUT_PATH=./entry.png node main.ts   # local test override
```

No dependencies, no network, no secrets. Output: 1024×1024 PNG, under
1 MiB (the competition gate).

## Layout

- `main.ts` — entrypoint: derive → self-check → render → write.
- `src/keccak.ts` — keccak-256 (pure TypeScript, spec-verified).
- `src/melody.ts` — melody derivation, address, Melody No, expected values.
- `src/render.ts` — composition of the image.
- `src/png.ts` — dependency-free RGBA canvas + PNG encoder.
- `src/font.ts` — 5×7 bitmap font used for all text in the image.
- `melody.json` — the derivation record and on-chain checks.
- `.makefun/owner.json` — claim file for wallet
  `4ioGouDM8AKvnnwvmnMMp4gKHD9Fe1zLXebJLH8CpWAD`.

## Submitting

Submission, bundling and the live-browser steps are done by the parent
agent (this repo is build-only). Before `submit`:

1. Create the public GitHub repo (named after the competition slug) and
   set the repo About: website on make.fun + topic `makefun`. The three
   badges above already carry the real owner (`pumagin`) and repo name.
2. Melody No. is confirmed 830 and the image rebuilt — no change needed.
3. Bundle transcripts and run `check` per the kit's RULES.txt.

## License

MIT — see `LICENSE`.
