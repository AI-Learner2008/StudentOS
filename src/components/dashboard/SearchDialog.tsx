import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Search, ListChecks, BookOpen, Sparkles, FileText, Loader2, CalendarDays } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

type Result = {
  id: string;
  type: "task" | "note" | "plan" | "exam" | "subject";
  title: string;
  subtitle?: string;
  to: string;
};

const RECENT_KEY = "studentos.recent_searches";

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(RECENT_KEY);
      if (raw) setRecent(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQ("");
      setResults([]);
    }
  }, [open]);

  useEffect(() => {
    if (!user || !open) return;
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const handle = setTimeout(async () => {
      // Characters that break PostgREST's or() filter grammar or LIKE patterns
      const safe = term.replace(/[,()%*\\"']/g, " ").trim();
      if (!safe) {
        setResults([]);
        setLoading(false);
        return;
      }
      const like = `%${safe}%`;
      const [tasks, notes, plans, exams] = await Promise.all([
        supabase.from("tasks").select("id,title,tag").ilike("title", like).limit(6),
        supabase
          .from("notes")
          .select("id,text,title,subject,file_name,original_filename,extension")
          .or(
            `text.ilike.${like},title.ilike.${like},subject.ilike.${like},file_name.ilike.${like},original_filename.ilike.${like},extension.ilike.${like}`,
          )
          .limit(6),
        supabase.from("study_plans").select("id,prompt,name").or(`prompt.ilike.${like},name.ilike.${like}`).limit(4),
        supabase
          .from("exams")
          .select("id,subject,exam_date,location")
          .or(`subject.ilike.${like},location.ilike.${like}`)
          .limit(4),
      ]);

      // Distinct subjects from tasks (tag), notes (subject), exams (subject)
      const subjMap = new Map<string, number>();
      const addSubj = (s: string | null | undefined) => {
        const v = (s ?? "").trim();
        if (v && v.toLowerCase().includes(term.toLowerCase()))
          subjMap.set(v, (subjMap.get(v) ?? 0) + 1);
      };
      (tasks.data ?? []).forEach((t) => addSubj(t.tag));
      (notes.data ?? []).forEach((n) => addSubj(n.subject));
      (exams.data ?? []).forEach((e) => addSubj(e.subject));

      const combined: Result[] = [
        ...Array.from(subjMap.entries())
          .slice(0, 3)
          .map(([s, count]) => ({
            id: `subj-${s}`,
            type: "subject" as const,
            title: s,
            subtitle: `${count} item${count === 1 ? "" : "s"}`,
            to: "/notes",
          })),
        ...(exams.data ?? []).map((e) => ({
          id: `exam-${e.id}`,
          type: "exam" as const,
          title: e.subject,
          subtitle: `Exam · ${new Date(e.exam_date).toLocaleDateString()}${e.location ? " · " + e.location : ""}`,
          to: "/",
        })),
        ...(tasks.data ?? []).map((t) => ({
          id: `task-${t.id}`,
          type: "task" as const,
          title: t.title,
          subtitle: t.tag ?? "Task",
          to: "/tasks",
        })),
        ...(notes.data ?? []).map((n) => ({
          id: `note-${n.id}`,
          type: "note" as const,
          title: n.title || n.original_filename || n.file_name || n.text.slice(0, 60),
          subtitle: n.subject || n.extension?.toUpperCase() || "Note",
          to: "/notes",
        })),
        ...(plans.data ?? []).map((p) => ({
          id: `plan-${p.id}`,
          type: "plan" as const,
          title: p.name || p.prompt || "Study plan",
          subtitle: "AI plan",
          to: "/planner",
        })),
      ];
      setResults(combined);
      setLoading(false);
    }, 200);
    return () => clearTimeout(handle);
  }, [q, user, open]);

  const pushRecent = (term: string) => {
    if (!term.trim()) return;
    const next = [term, ...recent.filter((r) => r !== term)].slice(0, 6);
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const select = (r: Result) => {
    pushRecent(q);
    onOpenChange(false);
    navigate({ to: r.to });
  };

  const iconFor = useMemo(
    () => ({
      task: ListChecks,
      note: BookOpen,
      plan: Sparkles,
      exam: CalendarDays,
      subject: FileText,
    }),
    [],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search tasks, notes, plans, exams, subjects…"
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {q.trim().length < 2 ? (
            recent.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-muted-foreground">
                Search across your tasks, notes, plans, exams, and subjects.
              </div>
            ) : (
              <div className="space-y-1 p-2">
                <p className="px-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Recent
                </p>
                {recent.map((r) => (
                  <button
                    key={r}
                    onClick={() => setQ(r)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-secondary/60"
                  >
                    <Search className="h-3.5 w-3.5 text-muted-foreground" /> {r}
                  </button>
                ))}
              </div>
            )
          ) : results.length === 0 && !loading ? (
            <div className="px-4 py-10 text-center text-xs text-muted-foreground">
              No matches for "{q}".
            </div>
          ) : (
            <ul className="space-y-0.5">
              {results.map((r) => {
                const Icon = iconFor[r.type];
                return (
                  <li key={r.id}>
                    <button
                      onClick={() => select(r)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-secondary/60"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-secondary/60 text-primary">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          <Highlight text={r.title} q={q} />
                        </p>
                        {r.subtitle && (
                          <p className="truncate text-[11px] text-muted-foreground">{r.subtitle}</p>
                        )}
                      </div>
                      <span className="ml-2 shrink-0 rounded-full border border-border bg-secondary/50 px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                        {r.type}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Highlight({ text, q }: { text: string; q: string }) {
  const term = q.trim();
  if (!term) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-primary/30 px-0.5 text-foreground">
        {text.slice(idx, idx + term.length)}
      </mark>
      {text.slice(idx + term.length)}
    </>
  );
}
