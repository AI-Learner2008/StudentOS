import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, ListChecks, Timer, BarChart3, Settings, GraduationCap, LogOut, BookOpen, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";

const nav = [
  { label: "Dashboard", icon: LayoutDashboard, to: "/" },
  { label: "AI Planner", icon: Sparkles, to: "/planner" },
  { label: "Tasks", icon: ListChecks, to: "/tasks" },
  { label: "Focus", icon: Timer, to: "/focus" },
  { label: "Notes", icon: BookOpen, to: "/notes" },
  { label: "Analytics", icon: BarChart3, to: "/analytics" },
] as const;

export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { signOut } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    navigate({ to: "/auth", replace: true });
  };


  return (
    <aside className="hidden lg:flex w-60 shrink-0 flex-col gap-6 border-r border-border/60 bg-sidebar/70 px-4 py-6 backdrop-blur-xl">
      <Link to="/" className="flex items-center gap-2.5 px-1">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-primary shadow-glow">
          <GraduationCap className="h-5 w-5 text-primary-foreground" />
        </div>
        <div>
          <p className="text-sm font-semibold tracking-tight">Student OS</p>
          <p className="text-[11px] text-muted-foreground">Calm. Focused. Smart.</p>
        </div>
      </Link>

      <nav className="flex flex-col gap-0.5">
        {nav.map((item) => {
          const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
          return (
            <Link
              key={item.label}
              to={item.to}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-secondary text-foreground shadow-inset"
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
              )}
            >
              {active && <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-gradient-primary shadow-glow" />}
              <item.icon className={cn("h-4 w-4 transition-colors", active && "text-primary")} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3">


        <Link
          to="/settings"
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
            pathname.startsWith("/settings") ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Settings className="h-4 w-4" /> Settings
        </Link>
        <button
          onClick={handleSignOut}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>

      </div>
    </aside>
  );
}
