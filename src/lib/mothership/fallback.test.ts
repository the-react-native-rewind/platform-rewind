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
