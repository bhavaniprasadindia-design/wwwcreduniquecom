import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  Sparkles,
  Star,
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * Front-end-only review tap-flow. No backend, no database, no analytics, no
 * email, no link tracking. The person taps through a few quick choices, we
 * assemble a natural-sounding review sentence they can edit, copy it to the
 * clipboard, and send them straight to the real Google review link.
 */

// The real Google review link — a plain destination, nothing attached.
const GOOGLE_REVIEW_URL = "https://g.page/r/CbpyowJI5idJEBM/review";

const PEOPLE = [
  "Bhavani Prasad",
  "The CredUnique team",
  "My relationship manager",
  "Someone at CredUnique",
] as const;

const SERVICES = [
  "a home loan",
  "a business loan",
  "a loan against property",
  "a personal loan",
  "a balance transfer & top-up",
  "working capital funding",
  "improving my credit readiness",
  "financial guidance",
] as const;

type ExperienceKey = "excellent" | "good" | "okay";
const EXPERIENCES: { key: ExperienceKey; label: string; word: string }[] = [
  { key: "excellent", label: "Excellent", word: "excellent" },
  { key: "good", label: "Good", word: "good" },
  { key: "okay", label: "Okay", word: "okay" },
];

const STANDOUTS = [
  "quick responses",
  "clear guidance",
  "a great interest rate",
  "honest advice",
  "smooth paperwork",
  "patient support",
  "fast approval",
  "a professional team",
] as const;

/** Join a list into readable prose: "a, b and c". */
function joinNatural(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Capitalize the first letter of a sentence. */
function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

interface Answers {
  person: string;
  service: string;
  experience: ExperienceKey;
  standouts: string[];
  note: string;
}

/**
 * Varied sentence templates so no two reviews read identically. Each returns a
 * complete, natural review. We pick one at random when the preview is built.
 */
function buildTemplates(a: Answers): string[] {
  const expWord = EXPERIENCES.find((e) => e.key === a.experience)?.word ?? "good";
  const stood = joinNatural(a.standouts);
  const note = a.note.trim();

  const templates: string[] = [];

  templates.push(
    cap(
      `${a.person} helped me with ${a.service} and it was an ${expWord} experience.` +
        (stood ? ` What stood out was ${stood}.` : ""),
    ),
  );

  templates.push(
    cap(
      `I had ${expWord === "okay" ? "an okay" : `a really ${expWord}`} experience getting ${a.service} with CredUnique.` +
        (stood ? ` I especially appreciated ${stood}.` : "") +
        ` Thanks to ${a.person} for the help.`,
    ),
  );

  templates.push(
    cap(
      `Worked with ${a.person} for ${a.service}.` +
        (stood ? ` They provided ${stood}.` : "") +
        ` Overall, ${expWord === "okay" ? "an okay" : `an ${expWord}`} experience.`,
    ),
  );

  templates.push(
    cap(
      `${a.person} guided me through ${a.service} from start to finish.` +
        (stood ? ` I got ${stood}.` : "") +
        ` It was ${expWord === "okay" ? "an okay" : `an ${expWord}`} experience overall.`,
    ),
  );

  templates.push(
    cap(
      `Reached out to CredUnique for ${a.service} and ${a.person} took care of it.` +
        (stood ? ` The best part was ${stood}.` : "") +
        ` ${expWord === "okay" ? "An okay" : `An ${expWord}`} experience.`,
    ),
  );

  return templates.map((t) => (note ? `${t} ${cap(note)}` : t));
}

export const Route = createFileRoute("/review")({
  head: () => ({
    meta: [
      { title: "Share Your Experience — CredUnique" },
      {
        name: "description",
        content:
          "Tell us about your experience with CredUnique in a few quick taps, then share it on Google.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Share Your Experience — CredUnique" },
      {
        property: "og:description",
        content: "A quick, tap-only way to share your CredUnique experience on Google.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReviewPage,
});

type Step = 0 | 1 | 2 | 3 | 4 | 5;
const TOTAL_STEPS = 6;

function ReviewPage() {
  const [step, setStep] = useState<Step>(0);
  const [person, setPerson] = useState<string>("");
  const [service, setService] = useState<string>("");
  const [experience, setExperience] = useState<ExperienceKey | "">("");
  const [standouts, setStandouts] = useState<string[]>([]);
  const [note, setNote] = useState<string>("");
  const [reviewText, setReviewText] = useState<string>("");

  const answers: Answers | null = useMemo(() => {
    if (!person || !service || !experience) return null;
    return { person, service, experience, standouts, note };
  }, [person, service, experience, standouts, note]);

  const goPreview = () => {
    if (!answers) return;
    const templates = buildTemplates(answers);
    const picked = templates[Math.floor(Math.random() * templates.length)];
    setReviewText(picked);
    setStep(5);
  };

  const toggleStandout = (s: string) =>
    setStandouts((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s],
    );

  const copyReview = () => {
    if (!reviewText.trim()) return;
    void navigator.clipboard
      .writeText(reviewText.trim())
      .then(() => toast.success("Copied — paste it on Google"))
      .catch(() => toast.error("Could not copy — you can select and copy manually"));
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-xl px-4 py-10 sm:py-14">
          {/* Progress */}
          <div className="mb-8">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Share your experience</span>
              <span>
                {Math.min(step + 1, TOTAL_STEPS)} / {TOTAL_STEPS}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
              />
            </div>
          </div>

          {/* Step 0 — Who helped you */}
          {step === 0 && (
            <StepShell
              title="Who helped you?"
              subtitle="Tap the person or team you worked with."
            >
              <OptionGrid
                options={PEOPLE as unknown as string[]}
                selected={person}
                onSelect={(v) => {
                  setPerson(v);
                  setStep(1);
                }}
              />
            </StepShell>
          )}

          {/* Step 1 — What did we help you with */}
          {step === 1 && (
            <StepShell
              title="What did we help you with?"
              subtitle="Pick what fits best."
            >
              <OptionGrid
                options={SERVICES as unknown as string[]}
                selected={service}
                labelFor={(v) => cap(v.replace(/^a\s|^an\s/, ""))}
                onSelect={(v) => {
                  setService(v);
                  setStep(2);
                }}
              />
              <BackButton onClick={() => setStep(0)} />
            </StepShell>
          )}

          {/* Step 2 — Experience */}
          {step === 2 && (
            <StepShell
              title="How was your experience?"
              subtitle="Be honest — every answer is welcome."
            >
              <div className="grid grid-cols-3 gap-3">
                {EXPERIENCES.map((e) => (
                  <button
                    key={e.key}
                    type="button"
                    onClick={() => {
                      setExperience(e.key);
                      setStep(3);
                    }}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-sm font-medium transition-colors",
                      experience === e.key
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-border hover:border-primary/50",
                    )}
                  >
                    <Star
                      className={cn(
                        "h-6 w-6",
                        e.key === "excellent" && "fill-amber-400 text-amber-400",
                        e.key === "good" && "text-amber-400",
                        e.key === "okay" && "text-muted-foreground",
                      )}
                    />
                    {e.label}
                  </button>
                ))}
              </div>
              <BackButton onClick={() => setStep(1)} />
            </StepShell>
          )}

          {/* Step 3 — What stood out */}
          {step === 3 && (
            <StepShell
              title="What stood out?"
              subtitle="Tap any that apply (optional)."
            >
              <div className="flex flex-wrap gap-2">
                {STANDOUTS.map((s) => {
                  const active = standouts.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleStandout(s)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border hover:border-primary/50",
                      )}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      {cap(s)}
                    </button>
                  );
                })}
              </div>
              <div className="mt-6 flex items-center justify-between">
                <BackButton onClick={() => setStep(2)} inline />
                <Button onClick={() => setStep(4)}>
                  Continue
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </div>
            </StepShell>
          )}

          {/* Step 4 — Optional personal note */}
          {step === 4 && (
            <StepShell
              title="Anything you'd like to add?"
              subtitle="A personal note in your own words (optional)."
            >
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. They made a stressful process feel simple."
                rows={4}
                maxLength={400}
              />
              <div className="mt-6 flex items-center justify-between">
                <BackButton onClick={() => setStep(3)} inline />
                <Button onClick={goPreview} disabled={!answers}>
                  Preview my review
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </div>
            </StepShell>
          )}

          {/* Step 5 — Preview + thank you + continue to Google */}
          {step === 5 && (
            <div className="rounded-2xl border bg-card p-6 shadow-sm">
              <div className="mb-5 flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Heart className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    Thank you — this really means a lot.
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Here's your review. Edit anything you like, then continue to Google —
                    we'll copy it so you can paste it straight in.
                  </p>
                </div>
              </div>

              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" />
                Your review (editable)
              </div>
              <Textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                rows={5}
                className="text-base"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyReview}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  <Copy className="h-4 w-4" />
                  Copy text
                </button>
              </div>

              <a
                href={GOOGLE_REVIEW_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={copyReview}
                className={cn(
                  "mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90",
                )}
              >
                Continue to Google
                <ArrowRight className="h-5 w-5" />
              </a>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Your review is copied to your clipboard — just paste it on the Google page.
              </p>

              <div className="mt-6 text-center">
                <BackButton onClick={() => setStep(4)} inline />
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

function StepShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-card p-6 shadow-sm">
      <h1 className="text-xl font-semibold text-foreground">{title}</h1>
      {subtitle && <p className="mt-1 mb-5 text-sm text-muted-foreground">{subtitle}</p>}
      {children}
    </div>
  );
}

function OptionGrid({
  options,
  selected,
  onSelect,
  labelFor,
}: {
  options: string[];
  selected: string;
  onSelect: (v: string) => void;
  labelFor?: (v: string) => string;
}) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onSelect(o)}
          className={cn(
            "flex items-center justify-between rounded-xl border-2 px-4 py-3.5 text-left text-sm font-medium transition-colors",
            selected === o
              ? "border-primary bg-primary/5 text-primary"
              : "border-border hover:border-primary/50",
          )}
        >
          {labelFor ? labelFor(o) : o}
          {selected === o && <Check className="h-4 w-4 shrink-0" />}
        </button>
      ))}
    </div>
  );
}

function BackButton({ onClick, inline }: { onClick: () => void; inline?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground",
        !inline && "mt-6",
      )}
    >
      <ArrowLeft className="h-4 w-4" />
      Back
    </button>
  );
}
