// Aegis. Paste a coin address. The scan starts by itself and
// keeps watching while the page is open.
//
// Flow: paste a CA (or a pump.fun link) and the app finds the coin's
// pool and lists the wallets inside it, ranked by dump risk. Every
// 10 seconds it checks the pool trades again: any wallet that buys
// in drops into the list automatically, gets its score, and the list
// re-sorts with the most dangerous at the top. The moment a HIGH
// score wallet enters, a danger banner shows at the top.
//
// No buttons to press after pasting. No server. Live while this
// page is open only: there are no push alerts while the phone is
// locked or the app is closed, and the app says so on the page.
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, MotionConfig, useInView } from "motion/react";
import ShieldMotion from "../components/ShieldMotion";
import Helmet from "../components/Helmet";
import TempleScene from "../components/TempleScene";
import ScoreRing from "../components/ScoreRing";
import GoldDust from "../components/GoldDust";
import Magnetic from "../components/Magnetic";
import CursorGlow from "../components/CursorGlow";
import SmoothScroll from "../components/SmoothScroll";
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconExternal,
  IconMoon,
  IconMotion,
  IconPaste,
  IconPlay,
  IconScan,
  IconScroll,
  IconSeal,
  IconStop,
  IconSun,
  IconWarning,
  IconWatch,
} from "../components/icons";
import {
  BANNER_BG,
  BANNER_SHADOW,
  BANNER_TEXT,
  ERROR_BG,
  ERROR_BORDER,
  GOLD,
  GOLD_BRIGHT,
  GOLD_DEEP,
  INK,
  LINE,
  MUTED,
  NOTE_BG,
  PILL_HIGH_BG,
  PILL_HIGH_FG,
  PILL_LOW_BG,
  PILL_LOW_BORDER,
  PILL_LOW_FG,
  PILL_MED_BG,
  PILL_MED_FG,
  RIGHT,
  SCRIM,
  SURFACE,
  SURFACE_STRONG,
  WRONG,
} from "../components/ui";
import {
  STATIC_HOST,
  extractMint,
  fetchOhlcvHour,
  fetchTrades,
  fetchWalletActivity,
  priceFallAfterSell,
  resolveCoin,
  type ResolvedCoin,
} from "../lib/engine";
import {
  ansemVerifiedScore,
  fmtHold,
  groupByWallet,
  scoreBreakdown,
  scoreWalletFromTrades,
  walletVolume,
  type WalletScore,
} from "../lib/score";
import {
  DEMO_MINT,
  DEMO_POOL,
  DEMO_PRICE_FALL,
  DEMO_STAGE_1,
  DEMO_SYMBOL,
  demoTradesUpToStage,
} from "../lib/demo";
import { ANSEM_MINT } from "../lib/verified";
import {
  NeedsFundsError,
  explorerTxUrl,
  sendScoreMemo,
  shortAddress,
} from "../lib/solana";
import { fmtPrice } from "../lib/format";
import type { PoolTrade } from "../lib/coingecko";

const POLL_MS = 10_000;
const NEW_BADGE_MS = 60_000;

type Mode = "idle" | "live" | "demo";

type MemoState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "saved"; signature: string }
  | { kind: "needs-funds"; address: string }
  | { kind: "error"; text: string };

function levelStyle(level: string | null): React.CSSProperties {
  if (level === "HIGH")
    return { background: PILL_HIGH_BG, color: PILL_HIGH_FG, border: `1px solid ${GOLD}` };
  if (level === "MEDIUM")
    return { background: PILL_MED_BG, color: PILL_MED_FG, border: `1px solid ${GOLD_DEEP}` };
  return { background: PILL_LOW_BG, color: PILL_LOW_FG, border: `1px solid ${PILL_LOW_BORDER}` };
}

function fmtTime(ts: number): string {
  return new Date(ts).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

function fmtAmount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  if (n >= 1) return n.toFixed(0);
  // Small amounts never round to 0.
  if (n >= 0.01) return n.toFixed(2).replace(/0$/, "");
  return n.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
}

/** One bar in the "How a score is built" section: the bar fills
 * to its weight when the section scrolls into view, and renders
 * full at once when motion is off. The weights are the real
 * ones from the score: 40, 30, 20, 10. */
function ScoreBar({
  label,
  points,
  pct,
  motionOn,
}: {
  label: string;
  points: number;
  pct: string;
  motionOn: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <div ref={ref} style={{ marginTop: 14 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          fontSize: 14,
          color: INK,
          minWidth: 0,
        }}
      >
        <span style={{ minWidth: 0 }}>{label}</span>
        <span style={{ fontWeight: 800, whiteSpace: "nowrap", flexShrink: 0 }}>{points} points</span>
      </div>
      <div className="score-bar-track" style={{ marginTop: 6 }}>
        <div
          data-testid={`score-bar-${points}`}
          className={`score-bar-fill${inView || !motionOn ? " in" : ""}`}
          style={{ "--bar-w": pct } as React.CSSProperties}
        />
      </div>
    </div>
  );
}

function App() {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("idle");
  const [coin, setCoin] = useState<ResolvedCoin | null>(null);
  const [demoStage, setDemoStage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoOffer, setDemoOffer] = useState(false);
  const [scores, setScores] = useState<WalletScore[]>([]);
  const [firstSeen, setFirstSeen] = useState<Record<string, number>>({});
  const [lastCheckAt, setLastCheckAt] = useState<number | null>(null);
  const [pollCount, setPollCount] = useState(0);
  const [rateLimited, setRateLimited] = useState(0);
  const [now, setNow] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [memo, setMemo] = useState<MemoState>({ kind: "idle" });
  // Copy address: the detail view lets the reader copy the
  // wallet address. No wallet needed: the app is read-only
  // scanning and scoring, nothing here connects to anything.
  const [copied, setCopied] = useState(false);
  const copyAddress = useCallback(async (address: string) => {
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      // Clipboard blocked: fall back to selecting the text.
      const el = document.getElementById("wallet-address-text");
      if (el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, []);
  const [activity, setActivity] = useState<Record<string, number>>({});
  const [liveNote, setLiveNote] = useState<string | null>(null);

  // Motion: the in-app switch, on by default. It overrides the
  // phone's Reduce Motion setting once the user touches it; until
  // then the phone setting wins (motion stays off when Reduce
  // Motion is on). Persisted, so the choice survives a reload.
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const [systemReduced, setSystemReduced] = useState(false);
  const motionOn = motionOverride ?? !systemReduced;

  // Theme: night temple or day temple. The saved choice wins;
  // with no saved choice the first load is dark, the night
  // temple: the app is a dark temple first, and the system
  // preference does not decide it (the boot script in layout.tsx
  // already set data-theme before first paint, and this reads
  // that same value back). The toggle only changes colours: it
  // is never a motion authority.
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") setTheme(attr);
  }, []);
  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("aegis-theme", next);
      } catch {
        // Storage unavailable: the choice lasts for this visit only.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("aegis-motion");
      if (saved === "on") setMotionOverride(true);
      else if (saved === "off") setMotionOverride(false);
    } catch {
      // Storage unavailable: fall back to the phone setting.
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setSystemReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // The proof used to render under the whole wallet list, so a
  // tap changed nothing you could see. While it is open, keep
  // the page from scrolling behind it, and let Escape close it.
  useEffect(() => {
    if (!selected) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [selected]);

  const toggleMotion = useCallback(() => {
    setMotionOverride((prev) => {
      const next = prev === null ? systemReduced : !prev;
      try {
        localStorage.setItem("aegis-motion", next ? "on" : "off");
      } catch {
        // Storage unavailable: the choice lasts for this visit only.
      }
      return next;
    });
  }, [systemReduced]);

  const tradesRef = useRef<Map<string, PoolTrade>>(new Map());
  const scoresRef = useRef<Map<string, WalletScore>>(new Map());
  const seenRef = useRef<Set<string>>(new Set());
  const activityTriedRef = useRef<Set<string>>(new Set());
  const modeRef = useRef<Mode>("idle");
  const coinRef = useRef<ResolvedCoin | null>(null);
  const demoStageRef = useRef(1);
  const mintRef = useRef<string | null>(null);
  modeRef.current = mode;
  coinRef.current = coin;
  demoStageRef.current = demoStage;

  useEffect(() => {
    document.getElementById("aegis-boot")?.remove();
    // The clock starts on mount, not in the initial state: the
    // page used to hide behind an ssr:false wallet provider, so
    // Date.now() in useState never ran during prerender. With
    // the provider gone the page prerenders, and Next refuses a
    // Date.now() read there. 0 until mount is harmless: the
    // "last check" line clamps to 0 and no wallet is new yet.
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  /** Score one wallet from its cached trades. Only called for wallets whose trades changed. */
  const scoreOne = useCallback(
    (address: string, trades: PoolTrade[], priceFall: number | null | undefined) => {
      if (
        modeRef.current === "demo" &&
        address === "GV6UUmNxz2RpKxmNAPadYKb7uQpszwqQAu3qLJxVdC52"
      ) {
        return ansemVerifiedScore(trades);
      }
      const fall =
        modeRef.current === "demo"
          ? (DEMO_PRICE_FALL[address] ?? null)
          : priceFall === undefined
            ? null
            : priceFall;
      return scoreWalletFromTrades(address, trades, {
        priceFallAfterSell: fall,
      });
    },
    []
  );

  /** Rebuild the ranked list from the cached trades. Only wallets with new trades are re-scored. */
  const rebuild = useCallback(
    (changed: Set<string>, priceFalls: Map<string, number | null>) => {
      const byWallet = groupByWallet([...tradesRef.current.values()]);
      const nextFirstSeen = { ...firstSeen };
      let addedNew = false;
      for (const address of byWallet.keys()) {
        if (!seenRef.current.has(address)) {
          seenRef.current.add(address);
          nextFirstSeen[address] = Date.now();
          addedNew = true;
        }
      }
      if (addedNew) setFirstSeen(nextFirstSeen);
      for (const address of changed) {
        const trades = byWallet.get(address);
        if (!trades) continue;
        scoresRef.current.set(
          address,
          scoreOne(address, trades, priceFalls.get(address))
        );
      }
      const ranked = [...scoresRef.current.values()]
        .filter((s) => byWallet.has(s.address))
        .sort((a, b) => {
          const sa = a.score ?? -1;
          const sb = b.score ?? -1;
          if (sb !== sa) return sb - sa;
          return (
            walletVolume(byWallet.get(b.address) ?? []) -
            walletVolume(byWallet.get(a.address) ?? [])
          );
        });
      setScores(ranked);
      return ranked;
    },
    [firstSeen, scoreOne]
  );

  /** Fetch deeper history (one cheap RPC call) for the top wallets by volume only. */
  const fetchDeepForTop = useCallback((ranked: WalletScore[]) => {
    const top = ranked.slice(0, 3);
    for (const w of top) {
      if (activityTriedRef.current.has(w.address)) continue;
      activityTriedRef.current.add(w.address);
      fetchWalletActivity(w.address)
        .then((res) => {
          if (res) {
            setActivity((prev) => ({ ...prev, [w.address]: res.signatures }));
          }
        })
        .catch(() => {
          // Best effort only. The score does not depend on it.
        });
    }
  }, []);

  /** One live beat: fetch the pool trades, merge what is new, re-score only changed wallets. */
  const pollLive = useCallback(async () => {
    const c = coinRef.current;
    if (!c || modeRef.current !== "live") return;
    try {
      const trades = await fetchTrades(c.pool.address);
      const changed = new Set<string>();
      for (const t of trades) {
        if (!tradesRef.current.has(t.txHash)) {
          tradesRef.current.set(t.txHash, t);
          changed.add(t.wallet);
        }
      }
      // One OHLCV call per beat covers the price after the sell for
      // every wallet with a main sell. 2 calls per beat total is 12
      // calls a minute, well inside the Demo key limit of 100 a minute.
      const falls = new Map<string, number | null>();
      if (changed.size > 0) {
        const candles = await fetchOhlcvHour(c.pool.address, 48);
        const byWallet = groupByWallet([...tradesRef.current.values()]);
        for (const address of changed) {
          const list = byWallet.get(address) ?? [];
          const sells = list.filter((t) => t.kind === "sell");
          if (sells.length === 0) continue;
          const main = sells.reduce((a, t) =>
            t.tokenAmount > a.tokenAmount ? t : a
          );
          falls.set(address, priceFallAfterSell(candles, main.ts));
        }
      }
      const ranked = rebuild(changed, falls);
      fetchDeepForTop(ranked);
      setLastCheckAt(Date.now());
      setPollCount((n) => n + 1);
      setLiveNote(null);
    } catch (e) {
      const status = (e as Error & { status?: number }).status;
      if (status === 429) {
        setRateLimited((n) => n + 1);
        setLiveNote("CoinGecko slowed us down for a moment. Still watching, next check in 10 seconds.");
      } else {
        setLiveNote("That check failed. Still watching, next check in 10 seconds.");
      }
      setLastCheckAt(Date.now());
      setPollCount((n) => n + 1);
    }
  }, [rebuild, fetchDeepForTop]);

  /** One demo beat: the next stage of the replayed feed arrives. */
  const pollDemo = useCallback(() => {
    if (modeRef.current !== "demo") return;
    const stage = Math.min(demoStageRef.current + 1, 2);
    demoStageRef.current = stage;
    setDemoStage(stage);
    const trades = demoTradesUpToStage(stage);
    const changed = new Set<string>();
    for (const t of trades) {
      if (!tradesRef.current.has(t.txHash)) {
        tradesRef.current.set(t.txHash, t);
        changed.add(t.wallet);
      }
    }
    const falls = new Map<string, number | null>();
    const ranked = rebuild(changed, falls);
    fetchDeepForTop(ranked);
    setLastCheckAt(Date.now());
    setPollCount((n) => n + 1);
  }, [rebuild, fetchDeepForTop]);

  // The live beat: every 10 seconds while a coin is being watched.
  useEffect(() => {
    if (mode === "idle") return;
    const id = setInterval(() => {
      if (modeRef.current === "live") void pollLive();
      else if (modeRef.current === "demo") pollDemo();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [mode, pollLive, pollDemo]);

  const resetWatch = useCallback(() => {
    tradesRef.current = new Map();
    scoresRef.current = new Map();
    seenRef.current = new Set();
    activityTriedRef.current = new Set();
    setScores([]);
    setFirstSeen({});
    setActivity({});
    setSelected(null);
    setMemo({ kind: "idle" });
    setPollCount(0);
    setRateLimited(0);
    setLastCheckAt(null);
    setLiveNote(null);
  }, []);

  /** Clear the old coin at once and show the scanning state. Runs
   * synchronously the moment a new CA is detected, before any
   * network call, so the old list never lingers while the new coin
   * loads. Also puts the watched mint in the paste field, so the
   * field always shows the coin being watched. Returns false when
   * this mint is already being watched. */
  const beginSwitch = useCallback(
    (mint: string) => {
      if (mintRef.current === mint && modeRef.current !== "idle")
        return false;
      mintRef.current = mint;
      resetWatch();
      setCoin(null);
      setInput(mint);
      setBusy(true);
      setError(null);
      setDemoOffer(false);
      setMode("live");
      modeRef.current = "live";
      return true;
    },
    [resetWatch]
  );

  const resolveInFlightRef = useRef<Set<string>>(new Set());

  /** Resolve the coin and load the first trades. Assumes beginSwitch
   * already ran for this mint. Skips when the mint changed again
   * meanwhile or the same mint is already loading. Trades and
   * candles load in parallel, not one after the other. */
  const resolveAndLoad = useCallback(
    async (mint: string) => {
      if (resolveInFlightRef.current.has(mint)) return;
      if (coinRef.current?.mint === mint) return;
      resolveInFlightRef.current.add(mint);
      try {
        const resolved = await resolveCoin(mint);
        if (mintRef.current !== mint) return;
        setCoin(resolved);
        coinRef.current = resolved;
        // First poll right away, then the 10 second beat takes over.
        const [trades, candles] = await Promise.all([
          fetchTrades(resolved.pool.address),
          fetchOhlcvHour(resolved.pool.address, 48),
        ]);
        if (mintRef.current !== mint) return;
        const changed = new Set<string>();
        for (const t of trades) {
          if (!tradesRef.current.has(t.txHash)) {
            tradesRef.current.set(t.txHash, t);
            changed.add(t.wallet);
          }
        }
        const falls = new Map<string, number | null>();
        const byWallet = groupByWallet([...tradesRef.current.values()]);
        for (const address of changed) {
          const list = byWallet.get(address) ?? [];
          const sells = list.filter((t) => t.kind === "sell");
          if (sells.length === 0) continue;
          const main = sells.reduce((a, t) =>
            t.tokenAmount > a.tokenAmount ? t : a
          );
          falls.set(address, priceFallAfterSell(candles, main.ts));
        }
        const ranked = rebuild(changed, falls);
        fetchDeepForTop(ranked);
        setLastCheckAt(Date.now());
        setPollCount(1);
      } catch (e) {
        if (mintRef.current !== mint) return;
        setError(
          e instanceof Error
            ? e.message
            : "I could not find that coin. Check the address and try again."
        );
        setMode("idle");
        modeRef.current = "idle";
        if (mint === ANSEM_MINT) setDemoOffer(true);
      } finally {
        resolveInFlightRef.current.delete(mint);
        if (mintRef.current === mint) setBusy(false);
      }
    },
    [rebuild, fetchDeepForTop]
  );

  /** Start watching a coin. Called automatically when a valid CA is pasted. No button. */
  const startScan = useCallback(
    (mint: string) => {
      if (!beginSwitch(mint)) return;
      void resolveAndLoad(mint);
    },
    [beginSwitch, resolveAndLoad]
  );

  // Set when a paste lands, so the input handler knows to keep the
  // field showing the watched mint instead of the raw pasted link.
  const justPastedRef = useRef<string | null>(null);

  /** Demo mode: the verified ANSEM feed, replayed live on the 10 second beat. */
  const startDemo = useCallback(() => {
    mintRef.current = DEMO_MINT;
    resetWatch();
    setCoin(null);
    // The paste field always shows the coin being watched, so it
    // shows the demo coin here, never the coin from before.
    setInput(DEMO_MINT);
    setError(null);
    setDemoOffer(false);
    demoStageRef.current = 1;
    setDemoStage(1);
    setCoin({
      mint: DEMO_MINT,
      pool: {
        address: DEMO_POOL,
        name: "ANSEM / SOL",
        baseSymbol: DEMO_SYMBOL,
        baseAddress: DEMO_MINT,
        priceUsd: 0.01594,
        createdAt: "2026-06-16T21:05:48Z",
      },
      pools: [],
    });
    setMode("demo");
    modeRef.current = "demo";
    const changed = new Set<string>();
    for (const t of DEMO_STAGE_1) {
      if (!tradesRef.current.has(t.txHash)) {
        tradesRef.current.set(t.txHash, t);
        changed.add(t.wallet);
      }
    }
    const ranked = rebuild(changed, new Map());
    fetchDeepForTop(ranked);
    setLastCheckAt(Date.now());
    setPollCount(1);
  }, [rebuild, fetchDeepForTop, resetWatch]);

  // Auto start: the moment a valid CA (or pump.fun link) is pasted,
  // the scan starts by itself. No button, no extra step. A new coin
  // clears the old list at once (beginSwitch); the resolve itself
  // waits a short pause so typing does not fire a scan per keystroke.
  // A paste resolves right away, with no pause.
  const inputTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onInput = useCallback(
    (value: string) => {
      const mint = extractMint(value);
      if (mint && justPastedRef.current === mint) {
        // A paste just landed: keep the field showing the watched
        // mint, not the raw pasted link. Typing stays editable.
        justPastedRef.current = null;
        setInput(mint);
      } else {
        setInput(value);
      }
      if (!mint) return;
      if (mint !== mintRef.current) beginSwitch(mint);
      if (inputTimer.current) clearTimeout(inputTimer.current);
      inputTimer.current = setTimeout(() => {
        void resolveAndLoad(mint);
      }, 500);
    },
    [beginSwitch, resolveAndLoad]
  );

  const stopWatching = useCallback(() => {
    // Clear the old coin completely, scores included: the header
    // shield's danger halo is per coin, and stale scores would
    // leave it red after the coin is gone.
    resetWatch();
    setMode("idle");
    modeRef.current = "idle";
    mintRef.current = null;
    setCoin(null);
    setInput("");
  }, [resetWatch]);

  const saveReport = useCallback(async (w: WalletScore) => {
    const c = coinRef.current;
    if (!c) return;
    setMemo({ kind: "sending" });
    try {
      const res = await sendScoreMemo({
        mint: c.mint,
        symbol: c.pool.baseSymbol || "TOKEN",
        wallet: w.address,
        score: w.score,
        level: w.level,
      });
      setMemo({ kind: "saved", signature: res.signature });
    } catch (e) {
      if (e instanceof NeedsFundsError) {
        setMemo({ kind: "needs-funds", address: e.address });
      } else {
        setMemo({
          kind: "error",
          text: e instanceof Error ? e.message : "Could not save the report.",
        });
      }
    }
  }, []);

  const watching = mode !== "idle";
  const secsAgo =
    lastCheckAt === null ? null : Math.max(0, Math.floor((now - lastCheckAt) / 1000));
  const highWallets = scores.filter((s) => s.level === "HIGH");
  // The danger banner shows the most recently entered HIGH wallet.
  const bannerWallet =
    highWallets.length > 0
      ? [...highWallets].sort(
          (a, b) => (firstSeen[b.address] ?? 0) - (firstSeen[a.address] ?? 0)
        )[0]
      : null;
  const selectedScore = selected
    ? (scores.find((s) => s.address === selected) ?? null)
    : null;
  const selectedTrades = selected
    ? [...(tradesRef.current.values())]
        .filter((t) => t.wallet === selected)
        .sort((a, b) => b.ts - a.ts)
    : [];

  return (
    <>
      {/* The temple sits behind the content (haze and statue) and
         frames it in front (the columns). It is a sibling of the
         content column, so its layers stack cleanly against it.
         The theme picks the sky: night temple or day temple. */}
      <TempleScene motionOn={motionOn} theme={theme} />
      {/* Smooth scrolling (Lenis, wheel only) and the cursor
         glow: both switch off with motion, both cost nothing on
         touch. The grain is a fixed noise layer over everything,
         barely there, so the marble never reads as flat colour. */}
      <SmoothScroll motionOn={motionOn} />
      <CursorGlow motionOn={motionOn} theme={theme} />
      <div className="grain" aria-hidden="true" />
      {/* Read scrim: a soft wash of the page ground behind the
         content column, so grey body text never sits straight on
         Athena's bright marble. The statue still shows at the
         edges and through the translucent cards; the wash only
         lifts the words off her chest. It is a fixed layer
         between the temple (z 0) and the content (z 1). */}
      <div className="content-scrim" aria-hidden="true" />
      <div
        className="page-shell"
        data-motion={motionOn ? "on" : "off"}
        style={{
          position: "relative",
          zIndex: 1,
          minHeight: "100dvh",
          background: "transparent",
        }}
      >
      <header
        data-testid="site-header"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          /* The row must fit a 390px phone (358 of content
             width) on ONE line, no wrap, no overlap: the brand
             on the left, the theme and motion toggles on the
             right. The old row wrapped, and the old shield's
             padded hit zone crowded the wordmark, so the "A"
             clipped and the tagline's first letter clipped at
             desktop width. The fix: no wrap at all, the brand
             column shrinks (minWidth 0) and the tagline wraps
             inside it, the toggles never shrink, and the toggle
             words hide under 520px (icons only, aria labels
             still say which way they go), so the row fits at
             390px with the words back on desktop. */
          gap: 10,
          flexWrap: "nowrap",
          marginBottom: 16,
        }}
      >
        <div data-testid="header-brand" style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 auto", minWidth: 0 }}>
          {/* The mark: Athena's helmet. It rises and glows each
             time a new scan starts (keyed by the watched coin),
             the same entrance the old header shield had. */}
          <span
            key={coin?.mint ?? "idle"}
            className={watching ? "shield-up" : undefined}
          >
            <Helmet
              size={36}
              // The halo is per coin: red only while a HIGH wallet
              // is inside the coin being watched right now. When
              // nothing is watched, it is gold, even if the last
              // coin had a HIGH wallet.
              danger={watching && bannerWallet !== null}
              testId="helmet-header"
            />
          </span>
          <div style={{ minWidth: 0 }}>
            <div
              className="font-display"
              style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1, color: GOLD_BRIGHT, letterSpacing: "0.12em", whiteSpace: "nowrap" }}
            >
              AEGIS
            </div>
            <div style={{ fontSize: 12, lineHeight: 1.35, color: MUTED }}>
              Who is inside this coin, and how risky are they?
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          {/* Theme toggle: night temple or day temple. The saved
             choice wins; with no saved choice the first load is
             dark. Drawn sun and moon from the icon set, no emoji.
             The word shows on a phone too now that the wallet
             button is gone, and the aria-label still says which
             way it goes. */}
          <Magnetic motionOn={motionOn} testId="theme-toggle-magnetic">
            <button
              data-testid="theme-toggle"
              onClick={toggleTheme}
              aria-pressed={theme === "light"}
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              className="press"
              style={{
                minHeight: 44,
                minWidth: 44,
                padding: "10px 10px",
                borderRadius: 10,
                border: `1px solid ${LINE}`,
                background: "transparent",
                color: GOLD_BRIGHT,
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              {theme === "light" ? <IconSun size={16} /> : <IconMoon size={16} />}
              <span className="toggle-label">{theme === "light" ? "Light" : "Dark"}</span>
            </button>
          </Magnetic>
          {/* In-app motion switch. On by default; once tapped it
             overrides the phone's Reduce Motion setting, and the
             choice is remembered. */}
          <Magnetic motionOn={motionOn} testId="motion-toggle-magnetic">
            <button
              data-testid="motion-toggle"
              onClick={toggleMotion}
              aria-pressed={motionOn}
              aria-label={motionOn ? "Turn motion off" : "Turn motion on"}
              className="press"
              style={{
                minHeight: 44,
                minWidth: 44,
                padding: "10px 10px",
                borderRadius: 10,
                border: `1px solid ${LINE}`,
                background: "transparent",
                color: GOLD_BRIGHT,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <IconMotion size={16} />
              <span className="toggle-label">Motion {motionOn ? "on" : "off"}</span>
            </button>
          </Magnetic>
        </div>
      </header>

      {/* Hero: Athena's helmet as the crest, over the shield that
         protects you. Full size on landing, shrunk in place while
         a coin is watched, so the shield can flare red-gold when
         a HIGH wallet enters instead of vanishing the moment a
         scan starts. The title and tagline hide while watching,
         so the list stays near the top. */}
      <div
        className="fade-up"
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          padding: watching ? "4px 0 0" : "12px 0 4px",
        }}
      >
        <GoldDust motionOn={motionOn} theme={theme} />
        {/* Hero crest: Athena's helmet, the mark, above the shield.
           The shield below stays the interactive emblem: it still
           tilts, sways and flares, untouched. The helmet is the
           crest over the shield, as in heraldry, and it carries
           the helmet inside the shield too. */}
        <span className={motionOn ? "helmet-float" : undefined} style={{ display: "inline-block" }}>
          <Helmet
            size={watching ? 56 : 88}
            danger={watching && bannerWallet !== null}
            testId="helmet-hero"
          />
        </span>
        <ShieldMotion
          size={watching ? 44 : 64}
          withLaurel
          danger={watching && bannerWallet !== null}
          motionOn={motionOn}
          testId="shield-hero"
        />
        {!watching && (
          <>
            <div
              className="font-display"
              style={{
                fontSize: 30,
                fontWeight: 900,
                letterSpacing: "0.22em",
                color: GOLD_BRIGHT,
                marginTop: 12,
                /* The title sits over Athena's marble, so it
                   carries the same read shadow as the demo link:
                   dark in the night temple, an ivory halo by day. */
                textShadow: "var(--aegis-read-shadow)",
                lineHeight: 1,
              }}
            >
              AEGIS
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.5, color: MUTED, marginTop: 8, maxWidth: 320 }}>
              The shield that watches the wallets inside a coin, so you are
              never the last one holding it.
            </div>
            <div
              aria-hidden="true"
              style={{ width: 120, height: 1, background: GOLD_DEEP, marginTop: 16 }}
            />
          </>
        )}
      </div>

      {/* One paste field. Paste the CA and the scan starts by itself. */}
      <div className="fade-up">
        <label
          htmlFor="ca-input"
          style={{ fontSize: 15, fontWeight: 700, color: INK, display: "flex", alignItems: "center", gap: 7 }}
        >
          <IconPaste size={16} />
          Paste a coin address
        </label>
        <input
          id="ca-input"
          data-testid="ca-input"
          value={input}
          onChange={(e) => onInput(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            const mint = extractMint(pasted);
            if (mint) {
              // A paste is a complete value: switch and resolve right
              // away, with no pause.
              if (inputTimer.current) clearTimeout(inputTimer.current);
              justPastedRef.current = mint;
              startScan(mint);
            }
          }}
          placeholder="Paste a pump.fun coin address or link"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          style={{
            display: "block",
            width: "100%",
            maxWidth: "100%",
            minWidth: 0,
            minHeight: 52,
            marginTop: 8,
            padding: "12px 14px",
            borderRadius: 12,
            border: `1px solid ${LINE}`,
            fontSize: 15,
            // Slightly see-through: the temple shows through the
            // field, so the scene is part of the UI, not behind it.
            // A long address stays inside the field and scrolls
            // there, instead of stretching the page.
            background: SURFACE,
            color: INK,
            textOverflow: "ellipsis",
          }}
        />
        <p style={{ fontSize: 13, lineHeight: 1.5, color: MUTED, margin: "8px 0 0" }}>
          Paste and it starts scanning on its own. No buttons, no setup.
          Live while this page is open.
        </p>
        <button
          data-testid="try-demo"
          onClick={startDemo}
          className="press demo-link"
          style={{
            minHeight: 44,
            marginTop: 10,
            border: "none",
            background: "none",
            color: GOLD_BRIGHT,
            fontWeight: 700,
            fontSize: 14,
            cursor: "pointer",
            padding: 0,
            textAlign: "left",
            // Full width, so the line wraps inside the content
            // column instead of running under the right pillar.
            // A button needs white-space normal spelled out:
            // the browser default keeps its label on one line.
            // The dark shadow keeps the gold readable where the
            // line ends over the statue's bright marble. In the
            // day temple the class carries a soft ivory halo
            // instead: same job, lighter sky.
            display: "flex",
            alignItems: "center",
            gap: 7,
            width: "100%",
            whiteSpace: "normal",
          }}
        >
          <IconPlay size={16} />
          <span>See how it works with demo data (ANSEM, verified)</span>
        </button>
      </div>

      {busy && (
        <div
          data-testid="scanning"
          className={motionOn ? "scan-pulse" : undefined}
          style={{ marginTop: 16, fontSize: 15, color: MUTED, display: "flex", alignItems: "center", gap: 8 }}
        >
          <IconScan size={16} />
          Finding the coin and its wallets...
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            marginTop: 16,
            background: ERROR_BG,
            border: `1px solid ${ERROR_BORDER}`,
            borderRadius: 12,
            padding: "12px 14px",
            fontSize: 14,
            lineHeight: 1.5,
            color: INK,
          }}
        >
          {error}
        </div>
      )}

      {demoOffer && (
        <div
          style={{
            marginTop: 16,
            background: NOTE_BG,
            border: `1px solid ${GOLD_DEEP}`,
            borderRadius: 12,
            padding: "14px 16px",
            fontSize: 14,
            lineHeight: 1.5,
            color: INK,
          }}
        >
          Live data is not available right now. You can still see how it
          works with the verified ANSEM demo.
          <Magnetic motionOn={motionOn} testId="show-demo-magnetic" fullWidth>
            <button
              data-testid="show-demo"
              onClick={startDemo}
              className="press"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                marginTop: 10,
                minHeight: 44,
                width: "100%",
                borderRadius: 10,
                border: `1px solid ${GOLD}`,
                background: "transparent",
                color: GOLD_BRIGHT,
                fontWeight: 700,
                fontSize: 15,
                cursor: "pointer",
              }}
            >
              <IconPlay size={16} />
              Show me with demo data
            </button>
          </Magnetic>
        </div>
      )}

      {watching && coin && (
        <div className="fade-up" style={{ marginTop: 20 }}>
          {/* Live state, plainly shown: a small chip with the
             breathing dot and the eye, so the state reads at a
             glance instead of as one more grey line. */}
          <div
            data-testid="watching-state"
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexWrap: "wrap",
              maxWidth: "100%",
              gap: 8,
              fontSize: 14,
              fontWeight: 700,
              color: INK,
              border: `1px solid ${LINE}`,
              borderRadius: 999,
              padding: "7px 12px 7px 10px",
              background: SURFACE,
            }}
          >
            <span
              className="watch-dot"
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: RIGHT,
                flexShrink: 0,
              }}
            />
            <IconWatch size={16} />
            Watching - last check {secsAgo === null ? "just now" : `${secsAgo}s ago`}
          </div>
          {/* The 10 second beat, drawn: a thin gold line that fills
             between checks and restarts every time a check lands.
             Keyed by the check count, so a new check replays it. */}
          {motionOn && (
            <div
              data-testid="beat-progress"
              aria-hidden="true"
              style={{ marginTop: 8, height: 2, borderRadius: 2, background: LINE, overflow: "hidden" }}
            >
              <div key={pollCount} className="beat-fill" />
            </div>
          )}
          <div
            data-testid="tracked-count"
            style={{ fontSize: 13, color: MUTED, marginTop: 4, lineHeight: 1.5 }}
          >
            {scores.length} wallets tracked - {coin.pool.baseSymbol || "Token"} -{" "}
            <span key={pollCount} className="tick-pop">
              {pollCount}
            </span>{" "}
            checks so far, one every 10 seconds
            {mode === "demo"
              ? " - Demo data"
              : STATIC_HOST
                ? " - Data by GeckoTerminal (CoinGecko)"
                : " - Data by CoinGecko API"}
            {rateLimited > 0 ? ` - slowed down ${rateLimited} time(s), still watching` : ""}
          </div>
          <div style={{ fontSize: 12, color: MUTED, marginTop: 4 }}>
            Live while this page is open. No alerts when the app is closed.
          </div>
          {liveNote && (
            <div style={{ fontSize: 13, color: MUTED, marginTop: 8 }}>{liveNote}</div>
          )}

          {/* Danger banner: a warning, not a toast. Deep red, gold, monumental.
             It slams in and shakes, then settles. Keyed by wallet so a
             new HIGH wallet replays the entrance. */}
          {bannerWallet && (
            <div
              key={bannerWallet.address}
              data-testid="danger-banner"
              role="alert"
              className={motionOn ? "banner-slam" : undefined}
              style={{
                marginTop: 14,
                position: "relative",
                zIndex: 2,
                background: BANNER_BG,
                color: BANNER_TEXT,
                border: `2px solid ${GOLD}`,
                borderRadius: 14,
                padding: "16px 16px 18px",
                boxShadow: BANNER_SHADOW,
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <span style={{ flex: 1, height: 1, background: GOLD }} />
                <span style={{ fontSize: 9, color: GOLD_BRIGHT }}>◆</span>
                <span style={{ flex: 1, height: 1, background: GOLD }} />
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <Helmet size={40} danger testId="helmet-banner" />
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, color: BANNER_TEXT }}>
                    <IconWarning size={18} />
                    <span
                      className="font-display"
                      style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.3 }}
                    >
                      A high-risk wallet just entered this coin
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.5, marginTop: 10, color: BANNER_TEXT }}>
                {bannerWallet.name ?? shortAddress(bannerWallet.address)} - score{" "}
                {bannerWallet.score}/100 HIGH. {bannerWallet.reason}
              </div>
              <Magnetic motionOn={motionOn} testId="banner-proof-magnetic">
                <button
                  type="button"
                  data-testid="banner-view-proof"
                  onClick={() => {
                    setSelected(bannerWallet.address);
                    setMemo({ kind: "idle" });
                    setCopied(false);
                  }}
                  className="press"
                  style={{
                    marginTop: 12,
                    minHeight: 44,
                    padding: "10px 16px",
                    borderRadius: 10,
                    border: `1px solid ${GOLD_BRIGHT}`,
                    background: "transparent",
                    color: GOLD_BRIGHT,
                    fontWeight: 800,
                    fontSize: 15,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <IconScroll size={16} />
                  See the proof
                </button>
              </Magnetic>
            </div>
          )}

          {/* Wallet list, most dangerous at the top. */}
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            {scores.length === 0 && (
              <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.5 }}>
                No wallets in this coin yet. Keep watching, new wallets will drop in here as they buy.
              </div>
            )}
            {scores.map((w, index) => {
              const isNew =
                firstSeen[w.address] !== undefined &&
                now - firstSeen[w.address] < NEW_BADGE_MS;
              return (
                <motion.button
                  key={w.address}
                  layout
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(index, 5) * 0.06,
                    ease: "easeOut",
                  }}
                  // A tap lifts the card toward the reader: up 5px
                  // and a touch bigger, with a gold lift shadow.
                  // The first version shrank the card on tap
                  // (scale 0.97), which read as a press, not a lift.
                  whileTap={{ y: -5, scale: 1.02 }}
                  whileHover={{ y: -3, scale: 1.01 }}
                  type="button"
                  aria-label={`See the proof for ${w.name ?? shortAddress(w.address)}`}
                  data-testid={`wallet-row-${w.address.slice(0, 8)}`}
                  onClick={() => {
                    setSelected(w.address);
                    setMemo({ kind: "idle" });
                    setCopied(false);
                  }}
                  className={
                    w.level === "HIGH" ? "wallet-row row-high" : "wallet-row"
                  }
                  style={{
                    textAlign: "left",
                    width: "100%",
                    maxWidth: "100%",
                    minWidth: 0,
                    minHeight: 64,
                    padding: "12px 14px",
                    borderRadius: 12,
                    border: `1px solid ${LINE}`,
                    // Slightly see-through, like the field: the
                    // temple ghosts through the rows.
                    background: SURFACE,
                    cursor: "pointer",
                    transformPerspective: 600,
                    // A button's default is one unwrapped line, which
                    // pushed the score pill past the screen edge.
                    whiteSpace: "normal",
                  }}
                >
                  <span style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, alignItems: "center", maxWidth: "100%" }}>
                    <span style={{ fontSize: 15, fontWeight: 800, color: INK, minWidth: 0, flex: "1 1 8rem" }}>
                      {w.name ?? shortAddress(w.address)}
                      {isNew && (
                        <span
                          data-testid={`wallet-new-${w.address.slice(0, 8)}`}
                          style={{
                            marginLeft: 8,
                            fontSize: 11,
                            fontWeight: 800,
                            color: "#171310",
                            background: GOLD,
                            borderRadius: 999,
                            padding: "2px 8px",
                            whiteSpace: "nowrap",
                          }}
                        >
                          JUST ENTERED
                        </span>
                      )}
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                      <ScoreRing
                        score={w.score}
                        level={w.level}
                        motionOn={motionOn}
                        testId={`score-ring-${w.address.slice(0, 8)}`}
                      />
                      {w.level && (
                        <span
                          style={{
                            ...levelStyle(w.level),
                            fontSize: 12,
                            fontWeight: 800,
                            borderRadius: 999,
                            padding: "4px 10px",
                          }}
                        >
                          {w.level}
                        </span>
                      )}
                    </span>
                  </span>
                  <span style={{ display: "block", fontSize: 13, color: MUTED, lineHeight: 1.45, marginTop: 4 }}>
                    {w.reason}
                    {w.partial && w.parts.d === null ? " Not enough data for one part of the score." : ""}
                  </span>
                </motion.button>
              );
            })}
          </div>

          {/* Proof for the tapped wallet. It used to render below
              every card, so on a long list (and in the demo) a tap
              changed nothing on screen. It now opens over the page,
              above the temple columns, with the trades and the
              explorer links in view. */}
          {selectedScore &&
            createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="wallet-proof-title"
              data-testid="wallet-proof-dialog"
              onClick={() => setSelected(null)}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 80,
                background: SCRIM,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
              }}
            >
            <div
              data-testid="wallet-detail"
              className="fade-up"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "min(480px, 100%)",
                maxHeight: "min(86dvh, 760px)",
                overflow: "auto",
                border: `1px solid ${LINE}`,
                borderRadius: 16,
                padding: 16,
                background: SURFACE_STRONG,
                boxShadow: "var(--aegis-shadow-card)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
                <div style={{ minWidth: 0, flex: "1 1 auto" }}>
                  <div id="wallet-proof-title" style={{ fontSize: 17, fontWeight: 800, color: INK }}>
                    {selectedScore.name ?? shortAddress(selectedScore.address)}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2, minWidth: 0 }}>
                    <div id="wallet-address-text" style={{ fontSize: 12, color: MUTED, wordBreak: "break-all", minWidth: 0 }}>
                      {selectedScore.address}
                    </div>
                    <button
                      type="button"
                      data-testid="copy-address"
                      onClick={() => void copyAddress(selectedScore.address)}
                      aria-label={copied ? "Address copied" : "Copy wallet address"}
                      className="press"
                      style={{
                        flexShrink: 0,
                        minHeight: 44,
                        minWidth: 44,
                        padding: "4px 6px",
                        borderRadius: 8,
                        border: `1px solid ${LINE}`,
                        background: "transparent",
                        color: copied ? RIGHT : GOLD_BRIGHT,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  {selectedScore.nameNote && (
                    <div style={{ fontSize: 12, color: MUTED, marginTop: 4, lineHeight: 1.5 }}>
                      {selectedScore.nameNote}
                    </div>
                  )}
                </div>
                <span
                  style={{
                    ...levelStyle(selectedScore.level),
                    fontSize: 13,
                    fontWeight: 800,
                    borderRadius: 999,
                    padding: "6px 12px",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  <span className="font-display">{selectedScore.score}/100</span> {selectedScore.level}
                </span>
              </div>

              <p style={{ fontSize: 14, lineHeight: 1.55, color: INK, margin: "12px 0 0" }}>
                {selectedScore.reason}
              </p>
              <p style={{ fontSize: 13, lineHeight: 1.55, color: MUTED, margin: "8px 0 0" }}>
                This is a pattern score, not an accusation. It measures how
                this wallet sold, nothing else. It does not prove intent.
              </p>

              <h3 className="font-display" style={{ fontSize: 15, fontWeight: 800, margin: "16px 0 8px", color: GOLD_BRIGHT }}>
                The trades ({selectedScore.evidence.tradeCount})
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {selectedTrades.slice(0, 10).map((t) => (
                  <a
                    key={t.txHash}
                    href={`https://explorer.solana.com/tx/${t.txHash}?cluster=mainnet`}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: "block",
                      minHeight: 44,
                      fontSize: 13,
                      lineHeight: 1.5,
                      color: INK,
                      textDecoration: "none",
                      border: `1px solid ${LINE}`,
                      borderRadius: 10,
                      padding: "8px 10px",
                      background: SURFACE,
                      overflowWrap: "anywhere",
                    }}
                  >
                    <span style={{ fontWeight: 800, color: t.kind === "sell" ? WRONG : RIGHT }}>
                      {t.kind === "sell" ? "SELL" : "BUY"}
                    </span>{" "}
                    {t.tokenAmount > 0 ? (
                      <>{fmtAmount(t.tokenAmount)} {coin.pool.baseSymbol || "tokens"} at{" "}{fmtPrice(t.priceUsd)}</>
                    ) : (
                      <>amount unknown at {fmtPrice(t.priceUsd)}</>
                    )}{" "}
                    - {fmtTime(t.ts)}
                    <span style={{ display: "block", color: MUTED, fontSize: 12, overflowWrap: "anywhere" }}>
                      {t.txHash.slice(0, 12)}... tap to see it on Solana Explorer
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: MUTED, fontSize: 12, marginTop: 2 }}>
                      <IconExternal size={12} />
                      Opens in Solana Explorer
                    </span>
                  </a>
                ))}
                {selectedTrades.length === 0 && (
                  <div style={{ fontSize: 13, color: MUTED }}>
                    No trades in this coin yet.
                  </div>
                )}
              </div>

              <h3 className="font-display" style={{ fontSize: 15, fontWeight: 800, margin: "16px 0 8px", color: GOLD_BRIGHT }}>
                How the score is built
              </h3>
              <div style={{ fontSize: 14, lineHeight: 1.7, color: INK }}>
                {(() => {
                  const bd = scoreBreakdown(selectedScore.parts, selectedScore.score);
                  if (!bd) return null;
                  return (
                    <>
                      <div>
                        Sold most of it fast:{" "}
                        {bd.dPoints === null
                          ? "not enough data - its sells here are bigger than its buys, so its starting balance is unknown - 0 points counted so far"
                          : `${bd.dPoints} of 30 points`}
                      </div>
                      <div>
                        Price fell after the main sell:{" "}
                        {selectedScore.parts.f === null
                          ? "not checked yet - 0 points counted so far"
                          : `${selectedScore.parts.f.toFixed(1)}% fall - ${bd.fPoints} of 40 points`}
                      </div>
                      <div>
                        Exited 5 or more coins in one 4 hour window:{" "}
                        {selectedScore.parts.bChecked
                          ? `${bd.bPoints} of 20 points`
                          : "not checked in this scan - deeper history is only fetched for the top wallets - 0 points counted so far"}
                      </div>
                      <div>
                        Usual hold under 24 hours: {bd.hPoints} of 10 points
                      </div>
                      <div style={{ fontWeight: 800 }}>
                        Total: {bd.total} out of 100 - the parts above add up to it
                      </div>
                      <div
                        data-testid="weighting-note"
                        style={{ fontWeight: 400, fontSize: 13, color: MUTED, marginTop: 6, lineHeight: 1.5 }}
                      >
                        Why these weights: the price falling after the sell
                        matters most, 40 points, because that is the damage
                        done. Selling most of it fast is 30 points, exiting
                        lots of coins at once is 20, and holding for a short
                        time is 10.
                      </div>
                    </>
                  );
                })()}
                <div>
                  Hold time here:{" "}
                  {selectedScore.evidence.holdMs !== null
                    ? `${fmtHold(selectedScore.evidence.holdMs)} from first buy to selling 80%`
                    : "did not sell 80% in this window"}
                </div>
                {selectedScore.verifiedCase && (
                  <div style={{ marginTop: 8, fontSize: 13, color: MUTED, lineHeight: 1.5 }}>
                    Verified case, 24 Nov 2026: 87.5M ANSEM sold 08:57 to 10:08 UTC for about 21,520 SOL, price fell 46.6% in the hour, 124 coins exited in the same session, hold about 161 days. Ansem says the wallet was hacked through his Bullpen profile; others dispute it. The score shows the selling only.
                  </div>
                )}
                {activity[selectedScore.address] !== undefined && (
                  <div style={{ marginTop: 4 }}>
                    Recent onchain activity: {activity[selectedScore.address]} transactions in its latest history.
                  </div>
                )}
              </div>

              <button
                type="button"
                data-testid="save-report"
                onClick={() => void saveReport(selectedScore)}
                disabled={memo.kind === "sending"}
                className="press"
                style={{
                  marginTop: 16,
                  minHeight: 48,
                  width: "100%",
                  borderRadius: 12,
                  border: "none",
                  background: GOLD,
                  color: "#171310",
                  fontWeight: 800,
                  fontSize: 15,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <IconSeal size={17} />
                {memo.kind === "sending" ? "Saving..." : "Save this report on Solana (devnet)"}
              </button>
              {memo.kind === "saved" && (
                <div style={{ marginTop: 10, fontSize: 14, lineHeight: 1.5, display: "flex", alignItems: "center", gap: 7 }}>
                  <IconCheck size={16} />
                  <span>
                    Saved.{" "}
                    <a
                      data-testid="memo-explorer-link"
                      href={explorerTxUrl(memo.signature)}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: GOLD_BRIGHT, fontWeight: 700 }}
                    >
                      See it on Solana Explorer
                    </a>
                  </span>
                </div>
              )}
              {memo.kind === "needs-funds" && (
                <div
                  role="alert"
                  data-testid="memo-needs-funds"
                  style={{
                    marginTop: 10,
                    background: NOTE_BG,
                    border: `1px solid ${GOLD_DEEP}`,
                    borderRadius: 12,
                    padding: "12px 14px",
                    fontSize: 14,
                    lineHeight: 1.5,
                    color: INK,
                    overflowWrap: "anywhere",
                  }}
                >
                  No devnet SOL to pay the record fee. Send a little devnet
                  SOL to this address, then try again: {memo.address}
                </div>
              )}
              {memo.kind === "error" && (
                <div role="alert" style={{ marginTop: 10, fontSize: 14, color: WRONG }}>
                  {memo.text}
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="press"
                style={{
                  marginTop: 10,
                  minHeight: 44,
                  width: "100%",
                  border: "none",
                  background: "none",
                  color: MUTED,
                  fontSize: 15,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                }}
              >
                <IconClose size={15} />
                Close
              </button>
            </div>
            </div>,
            document.body
            )}

          <button
            data-testid="stop-watching"
            onClick={stopWatching}
            className="press"
            style={{
              marginTop: 20,
              minHeight: 44,
              width: "100%",
              border: "none",
              background: "none",
              color: MUTED,
              fontSize: 15,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
            }}
          >
            <IconStop size={15} />
            Stop watching this coin
          </button>
        </div>
      )}

      {!watching && (
        <>
          {/* How a score is built: the four real weights, as bars
             that fill when the section scrolls into view. Same
             words as the weighting note in the proof view, so the
             landing page and the proof agree. */}
          <motion.section
            data-testid="how-score-built"
            initial={motionOn ? { opacity: 0, y: 24 } : false}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            style={{ marginTop: 32 }}
          >
            <h2
              className="font-display"
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: GOLD_BRIGHT,
                letterSpacing: "0.08em",
                margin: 0,
              }}
            >
              HOW A SCORE IS BUILT
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: MUTED, margin: "8px 0 0" }}>
              Four parts, from the wallet's own trades. The price
              falling after the sell matters most, because that is
              the damage done.
            </p>
            <ScoreBar label="Price fell after the main sell" points={40} pct="100%" motionOn={motionOn} />
            <ScoreBar label="Sold most of it fast" points={30} pct="75%" motionOn={motionOn} />
            <ScoreBar label="Exited lots of coins at once" points={20} pct="50%" motionOn={motionOn} />
            <ScoreBar label="Usual hold under 24 hours" points={10} pct="25%" motionOn={motionOn} />
            <p style={{ fontSize: 13, lineHeight: 1.5, color: MUTED, margin: "12px 0 0" }}>
              Total: 100 points at most. Every score shows its proof.
            </p>
          </motion.section>

          <motion.div
            data-testid="explainer"
            initial={motionOn ? { opacity: 0, y: 24 } : false}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            style={{ marginTop: 28, fontSize: 15, lineHeight: 1.65, color: MUTED }}
          >
            <p style={{ margin: "0 0 10px" }}>
              <strong style={{ color: INK }}>What it does.</strong> Copy trading
              goes wrong when you copy the wrong people. This shows you, before
              you buy, which wallets inside a coin have a habit of selling
              almost everything fast and crashing the price after.
            </p>
            <p style={{ margin: "0 0 10px" }}>
              <strong style={{ color: INK }}>What a score is.</strong> A pattern
              score from 0 to 100, built from that wallet's own trades: how much
              it sold and how fast, how far the price fell after its main sell,
              whether it exited lots of coins at once, and how long it usually
              holds. Every score shows its proof.
            </p>
            <p style={{ margin: 0 }}>
              <strong style={{ color: INK }}>What it is not.</strong> It is not
              an accusation, and it does not prove intent. A name shows only
              when the wallet was published or confirmed in public. Unnamed
              wallets still show their score.
            </p>
          </motion.div>
        </>
      )}

      <motion.div
        initial={motionOn ? { opacity: 0 } : false}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        style={{ marginTop: 32 }}
      >
        <div className="carved-rule" aria-hidden="true">
          <span>◆</span>
        </div>
        <div style={{ fontSize: 12, color: MUTED, textAlign: "center", marginTop: 16, lineHeight: 1.5 }}>
          Demo. No real money moves. Data by CoinGecko API on the live server, by GeckoTerminal (CoinGecko) on the static host. Live while this page is open only.
        </div>
        <div style={{ fontSize: 12, color: MUTED, textAlign: "center", marginTop: 6, lineHeight: 1.5 }}>
          Helmet photo: Corinthian Helmet, Walters Art Museum,{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="noreferrer"
            style={{
              color: GOLD_BRIGHT,
              /* 44px tap target: the text line is 18px, so the link
                 pads out to a full 44px tall hit zone, with
                 negative margins pulling the layout back so the
                 footer line stays exactly where it was. */
              display: "inline-block",
              padding: "14px 8px",
              margin: "-14px -8px",
            }}
          >
            CC BY-SA 3.0
          </a>
        </div>
      </motion.div>
      </div>
    </>
  );
}

export default function Page() {
  return (
    // MotionConfig reducedMotion="never": the in-app switch is the
    // only motion authority. The library's default ("user") lets
    // the browser's Reduce Motion setting soften gesture and
    // transform animations behind the switch's back; with "never"
    // the switch, and only the switch, decides. Reduce Motion
    // untouched still freezes the app, because motionOn is false
    // then and every motion prop and class is gated on it.
    // No wallet provider: the app is read-only scanning and
    // scoring, it connects to nothing, and the devnet memo sender
    // is a per-device keypair in localStorage.
    <MotionConfig reducedMotion="never">
      <App />
    </MotionConfig>
  );
}
