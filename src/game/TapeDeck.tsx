"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { sound } from "@/game/sound";
import { createPortal } from "react-dom";
import { addShard, useGame, useReducedMotion } from "@/game/store";
import { SHOW_LABELS, visibleVideos, YOUTUBE_CHANNEL_URL, type Video } from "@/lib/videos";

type Phase = "idle" | "inserting" | "rewind" | "playing" | "paused";

const INSERT_MS = 900;
const REWIND_MS = 1300;
const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

const SHOW_CODE: Record<Video["show"], string> = { TRNR: "TRNR", TAR: "TAR", Platform: "TPR" };
/** Small, fixed variations so the tapes look placed by hand. */
const TILT = [-1.2, 0.4, 0, 1.6, -0.6, 0.2, 2.4, -0.8];

function Spine({ video, index, gone, onTake }: { video: Video; index: number; gone: boolean; onTake: (video: Video) => void }) {
  return (
    <li className={`spine-slot${gone ? " is-out" : ""}`} style={{ ["--tilt" as string]: `${TILT[index % TILT.length]}deg` }}>
      <button
        type="button"
        className={`spine spine-${SHOW_CODE[video.show].toLowerCase()}`}
        data-sound="none"
        onClick={() => {
          sound.play("cassette-pick");
          onTake(video);
        }}
        aria-label={`Take the ${video.guest} tape${video.detail ? `: ${video.detail}` : ""}`}
        disabled={gone}
        tabIndex={gone ? -1 : 0}
      >
        <span className="spine-cap">{SHOW_CODE[video.show]}</span>
        <span className="spine-body">
          <span className="spine-name">{video.guest}</span>
          {video.detail && <span className="spine-detail">{video.detail}</span>}
        </span>
      </button>
    </li>
  );
}

/** A cassette seen face-on, for the insert animation and the deck window. */
function Cassette({ video }: { video: Video }) {
  return (
    <span className={`cassette cassette-${SHOW_CODE[video.show].toLowerCase()}`} aria-hidden="true">
      <span className="cassette-label">
        <span className="cassette-brand">{SHOW_CODE[video.show]}</span>
        <span className="cassette-guest">{video.guest}</span>
      </span>
      <span className="cassette-window">
        <span className="cassette-reel" />
        <span className="cassette-reel" />
      </span>
    </span>
  );
}

/**
 * The tape deck: a cream monitor with a cyberpunk HUD, a front-loading deck, and the wooden
 * shelf of spines. Hover a spine and it slides out; click it and the tape is taken to the holding
 * spot above the shelf ("in hand"). From there, double-click (double-tap) it or drag it onto the
 * deck: the cassette slides flat into the slot, rewinds, and plays on the screen.
 */
const DRAG_SLOP = 6;
const DOUBLE_TAP_MS = 380;

export function TapeDeck({ onClose, onShard, startWith }: { onClose: () => void; onShard: (n: number) => void; startWith?: string | null }) {
  const tapes = visibleVideos();
  const game = useGame();
  const initial = startWith ? (tapes.find((video) => video.videoId === startWith) ?? null) : null;
  const [loaded, setLoaded] = useState<Video | null>(initial);
  const [phase, setPhase] = useState<Phase>(initial ? "inserting" : "idle");
  const [held, setHeld] = useState<Video | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number; over: boolean } | null>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const timers = useRef<number[]>([]);
  const still = useReducedMotion();

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((id) => window.clearTimeout(id));
  }, []);

  const award = () => {
    if (!game.shards.includes(2)) {
      addShard(2);
      onShard(2);
    }
  };

  const run = (video: Video) => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setLoaded(video);
    award();
    // Into the deck: a clunk, and the motor whirs up.
    sound.play("cassette-in");
    if (still) {
      setPhase("playing");
      return;
    }
    setPhase("inserting");
    timers.current.push(window.setTimeout(() => setPhase("rewind"), INSERT_MS));
    timers.current.push(window.setTimeout(() => setPhase("playing"), INSERT_MS + REWIND_MS));
  };

  // A tape handed in from the corkboard starts its insert on mount.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !initial) return;
    started.current = true;
    award();
    sound.play("cassette-in");
    if (still) {
      timers.current.push(window.setTimeout(() => setPhase("playing"), 0));
      return;
    }
    timers.current.push(window.setTimeout(() => setPhase("rewind"), INSERT_MS));
    timers.current.push(window.setTimeout(() => setPhase("playing"), INSERT_MS + REWIND_MS));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const command = (func: "playVideo" | "pauseVideo" | "seekTo", args: unknown[] = []) => {
    frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), PLAYER_ORIGIN);
  };

  const toggle = () => {
    if (phase === "playing") {
      command("pauseVideo");
      setPhase("paused");
    } else if (phase === "paused") {
      command("playVideo");
      setPhase("playing");
    }
  };

  const rewind = () => {
    if (phase !== "playing" && phase !== "paused") return;
    command("seekTo", [0, true]);
    command("playVideo");
    setPhase("playing");
  };

  const eject = () => {
    sound.play("eject");
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setLoaded(null);
    setPhase("idle");
  };

  const insertHeld = () => {
    if (!held) return;
    const video = held;
    setHeld(null);
    run(video);
  };

  const overDeck = (x: number, y: number) => {
    const box = deckRef.current?.getBoundingClientRect();
    if (!box) return false;
    const slack = 16;
    return x >= box.left - slack && x <= box.right + slack && y >= box.top - slack && y <= box.bottom + slack;
  };

  const onHandDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { x: event.clientX, y: event.clientY, moved: false };
  };

  const onHandMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = press.current;
    if (!start) return;
    if (!start.moved && Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_SLOP) return;
    start.moved = true;
    setDrag({ x: event.clientX, y: event.clientY, over: overDeck(event.clientX, event.clientY) });
  };

  const onHandUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = press.current;
    press.current = null;
    if (!start) return;
    if (start.moved) {
      const drop = overDeck(event.clientX, event.clientY);
      setDrag(null);
      if (drop) insertHeld();
      return;
    }
    // Not a drag: a quick second tap on the cassette puts it in the deck.
    const now = performance.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      insertHeld();
    } else {
      lastTap.current = now;
    }
  };

  const onHandCancel = () => {
    press.current = null;
    setDrag(null);
  };

  /** Enter or Space on the cassette (a click with no pointer) inserts it. */
  const onHandKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      insertHeld();
    }
  };

  const showing = phase === "playing" || phase === "paused";
  const status = { idle: "NO TAPE", inserting: "LOADING", rewind: "REWIND", playing: "PLAYING", paused: "PAUSED" }[phase];

  return (
    <div className="panel-backdrop" onClick={onClose}>
      <section className="deck-panel" role="dialog" aria-modal="true" aria-label="The tape deck" onClick={(event) => event.stopPropagation()}>
        <header className="deck-head">
          <h2>The tape deck</h2>
          <button type="button" className="panel-close" onClick={onClose} autoFocus>
            Close <kbd>Esc</kbd>
          </button>
        </header>

        <div className="deck-layout">
          <div className="pc">
            <div className="pc-sticker" aria-hidden="true">
              <span>The Platform</span>
              <strong>REWIND.</strong>
            </div>
            <div className="pc-bezel">
              <div className="pc-screen">
                {loaded && showing && (
                  <iframe
                    ref={frameRef}
                    key={loaded.videoId}
                    src={`${PLAYER_ORIGIN}/embed/${loaded.videoId}?autoplay=1&rel=0&playsinline=1&enablejsapi=1`}
                    title={loaded.title}
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                )}
                <div className={`crt${showing ? " is-playing" : ""}`}>
                  <div className="crt-top">
                    <span className={`crt-pill crt-${phase}`}>
                      <i aria-hidden="true" /> {status}
                    </span>
                    {loaded && (
                      <span className="crt-title">
                        {loaded.guest}
                        <span> · {SHOW_LABELS[loaded.show]}</span>
                      </span>
                    )}
                  </div>
                  {!showing && (
                    <div className="crt-center">
                      <span className={`crt-ring${phase === "rewind" ? " is-rewind" : ""}`} aria-hidden="true">
                        {phase === "rewind" ? "◀◀" : phase === "inserting" ? "⏏" : "▶"}
                      </span>
                      <p className="crt-big">{phase === "idle" ? "Insert a tape" : phase === "inserting" ? "Reading tape" : "Rewinding"}</p>
                      <p className="crt-small">{phase === "idle" ? "Take a tape from the shelf, then double-click it or drag it here." : loaded?.title}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div ref={deckRef} className={`deck${drag?.over ? " is-over" : ""}${held ? " is-ready" : ""}`}>
              <div className="deck-row">
                <span>Tape deck</span>
                <span className={`deck-status deck-status-${phase}`}>{loaded ? status : "Empty"}</span>
              </div>
              <div className="deck-slot">
                <span className="deck-mouth" />
                {loaded && phase === "inserting" && (
                  <span className="deck-insert">
                    <Cassette video={loaded} />
                  </span>
                )}
              </div>
              <div className="deck-display" role="status">
                <span className={`deck-reels${phase === "playing" || phase === "rewind" ? " is-spinning" : ""}${phase === "rewind" ? " is-rewind" : ""}`} aria-hidden="true">
                  <i />
                  <i />
                </span>
                {loaded ? loaded.guest : "— no tape —"}
              </div>
              <div className="deck-buttons">
                <button type="button" onClick={rewind} disabled={!showing} aria-label="Rewind to the start">
                  ◀◀
                </button>
                <button type="button" onClick={toggle} disabled={!showing} aria-label={phase === "playing" ? "Pause" : "Play"}>
                  {phase === "playing" ? "❚❚" : "▶"}
                </button>
                <button type="button" onClick={eject} disabled={!loaded} aria-label="Eject">
                  ⏏
                </button>
              </div>
            </div>
          </div>

          <div className="shelf">
            <div className={`hand${held ? " has-tape" : ""}`}>
              <p className="hand-label">In hand</p>
              <div className="hand-slot">
                {held ? (
                  <button
                    type="button"
                    key={held.videoId}
                    className={`hand-tape${drag ? " is-dragging" : ""}`}
                    onPointerDown={onHandDown}
                    onPointerMove={onHandMove}
                    onPointerUp={onHandUp}
                    onPointerCancel={onHandCancel}
                    onKeyDown={onHandKey}
                    onClick={(event) => event.preventDefault()}
                    aria-label={`${held.guest} tape, in hand. Press Enter to put it in the deck, or drag it there.`}
                  >
                    <Cassette video={held} />
                  </button>
                ) : (
                  <span className="hand-empty">Click a tape on the shelf to take it</span>
                )}
              </div>
              <p className="hand-hint">
                {held ? (
                  <>
                    Double-click to insert, or drag it into the deck.{" "}
                    <button type="button" className="hand-back" onClick={() => setHeld(null)}>
                      Put back
                    </button>
                  </>
                ) : (
                  "Then double-click it, or drag it into the deck."
                )}
              </p>
            </div>
            <div className="shelf-box">
              <p className="shelf-title">The shelf · {tapes.length} tapes</p>
              <ul className="shelf-row" aria-label="Tapes">
                {tapes.map((video, index) => (
                  <Spine key={video.videoId} video={video} index={index} gone={held?.videoId === video.videoId || loaded?.videoId === video.videoId} onTake={setHeld} />
                ))}
              </ul>
            </div>
          </div>
        </div>
        <p className="panel-fine deck-fine">
          Real interviews from <a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noreferrer">The Platform Rewind on YouTube</a>.
        </p>
      </section>
      {drag && held && typeof document !== "undefined"
        ? createPortal(
            <span className="cassette-ghost" style={{ left: drag.x, top: drag.y }}>
              <Cassette video={held} />
            </span>,
            document.body,
          )
        : null}
    </div>
  );
}
