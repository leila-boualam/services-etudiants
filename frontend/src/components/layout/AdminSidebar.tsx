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
  ShieldCheck,
  Building2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";

const navItems = [
  { path: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/admin/demandes", label: "Demandes", icon: FileText },
  { path: "/admin/historique", label: "Historique", icon: History },
  { path: "/admin/reclamations", label: "Réclamations", icon: MessageSquare },
];

interface AdminSidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function AdminSidebar({
  isCollapsed = false,
  onToggleCollapse,
}: AdminSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logoutAdmin, currentAdmin } = useApp();

  const handleLogout = () => {
    logoutAdmin();
    navigate("/");
  };

  const displayName =
    currentAdmin?.firstName && currentAdmin?.lastName
      ? `${currentAdmin.firstName} ${currentAdmin.lastName}`
      : currentAdmin?.name || "Personnel ENSA";

  const serviceTitle =
    currentAdmin?.role === "ADMIN"
      ? "Supervision des 2 services"
      : currentAdmin?.serviceCode === "CONVENTION_STAGE"
        ? "Service des Stages"
        : "Service Scolarité";

  const serviceScope =
    currentAdmin?.role === "ADMIN"
      ? "Scolarité + Conventions"
      : currentAdmin?.serviceCode === "CONVENTION_STAGE"
        ? "Périmètre : Conventions"
        : "Périmètre : Scolarité, Réussite & Relevés";

  return (
    <TooltipProvider delayDuration={150}>
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen border-r border-[#cde0f4] bg-gradient-to-b from-[#e4effb] via-[#f4f8fe] to-white transition-all duration-300 ease-in-out dark:border-border dark:from-card dark:via-card dark:to-background",
          isCollapsed ? "w-20" : "w-72",
        )}
      >
        {/* Expand / Collapse toggle button */}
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
                className="absolute -right-3.5 top-5 z-50 flex h-7 w-7 items-center justify-center rounded-full border border-[#c3d9f0] bg-white text-[#0e3c62] shadow-md transition-all hover:scale-105 hover:bg-[#edf4fc] dark:border-border dark:bg-card dark:text-foreground"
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
          {/* Header: site blue gradient + white logo badge */}
          <div
            className={cn(
              "flex h-16 shrink-0 items-center bg-gradient-to-r from-[#062946] via-[#0e3c62] to-[#1e5a8d] text-white shadow-sm transition-all duration-300",
              isCollapsed ? "justify-center px-3" : "gap-3 px-4",
            )}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-sm">
              <img
                src={logo}
                alt="ENSA Tétouan"
                className="h-full w-full object-contain"
              />
            </div>
            {!isCollapsed && (
              <div className="min-w-0 flex flex-col">
                <span className="truncate font-display text-sm font-semibold text-white">
                  Services Étudiants
                </span>
                <span className="truncate text-xs text-[#c7e2f7]">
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
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              const linkEl = (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "flex items-center rounded-xl py-2.5 text-sm font-medium transition-all duration-200",
                    isCollapsed ? "justify-center px-2" : "gap-3 px-3.5",
                    isActive
                      ? "bg-gradient-to-r from-[#0e3c62] to-[#216196] text-white shadow-md shadow-[#0e3c62]/20"
                      : "text-[#163a5c]/80 hover:bg-white/80 hover:text-[#0e3c62] hover:shadow-sm dark:text-muted-foreground dark:hover:bg-muted dark:hover:text-foreground",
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

          {/* Footer */}
          <div
            className={cn(
              "border-t border-[#d3e3f4] bg-white/60 dark:border-border dark:bg-card/40",
              isCollapsed ? "p-2.5" : "p-4",
            )}
          >
            {isCollapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="mb-2.5 flex justify-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#cde0f4] bg-white text-[#0e3c62] shadow-sm dark:border-border dark:bg-muted dark:text-foreground">
                      <Building2 className="h-5 w-5" />
                    </div>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-xs space-y-1">
                  <p className="font-semibold">{displayName}</p>
                  <p className="text-xs text-muted-foreground">
                    {serviceTitle}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {serviceScope}
                  </p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <div className="mb-3 space-y-2 rounded-xl border border-[#cde0f4] bg-white/95 p-3.5 shadow-sm dark:border-border dark:bg-muted/60">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4b6f93] dark:text-muted-foreground">
                    Acteur
                  </p>
                  <Badge
                    className={cn(
                      "border-0 px-2.5 py-0.5 text-[10px] font-semibold text-white",
                      currentAdmin?.role === "ADMIN"
                        ? "bg-[#0e3c62] hover:bg-[#0e3c62]"
                        : "bg-[#2a6ca3] hover:bg-[#2a6ca3]",
                    )}
                  >
                    <ShieldCheck className="mr-1 h-3 w-3" />
                    {currentAdmin?.role === "ADMIN"
                      ? "ADMINISTRATEUR"
                      : "AGENT"}
                  </Badge>
                </div>
                <p className="truncate text-sm font-semibold text-[#0e3c62] dark:text-foreground">
                  {displayName}
                </p>
                <div className="border-t border-[#e3eef9] pt-2 dark:border-border/40">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#163a5c] dark:text-foreground">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-[#1e5a8d] dark:text-primary" />
                    <span className="truncate">{serviceTitle}</span>
                  </p>
                  <p className="mt-0.5 pl-5 text-[11px] leading-relaxed text-[#4f7296] break-words dark:text-muted-foreground">
                    {serviceScope}
                  </p>
                </div>
              </div>
            )}

            {isCollapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="w-full border-[#d3e3f4] bg-white/95 text-destructive hover:bg-rose-50 hover:text-destructive dark:border-border dark:bg-background"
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
                className="w-full gap-2 border-[#d3e3f4] bg-white/95 text-destructive hover:bg-rose-50 hover:text-destructive dark:border-border dark:bg-background"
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
