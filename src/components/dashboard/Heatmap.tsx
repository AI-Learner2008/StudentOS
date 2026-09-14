import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { FOCUS_MODES } from "@/lib/focus";

const colorFor = (h: number) => {
  if (h <= 0) return "bg-secondary/60";
  if (h < 1) return "bg-primary/20";
  if (h < 2) return "bg-primary/40";
  if (h < 4) return "bg-primary/70 shadow-glow";
  return "bg-gradient-primary shadow-glow";
};

export function Heatmap() {
  const { user } = useAuth();
  const [weeks, setWeeks] = useState<number[][]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const days = 84; // 12 weeks
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - (days - 1));

      const { data } = await supabase
        .from("focus_sessions")
        .select("duration_seconds,completed_at")
          .in("mode", [...FOCUS_MODES])
        .gte("completed_at", start.toISOString());

      const map = new Map<string, number>();
      (data ?? []).forEach((s) => {
        const k = new Date(s.completed_at).toISOString().slice(0, 10);
        map.set(k, (map.get(k) ?? 0) + (s.duration_seconds ?? 0) / 3600);
      });

      const out: number[][] = [];
      for (let w = 0; w < 12; w++) {
        const col: number[] = [];
        for (let d = 0; d < 7; d++) {
          const date = new Date(start);
          date.setDate(date.getDate() + w * 7 + d);
          const k = date.toISOString().slice(0, 10);
          col.push(map.get(k) ?? 0);
        }
        out.push(col);
      }
      setWeeks(out);
      setTotal(Array.from(map.values()).reduce((a, b) => a + b, 0));
    })();
  }, [user]);

  const hasData = total > 0;

  return (
    <div className="card-surface p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Last 12 weeks</p>
          <h3 className="mt-1 text-lg font-semibold">Study heatmap</h3>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Less
          {[0, 0.5, 1.5, 3, 5].map((n, i) => (
            <div key={i} className={`h-3 w-3 rounded-sm ${colorFor(n)}`} />
          ))}
          More
        </div>
      </div>
      {!hasData ? (
        <div className="mt-6 flex flex-col items-center gap-1 rounded-xl border border-dashed border-border/60 bg-secondary/20 py-10 text-center">
          <p className="text-sm font-medium">No focus history yet</p>
          <p className="text-xs text-muted-foreground">Log a Pomodoro session to start your heatmap.</p>
        </div>
      ) : (
        <div className="mt-5 flex gap-1.5 overflow-x-auto pb-1">
          {weeks.map((wk, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              {wk.map((v, j) => (
                <div
                  key={j}
                  className={`h-3.5 w-3.5 rounded-sm transition-transform hover:scale-125 ${colorFor(v)}`}
                  title={`${v.toFixed(1)}h`}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
