"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/components/providers/language-provider";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function ResetPasswordPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error(
        locale === "ar"
          ? "كلمة المرور يجب أن تكون 6 أحرف على الأقل"
          : "Password must be at least 6 characters"
      );
      return;
    }
    if (password !== confirm) {
      toast.error(
        locale === "ar"
          ? "كلمتا المرور غير متطابقتين"
          : "Passwords do not match"
      );
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success(
        locale === "ar"
          ? "تم تحديث كلمة المرور بنجاح!"
          : "Password updated successfully!"
      );
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={locale === "ar" ? "تعيين كلمة مرور جديدة" : "Set a New Password"}
      subtitle={
        locale === "ar"
          ? "أدخل كلمة المرور الجديدة لحسابك"
          : "Enter your new password below"
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="password">{t.auth.password}</Label>
          <div className="relative">
            <Lock className="h-4 w-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="ps-10"
              dir="ltr"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="confirm">{t.auth.confirmPassword}</Label>
          <div className="relative">
            <Lock className="h-4 w-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <Input
              id="confirm"
              type="password"
              required
              minLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
              className="ps-10"
              dir="ltr"
            />
          </div>
        </div>

        <Button type="submit" className="w-full" size="lg" loading={loading}>
          {t.common.save}
        </Button>
      </form>
    </AuthShell>
  );
}
