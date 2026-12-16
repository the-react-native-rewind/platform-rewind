"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { redeemLink } from "@/game/api";
import { Corkboard } from "@/game/Corkboard";
import { ElevatorPad } from "@/game/ElevatorPad";
import { Invaders } from "@/game/Invaders";
import { takeFragmentParam } from "@/game/link";
import { Engine } from "@/game/engine";
import { CratePanel, DialogPanel, LogPanel, MachinePanel, SHARDS, PartnerPanel, TelescopePanel } from "@/game/Panels";
import { BOARD_RECT, MAX_FLOOR_DIGITS, destinationForCode, maps, type InteractableId, type MapId } from "@/game/room";
import { loadSprites } from "@/game/sprites";
import { addShard, readGame, updateGame, useGame, useReducedMotion } from "@/game/store";
import { QuickSignup } from "@/game/QuickSignup";
import { hudSignupLabel, hudSignupState } from "@/game/quickSignup";
import { TapeDeck } from "@/game/TapeDeck";
import { Terminal } from "@/game/Terminal";

type Phase = "boot" | "intro" | "zoom-in" | "terminal" | "board" | "zoom-out" | "room";
type Panel = "vcr" | "tar" | "trnr" | "telescope" | "box" | "cat" | "plant" | "hole" | "window" | "partner-a" | "partner-b" | "log" | "seam" | "keypad" | "arcade";

const SOURCE_NAMES = { trnr: "The React Native Rewind", tar: "The Agentic Rewind" } as const;
const TRAVEL_MS = 520;

export function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const zoomFor = useRef<"terminal" | "board">("terminal");
  const [phase, setPhase] = useState<Phase>("boot");
  const [zoomKind, setZoomKind] = useState<"terminal" | "board">("terminal");
  const [panel, setPanel] = useState<Panel | null>(null);
  /** The HUD's fast signup form. While it is open the room ignores the keyboard. */
  const [quick, setQuick] = useState(false);
  const openQuick = () => {
    engineRef.current?.releaseInput();
    setQuick(true);
  };
  const closeQuick = useCallback(() => setQuick(false), []);
  const [tape, setTape] = useState<string | null>(null);
  const [near, setNear] = useState<InteractableId | null>(null);
  const [seated, setSeated] = useState(false);
  const [mapId, setMapId] = useState<MapId>("room");
  const [hatchOpen, setHatchOpen] = useState(false);
  const [travel, setTravel] = useState(false);
  const travelLock = useRef(false);
  const [toast, setToast] = useState<{ kind: "shard"; n: number } | { kind: "log" } | null>(null);
  const codeRef = useRef("");
  const rejectedRef = useRef(false);
  const [floorCode, setFloorCode] = useState("");
  const [padMessage, setPadMessage] = useState<string | null>(null);
  const [carToast, setCarToast] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const game = useGame();
  const still = useReducedMotion();
  const linked = Boolean(game.access) || game.signedUp;

  const showShard = useCallback((shard: number) => {
    setToast({ kind: "shard", n: shard });
    window.setTimeout(() => setToast((current) => (current?.kind === "shard" && current.n === shard ? null : current)), 2800);
  }, []);

  const openTerminal = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode("frozen");
    setPanel(null);
    zoomFor.current = "terminal";
    setZoomKind("terminal");
    setPhase("zoom-in");
    engine.zoomTo("in");
  }, []);

  const openBoard = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setMode("frozen");
    setPanel(null);
    zoomFor.current = "board";
    setZoomKind("board");
    setPhase("zoom-in");
    engine.zoomTo("in", BOARD_RECT);
  }, []);

  const leaveTerminal = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    updateGame((state) => ({ ...state, seenIntro: true }));
    engine.placeAtRig();
    setPhase("zoom-out");
    engine.zoomTo("out");
  }, []);

  const leaveBoard = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setPanel(null);
    setPhase("zoom-out");
    engine.zoomTo("out");
  }, []);

  const resetPad = useCallback(() => {
    codeRef.current = "";
    rejectedRef.current = false;
    setFloorCode("");
    setPadMessage(null);
    setCarToast(null);
    const engine = engineRef.current;
    if (engine) engine.elevatorReadout = "";
  }, []);

  /** A floor code never leaves the car. The readout says so, and the pad keeps the digits. */
  const applyKey = useCallback((key: string) => {
    const engine = engineRef.current;
    const show = (text: string) => {
      if (engine) engine.elevatorReadout = text;
    };
    if (key === "clear") {
      codeRef.current = "";
      rejectedRef.current = false;
      setFloorCode("");
      setPadMessage(null);
      show("");
      engine?.noteElevatorKey(key);
      return;
    }
    if (key === "backspace") {
      const next = rejectedRef.current ? "" : codeRef.current.slice(0, -1);
      rejectedRef.current = false;
      codeRef.current = next;
      setFloorCode(next);
      setPadMessage(null);
      show(next);
      return;
    }
    if (key === "call") {
      const code = codeRef.current;
      if (!code || rejectedRef.current) return;
      // Stays `null` until a floor is actually wired. The car does not travel.
      const nowhere: null = destinationForCode(code);
      void nowhere;
      rejectedRef.current = true;
      setPadMessage("The car stays put.");
      setCarToast("The car stays put.");
      window.setTimeout(() => setCarToast((current) => (current === "The car stays put." ? null : current)), 2800);
      show("STAY");
      engine?.noteElevatorKey(key);
      return;
    }
    if (!/^[0-9]$/.test(key)) return;
    const base = rejectedRef.current ? "" : codeRef.current;
    if (!rejectedRef.current && base.length >= MAX_FLOOR_DIGITS) return;
    const next = (base + key).slice(0, MAX_FLOOR_DIGITS);
    rejectedRef.current = false;
    codeRef.current = next;
    setFloorCode(next);
    setPadMessage(null);
    show(next);
    engine?.noteElevatorKey(key);
  }, []);

  /** Down the hatch, up the ladder, or into the elevator, behind a short fade. */
  const goTo = useCallback(
    (id: MapId) => {
      const engine = engineRef.current;
      if (!engine || travelLock.current || engine.mapId === id) return;
      travelLock.current = true;
      if (id === "elevator" || engine.mapId === "elevator") resetPad();
      engine.setMode("frozen");
      const swap = () => {
        engine.setMap(id);
        setMapId(id);
        engine.setMode("room");
      };
      const release = () => {
        travelLock.current = false;
      };
      if (still) {
        swap();
        release();
        return;
      }
      setTravel(true);
      window.setTimeout(swap, TRAVEL_MS / 2);
      window.setTimeout(() => {
        setTravel(false);
        release();
      }, TRAVEL_MS);
    },
    [still, resetPad],
  );

  const goToRef = useRef(goTo);
  const applyKeyRef = useRef(applyKey);
  useEffect(() => {
    goToRef.current = goTo;
    applyKeyRef.current = applyKey;
  }, [goTo, applyKey]);

  const interact = useCallback(
    (id: InteractableId) => {
      const engine = engineRef.current;
      if (id === "rig") {
        openTerminal();
        return;
      }
      if (id === "corkboard") {
        openBoard();
        return;
      }
      if (id === "hatch") {
        if (!engine) return;
        if (!engine.hatchOpen) {
          engine.openHatch();
          setHatchOpen(true);
        } else {
          goTo("chamber");
        }
        return;
      }
      if (id === "beanbag") {
        engine?.toggleSeat();
        return;
      }
      if (id === "lamp") {
        engine?.toggleLamp();
        return;
      }
      if (id === "ladder") {
        goTo("room");
        return;
      }
      if (id === "elevator") {
        goTo("elevator");
        return;
      }
      if (id === "car-door") {
        goTo("room");
        return;
      }
      if (id === "keypad") {
        engine?.setMode("frozen");
        setPanel("keypad");
        return;
      }
      if (id === "arcade") {
        engine?.setMode("frozen");
        setPanel("arcade");
        return;
      }
      engine?.setMode("frozen");
      setPanel(id);
    },
    [openTerminal, openBoard, goTo],
  );

  const closePanel = useCallback(() => {
    setPanel(null);
    setTape(null);
    if (phase !== "board") engineRef.current?.setMode("room");
  }, [phase]);

  const keepLog = useCallback(() => {
    updateGame((state) => ({ ...state, foundLog: true }));
    setToast({ kind: "log" });
    window.setTimeout(() => setToast((current) => (current?.kind === "log" ? null : current)), 2800);
  }, []);

  const playFromBoard = useCallback((videoId: string) => {
    setTape(videoId);
    setPanel("vcr");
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
      onSeat: (seated) => setSeated(seated),
      onBeanbagPushed: (offset) => updateGame((current) => ({ ...current, beanbag: offset })),
      onEnterElevator: () => goToRef.current("elevator"),
      onLeaveElevator: () => goToRef.current("room"),
      onElevatorKey: (key) => applyKeyRef.current(key),
      onZoomDone: (direction) => {
        if (direction === "in") {
          setPhase(zoomFor.current === "board" ? "board" : "terminal");
        } else {
          setPhase("room");
          engine.setMode("room");
        }
      },
    });
    engineRef.current = engine;
    // Dev and test hooks, never in a production build:
    // window.__tprMoonGlitch() runs the Moon flicker now, __tprMoonGlitch(150) freezes it 150 ms in,
    // __tprMoonGlitch(null) runs it live again; __tprPlayer() and __tprToScreen(x, y) help the touch runs.
    const hooks = window as unknown as {
      __tprMoonGlitch?: (holdMs?: number | null) => void;
      __tprPlayer?: () => { x: number; y: number; facing: string };
      __tprToScreen?: (x: number, y: number) => { x: number; y: number };
    };
    if (process.env.NODE_ENV !== "production") {
      hooks.__tprMoonGlitch = (holdMs) => engine.forceMoonGlitch(holdMs);
      hooks.__tprToScreen = (x, y) => {
        const at = engine.worldToCss(x, y);
        const box = canvas.getBoundingClientRect();
        return { x: box.left + at.x, y: box.top + at.y };
      };
      hooks.__tprPlayer = () => ({ x: Math.round(engine.player.x), y: Math.round(engine.player.y), facing: engine.player.facing });
    }
    engine.promptEl = promptRef.current;
    engine.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = readGame();
    engine.shards = state.shards;
    engine.linked = Boolean(state.access) || state.signedUp;
    engine.logRead = state.foundLog;
    engine.restoreBeanbag(state.beanbag);
    engine.start();
    void loadSprites().then((sprites) => {
      if (alive) engine.sprites = sprites;
    });

    const link = takeFragmentParam(window.location, window.history, "rw");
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
      if (process.env.NODE_ENV !== "production") {
        delete hooks.__tprMoonGlitch;
        delete hooks.__tprPlayer;
        delete hooks.__tprToScreen;
      }
      engineRef.current = null;
    };
  }, [interact]);

  // Keep the engine's picture of the save in step with the store.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.shards = game.shards;
    engine.linked = linked;
    engine.logRead = game.foundLog;
    engine.reducedMotion = still;
  }, [game.shards, game.foundLog, linked, still]);

  // Keyboard: walking in the room, Esc to close a panel.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (quick) {
        // Typing in the signup form never reaches the cadet.
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopImmediatePropagation();
          closeQuick();
        }
        return;
      }
      const engine = engineRef.current;
      if (!engine) return;
      if (panel) {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopImmediatePropagation();
          closePanel();
        }
        return;
      }
      if (phase !== "room") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if ((event.key === "Enter" || event.key === " ") && target?.tagName === "BUTTON") return;
      if (mapId === "elevator" && /^[0-9]$/.test(event.key)) {
        event.preventDefault();
        applyKey(event.key);
        return;
      }
      if (mapId === "elevator" && event.key === "Backspace") {
        event.preventDefault();
        applyKey("backspace");
        return;
      }
      if (mapId === "elevator" && event.key === "Enter" && !near) {
        event.preventDefault();
        applyKey("call");
        return;
      }
      if (engine.keyDown(event.key)) event.preventDefault();
    };
    const up = (event: KeyboardEvent) => engineRef.current?.keyUp(event.key);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up);
    };
  }, [panel, phase, closePanel, quick, closeQuick, mapId, near, applyKey]);

  const onCanvasPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    engineRef.current?.tap(event.clientX - rect.left, event.clientY - rect.top);
  };

  const onPadDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    engineRef.current?.setPad(Number(event.currentTarget.dataset.dx), Number(event.currentTarget.dataset.dy));
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // a pointer that is already gone cannot be captured; the pad still works
    }
  };
  const onPadUp = () => engineRef.current?.setPad(0, 0);
  const onUse = () => engineRef.current?.interactNear();

  const here = maps[mapId].interactables;
  const nearItem = near ? here.find((item) => item.id === near) : null;
  const verb = nearItem?.id === "hatch" && hatchOpen ? "Climb down the hatch" : nearItem?.id === "beanbag" && seated ? "Stand up" : nearItem?.verb;
  const inRoom = phase === "room" && !panel;
  const shardName = toast?.kind === "shard" ? SHARDS.find((shard) => shard.n === toast.n)?.name : null;

  const signupState = hudSignupState(game);
  const subscribeButton = (
    <button type="button" className={`hud-subscribe is-${signupState}`} onClick={openQuick} aria-haspopup="dialog">
      {signupState === "subscribed" && <span aria-hidden="true">✓ </span>}
      {hudSignupLabel(signupState)}
    </button>
  );

  return (
    <main className={`game phase-${phase} map-${mapId}`}>
      <h1 className="visually-hidden">The Platform Rewind: a room, a quantum rig and a mothership on the other end</h1>
      <div className="stage">
        <canvas ref={canvasRef} className="stage-canvas" onPointerDown={onCanvasPointer} aria-hidden="true" />
        <div ref={promptRef} className={`prompt${inRoom && nearItem ? " is-on" : ""}`} aria-hidden={!nearItem}>
          {nearItem ? (
            <>
              <kbd>E</kbd> {verb}
            </>
          ) : null}
        </div>
        {(phase === "zoom-in" || phase === "zoom-out") && <div className={`zoom-flash zoom-flash-${phase}`} aria-hidden="true" />}
        {travel && <div className="travel" aria-hidden="true" />}
      </div>

      {(phase === "room" || phase === "zoom-out") && (
        <header className="hud">
          <p className="hud-brand">
            The Platform Rewind{mapId === "chamber" ? " · under the floor" : mapId === "elevator" ? " · the elevator" : ""}
          </p>
          <p className="hud-shards" aria-label={`${game.shards.length} of 6 shards${game.foundLog ? ", and LOG 000" : ""}`}>
            <span className="hud-gems" aria-hidden="true">
              {SHARDS.map((shard) => (
                <span key={shard.n} className={game.shards.includes(shard.n) ? "is-held" : ""} />
              ))}
            </span>
            <span className="hud-count-long">{game.shards.length} of 6 shards</span>
            <span className="hud-count-short" aria-hidden="true">
              {game.shards.length}/6
            </span>
            {game.foundLog && <span className="hud-log">+ LOG 000</span>}
          </p>
          {subscribeButton}
        </header>
      )}

      {(phase === "intro" || phase === "zoom-in") && <div className="hud hud-bare">{subscribeButton}</div>}

      {quick && <QuickSignup onClose={closeQuick} />}

      {phase === "room" && (
        <p className="hud-help" aria-hidden="true">
          {mapId === "elevator" ? "WASD or arrows to walk · number keys for the pad · E to use" : "WASD or arrows to walk · E to use · click to walk there"}
        </p>
      )}

      {(phase === "intro" || (phase === "zoom-in" && zoomKind === "terminal" && !game.seenIntro)) && (
        <button type="button" className="skip" onClick={skipIntro}>
          Skip intro
        </button>
      )}

      {phase === "room" && (
        <nav className="room-list" aria-label={mapId === "room" ? "Things in the room" : mapId === "elevator" ? "Things in the elevator" : "Things in the chamber"}>
          <p>Jump to</p>
          {here.map((item) => (
            <button key={item.id} type="button" onClick={() => interact(item.id)}>
              {item.id === "hatch" && hatchOpen ? "The open hatch" : item.name}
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
      {phase === "board" && <Corkboard onLeave={leaveBoard} onPlayTape={playFromBoard} />}

      {panel === "keypad" && <ElevatorPad code={floorCode} message={padMessage} onKey={applyKey} onClose={closePanel} />}
      {panel === "arcade" && <Invaders onClose={closePanel} />}
      {panel === "vcr" && <TapeDeck onClose={closePanel} onShard={showShard} startWith={tape} />}
      {(panel === "tar" || panel === "trnr") && <MachinePanel id={panel} onClose={closePanel} onShard={showShard} />}
      {(panel === "partner-a" || panel === "partner-b") && <PartnerPanel id={panel} onClose={closePanel} />}
      {panel === "telescope" && <TelescopePanel onClose={closePanel} onShard={showShard} />}
      {panel === "box" && <CratePanel onClose={closePanel} />}
      {panel === "log" && <LogPanel onClose={closePanel} onFound={keepLog} />}
      {(panel === "cat" || panel === "plant" || panel === "seam" || panel === "hole" || panel === "window") && <DialogPanel id={panel} onClose={closePanel} />}

      {carToast && (
        <p className="toast toast-stay" role="status">
          {carToast}
        </p>
      )}

      {toast && (
        <p className="toast" role="status">
          <span className="shard-gem" aria-hidden="true" />{" "}
          {toast.kind === "shard" ? `Shard ${toast.n} of 6 · ${shardName}` : "Bonus · LOG 000 kept"}
        </p>
      )}
    </main>
  );
}
