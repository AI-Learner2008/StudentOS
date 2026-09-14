import { useEffect, useState } from "react";
import { Zap, Send, BookOpen, ListChecks, Lightbulb } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

type Capture = { id: string; text: string; category: "task" | "note" | "idea" };

const categorize = (t: string): Capture["category"] => {
  const l = t.toLowerCase();
  if (/(todo|do |finish|submit|email|call|read |write |study )/.test(l)) return "task";
  if (/(idea|what if|maybe|try )/.test(l)) return "idea";
  return "note";
};

const iconFor = { task: ListChecks, note: BookOpen, idea: Lightbulb };
const colorFor = {
  task: "text-primary bg-primary/10 border-primary/30",
  note: "text-accent bg-accent/10 border-accent/30",
  idea: "text-warning bg-warning/10 border-warning/30",
};

export function QuickCapture() {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [items, setItems] = useState<Capture[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("notes")
        .select("id,text,category")
        .in("category", ["task", "note", "idea"])
        .order("created_at", { ascending: false })
        .limit(5);
      setItems((data ?? []) as Capture[]);
      setLoading(false);
    })();
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !user) return;
    const draft = { user_id: user.id, text: text.trim(), category: categorize(text) };
    setText("");
    const { data, error } = await supabase.from("notes").insert(draft).select("id,text,category").single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setItems((it) => [data as Capture, ...it].slice(0, 5));
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-gradient-card p-5 shadow-card shadow-inset">
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-accent shadow-glow-accent">
          <Zap className="h-3.5 w-3.5 text-accent-foreground" />
        </div>
        <h3 className="text-sm font-semibold">Quick capture</h3>
        <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground">AI sorted</span>
      </div>

      <form onSubmit={submit} className="mt-3 flex items-center gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Brain dump anything…"
          aria-label="Quick capture"
          className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
        />
        <button
          type="submit"
          aria-label="Save capture"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground shadow-glow transition-transform hover:scale-105"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      <ul className="mt-3 space-y-1.5">
        {loading ? (
          Array.from({ length: 2 }).map((_, i) => (
            <li key={i} className="h-9 animate-pulse rounded-lg border border-border/40 bg-secondary/30" />
          ))
        ) : items.length === 0 ? (
          <li className="rounded-lg border border-dashed border-border/60 bg-secondary/20 px-3 py-4 text-center text-xs text-muted-foreground">
            Nothing captured yet.
          </li>
        ) : (
          items.map((c) => {
            const Icon = iconFor[c.category];
            return (
              <li
                key={c.id}
                className="flex items-center gap-2.5 rounded-lg border border-border/50 bg-secondary/30 px-3 py-2 text-sm animate-fade-in"
              >
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${colorFor[c.category]}`}>
                  <Icon className="h-3 w-3" />
                </span>
                <span className="truncate">{c.text}</span>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
