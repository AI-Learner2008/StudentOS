import { useEffect, useState } from "react";
import { Sparkles, Wand2, Clock, BookOpen, Calendar, Lightbulb, History } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { generateStudyPlan } from "@/lib/planner.functions";
import { toast } from "sonner";

type Block = { time: string; subject: string; activity: string; duration: string };
type Plan = {
  id?: string;
  created_at?: string;
  blocks: Block[];
  insights: string[];
  recommendations: string[];
};

type Context = {
  prompt: string;
  subjects: string[];
  weakSubjects: string[];
  hours: number;
  stress: number;
  syllabus: number;
  examDates?: { subject: string; date: string }[];
};

type HistoryItem = { id: string; prompt: string; created_at: string; blocks: Plan };

export function AIPlanner({ context }: { context: Context }) {
  const { user } = useAuth();
  const generate = useServerFn(generateStudyPlan);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const loadHistory = async () => {
    const { data } = await supabase
      .from("study_plans")
      .select("id,prompt,blocks,created_at")
      .order("created_at", { ascending: false })
      .limit(8);
    const items = (data ?? []) as HistoryItem[];
    setHistory(items);
    if (items[0] && !plan) {
      const b = items[0].blocks as unknown as Plan | Block[];
      if (Array.isArray(b)) {
        setPlan({ blocks: b, insights: [], recommendations: [] });
      } else {
        setPlan(b);
      }
    }
  };

  useEffect(() => {
    if (!user) return;
    loadHistory().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleGenerate = async () => {
    if (!user) return;
    setGenerating(true);
    try {
      const result = await generate({ data: context });
      setPlan(result);
      toast.success("Plan generated");
      loadHistory();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to generate plan";
      if (msg.includes("429")) toast.error("Rate limited — try again in a moment");
      else if (msg.includes("402")) toast.error("AI credits exhausted. Add credits in Settings.");
      else toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  const loadFromHistory = (h: HistoryItem) => {
    const b = h.blocks as unknown as Plan | Block[];
    setPlan(Array.isArray(b) ? { blocks: b, insights: [], recommendations: [] } : b);
    setShowHistory(false);
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-gradient-card p-6 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-primary shadow-glow">
            <Sparkles className="h-4 w-4 text-primary-foreground" />
          </div>
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">AI study planner</p>
            <h3 className="truncate text-lg font-semibold">Today's optimized plan</h3>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHistory((s) => !s)}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/50 px-2.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
            title="History"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">History</span>
          </button>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/20 disabled:opacity-60"
          >
            <Wand2 className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
            {generating ? "Planning…" : plan ? "Regenerate" : "Generate"}
          </button>
        </div>
      </div>

      {showHistory && (
        <div className="mt-4 rounded-xl border border-border/60 bg-secondary/30 p-3 animate-fade-in">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recent plans</p>
          {history.length === 0 ? (
            <p className="py-3 text-center text-xs text-muted-foreground">No previous plans yet.</p>
          ) : (
            <ul className="space-y-1.5 max-h-48 overflow-y-auto">
              {history.map((h) => (
                <li key={h.id}>
                  <button
                    onClick={() => loadFromHistory(h)}
                    className="w-full rounded-md border border-border/40 bg-background/40 p-2 text-left text-xs hover:border-primary/40"
                  >
                    <p className="truncate font-medium">{h.prompt || "Untitled plan"}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(h.created_at).toLocaleString()}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ol className="mt-5 space-y-2.5">
        {loading || generating ? (
          Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="h-16 animate-pulse rounded-xl border border-border/40 bg-secondary/30" />
          ))
        ) : !plan || plan.blocks.length === 0 ? (
          <li className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/60 bg-secondary/20 px-4 py-10 text-center">
            <Calendar className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium">No plan yet</p>
            <p className="text-xs text-muted-foreground">Set your context on the left and tap Generate.</p>
          </li>
        ) : (
          plan.blocks.map((b, i) => (
            <li
              key={i}
              className="group flex items-center gap-4 rounded-xl border border-border/60 bg-secondary/40 p-3.5 transition-all hover:border-primary/40 hover:bg-secondary/60 animate-fade-in"
            >
              <div className="flex w-14 flex-col items-center text-center">
                <p className="font-mono text-sm font-semibold tabular-nums">{b.time}</p>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{b.duration}</p>
              </div>
              <div className="h-10 w-px bg-border" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-3.5 w-3.5 text-primary" />
                  <p className="text-sm font-semibold">{b.subject}</p>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{b.activity}</p>
              </div>
              <Clock className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
            </li>
          ))
        )}
      </ol>

      {plan && (plan.insights?.length > 0 || plan.recommendations?.length > 0) && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {plan.insights?.length > 0 && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <Sparkles className="h-3.5 w-3.5" /> AI insights
              </div>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                {plan.insights.map((t, i) => (
                  <li key={i}>• {t}</li>
                ))}
              </ul>
            </div>
          )}
          {plan.recommendations?.length > 0 && (
            <div className="rounded-xl border border-accent/30 bg-accent/5 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-accent">
                <Lightbulb className="h-3.5 w-3.5" /> Smart recommendations
              </div>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                {plan.recommendations.map((t, i) => (
                  <li key={i}>• {t}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
