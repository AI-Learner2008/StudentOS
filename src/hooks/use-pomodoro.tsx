import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { FOCUS_MODES } from "@/lib/focus";

export const MODES = {
  focus25: { label: "25m", minutes: 25 },
  focus50: { label: "50m", minutes: 50 },
  short: { label: "Short", minutes: 5 },
  long: { label: "Long", minutes: 15 },
} as const;
export type Mode = keyof typeof MODES;

const STORAGE_KEY = "pomodoro:v1";

type Persisted = {
  mode: Mode;
  subject: string;
  // when running: epoch ms when the current run will hit zero
  endsAt: number | null;
  // when paused: seconds remaining
  pausedRemaining: number | null;
};

const initial: Persisted = {
  mode: "focus25",
  subject: "",
  endsAt: null,
  pausedRemaining: null,
};

function load(): Persisted {
  if (typeof window === "undefined") return initial;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Persisted;
    return { ...initial, ...parsed };
  } catch {
    return initial;
  }
}

function save(state: Persisted) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

type Ctx = {
  mode: Mode;
  subject: string;
  setSubject: (s: string) => void;
  setMode: (m: Mode) => void;
  secondsLeft: number;
  running: boolean;
  totalSeconds: number;
  start: () => void;
  pause: () => void;
  reset: () => void;
  todayCount: number;
  refreshToday: () => Promise<void>;
};

const PomodoroContext = createContext<Ctx | null>(null);

export function PomodoroProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<Persisted>(() => load());
  const [now, setNow] = useState(() => Date.now());
  const [todayCount, setTodayCount] = useState(0);
  const loggedKeyRef = useRef<string | null>(null);

  const totalSeconds = MODES[state.mode].minutes * 60;
  const running = state.endsAt !== null;
  const secondsLeft = running
    ? Math.max(0, Math.ceil((state.endsAt! - now) / 1000))
    : state.pausedRemaining ?? totalSeconds;

  // persist whenever state changes
  useEffect(() => {
    save(state);
  }, [state]);

  // tick
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [running]);

  // cross-tab sync
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue));
        } catch {
          /* noop */
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const refreshToday = useCallback(async () => {
    if (!user) return;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const { count } = await supabase
      .from("focus_sessions")
      .select("id", { count: "exact", head: true })
      .in("mode", [...FOCUS_MODES])
      .gte("completed_at", start.toISOString());
    setTodayCount(count ?? 0);
  }, [user]);

  useEffect(() => {
    refreshToday();
  }, [refreshToday]);

  // detect completion and log to supabase exactly once per run
  useEffect(() => {
    if (!running || !user) return;
    if (secondsLeft > 0) return;
    const key = String(state.endsAt);
    if (loggedKeyRef.current === key) return;
    loggedKeyRef.current = key;
    const duration = MODES[state.mode].minutes * 60;
    const subj = state.subject.trim() || null;
    const isFocus = (FOCUS_MODES as readonly string[]).includes(state.mode);
    setState((s) => ({ ...s, endsAt: null, pausedRemaining: null }));
    if (!isFocus) {
      toast.success("Break complete");
      return;
    }
    (async () => {
      const { error } = await supabase.from("focus_sessions").insert({
        user_id: user.id,
        subject: subj,
        mode: state.mode,
        duration_seconds: duration,
      });
      if (error) toast.error(error.message);
      else {
        toast.success("Focus session logged");
        refreshToday();
        try {
          window.dispatchEvent(new CustomEvent("focus-session-logged"));
        } catch {
          /* noop */
        }
      }
    })();
  }, [running, secondsLeft, state.endsAt, state.mode, state.subject, user, refreshToday]);

  const start = useCallback(() => {
    setState((s) => {
      const remaining = s.pausedRemaining ?? MODES[s.mode].minutes * 60;
      loggedKeyRef.current = null;
      return { ...s, endsAt: Date.now() + remaining * 1000, pausedRemaining: null };
    });
  }, []);

  const pause = useCallback(() => {
    setState((s) => {
      if (s.endsAt === null) return s;
      const remaining = Math.max(0, Math.ceil((s.endsAt - Date.now()) / 1000));
      return { ...s, endsAt: null, pausedRemaining: remaining };
    });
  }, []);

  const reset = useCallback(() => {
    loggedKeyRef.current = null;
    setState((s) => ({ ...s, endsAt: null, pausedRemaining: null }));
  }, []);

  const setMode = useCallback((m: Mode) => {
    loggedKeyRef.current = null;
    setState((s) => ({ ...s, mode: m, endsAt: null, pausedRemaining: null }));
  }, []);

  const setSubject = useCallback((subject: string) => {
    setState((s) => ({ ...s, subject }));
  }, []);

  return (
    <PomodoroContext.Provider
      value={{
        mode: state.mode,
        subject: state.subject,
        setSubject,
        setMode,
        secondsLeft,
        running,
        totalSeconds,
        start,
        pause,
        reset,
        todayCount,
        refreshToday,
      }}
    >
      {children}
    </PomodoroContext.Provider>
  );
}

export function usePomodoro() {
  const ctx = useContext(PomodoroContext);
  if (!ctx) throw new Error("usePomodoro must be used within PomodoroProvider");
  return ctx;
}
