"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import classNames from "classnames";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  type PanInfo,
} from "motion/react";
import { Cassette, type ReelMode } from "@/components/Cassette/Cassette";
import { createFileEngine, createYouTubeEngine, type Engine } from "@/components/RetroPC/engine";
import { SHOW_COLOURS, SHOW_LOGOS, shelfTapes, type Tape } from "@/lib/tapes";
import { SHOW_LABELS } from "@/lib/videos";

type Phase = "idle" | "inserting" | "rewind" | "loading" | "playing" | "paused" | "nosignal";

const RATES = [0.5, 1, 1.25, 1.5, 2] as const;
const INSERT_UPRIGHT_MS = 1350;
const INSERT_FLAT_MS = 1000;
const REWIND_MS = 1600;

/** Small, fixed variations so the tapes on the shelf look placed by hand. */
const TILT = [-1.2, 0.4, 0, 1.6, -0.6, 0.2, 3.2];
const GAP = [0, 3, 1, 2, 4, 1, 2];
const HEIGHT = [0, 0, -2, 0, 0, 1, 0];

function timecode(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function showCode(tape: Tape) {
  return tape.show === "Platform" ? "TPR" : tape.show;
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
            sizes="160px"
            unoptimized={tape.show === "TAR"}
            className="object-contain object-left"
          />
        </span>
      ) : (
        <span className="flex flex-col leading-none text-[#1c1917]">
          <span className={classNames("font-permanent-marker", size === "sm" ? "text-[7px]" : "text-[10px]")}>
            The Platform
          </span>
          <span className={classNames("font-permanent-marker text-[#e74b3c]", size === "sm" ? "text-[13px]" : "text-[19px]")}>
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

/* ------------------------------------------------------------------ icons */

function Icon({ name, className }: { name: "play" | "pause" | "back" | "fwd" | "mute" | "sound" | "eject"; className?: string }) {
  const common = { viewBox: "0 0 24 24", className: classNames("h-full w-full", className), "aria-hidden": true } as const;
  switch (name) {
    case "play":
      return (
        <svg {...common}>
          <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
        </svg>
      );
    case "pause":
      return (
        <svg {...common}>
          <rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" />
          <rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" />
        </svg>
      );
    case "back":
      return (
        <svg {...common}>
          <path d="M11 6.5v11L3.5 12zM20 6.5v11L12.5 12z" fill="currentColor" />
        </svg>
      );
    case "fwd":
      return (
        <svg {...common}>
          <path d="M4 6.5v11l7.5-5.5zM13 6.5v11l7.5-5.5z" fill="currentColor" />
        </svg>
      );
    case "eject":
      return (
        <svg {...common}>
          <path d="M12 5l7 8H5zM5 16h14v3H5z" fill="currentColor" />
        </svg>
      );
    case "mute":
      return (
        <svg {...common}>
          <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
          <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "sound":
      return (
        <svg {...common}>
          <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
          <path d="M15.5 9a4.5 4.5 0 010 6M18 6.5a8 8 0 010 11" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
  }
}

/* ------------------------------------------------------------------ shelf */

function CaseSpine({
  tape,
  index,
  state,
  onHover,
  onActivate,
  onPointerType,
}: {
  tape: Tape;
  index: number;
  state: "shelf" | "active" | "deck";
  onHover: () => void;
  onActivate: (viaKeyboard: boolean) => void;
  onPointerType: (type: string) => void;
}) {
  const reduce = useReducedMotion();
  const colour = SHOW_COLOURS[tape.show];
  const height = 266 + HEIGHT[index % HEIGHT.length];
  const nameSize = tape.guest.length > 18 ? "text-[10.5px]" : tape.guest.length > 13 ? "text-[11.5px]" : "text-[12.5px]";
  const style = { marginLeft: index === 0 ? 0 : GAP[index % GAP.length], height };

  if (state === "deck") {
    return (
      <li style={style} className="relative w-[40px] shrink-0" aria-label={`${tape.guest}: in the deck`}>
        <span className="absolute inset-x-[2px] bottom-0 top-3 rounded-[3px] border border-dashed border-[#c6ff00]/25" />
        <span className="absolute inset-0 flex items-center justify-center font-fira-code text-[8px] uppercase tracking-[0.25em] text-[#c6ff00]/50 [writing-mode:vertical-rl]">
          In the deck
        </span>
      </li>
    );
  }

  const active = state === "active";
  return (
    <li style={style} className="relative w-[40px] shrink-0">
      <motion.button
        type="button"
        data-spine={tape.id}
        aria-label={`${tape.guest}${tape.detail ? `, ${tape.detail}` : ""}. ${tape.title}. Press Enter to put it in the deck.`}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") onHover();
        }}
        onPointerDown={(e) => onPointerType(e.pointerType)}
        onFocus={onHover}
        onClick={(e) => onActivate(e.detail === 0)}
        initial={false}
        animate={{ y: active ? -22 : 0, rotate: active ? 0 : TILT[index % TILT.length] }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 28 }}
        style={{ transformOrigin: "50% 100%" }}
        className={classNames(
          "case-spine absolute inset-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#34200f]",
          active && "z-10",
        )}
      >
        <span className="case-paper absolute inset-[3px] flex flex-col overflow-hidden rounded-[2px]">
          <span
            className="flex h-[24px] shrink-0 items-center justify-center font-fira-code text-[9px] font-bold tracking-wide"
            style={{ background: colour.fill, color: colour.ink }}
          >
            {showCode(tape)}
          </span>
          <span className="flex min-h-0 flex-1 rotate-180 flex-col items-start justify-center gap-[3px] px-[2px] py-2 [writing-mode:vertical-rl]">
            <span className={classNames("max-h-full overflow-hidden text-ellipsis whitespace-nowrap font-permanent-marker leading-none text-[#1c1917]", nameSize)}>
              {tape.guest}
            </span>
            {tape.detail && (
              <span className="max-h-full overflow-hidden text-ellipsis whitespace-nowrap font-fira-code text-[8px] leading-none text-[#5c5346]">
                {tape.detail}
              </span>
            )}
          </span>
          <span className="h-[7px] shrink-0" style={{ background: colour.fill }} />
        </span>
      </motion.button>
    </li>
  );
}

/* ------------------------------------------------------------------ sticker */

function Sticker() {
  return (
    <div
      role="img"
      aria-label="The Platform Rewind sticker"
      className="pointer-events-none absolute -top-9 right-3 z-20 origin-top-right rotate-[5deg] scale-[0.82] sm:-top-7 sm:right-14 sm:scale-100"
    >
      <div className="sticker-body relative pb-3 pl-4 pr-9 pt-2 shadow-[0_2px_3px_rgba(0,0,0,0.18)]">
        <span className="block font-permanent-marker text-[11px] leading-none text-[#4a453d] sm:text-[12px]">
          The Platform
        </span>
        <span className="block font-permanent-marker text-[26px] leading-[1.05] text-[#c8604d] sm:text-[30px]">
          REWIND.
        </span>
        <span className="mt-0.5 block h-[3px] w-[78%] rounded-full bg-[#c8604d]/80" />
        <span className="sticker-wear absolute inset-0" />
      </div>
      <span className="sticker-flap absolute bottom-0 right-0 h-[26px] w-[26px]" />
    </div>
  );
}

/* ------------------------------------------------------------------ main */

export function RetroPC() {
  const tapes = useMemo(() => shelfTapes(), []);
  const reduce = useReducedMotion();
  const [active, setActive] = useState<Tape | null>(null);
  const [loaded, setLoaded] = useState<Tape | null>(null);
  const [insertFrom, setInsertFrom] = useState<"drag" | "button">("button");
  const [phase, setPhase] = useState<Phase>("idle");
  const [muted, setMuted] = useState(true);
  const [rate, setRate] = useState<number>(1);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState<string | null>(null);

  const engine = useRef<Engine | null>(null);
  const ytMount = useRef<HTMLDivElement>(null);
  const videoEl = useRef<HTMLVideoElement>(null);
  const dropZone = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const pcRef = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPointer = useRef("mouse");
  const draggingRef = useRef(false);
  const settings = useRef({ muted: true, rate: 1 });

  // The held tape turns flat as it nears the slot.
  const holdTilt = useMotionValue(0);
  const holdScale = useMotionValue(1);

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
      if (leaveTimer.current) clearTimeout(leaveTimer.current);
      engine.current?.destroy();
    },
    [],
  );

  /* ---------- shelf interaction ---------- */

  const cancelLeave = () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    leaveTimer.current = null;
  };

  const preview = (tape: Tape) => {
    if (draggingRef.current) return;
    cancelLeave();
    if (active?.id !== tape.id) {
      setActive(tape);
      holdTilt.set(0);
      holdScale.set(1);
      setAnnouncement(`${tape.guest}. ${tape.title}. Drag it into the deck, or press Enter.`);
    }
  };

  const closePreview = () => {
    if (draggingRef.current) return;
    setActive(null);
  };

  const onShelfPointerLeave = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || draggingRef.current) return;
    cancelLeave();
    leaveTimer.current = setTimeout(() => setActive(null), 280);
  };

  const onSpineActivate = (tape: Tape, viaKeyboard: boolean) => {
    if (!viaKeyboard && lastPointer.current !== "mouse") {
      // Touch: the first tap pulls the tape out; the preview has the Insert button.
      setActive(tape);
      setAnnouncement(`${tape.guest}. ${tape.title}. Press Insert to play it.`);
      return;
    }
    insert(tape, "button");
  };

  /* ---------- deck ---------- */

  const insert = (tape: Tape, from: "drag" | "button") => {
    clearTimers();
    stopEngine();
    cancelLeave();
    setError(null);
    setActive(null);
    setDragOver(false);
    setLoaded(tape);
    setInsertFrom(from);
    setTime(0);
    setDuration(0);
    setPhase("inserting");
    setAnnouncement(`Inserting ${tape.guest}.`);
    // Stacked layout: the shelf sits under the PC, so bring the screen back into view.
    if (window.matchMedia("(max-width: 1279px)").matches) {
      pcRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
    const insertMs = reduce ? 0 : from === "drag" ? INSERT_FLAT_MS : INSERT_UPRIGHT_MS;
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
    setPhase((p) => (p === "playing" || p === "paused" ? (isPlaying ? "playing" : "paused") : p));
  }, []);

  // Start the player once the screen has its mount. YouTube loads lazily, here, and only here.
  useEffect(() => {
    if (phase !== "loading" || !loaded?.source) return;
    let cancelled = false;
    const start = async () => {
      try {
        const created =
          loaded.source?.type === "youtube" && ytMount.current
            ? await createYouTubeEngine(ytMount.current, loaded.source.id, onEngineState)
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
        setAnnouncement(`Playing ${loaded.guest}. Sound is ${settings.current.muted ? "off" : "on"}.`);
      } catch {
        if (!cancelled) {
          setError("The player did not load. Try again, or watch it on YouTube.");
          setPhase("paused");
        }
      }
    };
    void start();
    return () => {
      cancelled = true;
    };
  }, [phase, loaded, onEngineState]);

  // Timecode and scrubber.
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
    if (phase === "playing") {
      e.pause();
      setAnnouncement("Paused.");
    } else {
      e.play();
      setAnnouncement("Playing.");
    }
  };
  const skip = (delta: number) => {
    const e = engine.current;
    if (!e) return;
    e.seek(e.time() + delta);
    setTime(e.time() + delta);
    setAnnouncement(delta < 0 ? "Back 10 seconds." : "Forward 10 seconds.");
  };
  const cycleRate = () => {
    const next = RATES[(RATES.indexOf(rate as (typeof RATES)[number]) + 1) % RATES.length];
    setRate(next);
    engine.current?.setRate(next);
    setAnnouncement(`Speed ${next}×.`);
  };
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    engine.current?.setMuted(next);
    setAnnouncement(next ? "Sound off." : "Sound on.");
  };
  const seekTo = (t: number) => {
    engine.current?.seek(t);
    setTime(t);
  };

  /* ---------- drag ---------- */

  const nearSlot = (info: PanInfo) => {
    const zone = dropZone.current?.getBoundingClientRect();
    const slot = slotRef.current?.getBoundingClientRect();
    if (!zone || !slot) return { over: false, closeness: 0 };
    const x = info.point.x - window.scrollX;
    const y = info.point.y - window.scrollY;
    const pad = 70; // forgiving: anywhere near the deck counts
    const over = x > zone.left - pad && x < zone.right + pad && y > zone.top - pad && y < zone.bottom + pad;
    const dist = Math.hypot(x - (slot.left + slot.width / 2), y - (slot.top + slot.height / 2));
    const closeness = Math.min(1, Math.max(0, 1 - (dist - 40) / 420));
    return { over, closeness };
  };

  const onDragStart = () => {
    draggingRef.current = true;
    setDragging(true);
    cancelLeave();
  };
  const onDrag = (_: unknown, info: PanInfo) => {
    const { over, closeness } = nearSlot(info);
    if (!reduce) {
      holdTilt.set(closeness * 70);
      holdScale.set(1 - closeness * 0.3);
    }
    setDragOver(over);
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    draggingRef.current = false;
    setDragging(false);
    const { over } = nearSlot(info);
    if (over && active) {
      insert(active, "drag");
      return;
    }
    setDragOver(false);
    void animate(holdTilt, 0, { duration: reduce ? 0 : 0.3 });
    void animate(holdScale, 1, { duration: reduce ? 0 : 0.3 });
  };

  /* ---------- derived ---------- */

  const hasEngine = phase === "playing" || phase === "paused" || phase === "loading";
  const canControl = phase === "playing" || phase === "paused";
  const reels: ReelMode = phase === "rewind" ? "rewind" : phase === "playing" ? "spin" : "still";
  const doorOpen = dragOver || phase === "inserting";
  const activeIndex = active ? tapes.findIndex((t) => t.id === active.id) : -1;
  const pct = canControl && duration > 0 ? (Math.min(time, duration) / duration) * 100 : 0;
  const statusLabel =
    phase === "inserting"
      ? "Loading"
      : phase === "rewind"
        ? "Rewinding"
        : phase === "loading"
          ? "Tracking"
          : phase === "playing"
            ? "Playing"
            : phase === "paused"
              ? "Paused"
              : phase === "nosignal"
                ? "No signal"
                : "No tape";

  return (
    <div className="grid w-full grid-cols-1 gap-12 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-end">
      <p className="sr-only" aria-live="polite" role="status">
        {announcement}
      </p>

      {/* ================= THE PC ================= */}
      <div ref={pcRef} className="relative mx-auto w-full max-w-[820px] scroll-mt-24 pt-8">
        <div className="relative rounded-[22px] bg-[#d8d0bd] p-3 shadow-[inset_-4px_-4px_0_#a49b86,inset_4px_4px_0_#f2ecdf,0_18px_0_-6px_#b9b09c] sm:p-5">
          <Sticker />
          {/* bezel */}
          <div className="rounded-[16px] bg-[#c9c0ab] p-3 shadow-[inset_3px_3px_0_#a49b86,inset_-3px_-3px_0_#e9e2d2] sm:p-5">
            {/* glass */}
            <div className="crt-glass relative overflow-hidden rounded-[16px] bg-[#04070a]">
              {/* picture */}
              <div className="relative aspect-video overflow-hidden bg-black">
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
                {/* Our own surface over the player: YouTube's hover UI never shows, and a click toggles play. */}
                {canControl && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={togglePlay}
                    className="absolute inset-0 z-[1] cursor-pointer"
                  />
                )}

                {phase === "rewind" && loaded?.poster && (
                  <div className="absolute inset-0 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={loaded.poster} alt="" className="vhs-rewind absolute inset-0 h-full w-full object-cover" />
                    <div className="vhs-tracking absolute inset-0" />
                  </div>
                )}
                {phase === "rewind" && !loaded?.poster && <div className="crt-static absolute inset-0" />}

                {phase === "nosignal" && (
                  <div className="crt-static absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0c120a] text-center">
                    <span className="bg-black/85 px-3 py-1 font-fira-code text-[12px] uppercase tracking-[0.3em] text-[#c6ff00]">
                      No signal
                    </span>
                    <span className="neon-text bg-black/85 px-3 font-permanent-marker text-[24px] text-[#c6ff00] sm:text-[38px]">
                      Side B — coming soon
                    </span>
                    <span className="bg-black/85 px-3 py-1 font-fira-code text-[11px] uppercase tracking-[0.18em] text-[#d9ffd0]">
                      The Agentic Rewind
                    </span>
                  </div>
                )}

                {(phase === "idle" || phase === "inserting") && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#c6ff00]/60 p-3 text-[#c6ff00] shadow-[0_0_18px_rgba(198,255,0,0.35)] sm:h-16 sm:w-16 sm:p-4">
                      <Icon name={phase === "inserting" ? "eject" : "play"} />
                    </span>
                    <span className="neon-text font-fira-code text-[14px] font-semibold uppercase tracking-[0.32em] text-[#c6ff00] sm:text-[18px]">
                      {phase === "inserting" ? "Reading tape" : "Insert a tape"}
                    </span>
                    <span className="max-w-md font-fira-code text-[11px] leading-relaxed text-[#d9ffd0]/75 sm:text-[13px]">
                      {phase === "inserting" ? (
                        loaded?.title
                      ) : (
                        <>
                          <span className="hidden xl:inline">Hover a tape on the shelf, then drag it into the deck.</span>
                          <span className="xl:hidden">Tap a tape on the shelf below, then press Insert.</span>
                        </>
                      )}
                    </span>
                  </div>
                )}
                {phase === "loading" && (
                  <div className="neon-text absolute inset-0 flex items-center justify-center font-fira-code text-[13px] uppercase tracking-[0.3em] text-[#c6ff00]">
                    Tracking…
                  </div>
                )}
                {phase === "paused" && !error && (
                  <div className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center">
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/55 p-4 text-[#c6ff00] shadow-[0_0_24px_rgba(198,255,0,0.4)] ring-1 ring-[#c6ff00]/60">
                      <Icon name="play" />
                    </span>
                  </div>
                )}

                <div className={classNames("crt-scanlines pointer-events-none absolute inset-0 z-[2]", phase === "rewind" && "crt-jitter")} />

                {/* HUD: tape name and timecode */}
                <div className="pointer-events-none absolute inset-x-0 top-0 z-[3] flex items-start justify-between gap-3 bg-gradient-to-b from-black/85 via-black/40 to-transparent px-3 pb-6 pt-2.5 font-fira-code sm:px-4 sm:pt-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={classNames(
                        "flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] sm:text-[11px]",
                        phase === "playing" || phase === "rewind"
                          ? "border-[#c6ff00]/70 text-[#c6ff00]"
                          : "border-white/25 text-white/70",
                      )}
                    >
                      <span
                        className={classNames(
                          "h-1.5 w-1.5 rounded-full",
                          phase === "playing" ? "bg-[#c6ff00] shadow-[0_0_6px_#c6ff00]" : phase === "rewind" ? "led-blink bg-[#ff3df2]" : "bg-white/40",
                        )}
                      />
                      {statusLabel}
                    </span>
                    {loaded && (
                      <span className="truncate text-[11px] text-white/90 sm:text-[13px]">
                        {loaded.guest}
                        <span className="text-white/45"> · {SHOW_LABELS[loaded.show] ?? loaded.show}</span>
                      </span>
                    )}
                  </div>
                  <span className="neon-text shrink-0 text-[13px] tabular-nums text-[#c6ff00] sm:text-[16px]">{timecode(time)}</span>
                </div>

                {error && (
                  <div className="absolute inset-x-0 bottom-0 z-[3] bg-black/85 p-2 text-center font-fira-code text-[11px] text-[#ffd400]">
                    {error}
                  </div>
                )}
              </div>

              {/* controls */}
              <div className="relative z-[3] flex flex-wrap items-center gap-x-1.5 gap-y-2 border-t border-[#c6ff00]/25 bg-[#060a0c] px-3 py-2.5 font-fira-code sm:flex-nowrap sm:gap-x-3 sm:px-4">
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={!canControl}
                  aria-label={phase === "playing" ? "Pause" : "Play"}
                  className="h-11 w-11 shrink-0 rounded-full bg-[#c6ff00] p-3 text-[#0b120a] shadow-[0_0_16px_rgba(198,255,0,0.55)] transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:bg-[#c6ff00]/25 disabled:text-black/60 disabled:shadow-none"
                >
                  <Icon name={phase === "playing" ? "pause" : "play"} />
                </button>
                <button
                  type="button"
                  onClick={() => skip(-10)}
                  disabled={!canControl}
                  aria-label="Back 10 seconds"
                  className="flex h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] text-[#c6ff00] hover:bg-[#c6ff00]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff00] disabled:text-white/25"
                >
                  <span className="h-4 w-4">
                    <Icon name="back" />
                  </span>
                  10
                </button>
                <button
                  type="button"
                  onClick={() => skip(10)}
                  disabled={!canControl}
                  aria-label="Forward 10 seconds"
                  className="flex h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] text-[#c6ff00] hover:bg-[#c6ff00]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff00] disabled:text-white/25"
                >
                  10
                  <span className="h-4 w-4">
                    <Icon name="fwd" />
                  </span>
                </button>
                <div className="order-last flex w-full min-w-0 items-center gap-2 sm:order-none sm:w-auto sm:flex-1">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.5}
                    value={canControl ? Math.min(time, duration || 0) : 0}
                    disabled={!canControl}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    aria-label="Seek"
                    aria-valuetext={`${timecode(time)} of ${timecode(duration)}`}
                    style={{ "--pct": `${pct}%` } as React.CSSProperties}
                    className="neon-range min-w-0 flex-1"
                  />
                  <span className="shrink-0 text-[11px] tabular-nums text-white/60">
                    {timecode(canControl ? time : 0)} / {timecode(duration)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={cycleRate}
                  disabled={!canControl}
                  aria-label={`Playback speed ${rate}×. Change speed`}
                  className="ml-auto h-8 shrink-0 rounded-full border border-[#c6ff00]/60 px-3 text-[12px] font-semibold tabular-nums text-[#c6ff00] hover:bg-[#c6ff00]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff00] disabled:border-white/20 disabled:text-white/30 sm:ml-0"
                >
                  {rate}×
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-pressed={!muted}
                  aria-label={muted ? "Turn sound on" : "Turn sound off"}
                  className={classNames(
                    "flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] uppercase tracking-wider focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff00]",
                    muted ? "border border-white/25 text-white/75 hover:bg-white/10" : "bg-[#ff3df2] text-[#140010] shadow-[0_0_12px_rgba(255,61,242,0.5)]",
                  )}
                >
                  <span className="h-4 w-4">
                    <Icon name={muted ? "mute" : "sound"} />
                  </span>
                  <span className="hidden sm:inline">{muted ? "Sound off" : "Sound on"}</span>
                </button>
              </div>
              <div className="crt-vignette pointer-events-none absolute inset-0 z-[4] rounded-[16px]" />
            </div>
          </div>

          {/* chin: the deck in the middle */}
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-1 sm:px-2">
            <div className="hidden flex-col gap-1.5 sm:flex" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, i) => (
                <span key={i} className="h-[3px] w-full max-w-[110px] rounded-full bg-[#a49b86]" />
              ))}
            </div>

            <div
              ref={dropZone}
              className={classNames(
                "col-span-3 mx-auto w-[260px] rounded-[10px] bg-[#1a1916] p-2.5 shadow-[inset_2px_2px_0_#000,inset_-2px_-2px_0_#3b3832] transition-[box-shadow] sm:col-span-1 sm:w-[300px]",
                dragOver && "shadow-[inset_2px_2px_0_#000,inset_-2px_-2px_0_#3b3832,0_0_0_3px_#c6ff00,0_0_28px_rgba(198,255,0,0.55)]",
              )}
            >
              <div className="flex items-center justify-between px-1 pb-2 font-fira-code text-[9px] uppercase tracking-[0.2em]">
                <span className="text-[#c6ff00]/80">Tape deck</span>
                <span className={dragOver ? "text-[#c6ff00]" : "text-[#8d8270]"}>
                  {dragOver ? "Drop to insert" : loaded ? "Loaded" : "Empty"}
                </span>
              </div>

              {/* slot: the tape goes in flat, edge first */}
              <div className="relative h-[30px]">
                <div ref={slotRef} className="deck-mouth absolute inset-x-3 top-1 h-[22px] rounded-[5px]">
                  <span className="absolute inset-x-2 top-[9px] h-[4px] rounded-full bg-black" />
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={{ scaleY: doorOpen ? 0.12 : 1 }}
                    transition={{ duration: reduce ? 0 : 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                    style={{ transformOrigin: "50% 0%" }}
                    className="deck-flap absolute inset-x-1 top-[2px] flex h-[18px] items-center justify-center rounded-[3px]"
                  >
                    <span className="font-fira-code text-[7px] uppercase tracking-[0.4em] text-white/25">Cassette</span>
                  </motion.span>
                </div>
                {phase === "inserting" && loaded && !reduce && (
                  <div
                    className="pointer-events-none absolute left-1/2 top-[14px] z-10 h-[220px] w-[200px] -translate-x-1/2 sm:w-[230px]"
                    style={{ clipPath: "inset(0 -80px -400px -80px)" }}
                  >
                    <div className={classNames("tape-insert", insertFrom === "drag" ? "tape-insert-flat" : "tape-insert-upright")}>
                      <Cassette
                        side={loaded.show === "TAR" ? "B" : "A"}
                        accent={SHOW_COLOURS[loaded.show].fill}
                        label={<TapeLabel tape={loaded} size="sm" />}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* LCD */}
              <div className="deck-lcd mt-2 flex items-center gap-2 rounded-[4px] px-2.5 py-2 font-fira-code text-[10px] text-[#c6ff00]">
                <svg viewBox="0 0 44 18" className="h-4 w-10 shrink-0" aria-hidden="true">
                  {[9, 35].map((cx) => (
                    <g key={cx} className="lcd-reel" data-mode={reels}>
                      <circle cx={cx} cy="9" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                      <path d={`M${cx} 3v12M${cx - 5.2} 6l10.4 6M${cx - 5.2} 12l10.4-6`} stroke="currentColor" strokeWidth="1.2" />
                    </g>
                  ))}
                  <rect x="16" y="7" width="12" height="4" fill="currentColor" opacity="0.5" />
                </svg>
                <span className="neon-text min-w-0 flex-1 truncate uppercase tracking-wider">
                  {loaded ? loaded.guest : "— no tape —"}
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                <DeckKey label="Back 10 seconds" onPress={() => skip(-10)} disabled={!canControl} icon="back" />
                <DeckKey
                  label={phase === "playing" ? "Pause" : "Play"}
                  onPress={togglePlay}
                  disabled={!canControl}
                  icon={phase === "playing" ? "pause" : "play"}
                />
                <DeckKey label="Forward 10 seconds" onPress={() => skip(10)} disabled={!canControl} icon="fwd" />
                <DeckKey label="Eject" onPress={eject} disabled={!loaded} icon="eject" />
              </div>
            </div>

            <div className="hidden items-center justify-end gap-2 font-fira-code text-[10px] uppercase text-[#5c5346] sm:flex">
              <span
                className={classNames("h-2 w-2 rounded-full", phase === "playing" ? "led-blink bg-[#ffb020]" : "bg-[#6b5a3a]")}
                aria-hidden="true"
              />
              Power
              <span className="h-2.5 w-2.5 rounded-full bg-[#7dff3a] shadow-[0_0_6px_#7dff3a]" aria-hidden="true" />
            </div>
          </div>
        </div>
        {/* stand */}
        <div className="mx-auto h-5 w-[34%] bg-[#bfb6a1] shadow-[inset_0_3px_0_#a49b86]" />
        <div className="mx-auto h-3 w-[52%] rounded-t-[6px] bg-[#cfc6b1] shadow-[inset_0_2px_0_#f2ecdf,0_6px_0_-2px_#a49b86]" />
      </div>

      {/* ================= THE SHELF ================= */}
      <aside
        className="relative z-20 flex min-w-0 flex-col"
        aria-label="Tape shelf"
        onPointerEnter={cancelLeave}
        onPointerLeave={onShelfPointerLeave}
        onKeyDown={(e) => {
          if (e.key === "Escape") closePreview();
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closePreview();
        }}
      >
        {/* the tape that has come out of the shelf */}
        <div className={classNames("relative flex items-end justify-center", active ? "min-h-[372px]" : "min-h-[64px] xl:min-h-[372px]")}>
          <AnimatePresence mode="popLayout" initial={false}>
            {active ? (
              <motion.div
                key={active.id}
                initial={
                  reduce
                    ? { opacity: 0 }
                    : { opacity: 0, y: 150, x: (activeIndex - (tapes.length - 1) / 2) * 42, rotateY: -82, scale: 0.55 }
                }
                animate={{ opacity: 1, y: 0, x: 0, rotateY: 0, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: 90, scale: 0.6, rotateY: 60, transition: { duration: 0.16 } }}
                transition={{ type: "spring", stiffness: 300, damping: 26 }}
                style={{ transformPerspective: 900 }}
                className="w-full max-w-[330px] pb-3"
              >
                <motion.div
                  drag
                  dragSnapToOrigin
                  dragElastic={0.2}
                  dragMomentum={false}
                  onDragStart={onDragStart}
                  onDrag={onDrag}
                  onDragEnd={onDragEnd}
                  whileHover={reduce || dragging ? undefined : { y: -4 }}
                  style={{ rotateX: holdTilt, scale: holdScale, transformPerspective: 700 }}
                  data-tape-front={active.id}
                  aria-hidden="true"
                  className="relative z-30 mx-auto w-[92%] cursor-grab touch-none drop-shadow-[0_18px_18px_rgba(0,0,0,0.45)] active:cursor-grabbing"
                >
                  <Cassette
                    side={active.show === "TAR" ? "B" : "A"}
                    accent={SHOW_COLOURS[active.show].fill}
                    label={<TapeLabel tape={active} />}
                  />
                </motion.div>
                <div
                  className={classNames(
                    "mt-3 rounded-[10px] bg-[#f6efdf] px-3.5 py-3 shadow-[0_10px_20px_rgba(28,25,23,0.18)] ring-1 ring-black/10 transition-opacity",
                    dragging && "opacity-40",
                  )}
                >
                  <p className="font-fira-code text-[10px] uppercase tracking-[0.16em] text-[#e74b3c]">
                    {SHOW_LABELS[active.show] ?? active.show} · {active.when}
                  </p>
                  <p className="mt-1 line-clamp-2 font-dm-sans text-[14px] font-semibold leading-snug text-[#1c1917]">
                    {active.title}
                  </p>
                  <p className="mt-1 font-dm-sans text-[12px] text-[#5c5346]">
                    {active.guest}
                    {active.detail ? ` · ${active.detail}` : ""}
                  </p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => insert(active, "button")}
                      className="flex items-center gap-1.5 rounded-full bg-[#0b120a] px-3.5 py-1.5 font-fira-code text-[11px] uppercase tracking-wider text-[#c6ff00] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e74b3c]"
                    >
                      Insert
                      <span className="h-3 w-3">
                        <Icon name="eject" />
                      </span>
                    </button>
                    <span className="hidden font-fira-code text-[10px] text-[#5c5346] xl:inline">or drag it into the deck</span>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.p
                key="hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                className="pb-4 text-center font-fira-code text-[11px] uppercase tracking-[0.18em] text-[#8d8270]"
              >
                <span className="hidden xl:inline">Hover a tape to pull it out</span>
                <span className="xl:hidden">Tap a tape to pull it out</span>
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* bookshelf */}
        <div className="shelf-frame rounded-[6px] p-[10px] pb-0">
          <div className="relative rounded-t-[2px] bg-[#7d5230] pb-1 text-center font-fira-code text-[9px] uppercase tracking-[0.3em] text-[#f1dcb8]/70">
            The shelf · {tapes.length} tapes
          </div>
          <div className="shelf-back relative overflow-x-auto overflow-y-hidden">
            <ul className="flex min-w-max items-end px-2 pb-0 pt-9">
              {tapes.map((tape, index) => (
                <CaseSpine
                  key={tape.id}
                  tape={tape}
                  index={index}
                  state={loaded?.id === tape.id ? "deck" : active?.id === tape.id ? "active" : "shelf"}
                  onHover={() => preview(tape)}
                  onActivate={(viaKeyboard) => onSpineActivate(tape, viaKeyboard)}
                  onPointerType={(type) => {
                    lastPointer.current = type;
                  }}
                />
              ))}
            </ul>
          </div>
          <div className="shelf-plank -mx-[10px] h-[16px] rounded-b-[4px]" />
        </div>
      </aside>
    </div>
  );
}

function DeckKey({
  label,
  onPress,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
  icon: "back" | "fwd" | "play" | "pause" | "eject";
}) {
  return (
    <motion.button
      type="button"
      onClick={onPress}
      disabled={disabled}
      aria-label={label}
      whileTap={disabled ? undefined : { y: 2 }}
      className="flex items-center justify-center rounded-[4px] bg-[#cfc6b1] py-2 text-[#1c1917] shadow-[inset_-2px_-2px_0_#a49b86,inset_2px_2px_0_#f2ecdf,0_2px_0_#000] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff00] disabled:text-[#8d8270]"
    >
      <span className="h-3.5 w-3.5">
        <Icon name={icon} />
      </span>
    </motion.button>
  );
}
