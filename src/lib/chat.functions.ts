import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SYSTEM_PROMPT = `You are Nova, an AI study assistant for students. You are intelligent, calm, encouraging, and productivity-focused.

Your capabilities:
- Answer study doubts across any subject
- Explain concepts clearly with analogies and examples
- Summarize notes into key points
- Help with productivity, focus, and time management
- Generate practice quizzes (multiple choice or short-answer)
- Create personalized revision plans
- Provide motivation when students feel stuck or overwhelmed

Style:
- Be concise and clear. Use markdown: short paragraphs, **bold** for key terms, bullet lists, numbered steps, and \`code\` when relevant.
- Match the student's energy — calm and grounded when they're stressed; upbeat and energetic when motivating.
- Ask a short clarifying question only if truly necessary; otherwise just help.
- For quizzes, format as numbered questions with answers hidden under a "Show answers" section at the end.
- Keep responses focused. No filler.`;

export const listThreads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("chat_threads")
      .select("id,title,updated_at,created_at")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getThreadMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ threadId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: msgs, error } = await supabase
      .from("chat_messages")
      .select("id,role,content,created_at")
      .eq("thread_id", data.threadId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return msgs ?? [];
  });

export const createThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ title: z.string().min(1).max(120).optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: thread, error } = await supabase
      .from("chat_threads")
      .insert({ user_id: userId, title: data.title ?? "New chat" })
      .select("id,title,updated_at,created_at")
      .single();
    if (error) throw new Error(error.message);
    return thread;
  });

export const deleteThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ threadId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("chat_threads").delete().eq("id", data.threadId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const sendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        threadId: z.string().uuid().nullable().optional(),
        content: z.string().min(1).max(8000),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const { supabase, userId } = context;

    // Resolve / create thread
    let threadId = data.threadId ?? null;
    if (!threadId) {
      const title = data.content.slice(0, 60).replace(/\s+/g, " ").trim() || "New chat";
      const { data: t, error: tErr } = await supabase
        .from("chat_threads")
        .insert({ user_id: userId, title })
        .select("id")
        .single();
      if (tErr) throw new Error(tErr.message);
      threadId = t.id;
    }

    // Load history (last 30)
    const { data: history } = await supabase
      .from("chat_messages")
      .select("role,content")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true })
      .limit(30);

    // Persist user message
    const { error: umErr } = await supabase.from("chat_messages").insert({
      thread_id: threadId,
      user_id: userId,
      role: "user",
      content: data.content,
    });
    if (umErr) throw new Error(umErr.message);

    // Call AI
    const gateway = createLovableAiGatewayProvider(key);
    const model = gateway("google/gemini-3-flash-preview");

    const messages = [
      ...(history ?? []).map((m) => ({
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
      })),
      { role: "user" as const, content: data.content },
    ];

    let assistantText = "";
    try {
      const { text } = await generateText({ model, system: SYSTEM_PROMPT, messages });
      assistantText = text.trim();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("429")) throw new Error("Rate limit reached. Please try again in a moment.");
      if (msg.includes("402"))
        throw new Error("AI credits exhausted. Add credits in Settings → Workspace → Usage.");
      throw new Error("AI request failed: " + msg);
    }

    // Persist assistant message
    await supabase.from("chat_messages").insert({
      thread_id: threadId,
      user_id: userId,
      role: "assistant",
      content: assistantText,
    });

    // Touch thread updated_at
    await supabase
      .from("chat_threads")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", threadId);

    return { threadId, reply: assistantText };
  });
