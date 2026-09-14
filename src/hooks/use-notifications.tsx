import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type Notification = {
  id: string;
  kind: "exam" | "task" | "focus" | "planner" | "reminder" | "system";
  title: string;
  body: string | null;
  link: string | null;
  related_id: string | null;
  read: boolean;
  created_at: string;
};

type Ctx = {
  items: Notification[];
  unread: number;
  loading: boolean;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  push: (n: Omit<Notification, "id" | "read" | "created_at">) => Promise<void>;
};

const NotifContext = createContext<Ctx | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const seededRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("id,kind,title,body,link,related_id,read,created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    setItems((data ?? []) as Notification[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    setLoading(true);
    refresh();
  }, [refresh]);

  // Auto-generate notifications from exams/tasks (once per session per user)
  useEffect(() => {
    if (!user) return;
    if (seededRef.current === user.id) return;
    seededRef.current = user.id;

    (async () => {
      const now = new Date();
      const in7 = new Date(now);
      in7.setDate(in7.getDate() + 7);

      // Existing related_ids per kind, to avoid duplicates
      const { data: existing } = await supabase
        .from("notifications")
        .select("kind,related_id")
        .in("kind", ["exam", "task"]);
      const seen = new Set((existing ?? []).map((r) => `${r.kind}:${r.related_id ?? ""}`));

      // Upcoming exams within 7 days
      const { data: exams } = await supabase
        .from("exams")
        .select("id,subject,exam_date")
        .lte("exam_date", in7.toISOString())
        .gte("exam_date", now.toISOString());
      const examInserts = (exams ?? [])
        .filter((e) => !seen.has(`exam:${e.id}`))
        .map((e) => {
          const days = Math.max(
            0,
            Math.ceil((new Date(e.exam_date).getTime() - now.getTime()) / 86_400_000),
          );
          return {
            user_id: user.id,
            kind: "exam",
            title: `${e.subject} exam ${days === 0 ? "today" : `in ${days} day${days === 1 ? "" : "s"}`}`,
            body: new Date(e.exam_date).toLocaleString(),
            link: "/",
            related_id: e.id,
          };
        });

      // Tasks with due_date today or overdue, not done
      const todayEnd = new Date(now);
      todayEnd.setHours(23, 59, 59, 999);
      const { data: dueTasks } = await supabase
        .from("tasks")
        .select("id,title,due_date,done")
        .eq("done", false)
        .not("due_date", "is", null)
        .lte("due_date", todayEnd.toISOString());
      const taskInserts = (dueTasks ?? [])
        .filter((t) => !seen.has(`task:${t.id}`))
        .map((t) => ({
          user_id: user.id,
          kind: "task",
          title: `Task due: ${t.title}`,
          body: t.due_date ? new Date(t.due_date).toLocaleDateString() : null,
          link: "/tasks",
          related_id: t.id,
        }));

      const inserts = [...examInserts, ...taskInserts];
      if (inserts.length) {
        await supabase.from("notifications").insert(inserts);
        refresh();
      }
    })();
  }, [user, refresh]);

  const markRead = useCallback(async (id: string) => {
    setItems((it) => it.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await supabase.from("notifications").update({ read: true }).eq("id", id);
  }, []);

  const markAllRead = useCallback(async () => {
    if (!user) return;
    setItems((it) => it.map((n) => ({ ...n, read: true })));
    await supabase.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
  }, [user]);

  const remove = useCallback(async (id: string) => {
    setItems((it) => it.filter((n) => n.id !== id));
    await supabase.from("notifications").delete().eq("id", id);
  }, []);

  const push = useCallback<Ctx["push"]>(
    async (n) => {
      if (!user) return;
      const { data } = await supabase
        .from("notifications")
        .insert({ ...n, user_id: user.id })
        .select("id,kind,title,body,link,related_id,read,created_at")
        .single();
      if (data) setItems((it) => [data as Notification, ...it]);
    },
    [user],
  );

  const unread = items.filter((n) => !n.read).length;

  return (
    <NotifContext.Provider value={{ items, unread, loading, refresh, markRead, markAllRead, remove, push }}>
      {children}
    </NotifContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotifContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationsProvider");
  return ctx;
}
