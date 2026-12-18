import { describe, expect, it } from "vitest";
import type { GroupApplication } from "./apply";
import { groupLetter, notifyRecipients } from "./notify";

const app: GroupApplication = {
  name: "Ada",
  email: "ada@example.com",
  workplace: "Independent",
  role: "Engineer",
  workingOn: "A small app",
  moveForward: "A small app",
  wants: ["feedback", "people"],
  wantsNote: "A reading group",
  agentic: 4,
  marketing: 2,
  feedback: false,
  guestPost: true,
};

describe("group notify", () => {
  it("writes a readable letter and splits the inbox list", () => {
    const letter = groupLetter(app);
    expect(letter.subject).toBe("Group signup: Ada");
    expect(letter.text).toContain("Ada <ada@example.com>");
    expect(letter.text).toContain("Feedback on what I'm building");
    expect(letter.text).toContain("A reading group");
    expect(notifyRecipients({ GROUP_NOTIFY_TO: " a@b.com, c@d.com " } as unknown as NodeJS.ProcessEnv)).toEqual(["a@b.com", "c@d.com"]);
    expect(notifyRecipients({} as unknown as NodeJS.ProcessEnv)).toEqual(["luke@thereactnativerewind.com", "fran@thereactnativerewind.com"]);
  });
});