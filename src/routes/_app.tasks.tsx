import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/dashboard/Header";
import { Tasks } from "@/components/dashboard/Tasks";
import { QuickCapture } from "@/components/dashboard/QuickCapture";

export const Route = createFileRoute("/_app/tasks")({
  head: () => ({
    meta: [
      { title: "Tasks — Student OS" },
      { name: "description", content: "Track assignments and to-dos with priority-aware sorting and completed-task grouping in Student OS." },
      { property: "og:title", content: "Tasks — Student OS" },
      { property: "og:description", content: "Track assignments and to-dos with priority-aware sorting and completed-task grouping in Student OS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TasksPage,
});

function TasksPage() {
  return (
    <>
      <Header title="Tasks & Assignments" subtitle="Smart sorted · Priority aware" />
      <main className="flex-1 space-y-5 px-4 py-5 md:px-6 md:py-6">
        <div className="grid gap-4 md:gap-5 xl:grid-cols-[2fr_1fr]">
          <Tasks />
          <QuickCapture />
        </div>
      </main>
    </>
  );
}
