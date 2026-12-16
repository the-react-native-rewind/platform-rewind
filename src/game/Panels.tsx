"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { signup } from "@/game/api";
import { addShard, updateGame, useGame } from "@/game/store";
import type { InteractableId } from "@/game/room";
import { partnerCabinets } from "@/data/partnerCabinets";
import { artifacts, catTagLine, LOG_005_LINES } from "@/data/archive";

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
  seam: {
    title: "The unfinished wall",
    lines: [
      "Your hand goes through it. Behind the concrete there is only grid, the same green lines that hold up the room above.",
      "Somebody stopped rendering here. Whoever it was left in a hurry, or ran out of budget.",
    ],
  },
  window: {
    title: "The window",
    lines: [
      "One flat, deep blue, and not a cloud in it. None of this sky is real.",
      "Now and then it hiccups, and the picture tears for a second. The ship behind the Moon never does. It just watches.",
    ],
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

export function HolePanel({ onClose, onKeepLog }: { onClose: () => void; onKeepLog: (n: number) => void }) {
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
          <p className="panel-fine">Kept. Four numbers sit between this one and LOG 000. None of them have been rendered yet.</p>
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
      <p className="panel-text">{kept ? "Under the rim, the tape that held LOG 005 flaps in a draught that comes up from nowhere." : "Something pale is taped just under the rim, where the light does not reach."}</p>
      <button type="button" className="panel-action" onClick={() => setReading(true)}>
        {kept ? "Read LOG 005 again" : "Reach under the rim"}
      </button>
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
      "A line of small print under the screen: ISSUE NINE WARNED YOU ABOUT QUANTUM MACHINES. THE RIG BEHIND YOU IS ONE. ISSUE NINE WAS CORRECT.",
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
      {game.foundLog && <p className="panel-text crate-log">Under the six sockets sits a smaller one, scratched with a 0. It glows: you kept LOG 000.</p>}
      {game.logs.includes(5) && <p className="panel-text crate-log">Beside it, another small socket scratched with a 5. LOG 005 hums in your pocket, as if it were still counting.</p>}
      <p className="panel-fine">When all six are in, the crate asks where to send what is inside.</p>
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
  "The Rewind Key was cut into six shards so no single signal could open the box. Five of them can be found up there. The sixth is carried by hand.",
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
