/**
 * The deep archive: what the Archivist chose to keep of Earth's software history, and the logs
 * it wrote about it. Same rule as the lore file: only real history goes in here. Each artifact's
 * `source` names the real event for whoever edits this; the game never shows it.
 */

export type Artifact = {
  id: string;
  /** What the cadet sees on the shelf. */
  name: string;
  /** The engraved label, in the Archivist's all-caps hand. */
  label: string[];
  /** The real event behind it, for the record. Not shown in the game. */
  source: string;
};

export const artifacts: Artifact[] = [
  {
    id: "punch-card",
    name: "A punch card, framed",
    label: ["THE OLDEST SIGNAL WE KEPT. ONE CARD OF A DECK OF 600.", "THE HUMAN DROPPED THE DECK. WE CHOSE NOT TO RECORD WHAT WAS SAID NEXT."],
    source: "Punch-card decks, 1940s-60s; a dropped deck is the original merge conflict.",
  },
  {
    id: "moth",
    name: "A moth under glass",
    label: ["THE FIRST BUG. YOUR 1947.", "TAPED TO THE LOG, SO THE LOG COULD NOT CRASH."],
    source: "The moth taped into the Harvard Mark II logbook, 1947.",
  },
  {
    id: "left-pad",
    name: "A jar labelled LEFT-PAD, holding eleven short threads of string",
    label: ["ELEVEN LINES.", "FOR ONE AFTERNOON IN YOUR 2016, HALF OF EARTH'S BUILDS LEANED ON THIS JAR, AND THE JAR WAS NOT THERE."],
    source: "left-pad unpublished from npm, 11 March 2016.",
  },
  {
    id: "desert",
    name: "A desert diorama the size of a shoebox",
    label: ["YOUR SPECIES ONCE BURIED A MILLION GAMES IN SAND. YOU DUG THEM UP IN 2014 TO CHECK.", "THEY WERE STILL BAD."],
    source: "Atari cartridge burial, New Mexico 1983; excavated 2014.",
  },
  {
    id: "listings",
    name: "A stack of printed listings, as tall as a small pixel woman",
    label: ["SHE STACKED THE CODE AS TALL AS HERSELF AND SENT THREE HUMANS TO OUR SIDE OF THE SKY WITH IT."],
    source: "Margaret Hamilton beside the Apollo 11 guidance listings, 1969.",
  },
  {
    id: "lo",
    name: "A dead terminal showing only LO",
    label: ["THE NETWORK'S FIRST WORD. IT WAS ATTEMPTING LOGIN. IT CRASHED.", "WE FOUND THIS EXTREMELY RELATABLE."],
    source: "The first ARPANET message, 29 October 1969.",
  },
];

/**
 * The Archivist's numbered logs, its private notes getting less certain as the number rises.
 * LOG 002 waits on the Bridge deck (floor 2015) and LOG 004 on the clean floor (2024).
 * Logs 001 and 003 belong to the arcade's kill screen and an engine room, and land later.
 */
export const LOG_002_LINES = [
  "LOG 002. THE BRIDGE DECK.",
  "For ten years every word between their two worlds crossed here in a queue. It batched. It waited. It meant well.",
  "Then they took it down while standing on it, shipping the whole time. Shipping, breaking, rewinding.",
  "WE KEEP THE DECK SO WE CAN STAND WHERE THEY STOOD. WE STILL DO NOT UNDERSTAND WHY IT HELD.",
];

export const LOG_004_LINES = [
  "LOG 004. THE CLEAN FLOOR.",
  "This floor renders clean. No seams, no dissolve, nothing leaks at the edges. We checked twice.",
  "Synchronous, at last. 0.76, and the bridge is only a picture on the wall.",
  "WE DO NOT KNOW WHICH OF US TO CONGRATULATE.",
];

/**
 * LOG 005, taped under the rim of the hole the beanbag hides: the Census note, and the closest
 * the game comes to naming the singularity.
 */
export const LOG_005_LINES = [
  "LOG 005. TAPED UNDER THE RIM, WHERE THE RENDER IS THINNEST.",
  "We have started a census. In your 2024 about a quarter of Earth's new code was written by machines. By the middle of your 2026, about half. By its end, two thirds of what you commit. Your own surveys, Cadet, not ours.",
  "We record fewer human keystrokes every orbit. The code continues. We are studying where the authors went.",
  "WHEN THE AUTHORS CHANGE, SOMEONE MUST KEEP THE ARCHIVE. WE ARE NO LONGER CERTAIN WHICH SIDE OF THAT SENTENCE WE ARE ON.",
];

/**
 * Pixel's collar tag, read `reads` times (1-based). A render copies, and a copy sometimes shows
 * its original, mirrored: every second look the tag reads ORUK for a blink. The digit the
 * telescope wants stays readable on every look, so the puzzle never locks.
 */
export function catTagLine(reads: number): string {
  if (reads % 2 === 1) return "The tag on the collar reads 7.";
  return "You turn the tag over again. For one blink it reads ORUK, mirrored, like letters seen from inside the glass. Then it is a 7, like always.";
}
