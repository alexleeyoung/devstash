"use client";

import { PanelLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/layout/SidebarContext";

export default function SidebarToggle() {
  const { collapsed, mobileOpen, toggle } = useSidebar();

  return (
    <Button
      variant="ghost"
      size="icon-lg"
      onClick={toggle}
      aria-label="Toggle sidebar"
      aria-expanded={mobileOpen || !collapsed}
      aria-controls="dashboard-sidebar"
    >
      <PanelLeft />
    </Button>
  );
}
