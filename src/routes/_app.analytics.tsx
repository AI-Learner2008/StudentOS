import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/dashboard/Header";
import { Analytics } from "@/components/dashboard/Analytics";
import { StatCards } from "@/components/dashboard/StatCards";
import { Heatmap } from "@/components/dashboard/Heatmap";

export const Route = createFileRoute("/_app/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — Student OS" },
      { name: "description", content: "See real study analytics: daily and weekly focus time, session counts, and streak heatmap." },
      { property: "og:title", content: "Analytics — Student OS" },
      { property: "og:description", content: "See real study analytics: daily and weekly focus time, session counts, and streak heatmap." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  return (
    <>
      <Header title="Analytics" subtitle="Trends · Patterns · Insights" />
      <main className="flex-1 space-y-5 px-4 py-5 md:px-6 md:py-6">
        <StatCards />
        <Analytics />
        <Heatmap />
      </main>
    </>
  );
}
