"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import QRCode from "qrcode";
import { SoundToggle } from "@/game/SoundToggle";
import { sound } from "@/game/sound";
import { buildScreenFade, buildVoid, spawnDrifter, type Drifter } from "@/game/sim";
import { GROUP_WANTS } from "@/lib/group/apply";

const STEPS = ["name", "profession", "project", "wants", "scores", "commit"] as const;
const WHATSAPP = "https://chat.whatsapp.com/HYwgiw0npq85QDonmFS1YR";
type Step = (typeof STEPS)[number] | "done";

type Answers = {
  name: string;
  email: string;
  workplace: string;
  role: string;
  workingOn: string;
  moveForward: string;
  wants: string[];
  wantsNote: string;
  agentic: number | null;
  marketing: number | null;
  feedback: boolean | null;
  guestPost: boolean | null;
};

const EMPTY: Answers = {
  name: "",
  email: "",
  workplace: "",
  role: "",
  workingOn: "",
  moveForward: "",
  wants: [],
  wantsNote: "",
  agentic: null,
  marketing: null,
  feedback: null,
  guestPost: null,
};

/** The shout from 300, through "Spartans, what is your profession?" Played inside the box. */
const CLIP = "/video/profession.mp4?v=2";

export function GroupForm() {
  const [step, setStep] = useState<Step>("name");
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [hp, setHp] = useState("");
  const [glitch, setGlitch] = useState(false);
  const [clip, setClip] = useState(false);

  const index = step === "done" ? STEPS.length : STEPS.indexOf(step);

function finishClip() {
    setClip(false);
    setStep("profession");
    setGlitch(true);
    sound.play("glitch");
    window.setTimeout(() => setGlitch(false), 320);
  }

  function set<K extends keyof Answers>(key: K, value: Answers[K]) {
    setAnswers((current) => ({ ...current, [key]: value }));
    setError(null);
  }

  function problem(): string | null {
    if (step === "name") {
      if (!answers.name.trim()) return "Enter your name.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answers.email.trim())) return "Enter a valid email address.";
    }
    if (step === "profession") {
      if (!answers.workplace.trim()) return "Say where you work.";
      if (!answers.role.trim()) return "Say your title.";
    }
    if (step === "project" && answers.workingOn.trim().length < 20) return "Give it a few sentences.";
    if (step === "wants" && answers.wants.length === 0) return "Pick at least one.";
    if (step === "scores") {
      if (answers.agentic === null) return "Pick a number for the agentic era.";
      if (answers.marketing === null) return "Pick a number for getting work in front of people.";
    }
    if (step === "commit") {
      if (answers.feedback === null) return "Pick yes or no.";
      if (answers.guestPost === null) return "Pick yes or no.";
    }
    return null;
  }

  function flash(then: () => void) {
    setGlitch(true);
    window.setTimeout(() => {
      then();
      window.setTimeout(() => setGlitch(false), 280);
    }, 160);
  }

  async function next(event?: FormEvent) {
    event?.preventDefault();
    if (clip || glitch || sending) return;
    sound.unlock();
    const issue = problem();
    setError(issue);
    if (issue) {
      sound.play("glitch");
      return;
    }
    const at = STEPS.indexOf(step as (typeof STEPS)[number]);
    if (step === "name") {
      sound.play("glitch");
      setGlitch(true);
      window.setTimeout(() => setClip(true), 220);
      return;
    }
    if (at < STEPS.length - 1) {
      sound.play("click");
      flash(() => setStep(STEPS[at + 1]!));
      return;
    }
    sound.play("subscribe");
    setSending(true);
    try {
      const response = await fetch("/api/group", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...answers, hp_field: hp }),
      });
      const body = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !body?.ok) {
        setError(body?.error ?? "Something went wrong. Try again.");
        setSending(false);
        sound.play("glitch");
        return;
      }
      flash(() => setStep("done"));
    } catch {
      setError("Something went wrong. Try again.");
      setSending(false);
      sound.play("glitch");
    }
  }

  function back() {
    if (clip || glitch) return;
    const at = STEPS.indexOf(step as (typeof STEPS)[number]);
    if (at <= 0) return;
    sound.unlock();
    sound.play("close");
    setError(null);
    flash(() => setStep(STEPS[at - 1]!));
  }

  function typed(key: keyof Answers, value: string) {
    sound.unlock();
    sound.play("type");
    set(key, value);
  }

  return (
    <main className={`group-screen${glitch ? " is-glitching" : ""}`}>
      <VoidField />
      <form className={`group-box${clip ? " is-clip" : ""}`} onSubmit={next} onPointerDown={() => sound.unlock()} noValidate>
        <header className="group-head">
          <p className="group-dots" aria-label={step === "done" ? "Done" : `Step ${index + 1} of ${STEPS.length}`}>
            {STEPS.map((item, i) => (
              <span key={item} className={i === index ? "is-on" : i < index ? "is-done" : ""} />
            ))}
          </p>
          <SoundToggle />
        </header>

        {step === "name" && (
          <>
            <h1 className="group-title">You're expected, Cadet!</h1>
            <p className="group-line">Earth developers, the agentic era is already out here. Come aboard. Finish this transmission and the group link is on the last screen.</p>
            <Field label="Name" value={answers.name} onChange={(value) => typed("name", value)} autoFocus />
            <Field label="Email" type="email" value={answers.email} onChange={(value) => typed("email", value)} />
          </>
        )}

        {step === "profession" && !clip && (
          <>
            <h1 className="group-title">What is your profession?</h1>
            <p className="group-line">Where you work, and what you do there. Independent is fine.</p>
            <Field label="Where do you work?" value={answers.workplace} onChange={(value) => typed("workplace", value)} autoFocus placeholder="Company, or independent" />
            <Field label="What's your title?" value={answers.role} onChange={(value) => typed("role", value)} placeholder="Engineer, founder, designer…" />
          </>
        )}

        {step === "project" && (
          <>
            <h1 className="group-title">What are you working on?</h1>
            <p className="group-line">A few sentences. What it is, where it stands, and what you want to move forward.</p>
            <textarea
              className="group-area"
              value={answers.workingOn}
              autoFocus
              rows={8}
              placeholder="I'm building… It's at… I want to…"
              onChange={(event) => typed("workingOn", event.target.value)}
            />
          </>
        )}

        {step === "wants" && (
          <>
            <h1 className="group-title">What do you want from the group?</h1>
            <p className="group-line">Pick any that fit. The box under them is optional.</p>
            <div className="group-picks">
              {GROUP_WANTS.map((item) => {
                const on = answers.wants.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={on ? "is-on" : ""}
                    aria-pressed={on}
                    onClick={() => {
                      sound.play(on ? "uncheck" : "check");
                      set(
                        "wants",
                        on ? answers.wants.filter((id) => id !== item.id) : [...answers.wants, item.id],
                      );
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <label className="group-field">
              <span>Anything else?</span>
              <textarea
                className="group-area group-area-short"
                value={answers.wantsNote}
                rows={3}
                placeholder="Optional"
                onChange={(event) => typed("wantsNote", event.target.value)}
              />
            </label>
          </>
        )}

        {step === "scores" && (
          <>
            <h1 className="group-title">Where do you stand?</h1>
            <Scale
              label="How prepared do you feel for the agentic era?"
              value={answers.agentic}
              onChange={(value) => {
                sound.play("tick");
                set("agentic", value);
              }}
            />
            <Scale
              label="How prepared do you feel to get your work in front of other people?"
              value={answers.marketing}
              onChange={(value) => {
                sound.play("tick");
                set("marketing", value);
              }}
            />
          </>
        )}

        {step === "commit" && (
          <>
            <h1 className="group-title">One commitment</h1>
            <p className="group-line">Either answer still gets the invite. This is you saying it out loud.</p>
            <YesNo
              label="Will you give feedback to other developers in the group?"
              value={answers.feedback}
              onChange={(value) => {
                sound.play(value ? "check" : "uncheck");
                set("feedback", value);
              }}
            />
            <YesNo
              label="Will you write guest posts, in your own voice, not with AI?"
              value={answers.guestPost}
              onChange={(value) => {
                sound.play(value ? "check" : "uncheck");
                set("guestPost", value);
              }}
            />
          </>
        )}

        {step === "done" && <Done />}

        {error && (
          <p className="group-error" role="alert">
            {error}
          </p>
        )}

        <label className="term-hp">
          Company website
          <input value={hp} onChange={(event) => setHp(event.target.value)} tabIndex={-1} autoComplete="off" />
        </label>

        {step !== "done" && !clip && (
          <div className="group-actions">
            {index > 0 && (
              <button type="button" className="group-back" onClick={back}>
                Back
              </button>
            )}
            <button type="submit" className="term-send" disabled={sending}>
              {step === "commit" ? (sending ? "Sending…" : "Send") : "Continue"}
            </button>
          </div>
        )}

        {clip && <Clip onDone={finishClip} />}
      </form>
    </main>
  );
}

function Clip({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const muted = useSyncExternalStore(
    (listener) => sound.subscribe(listener),
    () => sound.muted,
    () => true,
  );

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = muted;
    if (!muted) void video.play().catch(() => undefined);
  }, [muted]);

  return (
    <div className="group-clip">
      <video ref={ref} src={CLIP} autoPlay playsInline muted={muted} onEnded={onDone} />
      <SoundToggle className="group-clip-sound" />
      <div className="group-actions group-clip-actions">
        <button type="button" className="term-send" onClick={onDone}>
          Skip
        </button>
      </div>
    </div>
  );
}

function Done() {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(WHATSAPP, { margin: 1, width: 440, color: { dark: "#010803", light: "#ffffff" } }).then(setSrc);
  }, []);
  return (
    <>
      <h1 className="group-title">You're in.</h1>
      <p className="group-line">Scan this, or tap the link, to join the group.</p>
      {src && <img className="group-qr" src={src} alt="WhatsApp group QR code" />}
      <p className="group-line">
        <a className="group-join" href={WHATSAPP}>
          Open the WhatsApp group
        </a>
      </p>
      <div className="group-actions">
        <a className="term-send" href="/">
          Exit
        </a>
      </div>
    </>
  );
}

/** The same wireframe void, drifting pixels and edge dither as the room. */
function VoidField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const scale = 3;
    let mapW = 1;
    let mapH = 1;
    let origin = { x: 0, y: 0 };
    let drifters: Drifter[] = [];
    let frame = 0;

    const layout = () => {
      mapW = Math.max(32, Math.round(window.innerWidth / scale * 0.8));
      mapH = Math.max(32, Math.round(window.innerHeight / scale * 0.8));
      const built = buildVoid(mapW, mapH);
      origin = built.origin;
      canvas.width = built.canvas.width;
      canvas.height = built.canvas.height;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(built.canvas, 0, 0);
      const plate = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const now = performance.now() / 1000;
      drifters = Array.from({ length: 16 }, () => spawnDrifter(mapW, mapH, now - Math.random() * 4));
      const fade = buildScreenFade(canvas.width, canvas.height, 2);
      const loop = (ms: number) => {
        frame = requestAnimationFrame(loop);
        ctx.putImageData(plate, 0, 0);
        const sec = ms / 1000;
        drifters = drifters.filter((d) => sec - d.born < d.life);
        while (drifters.length < 16) drifters.push(spawnDrifter(mapW, mapH, sec));
        for (const d of drifters) {
          const age = (sec - d.born) / d.life;
          const alpha = age < 0.15 ? age / 0.15 : 1 - (age - 0.15) / 0.85;
          if (alpha <= 0) continue;
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.fillStyle = d.color;
          ctx.fillRect(origin.x + d.x + d.vx * (sec - d.born), origin.y + d.y + d.vy * (sec - d.born), d.w, d.h);
        }
        ctx.globalAlpha = 1;
        ctx.drawImage(fade, 0, 0);
      };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    };

    layout();
    window.addEventListener("resize", layout);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", layout);
    };
  }, []);

  return <canvas ref={ref} className="group-void" aria-hidden="true" />;
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  autoFocus,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="term-input group-field">
      <span>{label}</span>
      <input type={type} value={value} placeholder={placeholder} autoFocus={autoFocus} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Scale({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number) => void }) {
  return (
    <fieldset className="group-scale">
      <legend>{label}</legend>
      <div>
        {Array.from({ length: 10 }, (_, n) => n + 1).map((n) => (
          <button key={n} type="button" className={value === n ? "is-on" : ""} aria-pressed={value === n} onClick={() => onChange(n)}>
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function YesNo({ label, value, onChange }: { label: string; value: boolean | null; onChange: (value: boolean) => void }) {
  return (
    <fieldset className="group-yesno">
      <legend>{label}</legend>
      <div>
        <button type="button" className={value === true ? "is-on" : ""} aria-pressed={value === true} onClick={() => onChange(true)}>
          Yes
        </button>
        <button type="button" className={value === false ? "is-on" : ""} aria-pressed={value === false} onClick={() => onChange(false)}>
          No
        </button>
      </div>
    </fieldset>
  );
}
