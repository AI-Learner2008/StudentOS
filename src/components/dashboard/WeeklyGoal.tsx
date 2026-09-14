import { useEffect, useState } from "react";
import { Target } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { FOCUS_MODES } from "@/lib/focus";

export function WeeklyGoal() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const goal = Number(profile?.weekly_goal_hours ?? 22);
  const [days, setDays] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      // last 7 days, Monday start
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const dow = (today.getDay() + 6) % 7; // 0 = Monday
      const weekStart = new Date(today);
      weekStart.setDate(weekStart.getDate() - dow);

      const { data } = await supabase
        .from("focus_sessions")
        .select("duration_seconds,completed_at")
          .in("mode", [...FOCUS_MODES])
        .gte("completed_at", weekStart.toISOString());

      const buckets = [0, 0, 0, 0, 0, 0, 0];
      (data ?? []).forEach((s) => {
        const d = new Date(s.completed_at);
        d.setHours(0, 0, 0, 0);
        const i = Math.floor((d.getTime() - weekStart.getTime()) / 86_400_000);
        if (i >= 0 && i < 7) buckets[i] += (s.duration_seconds ?? 0) / 3600;
      });
      setDays(buckets);
    })();
  }, [user]);

  const current = Number(days.reduce((a, b) => a + b, 0).toFixed(1));
  const pct = Math.min(100, Math.round((current / Math.max(0.1, goal)) * 100));
  const max = Math.max(1, ...days);

  return (
    <div className="rounded-2xl border border-border/60 bg-gradient-card p-5 shadow-card shadow-inset">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Target className="h-4 w-4 shrink-0 text-primary" />
          <h3 className="truncate text-sm font-semibold">Weekly study goal</h3>
        </div>
        <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
          {current}h / {goal}h
        </span>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-gradient-primary shadow-glow transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => {
          const hrs = days[i];
          const h = Math.max(6, (hrs / max) * 38);
          const done = hrs > 0;
          return (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className="flex h-10 items-end">
                <div
                  className={`w-full rounded-md ${done ? "bg-gradient-primary shadow-glow" : "bg-secondary"}`}
                  style={{ height: `${h}px` }}
                />
              </div>
              <span className="text-[10px] text-muted-foreground">{d}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
