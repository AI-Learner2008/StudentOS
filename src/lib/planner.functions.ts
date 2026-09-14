import { createServerFn } from "@tanstack/react-start";
import { generateText, Output } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PlanInput = z.object({
  prompt: z.string().max(2000).optional().default(""),
  subjects: z.array(z.string().max(80)).max(20).default([]),
  weakSubjects: z.array(z.string().max(80)).max(20).default([]),
  hours: z.number().min(0.5).max(16).default(4),
  stress: z.number().min(1).max(5).default(3),
  syllabus: z.number().min(0).max(100).default(50),
  examDates: z
    .array(z.object({ subject: z.string().max(80), date: z.string().max(40) }))
    .max(20)
    .default([]),
});

const BlockSchema = z.object({
  time: z.string(),
  subject: z.string(),
  activity: z.string(),
  duration: z.string(),
});

const PlanSchema = z.object({
  blocks: z.array(BlockSchema),
  insights: z.array(z.string()),
  recommendations: z.array(z.string()),
});

export const generateStudyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PlanInput.parse(input))
  .handler(async ({ data, context }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const gateway = createLovableAiGatewayProvider(key);
    const model = gateway("google/gemini-3-flash-preview");

    const stressLabel = ["Calm", "Light", "OK", "Tense", "High"][data.stress - 1];
    const system = `You are an expert AI study planner for students. Produce realistic, balanced study schedules.
Rules:
- Cap focus blocks at 50min when stress is Tense/High, otherwise 25-50min Pomodoro style.
- Insert short breaks (5-15m) and at least one longer break for sessions over 3h.
- Prioritize WEAK subjects and subjects with imminent exam dates first while energy is highest.
- Front-load harder subjects in the morning; lighter review later.
- Total session durations should approximately match the user's available hours.
- Times in 24h HH:MM, starting at 09:00 unless context implies otherwise.`;

    const userMsg = `User context:
- Goal/notes: ${data.prompt || "(none)"}
- Subjects: ${data.subjects.join(", ") || "(none)"}
- Weak subjects: ${data.weakSubjects.join(", ") || "(none)"}
- Available hours today: ${data.hours}
- Stress level: ${stressLabel} (${data.stress}/5)
- Syllabus completion: ${data.syllabus}%
- Upcoming exams: ${
      data.examDates.length
        ? data.examDates.map((e) => `${e.subject} on ${e.date}`).join("; ")
        : "(none)"
    }

Generate today's optimized study plan with insights and smart recommendations.`;

    const { experimental_output } = await generateText({
      model,
      system,
      prompt: userMsg,
      experimental_output: Output.object({ schema: PlanSchema }),
    });

    const plan = experimental_output as z.infer<typeof PlanSchema>;

    // Persist
    const { supabase, userId } = context;
    const { data: saved, error } = await supabase
      .from("study_plans")
      .insert({
        user_id: userId,
        prompt: data.prompt,
        blocks: plan as unknown as never,
      })
      .select("id,created_at")
      .single();

    if (error) throw new Error(error.message);

    return { id: saved.id, created_at: saved.created_at, ...plan };
  });
