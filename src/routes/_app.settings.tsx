import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Header } from "@/components/dashboard/Header";
import { User, Bell, Moon, Shield, Sparkles, Target, Camera, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useProfile, type AppSettings } from "@/hooks/use-profile";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Student OS" },
      { name: "description", content: "Manage your profile, avatar, weekly study goal, notifications, and planner preferences." },
      { property: "og:title", content: "Settings — Student OS" },
      { property: "og:description", content: "Manage your profile, avatar, weekly study goal, notifications, and planner preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      onClick={() => onChange(!value)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${value ? "bg-gradient-primary shadow-glow" : "bg-secondary"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-background transition-transform ${value ? "translate-x-5" : "translate-x-0.5"}`}
      />
    </button>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card-surface p-5">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </div>
  );
}

function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border/50 bg-secondary/30 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SettingsPage() {
  const { user, signOut } = useAuth();
  const { profile, loading, saveProfile, saveSettings, uploadAvatar } = useProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [school, setSchool] = useState("");
  const [goal, setGoal] = useState(22);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.display_name ?? "");
      setSchool(profile.school ?? "");
      setGoal(Number(profile.weekly_goal_hours ?? 22));
    }
  }, [profile]);

  const onSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const { error } = await saveProfile({
      display_name: name.trim() || null,
      school: school.trim() || null,
      weekly_goal_hours: goal,
    });
    setSavingProfile(false);
    if (error) toast.error(error);
    else toast.success("Profile saved");
  };

  const onPickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Avatar must be under 5MB");
      return;
    }
    setUploading(true);
    const { error } = await uploadAvatar(file);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    if (error) toast.error(error);
    else toast.success("Avatar updated");
  };

  const toggleSetting = (key: keyof AppSettings) => async (v: boolean) => {
    const { error } = await saveSettings({ [key]: v } as Partial<AppSettings>);
    if (error) toast.error(error);
  };

  const doSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    navigate({ to: "/auth", replace: true });
  };

  const s = profile?.settings;
  const initials = (name || user?.email || "U")
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <>
      <Header title="Settings" subtitle="Personalize your experience" />
      <main className="flex-1 space-y-5 px-4 py-5 md:px-6 md:py-6 max-w-3xl">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading your profile…
          </div>
        ) : (
          <>
            <Section icon={User} title="Profile">
              <div className="flex flex-col items-start gap-4 rounded-lg border border-border/50 bg-secondary/30 p-3 sm:flex-row sm:items-center">
                <div className="relative">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-gradient-primary text-lg font-semibold text-primary-foreground shadow-glow">
                    {profile?.avatar_url ? (
                      <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      initials
                    )}
                  </div>
                  <button
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-background shadow"
                    aria-label="Upload avatar"
                  >
                    {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={onPickAvatar}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{name || "Add a name"}</p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                </div>
              </div>

              <form onSubmit={onSaveProfile} className="space-y-3">
                <Row label="Display name">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-9 w-full min-w-0 rounded-md border border-border bg-background/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60 sm:w-56"
                  />
                </Row>
                <Row label="School / institution">
                  <input
                    value={school}
                    onChange={(e) => setSchool(e.target.value)}
                    className="h-9 w-full min-w-0 rounded-md border border-border bg-background/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/60 sm:w-56"
                  />
                </Row>
                <Row label="Email" hint="Used for sign-in">
                  <input
                    disabled
                    value={user?.email ?? ""}
                    className="h-9 w-full min-w-0 rounded-md border border-border bg-background/30 px-3 text-sm text-muted-foreground sm:w-56"
                  />
                </Row>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-lg bg-gradient-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-glow disabled:opacity-60"
                  >
                    {savingProfile ? "Saving…" : "Save profile"}
                  </button>
                </div>
              </form>
            </Section>

            <Section icon={Target} title="Weekly study goal">
              <Row label="Hours per week" hint={`Currently ${goal}h`}>
                <input
                  type="range"
                  min={3}
                  max={60}
                  value={goal}
                  onChange={(e) => setGoal(Number(e.target.value))}
                  onMouseUp={() => saveProfile({ weekly_goal_hours: goal })}
                  onTouchEnd={() => saveProfile({ weekly_goal_hours: goal })}
                  className="w-full accent-[oklch(0.74_0.17_240)] sm:w-56"
                />
              </Row>
            </Section>

            <Section icon={Sparkles} title="AI Planner">
              <Row label="Adaptive scheduling" hint="Re-plan when tasks slip">
                <Toggle value={!!s?.adaptive} onChange={toggleSetting("adaptive")} label="Adaptive scheduling" />
              </Row>
              <Row label="Stress-aware breaks" hint="Longer breaks when stressed">
                <Toggle value={!!s?.stressBreaks} onChange={toggleSetting("stressBreaks")} label="Stress-aware breaks" />
              </Row>
              <Row label="Auto-categorize quick captures">
                <Toggle value={!!s?.autoCategorize} onChange={toggleSetting("autoCategorize")} label="Auto-categorize quick captures" />
              </Row>
            </Section>

            <Section icon={Bell} title="Notifications">
              <Row label="Daily plan ready" hint="7:00 AM">
                <Toggle value={!!s?.notifDailyPlan} onChange={toggleSetting("notifDailyPlan")} label="Daily plan ready" />
              </Row>
              <Row label="Task due reminders">
                <Toggle value={!!s?.notifTaskDue} onChange={toggleSetting("notifTaskDue")} label="Task due reminders" />
              </Row>
              <Row label="Upcoming exam alerts">
                <Toggle value={!!s?.notifExamSoon} onChange={toggleSetting("notifExamSoon")} label="Upcoming exam alerts" />
              </Row>
              <Row label="Focus session reminders">
                <Toggle value={!!s?.notifFocus} onChange={toggleSetting("notifFocus")} label="Focus session reminders" />
              </Row>
              <Row label="Burnout warnings">
                <Toggle value={!!s?.notifBurnout} onChange={toggleSetting("notifBurnout")} label="Burnout warnings" />
              </Row>
            </Section>

            <Section icon={Moon} title="Appearance">
              <Row label="Theme" hint="Dark futuristic by default">
                <span className="rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs text-primary">
                  Dark
                </span>
              </Row>
              <Row label="Reduce motion">
                <Toggle value={!!s?.reduceMotion} onChange={toggleSetting("reduceMotion")} label="Reduce motion" />
              </Row>
            </Section>

            <Section icon={Shield} title="Account">
              <button
                onClick={doSignOut}
                className="w-full rounded-lg border border-border bg-secondary/50 px-3 py-2 text-sm text-left hover:text-foreground"
              >
                Sign out
              </button>
            </Section>
          </>
        )}
      </main>
    </>
  );
}
