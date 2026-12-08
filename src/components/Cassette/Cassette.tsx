import React from "react";
import classNames from "classnames";

export type ReelMode = "still" | "spin" | "rewind";

/**
 * A cassette shell drawn in SVG so it stays sharp at any size. The paper label
 * is an HTML slot laid over the SVG, so brand logos render as their own image
 * files, untouched.
 */
export function Cassette({
  label,
  side,
  accent,
  reels = "still",
  className,
}: {
  label: React.ReactNode;
  side: "A" | "B";
  /** Stripe colour on the label edge. */
  accent: string;
  reels?: ReelMode;
  className?: string;
}) {
  return (
    <div className={classNames("cassette relative aspect-[320/204] w-full", className)} data-reels={reels}>
      <svg viewBox="0 0 320 204" className="absolute inset-0 h-full w-full" aria-hidden="true" shapeRendering="geometricPrecision">
        {/* shell */}
        <rect x="2" y="2" width="316" height="200" rx="14" fill="#16181a" stroke="#2c3034" strokeWidth="2" />
        <rect x="10" y="10" width="300" height="184" rx="9" fill="none" stroke="#24282c" strokeWidth="1.5" />
        {/* paper label */}
        <rect x="22" y="18" width="276" height="116" rx="5" fill="#f6efdf" />
        <rect x="22" y="18" width="276" height="9" rx="2" fill={accent} />
        <rect x="22" y="124" width="276" height="10" fill={accent} opacity="0.9" />
        {/* side marker */}
        <circle cx="38" cy="44" r="11" fill="#16181a" />
        <text x="38" y="49" textAnchor="middle" fontSize="14" fontWeight="700" fill={accent} fontFamily="ui-monospace, monospace">
          {side}
        </text>
        {/* window */}
        <rect x="88" y="86" width="144" height="34" rx="17" fill="#0b0c0d" stroke="#3a3f44" strokeWidth="1.5" />
        <rect x="128" y="92" width="64" height="22" fill="#2a1d12" opacity="0.85" />
        <line x1="128" y1="92" x2="192" y2="92" stroke="#ffffff" strokeOpacity="0.12" />
        {/* reels */}
        {[110, 210].map((cx) => (
          <g key={cx} className="reel" style={{ transformOrigin: `${cx}px 103px` }}>
            <circle cx={cx} cy="103" r="14" fill="#e9e4d8" />
            <circle cx={cx} cy="103" r="6" fill="#16181a" />
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <rect
                key={a}
                x={cx - 1.6}
                y={103 - 13}
                width="3.2"
                height="5"
                fill="#16181a"
                transform={`rotate(${a} ${cx} 103)`}
              />
            ))}
          </g>
        ))}
        {/* bottom trapezoid with guide holes */}
        <path d="M70 202 L84 156 H236 L250 202 Z" fill="#1d2023" stroke="#2c3034" strokeWidth="1.5" />
        {[112, 134, 186, 208].map((cx) => (
          <circle key={cx} cx={cx} cy="182" r={cx === 134 || cx === 186 ? 5 : 3.5} fill="#0b0c0d" />
        ))}
        {/* screws */}
        {[
          [18, 16],
          [302, 16],
          [18, 188],
          [302, 188],
          [160, 170],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="4.5" fill="#3a3f44" />
            <path d={`M${x - 2.5} ${y} H${x + 2.5} M${x} ${y - 2.5} V${y + 2.5}`} stroke="#16181a" strokeWidth="1.2" />
          </g>
        ))}
      </svg>
      {/* label slot: sits over the paper, above the window */}
      <div className="absolute left-[19%] right-[9%] top-[15%] flex h-[24%] items-center justify-center">{label}</div>
    </div>
  );
}
