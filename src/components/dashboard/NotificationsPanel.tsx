import { useNavigate } from "@tanstack/react-router";
import { Bell, BookOpen, CalendarDays, CheckCheck, ListChecks, Sparkles, Timer, Trash2 } from "lucide-react";
import { useNotifications, type Notification } from "@/hooks/use-notifications";

const iconFor = {
  exam: CalendarDays,
  task: ListChecks,
  focus: Timer,
  planner: Sparkles,
  reminder: BookOpen,
  system: Bell,
} as const;

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const { items, unread, markRead, markAllRead, remove } = useNotifications();
  const navigate = useNavigate();

  const open = (n: Notification) => {
    if (!n.read) markRead(n.id);
    if (n.link) {
      onClose();
      navigate({ to: n.link });
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <div>
          <p className="text-sm font-semibold">Notifications</p>
          <p className="text-xs text-muted-foreground">
            {unread > 0 ? `${unread} unread` : "All caught up"}
          </p>
        </div>
        <button
          onClick={markAllRead}
          disabled={unread === 0}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          <CheckCheck className="h-3 w-3" /> Mark all
        </button>
      </div>
      <ul className="max-h-[24rem] overflow-y-auto py-1">
        {items.length === 0 ? (
          <li className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <Bell className="h-5 w-5 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">No notifications yet.</p>
          </li>
        ) : (
          items.map((n) => {
            const Icon = iconFor[n.kind] ?? Bell;
            return (
              <li
                key={n.id}
                className={`group relative flex items-start gap-2.5 px-4 py-2.5 hover:bg-secondary/50 ${
                  !n.read ? "bg-primary/5" : ""
                }`}
              >
                <button onClick={() => open(n)} className="flex flex-1 items-start gap-2.5 text-left min-w-0">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-secondary text-primary">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{n.title}</p>
                    {n.body && <p className="truncate text-[11px] text-muted-foreground">{n.body}</p>}
                    <p className="text-[10px] text-muted-foreground/80">{timeAgo(n.created_at)}</p>
                  </div>
                  {!n.read && <span className="ml-1 mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(n.id);
                  }}
                  aria-label="Dismiss"
                  className="opacity-0 transition-opacity group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
