import { ReactNode, useState } from "react";
import { AdminSidebar } from "./AdminSidebar";
import { cn } from "@/lib/utils";

interface AdminLayoutProps {
  children: ReactNode;
}

const SIDEBAR_STORAGE_KEY = "admin-sidebar-collapsed";

export function AdminLayout({ children }: AdminLayoutProps) {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        /* ignoré */
      }
      return next;
    });
  };

  const handleNavigate = () => {
    setIsCollapsed((prev) => {
      if (prev) return prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, "true");
      } catch {
        /* ignoré */
      }
      return true;
    });
  };

  return (
    <div className="admin-theme min-h-screen bg-background text-foreground">
      <AdminSidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        onNavigate={handleNavigate}
      />
      <main
        className={cn(
          "min-h-screen bg-background p-6 transition-all duration-300 ease-in-out",
          isCollapsed ? "ml-20" : "ml-72",
        )}
      >
        {children}
      </main>
    </div>
  );
}
