"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import classNames from "classnames";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from "motion/react";
import { Cassette, type ReelMode } from "@/components/Cassette/Cassette";
import {
  createFileEngine,
  createYouTubeEngine,
  type Engine,
} from "@/components/RetroPC/engine";
import { SHOW_COLOURS, SHOW_LOGOS, shelfTapes, type Tape } from "@/lib/tapes";
import { SHOW_LABELS } from "@/lib/videos";

type Phase =
  | "idle"
  | "inserting"
  | "rewind"
  | "loading"
  | "playing"
  | "paused"
  | "nosignal";

const RATES = [0.5, 1, 1.25, 1.5, 2] as const;
const INSERT_MS = 800;
const REWIND_MS = 1600;

function timecode(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  const f = Math.floor((s % 1) * 25);
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

function TapeLabel({ tape, size = "md" }: { tape: Tape; size?: "sm" | "md" }) {
  const logo = SHOW_LOGOS[tape.show];
  return (
    <span className="flex h-full w-full items-center justify-between gap-2 px-1">
      {logo ? (
        <span className="relative block h-full w-[48%]">
          <Image
            src={logo.src}
            alt={logo.alt}
            fill
            sizes="140px"
            unoptimized={tape.show === "TAR"}
            className="object-contain object-left"
          />
        </span>
      ) : (
        <span className="flex flex-col leading-none text-[#1c1917]">
          <span
            className={classNames(
              "font-permanent-marker",
              size === "sm" ? "text-[7px]" : "text-[10px]",
            )}
          >
            The Platform
          </span>
          <span
            className={classNames(
              "font-permanent-marker text-[#e74b3c]",
              size === "sm" ? "text-[13px]" : "text-[19px]",
            )}
          >
            REWIND.
          </span>
        </span>
      )}
      <span
        className={classNames(
          "min-w-0 flex-1 truncate text-right font-permanent-marker text-[#1c1917]",
          size === "sm" ? "text-[8px]" : "text-[13px]",
        )}
      >
        {tape.guest}
      </span>
    </span>
  );
}

function Spine({
  tape,
  state,
  onPick,
}: {
  tape: Tape;
  state: "shelf" | "out" | "deck";
  onPick: () => void;
}) {
  const colour = SHOW_COLOURS[tape.show];
  if (state !== "shelf") {
    return (
      <div className="flex h-[46px] w-full items-center justify-center rounded-[3px] bg-[#17130f] font-fira-code text-[10px] uppercase tracking-[0.18em] text-[#8d8270] shadow-[inset_0_2px_0_rgba(0,0,0,0.6)]">
        {state === "deck" ? "In the deck" : "Picked up"}
      </div>
    );
  }
  return (
    <motion.button
      type="button"
      onClick={onPick}
      whileHover={{ x: -6 }}
      whileTap={{ x: -10 }}
      aria-label={`Pick up the ${tape.guest} tape: ${tape.title}`}
      className="group flex h-[46px] w-full items-stretch overflow-hidden rounded-[3px] bg-[#f3ecdc] text-left shadow-[0_2px_0_#0b0906] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff00]"
    >
      <span
        className="flex w-[52px] shrink-0 items-center justify-center font-fira-code text-[10px] font-semibold tracking-wider"
        style={{ background: colour.fill, color: colour.ink }}
      >
        {tape.show === "Platform" ? "TPR" : tape.show}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center px-3">
        <span className="truncate font-permanent-marker text-[15px] leading-tight text-[#1c1917]">
          {tape.guest}
        </span>
        {tape.detail && (
          <span className="truncate font-fira-code text-[10px] leading-tight text-[#5c5346]">
            {tape.detail}
          </span>
        )}
      </span>
      <span
        className="flex w-3 shrink-0 flex-col justify-center gap-1 pr-2"
        aria-hidden="true"
      >
        <span className="h-[3px] rounded-full bg-[#1c1917]/25" />
        <span className="h-[3px] rounded-full bg-[#1c1917]/25" />
      </span>
    </motion.button>
  );
}

export function RetroPC() {
  const tapes = useMemo(() => shelfTapes(), []);
  const reduce = useReducedMotion();
  const [picked, setPicked] = useState<Tape | null>(null);
  const [loaded, setLoaded] = useState<Tape | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [muted, setMuted] = useState(true);
  const [rate, setRate] = useState<number>(1);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState<string | null>(null);

  const engine = useRef<Engine | null>(null);
  const ytMount = useRef<HTMLDivElement>(null);
  const videoEl = useRef<HTMLVideoElement>(null);
  const dropZone = useRef<HTMLDivElement>(null);
  const pcRef = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const settings = useRef({ muted: true, rate: 1 });

  useEffect(() => {
    settings.current = { muted, rate };
  }, [muted, rate]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const stopEngine = () => {
    engine.current?.destroy();
    engine.current = null;
  };

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      engine.current?.destroy();
    },
    [],
  );

  const pick = (tape: Tape) => {
    setPicked(tape);
    setAnnouncement(
      `Picked up ${tape.guest}, ${tape.title}. Drag it onto the deck, or press Insert.`,
    );
  };

  const insert = (tape: Tape) => {
    clearTimers();
    stopEngine();
    setError(null);
    setPicked(null);
    setLoaded(tape);
    setTime(0);
    setDuration(0);
    setPhase("inserting");
    setAnnouncement(`Inserting ${tape.guest}.`);
    // Stacked layout: the shelf sits under the PC, so bring the screen back into view.
    if (window.matchMedia("(max-width: 1279px)").matches) {
      pcRef.current?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "start",
      });
    }
    const insertMs = reduce ? 0 : INSERT_MS;
    const rewindMs = reduce ? 400 : REWIND_MS;
    timers.current.push(
      setTimeout(() => {
        setPhase("rewind");
        setAnnouncement("Rewinding.");
      }, insertMs),
      setTimeout(() => {
        if (!tape.source) {
          setPhase("nosignal");
          setAnnouncement("No signal. Side B is coming soon.");
        } else {
          setPhase("loading");
        }
      }, insertMs + rewindMs),
    );
  };

  const eject = () => {
    clearTimers();
    stopEngine();
    const tape = loaded;
    setLoaded(null);
    setPhase("idle");
    setTime(0);
    setDuration(0);
    setAnnouncement(tape ? `Ejected ${tape.guest}. Back on the shelf.` : "");
  };

  const onEngineState = useCallback((isPlaying: boolean) => {
    setPhase((p) =>
      p === "playing" || p === "paused"
        ? isPlaying
          ? "playing"
          : "paused"
        : p,
    );
  }, []);

  // Start the player once the screen has its mount. YouTube loads lazily, here, and only here.
  useEffect(() => {
    if (phase !== "loading" || !loaded?.source) return;
    let cancelled = false;
    const start = async () => {
      try {
        const created =
          loaded.source?.type === "youtube" && ytMount.current
            ? await createYouTubeEngine(
                ytMount.current,
                loaded.source.id,
                onEngineState,
              )
            : videoEl.current
              ? createFileEngine(videoEl.current, onEngineState)
              : null;
        if (!created) return;
        if (cancelled) {
          created.destroy();
          return;
        }
        engine.current = created;
        created.setMuted(settings.current.muted);
        created.setRate(settings.current.rate);
        setPhase("playing");
        setAnnouncement(
          `Playing ${loaded.guest}. Sound is ${settings.current.muted ? "off" : "on"}.`,
        );
      } catch {
        if (!cancelled) {
          setError(
            "The player did not load. Try again, or watch it on YouTube.",
          );
          setPhase("paused");
        }
      }
    };
    void start();
    return () => {
      cancelled = true;
    };
  }, [phase, loaded, onEngineState]);

  // Timecode and seek bar.
  useEffect(() => {
    if (phase !== "playing" && phase !== "paused") return;
    const id = setInterval(() => {
      const e = engine.current;
      if (!e) return;
      setTime(e.time());
      setDuration(e.duration());
    }, 250);
    return () => clearInterval(id);
  }, [phase]);

  // The rewind counter runs backwards while the screen scrubs.
  useEffect(() => {
    if (phase !== "rewind") return;
    const startAt = performance.now();
    const from = 59 * 60 + 59;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startAt) / REWIND_MS);
      setTime(from * (1 - t) * (1 - t));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const togglePlay = () => {
    const e = engine.current;
    if (!e) return;
    if (phase === "playing") e.pause();
    else e.play();
  };
  const skip = (delta: number) => {
    const e = engine.current;
    if (!e) return;
    e.seek(e.time() + delta);
    setTime(e.time() + delta);
    setAnnouncement(delta < 0 ? "Back 10 seconds." : "Forward 10 seconds.");
  };
  const changeRate = (r: number) => {
    setRate(r);
    engine.current?.setRate(r);
    setAnnouncement(`Speed ${r}×.`);
  };
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    engine.current?.setMuted(next);
    setAnnouncement(next ? "Sound off." : "Sound on.");
  };

  const overDeck = (info: PanInfo) => {
    const rect = dropZone.current?.getBoundingClientRect();
    if (!rect) return false;
    const x = info.point.x - window.scrollX;
    const y = info.point.y - window.scrollY;
    const pad = 70; // forgiving: anywhere near the deck counts
    return (
      x > rect.left - pad &&
      x < rect.right + pad &&
      y > rect.top - pad &&
      y < rect.bottom + pad
    );
  };

  const hasEngine =
    phase === "playing" || phase === "paused" || phase === "loading";
  const reels: ReelMode =
    phase === "rewind" ? "rewind" : phase === "playing" ? "spin" : "still";
  const status =
    phase === "inserting"
      ? "LOAD ⏏"
      : phase === "rewind"
        ? "REW ◀◀"
        : phase === "loading"
          ? "LOAD …"
          : phase === "playing"
            ? "PLAY ▶"
            : phase === "paused"
              ? "PAUSE ❚❚"
              : phase === "nosignal"
                ? "NO SIGNAL"
                : "NO TAPE";
  const canControl = phase === "playing" || phase === "paused";

  return (
    <div className="grid w-full grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_330px] xl:items-start">
      <p className="sr-only" aria-live="polite" role="status">
        {announcement}
      </p>

      {/* ================= THE PC ================= */}
      <div ref={pcRef} className="mx-auto w-full max-w-[820px] scroll-mt-24">
        {/* monitor */}
        <div className="rounded-[22px] bg-[#d8d0bd] p-3 shadow-[inset_-4px_-4px_0_#a49b86,inset_4px_4px_0_#f2ecdf,0_18px_0_-6px_#b9b09c] sm:p-5">
          <div className="rounded-[14px] bg-[#c9c0ab] p-3 shadow-[inset_3px_3px_0_#a49b86,inset_-3px_-3px_0_#e9e2d2] sm:p-5">
            <div className="crt-glass relative overflow-hidden rounded-[12px] bg-[#050806] p-2 sm:p-3">
              {/* Win95 window */}
              <div className="win95-window relative flex flex-col bg-[#c0c0c0] p-[3px]">
                <div className="flex h-7 items-center justify-between bg-[#000080] px-2 font-dm-sans text-[12px] font-bold text-white sm:text-[13px]">
                  <span className="truncate">
                    REWIND.EXE {loaded ? `— ${loaded.guest}` : ""}
                  </span>
                  <span className="flex gap-[3px]" aria-hidden="true">
                    {["_", "□", "×"].map((g) => (
                      <span
                        key={g}
                        className="win95-btn flex h-[18px] w-[20px] items-center justify-center text-[11px] leading-none text-black"
                      >
                        {g}
                      </span>
                    ))}
                  </span>
                </div>

                {/* the screen */}
                <div className="relative mt-[3px] aspect-video overflow-hidden bg-black">
                  {loaded?.source?.type === "youtube" && hasEngine && (
                    <div ref={ytMount} className="yt-mount absolute inset-0" />
                  )}
                  {loaded?.source?.type === "file" && hasEngine && (
                    <video
                      ref={videoEl}
                      src={loaded.source.src}
                      poster={loaded.poster}
                      playsInline
                      preload="auto"
                      className="absolute inset-0 h-full w-full object-contain"
                      aria-label={loaded.title}
                    />
                  )}

                  {phase === "rewind" && loaded?.poster && (
                    <div className="absolute inset-0 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={loaded.poster}
                        alt=""
                        className="vhs-rewind absolute inset-0 h-full w-full object-cover"
                      />
                      <div className="vhs-tracking absolute inset-0" />
                    </div>
                  )}
                  {phase === "rewind" && !loaded?.poster && (
                    <div className="crt-static absolute inset-0" />
                  )}

                  {phase === "nosignal" && (
                    <div className="crt-static absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0c120a] text-center">
                      <span className="bg-black/85 px-3 py-1 font-fira-code text-[12px] uppercase tracking-[0.3em] text-[#c6ff00]">
                        No signal
                      </span>
                      <span className="bg-black/85 px-3 font-permanent-marker text-[24px] text-[#c6ff00] sm:text-[38px]">
                        Side B — coming soon
                      </span>
                      <span className="bg-black/85 px-3 py-1 font-fira-code text-[11px] uppercase tracking-[0.18em] text-[#d9ffd0]">
                        The Agentic Rewind
                      </span>
                    </div>
                  )}

                  {(phase === "idle" || phase === "inserting") && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center">
                      <span className="font-fira-code text-[13px] uppercase tracking-[0.3em] text-[#c6ff00] sm:text-[15px]">
                        {phase === "inserting"
                          ? "Reading tape…"
                          : "Insert a tape"}
                      </span>
                      <span className="font-fira-code text-[11px] text-[#d9ffd0]/70 sm:text-[12px]">
                        {phase === "inserting"
                          ? loaded?.title
                          : "Pick one from the shelf and drop it in the deck"}
                      </span>
                    </div>
                  )}
                  {phase === "loading" && (
                    <div className="absolute inset-0 flex items-center justify-center font-fira-code text-[13px] uppercase tracking-[0.3em] text-[#c6ff00]">
                      Tracking…
                    </div>
                  )}

                  <div
                    className={classNames(
                      "crt-scanlines pointer-events-none absolute inset-0",
                      phase === "rewind" && "crt-jitter",
                    )}
                  />
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between p-2 font-fira-code text-[11px] text-[#c6ff00] sm:p-3 sm:text-[13px]">
                    <span className="bg-black/55 px-1">{status}</span>
                    <span className="bg-black/55 px-1 tabular-nums">
                      {timecode(time)}
                    </span>
                  </div>
                  {error && (
                    <div className="absolute inset-x-0 bottom-0 bg-black/85 p-2 text-center font-fira-code text-[11px] text-[#ffd400]">
                      {error}
                    </div>
                  )}
                </div>

                {/* toolbar */}
                <div className="mt-[3px] flex flex-wrap items-center gap-2 px-1 py-1.5 font-dm-sans text-[12px] text-black">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.5}
                    value={canControl ? Math.min(time, duration || 0) : 0}
                    disabled={!canControl}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      engine.current?.seek(t);
                      setTime(t);
                    }}
                    aria-label="Seek"
                    aria-valuetext={`${timecode(time)} of ${timecode(duration)}`}
                    className="win95-range order-1 w-full sm:order-none sm:w-auto sm:flex-1"
                  />
                  <span className="win95-inset px-2 py-0.5 font-fira-code text-[11px] tabular-nums">
                    {timecode(canControl ? time : 0)} / {timecode(duration)}
                  </span>
                  <div
                    role="group"
                    aria-label="Playback speed"
                    className="flex gap-[2px]"
                  >
                    {RATES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => changeRate(r)}
                        aria-pressed={rate === r}
                        disabled={!canControl}
                        className={classNames(
                          "win95-btn px-1.5 py-0.5 text-[11px] disabled:text-[#808080]",
                          rate === r && "win95-btn-down",
                        )}
                      >
                        {r}×
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-pressed={!muted}
                    className="win95-btn px-2 py-0.5 text-[11px]"
                  >
                    {muted ? "🔇 Sound off" : "🔊 Sound on"}
                  </button>
                </div>
              </div>
              <div className="crt-vignette pointer-events-none absolute inset-0 rounded-[12px]" />
            </div>
          </div>
          {/* chin: badge, the tape deck in the middle, power */}
          <div className="mt-3 grid grid-cols-1 items-center gap-3 px-1 sm:mt-4 sm:grid-cols-[1fr_auto_1fr] sm:px-2">
            <span className="hidden font-permanent-marker text-[14px] leading-tight text-[#5c5346] sm:block sm:text-[16px]">
              The Platform <span className="text-[#e74b3c]">REWIND.</span>
            </span>
            {/* the deck */}
            <div
              ref={dropZone}
              className={classNames(
                "mx-auto w-full max-w-[230px] rounded-[10px] sm:max-w-[300px] transition-[box-shadow]",
                dragOver &&
                  "shadow-[0_0_0_4px_#c6ff00,0_0_24px_rgba(198,255,0,0.55)]",
              )}
            >
              <div className="rounded-[8px] bg-[#1a1916] p-2.5 shadow-[inset_2px_2px_0_#000,inset_-2px_-2px_0_#3b3832]">
                <div className="flex items-center justify-between px-1 pb-1.5 font-fira-code text-[9px] uppercase tracking-[0.2em] text-[#c6ff00]/80">
                  <span>Tape deck</span>
                  <span
                    className={classNames(
                      dragOver ? "text-[#c6ff00]" : "text-[#8d8270]",
                    )}
                  >
                    {dragOver ? "Drop to insert" : loaded ? "Loaded" : "Empty"}
                  </span>
                </div>
                <div className="relative aspect-[320/204] overflow-hidden rounded-[4px] bg-[#0b0a09] shadow-[inset_0_0_0_2px_#2c2a25]">
                  <AnimatePresence>
                    {loaded && (
                      <motion.div
                        key={loaded.id}
                        layoutId={`cassette-${loaded.id}`}
                        initial={reduce ? false : { y: "-70%", opacity: 0 }}
                        animate={{ y: "0%", opacity: 1 }}
                        exit={
                          reduce
                            ? { opacity: 0 }
                            : {
                                y: "-80%",
                                opacity: 0,
                                transition: { duration: 0.35 },
                              }
                        }
                        transition={{
                          type: "spring",
                          stiffness: 260,
                          damping: 28,
                        }}
                        className="absolute inset-[6%]"
                      >
                        <Cassette
                          side={loaded.show === "TAR" ? "B" : "A"}
                          accent={SHOW_COLOURS[loaded.show].fill}
                          reels={reels}
                          label={<TapeLabel tape={loaded} size="sm" />}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {/* door: smoked window that shuts once the tape is in */}
                  <motion.div
                    aria-hidden="true"
                    initial={false}
                    animate={{
                      scaleY: loaded && phase !== "inserting" ? 1 : 0,
                    }}
                    transition={{
                      duration: reduce ? 0 : 0.28,
                      ease: [0.2, 0.8, 0.2, 1],
                    }}
                    style={{ transformOrigin: "top" }}
                    className="deck-door pointer-events-none absolute inset-0"
                  />
                </div>
                <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                  <DeckKey
                    label="◀◀ 10"
                    name="Back 10 seconds"
                    onPress={() => skip(-10)}
                    disabled={!canControl}
                  />
                  <DeckKey
                    label={phase === "playing" ? "❚❚" : "▶"}
                    name={phase === "playing" ? "Pause" : "Play"}
                    onPress={togglePlay}
                    disabled={!canControl}
                  />
                  <DeckKey
                    label="10 ▶▶"
                    name="Forward 10 seconds"
                    onPress={() => skip(10)}
                    disabled={!canControl}
                  />
                  <DeckKey
                    label="⏏"
                    name="Eject"
                    onPress={eject}
                    disabled={!loaded}
                  />
                </div>
              </div>
            </div>

            <span className="hidden items-center justify-end gap-3 font-fira-code text-[10px] uppercase text-[#5c5346] sm:flex">
              <span
                className={classNames(
                  "h-2 w-2 rounded-full",
                  phase === "playing"
                    ? "led-blink bg-[#ffb020]"
                    : "bg-[#6b5a3a]",
                )}
                aria-hidden="true"
              />
              Power
              <span
                className="h-2.5 w-2.5 rounded-full bg-[#7dff3a] shadow-[0_0_6px_#7dff3a]"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>

        {/* stand */}
        <div className="mx-auto h-5 w-[34%] bg-[#bfb6a1] shadow-[inset_0_3px_0_#a49b86]" />
        <div className="mx-auto h-3 w-[52%] rounded-t-[6px] bg-[#cfc6b1] shadow-[inset_0_2px_0_#f2ecdf,0_6px_0_-2px_#a49b86]" />
      </div>

      {/* ================= THE SHELF ================= */}
      <aside className="flex min-w-0 flex-col gap-5" aria-label="Tape shelf">
        <div className="min-h-[1px]">
          <AnimatePresence mode="popLayout">
            {picked && (
              <motion.div
                key={picked.id}
                initial={reduce ? false : { opacity: 0, x: 40, rotate: 4 }}
                animate={{ opacity: 1, x: 0, rotate: -1.5 }}
                exit={{ opacity: 0, transition: { duration: 0 } }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="rounded-[14px] bg-[#f6efdf] p-3 shadow-[0_12px_24px_rgba(28,25,23,0.25)] ring-1 ring-black/10"
              >
                <motion.div
                  layoutId={`cassette-${picked.id}`}
                  drag
                  dragSnapToOrigin
                  dragElastic={0.25}
                  whileDrag={{ scale: 1.05, rotate: 0, zIndex: 50 }}
                  onDrag={(_, info) => {
                    const over = overDeck(info);
                    setDragOver((prev) => (prev === over ? prev : over));
                  }}
                  onDragEnd={(_, info) => {
                    const over = overDeck(info);
                    setDragOver(false);
                    if (over) insert(picked);
                  }}
                  className="relative cursor-grab touch-none active:cursor-grabbing"
                  aria-hidden="true"
                >
                  <Cassette
                    side={picked.show === "TAR" ? "B" : "A"}
                    accent={SHOW_COLOURS[picked.show].fill}
                    label={<TapeLabel tape={picked} />}
                    className="drop-shadow-[0_8px_8px_rgba(28,25,23,0.3)]"
                  />
                </motion.div>
                <div className="mt-3 flex flex-col gap-1 px-1">
                  <span className="font-fira-code text-[11px] uppercase text-[#e74b3c]">
                    {SHOW_LABELS[picked.show]} · {picked.when}
                  </span>
                  <h3 className="font-dm-sans text-[16px] font-bold leading-snug text-[#1c1917]">
                    {picked.title}
                  </h3>
                  <p className="font-dm-sans text-[14px] text-[#1c1917]">
                    With {picked.guest}
                  </p>
                  {picked.blurb && (
                    <p className="font-dm-sans text-[14px] leading-snug text-[#4a4238]">
                      {picked.blurb}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => insert(picked)}
                      className="rounded-[8px] bg-[#1c1917] px-4 py-2 font-fira-code text-[12px] uppercase text-[#c6ff00] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e74b3c]"
                    >
                      Insert ⏏
                    </button>
                    <button
                      type="button"
                      onClick={() => setPicked(null)}
                      className="rounded-[8px] px-3 py-2 font-fira-code text-[12px] uppercase text-[#5c5346] underline underline-offset-4"
                    >
                      Put back
                    </button>
                    <span className="hidden font-fira-code text-[11px] text-[#5c5346] sm:inline">
                      or drag it onto the deck
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="rounded-[10px] bg-[#2a2219] p-3 shadow-[inset_0_0_0_3px_#3a2f23,0_10px_0_-4px_#1a140e]">
          <div className="mb-2 flex items-center justify-between px-1 font-fira-code text-[10px] uppercase tracking-[0.18em] text-[#d8c9a8]">
            <span>The shelf</span>
            <span>{tapes.length} tapes</span>
          </div>
          <ul className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 xl:flex-col xl:overflow-visible">
            {tapes.map((tape) => (
              <li
                key={tape.id}
                className={classNames(
                  "shrink-0 snap-start xl:w-full",
                  loaded?.id === tape.id || picked?.id === tape.id
                    ? "w-[110px]"
                    : "w-[210px]",
                )}
              >
                <Spine
                  tape={tape}
                  state={
                    loaded?.id === tape.id
                      ? "deck"
                      : picked?.id === tape.id
                        ? "out"
                        : "shelf"
                  }
                  onPick={() => pick(tape)}
                />
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

function DeckKey({
  label,
  name,
  onPress,
  disabled,
}: {
  label: string;
  name: string;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onPress}
      disabled={disabled}
      aria-label={name}
      whileTap={disabled ? undefined : { y: 2 }}
      className="rounded-[4px] bg-[#cfc6b1] py-2 font-fira-code text-[11px] font-semibold text-[#1c1917] shadow-[inset_-2px_-2px_0_#a49b86,inset_2px_2px_0_#f2ecdf,0_2px_0_#000] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff00] disabled:text-[#8d8270]"
    >
      {label}
    </motion.button>
  );
}
