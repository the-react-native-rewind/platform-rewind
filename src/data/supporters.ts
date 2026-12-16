/**
 * "Earthling supporters": the real sponsors and partners of The React Native Rewind and The
 * Agentic Rewind, shown as small green pixel logos in the Mothership terminal.
 *
 * Every entry comes from the two newsletters' own sites (see `source`). The logo files in
 * public/supporters are made from the sponsors' real logos by scripts/make-supporter-logos.py.
 * To add one: drop its logo in, add it to that script and add a row here with its real link.
 */
export type Supporter = {
  id: string;
  name: string;
  /** The sponsor's own site. Opens in a new tab. */
  href: string;
  /** Size of the pixel logo in /public/supporters (drawn at this size, whole pixels). */
  width: number;
  height: number;
  /** Where we found them. */
  source: string;
  /** A conference partner rather than a sponsor: left out on a phone, where there is only room for a few rows. */
  partner?: boolean;
};

const TRNR_SPONSORS = "the-react-native-rewind repo: components/sections/sponsors.ts (SPONSORS, 'Our sponsors' strip)";
const SHARED_PARTNERS = "the-agentic-rewind repo: lib/sponsors.ts (conference partners); also in the-react-native-rewind COLLABORATORS";

export const SUPPORTERS: readonly Supporter[] = [
  { id: "codemagic", name: "Codemagic", href: "https://codemagic.io/", width: 96, height: 18, source: TRNR_SPONSORS },
  { id: "revenuecat", name: "RevenueCat", href: "https://www.revenuecat.com/", width: 96, height: 21, source: TRNR_SPONSORS },
  { id: "bitrise", name: "Bitrise", href: "https://bitrise.io/", width: 73, height: 22, source: TRNR_SPONSORS },
  { id: "maestro", name: "Maestro", href: "https://maestro.dev/", width: 96, height: 15, source: TRNR_SPONSORS },
  { id: "amazon-developer", name: "Amazon Developer", href: "https://developer.amazon.com/", width: 83, height: 22, source: TRNR_SPONSORS },
  { id: "reactvision", name: "ReactVision", href: "https://reactvision.xyz/", width: 37, height: 22, source: TRNR_SPONSORS },
  { id: "ai-coding-summit", name: "AI Coding Summit", href: "https://aicodingsummit.com/berlin/", width: 87, height: 22, source: SHARED_PARTNERS, partner: true },
  { id: "agent-conf", name: "Agent Conf", href: "https://www.agent.sh/", width: 51, height: 22, source: SHARED_PARTNERS, partner: true },
];

export const supporterLogo = (supporter: Supporter) => `/supporters/${supporter.id}.png`;
