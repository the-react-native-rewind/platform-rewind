# The Platform Rewind: Mothership

The old Platform Rewind site (landing, interviews, cassette lab, Win95 PC) is archived on
`archive/platform-rewind-site-v1`. `main` becomes a small pixel game: a room, a quantum rig and a
mothership on the other end of the wire. The game's job is to make someone subscribe to The React
Native Rewind and/or The Agentic Rewind, and then to give them a reason to keep coming back.

## 1. Lore

### Tone

Dry, curious, a little lonely. The Mothership is an archivist, not a villain and not a mascot. It
speaks in short transmissions, says "we", and finds Earth developers fascinating in the way a
naturalist finds beetles fascinating. Jokes come from taking developer life literally ("You rewind
your history and call it git. We call it a time machine with poor documentation."). Never cruel,
never cringe, never long.

### Characters

| Who | What they are |
| --- | --- |
| **The Mothership** | A ship parked behind the Moon. Its mind is the *Archivist*. It has recorded Earth developer signals for a very long time and cannot understand why humans keep shipping, breaking and rewinding. |
| **The Liaisons** | Franz and Luke. Two humans who agreed to translate Earth for the ship. Every newsletter issue is their weekly report: The React Native Rewind and The Agentic Rewind. |
| **The Cadet** | The player. Small, chunky, orange hoodie. Walked into the Rewind Room and found the rig on. |
| **Pixel** | The cat that lives in the room. Sleeps on the rug. Knows more than it lets on. |

### The mystery arc

1. **Contact.** The rig is on. The Mothership asks the cadet to tune in (subscribe). The link
   gives the first shard of the Rewind Key.
2. **The broken transmission.** The Mothership admits why it is talking to strangers: a message
   came through damaged. All it says is *THE BOX IS ON EARTH*. Long ago the ship dropped a sealed
   box. Its lock is a key split into six shards.
3. **Calibration.** The ship learns from human voices and human machines: play an interview tape on
   the VCR, and answer the two newsletter machines (one riddle each). Each gives a shard.
4. **Coordinates.** Three numbers are hidden around the room (the cat's collar, the plant pot, the
   corkboard). Typed into the telescope they point at the sky and give the fifth shard.
5. **Rendezvous.** The sixth shard never travels by wire. The Liaisons carry it and hand it over in
   person (at a meetup, a conference, a recording). It is a phrase or a QR card that unlocks the
   last slot.
6. **Delivery.** With six shards the crate in the corner opens and asks for a delivery address.
   A real box arrives.

### Puzzle pieces (shards)

| # | Shard | Where | How |
| --- | --- | --- | --- |
| 1 | Signal | Quantum rig | Subscribe in the terminal, or arrive with a signed link from TRNR or TAR. |
| 2 | Tape | VCR | Play any interview tape. |
| 3 | Agent | The Agentic Rewind machine | Riddle: what an agent needs before it acts. |
| 4 | Bridge | The React Native Rewind machine | Riddle: what replaced the bridge (JSI). |
| 5 | Star | Telescope | Code from the collar, the pot and the corkboard. |
| 6 | Liaison | In person | Franz or Luke hand it over. Not reachable online. |

State lives in `localStorage` (`tpr.shards.v1`). Nothing in it is a secret: shards 1 to 5 are a
game, not a prize gate. Shard 6 and the box must be checked on the server (section 6, phase 2),
because they lead to a real delivery.

## 2. The room

One screen, 24 by 14 tiles of 16 px (384 by 224 native pixels), drawn at an integer scale. It fits a
1280 by 720 window at 3x and a 1920 by 1080 window at 4x without scrolling. On a phone the same room
is drawn at 3x and the camera follows the cadet, who stays centred; a d-pad and an action button sit
under the thumbs, and tapping the floor walks there.

```
   0         1         2
   0123456789012345678901234
 0 ##CORK##[== QUANTUM ==]##WINDOW##
 1 ##BOARD#[== SCREEN  ==]##(stars)#
 2 ########[=============]#########
 3 ........|rig  console|.....T....      T telescope
 4 ........|qubit tubes|...........
 5 .VCR.......................  ..
 6 .TV....................AGENT.
 7 .tapes.........rug.....machine
 8 ..............Pixel.........
 9 .RN...........................
10 .machine.............BOX......
11 ..........................PLANT
12 ...........door.............
```

| Interactable | Does |
| --- | --- |
| **Quantum rig** (top, the big screen) | Zooms into the Mothership terminal: signup, then chat. |
| **VCR and CRT** | Opens the tape deck: the real interviews from `src/lib/videos.ts`, played in a youtube-nocookie frame inside a pixel TV. Gives shard 2. |
| **The Agentic Rewind machine** (lime cabinet) | Lore, a link to theagenticrewind.com, subscribe for TAR, and its riddle (shard 3). |
| **The React Native Rewind machine** (cream and violet cabinet) | Same for TRNR (shard 4). |
| **Corkboard** | The Liaisons' signal log; one pinned note carries a digit. |
| **Pixel the cat** | Cute dialog; the collar tag carries a digit. |
| **Plant** | An Earth plant that leans toward the window; the pot carries a digit. |
| **Telescope** | Code entry. The right three digits give shard 5. |
| **The Box** | Six locks, shows which shards you hold, explains the last one. |

Controls: WASD or arrows to walk, E, Enter or Space to use, Esc to leave. Every interactable is
also a real button in an off-screen list, so the room works with a keyboard and a screen reader.

## 3. Model choice

The Mothership needs a short, in-character reply in under a second, many times a day, for almost
nothing. That is a small hosted model with a strong system prompt, not a big model and not our own
GPU.

### Cost per message

A message sends about 2,500 tokens of system prompt and lore, plus up to 1,000 tokens of recent
history, and gets back about 120 tokens (replies are capped at 180). Prices are the AI Gateway list
prices on 9 Dec 2026, per million tokens.

| Model | In / out | Per message | 10k msgs / month | 50k msgs / month |
| --- | --- | --- | --- | --- |
| `google/gemini-2.5-flash-lite` (default) | $0.10 / $0.40 | ~$0.0004 | ~$4 | ~$20 |
| `openai/gpt-4.1-nano` | $0.10 / $0.40 | ~$0.0004 | ~$4 | ~$20 |
| `openai/gpt-4o-mini` | $0.15 / $0.60 | ~$0.0006 | ~$6 | ~$30 |
| `anthropic/claude-haiku-5.5` | $0.10 / $0.50 | ~$0.0004 | ~$4 | ~$21 |
| `google/gemini-3-flash` | $0.50 / $3.00 | ~$0.0021 | ~$21 | ~$105 |
| Self-hosted 8B open model (always-on GPU) | fixed | n/a | $150 to $400 | $150 to $400 |

**Recommendation:** `google/gemini-2.5-flash-lite` through Vercel AI Gateway. It is the cheapest
model that holds a voice well, it is fast to first token, and it is not a reasoning model, so it
does not burn hidden tokens. Switch by setting `AI_GATEWAY_MODEL`; nothing else changes. The
AI Gateway budget on the project (for example $25 a month) is the real cost cap. The in-memory
limits in the route only slow a single client down, per serverless instance.

**Auth:** on Vercel the route uses the project's OIDC token automatically (`ai` package, plain
`provider/model` strings), so no key is stored. Locally or off Vercel, set `AI_GATEWAY_API_KEY`.
With no credentials at all, or when the gateway errors, the Mothership answers from a scripted
fallback (`src/lib/mothership/fallback.ts`), so the game never breaks.

### Tone, lore and guardrails

- `src/lib/mothership/lore.ts` holds the system prompt and the lore file the model is allowed to
  use. Facts about the newsletters come only from that file.
- Guardrails in the prompt: stay in character, two to four short sentences, no help with code,
  homework or anything off-topic (the Mothership politely declines in character), never claims to
  be a language model, never invents dates, prizes or facts about Franz, Luke or the newsletters,
  never asks for personal data.
- Guardrails in the route: the model is only called with a signed access token, minted when a
  signup is confirmed (`/api/confirm` redirects to `/confirmed/ok#access=…`) or by a valid
  cross-site link; a pending signup gets scripted replies. Per-instance, best-effort limits: 20
  messages per IP per 10 minutes, 60 per token per day, a daily ceiling on model calls. The last 12
  messages only, each cut to 400 characters; body capped at 8 KB; cross-site requests rejected;
  output capped at 180 tokens. None of these replaces the AI Gateway budget.

### Fine-tuning later

When there are a few thousand real conversations (stored only with consent), distil them into a
small open model: `google/gemma-4-26b-a4b-it` or `meta/llama-3.1-8b` with a LoRA on the
Mothership's voice. Serve it through AI Gateway if a provider hosts the tuned weights, or on a
small inference host. It is worth it only if the voice drifts with prompting alone or volume passes
about 200k messages a month. Until then the prompt and the lore file are cheaper to change.

## 4. Cross-site link (TRNR and TAR subscribers)

A subscriber of TRNR or TAR should land in the game already linked. An unsigned `?subscribed=1`
would let anyone skip the signup, so the link carries a signed token in the same format as our
confirmation token.

```
key    = HMAC-SHA256(REWIND_LINK_SECRET, "rw:link")
token  = base64url(claims) "." base64url(HMAC-SHA256(key, base64url(claims)))
claims = { k: "link", s: "trnr" | "tar", l: ["react-native"] | ["agentic"], x: <expiry ms>, i: <random id> }
url    = https://platformrewind.com/#rw=<token>
```

- No email in the token. The game only needs to know that the visitor is a confirmed subscriber.
- In the fragment, so it never reaches server logs, analytics or a `Referer`.
- The page reads the fragment, removes it with `history.replaceState`, and posts it to
  `/api/access`. The server checks the signature and expiry (7 days) and returns an access token
  for the chat. The client stores it in `localStorage`.
- `REWIND_LINK_SECRET` is one shared secret set on all three Vercel projects. Each token kind
  derives its own key from it (`"rw:link"`, `"rw:access"`), so the sister sites can only mint
  links. Access tokens can use `REWIND_ACCESS_SECRET`, which only this site holds.
- Only the fragment is read. A `?rw=` query is ignored, so a token never lands in request logs.

### Changes TRNR and TAR need (patches on local branches only, not pushed)

- `lib/platform-rewind-link.ts`: `platformRewindLink(source)` signs the claims above.
- The confirm page, on `confirmed`: a second action, "Open the Mothership", pointing at the signed
  link. It renders only when `PLATFORM_REWIND_LINK_SECRET` is set, so the old sites keep not linking
  to Platform Rewind until Franz turns it on.
- A unit test that signs and checks the format.

Branches: `feat/platform-rewind-link` in `/workspace/trnr-edit` and `/workspace/tar-edit`.

## 5. Engine and art

- **No game engine.** One `<canvas>` with the 2D context, a `requestAnimationFrame` loop and about
  600 lines of TypeScript. Phaser or PixiJS would add 300 KB to 1 MB for features the room does
  not use (physics, scene graphs, WebGL batching). The room is one screen with ten objects.
- **Every pixel is ours.** Sprites are drawn in code from rectangles at native resolution
  (`src/game/art.ts`). No downloaded sprite sheets, no generated images.
- **Crisp:** the room renders to a 384 by 224 offscreen canvas, then is copied to the screen at an
  integer scale with `imageSmoothingEnabled = false` and `image-rendering: pixelated`. Only the
  zoom into the rig uses fractional scale, for about a second.
- **Lean:** the only new runtime dependency is `ai` (server only, the AI Gateway client with OIDC).
  The old site's Font Awesome, motion, toast, spinner and Tailwind dependencies are gone.
- **Reduced motion:** no walk-up, no zoom, no flicker, no glyph rain; the terminal appears at once.
  A "Skip intro" button is always on screen during the intro, and returning visitors skip it.
- **Fonts:** VT323 for the terminal, Silkscreen for the room labels. Both are open fonts served by
  `next/font`, so they are self-hosted at build time.

## 6. Phases

1. **This PR.** Walk-up and zoom, the terminal signup on the existing subscribe API, the chat with
   fallback, the room, the tape deck, the two machines, five shards, mobile controls.
2. **Shard 6 and the box.** Signed in-person codes (one per event, HMAC like the link), a server
   check, a claim form for the delivery address behind the six-shard check, stored in Supabase or
   Resend contacts. Needs Franz to decide what is in the box and how many.
3. **Episodes.** A new transmission each time an issue ships (the Mothership "reads" the latest
   issue), so the room changes week to week.
4. **Fine-tune** if volume or voice drift justify it (section 3).

## 7. Decisions for Franz

- Turn on the TRNR and TAR links (they reverse the "old sites do not link to Platform Rewind" rule).
- What is in the box, how many boxes, and who can claim one (anyone with six shards, or one per event).
- The AI Gateway budget cap.
- Whether to keep chat transcripts (with consent) for a later fine-tune. Default: nothing is stored.
