import { useEffect, useState } from "react";
import { Plus, Circle, CheckCircle2, Trash2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

type Task = {
  id: string;
  title: string;
  tag: string;
  due_label: string;
  done: boolean;
  priority: "high" | "med" | "low";
};

const priorityColor = {
  high: "text-destructive border-destructive/40 bg-destructive/10",
  med: "text-warning border-warning/40 bg-warning/10",
  low: "text-muted-foreground border-border bg-secondary",
};

export function Tasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("id,title,tag,due_label,done,priority")
        .order("done", { ascending: true })
        .order("created_at", { ascending: false });
      if (!active) return;
      if (error) toast.error(error.message);
      else setTasks((data ?? []) as Task[]);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const toggle = async (id: string, done: boolean) => {
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, done: !done } : t)));
    const { error } = await supabase.from("tasks").update({ done: !done }).eq("id", id);
    if (error) toast.error(error.message);
  };

  const remove = async (id: string) => {
    setTasks((ts) => ts.filter((t) => t.id !== id));
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) toast.error(error.message);
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !user) return;
    const draft = {
      user_id: user.id,
      title: input.trim(),
      tag: "New",
      due_label: "Today",
      priority: "med" as const,
      done: false,
    };
    setInput("");
    const { data, error } = await supabase.from("tasks").insert(draft).select("id,title,tag,due_label,done,priority").single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setTasks((ts) => [data as Task, ...ts]);
  };

  const openTasks = tasks.filter((t) => !t.done);
  const doneTasks = tasks.filter((t) => t.done);
  const open = openTasks.length;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/60 bg-gradient-card p-6 shadow-card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Today</p>
          <h3 className="mt-1 text-lg font-semibold">
            Tasks <span className="text-muted-foreground">· {open} open</span>
          </h3>
        </div>
      </div>

      <form onSubmit={add} className="mt-4 flex items-center gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Add a task and press enter…"
          aria-label="New task"
          className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-secondary/50 px-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/60"
        />
        <button
          type="submit"
          aria-label="Add task"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground shadow-glow"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      <ul className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <li key={i} className="h-14 animate-pulse rounded-xl border border-border/40 bg-secondary/30" />
          ))
        ) : tasks.length === 0 ? (
          <li className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/60 bg-secondary/20 px-4 py-10 text-center">
            <CheckCircle2 className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium">All clear</p>
            <p className="text-xs text-muted-foreground">Add your first task above to get going.</p>
          </li>
        ) : (
          <>
            {openTasks.map((t) => (
              <TaskRow key={t.id} t={t} onToggle={toggle} onRemove={remove} />
            ))}
            {doneTasks.length > 0 && (
              <>
                <li className="flex items-center gap-2 pt-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  <span>Completed · {doneTasks.length}</span>
                  <span className="h-px flex-1 bg-border/60" />
                </li>
                {doneTasks.map((t) => (
                  <TaskRow key={t.id} t={t} onToggle={toggle} onRemove={remove} />
                ))}
              </>
            )}
          </>
        )}
        {loading && (
          <li className="flex items-center justify-center pt-2 text-xs text-muted-foreground">
            <Loader2 className="mr-1.5 h-3 w-3 animate-spin" /> Loading your tasks
          </li>
        )}
      </ul>
    </div>
  );
}

function TaskRow({
  t,
  onToggle,
  onRemove,
}: {
  t: Task;
  onToggle: (id: string, done: boolean) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <li
      className={cn(
        "group flex items-center gap-3 rounded-xl border border-border/60 bg-secondary/40 p-3 transition-colors hover:border-primary/40",
        t.done && "opacity-60",
      )}
    >
      <button
        onClick={() => onToggle(t.id, t.done)}
        className="text-muted-foreground hover:text-primary"
        aria-label={t.done ? "Mark task as not done" : "Mark task as done"}
      >
        {t.done ? <CheckCircle2 className="h-5 w-5 text-success" /> : <Circle className="h-5 w-5" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-medium", t.done && "line-through text-muted-foreground")}>{t.title}</p>
        <p className="text-xs text-muted-foreground">{t.due_label}</p>
      </div>
      <span className={cn("rounded-md border px-2 py-0.5 text-[11px] font-medium", priorityColor[t.priority])}>
        {t.tag}
      </span>
      <button
        onClick={() => onRemove(t.id)}
        className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
        aria-label="Delete task"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}
