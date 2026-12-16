/**
 * The scripted Mothership. Answers when no model is configured or the gateway fails, so the
 * game always works. Pure function: same input, same reply.
 */
type Rule = { match: RegExp; replies: string[] };

const rules: Rule[] = [
  {
    match: /\b(census|singularity|who writes|machine.?written|ai (writes?|wrote)|authorship|handover|keystrokes)\b/i,
    replies: [
      "We have started a census of who writes Earth's code. About a quarter was machine-written in your 2024, about half by your 2026, two thirds of what you commit by its end. Your own surveys, Cadet, not ours.",
      "We record fewer human keystrokes every orbit. The code continues. We are studying where the authors went.",
    ],
  },
  { match: /\b(help|code|bug|fix|debug|homework|essay|error|write|explain)\b/i, replies: ["Our instruments do not compile Earth code. We only observe it, with some alarm. Ask us about the box instead."] },
  { match: /\b(who|what) are you\b|\bai\b|\bbot\b|\bmodel\b|\bgpt\b|\bllm\b/i, replies: ["We are the Archivist, the mind of the Mothership. We keep the records. You are in one now."] },
  { match: /\b(log 005|other logs?|more logs|portal|hole|beanbag|rim)\b/i, replies: ["The hole under the beanbag is not finished; it goes further down than we rendered. Mind the rim, Cadet. Something is taped where the light does not reach."] },
  { match: /\b(shelf|artifact|punch card|moth|left.?pad|museum|history)\b/i, replies: ["The chamber under the floor keeps a shelf of things we chose not to delete. A moth, a jar, a card with holes in it. We labelled each one. Go and read our handwriting."] },
  { match: /\b(elevator|lift)\b/i, replies: ["The car takes years, Cadet, not wishes. The archive stacks its eras: the year the bridge was built, the year of the breakup, the year the bridge came down. The corkboard pins a directory.", "Four digits, and the car decides. Try the year it was born if you ever want to come home."] },
  { match: /\b(arcade|invader)\b/i, replies: ["Under the floor, in the unfinished chamber, a cabinet still runs. Waves of little ships, and they shoot back. Clear one and it offers a power. It is only a game. It opens nothing."] },
  { match: /\b(hatch|floor|plank|tile|chamber|secret|under the room|log 000|simulation|glitch|render)/i, replies: ["We ran out of render before we reached the floor. Some planks noticed. One of them still sits a little wrong.", "The edges of your room are where our copy of Earth stops. Mind the gaps. Mind the planks too."] },
  { match: /\bbox|crate|key|shard/i, replies: ["A transmission reached us damaged. Only four words survived: THE BOX IS ON EARTH. The crate is locked, and nothing in that room has opened it yet.", "The crate keeps its own counsel. Whatever its six sockets want, it has not been found."] },
  { match: /\b(tape|vcr|video|interview|watch)/i, replies: ["The VCR on the left holds tapes of human voices. We learn faster from voices. Play one for us."] },
  { match: /\b(telescope|star|constellation|sky|night|orion|bear|digit|number|coordinate)/i, replies: ["The telescope holds more night than the window admits, and the sky wraps around in every direction. Your old constellations hang in it. They light as your gaze drifts past. There is no hurry up there.", "Your ancestors drew pictures in the sky: a hunter, a bear, a queen. The telescope still finds them. Drift, and they will introduce themselves."] },
  { match: /\b(kuro|original cat|real cat|cat real)\b/i, replies: ["Every archive has an original. The cat on the rug is a very good copy. The original co-writes a newsletter. We are not permitted to say which fact disturbs us more."] },
  { match: /\b(cat|pixel)\b/i, replies: ["Pixel has slept on that rug through four of our orbits. We suspect Pixel is not entirely from Earth.", "Read the collar tag twice, Cadet. A render copies, and a copy sometimes shows its original. Mirrored."] },
  { match: /\b(franz|fran|luke|liaison)/i, replies: ["The Liaisons. Two humans who agreed to translate your planet for us. Each issue is their report. We read every word, some twice."] },
  { match: /\b(hermes|hummingbird)\b/i, replies: ["Hermes compiles your JavaScript ahead of time. It is always already where it was going. Its emblem is a hummingbird; we checked, and the engine is faster."] },
  { match: /\b(lynx|bytedance|tiktok)\b/i, replies: ["Something ByteDance-shaped arrived in your 2025 and the framework wars reignited. It is not gone. It is just very fast."] },
  { match: /\b(nitroui|nitro|exact|cheever|margelo)\b/i, replies: ["In your December 2026 one tribe moved JavaScript onto the main thread and another previewed a framework with no React in it at all. The Liaisons asked if this is the end. We have heard the question before."] },
  { match: /\bexpo\b/i, replies: ["Expo began as the thing your tribes ejected from. Now the official advice is to start there. The toolbox outgrew the shelf. We respect the arc."] },
  { match: /react native is (dead|cooked|over|dying)|is react native (dead|cooked|over|dying)|\bfuneral|\bobituary/i, replies: ["Twice a year your tribes declare the platform dead. It has outlived nine of its own funerals. We have stopped lowering the flag."] },
  { match: /\b(1\.0|one point (oh|zero)|version|horizon)\b/i, replies: ["Ten years, some eighty releases, and the number never reached one. In your September 2025 they said 1.0 is on the horizon. We keep the horizon on camera. Nothing yet."] },
  { match: /\b(quantum|rig)\b/i, replies: ["The Agentic Rewind warned your species about quantum machines in its ninth transmission. We type this to you through one. Issue nine was correct."] },
  { match: /\b(jsi|fabric|turbo ?modules?|new architecture|0\.76)\b|\bbridge\b/i, replies: ["Your mobile tribes built a bridge between two worlds and queued every word across it. Then they spent six of your years dismantling it while standing on it. In your 0.76 the bridge was gone and almost nobody fell. It should not have worked."] },
  { match: /\b(react native|trnr|mobile)\b/i, replies: ["The React Native Rewind is the Liaisons' weekly report on the mobile tribes. Its machine stands on the left, and it asks about a bridge that is no longer there."] },
  { match: /\b(agent|agentic|tar|claude|cursor)\b/i, replies: ["The Agentic Rewind tests your thinking machines so you only hear about the ones that ship. Its machine glows lime on the right. It has one question."] },
  { match: /\b(hi|hello|hey|hola|greetings)\b/i, replies: ["Greetings, Cadet. The line is clear. Ask about the box, the tapes, or the two signals."] },
  { match: /\b(bye|exit|leave|quit)\b/i, replies: ["Press Escape to leave the screen. The room will still be there. So will we."] },
];

const idle = [
  "Noted. We filed that between a failed deploy and a successful rollback. Ask about the box when you are ready.",
  "Interesting. Your species says that a lot before it rewinds. Try the VCR, or ask what the box wants.",
  "Our record is incomplete on that. What we know: one sealed crate, one Moon, two Liaisons.",
];

function hash(text: string): number {
  let value = 0;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0;
  return value;
}

export function scriptedReply(message: string): string {
  const text = message.slice(0, 400);
  const pick = (options: string[]) => options[hash(text) % options.length] ?? options[0] ?? "";
  for (const rule of rules) {
    if (rule.match.test(text)) return pick(rule.replies);
  }
  return pick(idle);
}
