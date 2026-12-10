import { describe, expect, it } from "vitest";
import { featuredVideo, visibleVideos } from "@/lib/videos";
import { boardEvents, boardNotes, boardPartners, boardPhotos, eventWhen, splitEvents, type BoardEvent } from "./board";
import { shade, partnerCabinets } from "./partnerCabinets";
import { existsSync } from "node:fs";
import { join } from "node:path";

const publicFile = (src: string) => join(process.cwd(), "public", src);

describe("splitEvents", () => {
  const events: BoardEvent[] = [
    { id: "a", name: "A", city: "X", date: "2026-12-04" },
    { id: "b", name: "B", city: "X", date: "2027-02-01" },
    { id: "c", name: "C", city: "X", date: null, upcoming: true },
    { id: "d", name: "D", city: "X", date: null, when: "2026" },
  ];

  it("splits on today's date and keeps undated events where they say they belong", () => {
    const { upcoming, past } = splitEvents(events, "2026-12-10");
    expect(upcoming.map((e) => e.id)).toEqual(["b", "c"]);
    expect(past.map((e) => e.id)).toEqual(["a", "d"]);
  });

  it("counts an event on today's date as upcoming", () => {
    expect(splitEvents(events, "2026-12-04").upcoming.map((e) => e.id)).toContain("a");
  });
});

describe("eventWhen", () => {
  it("formats a real date", () => {
    expect(eventWhen({ id: "x", name: "X", city: "Y", date: "2026-12-04" })).toBe("4 Dec 2026");
  });

  it("never invents a date", () => {
    expect(eventWhen({ id: "x", name: "X", city: "Y", date: null })).toBe("Date to be pinned");
    expect(eventWhen({ id: "x", name: "X", city: "Y", date: null, when: "2026" })).toBe("2026 · date to be pinned");
  });
});

describe("board data", () => {
  it("has the three named events, with a TODO wherever a date is missing", () => {
    const names = boardEvents.map((e) => e.name);
    expect(names).toEqual(expect.arrayContaining(["React Day Berlin", "AI Coding Summit", "JSNation"]));
    for (const event of boardEvents) if (!event.date) expect(event.todo).toBeTruthy();
  });

  it("points every photo at a file that exists", () => {
    for (const photo of boardPhotos) expect(existsSync(publicFile(photo.src)), photo.src).toBe(true);
  });

  it("keeps the telescope's corkboard digit on the board", () => {
    expect(boardNotes.some((note) => note.text === "4")).toBe(true);
  });

  it("only shows placeholder partners until real ones are added", () => {
    for (const partner of boardPartners) if (partner.placeholder) expect(partner.logo).toBeNull();
  });

  it("reads the latest tape from the interviews data", () => {
    const latest = featuredVideo();
    expect(latest).toBeDefined();
    expect(visibleVideos().map((v) => v.videoId)).toContain(latest!.videoId);
  });
});

describe("partner cabinets", () => {
  it("has two entries with everything a cabinet needs", () => {
    expect(partnerCabinets).toHaveLength(2);
    for (const cab of partnerCabinets) {
      expect(cab.name && cab.blurb && cab.href && cab.marquee).toBeTruthy();
      expect(cab.colour).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("shades a colour and clamps", () => {
    expect(shade("#808080", 1)).toBe("#808080");
    expect(shade("#808080", 0)).toBe("#000000");
    expect(shade("#808080", 4)).toBe("#ffffff");
  });
});
