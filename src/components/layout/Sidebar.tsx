"use client";

import { useEffect, type MouseEvent, type ReactNode } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/layout/SidebarContext";
import { cn } from "@/lib/utils";

interface SidebarProps {
  children: ReactNode;
}

export default function Sidebar({ children }: SidebarProps) {
  const { collapsed, mobileOpen, closeMobile } = useSidebar();

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeMobile();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, closeMobile]);

  function closeOnLinkClick(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest("a")) closeMobile();
  }

  return (
    <>
      <aside
        id="dashboard-sidebar"
        aria-label="Sidebar"
        inert={collapsed}
        className={cn(
          "hidden shrink-0 overflow-hidden border-r bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out lg:block",
          collapsed ? "w-0 border-r-0" : "w-64",
        )}
      >
        <div className="h-full w-64">{children}</div>
      </aside>

      <div className="lg:hidden">
        <div
          aria-hidden
          onClick={closeMobile}
          className={cn(
            "fixed inset-0 z-40 bg-black/60 transition-opacity duration-200",
            mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Sidebar"
          inert={!mobileOpen}
          onClick={closeOnLinkClick}
          className={cn(
            "fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r bg-sidebar text-sidebar-foreground shadow-xl transition-transform duration-200 ease-out",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <Button
            variant="ghost"
            size="icon"
            onClick={closeMobile}
            aria-label="Close sidebar"
            className="absolute top-2 right-2 z-10"
          >
            <X />
          </Button>
          {children}
        </aside>
      </div>
    </>
  );
}
