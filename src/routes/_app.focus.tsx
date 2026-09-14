import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Header } from "@/components/dashboard/Header";
import { Pomodoro } from "@/components/dashboard/Pomodoro";
import { Flame, Timer, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { FOCUS_MODES } from "@/lib/focus";

export const Route = createFileRoute("/_app/focus")({
  head: () => ({
    meta: [
      { title: "Focus Mode — Student OS" },
      { name: "description", content: "Run 25 or 50 minute Pomodoro sessions and log real focus time automatically." },
      { property: "og:title", content: "Focus Mode — Student OS" },
      { property: "og:description", content: "Run 25 or 50 minute Pomodoro sessions and log real focus time automatically." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FocusPage,
});

type Session = { id: string; subject: string | null; duration_seconds: number; completed_at: string };

function FocusPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionCount, setSessionCount] = useState(0);
  const [week, setWeek] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);

  const fetchSessions = async () => {
    if (!user) return;
    const weekStart = new Date();
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - 6);
    const { data } = await supabase
      .from("focus_sessions")
      .select("id,subject,duration_seconds,completed_at")
      .in("mode", [...FOCUS_MODES])
      .gte("completed_at", weekStart.toISOString())
      .order("completed_at", { ascending: false });
    setSessionCount((data ?? []).length);
    setSessions((data ?? []).slice(0, 6) as Session[]);
    const buckets = [0, 0, 0, 0, 0, 0, 0];
    const keys: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      keys.push(d.toISOString().slice(0, 10));
    }
    (data ?? []).forEach((s) => {
      const k = new Date(s.completed_at).toISOString().slice(0, 10);
      const idx = keys.indexOf(k);
      if (idx >= 0) buckets[idx] += (s.duration_seconds ?? 0) / 3600;
    });
    setWeek(buckets);
  };

  useEffect(() => {
    fetchSessions();
    const onLogged = () => fetchSessions();
    window.addEventListener("focus-session-logged", onLogged);
    return () => window.removeEventListener("focus-session-logged", onLogged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const total = week.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...week);

  return (
    <>
      <Header title="Focus Mode" subtitle="Deep work · Pomodoro · Ambient" />
      <main className="flex-1 space-y-5 px-4 py-5 md:px-6 md:py-6">
        <div className="grid gap-4 md:gap-5 xl:grid-cols-[1.1fr_1fr]">
          <Pomodoro />
          <div className="space-y-4">
            <div className="card-surface p-5">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-warning" />
                <h3 className="text-sm font-semibold">Sessions this week</h3>
              </div>
              <div className="mt-4 flex items-end gap-3">
                <p className="font-mono text-5xl font-semibold tabular-nums text-gradient">{sessionCount}</p>
                <p className="mb-1.5 text-xs text-muted-foreground">completed</p>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Keep stacking sessions to build your streak.</p>
            </div>

            <div className="card-surface p-5">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">This week</h3>
                <span className="ml-auto font-mono text-sm tabular-nums">{total.toFixed(1)}h</span>
              </div>
              <div className="mt-4 grid grid-cols-7 gap-1.5">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => {
                  const h = Math.max(6, (week[i] / max) * 60);
                  const done = week[i] > 0;
                  return (
                    <div key={i} className="flex flex-col items-center gap-1.5">
                      <div className="flex h-16 items-end">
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

            <div className="card-surface p-5">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-accent" />
                <h3 className="text-sm font-semibold">Recent sessions</h3>
              </div>
              <ul className="mt-3 space-y-2">
                {sessions.length === 0 ? (
                  <li className="rounded-lg border border-dashed border-border/60 bg-secondary/20 px-3 py-4 text-center text-xs text-muted-foreground">
                    No sessions yet — start the timer to log one.
                  </li>
                ) : (
                  sessions.map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center justify-between rounded-lg border border-border/50 bg-secondary/30 px-3 py-2 text-sm"
                    >
                      <span className="font-medium truncate">{r.subject || "Untitled session"}</span>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground shrink-0 ml-2">
                        {Math.round(r.duration_seconds / 60)}m · {new Date(r.completed_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
