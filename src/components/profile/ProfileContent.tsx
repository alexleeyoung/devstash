import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Folder, Layers } from "lucide-react";

import { auth } from "@/auth";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm";
import DeleteAccountDialog from "@/components/profile/DeleteAccountDialog";
import UserAvatar from "@/components/shared/UserAvatar";
import {
  getItemTypeLabel,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
} from "@/lib/constants/item-types";
import { getCollectionStats } from "@/lib/db/collections";
import { getItemStats, getItemTypesWithCounts } from "@/lib/db/items";
import { getUserProfile } from "@/lib/db/user";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

interface SectionProps {
  title: string;
  description?: string;
  children: ReactNode;
}

function Section({ title, description, children }: SectionProps) {
  return (
    <section className="rounded-xl border bg-card p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function ProfileContent() {
  // auth() reads new Date() internally; only run it for a real request, not a prefetch prerender.
  await connection();
  const session = await auth();
  const profile = session?.user?.id ? await getUserProfile(session.user.id) : null;
  // The JWT can outlive the user row (e.g. account deleted elsewhere).
  if (!profile) redirect("/sign-in");

  const [itemStats, collectionStats, types] = await Promise.all([
    getItemStats(profile.email),
    getCollectionStats(profile.email),
    getItemTypesWithCounts(profile.email),
  ]);
  const totals = [
    { label: "Items", value: itemStats.items, icon: Layers },
    { label: "Collections", value: collectionStats.collections, icon: Folder },
  ];

  return (
    <div className="space-y-6">
      <Section title="Account">
        <div className="flex items-center gap-4">
          <UserAvatar
            name={profile.name}
            email={profile.email}
            image={profile.image}
            className="size-16 text-xl"
          />
          <div className="min-w-0">
            <p className="truncate text-lg font-medium">{profile.name ?? "No name"}</p>
            <p className="truncate text-sm text-muted-foreground">{profile.email}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Member since {dateFormatter.format(profile.createdAt)}
            </p>
          </div>
        </div>
      </Section>

      <Section title="Usage">
        <div className="grid grid-cols-2 gap-3">
          {totals.map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-lg border p-4">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-sm">{label}</span>
                <Icon className="size-4" />
              </div>
              <p className="mt-2 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <h3 className="mt-6 text-sm font-medium text-muted-foreground">Items by type</h3>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {types.map(({ id, name, itemCount }) => {
            const Icon = ITEM_TYPE_ICONS[name];
            return (
              <li key={id} className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
                <Icon className={cn("size-4", ITEM_TYPE_TEXT_COLORS[name])} />
                <span className="flex-1">{getItemTypeLabel(name)}</span>
                <span className="font-medium">{itemCount}</span>
              </li>
            );
          })}
        </ul>
      </Section>

      {profile.hasPassword && (
        <Section title="Change password">
          <ChangePasswordForm />
        </Section>
      )}

      <Section
        title="Delete account"
        description="Permanently delete your account and all of your items and collections."
      >
        <DeleteAccountDialog />
      </Section>
    </div>
  );
}

export function ProfileContentSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      <div className="h-[140px] animate-pulse rounded-xl border bg-card" />
      <div className="h-[360px] animate-pulse rounded-xl border bg-card" />
    </div>
  );
}
