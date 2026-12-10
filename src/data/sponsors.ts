import { SPONSOR_MAILTO } from "@/data/board";

/**
 * The two sponsor cabinets on the lit stage. One entry per cabinet, in stage order.
 * Replace a placeholder with the real sponsor: name, logo (a file in public/sponsors/),
 * a one-line blurb, the link and the cabinet colour. `placeholder: true` labels the
 * cabinet as an open slot in the room and in its panel.
 */
export type SponsorCabinet = {
  id: "sponsor-a" | "sponsor-b";
  name: string;
  /** Short word for the cabinet marquee, 6 characters at most (3x5 pixel font). */
  marquee: string;
  logo: string | null;
  blurb: string;
  href: string;
  cta: string;
  /** Cabinet body colour, as #rrggbb. */
  colour: string;
  placeholder: boolean;
};

export const sponsorCabinets: [SponsorCabinet, SponsorCabinet] = [
  {
    id: "sponsor-a",
    name: "Your brand here",
    marquee: "SLOT 1",
    logo: null,
    blurb: "This cabinet is reserved for a Rewind sponsor. It stands lit, on the stage, in front of every visitor.",
    href: SPONSOR_MAILTO,
    cta: "Sponsor this cabinet",
    colour: "#e0408a",
    placeholder: true,
  },
  {
    id: "sponsor-b",
    name: "Your brand here",
    marquee: "SLOT 2",
    logo: null,
    blurb: "The second sponsor cabinet. Your logo on the marquee, your link in the panel, your colour on the stage.",
    href: SPONSOR_MAILTO,
    cta: "Sponsor this cabinet",
    colour: "#2fa8e0",
    placeholder: true,
  },
];

/** Darkens or lightens a #rrggbb colour by a factor (0.6 = 40% darker). */
export function shade(hex: string, factor: number): string {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  const channel = (shift: number) => Math.max(0, Math.min(255, Math.round(((n >> shift) & 255) * factor)));
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, "0")).join("")}`;
}
