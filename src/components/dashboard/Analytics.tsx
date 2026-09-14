import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, RadialBar, RadialBarChart, PolarAngleAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { FOCUS_MODES } from "@/lib/focus";

type Row = { day: string; focus: number; tasks: number };
type Subject = { name: string; value: number; fill: string };

const PALETTE = ["oklch(0.72 0.18 195)", "oklch(0.70 0.20 305)", "oklch(0.72 0.17 155)", "oklch(0.80 0.16 75)"];

export function Analytics() {
  const { user } = useAuth();
  const [data, setData] = useState<Row[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const days: Row[] = [];
      const dayKeys: string[] = [];
      const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() - i);
        dayKeys.push(d.toISOString().slice(0, 10));
        days.push({ day: labels[(d.getDay() + 6) % 7], focus: 0, tasks: 0 });
      }
      const weekStart = new Date();
      weekStart.setHours(0, 0, 0, 0);
      weekStart.setDate(weekStart.getDate() - 6);

      const [{ data: sessions }, { data: tasks }] = await Promise.all([
        supabase
          .from("focus_sessions")
          .select("subject,duration_seconds,completed_at")
          .in("mode", [...FOCUS_MODES])
          .gte("completed_at", weekStart.toISOString()),
        supabase
          .from("tasks")
          .select("tag,done,updated_at")
          .eq("done", true)
          .gte("updated_at", weekStart.toISOString()),
      ]);

      (sessions ?? []).forEach((s) => {
        const k = new Date(s.completed_at).toISOString().slice(0, 10);
        const idx = dayKeys.indexOf(k);
        if (idx >= 0) days[idx].focus += (s.duration_seconds ?? 0) / 3600;
      });
      (tasks ?? []).forEach((t) => {
        const k = new Date(t.updated_at).toISOString().slice(0, 10);
        const idx = dayKeys.indexOf(k);
        if (idx >= 0) days[idx].tasks += 1;
      });
      setData(days.map((d) => ({ ...d, focus: Number(d.focus.toFixed(1)) })));

      // Subject mastery = relative focus hours per subject (last 30 days)
      const monthAgo = new Date();
      monthAgo.setDate(monthAgo.getDate() - 30);
      const { data: all } = await supabase
        .from("focus_sessions")
        .select("subject,duration_seconds")
          .in("mode", [...FOCUS_MODES])
        .gte("completed_at", monthAgo.toISOString());
      const buckets = new Map<string, number>();
      (all ?? []).forEach((s) => {
        const k = (s.subject || "General").trim() || "General";
        buckets.set(k, (buckets.get(k) ?? 0) + (s.duration_seconds ?? 0));
      });
      const top = [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const max = top[0]?.[1] || 1;
      setSubjects(
        top.map(([name, v], i) => ({
          name,
          value: Math.round((v / max) * 100),
          fill: PALETTE[i % PALETTE.length],
        })),
      );
    })();
  }, [user]);

  const hasData = data.some((d) => d.focus > 0 || d.tasks > 0);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-2xl border border-border/60 bg-gradient-card p-6 shadow-card lg:col-span-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">This week</p>
            <h3 className="mt-1 text-lg font-semibold">Focus hours</h3>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> Focus (h)</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" /> Tasks</span>
          </div>
        </div>

        <div className="mt-4 h-64 w-full">
          {!hasData ? (
            <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
              <p className="text-sm font-medium">No focus data yet</p>
              <p className="text-xs text-muted-foreground">Complete a Pomodoro to see your week chart.</p>
            </div>
          ) : (
            <ResponsiveContainer>
              <AreaChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="focusGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.72 0.18 195)" stopOpacity={0.55} />
                    <stop offset="100%" stopColor="oklch(0.72 0.18 195)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="taskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.70 0.20 305)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="oklch(0.70 0.20 305)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="oklch(0.28 0.025 265)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="oklch(0.66 0.025 260)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="oklch(0.66 0.025 260)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    background: "oklch(0.21 0.022 265)",
                    border: "1px solid oklch(0.28 0.025 265)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="tasks" stroke="oklch(0.70 0.20 305)" strokeWidth={2} fill="url(#taskGrad)" />
                <Area type="monotone" dataKey="focus" stroke="oklch(0.72 0.18 195)" strokeWidth={2.5} fill="url(#focusGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-gradient-card p-6 shadow-card">
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Mastery</p>
        <h3 className="mt-1 text-lg font-semibold">By subject</h3>

        {subjects.length === 0 ? (
          <p className="mt-6 text-xs text-muted-foreground">
            Tag a subject when you start a focus session to see your mastery chart.
          </p>
        ) : (
          <>
            <div className="mt-2 h-44">
              <ResponsiveContainer>
                <RadialBarChart innerRadius="35%" outerRadius="100%" data={subjects} startAngle={90} endAngle={-270}>
                  <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                  <RadialBar background={{ fill: "oklch(0.26 0.025 265)" }} dataKey="value" cornerRadius={8} />
                </RadialBarChart>
              </ResponsiveContainer>
            </div>

            <ul className="mt-2 space-y-2">
              {subjects.map((s) => (
                <li key={s.name} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.fill }} />
                    {s.name}
                  </span>
                  <span className="font-mono tabular-nums text-muted-foreground">{s.value}%</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
