"use client";

import React, { useEffect, useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  FolderKanban,
  GripVertical,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { uploadPublicAvatar } from "@/lib/image-upload";
import { useLanguage } from "@/components/providers/language-provider";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import type {
  Category,
  CategoryFieldDefinition,
  FieldType,
} from "@/types/database";

const FIELD_TYPES: FieldType[] = [
  "text",
  "password",
  "email",
  "date",
  "number",
  "select",
  "textarea",
  "url",
  "checkbox",
];

const COLOR_SWATCHES = [
  "#6366f1",
  "#8b5cf6",
  "#3b82f6",
  "#06b6d4",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
];

function makeFieldId(): string {
  return `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeFieldKey(label: string, fallbackId: string): string {
  const ascii = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return ascii || fallbackId;
}

interface SortableFieldRowProps {
  field: CategoryFieldDefinition;
  onChange: (updated: CategoryFieldDefinition) => void;
  onRemove: () => void;
}

function SortableFieldRow({
  field,
  onChange,
  onRemove,
}: SortableFieldRowProps) {
  const { t, locale } = useLanguage();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3 space-y-2.5"
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="mt-2 p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-grab active:cursor-grabbing shrink-0"
          title={locale === "ar" ? "اسحب لإعادة الترتيب" : "Drag to reorder"}
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
          <Input
            value={field.label}
            onChange={(e) =>
              onChange({
                ...field,
                label: e.target.value,
                key: field.key || makeFieldKey(e.target.value, field.id),
              })
            }
            placeholder={
              locale === "ar"
                ? "اسم الحقل (مثل: اليوزر، الباسورد، تاريخ الميلاد)"
                : "Field label (e.g. Username, Password, DOB)"
            }
            className="h-9 text-xs"
            required
          />

          <Select
            value={field.type}
            onChange={(e) =>
              onChange({
                ...field,
                type: e.target.value as FieldType,
              })
            }
            className="h-9 py-1 text-xs"
          >
            {FIELD_TYPES.map((ft) => (
              <option key={ft} value={ft}>
                {t.categories.types[ft]}
              </option>
            ))}
          </Select>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={onRemove}
          className="h-9 w-9 text-rose-500 hover:bg-rose-500/10 shrink-0"
          title={t.common.delete}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      {field.type === "select" && (
        <div className="ps-7">
          <Input
            value={(field.options ?? []).join(", ")}
            onChange={(e) =>
              onChange({
                ...field,
                options: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
            placeholder={t.categories.fieldOptions}
            className="h-8 text-xs"
          />
        </div>
      )}

      <div className="ps-7 flex items-center gap-4 flex-wrap text-xs text-zinc-600 dark:text-zinc-400">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={field.required}
            onChange={(e) =>
              onChange({ ...field, required: e.target.checked })
            }
            className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>{t.common.required}</span>
        </label>

        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={field.include_in_copy}
            onChange={(e) =>
              onChange({ ...field, include_in_copy: e.target.checked })
            }
            className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>{t.categories.includeInCopy}</span>
        </label>
      </div>
    </div>
  );
}

interface CategoryFormModalProps {
  open: boolean;
  onClose: () => void;
  groupId: string;
  userId: string;
  editingCategory?: Category | null;
  onSaved: () => void;
}

export function CategoryFormModal({
  open,
  onClose,
  groupId,
  userId,
  editingCategory,
  onSaved,
}: CategoryFormModalProps) {
  const { t, locale } = useLanguage();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#6366f1");
  const [fields, setFields] = useState<CategoryFieldDefinition[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    if (!open) return;
    if (editingCategory) {
      setName(editingCategory.name);
      setDescription(editingCategory.description ?? "");
      setColor(editingCategory.color ?? "#6366f1");
      setFields(
        [...(editingCategory.fields_schema ?? [])].sort(
          (a, b) => a.order - b.order
        )
      );
      setPreviewUrl(editingCategory.image_url ?? null);
      setImageFile(null);
    } else {
      setName("");
      setDescription("");
      setColor("#6366f1");
      setFields([
        {
          id: makeFieldId(),
          key: "username",
          label: locale === "ar" ? "اسم المستخدم / الإيميل" : "Username / Email",
          type: "text",
          required: true,
          include_in_copy: true,
          order: 0,
        },
        {
          id: makeFieldId(),
          key: "password",
          label: locale === "ar" ? "كلمة المرور" : "Password",
          type: "password",
          required: true,
          include_in_copy: true,
          order: 1,
        },
      ]);
      setPreviewUrl(null);
      setImageFile(null);
    }
  }, [open, editingCategory, locale]);

  const addField = (preset?: { label: string; type: FieldType; key?: string }) => {
    const id = makeFieldId();
    setFields((prev) => [
      ...prev,
      {
        id,
        key: preset?.key ?? id,
        label: preset?.label ?? "",
        type: preset?.type ?? "text",
        required: false,
        include_in_copy: true,
        order: prev.length,
      },
    ]);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setFields((items) => {
      const oldIndex = items.findIndex((i) => i.id === active.id);
      const newIndex = items.findIndex((i) => i.id === over.id);
      return arrayMove(items, oldIndex, newIndex).map((f, idx) => ({
        ...f,
        order: idx,
      }));
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanedFields: CategoryFieldDefinition[] = fields
      .filter((f) => f.label.trim() !== "")
      .map((f, idx) => ({
        ...f,
        label: f.label.trim(),
        key: f.key || makeFieldKey(f.label, f.id),
        order: idx,
      }));

    if (cleanedFields.length === 0) {
      toast.error(
        locale === "ar"
          ? "أضف حقل واحد على الأقل للكاتجوري"
          : "Add at least one custom field"
      );
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      let imageUrl = editingCategory?.image_url ?? null;

      if (editingCategory) {
        if (imageFile) {
          imageUrl = await uploadPublicAvatar(
            `groups/${groupId}/cat_${editingCategory.id}.webp`,
            imageFile
          );
        }
        const { error } = await supabase
          .from("categories")
          .update({
            name: name.trim(),
            description: description.trim() || null,
            color,
            image_url: imageUrl,
            fields_schema: cleanedFields,
          })
          .eq("id", editingCategory.id);
        if (error) throw error;
        toast.success(
          locale === "ar" ? "تم تحديث الكاتجوري!" : "Category updated!"
        );
      } else {
        const { data: created, error } = await supabase
          .from("categories")
          .insert({
            group_id: groupId,
            name: name.trim(),
            description: description.trim() || null,
            color,
            fields_schema: cleanedFields,
            created_by: userId,
          })
          .select("*")
          .single();
        if (error || !created) throw error ?? new Error("Create failed");

        if (imageFile) {
          try {
            const uploadedUrl = await uploadPublicAvatar(
              `groups/${groupId}/cat_${created.id}.webp`,
              imageFile
            );
            await supabase
              .from("categories")
              .update({ image_url: uploadedUrl })
              .eq("id", created.id);
          } catch (uploadErr) {
            console.error("Category image upload warning:", uploadErr);
          }
        }
        toast.success(
          locale === "ar" ? "تم إضافة الكاتجوري بنجاح!" : "Category created!"
        );
      }

      onSaved();
      onClose();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Save failed");
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !saving && onClose()}
      title={
        editingCategory ? t.categories.editCategory : t.categories.addCategory
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Image + Name + Color */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex items-center gap-3">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Category"
                className="h-16 w-16 rounded-2xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
              />
            ) : (
              <div
                className="h-16 w-16 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                style={{ backgroundColor: color }}
              >
                <FolderKanban className="h-7 w-7" />
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {t.categories.categoryImage}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="catName">{t.categories.categoryName}</Label>
            <Input
              id="catName"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                locale === "ar"
                  ? "مثال: روبلوكس، فيسبوك، جيميل"
                  : "e.g. Roblox, Facebook, Gmail"
              }
            />
          </div>

          <div>
            <Label>{t.statuses.color}</Label>
            <div className="flex items-center gap-2 pt-1.5 flex-wrap">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                    color === swatch
                      ? "scale-110 ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-zinc-900"
                      : "opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: swatch }}
                  aria-label={swatch}
                />
              ))}
            </div>
          </div>
        </div>

        <div>
          <Label htmlFor="catDesc">
            {t.workspaces.groupDescription}{" "}
            <span className="text-zinc-400 font-normal">
              ({t.common.optional})
            </span>
          </Label>
          <Textarea
            id="catDesc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[64px]"
          />
        </div>

        {/* Custom Fields Builder */}
        <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Label className="mb-0 text-sm">
              {t.categories.customFields} ({fields.length})
            </Label>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => addField()}
            >
              <Plus className="h-3.5 w-3.5" />
              {t.categories.addField}
            </Button>
          </div>

          {/* Quick-add field chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-zinc-400">
              {locale === "ar" ? "إضافة سريعة:" : "Quick add:"}
            </span>
            {[
              {
                label: locale === "ar" ? "تاريخ الميلاد" : "Date of Birth",
                type: "date" as FieldType,
                key: "dob",
              },
              {
                label: locale === "ar" ? "الإيميل" : "Email",
                type: "email" as FieldType,
                key: "email",
              },
              {
                label: locale === "ar" ? "كود الريكفري / 2FA" : "Recovery / 2FA",
                type: "textarea" as FieldType,
                key: "recovery_codes",
              },
              {
                label: locale === "ar" ? "رابط البروفايل" : "Profile URL",
                type: "url" as FieldType,
                key: "profile_url",
              },
            ].map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => addField(chip)}
                className="text-[11px] font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 px-2 py-1 hover:bg-indigo-500/10 hover:border-indigo-500/40 hover:text-indigo-500 transition-colors cursor-pointer"
              >
                + {chip.label}
              </button>
            ))}
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={fields.map((f) => f.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2.5">
                {fields.map((field) => (
                  <SortableFieldRow
                    key={field.id}
                    field={field}
                    onChange={(updated) =>
                      setFields((prev) =>
                        prev.map((f) => (f.id === field.id ? updated : f))
                      )
                    }
                    onRemove={() =>
                      setFields((prev) => prev.filter((f) => f.id !== field.id))
                    }
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button type="submit" loading={saving}>
            {t.common.save}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
