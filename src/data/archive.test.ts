import { describe, expect, it } from "vitest";
import { artifacts, catTagLine, LOG_002_LINES, LOG_004_LINES, LOG_005_LINES } from "./archive";

describe("the archive shelf", () => {
  it("keeps six artifacts, each with a name, a label and its real source on record", () => {
    expect(artifacts).toHaveLength(6);
    const ids = new Set(artifacts.map((artifact) => artifact.id));
    expect(ids.size).toBe(6);
    for (const artifact of artifacts) {
      expect(artifact.name.length).toBeGreaterThan(5);
      expect(artifact.label.length).toBeGreaterThan(0);
      for (const line of artifact.label) expect(line).toBe(line.toUpperCase());
      expect(artifact.source.length).toBeGreaterThan(10);
    }
  });

  it("covers the canon: the moth, the jar, the desert, the listings, the card and LO", () => {
    expect(artifacts.map((artifact) => artifact.id).sort()).toEqual(["desert", "left-pad", "listings", "lo", "moth", "punch-card"]);
  });
});

describe("LOG 005", () => {
  it("opens as a log, counts the census and ends on the archive sentence", () => {
    expect(LOG_005_LINES[0]).toContain("LOG 005");
    expect(LOG_005_LINES.join(" ")).toContain("census");
    expect(LOG_005_LINES[LOG_005_LINES.length - 1]).toContain("WHICH SIDE OF THAT SENTENCE");
  });
});

describe("the floor logs", () => {
  it("keeps LOG 002 on the bridge and LOG 004 on the clean floor, in the Archivist's voice", () => {
    expect(LOG_002_LINES[0]).toContain("LOG 002");
    expect(LOG_002_LINES.join(" ")).toMatch(/batched|queue/i);
    expect(LOG_004_LINES[0]).toContain("LOG 004");
    expect(LOG_004_LINES.join(" ")).toContain("WHICH OF US TO CONGRATULATE");
  });
});

describe("Pixel's collar tag", () => {
  it("shows the digit on the first look and the mirrored original on the second", () => {
    expect(catTagLine(1)).toContain("7");
    expect(catTagLine(1)).not.toContain("ORUK");
    expect(catTagLine(2)).toContain("ORUK");
  });

  it("never hides the telescope digit for good", () => {
    for (let reads = 1; reads <= 8; reads++) expect(catTagLine(reads)).toContain("7");
  });
});
