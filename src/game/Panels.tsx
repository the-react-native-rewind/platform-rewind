"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { signup } from "@/game/api";
import { updateGame, useGame } from "@/game/store";
import type { InteractableId } from "@/game/room";
import { partnerCabinets } from "@/data/partnerCabinets";
import { artifacts, catTagLine, LOG_002_LINES, LOG_004_LINES, LOG_005_LINES } from "@/data/archive";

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
  seam: {
    title: "The unfinished wall",
    lines: [
      "Your hand goes through it. Behind the concrete there is only grid, the same green lines that hold up the room above.",
      "Somebody stopped rendering here. Whoever it was left in a hurry, or ran out of budget.",
    ],
  },
  hole: {
    title: "A hole in the floor",
    lines: [
      "Colours you have no name for turn slowly down there, one ring after another. Sparks come up and go out before they reach your hands.",
      "Whatever is under here has not been rendered yet. It looks like it is waiting for something.",
    ],
  },
  vent: {
    title: "A ventilation panel",
    lines: [
      "A metal grille high on the wall, held on by four screws. Too high to reach from the floor.",
      "Something solid to stand on, right underneath it, would help.",
    ],
  },
  window: {
    title: "The window",
    lines: [
      "One flat, deep blue, and not a cloud in it. None of this sky is real.",
      "Now and then it hiccups, and the picture tears for a second. The ship behind the Moon never does. It just watches.",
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
  plaque: {
    title: "A brass plaque",
    lines: [
      "THE BRIDGE, 2015–2024. IT BATCHED. IT WAITED. IT MEANT WELL.",
      "Under it, in smaller letters: EVERY WORD BETWEEN THE TWO WORLDS CROSSED HERE, IN ORDER, EVENTUALLY.",
      "The planks under your feet answer your steps a beat late. The plaque does not apologise for this.",
    ],
  },
  stones: {
    title: "Two stones in the garden",
    lines: [
      "The tall stone: A MIGRATION, 2016–2018. SUNSET, NOT FORGOTTEN.",
      "The small stone beside it: BSD+PATENTS, 2017–2018.",
      "The dates on the tall stone look re-carved. Depending on who tells the story, they move.",
    ],
  },
  inscription: {
    title: "A wall inscription",
    lines: [
      "0.76. THE BRIDGE IS GONE. WE KEPT A PICTURE.",
      "Beside the words hangs a small framed photograph of a rope bridge. The frame is perfectly level.",
      "Nothing on this floor dissolves. After the rest of the building, that is the strangest thing in it.",
    ],
  },
};

/** What you see of Pixel when he has run into the scene behind an exit. */
export const CAT_IN_PORTAL = "Two green eyes blink up at you from between the turning rings. Pixel is down there, quite calm, washing a paw. He will come back up when he is ready.";
export const CAT_IN_DUCT = "Pixel is already in here, a little way ahead. He looks back at you over his shoulder, tail up, and waits.";

export function DialogPanel({ id, onClose, catPlace = "room" }: { id: InteractableId; onClose: () => void; catPlace?: string }) {
  const dialog = dialogs[id];
  if (!dialog) return null;
  return (
    <Frame title={dialog.title} tone="room" onClose={onClose}>
      {dialog.lines.map((line) => (
        <p key={line} className="panel-text">
          {line}
        </p>
      ))}
      {id === "hole" && catPlace === "portal" && <p className="panel-text panel-cat">{CAT_IN_PORTAL}</p>}
    </Frame>
  );
}

// ---------------------------------------------------------------- out through the vent

/** A short pixel scene: the duct, seen from inside, and the cadet's back crawling away down it. */
function DuctScene({ cat = false }: { cat?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.fillStyle = "#05070d";
    g.fillRect(0, 0, 96, 40);
    // Square rings of duct, getting smaller and darker towards the far end.
    for (let i = 0; i < 6; i++) {
      const inset = i * 6;
      g.fillStyle = i % 2 ? "#0e1626" : "#141e33";
      g.fillRect(inset, inset * 0.45, 96 - inset * 2, 40 - inset * 0.9);
    }
    g.fillStyle = "#05070d";
    g.fillRect(30, 12, 36, 16);
    g.fillStyle = "#1a2a44";
    g.fillRect(44, 18, 8, 4);
    // The cadet from behind: hood, head, hoodie, boots.
    g.fillStyle = "#3a2a22";
    g.fillRect(41, 24, 14, 5);
    g.fillStyle = "#e8743b";
    g.fillRect(39, 28, 18, 9);
    g.fillStyle = "#b9561f";
    g.fillRect(39, 34, 18, 3);
    g.fillStyle = "#1b1428";
    g.fillRect(41, 37, 5, 3);
    g.fillRect(50, 37, 5, 3);
    if (cat) {
      // Pixel, further down the duct, looking back: a small gray cat with green eyes.
      g.fillStyle = "#8b90a0";
      g.fillRect(52, 15, 9, 5);
      g.fillRect(58, 12, 5, 5);
      g.fillRect(58, 11, 1, 1);
      g.fillRect(62, 11, 1, 1);
      g.fillRect(50, 12, 1, 4);
      g.fillStyle = "#5dff8a";
      g.fillRect(59, 14, 1, 1);
      g.fillRect(61, 14, 1, 1);
    }
  }, [cat]);
  return <canvas ref={ref} width={96} height={40} className="duct-scene" role="img" aria-label={cat ? "The cadet crawling down a narrow metal duct, with Pixel the cat a little way ahead" : "The cadet crawling away down a narrow metal duct"} />;
}

// ---------------------------------------------------------------- Pixel

/** `reads` counts how often the tag has been read this visit; the caller keeps the count. */
export function CatPanel({ reads, onClose }: { reads: number; onClose: () => void }) {
  return (
    <Frame title="Pixel" tone="room" onClose={onClose}>
      <p className="panel-text">Pixel opens one green eye and purrs at a frequency your phone cannot record.</p>
      <p className="panel-text">{catTagLine(reads)}</p>
    </Frame>
  );
}

// ---------------------------------------------------------------- the hole and LOG 005

const HOLE_LINES = [
  "Colours you have no name for turn slowly down there, one ring after another. Sparks come up and go out before they reach your hands.",
  "Whatever is under here has not been rendered yet. It looks like it is waiting for something.",
];

export function HolePanel({ onClose, onKeepLog, catPlace = "room" }: { onClose: () => void; onKeepLog: (n: number) => void; catPlace?: string }) {
  const game = useGame();
  const kept = game.logs.includes(5);
  const [reading, setReading] = useState(false);

  if (reading) {
    return (
      <Frame title="LOG 005" tone="log" onClose={onClose}>
        {LOG_005_LINES.map((line) => (
          <p key={line} className="panel-text">
            {line}
          </p>
        ))}
        {kept ? (
          <p className="panel-fine">Kept. Four numbers sit between this one and LOG 000. Two of them wait on the era floors; the others are not yet rendered.</p>
        ) : (
          <button type="button" className="panel-action" onClick={() => onKeepLog(5)}>
            Keep the log
          </button>
        )}
      </Frame>
    );
  }

  return (
    <Frame title="A hole in the floor" tone="room" onClose={onClose}>
      {HOLE_LINES.map((line) => (
        <p key={line} className="panel-text">
          {line}
        </p>
      ))}
      {catPlace === "portal" && <p className="panel-text panel-cat">{CAT_IN_PORTAL}</p>}
      <p className="panel-text">{kept ? "Under the rim, the tape that held LOG 005 flaps in a draught that comes up from nowhere." : "Something pale is taped just under the rim, where the light does not reach."}</p>
      <button type="button" className="panel-action" onClick={() => setReading(true)}>
        {kept ? "Read LOG 005 again" : "Reach under the rim"}
      </button>
    </Frame>
  );
}

export function VentExitPanel({ onClose, catInDuct = false }: { onClose: () => void; catInDuct?: boolean }) {
  return (
    <Frame title="Out through the vent" tone="room" onClose={onClose}>
      <DuctScene cat={catInDuct} />
      {catInDuct && <p className="panel-text panel-cat">{CAT_IN_DUCT}</p>}
      <p className="panel-text">The grille comes off after two turns of each screw. Behind it is a narrow duct, just wide enough for you and a hoodie.</p>
      <p className="panel-text">You crawl through it on your elbows and come out the other side, out of the room. There is nothing out here yet. The way back is the way you came.</p>
      <button type="button" className="quick-submit" onClick={onClose} autoFocus>
        Crawl back into the room
      </button>
    </Frame>
  );
}

// ---------------------------------------------------------------- the floor logs

const FLOOR_LOG_LINES: Record<number, string[]> = { 2: LOG_002_LINES, 4: LOG_004_LINES };

/** A numbered log on a floor console: read it, keep it once. */
export function FloorLogPanel({ n, onClose, onKeep }: { n: number; onClose: () => void; onKeep: (n: number) => void }) {
  const game = useGame();
  const kept = game.logs.includes(n);
  const name = `LOG ${String(n).padStart(3, "0")}`;
  return (
    <Frame title={name} tone="log" onClose={onClose}>
      {(FLOOR_LOG_LINES[n] ?? []).map((line) => (
        <p key={line} className="panel-text">
          {line}
        </p>
      ))}
      {kept ? (
        <p className="panel-fine">Kept. The console keeps a copy. It seems relieved.</p>
      ) : (
        <button type="button" className="panel-action" onClick={() => onKeep(n)}>
          Keep the log
        </button>
      )}
    </Frame>
  );
}

// ---------------------------------------------------------------- the archive shelf

export function ShelfPanel({ onClose }: { onClose: () => void }) {
  const [openId, setOpenId] = useState(artifacts[0]?.id ?? null);
  const open = artifacts.find((artifact) => artifact.id === openId);
  return (
    <Frame title="The archive shelf" tone="log" onClose={onClose} wide>
      <p className="panel-text">Two planks screwed to the concrete, holding things the ship chose to keep. Under each one, a small plate engraved in the Archivist&apos;s hand.</p>
      <div className="quiz-options">
        {artifacts.map((artifact) => (
          <button type="button" key={artifact.id} className={artifact.id === openId ? "is-held" : ""} onClick={() => setOpenId(artifact.id)}>
            {artifact.name}
          </button>
        ))}
      </div>
      {open &&
        open.label.map((line) => (
          <p key={line} className="panel-text shelf-label">
            {line}
          </p>
        ))}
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
    question: "An agent wakes up in a terminal with a model and a loop. What does it still need before it can do real work?",
    options: ["A mascot", "More hype", "A goal and tools"],
    answer: 2,
    win: "The face smiles. Somewhere inside the cabinet, a relay clicks its approval.",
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
    question: "The old bridge between JavaScript and native is gone. What do the new-architecture tribes use instead?",
    options: ["A ferry", "JSI", "XML"],
    answer: 1,
    win: "The atom locks into place and spins, steady and bright. The cabinet hums, satisfied.",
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

export function MachinePanel({ id, onClose }: { id: "tar" | "trnr"; onClose: () => void }) {
  const machine = machines[id];
  const game = useGame();
  const [wrong, setWrong] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);

  const answer = (index: number) => {
    if (index === machine.answer) {
      setWrong(null);
      setSolved(true);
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
          <h3>{solved ? "Answered" : "The question"}</h3>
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

// The telescope lives in Telescope.tsx: a full-screen night sky, not a panel of dials.

// ---------------------------------------------------------------- the crate

export function CratePanel({ onClose }: { onClose: () => void }) {
  const game = useGame();
  return (
    <Frame title="The sealed crate" tone="room" onClose={onClose}>
      <p className="panel-text">Six sockets in the lid. A stencil on the side: THE BOX IS ON EARTH.</p>
      <p className="panel-text">The lid does not move. Whatever fits those sockets, it is not in this room.</p>
      {game.foundLog && <p className="panel-text crate-log">Under the six sockets sits a smaller one, scratched with a 0. It glows: you kept LOG 000.</p>}
      {game.logs.length > 0 && (
        <p className="panel-text crate-log">
          Beside it, {game.logs.length === 1 ? "another small socket, scratched" : "more small sockets, scratched"} {game.logs.join(" and ")}. The {game.logs.length === 1 ? "log hums" : "logs hum"} in your pocket, as if still counting.
        </p>
      )}
      <p className="panel-fine">The crate is waiting for something. It will not say what.</p>
    </Frame>
  );
}

// ---------------------------------------------------------------- partner cabinets

export function PartnerPanel({ id, onClose }: { id: "partner-a" | "partner-b"; onClose: () => void }) {
  const cab = partnerCabinets.find((entry) => entry.id === id);
  if (!cab) return null;
  return (
    <div className="panel-backdrop" onClick={onClose}>
      <section
        className="panel panel-partner"
        style={{ ["--partner" as string]: cab.colour }}
        role="dialog"
        aria-modal="true"
        aria-label={cab.placeholder ? "Open partner cabinet" : cab.name}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="panel-head">
          <h2>{cab.placeholder ? "Open partner slot" : cab.name}</h2>
          <button type="button" className="panel-close" onClick={onClose} autoFocus>
            Close <kbd>Esc</kbd>
          </button>
        </header>
        <div className="partner-marquee">
          {cab.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cab.logo} alt={cab.name} />
          ) : (
            <span>{cab.placeholder ? "Your logo here" : cab.name}</span>
          )}
        </div>
        <p className="panel-text">{cab.blurb}</p>
        <a className="panel-action partner-cta" href={cab.href} target={cab.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
          {cab.cta}
        </a>
        {cab.placeholder && <p className="panel-fine">Placeholder. The cabinet is waiting for a real partner.</p>}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- LOG 000

export const LOG_LINES = [
  "LOG 000. WRITTEN BEFORE THE ROOM WAS FINISHED.",
  "We built the room as a copy of a real one on Earth, so the Cadet would feel at home. We ran out of render before we reached the floor. If you are reading this, you walked under it.",
  "One more thing. The box is not empty. It is addressed. That is all we may say on this line.",
];

export function LogPanel({ onClose, onFound }: { onClose: () => void; onFound: () => void }) {
  const game = useGame();
  const first = !game.foundLog;
  return (
    <Frame title="LOG 000" tone="log" onClose={onClose}>
      {LOG_LINES.map((line) => (
        <p key={line} className="panel-text">
          {line}
        </p>
      ))}
      {first ? (
        <button type="button" className="panel-action" onClick={onFound}>
          Keep the log
        </button>
      ) : (
        <p className="panel-fine">Kept. The Archivist does not know you have it. Probably.</p>
      )}
    </Frame>
  );
}
