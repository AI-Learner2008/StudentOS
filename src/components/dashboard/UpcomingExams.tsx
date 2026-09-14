import { useEffect, useState } from "react";
import { CalendarDays, ChevronRight, Plus, Trash2, MapPin, Pencil, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Exam = {
  id: string;
  subject: string;
  exam_date: string;
  location: string | null;
  notes: string | null;
  color: string;
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function daysFromNow(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  return Math.ceil(ms / 86_400_000);
}

export function UpcomingExams() {
  const { user } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);

  const load = async () => {
    const { data, error } = await supabase
      .from("exams")
      .select("id,subject,exam_date,location,notes,color")
      .gte("exam_date", new Date(Date.now() - 86_400_000).toISOString())
      .order("exam_date", { ascending: true });
    if (error) toast.error(error.message);
    else setExams((data ?? []) as Exam[]);
    setLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const remove = async (id: string) => {
    setExams((es) => es.filter((e) => e.id !== id));
    const { error } = await supabase.from("exams").delete().eq("id", id);
    if (error) toast.error(error.message);
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-gradient-card p-5 shadow-card shadow-inset">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
          <h3 className="truncate text-sm font-semibold">Upcoming exams</h3>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
          className="flex items-center gap-1 rounded-md border border-border bg-secondary/60 px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <Plus className="h-3 w-3" /> Add
        </button>
      </div>

      <ul className="mt-4 space-y-2">
        {loading ? (
          Array.from({ length: 2 }).map((_, i) => (
            <li key={i} className="h-16 animate-pulse rounded-xl border border-border/40 bg-secondary/30" />
          ))
        ) : exams.length === 0 ? (
          <li className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-border/60 bg-secondary/20 px-4 py-6 text-center">
            <CalendarDays className="h-5 w-5 text-muted-foreground" />
            <p className="text-xs font-medium">No upcoming exams</p>
            <p className="text-[11px] text-muted-foreground">Tap Add to schedule one.</p>
          </li>
        ) : (
          exams.slice(0, 6).map((e) => {
            const d = new Date(e.exam_date);
            const days = daysFromNow(e.exam_date);
            return (
              <li
                key={e.id}
                className="group flex items-center gap-3 rounded-xl border border-border/60 bg-secondary/40 p-3 transition-colors hover:border-primary/40"
              >
                <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-background/50 text-[10px] uppercase">
                  <span className="font-semibold tracking-wider text-primary">{MONTHS[d.getMonth()]}</span>
                  <span className="font-mono text-sm font-semibold tabular-nums">{d.getDate()}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{e.subject}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {days <= 0 ? "Today" : `in ${days} day${days === 1 ? "" : "s"}`}
                    {e.location ? ` · ${e.location}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  <button
                    onClick={() => {
                      setEditing(e);
                      setOpen(true);
                    }}
                    aria-label={`Edit exam: ${e.subject}`}
                    className="rounded-md p-2 text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => remove(e.id)}
                    aria-label={`Delete exam: ${e.subject}`}
                    className="rounded-md p-2 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" />
              </li>
            );
          })
        )}
      </ul>

      <ExamDialog
        open={open}
        onOpenChange={setOpen}
        editing={editing}
        onSaved={() => {
          setOpen(false);
          load();
        }}
      />
    </div>
  );
}

function ExamDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: Exam | null;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (editing) {
        setSubject(editing.subject);
        setDate(new Date(editing.exam_date).toISOString().slice(0, 16));
        setLocation(editing.location ?? "");
        setNotes(editing.notes ?? "");
      } else {
        setSubject("");
        setDate("");
        setLocation("");
        setNotes("");
      }
    }
  }, [open, editing]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !subject.trim() || !date) return;
    setSaving(true);
    const payload = {
      user_id: user.id,
      subject: subject.trim(),
      exam_date: new Date(date).toISOString(),
      location: location.trim() || null,
      notes: notes.trim() || null,
    };
    const { error } = editing
      ? await supabase.from("exams").update(payload).eq("id", editing.id)
      : await supabase.from("exams").insert(payload);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(editing ? "Exam updated" : "Exam added");
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit exam" : "Add exam"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Subject</label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Calculus II"
              className="mt-1 h-10 w-full rounded-lg border border-border bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Date & time</label>
            <input
              required
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-border bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Location (optional)</label>
            <div className="relative mt-1">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Hall B, Room 204"
                className="h-10 w-full rounded-lg border border-border bg-secondary/50 pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="mt-1 w-full resize-none rounded-lg border border-border bg-secondary/50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-lg border border-border bg-secondary/50 px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <X className="mr-1 inline h-3.5 w-3.5" /> Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !subject.trim() || !date}
              className="rounded-lg bg-gradient-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-glow disabled:opacity-60"
            >
              {saving ? "Saving…" : editing ? "Save" : "Add exam"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
