"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Lock,
  Save,
  UserCircle2,
  Shield,
  LogOut,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { uploadPublicAvatar } from "@/lib/image-upload";
import { useLanguage } from "@/components/providers/language-provider";
import { ThemeLangControls } from "@/components/layout/theme-lang-controls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import type { Profile } from "@/types/database";

export default function ProfilePage() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      await supabase.rpc("ensure_user_setup");
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (data) {
        setProfile(data);
        setFullName(data.full_name ?? "");
        setAvatarUrl(data.avatar_url ?? null);
      }
      setLoading(false);
    };
    load();
  }, [router]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadPublicAvatar(
        `profiles/${profile.id}/avatar.webp`,
        file
      );
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", profile.id);
      if (error) throw error;
      setAvatarUrl(url);
      toast.success(
        locale === "ar" ? "تم تحديث الصورة بنجاح" : "Avatar updated!"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName.trim() })
        .eq("id", profile.id);
      if (error) throw error;
      toast.success(
        locale === "ar" ? "تم حفظ البيانات بنجاح" : "Profile saved!"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error(
        locale === "ar"
          ? "كلمة المرور يجب أن تكون 6 أحرف على الأقل"
          : "Password must be at least 6 characters"
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(
        locale === "ar"
          ? "كلمتا المرور غير متطابقتين"
          : "Passwords do not match"
      );
      return;
    }
    setSavingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      toast.success(
        locale === "ar"
          ? "تم تغيير كلمة المرور بنجاح"
          : "Password changed successfully!"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="h-16 border-b border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-3xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-indigo-500 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.common.back}
            </Link>
            <span className="text-zinc-300 dark:text-zinc-700">|</span>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-indigo-500" />
              <span className="font-bold text-sm">{t.nav.profile}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeLangControls />
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSignOut}
              title={t.nav.logout}
              className="text-zinc-500 hover:text-rose-500"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-zinc-500">
              {t.common.loading}
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <h2 className="text-base font-bold">
                  {locale === "ar" ? "بيانات الحساب" : "Account Information"}
                </h2>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    {avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatarUrl}
                        alt={fullName}
                        className="h-20 w-20 rounded-2xl object-cover border border-zinc-200 dark:border-zinc-700"
                      />
                    ) : (
                      <div className="h-20 w-20 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                        <UserCircle2 className="h-10 w-10" />
                      </div>
                    )}
                    <label className="absolute -bottom-1.5 -end-1.5 h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md hover:bg-indigo-500 cursor-pointer transition-colors">
                      <Camera className="h-4 w-4" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        disabled={uploadingAvatar}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-base truncate">
                        {fullName || "CougarX User"}
                      </p>
                      <VerifiedBadge profile={profile} showLabel />
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate" dir="ltr">
                      {profile?.email}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <Label htmlFor="fullName">{t.auth.fullName}</Label>
                    <Input
                      id="fullName"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label>{t.auth.email}</Label>
                    <Input value={profile?.email ?? ""} disabled dir="ltr" />
                  </div>
                  <Button type="submit" loading={savingProfile}>
                    <Save className="h-4 w-4" />
                    {t.common.save}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Lock className="h-4 w-4 text-indigo-500" />
                  {locale === "ar" ? "تغيير كلمة المرور" : "Change Password"}
                </h2>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div>
                    <Label htmlFor="newPassword">{t.auth.password}</Label>
                    <Input
                      id="newPassword"
                      type="password"
                      minLength={6}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label htmlFor="confirmPassword">
                      {t.auth.confirmPassword}
                    </Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      minLength={6}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      dir="ltr"
                    />
                  </div>
                  <Button type="submit" loading={savingPassword}>
                    {t.common.save}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
