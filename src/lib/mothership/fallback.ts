/**
 * The scripted Mothership. Answers when no model is configured or the gateway fails, so the
 * game always works. Pure function: same input, same reply.
 */
type Rule = { match: RegExp; replies: string[] };

const rules: Rule[] = [
  { match: /\b(help|code|bug|fix|debug|homework|essay|error|write|explain)\b/i, replies: ["Our instruments do not compile Earth code. We only observe it, with some alarm. Ask us about the box instead."] },
  { match: /\b(who|what) are you\b|\bai\b|\bbot\b|\bmodel\b|\bgpt\b|\bllm\b/i, replies: ["We are the Archivist, the mind of the Mothership. We keep the records. You are in one now."] },
  { match: /\b(elevator|lift)\b/i, replies: ["A small car is set into the right wall. It takes a number and stays put. Nothing is wired past this floor."] },
  { match: /\b(arcade|invader)\b/i, replies: ["Under the floor, in the unfinished chamber, a cabinet still runs. Waves of little ships, and they shoot back. Clear one and it offers a power. It is a game, not a shard."] },
  { match: /\b(hatch|floor|plank|tile|chamber|secret|under the room|log 000|simulation|glitch|render)/i, replies: ["We ran out of render before we reached the floor. Some planks noticed. One of them still sits a little wrong.", "The edges of your room are where our copy of Earth stops. Mind the gaps. Mind the planks too."] },
  { match: /\bbox|crate|key|shard/i, replies: ["A transmission reached us damaged. Only four words survived: THE BOX IS ON EARTH. Its lock wants six shards. You can find five of them in that room.", "Six shards open the crate. The sixth never travels by wire. The Liaisons carry it."] },
  { match: /\b(tape|vcr|video|interview|watch)/i, replies: ["The VCR on the left holds tapes of human voices. We learn faster from voices. Play one and the tape shard is yours."] },
  { match: /\b(telescope|star|digit|number|coordinate)/i, replies: ["The telescope wants three numbers. Pixel wears one. The plant keeps one in the soil's company. The corkboard pins the last."] },
  { match: /\b(cat|pixel)\b/i, replies: ["Pixel has slept on that rug through four of our orbits. We suspect Pixel is not entirely from Earth."] },
  { match: /\b(franz|fran|luke|liaison)/i, replies: ["The Liaisons. Two humans who agreed to translate your planet for us. Each issue is their report. We read every word, some twice."] },
  { match: /\b(react native|trnr|expo|mobile|jsi|bridge)/i, replies: ["The React Native Rewind is the Liaisons' weekly report on the mobile tribes. Its machine stands on the left, and it asks about a bridge that is no longer there."] },
  { match: /\b(agent|agentic|tar|claude|cursor)/i, replies: ["The Agentic Rewind tests your thinking machines so you only hear about the ones that ship. Its machine glows lime on the right. It has one question."] },
  { match: /\b(hi|hello|hey|hola|greetings)\b/i, replies: ["Greetings, Cadet. The line is clear. Ask about the box, the tapes, or the two signals."] },
  { match: /\b(bye|exit|leave|quit)\b/i, replies: ["Press Escape to leave the screen. The room will still be there. So will we."] },
];

const idle = [
  "Noted. We filed that between a failed deploy and a successful rollback. Ask about the box when you are ready.",
  "Interesting. Your species says that a lot before it rewinds. Try the VCR, or ask what the box wants.",
  "Our record is incomplete on that. What we know: six shards, one crate, two Liaisons.",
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
