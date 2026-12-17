"use client";

import { useSyncExternalStore } from "react";
import { sound } from "@/game/sound";

/** The small pixel speaker: sound on or muted, remembered between visits. */
export function SoundToggle({ className = "" }: { className?: string }) {
  const muted = useSyncExternalStore(
    (listener) => sound.subscribe(listener),
    () => sound.muted,
    () => false,
  );
  return (
    <button
      type="button"
      className={`sound-toggle${muted ? " is-muted" : ""} ${className}`}
      aria-pressed={!muted}
      aria-label={muted ? "Sound is off. Turn sound on" : "Sound is on. Mute"}
      title={muted ? "Sound off" : "Sound on"}
      data-sound="none"
      onClick={() => {
        sound.unlock();
        sound.setMuted(!muted);
        if (muted) sound.play("click");
      }}
    >
      <svg className="sound-icon" viewBox="0 0 11 8" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="0" y="3" width="2" height="2" />
        <rect x="2" y="2" width="1" height="4" />
        <rect x="3" y="1" width="1" height="6" />
        <rect x="4" y="0" width="1" height="8" />
        {muted ? (
          <>
            <rect x="6" y="2" width="1" height="1" />
            <rect x="7" y="3" width="1" height="1" />
            <rect x="8" y="4" width="1" height="1" />
            <rect x="9" y="5" width="1" height="1" />
            <rect x="9" y="2" width="1" height="1" />
            <rect x="8" y="3" width="1" height="1" />
            <rect x="7" y="4" width="1" height="1" />
            <rect x="6" y="5" width="1" height="1" />
          </>
        ) : (
          <>
            <rect x="6" y="3" width="1" height="2" />
            <rect x="8" y="2" width="1" height="4" />
            <rect x="10" y="1" width="1" height="6" />
          </>
        )}
      </svg>
      <span className="sound-label">{muted ? "Muted" : "Sound"}</span>
    </button>
  );
}
