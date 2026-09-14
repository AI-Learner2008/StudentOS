import { Link, useLocation } from "@tanstack/react-router";
import { Timer } from "lucide-react";
import { usePomodoro } from "@/hooks/use-pomodoro";
import { cn } from "@/lib/utils";

export function FloatingPomodoroBadge() {
  const { secondsLeft, running, totalSeconds } = usePomodoro();
  const { pathname } = useLocation();

  // Hide on focus page (where the full timer is visible) or when idle at full duration
  if (pathname.startsWith("/focus")) return null;
  if (!running && secondsLeft === totalSeconds) return null;

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <Link
      to="/focus"
      className={cn(
        "fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-full border border-border/60 bg-card/95 px-3.5 py-2 text-xs font-medium shadow-card backdrop-blur transition-colors hover:border-primary/60 lg:bottom-6",
        running && "border-primary/50",
      )}
      aria-label="Open focus timer"
    >
      <Timer className={cn("h-3.5 w-3.5", running ? "text-primary" : "text-muted-foreground")} />
      <span className="font-mono tabular-nums">
        {mm}:{ss}
      </span>
      {running && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />}
    </Link>
  );
}
