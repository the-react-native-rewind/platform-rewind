"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import {
  boardEvents,
  boardNotes,
  boardPartners,
  boardPhotos,
  centrepiece,
  eventWhen,
  splitEvents,
  PARTNER_MAILTO,
  type BoardEvent,
  type BoardNote,
  type BoardPhoto,
} from "@/data/board";
import { featuredVideo, SHOW_LABELS, thumbnailUrl, YOUTUBE_CHANNEL_URL } from "@/lib/videos";

type Line = { x1: number; y1: number; x2: number; y2: number };

/** Pairs of pins joined by red string. */
const STRINGS: [string, string][] = [
  ["centre", "latest"],
  ["centre", "note-four"],
  ["photo-jsnation", "latest"],
  ["photo-summit", "events-past"],
  ["photo-studio", "note-heaven"],
  ["events-next", "events-past"],
];

function Pinned({ id, tilt, className, children, style }: { id: string; tilt: number; className: string; children: ReactNode; style?: CSSProperties }) {
  return (
    <div className={`pinned ${className}`} data-pin={id} style={{ ["--tilt" as string]: `${tilt}deg`, ...style }}>
      <span className="pin" aria-hidden="true" />
      {children}
    </div>
  );
}

function Polaroid({ photo, tilt, id }: { photo: BoardPhoto; tilt: number; id: string }) {
  return (
    <Pinned id={id} tilt={tilt} className={`polaroid board-${id}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.src} alt={photo.alt} loading="lazy" />
      <p className="polaroid-caption">{photo.caption}</p>
    </Pinned>
  );
}

function Doodle({ kind }: { kind: NonNullable<BoardNote["doodle"]> }) {
  // Tiny pixel doodles, drawn as 1-unit squares on an 12x8 grid.
  const art: Record<string, string[]> = {
    ufo: ["....####....", "...#....#...", ".##########.", "#.#.#..#.#.#", ".##########.", "...#.##.#...", "..#......#..", "............"],
    cat: ["#.....#.....", "##...##.....", "#######.....", "#.#.#.#...#.", "#######..##.", ".#####...#..", ".#####.###..", ".#.#.#......"],
    cassette: ["############", "#..........#", "#.##....##.#", "#.##....##.#", "#..........#", "#..######..#", "############", "............"],
    moon: ["...####.....", "..##..##....", ".#...#.##...", ".#......#.#.", ".#..#...#...", "..##..##..#.", "...####.....", ".#.......#.."],
  };
  const rows = art[kind] ?? [];
  return (
    <svg className="doodle" viewBox="0 0 12 8" aria-hidden="true" shapeRendering="crispEdges">
      {rows.flatMap((row, y) => row.split("").map((cell, x) => (cell === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  );
}

function EventCard({ title, events, id, tilt, empty }: { title: string; events: BoardEvent[]; id: string; tilt: number; empty: string }) {
  return (
    <Pinned id={id} tilt={tilt} className={`index-card board-${id}`}>
      <h3>{title}</h3>
      {events.length === 0 ? (
        <p className="card-empty">{empty}</p>
      ) : (
        <ul>
          {events.map((event) => (
            <li key={event.id}>
              <strong>
                {event.name} <span>· {event.city}</span>
              </strong>
              <span className="card-when">{eventWhen(event)}</span>
              {event.note && <span className="card-note">{event.note}</span>}
              {event.href && (
                <a href={event.href} target="_blank" rel="noreferrer">
                  Details
                </a>
              )}
              {event.todo && <span className="card-todo">To pin: {event.todo.toLowerCase()}</span>}
            </li>
          ))}
        </ul>
      )}
    </Pinned>
  );
}

/** Today in YYYY-MM-DD, read once on the client. */
function useToday(): string {
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  return today;
}

/** Measures the pins after layout and on resize, and returns the string lines between them. */
function useStrings(ref: RefObject<HTMLDivElement | null>): { lines: Line[]; w: number; h: number } {
  const [state, setState] = useState<{ lines: Line[]; w: number; h: number }>({ lines: [], w: 0, h: 0 });
  const measure = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    measure.current = () => {
      const root = ref.current;
      if (!root) return;
      const box = root.getBoundingClientRect();
      const pinAt = (id: string) => {
        const pin = root.querySelector(`[data-pin="${id}"] .pin`);
        if (!pin) return null;
        const r = pin.getBoundingClientRect();
        return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
      };
      const lines: Line[] = [];
      for (const [a, b] of STRINGS) {
        const p = pinAt(a);
        const q = pinAt(b);
        if (p && q) lines.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y });
      }
      setState({ lines, w: box.width, h: root.scrollHeight });
    };
  });
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const observer = new ResizeObserver(() => measure.current());
    observer.observe(root);
    const images = Array.from(root.querySelectorAll("img"));
    const onLoad = () => measure.current();
    images.forEach((image) => image.addEventListener("load", onLoad));
    return () => {
      observer.disconnect();
      images.forEach((image) => image.removeEventListener("load", onLoad));
    };
  }, [ref]);
  return state;
}

/**
 * The corkboard, full screen. Everything on it comes from src/data/board.ts, except the latest
 * tape, which is read from the interviews list so it changes when a new video goes up.
 */
export function Corkboard({ onLeave, onPlayTape }: { onLeave: () => void; onPlayTape: (videoId: string) => void }) {
  const today = useToday();
  const { upcoming, past } = splitEvents(boardEvents, today);
  const latest = featuredVideo();
  const gridRef = useRef<HTMLDivElement>(null);
  const strings = useStrings(gridRef);
  const notes = Object.fromEntries(boardNotes.map((note) => [note.id, note]));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onLeave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onLeave]);

  const note = (id: string, tilt: number) => {
    const item = notes[id];
    if (!item) return null;
    return (
      <Pinned key={id} id={`note-${id}`} tilt={tilt} className={`sticky sticky-${item.colour} board-note-${id}`}>
        <p>{item.text}</p>
        {item.doodle && <Doodle kind={item.doodle} />}
      </Pinned>
    );
  };

  return (
    <section className="board" role="dialog" aria-modal="true" aria-label="The corkboard">
      <header className="board-head">
        <h2>The corkboard</h2>
        <p>Events, photos, the latest tape and the people who keep the lights on.</p>
        <button type="button" className="board-close" onClick={onLeave} autoFocus>
          Back to the room <kbd>Esc</kbd>
        </button>
      </header>
      <div className="board-scroll">
        <div className="board-grid" ref={gridRef}>
          <svg className="board-strings" width={strings.w} height={strings.h} aria-hidden="true">
            {strings.lines.map((line, i) => (
              <line key={i} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
            ))}
          </svg>

          <EventCard id="events-next" title="Coming up" events={upcoming} tilt={-2.2} empty="Next stop to be pinned." />
          <EventCard id="events-past" title="Been there" events={past} tilt={1.4} empty="Nothing yet." />

          <Pinned id="centre" tilt={-0.8} className="centrepiece board-centre">
            {centrepiece.kind === "photo" ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={centrepiece.photo.src} alt={centrepiece.photo.alt} />
                <p className="centre-headline">{centrepiece.headline}</p>
                <p className="polaroid-caption">{centrepiece.photo.caption}</p>
              </>
            ) : centrepiece.kind === "note" ? (
              <>
                <p className="centre-headline">{centrepiece.headline}</p>
                <p>{centrepiece.text}</p>
              </>
            ) : (
              <>
                <p className="centre-headline">{centrepiece.headline}</p>
                <p>{centrepiece.text}</p>
                <a href={centrepiece.href}>{centrepiece.cta}</a>
              </>
            )}
          </Pinned>

          {latest && (
            <Pinned id="latest" tilt={1.8} className="latest board-latest">
              <h3>Latest tape</h3>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbnailUrl(latest.videoId)} alt="" loading="lazy" />
              <p className="latest-title">{latest.title}</p>
              <p className="latest-meta">
                {SHOW_LABELS[latest.show]} · {latest.kind === "podcast" ? "Podcast" : "Interview"}
              </p>
              <div className="latest-actions">
                <button type="button" onClick={() => onPlayTape(latest.videoId)}>
                  Play it on the deck
                </button>
                <a href={`https://www.youtube.com/watch?v=${latest.videoId}`} target="_blank" rel="noreferrer">
                  YouTube
                </a>
              </div>
            </Pinned>
          )}

          {boardPhotos.map((photo, i) => (
            <Polaroid key={photo.id} id={`photo-${photo.id}`} photo={photo} tilt={[3.2, -1.8, -2.6, 4.4][i] ?? 0} />
          ))}

          {note("ship", -4)}
          {note("four", 3)}
          {note("cat", 5)}
          {note("heaven", -3)}
          {note("moon", 2)}
          {note("tribes", -2.4)}
          {note("write", 3.6)}
          {note("directory", -1.8)}

          <Pinned id="partners" tilt={-0.6} className="partners board-partners">
            <h3>Partners</h3>
            <p className="partners-intro">The people and events that keep the Rewind on air get a special spot.</p>
            <ul>
              {boardPartners.map((partner) => (
                <li key={partner.id} className={partner.placeholder ? "is-open" : ""}>
                  {partner.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={partner.logo} alt={partner.name} />
                  ) : (
                    <span>{partner.placeholder ? "Open slot" : partner.name}</span>
                  )}
                </li>
              ))}
            </ul>
            <a href={PARTNER_MAILTO}>Partner with us</a>
          </Pinned>
        </div>
        <p className="board-foot">
          More tapes on <a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noreferrer">The Platform Rewind on YouTube</a>.
        </p>
      </div>
    </section>
  );
}
