import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Header } from "@/components/dashboard/Header";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import {
  BookOpen,
  Upload,
  FileText,
  Image as ImageIcon,
  File as FileIcon,
  Trash2,
  Search,
  Loader2,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/notes")({
  head: () => ({
    meta: [
      { title: "Notes — Student OS" },
      { name: "description", content: "Capture notes and upload study files privately, with search across titles, tags, and filenames." },
      { property: "og:title", content: "Notes — Student OS" },
      { property: "og:description", content: "Capture notes and upload study files privately, with search across titles, tags, and filenames." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NotesPage,
});

type Note = {
  id: string;
  text: string;
  title: string | null;
  subject: string | null;
  category: string;
  file_url: string | null;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  original_filename: string | null;
  extension: string | null;
  size: number | null;
  uploaded_at: string | null;
  owner_id: string | null;
  tags: string[];
  created_at: string;
};

const NOTE_COLUMNS =
  "id,text,title,subject,category,file_url,file_name,file_type,file_size,original_filename,extension,size,uploaded_at,owner_id,tags,created_at";

const VALID_UPLOAD_EXTENSIONS = new Set([
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "txt",
  "md",
  "xls",
  "xlsx",
  "csv",
  "png",
  "jpg",
  "jpeg",
  "webp",
]);

const ACCEPTED_UPLOAD_TYPES = [
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".txt",
  ".md",
  ".xls",
  ".xlsx",
  ".csv",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
].join(",");

const getExtension = (filename: string) => {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot <= 0 || lastDot === filename.length - 1) return "";
  return filename.slice(lastDot + 1).toLowerCase();
};

const parseTags = (value: string) =>
  value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

function NotesPage() {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [uploading, setUploading] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftTags, setDraftTags] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    const { data, error } = await supabase
      .from("notes")
      .select(NOTE_COLUMNS)
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setNotes((data ?? []) as Note[]);
    setLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const addText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !draftText.trim()) return;
    const { data, error } = await supabase
      .from("notes")
      .insert({
        user_id: user.id,
        text: draftText.trim(),
        title: draftTitle.trim() || null,
        subject: draftSubject.trim() || null,
        tags: parseTags(draftTags),
        category: "note",
      })
      .select(NOTE_COLUMNS)
      .single();
    if (error) {
      console.error("[notes] insert failed", error);
      return toast.error(`Insert failed: ${error.message}`);
    }
    setNotes((n) => [data as Note, ...n]);
    setDraftText("");
    setDraftTitle("");
    setDraftTags("");
    toast.success("Note saved");
  };

  const uploadFiles = async (files: FileList | null) => {
    if (!files || !user) return;
    setUploading(true);
    let uploadedCount = 0;
    try {
      for (const file of Array.from(files)) {
        if (file.size > 20 * 1024 * 1024) {
          toast.error(`${file.name} exceeds 20MB`);
          continue;
        }
        const extension = getExtension(file.name);
        if (!VALID_UPLOAD_EXTENSIONS.has(extension)) {
          toast.error(`${file.name} is not a supported file type`);
          continue;
        }
        const uploadedAt = new Date().toISOString();
        const tags = parseTags(draftTags);
        const path = `${user.id}/${crypto.randomUUID()}/${file.name}`;
        const { error: upErr } = await supabase.storage
          .from("note-files")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) {
          console.error("[notes] file upload failed", upErr);
          toast.error(upErr.message);
          continue;
        }
        const { data: signed, error: signedErr } = await supabase.storage
          .from("note-files")
          .createSignedUrl(path, 60 * 60 * 24 * 365);
        if (signedErr) {
          console.error("[notes] signed URL creation failed", signedErr);
          toast.error(`File uploaded, but URL creation failed: ${signedErr.message}`);
          await supabase.storage.from("note-files").remove([path]);
          continue;
        }
        const { data: row, error: insErr } = await supabase
          .from("notes")
          .insert({
            user_id: user.id,
            owner_id: user.id,
            text: file.name,
            title: file.name,
            subject: draftSubject.trim() || null,
            tags,
            category: "file",
            file_url: signed?.signedUrl ?? path,
            file_name: file.name,
            original_filename: file.name,
            extension,
            file_type: file.type,
            file_size: file.size,
            size: file.size,
            uploaded_at: uploadedAt,
          })
          .select(NOTE_COLUMNS)
          .single();
        if (insErr) {
          console.error("[notes] insert failed", insErr);
          toast.error(`Insert failed: ${insErr.message}`);
          await supabase.storage.from("note-files").remove([path]);
          continue;
        }
        setNotes((n) => [row as Note, ...n]);
        uploadedCount += 1;
      }
      if (uploadedCount > 0) {
        toast.success(`${uploadedCount} file${uploadedCount === 1 ? "" : "s"} uploaded`);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const remove = async (n: Note) => {
    setNotes((ns) => ns.filter((x) => x.id !== n.id));
    if (n.file_url && (n.original_filename || n.file_name)) {
      try {
        const storagePath = n.file_url.startsWith(`${user?.id}/`)
          ? n.file_url
          : decodeURIComponent(new URL(n.file_url).pathname.split("/note-files/")[1] ?? "");
        if (storagePath) await supabase.storage.from("note-files").remove([storagePath]);
      } catch {
        /* ignore */
      }
    }
    const { error } = await supabase.from("notes").delete().eq("id", n.id);
    if (error) toast.error(error.message);
  };

  const subjects = Array.from(
    new Set(notes.map((n) => n.subject).filter((s): s is string => !!s && s.trim() !== "")),
  ).sort();

  const filtered = notes.filter((n) => {
    if (subjectFilter !== "all" && n.subject !== subjectFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      (n.title ?? "").toLowerCase().includes(q) ||
      n.text.toLowerCase().includes(q) ||
      (n.subject ?? "").toLowerCase().includes(q) ||
      (n.file_name ?? "").toLowerCase().includes(q) ||
      (n.original_filename ?? "").toLowerCase().includes(q) ||
      (n.extension ?? "").toLowerCase().includes(q) ||
      n.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  });

  return (
    <>
      <Header title="Notes" subtitle="Capture · Upload · Organize" />
      <main className="flex-1 space-y-5 px-4 py-5 md:px-6 md:py-6">
        {/* Upload + new note row */}
        <div className="grid gap-4 md:gap-5 lg:grid-cols-[1.2fr_1fr]">
          <form
            onSubmit={addText}
            className="card-surface space-y-3 p-5"
          >
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">New note</h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Title (optional)"
                className="h-10 w-full rounded-lg border border-border bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
              />
              <input
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value)}
                placeholder="Subject (optional)"
                className="h-10 w-full rounded-lg border border-border bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
              />
            </div>
            <input
              value={draftTags}
              onChange={(e) => setDraftTags(e.target.value)}
              placeholder="Tags (optional, comma separated)"
              className="h-10 w-full rounded-lg border border-border bg-secondary/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
            />
            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Write a note…"
              rows={4}
              className="w-full resize-none rounded-lg border border-border bg-secondary/50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!draftText.trim()}
                className="flex items-center gap-2 rounded-lg bg-gradient-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-glow disabled:opacity-60"
              >
                <Plus className="h-4 w-4" /> Save note
              </button>
            </div>
          </form>

          <div className="card-surface flex flex-col gap-3 p-5">
            <div className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold">Upload files</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              Drop documents, spreadsheets, slides, text, or images (max 20MB each). Saved privately to your account.
            </p>
            <label
              htmlFor="note-upload"
              className={cn(
                "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border/70 bg-secondary/30 px-4 py-8 text-center cursor-pointer transition-colors hover:border-primary/50 hover:bg-secondary/50",
                uploading && "pointer-events-none opacity-60",
              )}
            >
              {uploading ? (
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              ) : (
                <Upload className="h-6 w-6 text-muted-foreground" />
              )}
              <p className="text-sm font-medium">
                {uploading ? "Uploading…" : "Click or drop files to upload"}
              </p>
              <p className="text-[11px] text-muted-foreground">PDF · DOCX · PPTX · XLSX · CSV · PNG · WEBP</p>
            </label>
            <input
              id="note-upload"
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_UPLOAD_TYPES}
              multiple
              className="hidden"
              onChange={(e) => uploadFiles(e.target.files)}
            />
          </div>
        </div>

        {/* Filters */}
        <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your notes…"
              className="h-10 w-full rounded-lg border border-border bg-secondary/50 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setSubjectFilter("all")}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium",
                subjectFilter === "all"
                  ? "border-primary/50 bg-primary/15 text-primary"
                  : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground",
              )}
            >
              All
            </button>
            {subjects.map((s) => (
              <button
                key={s}
                onClick={() => setSubjectFilter(s)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium",
                  subjectFilter === s
                    ? "border-primary/50 bg-primary/15 text-primary"
                    : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground",
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Notes grid */}
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl border border-border/40 bg-secondary/30" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="card-surface flex flex-col items-center gap-2 px-4 py-16 text-center">
            <BookOpen className="h-7 w-7 text-muted-foreground" />
            <p className="text-sm font-medium">No notes yet</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Write your first note above or upload a document, spreadsheet, slide deck, text file, or image.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((n) => (
              <NoteCard key={n.id} note={n} onDelete={() => remove(n)} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}

function NoteCard({ note, onDelete }: { note: Note; onDelete: () => void }) {
  const isImage = note.file_type?.startsWith("image/");
  const isPdf = note.file_type === "application/pdf";
  const Icon = isImage ? ImageIcon : isPdf ? FileText : note.file_url ? FileIcon : BookOpen;
  const displayName = note.original_filename || note.file_name || note.title || note.text.slice(0, 40);
  const displayDate = note.uploaded_at || note.created_at;

  return (
    <div className="group card-surface flex flex-col gap-3 overflow-hidden p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-secondary/60 text-primary">
            <Icon className="h-3.5 w-3.5" />
          </span>
          <p className="truncate text-sm font-semibold">{displayName}</p>
        </div>
        <button
          onClick={onDelete}
          aria-label="Delete note"
          className="opacity-100 transition-opacity text-muted-foreground hover:text-destructive focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {isImage && note.file_url && (
        <a href={note.file_url} target="_blank" rel="noreferrer" className="block">
          <img
            src={note.file_url}
            alt={note.original_filename ?? note.file_name ?? "attachment"}
            className="h-32 w-full rounded-lg object-cover"
            loading="lazy"
          />
        </a>
      )}

      {!isImage && note.text && (
        <p className="line-clamp-3 break-words text-xs leading-relaxed text-muted-foreground">
          {note.text}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        {note.subject && (
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-primary">
            {note.subject}
          </span>
        )}
        {note.extension && <span>{note.extension.toUpperCase()}</span>}
        {note.tags.map((tag) => (
          <span key={tag} className="rounded-full border border-border bg-secondary/50 px-2 py-0.5">
            {tag}
          </span>
        ))}
        <span>{new Date(displayDate).toLocaleDateString()}</span>
        {note.file_url && (
          <a
            href={note.file_url}
            target="_blank"
            rel="noreferrer"
            className="ml-auto text-primary hover:underline"
          >
            Open
          </a>
        )}
      </div>
    </div>
  );
}
