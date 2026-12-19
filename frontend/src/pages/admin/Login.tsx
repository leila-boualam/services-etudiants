import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "@/contexts/AppContext";
import { LoginError } from "@/lib/api";
import { getHomeRoute } from "@/components/auth/ProtectedRoute";
import logo from "@/assets/logo.png";

/**
 * Page de connexion UNIQUE pour les 3 profils du personnel :
 *  - Service Scolarité  (role AGENT, service SCOLARITE)
 *  - Service des Stages (role AGENT, service CONVENTION_STAGE)
 *  - Administrateur     (role ADMIN)
 * Le profil n'est pas choisi par l'utilisateur : il est déterminé par le compte en base.
 */

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "L'e-mail ou l'identifiant est obligatoire"),
  password: z.string().min(1, "Le mot de passe est obligatoire"),
});
type FormData = z.infer<typeof loginSchema>;

// Boutons « connexion rapide » : visibles uniquement en développement
// (ou si VITE_DEMO_LOGIN=true dans frontend/.env). Jamais en production.
const SHOW_DEMO =
  import.meta.env.DEV || import.meta.env.VITE_DEMO_LOGIN === "true";
const DEMO_ACCOUNTS = [
  {
    label: "Service Scolarité",
    identifier: "scolarite@ensatetouan.ac.ma",
    password: "admin123",
  },
  {
    label: "Service des Stages",
    identifier: "stages@ensatetouan.ac.ma",
    password: "admin123",
  },
  {
    label: "Supervision (Admin)",
    identifier: "admin@ensatetouan.ac.ma",
    password: "admin123",
  },
];

export default function AdminLogin() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { loginAdmin, isAdminLoggedIn, currentAdmin } = useApp();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(loginSchema) });

  // Page demandée avant la redirection vers /admin/login (si elle existe)
  const from = (location.state as { from?: string } | null)?.from;
  const safeFrom =
    from && from.startsWith("/admin") && from !== "/admin/login" ? from : null;

  // Déjà connecté : inutile de ré-afficher le formulaire
  if (isAdminLoggedIn && currentAdmin) {
    return <Navigate to={safeFrom ?? getHomeRoute(currentAdmin)} replace />;
  }

  const submit = async (identifier: string, password: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const user = await loginAdmin(identifier.trim(), password);
      const who = user.firstName
        ? `${user.firstName} ${user.lastName ?? ""}`.trim()
        : user.name;
      toast.success(
        `Connexion réussie — ${user.role === "ADMIN" ? "Administrateur" : (user.serviceName ?? who)}`,
      );
      navigate(safeFrom ?? getHomeRoute(user), { replace: true });
    } catch (e) {
      // Message unique : on ne révèle jamais si c'est l'identifiant ou le mot de passe qui est faux
      if (e instanceof LoginError && e.kind === "network") {
        setError("Serveur injoignable. Vérifiez votre connexion et réessayez.");
      } else if (e instanceof LoginError && e.kind === "server") {
        setError(
          "Le service est momentanément indisponible. Réessayez dans quelques instants.",
        );
      } else {
        setError("E-mail ou mot de passe incorrect (ou compte désactivé).");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = (data: FormData) => submit(data.identifier, data.password);

  return (
    <div className="admin-theme flex min-h-screen items-center justify-center bg-white px-4 py-10">
      <div className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-border bg-white p-7 shadow-xl">
        <div className="absolute inset-x-0 top-0 h-1 bg-blue-600" />

        <div className="mb-4">
          <img
            src={logo}
            alt="ENSA Tétouan"
            className="h-24 w-auto object-contain"
          />
        </div>

        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-600/20 bg-blue-600/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">
          Espace Admin / Services
        </p>

        <h1 className="mb-2 font-sans text-[24px] font-bold tracking-tight text-foreground">
          Connexion à <span className="text-blue-600">l'espace services</span>
        </h1>
        <p className="mb-2 text-[12.5px] leading-relaxed text-muted-foreground">
          Réservé aux agents du Service Scolarité, du Service des Stages et à
          l'Administrateur de la plateforme.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <label
            htmlFor="identifier"
            className="mb-1 mt-3 block text-[12.5px] font-semibold text-muted-foreground"
          >
            E-mail ou identifiant *
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="identifier"
              type="text"
              autoComplete="username"
              autoFocus
              placeholder="prenom.nom@ensatetouan.ac.ma"
              aria-invalid={!!errors.identifier}
              className={`w-full rounded-[10px] border bg-white py-2.5 pl-10 pr-3 text-[13.5px] text-foreground outline-none transition focus:border-blue-600 ${
                errors.identifier ? "border-[#c0334d]" : "border-input"
              }`}
              {...register("identifier")}
            />
          </div>
          {errors.identifier && (
            <p className="mt-1 text-xs text-[#c0334d]">
              {errors.identifier.message}
            </p>
          )}

          <label
            htmlFor="password"
            className="mb-1 mt-3 block text-[12.5px] font-semibold text-muted-foreground"
          >
            Mot de passe *
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={!!errors.password}
              className={`w-full rounded-[10px] border bg-white py-2.5 pl-10 pr-11 text-[13.5px] text-foreground outline-none transition focus:border-blue-600 ${
                errors.password ? "border-[#c0334d]" : "border-input"
              }`}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? "Masquer le mot de passe"
                  : "Afficher le mot de passe"
              }
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1 text-xs text-[#c0334d]">
              {errors.password.message}
            </p>
          )}

          <div aria-live="polite">
            {error && (
              <div className="mt-3 flex items-start gap-2 rounded-[10px] bg-[#fde6ea] p-3 text-[12.5px] leading-relaxed text-[#c0334d]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-blue-600 px-[22px] py-[11px] text-[13.5px] font-bold text-white shadow-lg shadow-blue-950/10 transition hover:-translate-y-px hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Connexion...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" /> Se connecter
                </>
              )}
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12.5px] font-bold text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Espace étudiant
            </Link>
          </div>
        </form>

        {SHOW_DEMO && (
          <div className="mt-5 rounded-xl border border-border bg-muted/40 p-3.5">
            <h4 className="m-0 text-[12.5px] font-bold text-foreground">
              Connexion rapide (démonstration)
            </h4>
            <div className="mt-2 flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.identifier}
                  type="button"
                  disabled={isLoading}
                  onClick={() => submit(a.identifier, a.password)}
                  className="rounded-full border border-border bg-white px-3 py-1.5 text-xs font-bold text-foreground transition hover:bg-muted disabled:opacity-60"
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
