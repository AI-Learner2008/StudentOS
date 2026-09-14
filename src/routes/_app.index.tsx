import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/dashboard/Header";
import { StatCards } from "@/components/dashboard/StatCards";
import { Pomodoro } from "@/components/dashboard/Pomodoro";
import { Tasks } from "@/components/dashboard/Tasks";
import { AIPlanner } from "@/components/dashboard/AIPlanner";
import { UpcomingExams } from "@/components/dashboard/UpcomingExams";
import { QuickCapture } from "@/components/dashboard/QuickCapture";
import { BurnoutBanner } from "@/components/dashboard/BurnoutBanner";
import { WeeklyGoal } from "@/components/dashboard/WeeklyGoal";

export const Route = createFileRoute("/_app/")({
  head: () => ({
    meta: [
      { title: "Student OS — Your calm, AI-powered study dashboard" },
      { name: "description", content: "Plan smarter, focus deeper, and beat overwhelm with AI study planning, tasks, Pomodoro, and analytics." },
      { property: "og:title", content: "Student OS — Your calm, AI-powered study dashboard" },
      { property: "og:description", content: "Plan smarter, focus deeper, and beat overwhelm with AI study planning, tasks, Pomodoro, and analytics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  return (
    <>
      <Header />
      <main className="flex-1 space-y-5 px-4 py-5 md:px-6 md:py-6">
        <StatCards />
        <BurnoutBanner />

        <div className="grid gap-4 md:gap-5 xl:grid-cols-3">
          <div className="xl:col-span-2"><AIPlanner context={{ prompt: "Today's study plan", subjects: [], weakSubjects: [], hours: 4, stress: 3, syllabus: 50 }} /></div>
          <div className="space-y-4"><WeeklyGoal /><UpcomingExams /></div>
        </div>

        <div className="grid gap-4 md:gap-5 xl:grid-cols-[1fr_1.1fr]">
          <Pomodoro />
          <Tasks />
        </div>

        <QuickCapture />
      </main>
    </>
  );
}
