import { useApp } from "@/contexts/AppContext";
import { StatsCard } from "@/components/admin/StatsCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RequestStatus } from "@/types";

// Pastilles de statut (couleurs de la maquette)
const STATUS_BADGE: Record<RequestStatus, { label: string; className: string }> = {
  pending:  { label: "En attente", className: "bg-[#fff0d1] text-[#9a6400]" },
  accepted: { label: "Traitée",    className: "bg-[#dff5ec] text-[#12805c]" },
  rejected: { label: "Refusée",    className: "bg-[#fde6ea] text-[#c0334d]" },
};

// Lignes de la répartition pour la Scolarité
const SCOLARITE_ROWS = [
  { key: "attestation_scolarite", label: "Attestations de scolarité" },
  { key: "attestation_reussite",  label: "Attestations de réussite" },
  { key: "releve_notes",          label: "Relevés de notes" },
];
// Types de stage pour le service des Stages
const STAGE_TYPES = ["Initiation", "Technique", "PFA", "PFE"];

export function ServiceDashboard() {
  const { requests, complaints, currentAdmin, isLoadingRequests } = useApp();

  // Quel service ? (requests et complaints sont déjà filtrés par AppContext)
  const isStage = currentAdmin?.serviceCode === "CONVENTION_STAGE";

  // 1) Les 4 compteurs
  const pending  = requests.filter((r) => r.status === "pending").length;
  const accepted = requests.filter((r) => r.status === "accepted").length;
  const rejected = requests.filter((r) => r.status === "rejected").length;
  const openComplaints = complaints.filter((c) => c.status === "pending").length;

  // 2) La répartition (barres)
  const repartition = isStage
    ? STAGE_TYPES.map((t) => ({
        label: `Stage ${t}`,
        count: requests.filter((r) => r.stageType === t).length,
      }))
    : SCOLARITE_ROWS.map((row) => ({
        label: row.label,
        count: requests.filter((r) => r.documentType === row.key).length,
      }));
  const max = Math.max(...repartition.map((x) => x.count), 1); // évite la division par 0

  // 3) Les 5 dernières demandes (déjà triées de la plus récente à la plus ancienne)
  const latest = requests.slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">
          {isStage ? "Service des Stages" : "Service Scolarité"}
        </h1>
        <p className="text-muted-foreground">Services pour les étudiants › Tableau de bord</p>
      </div>

      {/* Les 4 compteurs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard title="En attente" value={pending} accentColor="#9a6400" />
        <StatsCard title="Traitées" value={accepted} accentColor="#12805c" />
        <StatsCard title="Refusées" value={rejected} accentColor="#c0334d" />
        <StatsCard title="Réclamations ouvertes" value={openComplaints} accentColor="#0f52d6" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Répartition */}
        <Card className="shadow-elegant">
          <CardHeader><CardTitle className="font-display">Répartition</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {repartition.map((item) => (
              <div key={item.label} className="space-y-2">
                <div className="flex justify-between text-sm font-semibold">
                  <span>{item.label}</span>
                  <span>{item.count}</span>
                </div>
                <div className="h-3 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0f52d6] transition-all duration-500"
                    style={{ width: `${(item.count / max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Dernières demandes */}
        <Card className="shadow-elegant">
          <CardHeader><CardTitle className="font-display">Dernières demandes</CardTitle></CardHeader>
          <CardContent>
            {isLoadingRequests ? (
              <p className="text-sm text-muted-foreground">Chargement…</p>
            ) : latest.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune demande.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-2 font-semibold">Réf.</th>
                    <th className="py-2 font-semibold">Étudiant</th>
                    <th className="py-2 font-semibold">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {latest.map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="py-3 font-bold whitespace-nowrap">{r.referenceNumber}</td>
                      <td className="py-3">{r.student.firstName} {r.student.lastName}</td>
                      <td className="py-3">
                        <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${STATUS_BADGE[r.status].className}`}>
                          {STATUS_BADGE[r.status].label}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}