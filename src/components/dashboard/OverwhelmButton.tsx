import { useState } from "react";
import { HeartPulse, X, Sparkles, Wind, CheckCircle2 } from "lucide-react";

const microGoals = [
  "Open your notebook and write today's date",
  "Read 1 page of Chemistry — that's it",
  "Solve 1 Calculus problem (pick the easiest)",
  "Review 5 Spanish flashcards",
];

export function OverwhelmButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="group hidden items-center gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-sm font-medium text-accent-foreground transition-all hover:border-accent/60 hover:bg-accent/15 hover:shadow-glow-accent md:flex"
      >
        <HeartPulse className="h-4 w-4 text-accent transition-transform group-hover:scale-110" />
        <span className="bg-gradient-to-r from-accent to-primary bg-clip-text text-transparent">I'm overwhelmed</span>
      </button>
      <button
        onClick={() => setOpen(true)}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent/40 bg-accent/10 text-accent md:hidden"
        aria-label="I'm overwhelmed"
      >
        <HeartPulse className="h-4 w-4" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-border/60 bg-gradient-card p-6 shadow-glow-accent animate-scale-in md:p-8">
            <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-accent/20 blur-3xl" />
            <div className="absolute -bottom-20 -left-20 h-60 w-60 rounded-full bg-primary/20 blur-3xl" />

            <button
              onClick={() => setOpen(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-secondary/60 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-accent shadow-glow-accent">
                <Wind className="h-6 w-6 text-accent-foreground" />
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight">Take a breath.</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                You don't have to do everything today. We've simplified your plan into tiny wins.
                Start anywhere.
              </p>

              <div className="mt-6 space-y-2">
                <p className="flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  <Sparkles className="h-3 w-3 text-primary" />
                  Today, just these
                </p>
                {microGoals.map((g, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 rounded-xl border border-border/60 bg-secondary/40 p-3 text-sm"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>{g}</span>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex gap-2">
                <button
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-lg bg-gradient-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-glow transition-transform hover:scale-[1.01]"
                >
                  Start with one
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="rounded-lg border border-border bg-secondary/50 px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  Maybe later
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
