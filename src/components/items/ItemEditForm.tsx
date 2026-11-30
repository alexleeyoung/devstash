"use client";

import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, X } from "lucide-react";
import { toast } from "sonner";

import { updateItem } from "@/actions/items";
import {
  ItemDrawerHeader,
  ItemMetaSections,
} from "@/components/items/ItemDrawerSections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ItemDetailData } from "@/hooks/use-item-detail";
import type { FieldErrors } from "@/lib/validations/auth";
import { getEditableItemFields, parseTags } from "@/lib/validations/items";

interface ItemEditFormProps {
  item: ItemDetailData;
  onCancel: () => void;
  onSaved: (item: ItemDetailData) => void;
}

interface Draft {
  title: string;
  description: string;
  content: string;
  language: string;
  url: string;
  tags: string;
}

function toDraft(item: ItemDetailData): Draft {
  return {
    title: item.title,
    description: item.description ?? "",
    content: item.content ?? "",
    language: item.language ?? "",
    url: item.url ?? "",
    tags: item.tags.join(", "),
  };
}

// Props wiring an input or textarea to its label and message.
interface ControlProps {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  children: (control: ControlProps) => ReactNode;
}

function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const control: ControlProps = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children(control)}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

// Edit mode of the item drawer: controlled inputs, saved through the updateItem action.
export default function ItemEditForm({ item, onCancel, onSaved }: ItemEditFormProps) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => toDraft(item));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();
  const editable = getEditableItemFields(item.typeName);

  function update(field: keyof Draft) {
    return (event: { target: { value: string } }) =>
      setDraft((previous) => ({ ...previous, [field]: event.target.value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateItem(item.id, {
        title: draft.title,
        description: draft.description,
        content: editable.content ? draft.content : null,
        language: editable.language ? draft.language : null,
        url: editable.url ? draft.url : null,
        tags: parseTags(draft.tags),
      });
      if (!result.success || !result.data) {
        setFieldErrors(result.fieldErrors ?? {});
        toast.error(result.error ?? "Couldn't save the item.");
        return;
      }
      toast.success("Item saved");
      onSaved(result.data);
      // Refreshes the server-rendered card lists behind the drawer.
      router.refresh();
    });
  }

  const actions = (
    <div className="flex items-center justify-end gap-2">
      <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
        <X />
        Cancel
      </Button>
      <Button type="submit" disabled={pending || !draft.title.trim()}>
        {pending ? <Loader2 className="animate-spin" /> : <Save />}
        Save
      </Button>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <ItemDrawerHeader item={item} actions={actions} />

      <fieldset disabled={pending} className="flex-1 space-y-6 overflow-y-auto p-6">
        <legend className="sr-only">Edit item</legend>
        <Field label="Title" error={fieldErrors.title}>
          {(control) => (
            <Input
              {...control}
              className="h-9"
              value={draft.title}
              onChange={update("title")}
              required
              maxLength={200}
            />
          )}
        </Field>
        <Field label="Description" error={fieldErrors.description}>
          {(control) => (
            <Textarea
              {...control}
              value={draft.description}
              onChange={update("description")}
              rows={3}
            />
          )}
        </Field>
        {editable.content && (
          <Field label="Content" error={fieldErrors.content}>
            {(control) => (
              <Textarea
                {...control}
                className="min-h-48 font-mono text-xs leading-relaxed"
                value={draft.content}
                onChange={update("content")}
                spellCheck={false}
              />
            )}
          </Field>
        )}
        {editable.language && (
          <Field label="Language" error={fieldErrors.language}>
            {(control) => (
              <Input
                {...control}
                className="h-9"
                value={draft.language}
                onChange={update("language")}
                placeholder="e.g. typescript"
                spellCheck={false}
              />
            )}
          </Field>
        )}
        {editable.url && (
          <Field label="URL" error={fieldErrors.url}>
            {(control) => (
              <Input
                {...control}
                className="h-9"
                type="url"
                value={draft.url}
                onChange={update("url")}
                placeholder="https://"
                spellCheck={false}
              />
            )}
          </Field>
        )}
        <Field label="Tags" error={fieldErrors.tags} hint="Separate tags with commas.">
          {(control) => (
            <Input
              {...control}
              className="h-9"
              value={draft.tags}
              onChange={update("tags")}
              placeholder="react, hooks"
            />
          )}
        </Field>

        <ItemMetaSections item={item} />
      </fieldset>
    </form>
  );
}
