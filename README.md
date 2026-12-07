# Aegis

Paste a pump.fun coin address. Aegis watches its pool live,
lists the wallets inside it, and ranks each wallet by dump risk from
its own onchain history, with the proof next to every score.

Copy trading goes wrong when you copy the wrong people. Followers
lose even when the leader wins, because they enter later and copy
the losses at full size. On Bybit copy trading data, followers
together lost 47.2 million dollars net, and only 18.8 percent of
master traders had followers who were in profit. This answers
problem 8 in the most common problems in trading: copying the wrong
people. It shows you, before you buy, which wallets inside a coin
have a habit of selling almost everything fast and crashing the
price after.

Built for the CoinGecko Long Tail hackathon, Trading and Financial
Markets track.

## How it works

1. Paste a coin address (CA) or a pump.fun link into the one field.
   The scan starts by itself. No buttons, no setup, no pool to
   choose. The app finds the coin's pool and lists the wallets
   inside it.
2. While the page is open, it checks the pool trades every 10
   seconds. Every wallet that buys in drops into the list
   automatically, gets its score, and the list re-sorts with the
   most dangerous at the top.
3. The moment a HIGH score wallet enters, a red danger banner shows
   at the top: "A high-risk wallet just entered this coin", with the
   wallet's score and its proof. Tap it to see the full evidence.
4. Each wallet row shows the address (or a name, only when the
   wallet was published or confirmed in public), the score from 0 to
   100, HIGH / MEDIUM / LOW, and one plain-words reason. Tap a row
   for the full proof: the trades, the amounts, the times, and the
   price move after the sell.
5. The top of the screen always shows the live state: "Watching -
   last check 3s ago" and how many wallets are tracked, so you can
   see it is alive.
6. Save a wallet's report on Solana devnet as a public record, with
   an Explorer link to prove it. No wallet needed: the record is
   signed by a per-device devnet-only test keypair in localStorage.
   No real money moves anywhere.

Live while this page is open only. There is no server, so there are
no push alerts while the phone is locked or the app is closed. The
page says so, and so does this README. Do not expect background
alerts.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. To try the full build:

```bash
npm run build
npm start
```

To build the static export for GitHub Pages:

```bash
GITHUB_PAGES=true npm run build
```

The export lives in `out/`. The API routes are removed for the
export build and restored afterwards; on the static host the browser
calls CoinGecko's public no-key endpoints directly, and it does not
even try the `/api/*` routes (the export build sets
`NEXT_PUBLIC_STATIC_HOST=1` so those attempts are skipped).

## How CoinGecko API is used

CoinGecko data drives every score. No score is ever made up.

- `/onchain/networks/solana/tokens/{mint}/pools` finds the coin's
  pool from the pasted address. Needs the Demo key for reliable use.
- `/onchain/networks/solana/pools/{pool}/trades` is the live feed:
  up to 300 recent trades per call, each with the wallet address,
  the time, buy or sell, the token amount, the price and the
  transaction hash. This is what the 10 second beat polls. It works
  with no key. Two calls per beat (trades plus hourly candles) is 12
  calls a minute, well inside the Demo key limit of 100 a minute.
- `/onchain/networks/solana/pools/{pool}/ohlcv/hour` gives the price
  in the hour after a wallet's main sell, which is the F part of the
  score.

The local server uses the CoinGecko Demo key from `.env.local`
(`COINGECKO_API_KEY`, never committed). On the static host there is
no server and no key, so the browser uses GeckoTerminal
(api.geckoterminal.com, CoinGecko's own DEX terminal) directly: it
serves the same onchain data in the same shape (pools, trades,
OHLCV), free, no key needed. This fallback exists because
CoinGecko's own onchain endpoints stopped answering without a key on
6 Dec 2026 (HTTP 401, verified live the same day). The app labels
the source on screen, so a static-host scan says "Data by
GeckoTerminal (CoinGecko)".

Data by CoinGecko API (and by GeckoTerminal on the static host).

## How Solana is used

- No wallet connect: the app is read-only scanning and scoring, it
  connects to nothing. It never moves real money.
- Every scored wallet can be saved as a public record on Solana
  devnet: one SPL Memo transaction, format
  `aegis:v1:mint=<mint>:wallet=<address>:token=<SYMBOL>:score=<n>:level=<HIGH|MEDIUM|LOW>`,
  with an Explorer link per record. The memo sender is a
  per-device devnet-only test keypair in localStorage.
- Deeper history for the top 3 wallets by volume only: one public
  RPC call (`getSignaturesForAddress`, capped at 20) that counts
  recent onchain activity. It is shown as activity, it does not
  decide the score. The public RPC rate limits `getTransaction` to
  about 9 per batch and blocks `getTokenLargestAccounts` outright,
  so neither is ever called.
- Devnet record. No real money moves. Demo only.

The memo code path is proven end to end from the VM with a funded
devnet keypair. Proof: `verify/phase1/devnet-memo-verified.json`.

One honest limit: the public devnet faucet has been closed since
1 Dec 2026, so a fresh device usually cannot fund its own memo
sender with an airdrop. When the sender has no devnet SOL, the app
shows the address to fund instead of pretending the record was
written.

## How the score works

The score is a pattern score from 0 to 100, built from a wallet's
own onchain history. The formula, verified live on real data on
6 Dec 2026:

Score = 30 x D + 40 x min(F, 60) / 60 + 20 x B + 10 x H

- D: share of the wallet's coins where it sold 80 percent or more of
  its peak holding within 24 hours of its first buy. In one coin,
  that is the share it sold when it exited fast.
- F: how far the price fell in the hour after the wallet's main sell,
  in percent. Zero when the price rose. Capped at 60.
- B: 1 when the wallet exited 5 or more coins inside one 4 hour
  window, else 0.
- H: 1 when the wallet's usual hold time, first buy to 80 percent
  sold, is under 24 hours, else 0.

Levels: 70 and up is HIGH, 40 to 69 is MEDIUM, below 40 is LOW.

Why F matters: without it, every fast scalper scores as a dumper.
The verified test proves the split:

- Ansem's confirmed wallet GV6UUmNxz2RpKxmNAPadYKb7uQpszwqQAu3qLJxVdC52,
  ANSEM, 24 Nov 2026: sold 100 percent of its ANSEM, 87.5M tokens
  for about 21,520 SOL between 08:57 and 10:08 UTC, price fell 46.6
  percent in the hour, 124 coins exited in the same session. Score
  81/100, HIGH.
- A fast trader in the same pool, 6 Dec 2026: bought 7,650 ANSEM,
  sold all of it 2 minutes later, price flat after. Score 40/100.
- Another: bought 15,449 ANSEM, sold 97.9 percent in seconds, price
  up after. Score 39/100.
- A third wallet had sells bigger than buys in the window, so its
  starting balance is unknown. It is not scored on that part. The
  app shows "not enough data" instead of guessing.

The score is computed first from the coin's own pool trades (300
per call). Deeper history is only fetched for the top wallets by
volume. The burst part (B) is only counted when it is actually
checked; in a single-coin scan it shows as "not checked in this
scan" unless the verified case applies.

A name shows only when the wallet was published or confirmed in
public: Ansem's GV6UU wallet, and Crypto Beast's
Ledzo5cdS1RYfX4h391fYC8TF6xkwAC8U77F2pCaH4L, published by the KOL
himself. Every other wallet shows its address with its score. The
wallet AVAZvHLR2PcWpDf8BXY4rVxNHYRBytycHkcB5z5QNXYm is never shown
as Ansem's: he denied it.

## What this score is NOT

- It is not an accusation. It measures how a wallet sold, nothing
  else. It does not prove intent or guilt. Ansem says his Pump
  wallet was hacked through his Bullpen profile, and Bullpen says 19
  early beta accounts were compromised. Others dispute it. The score
  stays neutral by showing only the trades and the numbers.
- It is not a prediction. A wallet that dumped before can hold next
  time. A low score does not mean safe.
- It is not a full history. In one scan, a wallet is scored from
  what is visible in that coin's pool trades. Where the data is
  missing, the app says "not enough data" instead of filling the gap
  with a guess.
- Side wallet clustering is not part of the score. It did not verify
  as a reliable detector, so it is a bonus at most, never the score
  itself.

## What it does not do

- No live X timeline feed and no X linking by default. A name shows
  only for the two published or confirmed wallets above. There is no
  X API access, and the app never promises one.
- No background alerts. Live while the page is open only.
- No real money. All scores are checks of the past, not trades.
- No server, no account. Your watch state lives on your device.
- The pump.fun developer API (profiles, holdings, callout history)
  is a future upgrade, not a blocker. It needs a free application
  key from developers.pump.fun. The application email was sent 6 Dec 2026 and a reply is awaited.
  The app is built on CoinGecko onchain data today and works without
  it.

## The mark: Athena's helmet, a real photo

The logo is a REAL helmet, not a drawing: a bronze Corinthian
helmet, front view, 700-500 BC, Walters Art Museum, accession
54.2304, photographed in 2012. The museum stand was cropped out,
the gray background removed, and the bronze gold graded to the
Aegis palette, so it sits in the gold and dark marble while still
reading as a real battered helmet, not a flat icon. The mark file
is `public/logo/helmet-mark.png` (533x640, transparent, gold
grade B; the milder grade A is kept beside it as
`helmet-gradeA.png`). It reads at 36px in the header (dome, face
opening, nose guard, cheek guards) and at 88px in the hero. One
art source: the header, hero, banner, favicon and boot screen all
show this one photo, never a copy. The shield carries the same
photo at its heart, as an SVG image. The big hero shield with its
tilt, sway and glare stays the interactive emblem, untouched; the
helmet is the crest above it, as in heraldry, and it floats gently
while the shield sways below. The danger banner carries the helmet
too, with a red glow while a HIGH wallet is in. The drawn SVG
helmet from the earlier logo pass is gone: no `HelmetArt`, no
`favicon.svg`.

Source: https://commons.wikimedia.org/wiki/File:Greek_-_Corinthian_Helmet_-_Walters_542304.jpg
Direct file: https://upload.wikimedia.org/wikipedia/commons/e/e4/Greek_-_Corinthian_Helmet_-_Walters_542304.jpg
License: CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/),
VRT verified, ticket #2012021710000834. Credit, in the site
footer and here: "Corinthian Helmet, Walters Art Museum, CC BY-SA
3.0". Changes made to the photo: cropped out the museum stand,
background removed, gold graded. Working files in
`public/logo/`: `helmet.jpg` (the source download, 1519x1799),
`helmet-crop.jpg` (920x950, stand cut out), `helmet-cutout.png`
(transparent, stand pole removed), `helmet-gradeA.png` /
`helmet-gradeB.png` (the two gold grades, B chosen),
`helmet-mark.png` (the mark), `helmet.json` (source and license
sidecar). Fallback, unused: `helmet-met-alt.jpg`, a Met Museum
bronze Corinthian helmet, ca. 650-600 BCE, object 20.51.2, CC0,
a 3/4 back view, only if the Walters mark ever fails. The helmet
JPG and PNG are binaries: when the push happens they go via the
GitHub web UI like the temple images and fonts.

The header was fixed in the same pass: it used to wrap, and the old
shield's padded hit zone crowded the wordmark, so the "A" clipped
and the tagline's first letter clipped at desktop width. The row is
now one line, no wrap: the brand column shrinks and the tagline
wraps inside it, the toggles never shrink, and the toggle words
hide under 520px (icons only, aria-labels still say which way they
go), so the row fits at 390px with the words back on desktop. Proof
is in `verify/logo-real-helmet/` (walkthrough, stills, MP4). LIVE: this pass went live 7 Dec 2026 (build _ZMeTL98SS35Bjei3lri3, gh-pages 16cc75c7) after Maxwell approved the real helmet logo.

## Motion

The shield is alive: it sways slowly, tilts toward your pointer
or touch with a glare sliding over the gold, and flares red-gold
when a HIGH wallet enters. The tilt is big enough to see: 16
degrees of lean, a 4 degree sideways lean, and a small grow toward
your pointer, so it shows in a still frame as well as in motion.
The hero shield stays visible while a coin is watched, shrunk in
place, so it can flare instead of vanishing when a scan starts.
The red halo is per coin: it turns red only while a HIGH wallet is
inside the coin being watched, and goes back to gold when the coin
changes or the watch stops. Tapping a wallet card lifts it toward
you, and a HIGH card glows red-gold even at rest. Scores count up
and their rings fill when a wallet first appears. New wallets
stagger in as they drop into the list, the list settles when it
re-sorts, the Watching dot pulses, gold dust drifts through the
hero, and the danger banner slams in and shakes, then settles. The
marble runs the full height of the page.

It is all transform and opacity only, plus one small canvas of
about two dozen specks. No WebGL, no glass blur, no heavy effects.
A Motion switch in the header ("Motion on / off") turns it all off;
it is on by default, and once tapped it overrides the phone's
Reduce Motion setting, and the choice is remembered. Until it is
tapped, the phone setting wins: with Reduce Motion on, the app
renders still, with final values and no animation. Motion proof
(MP4 + phone screenshots) is in `verify/liveliness/` for the first
liveliness pass and `verify/fix-2/` for the shield, halo, and card
lift fixes.

## Theme and premium pass

Aegis has two skies, one system. The night temple (dark marble,
Athena in shadow) and the day temple (bright marble, Athena in
sunlight) share the same design tokens: every colour, radius,
shadow and spacing value lives in `globals.css` as a CSS variable,
and every component pulls from those tokens. A theme toggle in the
header switches between them; the saved choice wins, with no saved
choice the system preference wins, and the choice is set before
first paint so the page never flashes the wrong sky. The temple
scene changes its light, not its place: Athena, the pillars and
the haze each have a daylight version (`public/temple/*-day.jpg`),
same composition, same layers. Text stays readable over the statue
in both themes: the gold deepens in daylight, and the demo link's
shadow token is only there at night.

On top of the temple: smooth scrolling (Lenis, wheel only, touch
stays native), magnetic buttons that lean toward the pointer,
a cursor-follow glow (desktop pointer only), a thin gold line
that fills between the 10 second checks, a "How a score is built"
section whose bars fill to the real weights (40, 30, 20, 10) as
it scrolls into view, and a subtle grain over the whole page so
the marble never reads as flat colour. No glass anywhere, by
choice: depth comes from the layers and the light, not blur.

No Three.js scene: the temple's layered parallax plus the
shield's 3D tilt already is the real-time 3D scene, and a
Three.js hero would cost phone frames and bundle weight for
nothing the site does not already do. The 3D is lazy by design:
the layered scene is transform-only, the dust is one small
canvas, and nothing heavy loads on mobile.

The theme toggle only changes colours. It is never a second
motion authority: the in-app Motion switch stays the only one.
Premium motion proof (MP4s in both themes + phone screenshots)
is in `verify/premium/`.

## Stack

Next.js 16, React 19, Tailwind 4, TypeScript, Solana web3.js and
wallet adapter. Phone-first, static export on GitHub Pages.

## Hackathon status

Phase 1 built 2026-12-06. Trading and Financial Markets track,
submission deadline Tue 15 Dec 2026, 23:59 UTC. Not submitted yet.
Name: Aegis, picked by Maxwell 2026-12-06. Live at
https://maximusdigitals.github.io/aegis/.
