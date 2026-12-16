"use client";

import { useEffect, useRef } from "react";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "call"] as const;

/**
 * The car's pad, large enough to tap. Digits, Backspace and Enter do the same as the buttons.
 * Calling a floor never leaves the car: the room decides that, and right now it stays.
 */
export function ElevatorPad({ code, message, onKey, onClose }: { code: string; message: string | null; onKey: (key: string) => void; onClose: () => void }) {
  const readRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    readRef.current?.focus();
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        onKey(event.key);
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        onKey("backspace");
        return;
      }
      if (event.key === "Enter" && target?.tagName !== "BUTTON") {
        event.preventDefault();
        onKey("call");
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [onKey]);

  return (
    <div className="panel-backdrop" onClick={onClose}>
      <section className="panel panel-elevator" role="dialog" aria-modal="true" aria-label="Elevator number pad" onClick={(event) => event.stopPropagation()}>
        <header className="panel-head">
          <h2>Elevator</h2>
          <button type="button" className="panel-close" onClick={onClose}>
            Close <kbd>Esc</kbd>
          </button>
        </header>
        <p ref={readRef} className={`elevator-readout${message ? " is-stay" : ""}`} tabIndex={-1} aria-label={code ? `Floor ${code}` : "No floor entered"}>
          {code || "————"}
        </p>
        <div className="elevator-pad">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              className={key === "call" ? "is-call" : undefined}
              onClick={() => onKey(key)}
              aria-label={key === "clear" ? "Clear" : key === "call" ? "Call the floor" : `Digit ${key}`}
            >
              {key === "clear" ? "C" : key === "call" ? "Call" : key}
            </button>
          ))}
        </div>
        <p className="panel-fine">{message ?? "Type a floor. Nothing past this one is wired."}</p>
      </section>
    </div>
  );
}
