"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/components/providers/language-provider";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface InvitePreview {
  id: string;
  name: string;
  description: string | null;
  avatar_url: string | null;
  member_count: number;
  already_member: boolean;
}

export default function InvitePage() {
  const { t, locale } = useLanguage();
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = params?.code ?? "";

  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [preview, setPreview] = useState<InvitePreview | null>(null);

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const [
        {
          data: { user },
        },
        { data: previewData },
      ] = await Promise.all([
        supabase.auth.getUser(),
        supabase.rpc("get_invite_preview", { p_invite_code: code }),
      ]);

      setIsLoggedIn(Boolean(user));
      setPreview((previewData as InvitePreview | null) ?? null);
      setLoading(false);
    };
    if (code) load();
  }, [code]);

  const handleJoin = async () => {
    setJoining(true);
    try {
      const supabase = createClient();
      await supabase.rpc("ensure_user_setup");
      const { data, error } = await supabase.rpc("join_group_by_invite", {
        p_invite_code: code,
      });
      if (error) throw error;
      const result = data as { group_id: string; group_name: string };
      toast.success(
        locale === "ar"
          ? `تم انضمامك إلى "${result.group_name}" بنجاح!`
          : `Joined "${result.group_name}"!`
      );
      router.push(`/?group=${result.group_id}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to join group");
    } finally {
      setJoining(false);
    }
  };

  const nextParam = encodeURIComponent(`/invite/${code}`);

  return (
    <AuthShell
      title={t.workspaces.joinGroupTitle}
      subtitle={
        preview
          ? preview.description || t.brand.tagline
          : t.brand.tagline
      }
    >
      {loading ? (
        <div className="py-10 flex flex-col items-center gap-3 text-zinc-500">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
          <p className="text-sm">{t.common.loading}</p>
        </div>
      ) : !preview ? (
        <div className="py-6 text-center space-y-4">
          <div className="h-14 w-14 mx-auto rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
            <AlertCircle className="h-7 w-7" />
          </div>
          <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
            {t.workspaces.invalidInvite}
          </p>
          <Link href="/">
            <Button variant="outline" className="w-full">
              {t.common.back}
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col items-center text-center gap-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-5">
            {preview.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview.avatar_url}
                alt={preview.name}
                className="h-16 w-16 rounded-2xl object-cover border border-zinc-200 dark:border-zinc-700"
              />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                <Users className="h-8 w-8" />
              </div>
            )}
            <div>
              <h2 className="text-lg font-extrabold">{preview.name}</h2>
              <Badge variant="indigo" className="mt-1.5">
                {preview.member_count}{" "}
                {locale === "ar" ? "أعضاء" : "members"}
              </Badge>
            </div>
          </div>

          {!isLoggedIn ? (
            <div className="space-y-2.5">
              <Link href={`/login?next=${nextParam}`} className="block">
                <Button className="w-full" size="lg">
                  {t.auth.loginButton}
                </Button>
              </Link>
              <Link href={`/register?next=${nextParam}`} className="block">
                <Button variant="outline" className="w-full" size="lg">
                  {t.auth.registerButton}
                </Button>
              </Link>
            </div>
          ) : preview.already_member ? (
            <div className="space-y-3 text-center">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                {t.workspaces.alreadyMember}
              </div>
              <Link href={`/?group=${preview.id}`} className="block">
                <Button className="w-full" size="lg">
                  {t.workspaces.openGroup}
                </Button>
              </Link>
            </div>
          ) : (
            <Button
              className="w-full"
              size="lg"
              loading={joining}
              onClick={handleJoin}
            >
              {t.workspaces.joinNow}
            </Button>
          )}
        </div>
      )}
    </AuthShell>
  );
}
