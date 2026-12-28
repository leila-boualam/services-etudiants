import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useApp } from "@/contexts/AppContext";
import {
  LayoutDashboard,
  FileText,
  History,
  MessageSquare,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";
import { toast } from "sonner";

const navItems = [
  { path: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/admin/demandes", label: "Demandes", icon: FileText },
  { path: "/admin/historique", label: "Historique", icon: History },
  { path: "/admin/reclamations", label: "Réclamations", icon: MessageSquare },
  { path: "/admin/comptes", label: "Comptes des services", icon: Building2, adminOnly: true },
];

interface AdminSidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

export function AdminSidebar({
  isCollapsed = false,
  onToggleCollapse,
  onNavigate,
}: AdminSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logoutAdmin } = useApp();

  const handleLogout = async () => {
    try {
      await logoutAdmin();
      navigate("/");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "La déconnexion n’a pas abouti.");
      navigate("/admin/login");
    }
  };

  const displayName =
    currentAdmin?.firstName && currentAdmin?.lastName
      ? `${currentAdmin.firstName} ${currentAdmin.lastName}`
      : currentAdmin?.name || "Personnel ENSA";

  const serviceTitle = currentAdmin?.role === "ADMIN"
    ? "Supervision des services"
    : currentAdmin?.serviceName || "Service";

  const serviceScope =
    currentAdmin?.role === "ADMIN"
      ? "Vue globale"
      : `Périmètre : ${(currentAdmin?.documentTypes ?? []).join(", ") || "aucune demande associée"}`;

  return (
    <TooltipProvider delayDuration={150}>
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen border-r border-border bg-background transition-all duration-300 ease-in-out",
          isCollapsed ? "w-20" : "w-72",
        )}
      >
        {/* Bouton réduire / étendre */}
        {onToggleCollapse && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={
                  isCollapsed
                    ? "Étendre la barre latérale"
                    : "Réduire la barre latérale"
                }
                className="absolute -right-3.5 top-5 z-50 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md transition-all hover:scale-105 hover:bg-muted"
              >
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {isCollapsed ? "Étendre la barre" : "Réduire la barre"}
            </TooltipContent>
          </Tooltip>
        )}

        <div className="flex h-full flex-col">
          {/* En-tête */}
          <div
            className={cn(
              "flex h-16 shrink-0 items-center border-b border-border bg-background transition-all duration-300",
              isCollapsed ? "justify-center px-3" : "gap-3 px-4",
            )}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-transparent">
              <img
                src={logo}
                alt="ENSA Tétouan"
                className="h-full w-full object-contain"
              />
            </div>
            {!isCollapsed && (
              <div className="min-w-0 flex flex-col">
                <span className="truncate font-sans text-sm font-bold text-foreground">
                  Services Étudiants
                </span>
                <span className="truncate text-[10px] font-semibold tracking-[0.16em] text-blue-600">
                  ENSA Tétouan
                </span>
              </div>
            )}
          </div>

          {/* Navigation */}
          <nav
            className={cn(
              "flex-1 space-y-1.5 py-4",
              isCollapsed ? "px-2.5" : "px-4",
            )}
          >
            {navItems.filter((item) => !item.adminOnly || currentAdmin?.role === "ADMIN").map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              const linkEl = (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center rounded-full py-2.5 text-sm font-semibold transition-colors duration-200",
                    isCollapsed ? "justify-center px-2" : "gap-3 px-4",
                    isActive
                      ? "bg-blue-600 text-white shadow-md"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {!isCollapsed && (
                    <span className="truncate">{item.label}</span>
                  )}
                </Link>
              );

              if (isCollapsed) {
                return (
                  <Tooltip key={item.path}>
                    <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                );
              }

              return linkEl;
            })}
          </nav>

          {/* Pied de sidebar */}
          <div
            className={cn(
              "border-t border-border bg-background",
              isCollapsed ? "p-2.5" : "p-4",
            )}
          >
            {isCollapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="w-full rounded-full border-border bg-card text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={handleLogout}
                    aria-label="Déconnexion"
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">Déconnexion</TooltipContent>
              </Tooltip>
            ) : (
              <Button
                variant="outline"
                className="w-full gap-2 rounded-full border-border bg-card text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4" />
                Déconnexion
              </Button>
            )}
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
}
