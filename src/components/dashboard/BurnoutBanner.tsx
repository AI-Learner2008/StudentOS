import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { FOCUS_MODES } from "@/lib/focus";

const DISMISS_KEY = "studentos.burnout.dismissed";

export function BurnoutBanner() {
  const { user } = useAuth();
  const [streak, setStreak] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      since.setDate(since.getDate() - 6); // last 7 days
      const { data } = await supabase
        .from("focus_sessions")
        .select("duration_seconds,completed_at")
          .in("mode", [...FOCUS_MODES])
        .gte("completed_at", since.toISOString());

      const perDay = new Map<string, number>();
      (data ?? []).forEach((s) => {
        const k = new Date(s.completed_at).toISOString().slice(0, 10);
        perDay.set(k, (perDay.get(k) ?? 0) + (s.duration_seconds ?? 0) / 3600);
      });

      // count consecutive heavy days ending today/yesterday
      let consec = 0;
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() - i);
        const k = d.toISOString().slice(0, 10);
        if ((perDay.get(k) ?? 0) >= 7) consec += 1;
        else break;
      }
      setStreak(consec);

      const dismissed = typeof window !== "undefined" && window.sessionStorage.getItem(DISMISS_KEY) === "1";
      setShow(consec >= 4 && !dismissed);
    })();
  }, [user]);

  if (!show) return null;

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setShow(false);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-warning/30 bg-warning/5 p-4 shadow-inset animate-slide-up md:p-5">
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-warning/10 blur-2xl" />
      <button
        onClick={dismiss}
        className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="relative flex items-start gap-3 pr-8">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            You've studied 7h+ for {streak} day{streak === 1 ? "" : "s"} straight.
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Productivity trends down past this point. Try a lighter day tomorrow — a short walk, lighter
            revision, no new material.
          </p>
        </div>
      </div>
    </div>
  );
}
