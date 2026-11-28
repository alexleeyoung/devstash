import { Layers, Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import SidebarToggle from "@/components/layout/SidebarToggle";

export default function TopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-2 sm:gap-4 sm:px-4">
      <SidebarToggle />
      <div className="flex shrink-0 items-center gap-2 lg:w-48">
        <div className="flex size-8 items-center justify-center rounded-lg bg-linear-to-br from-indigo-500 to-violet-600 text-white">
          <Layers className="size-4" />
        </div>
        <span className="hidden text-lg font-semibold sm:inline">DevStash</span>
      </div>

      <div className="relative w-full max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search items..."
          aria-label="Search items"
          className="h-9 pr-12 pl-8"
        />
        <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border bg-muted px-1.5 font-mono text-xs text-muted-foreground">
          ⌘K
        </kbd>
      </div>

      <Button className="ml-auto" size="lg">
        <Plus />
        New Item
      </Button>
    </header>
  );
}
