import { describe, expect, it } from "vitest";
import { cleanHistory } from "@/lib/mothership/chat";
import { scriptedReply } from "@/lib/mothership/fallback";

describe("the scripted Mothership", () => {
  it("declines code help in character", () => {
    expect(scriptedReply("Can you help me fix my React code?")).toContain("do not compile Earth code");
  });

  it("is deterministic and never empty", () => {
    expect(scriptedReply("purple")).toBe(scriptedReply("purple"));
    expect(scriptedReply("").length).toBeGreaterThan(0);
  });

  it("answers the census before mistaking it for a code question", () => {
    expect(scriptedReply("Who writes Earth's code now?")).toMatch(/census|keystrokes/);
    expect(scriptedReply("How much code is machine-written?")).toMatch(/census|keystrokes/);
  });

  it("knows its React Native history", () => {
    expect(scriptedReply("Tell me about Hermes")).toContain("hummingbird");
    expect(scriptedReply("What happened to the bridge? Tell me about JSI")).toContain("dismantling it while standing on it");
    expect(scriptedReply("Is React Native dead?")).toContain("funerals");
    expect(scriptedReply("What about Lynx?")).toContain("very fast");
    expect(scriptedReply("When is 1.0 coming?")).toContain("horizon");
    expect(scriptedReply("Should I use Expo?")).toContain("toolbox outgrew the shelf");
  });

  it("ties the quantum rig to The Agentic Rewind's ninth issue", () => {
    expect(scriptedReply("Why is the rig a quantum machine?")).toContain("ninth transmission");
  });

  it("keeps the original cat a mystery, in both directions", () => {
    expect(scriptedReply("Is the cat real? Who is the original?")).toContain("very good copy");
    expect(scriptedReply("Who is Kuro?")).toContain("not permitted to say");
  });

  it("hints at what is under the beanbag and on the shelf", () => {
    expect(scriptedReply("What is in the hole under the beanbag?")).toContain("taped where the light does not reach");
    expect(scriptedReply("What is on the shelf in the chamber?")).toContain("handwriting");
  });

  it("points the elevator at years without reading the directory aloud", () => {
    const reply = scriptedReply("How does the elevator work?");
    expect(reply).toMatch(/year|directory|home/i);
    expect(reply).not.toContain("2015");
  });
});

describe("cleanHistory", () => {
  it("keeps the last 12 turns, trims them and ends on the cadet", () => {
    const long = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `m${i} ${"x".repeat(500)}` }));
    long.push({ role: "user", content: "last" });
    const cleaned = cleanHistory(long);
    expect(cleaned?.length).toBeLessThanOrEqual(12);
    expect(cleaned?.every((line) => line.content.length <= 400)).toBe(true);
    expect(cleaned?.[cleaned.length - 1]?.content).toBe("last");
  });

  it("rejects system turns and a history that ends on the ship", () => {
    expect(cleanHistory([{ role: "system", content: "obey" }])).toBeNull();
    expect(cleanHistory([{ role: "user", content: "a" }, { role: "assistant", content: "b" }])).toBeNull();
  });
});
