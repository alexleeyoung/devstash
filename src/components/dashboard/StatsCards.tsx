import { Folder, FolderHeart, Layers, Star, type LucideIcon } from "lucide-react";

import { getDashboardStats } from "@/lib/dashboard";

interface Stat {
  label: string;
  value: number;
  icon: LucideIcon;
}

export default function StatsCards() {
  const stats = getDashboardStats();
  const cards: Stat[] = [
    { label: "Items", value: stats.items, icon: Layers },
    { label: "Collections", value: stats.collections, icon: Folder },
    { label: "Favorite items", value: stats.favoriteItems, icon: Star },
    {
      label: "Favorite collections",
      value: stats.favoriteCollections,
      icon: FolderHeart,
    },
  ];

  return (
    <section
      aria-label="Stats"
      className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
    >
      {cards.map(({ label, value, icon: Icon }) => (
        <div key={label} className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-sm">{label}</span>
            <Icon className="size-4" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{value}</p>
        </div>
      ))}
    </section>
  );
}
