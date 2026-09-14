import { useEffect, useState } from "react";
import { Clock, Target, TrendingUp, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { FOCUS_MODES } from "@/lib/focus";

type Stat = { label: string; value: string; delta: string; icon: typeof Clock };

export function StatCards() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stat[]>([
    { label: "Focus today", value: "—", delta: "Today", icon: Clock },
    { label: "Tasks done", value: "—", delta: "Today", icon: CheckCircle2 },
    { label: "Weekly focus", value: "—", delta: "7d", icon: Target },
    { label: "Plans created", value: "—", delta: "All time", icon: TrendingUp },
  ]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);

      const [focusToday, focusWeek, tasksAll, plans] = await Promise.all([
        supabase
          .from("focus_sessions")
          .select("duration_seconds")
          .in("mode", [...FOCUS_MODES])
          .gte("completed_at", startOfDay.toISOString()),
        supabase
          .from("focus_sessions")
          .select("duration_seconds")
          .in("mode", [...FOCUS_MODES])
          .gte("completed_at", weekAgo.toISOString()),
        supabase.from("tasks").select("done"),
        supabase.from("study_plans").select("id", { count: "exact", head: true }),
      ]);

      const secToday = (focusToday.data ?? []).reduce((a, s) => a + (s.duration_seconds ?? 0), 0);
      const secWeek = (focusWeek.data ?? []).reduce((a, s) => a + (s.duration_seconds ?? 0), 0);
      const done = (tasksAll.data ?? []).filter((t) => t.done).length;
      const total = (tasksAll.data ?? []).length;

      const fmt = (s: number) => {
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        return h > 0 ? `${h}h ${m}m` : `${m}m`;
      };

      setStats([
        { label: "Focus today", value: fmt(secToday), delta: "Today", icon: Clock },
        {
          label: "Tasks done",
          value: `${done} / ${total || 0}`,
          delta: total ? `${Math.round((done / total) * 100)}%` : "0%",
          icon: CheckCircle2,
        },
        { label: "Weekly focus", value: fmt(secWeek), delta: "7d", icon: Target },
        { label: "Plans created", value: String(plans.count ?? 0), delta: "All time", icon: TrendingUp },
      ]);
    })();
  }, [user]);

  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
      {stats.map((s, i) => (
        <div
          key={s.label}
          style={{ animationDelay: `${i * 60}ms` }}
          className="group relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-card p-4 shadow-card shadow-inset transition-all hover:border-primary/40 hover:-translate-y-0.5 hover:shadow-glow animate-slide-up md:p-5"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/5 blur-2xl transition-opacity group-hover:opacity-100 opacity-0" />
          <div className="flex items-start justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-primary md:h-10 md:w-10">
              <s.icon className="h-4 w-4 md:h-5 md:w-5" />
            </div>
            <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-medium text-success md:text-[11px]">
              {s.delta}
            </span>
          </div>
          <p className="mt-4 text-xl font-semibold tracking-tight md:text-2xl">{s.value}</p>
          <p className="text-xs text-muted-foreground">{s.label}</p>
        </div>
      ))}
    </div>
  );
}
