import { Play, Pause, RotateCcw, Coffee, Brain } from "lucide-react";
import { cn } from "@/lib/utils";
import { MODES, type Mode, usePomodoro } from "@/hooks/use-pomodoro";

const ICONS: Record<Mode, typeof Brain> = {
  focus25: Brain,
  focus50: Brain,
  short: Coffee,
  long: Coffee,
};

export function Pomodoro() {
  const {
    mode,
    setMode,
    subject,
    setSubject,
    secondsLeft,
    running,
    totalSeconds,
    start,
    pause,
    reset,
    todayCount,
  } = usePomodoro();

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const progress = totalSeconds === 0 ? 0 : 1 - secondsLeft / totalSeconds;
  const C = 2 * Math.PI * 88;
  const Icon = ICONS[mode];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-card p-6 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Focus session</p>
          <h3 className="mt-1 flex items-center gap-2 text-lg font-semibold">
            <Icon className="h-4 w-4 text-primary" /> Pomodoro timer
          </h3>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-secondary/60 p-1">
          {(Object.keys(MODES) as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {MODES[m].label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-col items-center">
        <div className="relative h-52 w-52">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200">
            <circle cx="100" cy="100" r="88" fill="none" stroke="oklch(0.28 0.025 265)" strokeWidth="10" />
            <circle
              cx="100"
              cy="100"
              r="88"
              fill="none"
              stroke="url(#g)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - progress)}
              className="transition-[stroke-dashoffset] duration-1000 ease-linear"
            />
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="oklch(0.72 0.18 195)" />
                <stop offset="100%" stopColor="oklch(0.70 0.20 305)" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p className="font-mono text-5xl font-semibold tracking-tight tabular-nums">
              {mm}:{ss}
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
              {running ? "Running" : MODES[mode].label}
            </p>
          </div>
        </div>

        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="What are you focusing on?"
          className="mt-5 h-9 w-full max-w-xs rounded-lg border border-border bg-secondary/50 px-3 text-center text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/60"
        />

        <div className="mt-4 flex items-center gap-3">
          <button
            onClick={() => (running ? pause() : start())}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition-transform hover:scale-105"
            aria-label={running ? "Pause" : "Start"}
          >
            {running ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
          </button>
          <button
            onClick={reset}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-secondary text-muted-foreground hover:text-foreground"
            aria-label="Reset"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          {todayCount} session{todayCount === 1 ? "" : "s"} logged today
        </p>
      </div>
    </div>
  );
}
