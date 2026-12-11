import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/contexts/AppContext";
import {
  LayoutDashboard,
  FileText,
  History,
  MessageSquare,
  LogOut,
  ShieldCheck,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";

const navItems = [
  { path: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/admin/demandes", label: "Demandes", icon: FileText },
  { path: "/admin/historique", label: "Historique", icon: History },
  { path: "/admin/reclamations", label: "Réclamations", icon: MessageSquare },
];

export function AdminSidebar() {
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

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r border-border bg-card">
      <div className="flex h-full flex-col">
        {/* Header */}
        <div className="flex h-16 items-center gap-3 border-b border-border px-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-transparent overflow-hidden">
            <img
              src={logo}
              alt="ENSA Tétouan"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-sm font-semibold text-foreground">
              Services Étudiants
            </span>
            <span className="text-xs text-muted-foreground">ENSA Tétouan</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 p-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-elegant"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-border p-4">
          <div className="mb-3 rounded-lg bg-muted/60 p-3 space-y-1.5 border border-border/50">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Acteur
              </p>
              <Badge
                variant={
                  currentAdmin?.role === "ADMIN" ? "default" : "secondary"
                }
                className="text-[10px] px-2 py-0.5 font-semibold"
              >
                <ShieldCheck className="w-3 h-3 mr-1" />
                {currentAdmin?.role === "ADMIN" ? "ADMINISTRATEUR" : "AGENT"}
              </Badge>
            </div>
            <p className="text-sm font-semibold text-foreground truncate">
              {displayName}
            </p>
            <div className="pt-1 border-t border-border/40">
              <p className="text-[11px] font-medium text-foreground flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate">
                  {currentAdmin?.role === "ADMIN"
                    ? "Supervision des 2 services"
                    : currentAdmin?.serviceCode === "CONVENTION_STAGE"
                      ? "Service des Stages"
                      : "Service Scolarité"}
                </span>
              </p>
              <p className="pl-5 text-[11px] leading-relaxed text-muted-foreground break-words">
                {currentAdmin?.role === "ADMIN"
                  ? "Scolarité + Conventions"
                  : currentAdmin?.serviceCode === "CONVENTION_STAGE"
                    ? "Périmètre : Conventions"
                    : "Périmètre : Scolarité, Réussite & Relevés"}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full gap-2 text-destructive hover:text-destructive"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </Button>
        </div>
      </div>
    </aside>
  );
}
