import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, ListChecks, Timer, Sparkles, BarChart3, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { label: "Home", icon: LayoutDashboard, to: "/" },
  { label: "Planner", icon: Sparkles, to: "/planner" },
  { label: "Tasks", icon: ListChecks, to: "/tasks" },
  { label: "Focus", icon: Timer, to: "/focus" },
  { label: "Notes", icon: BookOpen, to: "/notes" },
  { label: "Stats", icon: BarChart3, to: "/analytics" },
] as const;

export function MobileNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-sidebar/90 backdrop-blur-xl lg:hidden">
      <ul className="grid grid-cols-6">
        {items.map((it) => {
          const active = it.to === "/" ? pathname === "/" : pathname.startsWith(it.to);
          return (
            <li key={it.label}>
              <Link
                to={it.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <it.icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_8px_oklch(0.74_0.17_240/0.6)]")} />
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
