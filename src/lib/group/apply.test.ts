import { describe, expect, it } from "vitest";
import { parseGroupApplication } from "./apply";

const valid = {
  name: "Ada",
  email: "ada@example.com",
  workplace: "Independent",
  role: "Engineer",
  workingOn: "A small app",
  moveForward: "Ship the first version",
  wants: ["feedback", "people"],
  wantsNote: "",
  agentic: 4,
  marketing: 2,
  feedback: "no",
  guestPost: "yes",
};

describe("parseGroupApplication", () => {
  it("keeps a no and still accepts the form", () => {
    const parsed = parseGroupApplication(valid);
    expect(parsed).toMatchObject({ email: "ada@example.com", feedback: false, guestPost: true, agentic: 4 });
  });

  it("rejects a missing email and an out of range score", () => {
    expect(parseGroupApplication({ ...valid, email: "nope" })).toBe("Enter a valid email address.");
    expect(parseGroupApplication({ ...valid, marketing: 11 })).toBe("Rate getting work in front of people from 1 to 10.");
    expect(parseGroupApplication({ ...valid, agentic: 0 })).toBe("Rate the agentic era from 1 to 10.");
    expect(parseGroupApplication({ ...valid, wants: [] })).toBe("Pick at least one thing you want from the group.");
    expect(parseGroupApplication({ ...valid, wants: ["nope"] })).toBe("Pick at least one thing you want from the group.");
  });
});
