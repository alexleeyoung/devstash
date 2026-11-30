"use client";

import { useState, type FormEvent, type TransitionStartFunction } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

import { createItem } from "@/actions/items";
import Field from "@/components/items/ItemFormField";
import ItemTypePicker from "@/components/items/ItemTypePicker";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FieldErrors } from "@/lib/validations/auth";
import {
  getEditableItemFields,
  parseTags,
  type CreatableItemType,
} from "@/lib/validations/items";

interface NewItemFormProps {
  pending: boolean;
  startTransition: TransitionStartFunction;
  onCreated: () => void;
}

const EMPTY_DRAFT = {
  title: "",
  description: "",
  content: "",
  language: "",
  url: "",
  tags: "",
};

type Draft = typeof EMPTY_DRAFT;

// The New Item form: type buttons, then the fields that type uses.
// Values typed for one type are kept when switching, but only the chosen type's fields are sent.
export default function NewItemForm({ pending, startTransition, onCreated }: NewItemFormProps) {
  const router = useRouter();
  const [type, setType] = useState<CreatableItemType>("snippet");
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const fields = getEditableItemFields(type);
  const canSubmit = draft.title.trim() !== "" && (!fields.url || draft.url.trim() !== "");

  function update(field: keyof Draft) {
    return (event: { target: { value: string } }) =>
      setDraft((previous) => ({ ...previous, [field]: event.target.value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await createItem({
        type,
        title: draft.title,
        description: draft.description,
        content: fields.content ? draft.content : null,
        language: fields.language ? draft.language : null,
        url: fields.url ? draft.url : null,
        tags: parseTags(draft.tags),
      });
      if (!result.success) {
        setFieldErrors(result.fieldErrors ?? {});
        toast.error(result.error ?? "Couldn't create the item.");
        return;
      }
      toast.success("Item created");
      onCreated();
      // Refreshes the server-rendered lists, stats and sidebar counts.
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <fieldset disabled={pending} className="space-y-4">
        <legend className="sr-only">New item</legend>
        <ItemTypePicker value={type} onChange={setType} />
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
        {fields.url && (
          <Field label="URL" error={fieldErrors.url}>
            {(control) => (
              <Input
                {...control}
                className="h-9"
                type="url"
                value={draft.url}
                onChange={update("url")}
                placeholder="https://"
                required
                spellCheck={false}
              />
            )}
          </Field>
        )}
        <Field label="Description" error={fieldErrors.description}>
          {(control) => (
            <Textarea {...control} value={draft.description} onChange={update("description")} rows={2} />
          )}
        </Field>
        {fields.content && (
          <Field label="Content" error={fieldErrors.content}>
            {(control) => (
              <Textarea
                {...control}
                className="min-h-36 font-mono text-xs leading-relaxed"
                value={draft.content}
                onChange={update("content")}
                spellCheck={false}
              />
            )}
          </Field>
        )}
        {fields.language && (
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
      </fieldset>

      <DialogFooter className="mt-4">
        <DialogClose render={<Button type="button" variant="ghost" disabled={pending} />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={pending || !canSubmit}>
          {pending ? <Loader2 className="animate-spin" /> : <Plus />}
          Create
        </Button>
      </DialogFooter>
    </form>
  );
}
