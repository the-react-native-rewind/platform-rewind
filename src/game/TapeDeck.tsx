"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { addShard, useGame, useReducedMotion } from "@/game/store";
import { SHOW_LABELS, visibleVideos, YOUTUBE_CHANNEL_URL, type Video } from "@/lib/videos";

type Phase = "idle" | "inserting" | "rewind" | "playing" | "paused";

const INSERT_MS = 900;
const REWIND_MS = 1300;
const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

const SHOW_CODE: Record<Video["show"], string> = { TRNR: "TRNR", TAR: "TAR", Platform: "TPR" };
/** Small, fixed variations so the tapes look placed by hand. */
const TILT = [-1.2, 0.4, 0, 1.6, -0.6, 0.2, 2.4, -0.8];

function Spine({ video, index, active, onPick }: { video: Video; index: number; active: boolean; onPick: (video: Video) => void }) {
  const onDragStart = (event: DragEvent<HTMLButtonElement>) => {
    event.dataTransfer.setData("text/plain", video.videoId);
    event.dataTransfer.effectAllowed = "move";
  };
  return (
    <li className={`spine-slot${active ? " is-out" : ""}`} style={{ ["--tilt" as string]: `${TILT[index % TILT.length]}deg` }}>
      <button
        type="button"
        className={`spine spine-${SHOW_CODE[video.show].toLowerCase()}`}
        onClick={() => onPick(video)}
        draggable
        onDragStart={onDragStart}
        aria-label={`Play the ${video.guest} tape${video.detail ? `: ${video.detail}` : ""}`}
        disabled={active}
      >
        <span className="spine-cap">{SHOW_CODE[video.show]}</span>
        <span className="spine-name">{video.guest}</span>
        {video.detail && <span className="spine-detail">{video.detail}</span>}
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
 * shelf of spines. Hover a spine and it slides out; click it (or drag it onto the deck) and the
 * cassette slides flat into the slot, rewinds, and plays on the screen.
 */
export function TapeDeck({ onClose, onShard, startWith }: { onClose: () => void; onShard: (n: number) => void; startWith?: string | null }) {
  const tapes = visibleVideos();
  const game = useGame();
  const initial = startWith ? (tapes.find((video) => video.videoId === startWith) ?? null) : null;
  const [loaded, setLoaded] = useState<Video | null>(initial);
  const [phase, setPhase] = useState<Phase>(initial ? "inserting" : "idle");
  const [dragOver, setDragOver] = useState(false);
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
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setLoaded(null);
    setPhase("idle");
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const id = event.dataTransfer.getData("text/plain");
    const video = tapes.find((item) => item.videoId === id);
    if (video) run(video);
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
                      <p className="crt-small">{phase === "idle" ? "Pick a tape from the shelf, or drag it into the deck." : loaded?.title}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div
              className={`deck${dragOver ? " is-over" : ""}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
            >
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
            <p className="shelf-hint">Hover a tape to pull it out</p>
            <div className="shelf-box">
              <p className="shelf-title">The shelf · {tapes.length} tapes</p>
              <ul className="shelf-row" aria-label="Tapes">
                {tapes.map((video, index) => (
                  <Spine key={video.videoId} video={video} index={index} active={loaded?.videoId === video.videoId} onPick={run} />
                ))}
              </ul>
            </div>
          </div>
        </div>
        <p className="panel-fine deck-fine">
          Real interviews from <a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noreferrer">The Platform Rewind on YouTube</a>.
        </p>
      </section>
    </div>
  );
}
