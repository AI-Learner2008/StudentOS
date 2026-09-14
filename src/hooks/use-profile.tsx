import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type AppSettings = {
  adaptive: boolean;
  stressBreaks: boolean;
  autoCategorize: boolean;
  notifDailyPlan: boolean;
  notifFocus: boolean;
  notifBurnout: boolean;
  notifTaskDue: boolean;
  notifExamSoon: boolean;
  reduceMotion: boolean;
};

const DEFAULTS: AppSettings = {
  adaptive: true,
  stressBreaks: true,
  autoCategorize: true,
  notifDailyPlan: true,
  notifFocus: false,
  notifBurnout: true,
  notifTaskDue: true,
  notifExamSoon: true,
  reduceMotion: false,
};

export type Profile = {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  school: string | null;
  weekly_goal_hours: number;
  settings: AppSettings;
};

type Ctx = {
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  saveProfile: (patch: Partial<Pick<Profile, "display_name" | "school" | "weekly_goal_hours">>) => Promise<{ error: string | null }>;
  saveSettings: (patch: Partial<AppSettings>) => Promise<{ error: string | null }>;
  uploadAvatar: (file: File) => Promise<{ url: string | null; error: string | null }>;
};

const ProfileContext = createContext<Ctx | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from("profiles")
      .select("id,user_id,display_name,avatar_url,school,weekly_goal_hours,settings")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!error && data) {
      setProfile({
        ...data,
        weekly_goal_hours: Number(data.weekly_goal_hours ?? 22),
        settings: { ...DEFAULTS, ...((data.settings as Partial<AppSettings>) ?? {}) },
      } as Profile);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    setLoading(true);
    refresh();
  }, [refresh]);

  const saveProfile = useCallback<Ctx["saveProfile"]>(
    async (patch) => {
      if (!user) return { error: "Not signed in" };
      const { data, error } = await supabase
        .from("profiles")
        .update(patch)
        .eq("user_id", user.id)
        .select("id,user_id,display_name,avatar_url,school,weekly_goal_hours,settings")
        .single();
      if (error) return { error: error.message };
      setProfile({
        ...data,
        weekly_goal_hours: Number(data.weekly_goal_hours ?? 22),
        settings: { ...DEFAULTS, ...((data.settings as Partial<AppSettings>) ?? {}) },
      } as Profile);
      return { error: null };
    },
    [user],
  );

  const saveSettings = useCallback<Ctx["saveSettings"]>(
    async (patch) => {
      if (!user || !profile) return { error: "Not ready" };
      const next = { ...profile.settings, ...patch };
      const { error } = await supabase
        .from("profiles")
        .update({ settings: next })
        .eq("user_id", user.id);
      if (error) return { error: error.message };
      setProfile({ ...profile, settings: next });
      return { error: null };
    },
    [user, profile],
  );

  const uploadAvatar = useCallback<Ctx["uploadAvatar"]>(
    async (file) => {
      if (!user) return { url: null, error: "Not signed in" };
      const ext = file.name.split(".").pop() || "png";
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) return { url: null, error: upErr.message };
      const { data: signed, error: signErr } = await supabase.storage
        .from("avatars")
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      if (signErr || !signed) return { url: null, error: signErr?.message ?? "Could not sign URL" };
      const url = signed.signedUrl;
      const { error: updErr } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("user_id", user.id);
      if (updErr) return { url: null, error: updErr.message };
      setProfile((p) => (p ? { ...p, avatar_url: url } : p));
      return { url, error: null };
    },
    [user],
  );

  return (
    <ProfileContext.Provider value={{ profile, loading, refresh, saveProfile, saveSettings, uploadAvatar }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used within ProfileProvider");
  return ctx;
}
