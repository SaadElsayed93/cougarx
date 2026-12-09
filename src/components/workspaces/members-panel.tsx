"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Copy,
  DollarSign,
  Link2,
  RefreshCw,
  Shield,
  Trash2,
  UserCircle2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/modal";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import type { Group, GroupMember, GroupRole, Profile } from "@/types/database";

interface MembersPanelProps {
  group: Group;
  currentUserId: string;
  isAdmin: boolean;
  onGroupUpdated: () => void;
}

type MemberWithProfile = GroupMember & { profile: Profile | null };

export function MembersPanel({
  group,
  currentUserId,
  isAdmin,
  onGroupUpdated,
}: MembersPanelProps) {
  const { t, locale } = useLanguage();
  const [members, setMembers] = useState<MemberWithProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Add by email
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<GroupRole>("member");
  const [adding, setAdding] = useState(false);

  // Invite link
  const [inviteLoading, setInviteLoading] = useState(false);

  // Member actions
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<MemberWithProfile | null>(
    null
  );

  const loadMembers = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("group_members")
      .select("*, profile:profiles(*)")
      .eq("group_id", group.id)
      .order("joined_at", { ascending: true });

    if (error) {
      toast.error(error.message);
    } else {
      setMembers((data ?? []) as MemberWithProfile[]);
    }
    setLoading(false);
  }, [group.id]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  useWorkspaceRealtime(group.id, ["group_members"], loadMembers);

  const adminCount = members.filter((m) => m.role === "admin").length;

  const handleAddByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setAdding(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("add_member_by_email", {
        p_group_id: group.id,
        p_email: inviteEmail.trim(),
        p_role: inviteRole,
      });
      if (error) throw error;
      setInviteEmail("");
      toast.success(
        locale === "ar" ? "تمت إضافة العضو بنجاح!" : "Member added!"
      );
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      setAdding(false);
    }
  };

  const handleToggleInvite = async () => {
    setInviteLoading(true);
    try {
      const supabase = createClient();
      if (!group.invite_code) {
        const { error } = await supabase.rpc("regenerate_invite_code", {
          p_group_id: group.id,
          p_enabled: true,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("groups")
          .update({ invite_enabled: !group.invite_enabled })
          .eq("id", group.id);
        if (error) throw error;
      }
      onGroupUpdated();
      toast.success(
        !group.invite_enabled
          ? locale === "ar"
            ? "تم تفعيل رابط الدعوة"
            : "Invite link enabled"
          : locale === "ar"
            ? "تم إيقاف رابط الدعوة"
            : "Invite link disabled"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setInviteLoading(false);
    }
  };

  const handleRegenerateInvite = async () => {
    setInviteLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("regenerate_invite_code", {
        p_group_id: group.id,
        p_enabled: true,
      });
      if (error) throw error;
      onGroupUpdated();
      toast.success(
        locale === "ar" ? "تم تجديد رابط الدعوة!" : "Invite link regenerated!"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setInviteLoading(false);
    }
  };

  const inviteUrl =
    typeof window !== "undefined" && group.invite_code
      ? `${window.location.origin}/invite/${group.invite_code}`
      : "";

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    toast.success(t.common.copied);
  };

  const handleChangeRole = async (
    member: MemberWithProfile,
    nextRole: GroupRole
  ) => {
    if (member.role === "admin" && nextRole === "member" && adminCount <= 1) {
      toast.error(
        locale === "ar"
          ? "لا يمكن إزالة صلاحية الأدمن الوحيد في الجروب"
          : "Cannot demote the only admin in this group"
      );
      return;
    }
    setBusyMemberId(member.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("group_members")
        .update({ role: nextRole })
        .eq("id", member.id);
      if (error) throw error;
      toast.success(
        locale === "ar" ? "تم تحديث الصلاحية" : "Member role updated"
      );
      await loadMembers();
      if (member.user_id === currentUserId) onGroupUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleToggleSalesAccess = async (member: MemberWithProfile) => {
    setBusyMemberId(member.id);
    try {
      const supabase = createClient();
      const nextVal = !member.can_view_sales;
      const { error } = await supabase
        .from("group_members")
        .update({ can_view_sales: nextVal })
        .eq("id", member.id);
      if (error) throw error;
      toast.success(
        nextVal
          ? locale === "ar"
            ? "تم منح صلاحية الحالات والأسعار"
            : "Sales & Status access granted"
          : locale === "ar"
            ? "تم سحب صلاحية الحالات والأسعار"
            : "Sales & Status access revoked"
      );
      await loadMembers();
      if (member.user_id === currentUserId) onGroupUpdated();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Update failed");
      toast.error(msg);
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    if (removeTarget.role === "admin" && adminCount <= 1) {
      toast.error(
        locale === "ar"
          ? "لا يمكن إزالة الأدمن الوحيد في الجروب"
          : "Cannot remove the only admin in this group"
      );
      setRemoveTarget(null);
      return;
    }
    setBusyMemberId(removeTarget.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("group_members")
        .delete()
        .eq("id", removeTarget.id);
      if (error) throw error;
      toast.success(
        locale === "ar" ? "تمت إزالة العضو من الجروب" : "Member removed"
      );
      setRemoveTarget(null);
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Remove failed");
    } finally {
      setBusyMemberId(null);
    }
  };

  return (
    <div className="space-y-6">
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Add Member by Email */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-indigo-500" />
                {t.workspaces.addMemberByEmail}
              </h2>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddByEmail} className="space-y-3">
                <div>
                  <Label htmlFor="inviteEmail">{t.auth.email}</Label>
                  <Input
                    id="inviteEmail"
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder={t.workspaces.memberEmailPlaceholder}
                    dir="ltr"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Label htmlFor="inviteRole">{t.workspaces.role}</Label>
                    <Select
                      id="inviteRole"
                      value={inviteRole}
                      onChange={(e) =>
                        setInviteRole(e.target.value as GroupRole)
                      }
                    >
                      <option value="member">{t.nav.memberBadge}</option>
                      <option value="admin">{t.nav.adminBadge}</option>
                    </Select>
                  </div>
                  <Button type="submit" loading={adding}>
                    <UserPlus className="h-4 w-4" />
                    {t.common.add}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Invite Link */}
          <Card>
            <CardHeader className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Link2 className="h-4 w-4 text-violet-500" />
                {t.workspaces.inviteLink}
              </h2>
              <Badge variant={group.invite_enabled ? "emerald" : "default"}>
                {group.invite_enabled
                  ? locale === "ar"
                    ? "مفعّل"
                    : "Active"
                  : locale === "ar"
                    ? "متوقف"
                    : "Disabled"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {group.invite_enabled && group.invite_code ? (
                <div className="flex gap-2">
                  <Input value={inviteUrl} readOnly dir="ltr" className="text-xs font-mono" />
                  <Button variant="secondary" onClick={handleCopyInvite}>
                    <Copy className="h-4 w-4" />
                    {t.common.copy}
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {locale === "ar"
                    ? "فعّل رابط الدعوة عشان تقدر تبعته لأي شخص وينضم للجروب فوراً."
                    : "Enable the invite link to share it with teammates so they can join instantly."}
                </p>
              )}

              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  size="sm"
                  variant={group.invite_enabled ? "outline" : "primary"}
                  loading={inviteLoading}
                  onClick={handleToggleInvite}
                >
                  {group.invite_enabled
                    ? locale === "ar"
                      ? "إيقاف الرابط"
                      : "Disable Link"
                    : t.workspaces.enableInvite}
                </Button>
                {group.invite_enabled && (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={inviteLoading}
                    onClick={handleRegenerateInvite}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {t.workspaces.regenerateInvite}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Members List */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Users className="h-4 w-4 text-indigo-500" />
            {t.nav.members} ({members.length})
          </h2>
        </CardHeader>
        <CardContent className="p-0 divide-y divide-zinc-200 dark:divide-zinc-800">
          {loading ? (
            <div className="py-10 text-center text-sm text-zinc-500">
              {t.common.loading}
            </div>
          ) : (
            members.map((member) => {
              const p = member.profile;
              const isMe = member.user_id === currentUserId;
              return (
                <div
                  key={member.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {p?.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.avatar_url}
                        alt={p.full_name ?? p.email}
                        className="h-10 w-10 rounded-full object-cover shrink-0 border border-zinc-200 dark:border-zinc-700"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                        <UserCircle2 className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm truncate">
                          {p?.full_name || "CougarX User"}
                        </span>
                        <VerifiedBadge profile={p} size="sm" />
                        <Badge
                          variant={member.role === "admin" ? "indigo" : "default"}
                        >
                          {member.role === "admin"
                            ? t.nav.adminBadge
                            : t.nav.memberBadge}
                        </Badge>
                        {member.role !== "admin" && member.can_view_sales && (
                          <Badge variant="emerald">
                            <DollarSign className="h-3 w-3" />
                            {locale === "ar"
                              ? "حالات وأسعار"
                              : "Sales & Status"}
                          </Badge>
                        )}
                        {isMe && (
                          <span className="text-[11px] text-zinc-400">
                            ({locale === "ar" ? "أنت" : "You"})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 truncate" dir="ltr">
                        {p?.email}
                      </p>
                    </div>
                  </div>

                  {isAdmin && !isMe && (
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {member.role !== "admin" && (
                        <Button
                          size="sm"
                          variant={member.can_view_sales ? "secondary" : "outline"}
                          loading={busyMemberId === member.id}
                          onClick={() => handleToggleSalesAccess(member)}
                        >
                          <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
                          {member.can_view_sales
                            ? locale === "ar"
                              ? "إخفاء الحالات والأسعار"
                              : "Revoke Sales/Status"
                            : locale === "ar"
                              ? "إظهار الحالات والأسعار"
                              : "Allow Sales/Status"}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busyMemberId === member.id}
                        onClick={() =>
                          handleChangeRole(
                            member,
                            member.role === "admin" ? "member" : "admin"
                          )
                        }
                      >
                        <Shield className="h-3.5 w-3.5" />
                        {member.role === "admin"
                          ? t.workspaces.makeMember
                          : t.workspaces.makeAdmin}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-rose-500 hover:bg-rose-500/10"
                        onClick={() => setRemoveTarget(member)}
                        title={t.workspaces.removeMember}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
        loading={busyMemberId === removeTarget?.id}
        title={t.workspaces.removeMember}
        description={
          locale === "ar"
            ? `هل أنت متأكد من إزالة "${removeTarget?.profile?.full_name || removeTarget?.profile?.email}" من الجروب؟`
            : `Are you sure you want to remove "${removeTarget?.profile?.full_name || removeTarget?.profile?.email}" from this group?`
        }
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
