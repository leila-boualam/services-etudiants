import { Link, useNavigate, useParams } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { RequestsTable } from "@/components/admin/RequestsTable";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { useApp } from "@/contexts/AppContext";

export default function AdminDemandeDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { requests, isLoadingRequests } = useApp();
  const request = requests.find((item) => item.id === id);

  useEffect(() => {
    if (request && request.status !== "pending") {
      navigate("/admin/historique", { replace: true });
    }
  }, [request, navigate]);

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold text-foreground">
              Détail de la demande
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Consultez le dossier étudiant, les informations de la demande et les contrôles de conformité.
            </p>
          </div>
          <Button asChild variant="outline" className="gap-2">
            <Link to="/admin/demandes">
              <ArrowLeft className="h-4 w-4" />
              Retour aux demandes
            </Link>
          </Button>
        </div>

        {isLoadingRequests ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Chargement de la demande...
          </div>
        ) : request && request.status === "pending" ? (
          <RequestsTable
            requests={[request]}
            mode="detail"
            showActions
          />
        ) : (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <p className="font-semibold text-foreground">Demande introuvable</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Elle n’existe pas ou n’est pas accessible pour votre service.
            </p>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
