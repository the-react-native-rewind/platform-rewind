"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { signup } from "@/game/api";
import { addShard, updateGame, useGame } from "@/game/store";
import type { InteractableId } from "@/game/room";
import { SHOW_LABELS, videos, YOUTUBE_CHANNEL_URL, type Video } from "@/lib/videos";

export const SHARDS = [
  { n: 1, name: "Signal", where: "Link with the Mothership at the quantum rig." },
  { n: 2, name: "Tape", where: "Play a tape on the VCR." },
  { n: 3, name: "Agent", where: "Answer The Agentic Rewind machine." },
  { n: 4, name: "Bridge", where: "Answer The React Native Rewind machine." },
  { n: 5, name: "Star", where: "Find the coordinates and use the telescope." },
  { n: 6, name: "Liaison", where: "Never sent by wire. Franz or Luke hand it over in person." },
] as const;

function Frame({ title, tone, onClose, children, wide }: { title: string; tone: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="panel-backdrop" onClick={onClose}>
      <section
        className={`panel panel-${tone}${wide ? " panel-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="panel-head">
          <h2>{title}</h2>
          <button type="button" className="panel-close" onClick={onClose} autoFocus>
            Close <kbd>Esc</kbd>
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- small dialogs

const dialogs: Partial<Record<InteractableId, { title: string; lines: string[] }>> = {
  corkboard: {
    title: "The corkboard",
    lines: [
      "The Liaisons' signal log. A photo of two humans at a conference, a star map with one spot circled in red, and a sticky note that says SHIP.",
      "A note pinned dead centre says 4. Someone underlined it twice.",
    ],
  },
  cat: {
    title: "Pixel",
    lines: ["Pixel opens one green eye and purrs at a frequency your phone cannot record.", "The tag on the collar reads 7."],
  },
  plant: {
    title: "The plant",
    lines: ["An Earth plant. Every leaf leans toward the window, as if it knows where the ship is parked.", "Someone painted a 2 on the pot."],
  },
};

export function DialogPanel({ id, onClose }: { id: InteractableId; onClose: () => void }) {
  const dialog = dialogs[id];
  if (!dialog) return null;
  return (
    <Frame title={dialog.title} tone="room" onClose={onClose}>
      {dialog.lines.map((line) => (
        <p key={line} className="panel-text">
          {line}
        </p>
      ))}
    </Frame>
  );
}

// ---------------------------------------------------------------- the VCR

const tapes = videos.filter((video) => !video.hidden);

const tapeTone: Record<Video["show"], string> = { TRNR: "trnr", TAR: "tar", Platform: "platform" };

export function VcrPanel({ onClose, onShard }: { onClose: () => void; onShard: (n: number) => void }) {
  const [playing, setPlaying] = useState<Video | null>(null);
  const game = useGame();

  const play = (video: Video) => {
    setPlaying(video);
    if (!game.shards.includes(2)) {
      addShard(2);
      onShard(2);
    }
  };

  return (
    <Frame title="The tape deck" tone="vcr" onClose={onClose} wide>
      <div className="vcr">
        <div className="vcr-tv">
          <div className="vcr-screen">
            {playing ? (
              <iframe
                key={playing.videoId}
                src={`https://www.youtube-nocookie.com/embed/${playing.videoId}?autoplay=1&rel=0&playsinline=1`}
                title={playing.title}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <p className="vcr-idle">Pick a tape. The Mothership learns faster from human voices.</p>
            )}
          </div>
          <p className="vcr-now">{playing ? `Now playing: ${playing.guest}` : "No tape"}</p>
        </div>
        <ul className="vcr-tapes" aria-label="Tapes">
          {tapes.map((video) => (
            <li key={video.videoId}>
              <button
                type="button"
                className={`tape tape-${tapeTone[video.show]}${playing?.videoId === video.videoId ? " is-playing" : ""}`}
                onClick={() => play(video)}
                aria-pressed={playing?.videoId === video.videoId}
              >
                <span className="tape-reels" aria-hidden="true">
                  <span />
                  <span />
                </span>
                <span className="tape-label">
                  <strong>{video.guest}</strong>
                  <span>{video.detail ?? SHOW_LABELS[video.show]}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="panel-fine">
        Real interviews from <a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noreferrer">The Platform Rewind on YouTube</a>.
      </p>
    </Frame>
  );
}

// ---------------------------------------------------------------- the two machines

const machines = {
  tar: {
    title: "The Agentic Rewind",
    tone: "tar",
    list: "agentic",
    href: "https://theagenticrewind.com",
    site: "theagenticrewind.com",
    lore: [
      "We test the AI hype so you only get what actually ships.",
      "The cabinet hums. A small face on the screen studies you, then asks its one question.",
    ],
    shard: 3,
    question: "An agent wakes up in a terminal with a model and a loop. What does it still need before it can do real work?",
    options: ["A mascot", "More hype", "A goal and tools"],
    answer: 2,
    win: "The face smiles. A lime shard drops into the coin tray.",
  },
  trnr: {
    title: "The React Native Rewind",
    tone: "trnr",
    list: "react-native",
    href: "https://thereactnativerewind.com",
    site: "thereactnativerewind.com",
    lore: [
      "The weekly React Native newsletter that doesn't suck.",
      "The atom on the screen spins faster as you lean in. A question scrolls up.",
    ],
    shard: 4,
    question: "The old bridge between JavaScript and native is gone. What do the new-architecture tribes use instead?",
    options: ["A ferry", "JSI", "XML"],
    answer: 1,
    win: "The atom locks into place. A cream shard slides out of the coin door.",
  },
} as const;

function MiniSignup({ list, name }: { list: string; name: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "sending" | "done" | "error"; text: string }>({ kind: "idle", text: "" });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setState({ kind: "sending", text: "" });
    const result = await signup(email, [list], "");
    if (!result.ok) {
      setState({ kind: "error", text: result.error });
      return;
    }
    updateGame((game) => ({
      ...game,
      access: game.access ?? result.access,
      lists: Array.from(new Set([...game.lists, ...result.lists])),
      source: game.source ?? "site",
      signedUp: true,
    }));
    setState({ kind: "done", text: result.lines.join(" ") });
  }

  if (state.kind === "done") return <p className="panel-text">{state.text}</p>;
  return (
    <form className="mini-signup" onSubmit={submit}>
      <label>
        <span>Tune in to {name}</span>
        <input type="email" required autoComplete="email" placeholder="you@earth.dev" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <button type="submit" disabled={state.kind === "sending"}>
        {state.kind === "sending" ? "Sending" : "Subscribe"}
      </button>
      {state.kind === "error" && <p className="panel-error">{state.text}</p>}
    </form>
  );
}

export function MachinePanel({ id, onClose, onShard }: { id: "tar" | "trnr"; onClose: () => void; onShard: (n: number) => void }) {
  const machine = machines[id];
  const game = useGame();
  const [wrong, setWrong] = useState<number | null>(null);
  const solved = game.shards.includes(machine.shard);

  const answer = (index: number) => {
    if (index === machine.answer) {
      setWrong(null);
      addShard(machine.shard);
      onShard(machine.shard);
    } else {
      setWrong(index);
    }
  };

  return (
    <Frame title={machine.title} tone={machine.tone} onClose={onClose} wide>
      <div className="machine">
        <div className="machine-lore">
          {machine.lore.map((line) => (
            <p key={line} className="panel-text">
              {line}
            </p>
          ))}
          <a className="machine-link" href={machine.href} target="_blank" rel="noreferrer">
            Read it at {machine.site}
          </a>
          {game.lists.includes(machine.list) ? (
            <p className="panel-fine">You are tuned in to this signal.</p>
          ) : (
            <MiniSignup list={machine.list} name={machine.title} />
          )}
        </div>
        <div className="machine-quiz">
          <h3>{solved ? "Shard received" : "The question"}</h3>
          {solved ? (
            <p className="panel-text">{machine.win}</p>
          ) : (
            <>
              <p className="panel-text">{machine.question}</p>
              <div className="quiz-options">
                {machine.options.map((option, index) => (
                  <button type="button" key={option} className={wrong === index ? "is-wrong" : ""} onClick={() => answer(index)}>
                    {option}
                  </button>
                ))}
              </div>
              {wrong !== null && <p className="panel-error">The cabinet buzzes. Not that one.</p>}
            </>
          )}
        </div>
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- telescope

const DIALS = [
  { key: "cat", label: "Collar" },
  { key: "plant", label: "Pot" },
  { key: "board", label: "Board" },
] as const;

export function TelescopePanel({ onClose, onShard }: { onClose: () => void; onShard: (n: number) => void }) {
  const game = useGame();
  const [digits, setDigits] = useState([0, 0, 0]);
  const [miss, setMiss] = useState(false);
  const solved = game.shards.includes(5);

  const turn = (i: number, by: number) => {
    setMiss(false);
    setDigits((current) => current.map((value, j) => (j === i ? (value + by + 10) % 10 : value)));
  };

  const focus = (event: FormEvent) => {
    event.preventDefault();
    if (digits.join("") === "724") {
      addShard(5);
      onShard(5);
    } else {
      setMiss(true);
    }
  };

  return (
    <Frame title="The telescope" tone="room" onClose={onClose}>
      {solved ? (
        <p className="panel-text">The lens finds a spot just behind the Moon. Something up there blinks green, three times. Shard 5 is yours.</p>
      ) : (
        <form onSubmit={focus}>
          <p className="panel-text">Three brass dials. Someone scratched a word under each one.</p>
          <div className="dials">
            {DIALS.map((dial, i) => (
              <div key={dial.key} className="dial">
                <button type="button" onClick={() => turn(i, 1)} aria-label={`${dial.label} up`}>
                  +
                </button>
                <output aria-label={dial.label}>{digits[i]}</output>
                <button type="button" onClick={() => turn(i, -1)} aria-label={`${dial.label} down`}>
                  −
                </button>
                <span>{dial.label}</span>
              </div>
            ))}
          </div>
          <button type="submit" className="panel-action">
            Focus
          </button>
          {miss && <p className="panel-error">Only stars. Those are not the coordinates.</p>}
        </form>
      )}
    </Frame>
  );
}

// ---------------------------------------------------------------- the crate

export function CratePanel({ onClose }: { onClose: () => void }) {
  const game = useGame();
  return (
    <Frame title="The sealed crate" tone="room" onClose={onClose} wide>
      <p className="panel-text">
        Six sockets in the lid. A stencil on the side: THE BOX IS ON EARTH. You hold {game.shards.length} of 6 shards.
      </p>
      <ul className="shards">
        {SHARDS.map((shard) => {
          const held = game.shards.includes(shard.n);
          return (
            <li key={shard.n} className={held ? "is-held" : ""}>
              <span className="shard-gem" aria-hidden="true" />
              <span>
                <strong>
                  {shard.name}
                  {held ? " · held" : ""}
                </strong>
                <span>{shard.where}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="panel-fine">When all six are in, the crate asks where to send what is inside.</p>
    </Frame>
  );
}
