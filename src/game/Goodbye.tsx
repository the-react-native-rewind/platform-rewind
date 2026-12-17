"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { sound } from "@/game/sound";
import {
  clearSchedule,
  CLEAR_MS,
  GOODBYE_LINES,
  GOODBYE_TEXT,
  inboxFor,
  MESSAGE_LENGTH,
  STILL_MS,
  TOTAL_MS,
  TYPED_MS,
  typedCount,
  typedLines,
  TYPE_START_MS,
} from "@/game/goodbye";

/** Elements that are one piece on their own (their insides are not letters we can take one by one). */
const SOLID_TAGS = new Set(["IMG", "SVG", "CANVAS", "INPUT", "TEXTAREA", "SELECT", "KBD"]);

/** Has this element something of its own to see: a border, a background, a shadow, an outline? */
function hasBox(el: Element): boolean {
  const style = getComputedStyle(el);
  const visible = (color: string) => color !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(color);
  const border = ["Top", "Right", "Bottom", "Left"].some((side) => parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0 && style.getPropertyValue(`border-${side.toLowerCase()}-style`) !== "none");
  return border || visible(style.backgroundColor) || style.backgroundImage !== "none" || style.boxShadow !== "none";
}

/**
 * A copy of the terminal as it is, laid exactly over it, with every letter wrapped in its own span so
 * each can go on its own. The copy is ours (React never renders into it), so taking it apart is safe.
 * Returns the letters and the boxes (borders, buttons, logos, the input), or null if there is no screen.
 */
function takeApart(source: HTMLElement, layer: HTMLElement): { letters: HTMLElement[]; boxes: HTMLElement[] } | null {
  const rect = source.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const copy = source.cloneNode(true) as HTMLElement;
  copy.classList.remove("term-flicker", "is-bye", "is-entrance");
  copy.classList.add("bye-copy");
  copy.setAttribute("aria-hidden", "true");
  copy.removeAttribute("id");
  Object.assign(copy.style, { position: "fixed", left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, margin: "0" });
  // What the form shows is not in the markup: the typed email and the ticks.
  const from = source.querySelectorAll("input");
  copy.querySelectorAll("input").forEach((input, i) => {
    const original = from[i];
    if (!original) return;
    input.value = original.value;
    input.checked = original.checked;
    input.tabIndex = -1;
  });
  copy.querySelectorAll("button, a").forEach((el) => el.setAttribute("tabindex", "-1"));
  layer.appendChild(copy);
  // Same scroll as the real one.
  const scrollers = source.querySelectorAll<HTMLElement>(".term-log");
  copy.querySelectorAll<HTMLElement>(".term-log").forEach((el, i) => {
    el.scrollTop = scrollers[i]?.scrollTop ?? 0;
  });

  const letters: HTMLElement[] = [];
  const boxes: HTMLElement[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? "";
      if (!text.trim()) return;
      const frag = document.createDocumentFragment();
      for (const ch of text) {
        if (/\s/.test(ch)) {
          frag.appendChild(document.createTextNode(ch));
        } else {
          const span = document.createElement("span");
          span.className = "bye-ch";
          span.textContent = ch;
          letters.push(span);
          frag.appendChild(span);
        }
      }
      node.parentNode?.replaceChild(frag, node);
      return;
    }
    if (!(node instanceof Element)) return;
    if (SOLID_TAGS.has(node.tagName.toUpperCase())) {
      boxes.push(node as HTMLElement);
      return;
    }
    if (node !== copy && hasBox(node)) boxes.push(node as HTMLElement);
    [...node.childNodes].forEach(walk);
  };
  walk(copy);
  return { letters, boxes };
}

/**
 * The goodbye: every letter on the terminal goes, one by one in a random order (and the borders,
 * buttons and logos with them), the screen sits empty for a second, then the Mothership types a short
 * message and offers to open the reader's inbox. It holds for 12 seconds, and for as long as the reader
 * points at or tabs to its buttons, then closes into the room.
 * Escape, any other key, a tap or "Enter the room" skips it; the inbox link opens in a new tab and then
 * closes it too. With reduced motion the screen simply fades to the message.
 */
export function Goodbye({ still, email, onDone }: { still: boolean; email: string; onDone: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const inboxRef = useRef<HTMLAnchorElement>(null);
  const doneRef = useRef(onDone);
  const finished = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);
  /** The timer that closes the goodbye on its own; cleared for good once the reader engages. */
  const closeTimer = useRef(0);
  const engaged = useRef(false);
  const [typed, setTyped] = useState(still ? MESSAGE_LENGTH : 0);
  const [ready, setReady] = useState(still);
  const [inbox] = useState(() => inboxFor(email));

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    doneRef.current();
  };

  /** The reader is here: pointing at a button, or tabbing. The message then waits for them. */
  const engage = () => {
    engaged.current = true;
    window.clearTimeout(closeTimer.current);
  };

  // Before the first paint: the message goes exactly where the terminal's text was (its screen, not
  // the whole window), and the copy is laid over the terminal (the real one is hidden by the CSS).
  const parts = useRef<{ letters: HTMLElement[]; boxes: HTMLElement[] } | null>(null);
  useLayoutEffect(() => {
    const source = rootRef.current?.closest(".term")?.querySelector<HTMLElement>(".term-crt");
    const root = rootRef.current;
    const card = cardRef.current;
    const place = () => {
      if (!source || !root || !card) return;
      const area = source.getBoundingClientRect();
      const box = root.getBoundingClientRect();
      if (!area.width || !area.height) return;
      Object.assign(card.style, { left: `${area.left - box.left}px`, top: `${area.top - box.top}px`, width: `${area.width}px`, height: `${area.height}px`, right: "auto", bottom: "auto" });
    };
    place();
    window.addEventListener("resize", place);
    const layer = layerRef.current;
    if (!still && source && layer) parts.current = takeApart(source, layer);
    return () => {
      window.removeEventListener("resize", place);
      layer?.replaceChildren();
      parts.current = null;
    };
  }, [still]);

  useEffect(() => {
    const end = () => {
      if (finished.current) return;
      finished.current = true;
      doneRef.current();
    };
    const timers: number[] = [];
    let frame = 0;
    const armed = performance.now() + 250;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") return end();
      if (event.key === "Tab") {
        engaged.current = true;
        window.clearTimeout(closeTimer.current);
        return;
      }
      if (event.repeat || performance.now() < armed || ["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
      // Enter or Space on one of the buttons is that button's click, not a skip.
      const target = event.target as Element | null;
      if ((event.key === "Enter" || event.key === " ") && target?.closest?.(".bye a, .bye button")) return;
      end();
    };
    window.addEventListener("keydown", onKey);

    if (still) {
      closeTimer.current = window.setTimeout(() => !engaged.current && end(), STILL_MS);
    } else {
      const pieces = parts.current;
      const plan = pieces ? clearSchedule(pieces.letters.length, pieces.boxes.length) : { letters: [], boxes: [] };
      // Earliest first, so each frame only looks at what is due.
      const queue = [
        ...(pieces?.letters.map((el, i) => ({ el, at: plan.letters[i] ?? 0, box: false })) ?? []),
        ...(pieces?.boxes.map((el, i) => ({ el, at: plan.boxes[i] ?? CLEAR_MS, box: true })) ?? []),
      ].sort((a, b) => a.at - b.at);
      let next = 0;
      let lastTick = 0;
      let last = 0;
      const begin = performance.now();
      const loop = () => {
        const t = performance.now() - begin;
        let gone = 0;
        while (next < queue.length && queue[next]!.at <= t) {
          const piece = queue[next]!;
          piece.el.classList.add(piece.box ? "bye-gone-box" : "bye-gone");
          if (!piece.box) gone += 1;
          next += 1;
        }
        if (gone && t - lastTick > 70) {
          lastTick = t;
          sound.play("tick");
        }
        if (t >= CLEAR_MS && layerRef.current?.firstChild) layerRef.current.replaceChildren();
        const count = typedCount(t, TYPE_START_MS);
        if (count !== last) {
          last = count;
          setTyped(count);
          sound.play("type");
        }
        if (last < MESSAGE_LENGTH) frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      timers.push(window.setTimeout(() => setReady(true), TYPED_MS));
      closeTimer.current = window.setTimeout(() => !engaged.current && end(), TOTAL_MS);
    }
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(closeTimer.current);
      window.removeEventListener("keydown", onKey);
    };
  }, [still]);

  // The buttons arrive with the last letter: the inbox one takes the focus.
  useEffect(() => {
    if (ready) (inboxRef.current ?? rootRef.current?.querySelector<HTMLButtonElement>(".bye-enter"))?.focus({ preventScroll: true });
  }, [ready]);

  const lines = typedLines(typed);
  const active = lines.findIndex((line, i) => line.length < (GOODBYE_LINES[i]?.length ?? 0));
  const started = typed > 0;
  const keep = (event: React.PointerEvent) => event.stopPropagation();
  return (
    <div ref={rootRef} className={`bye${still ? " is-still" : ""}${ready ? " is-ready" : ""}`} onPointerDown={finish}>
      <div ref={layerRef} className="bye-layer" aria-hidden="true" />
      <div ref={cardRef} className="bye-card">
        <div className="bye-type" aria-hidden="true">
          {GOODBYE_LINES.map((line, i) => (
            <p key={line} className="bye-line">
              <span>{lines[i]}</span>
              {started && !ready && i === (active < 0 ? GOODBYE_LINES.length - 1 : active) && <i className="bye-caret" />}
              <span className="bye-rest">{line.slice(lines[i]?.length ?? 0)}</span>
            </p>
          ))}
        </div>
        <div className="bye-actions" aria-hidden={!ready} onPointerEnter={ready ? engage : undefined} onPointerMove={ready ? engage : undefined}>
          {inbox && (
            <a
              ref={inboxRef}
              className="bye-inbox"
              href={inbox.url}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={ready ? 0 : -1}
              onPointerDown={keep}
              onClick={() => window.setTimeout(finish, 400)}
            >
              Open my inbox <span className="bye-provider">{inbox.provider}</span>
            </a>
          )}
          <button type="button" className="bye-enter" tabIndex={ready ? 0 : -1} onPointerDown={keep} onClick={finish}>
            Enter the room
          </button>
        </div>
      </div>
      <p className="sr-only" role="status">
        {GOODBYE_TEXT}
      </p>
      {!ready && (
        <button type="button" className="bye-skip" onPointerDown={keep} onClick={finish} autoFocus>
          Enter the room <kbd>any key</kbd>
        </button>
      )}
    </div>
  );
}
