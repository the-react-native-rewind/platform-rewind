# The Platform Rewind

The publication site for [platformrewind.com](https://platformrewind.com). It sits over Franz Ríos's newsletters. Today those are [The Agentic Rewind](https://theagenticrewind.com) and [The React Native Rewind](https://thereactnativerewind.com).

The landing page is the TRNR homepage treatment: the same type, paper, graffiti underlines, sticker button, and matrix transmission. Newsletter cards and the signup checkboxes both read from `src/lib/newsletters.ts`. Add an entry there, then add a matching adapter in `src/lib/subscribe/providers.ts`.

Logos live in `public/logos/`. The React Native Rewind file is that site's own wordmark. `public/logos/the-agentic-rewind.png` is the approved master (3616×1448, transparent) and is served unchanged (`unoptimized`). The card puts it in a frame locked to 3616:1448, so the letterforms are not stretched. Do not redraw, recolor, or edit that file.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Without provider credentials, development logs the signup and still plays the confirmation animation. The terminal in that animation is labeled as a preview and says nothing was sent.

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, lint, typecheck, the tests and `npm audit --omit=dev --audit-level=high` on every pull request and on pushes to `main`.

## Deploying on Vercel

> [!IMPORTANT]
> **REQUIRED before going live:** add the Vercel WAF rate-limit rule for `POST /api/subscribe` (8 requests per 10 minutes per IP). Steps are under [Abuse limits](#abuse-limits).

Import this repository as a Next.js project. Production needs the env vars below or the form will refuse the signup instead of claiming it worked. Point the domain `platformrewind.com` at the project once the name is registered.

Sponsorship mail in the sponsors section goes to `sponsors@platformrewind.com`. Change `src/lib/sponsors.ts` if that address should be something else.

## How the existing sites subscribe people

The sibling repositories are private and were not readable from this environment. This is what the live sites show.

**The Agentic Rewind** (`https://www.theagenticrewind.com`, Next.js) posts `{ email, signup_location, issue, attribution, ph_distinct_id }` to its own `/api/subscribe`. A missing or invalid email returns `400` with `"Enter a valid email address."` A success body includes `delivery`, and the page treats `"sent"` as a real confirmation email and anything else as a demo. DNS agrees with Resend: `links.theagenticrewind.com` is a CNAME to `links2.resend-dns.com`, and `send.theagenticrewind.com` SPF-includes Amazon SES, which is how Resend sends. The adapter creates a Resend contact (`POST https://api.resend.com/contacts`) and puts it in `RESEND_AGENTIC_SEGMENT_ID`. If you still have a legacy audience id, set `RESEND_AGENTIC_AUDIENCE_ID` instead and the adapter calls `POST /audiences/:id/contacts`.

**The React Native Rewind** (`https://thereactnativerewind.com`, Next.js) posts the same shape of JSON to its own `/api/subscribe`. An empty body returns `400` `"Email is required"`. The content API is Strapi Cloud at `https://studio.thereactnativerewind.com` (media host `methodical-heart-16fce671bc.media.strapiapp.com`). Public collections include `issues` and `events`. Subscriber-shaped routes (`/api/subscribers` and the other names tried) are `404`, so the list is not a public Strapi collection. The sending domain is MailerLite: SPF includes `_spf.mlsend.com`, and the domain carries a `mailerlite-domain-verification` TXT record. `links.thereactnativerewind.com` also points at Resend, which fits the confirmation mail the site asks people to find in Gmail, separate from the list itself. The adapter adds the address with MailerLite's `POST https://connect.mailerlite.com/api/subscribers`. A Strapi write is available only as a fallback when MailerLite is unset and `STRAPI_URL` plus `STRAPI_API_TOKEN` are set.

## Environment variables

| Name | Required for a live list | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes, for The Agentic Rewind | Resend API key |
| `RESEND_AGENTIC_SEGMENT_ID` | One of segment or audience | Segment to add the contact to |
| `RESEND_AGENTIC_AUDIENCE_ID` | One of segment or audience | Legacy audience id, used only when the segment id is empty |
| `RESEND_REACT_NATIVE_SEGMENT_ID` | Alternative for The React Native Rewind | Resend segment id. Used only when `MAILERLITE_API_KEY` is empty, together with `RESEND_API_KEY` |
| `MAILERLITE_API_KEY` | Yes, for The React Native Rewind (unless the Resend segment above is used) | MailerLite API token |
| `MAILERLITE_GROUP_ID` | No | MailerLite group id |
| `MAILERLITE_STATUS` | No | Defaults to `unconfirmed`, so MailerLite sends its double opt-in email (turn double opt-in on in the account). Other values: `active`, `unsubscribed`, `bounced`, `junk` |
| `CONFIRM_SECRET` | Yes, for any Resend list | Secret that signs confirmation links. Generate with `openssl rand -base64 32` |
| `CONFIRM_FROM` | Yes, for any Resend list | Sender of the confirmation email, e.g. `The Agentic Rewind <hello@theagenticrewind.com>`. Must be on a domain verified in Resend |
| `SITE_URL` | No | Public origin for the confirmation link. Falls back to Vercel's production or deployment URL, and never to the request's Host header |
| `STRAPI_URL` | Only if MailerLite and the Resend segment are unset | Strapi origin, no trailing path |
| `STRAPI_API_TOKEN` | Only if MailerLite and the Resend segment are unset | Strapi API token |
| `STRAPI_SUBSCRIBERS_PATH` | No | Defaults to `/api/subscribers` |
| `STRAPI_EMAIL_FIELD` | No | Defaults to `email` |

`VERCEL_ENV=production` without the credentials for a chosen newsletter returns an error for that newsletter. If every chosen newsletter is unconfigured, the response is `503` and the page does not play the success animation. In any other environment, a missing provider is logged as `[platform-rewind] mock subscribe` and the animation runs in preview mode.

### Double opt-in

Nobody is added to a list just because someone typed their address.

- **MailerLite** (The React Native Rewind): the subscriber is created with status `unconfirmed`, and MailerLite sends its own confirmation email. That email goes out only when double opt-in is switched on in the MailerLite account.
- **Resend** (The Agentic Rewind, and The React Native Rewind when it uses the Resend segment): signing up sends a confirmation email from `CONFIRM_FROM`. The link opens `/confirmed/pending#token=…`, a page with a **Confirm** button that POSTs the token to `/api/confirm`. The token sits in the URL fragment, which browsers never send to the server, so it stays out of request logs. Older `?token=…` links still work for now; the page reads the token and removes it from the address bar with `history.replaceState`. A GET to `/api/confirm` never confirms; it only forwards to the pending page (moving the token into the fragment), so mail scanners that open links cannot subscribe anyone. Both POST routes read at most 2 KB of body as a stream, whatever Content-Length claims, and answer `403` to requests a browser marks `Sec-Fetch-Site: cross-site`. The token is an HMAC-SHA256 signature (key `CONFIRM_SECRET`) over the address, the newsletter and an expiry 24 hours out. Nothing is stored before the click. A valid click adds the contact to the segment and redirects to `/confirmed/ok`. An expired or altered token adds nothing and lands on `/confirmed/expired` or `/confirmed/invalid`. Without `CONFIRM_SECRET` and `CONFIRM_FROM`, a Resend list counts as not configured (preview mock in development, a 503 in production). It never falls back to adding the contact directly.
- The Strapi fallback has no confirmation step. It is used only when MailerLite and the Resend segment are both unset.

### Abuse limits

- `/api/subscribe` rejects bodies over 2 KB with a `413`, validates the address, and silently drops signups where the hidden `hp_field` is filled.
- An in-memory rate limit keyed on `x-real-ip` (then the first `x-forwarded-for` entry) allows 8 requests per 10 minutes per address. Entries expire with the window and the map is capped at 5,000 addresses. It is a best-effort guard only: each serverless instance has its own memory, so it does not hold across instances.
- A per-address cooldown allows one confirmation email per address per list every 10 minutes (Resend and MailerLite). A repeat signup gets the same answer but sends nothing. Also in memory, bounded the same way, and per instance.

> [!IMPORTANT]
> **REQUIRED before going live: a Vercel WAF rate-limit rule on `POST /api/subscribe`.**
> The in-memory limits above do not hold across serverless instances. Without the WAF rule, anyone can make the site send confirmation emails to arbitrary addresses, which burns the Resend quota and the sender's reputation. Rate limiting is on every Vercel plan (Hobby gets one rule).
>
> 1. Vercel dashboard → this project → **Firewall** → **Configure** → **+ New Rule**.
> 2. Name: `subscribe rate limit`. If: **Request Path** *Equals* `/api/subscribe` AND **Method** *Equals* `POST`.
> 3. Then: **Rate Limit** → **Fixed Window**, key **IP**, time window **600s**, request limit **8**, action **Too Many Requests (429)**. (Use **Log** first if you want to watch it before it blocks.)
> 4. **Save Rule** → **Review Changes** → **Publish**.
>
> On Pro, a second rule for `POST /api/confirm` with a looser limit is a sensible extra.

### Security headers

`next.config.ts` sets a Content Security Policy, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` and `frame-ancestors 'none'` on every route. The policy allows exactly what the site uses: two YouTube IFrame API script paths (`www.youtube.com/iframe_api`, which exists only on that host, and the `/s/player/` widget script it loads), player frames on `youtube-nocookie.com` and `youtube.com`, thumbnails from `i.ytimg.com`, and the self-hosted reel. Add a host there before embedding anything new. `script-src` keeps `'unsafe-inline'` because Next.js inlines its bootstrap scripts and a nonce would make every page dynamic.

One address can succeed while another fails. The response is `207` and the animation names both outcomes. The form also ignores a filled honeypot field named `hp_field`.

## Interviews and podcasts

Episodes live in `src/lib/videos.ts`. They come from the public YouTube feed of The Platform Rewind channel (`https://www.youtube.com/feeds/videos.xml?channel_id=UC0zRY459oOhRE6UoHjIwTvQ`). Shorts are left out.

Each entry has `videoId`, `title`, `guest`, `date` (YYYY-MM-DD), `show` (`TRNR`, `TAR` or `Platform`) and `kind` (`interview` or `podcast`).

Who gets the big slot on the homepage and at the top of `/interviews`:

- **By default**, the newest visible episode. Add a new video with today's date and it takes the spotlight.
- **`featured: true`** pins a specific episode to the spotlight, whatever its date. Only set it on one entry.
- **`demote: true`** keeps an episode in the grid but stops it taking the spotlight automatically. Use it for an older catch-up upload that went live after a newer one.
- **`hidden: true`** removes an episode from the site, for private, unlisted or not-yet-live videos. Delete the flag when it goes public.

Embeds are click-to-load: a YouTube thumbnail with a play button, swapped for a `youtube-nocookie.com` iframe only when someone presses play.
