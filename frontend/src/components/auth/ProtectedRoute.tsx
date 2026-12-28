import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useApp } from "@/contexts/AppContext";
import type { AdminUser } from "@/types";

interface ProtectedRouteProps {
  children: ReactNode;
  /**
   * Rôles autorisés sur cette route. Si omis : tout compte connecté (AGENT ou ADMIN).
   * Exemple : <ProtectedRoute roles={["ADMIN"]}> pour la gestion des comptes.
   */
  roles?: AdminUser["role"][];
}

/**
 * Page d'accueil de l'espace personnel selon le profil connecté.
 * Un seul endroit à modifier si les espaces Scolarité / Stages / Admin
 * ont un jour des routes d'accueil différentes.
 */
export function getHomeRoute(_user: AdminUser): string {
  return "/admin/dashboard";
}

export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { isAdminLoggedIn, currentAdmin, isAuthLoading } = useApp();
  const location = useLocation();

  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground" role="status">
        Vérification de la session…
      </div>
    );
  }

  // Non connecté : retour à la connexion, en mémorisant la page demandée
  if (!isAdminLoggedIn || !currentAdmin) {
    return (
      <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
    );
  }

  // Connecté mais rôle non autorisé pour cette page : retour à son espace
  if (roles && !roles.includes(currentAdmin.role)) {
    return <Navigate to={getHomeRoute(currentAdmin)} replace />;
  }

  return <>{children}</>;
}
