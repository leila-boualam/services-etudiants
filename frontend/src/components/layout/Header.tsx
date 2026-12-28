import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTheme } from "next-themes";
import { Menu, Moon, Sun, X } from "lucide-react";
import logo from "@/assets/logo.png";

export function Header() {
  const location = useLocation();
  const { resolvedTheme, setTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdminRoute = location.pathname.startsWith("/admin");
  const isDark = resolvedTheme === "dark";

  if (isAdminRoute) return null;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/70 bg-background/90 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-transparent overflow-hidden transition-transform group-hover:scale-105">
            <img src={logo} alt="ENSA Tétouan" className="h-full w-full object-contain" />
          </div>
          <div className="flex flex-col">
            <span className="font-sans text-base font-bold leading-tight text-foreground sm:text-lg">
              Espace Étudiant
            </span>
            <span className="text-[10px] font-semibold tracking-[0.16em] text-blue-600 dark:text-blue-400">
              Portail des documents scolaires
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          <Link
            to="/"
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              location.pathname === "/"
                ? "bg-blue-600 text-white"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            Accueil étudiant
          </Link>
          <Link
            to="/suivi"
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              location.pathname === "/suivi"
                ? "bg-blue-600 text-white"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            Suivi
          </Link>
          <Link
            to="/admin/login"
            className="rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
          >
            Espace Admin / Services
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={`Activer le thème ${isDark ? "clair" : "sombre"}`}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            <span className="hidden sm:inline">{isDark ? "Sombre" : "Clair"}</span>
          </button>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground hover:bg-muted lg:hidden"
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav className="container flex flex-col gap-1 border-t border-border/70 py-3 lg:hidden">
          <Link
            to="/"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg px-4 py-3 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Accueil étudiant
          </Link>
          <Link
            to="/suivi"
            onClick={() => setMenuOpen(false)}
            className={`rounded-lg px-4 py-3 text-sm font-semibold ${
              location.pathname === "/suivi"
                ? "bg-blue-600 text-white"
                : "text-foreground hover:bg-muted"
            }`}
          >
            Suivi
          </Link>
          <Link
            to="/admin/login"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg px-4 py-3 text-sm font-semibold text-blue-600 hover:bg-muted dark:text-blue-400"
          >
            Espace Admin / Services
          </Link>
        </nav>
      )}
    </header>
  );
}
