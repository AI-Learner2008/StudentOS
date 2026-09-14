import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/dashboard/Header";
import { AIPlanner } from "@/components/dashboard/AIPlanner";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Clock, Activity, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_app/planner")({
  head: () => ({
    meta: [
      { title: "AI Planner — Student OS" },
      { name: "description", content: "Generate a personalised AI study plan from your subjects, exams, available hours, and stress level." },
      { property: "og:title", content: "AI Planner — Student OS" },
      { property: "og:description", content: "Generate a personalised AI study plan from your subjects, exams, available hours, and stress level." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlannerPage,
});

type ExamRow = { subject: string; exam_date: string };

function PlannerPage() {
  const { user } = useAuth();
  const [discovered, setDiscovered] = useState<string[]>([]);
  const [extra, setExtra] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [weak, setWeak] = useState<string[]>([]);
  const [hours, setHours] = useState(4);
  const [stress, setStress] = useState(3);
  const [syllabus, setSyllabus] = useState(60);
  const [prompt, setPrompt] = useState("");
  const [examDates, setExamDates] = useState<ExamRow[]>([]);
  const [newSubject, setNewSubject] = useState("");

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [tasks, notes, exams, focus] = await Promise.all([
        supabase.from("tasks").select("tag"),
        supabase.from("notes").select("subject"),
        supabase.from("exams").select("subject,exam_date").gte("exam_date", new Date().toISOString()).order("exam_date"),
        supabase.from("focus_sessions").select("subject"),
      ]);
      const set = new Set<string>();
      const add = (s?: string | null) => {
        const v = (s ?? "").trim();
        if (v) set.add(v);
      };
      (tasks.data ?? []).forEach((t) => add(t.tag));
      (notes.data ?? []).forEach((n) => add(n.subject));
      (exams.data ?? []).forEach((e) => add(e.subject));
      (focus.data ?? []).forEach((f) => add(f.subject));
      const arr = Array.from(set).sort();
      setDiscovered(arr);
      setSelected(arr);
      setExamDates(((exams.data ?? []) as ExamRow[]).map((e) => ({ subject: e.subject, exam_date: e.exam_date })));
    })();
  }, [user]);

  const subjects = useMemo(
    () => Array.from(new Set([...discovered, ...extra])),
    [discovered, extra],
  );

  const toggle = (s: string) =>
    setSelected((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  const toggleWeak = (s: string) =>
    setWeak((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  const addSubject = () => {
    const v = newSubject.trim();
    if (!v) return;
    if (!subjects.includes(v)) setExtra((p) => [...p, v]);
    if (!selected.includes(v)) setSelected((p) => [...p, v]);
    setNewSubject("");
  };

  return (
    <>
      <Header title="AI Study Planner" subtitle="Adaptive · Personal · Stress-aware" />
      <main className="flex-1 space-y-5 px-4 py-5 md:px-6 md:py-6">
        <div className="grid gap-4 md:gap-5 xl:grid-cols-[1.1fr_2fr]">
          <div className="space-y-4">
            <div className="card-surface p-5">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">Subjects</h3>
              </div>
              {subjects.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Add subjects from your tasks, notes, or exams — or type one below.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {subjects.map((s) => {
                    const on = selected.includes(s);
                    return (
                      <button
                        key={s}
                        onClick={() => toggle(s)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                          on
                            ? "border-primary/50 bg-primary/15 text-primary shadow-glow"
                            : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mt-3 flex gap-2">
                <input
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addSubject())}
                  placeholder="Add a subject"
                  className="h-9 flex-1 rounded-lg border border-border bg-secondary/50 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-ring/60"
                />
                <button
                  onClick={addSubject}
                  className="flex items-center gap-1 rounded-lg border border-border bg-secondary/60 px-3 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
            </div>

            <div className="card-surface p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">Available hours today</h3>
                </div>
                <span className="font-mono text-sm tabular-nums">{hours}h</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={hours}
                onChange={(e) => setHours(+e.target.value)}
                className="mt-4 w-full accent-[oklch(0.74_0.17_240)]"
              />
            </div>

            <div className="card-surface p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-accent" />
                  <h3 className="text-sm font-semibold">Stress level</h3>
                </div>
                <span className="text-xs text-muted-foreground">{["Calm","Light","OK","Tense","High"][stress-1]}</span>
              </div>
              <div className="mt-3 flex gap-1.5">
                {[1,2,3,4,5].map((n) => (
                  <button
                    key={n}
                    onClick={() => setStress(n)}
                    className={`h-9 flex-1 rounded-md transition-all ${
                      n <= stress
                        ? "bg-gradient-to-r from-primary to-accent shadow-glow"
                        : "bg-secondary"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="card-surface p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Syllabus completion</h3>
                <span className="font-mono text-sm tabular-nums">{syllabus}%</span>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary">
                <div className="h-full bg-gradient-primary shadow-glow transition-all" style={{ width: `${syllabus}%` }} />
              </div>
              <input
                type="range" min={0} max={100} value={syllabus}
                onChange={(e) => setSyllabus(+e.target.value)}
                className="mt-3 w-full accent-[oklch(0.74_0.17_240)]"
              />
            </div>

            {subjects.length > 0 && (
              <div className="card-surface p-5">
                <h3 className="text-sm font-semibold">Weak subjects</h3>
                <p className="mt-1 text-xs text-muted-foreground">AI will prioritize these.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {subjects.map((s) => {
                    const on = weak.includes(s);
                    return (
                      <button
                        key={s}
                        onClick={() => toggleWeak(s)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                          on
                            ? "border-warning/50 bg-warning/15 text-warning"
                            : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {examDates.length > 0 && (
              <div className="card-surface p-5">
                <h3 className="text-sm font-semibold">Upcoming exams</h3>
                <ul className="mt-3 space-y-1.5">
                  {examDates.slice(0, 5).map((e, i) => (
                    <li key={i} className="flex items-center justify-between text-xs">
                      <span className="truncate">{e.subject}</span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {new Date(e.exam_date).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="card-surface p-5">
              <h3 className="text-sm font-semibold">Goal / notes</h3>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                placeholder="e.g. Prep for midterms next week"
                className="mt-3 w-full resize-none rounded-lg border border-border bg-secondary/50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
              />
            </div>
          </div>

          <AIPlanner
            context={{
              prompt,
              subjects: selected,
              weakSubjects: weak,
              hours,
              stress,
              syllabus,
              examDates: examDates.map((e) => ({
                subject: e.subject,
                date: new Date(e.exam_date).toISOString().slice(0, 10),
              })),
            }}
          />
        </div>
      </main>
    </>
  );
}

