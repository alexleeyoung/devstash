import { Suspense, type ReactNode } from "react";

import { ItemDrawerProvider } from "@/components/items/ItemDrawerContext";
import Sidebar from "@/components/layout/Sidebar";
import SidebarContent from "@/components/layout/SidebarContent";
import { SidebarProvider } from "@/components/layout/SidebarContext";
import TopBar from "@/components/layout/TopBar";
import SessionGuard from "@/components/session/SessionGuard";
import SessionWatcher from "@/components/session/SessionWatcher";

interface AppShellProps {
  children: ReactNode;
}

// Top bar + sidebar layout shared by the signed-in pages.
export default function AppShell({ children }: AppShellProps) {
  return (
    <SidebarProvider>
      <Suspense fallback={null}>
        <SessionGuard />
      </Suspense>
      <SessionWatcher />
      <div className="flex h-screen flex-col">
        <TopBar />
        <div className="flex min-h-0 flex-1">
          <Sidebar>
            <SidebarContent />
          </Sidebar>
          <main className="flex-1 overflow-y-auto p-6">
            <ItemDrawerProvider>{children}</ItemDrawerProvider>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
