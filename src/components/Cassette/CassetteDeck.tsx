"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import classNames from "classnames";
import { Cassette, type ReelMode } from "@/components/Cassette/Cassette";
import { GraffitiTape } from "@/components/Graffiti/GraffitiTape";

type TapeVideo =
  | { type: "file"; src: string; poster: string; title: string }
  | { type: "youtube"; id: string; title: string }
  | null;

type Tape = {
  id: "trnr" | "tar" | "platform";
  name: string;
  side: "A" | "B";
  accent: string;
  href: string;
  label: React.ReactNode;
  video: TapeVideo;
};

const TAPES: Tape[] = [
  {
    id: "trnr",
    name: "The React Native Rewind",
    side: "A",
    accent: "#2ec5ff",
    href: "https://thereactnativerewind.com",
    label: (
      <span className="relative block h-full w-[62%]">
        <Image src="/logos/the-react-native-rewind.png" alt="The React Native Rewind" fill sizes="200px" className="object-contain" />
      </span>
    ),
    // Reel "01_react-native-is-cooked.mp4" from the Rewind Drive, re-encoded at 540x960.
    video: { type: "file", src: "/lab/rn-cooked.mp4", poster: "/lab/rn-cooked-poster.webp", title: "React Native is cooked" },
  },
  {
    id: "tar",
    name: "The Agentic Rewind",
    side: "B",
    accent: "#c6ff00",
    href: "https://theagenticrewind.com",
    label: (
      <span className="relative block h-full w-[66%]">
        <Image src="/logos/the-agentic-rewind.png" alt="The Agentic Rewind" fill sizes="200px" unoptimized className="object-contain" />
      </span>
    ),
    video: null,
  },
  {
    id: "platform",
    name: "The Platform Rewind",
    side: "A",
    accent: "#e74b3c",
    href: "https://www.youtube.com/@ThePlatformRewind",
    label: (
      <span className="flex flex-col items-center leading-none text-[#1c1917]">
        <span className="font-permanent-marker text-[11px] sm:text-[13px]">The Platform</span>
        <span className="font-permanent-marker text-[24px] text-[#e74b3c] sm:text-[28px]">REWIND.</span>
      </span>
    ),
    // "Do Developers Go to Heaven? | Platform Rewind Rant", public on the channel.
    video: { type: "youtube", id: "fCsaaDPuJgE", title: "Do Developers Go to Heaven?" },
  },
];

type Phase = "empty" | "rewind" | "play" | "pause" | "nosignal";

const REWIND_MS = 1300;

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const frames = Math.floor((seconds % 1) * 25);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
}

function whirr() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + REWIND_MS / 1000);
    filter.type = "lowpass";
    filter.frequency.value = 900;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + REWIND_MS / 1000);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + REWIND_MS / 1000 + 0.05);
    osc.onended = () => ctx.close();
  } catch {
    // No Web Audio: stay silent.
  }
}

function DeckButton({
  onClick,
  disabled = false,
  pressed,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className="rounded-[6px] border border-[#c6ff00]/40 bg-[#111a0e] px-3 py-2 text-[#c6ff00] transition-colors hover:bg-[#c6ff00] hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff00] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-[#111a0e] disabled:hover:text-[#c6ff00]"
    >
      {children}
    </button>
  );
}

export function CassetteDeck() {
  const [loaded, setLoaded] = useState<Tape | null>(null);
  const [phase, setPhase] = useState<Phase>("empty");
  const [sound, setSound] = useState(false);
  const [time, setTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ytCommand = useCallback((func: string) => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
  }, []);

  // Rewind counter: runs the timecode back to zero while the reels whirr.
  useEffect(() => {
    if (phase !== "rewind") return;
    const start = performance.now();
    const from = 59;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / REWIND_MS);
      setTime(from * (1 - t));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // YouTube has no timeupdate here; count elapsed play time instead.
  useEffect(() => {
    if (phase !== "play" || loaded?.video?.type !== "youtube") return;
    const id = setInterval(() => setTime((t) => t + 0.2), 200);
    return () => clearInterval(id);
  }, [phase, loaded]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const insert = (tape: Tape) => {
    if (loaded?.id === tape.id && phase !== "rewind") {
      togglePlay();
      return;
    }
    load(tape);
  };

  const load = (tape: Tape) => {
    if (timer.current) clearTimeout(timer.current);
    videoRef.current?.pause();
    setLoaded(tape);
    setPhase("rewind");
    if (sound) whirr();
    if (window.matchMedia("(max-width: 1023px)").matches) {
      deckRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    timer.current = setTimeout(() => {
      setTime(0);
      setPhase(tape.video ? "play" : "nosignal");
    }, REWIND_MS);
  };

  // Start the file video once the screen shows it. Muted unless sound is on.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || loaded?.video?.type !== "file") return;
    video.muted = !sound;
    if (phase === "play") {
      void video.play().catch(() => setPhase("pause"));
    } else if (phase === "pause") {
      video.pause();
    }
  }, [phase, loaded, sound]);

  useEffect(() => {
    if (loaded?.video?.type !== "youtube" || (phase !== "play" && phase !== "pause")) return;
    ytCommand(sound ? "unMute" : "mute");
  }, [sound, loaded, phase, ytCommand]);

  const togglePlay = () => {
    if (!loaded?.video) return;
    if (phase === "play") {
      setPhase("pause");
      if (loaded.video.type === "youtube") ytCommand("pauseVideo");
    } else if (phase === "pause") {
      setPhase("play");
      if (loaded.video.type === "youtube") ytCommand("playVideo");
    }
  };

  const rewind = () => {
    if (!loaded) return;
    if (videoRef.current) videoRef.current.currentTime = 0;
    if (loaded.video?.type === "youtube") ytCommand("seekTo");
    load(loaded);
  };

  const eject = () => {
    if (timer.current) clearTimeout(timer.current);
    videoRef.current?.pause();
    setLoaded(null);
    setPhase("empty");
    setTime(0);
  };

  const status =
    phase === "rewind" ? "REW ◀◀" : phase === "play" ? "PLAY ▶" : phase === "pause" ? "PAUSE ❚❚" : phase === "nosignal" ? "NO SIGNAL" : "NO TAPE";
  const reels: ReelMode = phase === "rewind" ? "rewind" : phase === "play" ? "spin" : "still";
  const live = phase === "play";

  return (
    <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
      {/* ---------- the deck ---------- */}
      <div
        ref={deckRef}
        className="scroll-mt-6 rounded-[22px] bg-[#0a0d0b] p-4 text-[#d9ffd0] shadow-[0_24px_50px_rgba(10,13,11,0.45)] ring-1 ring-[#c6ff00]/25 sm:p-6"
      >
        <div className="flex items-center justify-between gap-3 font-fira-code text-[11px] uppercase tracking-[0.18em] text-[#c6ff00]/80">
          <span className="flex items-center gap-2">
            <span className={classNames("h-2 w-2 rounded-full", loaded ? "bg-[#c6ff00] shadow-[0_0_8px_#c6ff00]" : "bg-[#3a4a2a]")} />
            Deck-01
          </span>
          <span className="font-permanent-marker text-[15px] normal-case tracking-normal text-white">
            The Platform <span className="text-[#e74b3c]">REWIND.</span>
          </span>
          <span className="hidden sm:inline">Stereo · Type II</span>
        </div>

        {/* screen */}
        <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-[16px] bg-black ring-2 ring-[#1e2a1a] shadow-[inset_0_0_60px_rgba(198,255,0,0.12),0_0_24px_rgba(198,255,0,0.12)] sm:aspect-video">
          {loaded?.video?.type === "file" && (phase === "play" || phase === "pause") && (
            <video
              ref={videoRef}
              src={loaded.video.src}
              poster={loaded.video.poster}
              playsInline
              preload="metadata"
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onEnded={() => setPhase("pause")}
              className="absolute inset-0 h-full w-full object-contain"
              aria-label={loaded.video.title}
            />
          )}
          {loaded?.video?.type === "youtube" && (phase === "play" || phase === "pause") && (
            <iframe
              ref={iframeRef}
              src={`https://www.youtube-nocookie.com/embed/${loaded.video.id}?autoplay=1&mute=1&controls=0&rel=0&playsinline=1&enablejsapi=1`}
              title={loaded.video.title}
              allow="autoplay; encrypted-media; picture-in-picture"
              className="absolute inset-0 h-full w-full border-0"
            />
          )}
          {phase === "nosignal" && (
            <div className="crt-static absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0c120a] text-center">
              <span className="rounded-[4px] bg-black/80 px-3 py-1 font-fira-code text-[12px] uppercase tracking-[0.3em] text-[#c6ff00]">
                No signal
              </span>
              <span className="bg-black/80 px-3 font-permanent-marker text-[26px] text-[#c6ff00] [text-shadow:0_0_12px_rgba(198,255,0,0.6)] sm:text-[36px]">
                Side B — coming soon
              </span>
              <span className="rounded-[4px] bg-black/80 px-3 py-1 font-fira-code text-[11px] uppercase tracking-[0.2em] text-[#d9ffd0]/80">
                The Agentic Rewind · first tape recording
              </span>
            </div>
          )}
          {(phase === "empty" || phase === "rewind") && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center font-fira-code uppercase">
              <span className="text-[13px] tracking-[0.3em] text-[#c6ff00] [text-shadow:0_0_10px_rgba(198,255,0,0.5)]">
                {phase === "rewind" ? "Rewinding" : "Insert a tape"}
              </span>
              <span className="text-[11px] tracking-[0.2em] text-[#d9ffd0]/50">
                {phase === "rewind" ? loaded?.name : "Pick a cassette to play"}
              </span>
            </div>
          )}
          <div className="crt-scanlines pointer-events-none absolute inset-0" />
          {/* HUD */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between p-3 font-fira-code text-[12px] text-[#c6ff00] [text-shadow:0_0_6px_rgba(198,255,0,0.7)]">
            <span aria-live="polite">{status}</span>
            <span>{formatTime(time)}</span>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between p-3 font-fira-code text-[11px] uppercase text-[#d9ffd0]/80">
            <span>{loaded ? `Side ${loaded.side} · ${loaded.name}` : "—"}</span>
            <span>{sound ? "♪ on" : "muted"}</span>
          </div>
        </div>

        {/* transport + meters */}
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="flex items-center gap-4">
            <div className="w-[150px] shrink-0 opacity-95">
              <Cassette
                side={loaded?.side ?? "A"}
                accent={loaded?.accent ?? "#3a3f44"}
                reels={reels}
                label={loaded ? <span className="font-fira-code text-[9px] uppercase text-[#1c1917]">{loaded.name}</span> : null}
                className={classNames(!loaded && "opacity-30")}
              />
            </div>
            <div className="flex h-12 flex-1 items-end gap-[3px]" aria-hidden="true">
              {Array.from({ length: 18 }).map((_, i) => (
                <span
                  key={i}
                  className={classNames(
                    "h-full flex-1 rounded-[1px]",
                    i > 14 ? "bg-[#e74b3c]" : i > 10 ? "bg-[#ffd400]" : "bg-[#c6ff00]",
                    live ? "vu-bar" : "scale-y-[0.08] origin-bottom opacity-50",
                  )}
                  style={live ? { animationDuration: `${0.5 + ((i * 37) % 9) / 10}s`, animationDelay: `${(i % 5) * -0.13}s` } : undefined}
                />
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 font-fira-code text-[12px] uppercase">
            <DeckButton onClick={rewind} disabled={!loaded}>◀◀ Rew</DeckButton>
            <DeckButton onClick={togglePlay} disabled={!loaded?.video || phase === "rewind"}>
              {phase === "play" ? "❚❚ Pause" : "▶ Play"}
            </DeckButton>
            <DeckButton onClick={eject} disabled={!loaded}>⏏ Eject</DeckButton>
            <DeckButton onClick={() => setSound((on) => !on)} pressed={sound}>
              {sound ? "Sound on" : "Sound off"}
            </DeckButton>
          </div>
        </div>
      </div>

      {/* ---------- the tapes ---------- */}
      <div className="flex flex-col gap-3">
        <p className="font-fira-code text-[12px] uppercase tracking-[0.18em] text-ink-muted-light dark:text-ink-muted-dark">
          Tapes · click one to load it
        </p>
        <ul className="grid grid-cols-1 gap-8 sm:grid-cols-3 lg:grid-cols-1">
          {TAPES.map((tape, index) => {
            const inDeck = loaded?.id === tape.id;
            return (
              <li key={tape.id} className="mx-auto w-full max-w-[300px]">
                <button
                  type="button"
                  onClick={() => insert(tape)}
                  aria-pressed={inDeck}
                  aria-label={`${inDeck ? "Playing" : "Play"} ${tape.name} tape${tape.video ? "" : " (coming soon)"}`}
                  className={classNames(
                    "cassette-button relative block w-full rounded-[16px] transition-[transform,opacity] duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4",
                    inDeck ? "-translate-y-2 opacity-45" : "hover:-translate-y-1",
                  )}
                  style={{ rotate: `${[-2, 1.5, -1][index]}deg` }}
                >
                  <GraffitiTape rotate={[-10, 8, -6][index]} className="-top-3 left-[38%] z-10" />
                  <Cassette
                    side={tape.side}
                    accent={tape.accent}
                    reels={inDeck ? reels : "still"}
                    label={tape.label}
                    className="drop-shadow-[0_12px_14px_rgba(28,25,23,0.35)]"
                  />
                </button>
                <div className="mt-3 flex items-center justify-between px-1 font-fira-code text-[11px] uppercase">
                  <span className="text-ink-muted-light dark:text-ink-muted-dark">
                    Side {tape.side} · {inDeck ? "in deck" : tape.video ? "ready" : "coming soon"}
                  </span>
                  <a href={tape.href} target="_blank" rel="noopener noreferrer" className="text-mark-light underline underline-offset-4 dark:text-mark-dark">
                    Visit
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
