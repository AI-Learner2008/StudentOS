import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileNav } from "@/components/dashboard/MobileNav";
import { AIAssistant } from "@/components/assistant/AIAssistant";
import { useAuth } from "@/hooks/use-auth";
import { PomodoroProvider } from "@/hooks/use-pomodoro";
import { ProfileProvider } from "@/hooks/use-profile";
import { NotificationsProvider } from "@/hooks/use-notifications";
import { FloatingPomodoroBadge } from "@/components/dashboard/FloatingPomodoroBadge";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth", replace: true });
  }, [user, loading, navigate]);

  if (loading || !user) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <p className="text-xs uppercase tracking-[0.18em]">Loading your workspace</p>
      </div>
    );
  }

  return (
    <ProfileProvider>
      <NotificationsProvider>
        <PomodoroProvider>
          <div className="flex min-h-dvh w-full bg-background text-foreground animate-fade-in">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
              <Outlet />
            </div>
            <MobileNav />
            <AIAssistant />
            <FloatingPomodoroBadge />
          </div>
        </PomodoroProvider>
      </NotificationsProvider>
    </ProfileProvider>
  );
}
