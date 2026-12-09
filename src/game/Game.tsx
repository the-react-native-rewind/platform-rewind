"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { redeemLink } from "@/game/api";
import { Engine } from "@/game/engine";
import { CratePanel, DialogPanel, MachinePanel, SHARDS, TelescopePanel, VcrPanel } from "@/game/Panels";
import { interactables, type InteractableId } from "@/game/room";
import { addShard, readGame, updateGame, useGame, useReducedMotion } from "@/game/store";
import { Terminal } from "@/game/Terminal";

type Phase = "boot" | "intro" | "zoom-in" | "terminal" | "zoom-out" | "room";
type Panel = Exclude<InteractableId, "rig">;

const SOURCE_NAMES = { trnr: "The React Native Rewind", tar: "The Agentic Rewind" } as const;

/** Reads `#rw=<token>` (or a legacy `?rw=`), then removes it from the address bar. */
function takeLinkToken(): string | null {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(window.location.search);
  const token = hash.get("rw") ?? query.get("rw");
  if (token) {
    query.delete("rw");
    const search = query.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
  }
  return token;
}

export function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [phase, setPhase] = useState<Phase>("boot");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [near, setNear] = useState<InteractableId | null>(null);
  const [toast, setToast] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const game = useGame();
  const still = useReducedMotion();
  const linked = Boolean(game.access);

  const showShard = useCallback((shard: number) => {
    setToast(shard);
    window.setTimeout(() => setToast((current) => (current === shard ? null : current)), 2800);
  }, []);

  const openTerminal = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode("frozen");
    setPanel(null);
    setPhase("zoom-in");
    engine.zoomTo("in");
  }, []);

  const leaveTerminal = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    updateGame((state) => ({ ...state, seenIntro: true }));
    engine.placeAtRig();
    setPhase("zoom-out");
    engine.zoomTo("out");
  }, []);

  const interact = useCallback(
    (id: InteractableId) => {
      if (id === "rig") {
        openTerminal();
        return;
      }
      engineRef.current?.setMode("frozen");
      setPanel(id);
    },
    [openTerminal],
  );

  const closePanel = useCallback(() => {
    setPanel(null);
    engineRef.current?.setMode("room");
  }, []);

  const skipIntro = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.snapIn();
    setPhase("terminal");
  }, []);

  // Start the engine once, decide where the visit begins, and redeem a cross-site link.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let alive = true;
    const engine = new Engine(canvas, {
      onNear: (id) => setNear(id),
      onInteract: (id) => interact(id),
      onIntroArrive: () => {
        window.setTimeout(() => {
          if (!alive) return;
          setPhase("zoom-in");
          engine.zoomTo("in");
        }, 380);
      },
      onZoomDone: (direction) => {
        if (direction === "in") {
          setPhase("terminal");
        } else {
          setPhase("room");
          engine.setMode("room");
        }
      },
    });
    engineRef.current = engine;
    engine.promptEl = promptRef.current;
    engine.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = readGame();
    engine.shards = state.shards;
    engine.linked = Boolean(state.access);
    engine.start();

    const link = takeLinkToken();
    if (link) {
      void redeemLink(link).then((result) => {
        if (!alive) return;
        if (result.ok) {
          updateGame((current) => ({
            ...current,
            access: result.access,
            lists: Array.from(new Set([...current.lists, ...result.lists])),
            source: result.source,
          }));
          addShard(1);
          setNote(`SIGNAL RECOGNISED: ${SOURCE_NAMES[result.source].toUpperCase()}. SHARD 1 OF 6 RECEIVED.`);
        } else {
          setNote(`LINK REJECTED: ${result.error.toUpperCase()}`);
        }
      });
    }

    const frame = requestAnimationFrame(() => {
      if (!alive) return;
      if (state.seenIntro) {
        engine.placeAtRig();
        engine.setMode("room");
        setPhase("room");
      } else if (engine.reducedMotion) {
        engine.snapIn();
        setPhase("terminal");
      } else {
        engine.beginIntro();
        setPhase("intro");
      }
    });

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      engine.stop();
      engineRef.current = null;
    };
  }, [interact]);

  // Keep the engine's picture of the save in step with the store.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.shards = game.shards;
    engine.linked = linked;
    engine.reducedMotion = still;
  }, [game.shards, linked, still]);

  // Keyboard: walking in the room, Esc to close a panel.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (panel) {
        if (event.key === "Escape") {
          event.preventDefault();
          closePanel();
        }
        return;
      }
      if (phase !== "room") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if ((event.key === "Enter" || event.key === " ") && target?.tagName === "BUTTON") return;
      if (engine.keyDown(event.key)) event.preventDefault();
    };
    const up = (event: KeyboardEvent) => engineRef.current?.keyUp(event.key);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [panel, phase, closePanel]);

  const onCanvasPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    engineRef.current?.tap(event.clientX - rect.left, event.clientY - rect.top);
  };

  const onPadDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    engineRef.current?.setPad(Number(event.currentTarget.dataset.dx), Number(event.currentTarget.dataset.dy));
  };
  const onPadUp = () => engineRef.current?.setPad(0, 0);
  const onUse = () => engineRef.current?.interactNear();

  const nearItem = near ? interactables.find((item) => item.id === near) : null;
  const inRoom = phase === "room" && !panel;
  const shardName = toast ? SHARDS.find((shard) => shard.n === toast)?.name : null;

  return (
    <main className={`game phase-${phase}`}>
      <h1 className="visually-hidden">The Platform Rewind: a room, a quantum rig and a mothership on the other end</h1>
      <div className="stage">
        <canvas ref={canvasRef} className="stage-canvas" onPointerDown={onCanvasPointer} aria-hidden="true" />
        <div ref={promptRef} className={`prompt${inRoom && nearItem ? " is-on" : ""}`} aria-hidden={!nearItem}>
          {nearItem ? (
            <>
              <kbd>E</kbd> {nearItem.verb}
            </>
          ) : null}
        </div>
        {(phase === "zoom-in" || phase === "zoom-out") && <div className={`zoom-flash zoom-flash-${phase}`} aria-hidden="true" />}
      </div>

      {(phase === "room" || phase === "zoom-out") && (
        <header className="hud">
          <p className="hud-brand">The Platform Rewind</p>
          <p className="hud-shards" aria-label={`${game.shards.length} of 6 shards`}>
            <span className="hud-gems" aria-hidden="true">
              {SHARDS.map((shard) => (
                <span key={shard.n} className={game.shards.includes(shard.n) ? "is-held" : ""} />
              ))}
            </span>
            {game.shards.length} of 6 shards
          </p>
        </header>
      )}

      {phase === "room" && (
        <p className="hud-help" aria-hidden="true">
          WASD or arrows to walk · E to use · click to walk there
        </p>
      )}

      {(phase === "intro" || phase === "zoom-in") && (
        <button type="button" className="skip" onClick={skipIntro}>
          Skip intro
        </button>
      )}

      {phase === "room" && (
        <nav className="room-list" aria-label="Things in the room">
          <p>Jump to</p>
          {interactables.map((item) => (
            <button key={item.id} type="button" onClick={() => interact(item.id)}>
              {item.name}
            </button>
          ))}
        </nav>
      )}

      {phase === "room" && (
        <div className="touch" aria-hidden="true">
          <div className="dpad">
            <button type="button" className="dpad-up" data-dx="0" data-dy="-1" onPointerDown={onPadDown} onPointerUp={onPadUp} onPointerCancel={onPadUp} onLostPointerCapture={onPadUp} tabIndex={-1}>
              <span />
            </button>
            <button type="button" className="dpad-left" data-dx="-1" data-dy="0" onPointerDown={onPadDown} onPointerUp={onPadUp} onPointerCancel={onPadUp} onLostPointerCapture={onPadUp} tabIndex={-1}>
              <span />
            </button>
            <button type="button" className="dpad-right" data-dx="1" data-dy="0" onPointerDown={onPadDown} onPointerUp={onPadUp} onPointerCancel={onPadUp} onLostPointerCapture={onPadUp} tabIndex={-1}>
              <span />
            </button>
            <button type="button" className="dpad-down" data-dx="0" data-dy="1" onPointerDown={onPadDown} onPointerUp={onPadUp} onPointerCancel={onPadUp} onLostPointerCapture={onPadUp} tabIndex={-1}>
              <span />
            </button>
          </div>
          <button type="button" className={`touch-a${nearItem ? " is-ready" : ""}`} onClick={onUse} tabIndex={-1}>
            {nearItem ? "Use" : "A"}
          </button>
        </div>
      )}

      {phase === "terminal" && <Terminal key={note ?? "plain"} linked={linked} still={still} note={note} onLeave={leaveTerminal} onShard={showShard} />}

      {panel === "vcr" && <VcrPanel onClose={closePanel} onShard={showShard} />}
      {(panel === "tar" || panel === "trnr") && <MachinePanel id={panel} onClose={closePanel} onShard={showShard} />}
      {panel === "telescope" && <TelescopePanel onClose={closePanel} onShard={showShard} />}
      {panel === "box" && <CratePanel onClose={closePanel} />}
      {(panel === "corkboard" || panel === "cat" || panel === "plant") && <DialogPanel id={panel} onClose={closePanel} />}

      {toast && (
        <p className="toast" role="status">
          <span className="shard-gem" aria-hidden="true" /> Shard {toast} of 6 · {shardName}
        </p>
      )}
    </main>
  );
}
