import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import {
  Sparkles,
  X,
  Send,
  Plus,
  Trash2,
  Mic,
  History,
  Loader2,
  MessageSquare,
  ChevronLeft,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  createThread,
  deleteThread,
  getThreadMessages,
  listThreads,
  sendChatMessage,
} from "@/lib/chat.functions";

type Msg = { id: string; role: "user" | "assistant" | "system"; content: string };
type Thread = { id: string; title: string; updated_at: string; created_at: string };

const SUGGESTED = [
  { icon: "📘", label: "Explain a concept", prompt: "Explain photosynthesis in simple terms with an analogy." },
  { icon: "📝", label: "Summarize notes", prompt: "Summarize this into key points:\n\n" },
  { icon: "🧠", label: "Quiz me", prompt: "Generate a 5-question quiz on Newton's laws of motion." },
  { icon: "📅", label: "Revision plan", prompt: "Create a 7-day revision plan for my upcoming biology exam." },
  { icon: "⚡", label: "Boost focus", prompt: "I'm struggling to focus today. Give me a calm, practical reset." },
  { icon: "💪", label: "Motivate me", prompt: "I feel overwhelmed with studies. Motivate me in a grounded way." },
];

export function AIAssistant() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"chat" | "history">("chat");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const list = useServerFn(listThreads);
  const getMsgs = useServerFn(getThreadMessages);
  const create = useServerFn(createThread);
  const remove = useServerFn(deleteThread);
  const send = useServerFn(sendChatMessage);

  // Load threads when opened
  useEffect(() => {
    if (!open) return;
    list()
      .then((t) => setThreads(t as Thread[]))
      .catch(() => {});
  }, [open, list]);

  // Load messages when thread changes
  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return;
    }
    getMsgs({ data: { threadId: activeThreadId } })
      .then((m) => setMessages(m as Msg[]))
      .catch(() => {});
  }, [activeThreadId, getMsgs]);

  // Scroll to bottom on message change
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  // Focus input when opened or thread changes
  useEffect(() => {
    if (open && view === "chat") {
      const t = setTimeout(() => inputRef.current?.focus(), 150);
      return () => clearTimeout(t);
    }
  }, [open, view, activeThreadId]);

  async function handleSend(text?: string) {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    const optimistic: Msg = {
      id: `temp-${Date.now()}`,
      role: "user",
      content,
    };
    setMessages((m) => [...m, optimistic]);
    setInput("");
    setSending(true);
    setTyping(true);
    try {
      const res = await send({
        data: { threadId: activeThreadId, content },
      });
      if (!activeThreadId) {
        setActiveThreadId(res.threadId);
        list()
          .then((t) => setThreads(t as Thread[]))
          .catch(() => {});
      }
      setMessages((m) => [
        ...m,
        { id: `a-${Date.now()}`, role: "assistant", content: res.reply },
      ]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong";
      toast.error(msg);
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
    } finally {
      setSending(false);
      setTyping(false);
    }
  }

  async function handleNewChat() {
    setActiveThreadId(null);
    setMessages([]);
    setView("chat");
    setTimeout(() => inputRef.current?.focus(), 100);
  }

  async function handleSelectThread(id: string) {
    setActiveThreadId(id);
    setView("chat");
  }

  async function handleDeleteThread(id: string) {
    try {
      await remove({ data: { threadId: id } });
      setThreads((t) => t.filter((x) => x.id !== id));
      if (activeThreadId === id) {
        setActiveThreadId(null);
        setMessages([]);
      }
    } catch {
      toast.error("Could not delete chat");
    }
  }

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open AI assistant"
          className="fixed bottom-24 right-5 z-50 group flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-primary via-primary to-purple-600 text-primary-foreground shadow-[0_0_24px_-4px_hsl(var(--primary)/0.6)] ring-1 ring-primary/40 transition-all hover:scale-105 hover:shadow-[0_0_36px_-2px_hsl(var(--primary)/0.8)] lg:bottom-6"
        >
          <span className="absolute inset-0 rounded-full bg-primary/30 animate-ping opacity-40" />
          <Sparkles className="relative h-6 w-6" />
        </button>
      )}

      {/* Chat window */}
      {open && (
        <div
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[hsl(230_25%_8%/0.95)] backdrop-blur-xl shadow-2xl shadow-primary/20 animate-fade-in",
            "bottom-24 right-5 h-[600px] w-[calc(100vw-2.5rem)] max-w-[420px] lg:bottom-6",
          )}
          style={{
            backgroundImage:
              "radial-gradient(120% 80% at 0% 0%, hsl(var(--primary)/0.12), transparent 50%), radial-gradient(100% 80% at 100% 100%, rgba(139,92,246,0.12), transparent 50%)",
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {view === "history" && (
                <button
                  onClick={() => setView("chat")}
                  className="text-muted-foreground hover:text-foreground"
                  aria-label="Back"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
              <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-purple-600">
                <Sparkles className="h-4 w-4 text-primary-foreground" />
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[hsl(230_25%_8%)]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Nova</p>
                <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  AI study assistant
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => setView(view === "history" ? "chat" : "history")}
                aria-label="History"
              >
                <History className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={handleNewChat}
                aria-label="New chat"
              >
                <Plus className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Body */}
          {view === "history" ? (
            <ScrollArea className="flex-1">
              <div className="p-3 space-y-1">
                {threads.length === 0 ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">
                    No conversations yet.
                  </div>
                ) : (
                  threads.map((t) => (
                    <div
                      key={t.id}
                      className={cn(
                        "group flex items-center gap-2 rounded-lg px-3 py-2.5 transition-colors hover:bg-white/5",
                        activeThreadId === t.id && "bg-white/5",
                      )}
                    >
                      <button
                        onClick={() => handleSelectThread(t.id)}
                        className="flex flex-1 items-center gap-2 min-w-0 text-left"
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate text-sm text-foreground">{t.title}</span>
                      </button>
                      <button
                        onClick={() => handleDeleteThread(t.id)}
                        className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition"
                        aria-label="Delete chat"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          ) : (
            <>
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-purple-600/20 ring-1 ring-primary/30">
                      <Sparkles className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">
                      How can I help you study?
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Ask anything, or try a starter:
                    </p>
                    <div className="mt-5 grid w-full grid-cols-2 gap-2">
                      {SUGGESTED.map((s) => (
                        <button
                          key={s.label}
                          onClick={() => handleSend(s.prompt)}
                          className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-left text-xs text-foreground transition hover:border-primary/40 hover:bg-primary/5"
                        >
                          <span className="mb-1 block text-base">{s.icon}</span>
                          <span className="font-medium">{s.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {messages.map((m) => (
                      <MessageBubble key={m.id} message={m} />
                    ))}
                    {typing && <TypingIndicator />}
                  </div>
                )}
              </div>

              {/* Composer */}
              <div className="border-t border-white/10 bg-black/20 p-3">
                <div className="flex items-end gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2 py-1.5 focus-within:border-primary/50 transition">
                  <button
                    type="button"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
                    onClick={() => toast("Voice input coming soon")}
                    aria-label="Voice input"
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                  <Textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Ask Nova anything…"
                    rows={1}
                    className="min-h-[36px] max-h-32 flex-1 resize-none border-0 bg-transparent px-1 py-1.5 text-sm shadow-none focus-visible:ring-0 placeholder:text-muted-foreground/60"
                  />
                  <Button
                    size="icon"
                    onClick={() => handleSend()}
                    disabled={!input.trim() || sending}
                    className="h-8 w-8 shrink-0 rounded-lg bg-gradient-to-br from-primary to-purple-600 text-primary-foreground"
                    aria-label="Send"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
                <p className="mt-2 text-center text-[10px] text-muted-foreground/60">
                  Nova can make mistakes. Verify important info.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

function MessageBubble({ message }: { message: Msg }) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex gap-2", isUser ? "justify-end" : "justify-start")}>
      {!isUser && (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-purple-600">
          <Sparkles className="h-3.5 w-3.5 text-primary-foreground" />
        </div>
      )}
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
          isUser
            ? "bg-gradient-to-br from-primary to-purple-600 text-primary-foreground rounded-br-sm"
            : "bg-white/[0.04] border border-white/10 text-foreground rounded-bl-sm",
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <div className="prose prose-invert prose-sm max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5 prose-headings:my-2 prose-pre:my-2 prose-pre:bg-black/40 prose-code:text-primary prose-code:before:content-none prose-code:after:content-none prose-strong:text-foreground">
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex gap-2">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-purple-600">
        <Sparkles className="h-3.5 w-3.5 text-primary-foreground" />
      </div>
      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-white/10 bg-white/[0.04] px-4 py-3">
        <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-bounce [animation-delay:0ms]" />
        <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-bounce [animation-delay:150ms]" />
        <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-bounce [animation-delay:300ms]" />
      </div>
    </div>
  );
}
