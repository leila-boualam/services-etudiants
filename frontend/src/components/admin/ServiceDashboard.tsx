import { useNavigate } from "react-router-dom";
import { useApp } from "@/contexts/AppContext";
import { KpiWaveCard } from "@/components/admin/KpiWaveCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RequestStatus } from "@/types";
import { GraduationCap, Check, X, Bell } from "lucide-react";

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
  const navigate = useNavigate();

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

  const kpiCards = [
    {
      id: "pending",
      title: "En attente",
      value: pending,
      icon: <GraduationCap className="h-5 w-5" />,
      cardClass: "bg-white/95 border-slate-200/80 dark:bg-card dark:border-border",
      iconCircleClass: "bg-[#e6efff] text-[#2563eb] dark:bg-blue-500/20 dark:text-blue-400",
      arrowCircleClass: "bg-[#eef4ff] text-[#3b82f6] dark:bg-blue-500/15 dark:text-blue-400",
      waveFrom: "#2563eb",
      waveTo: "#93c5fd",
      onClick: () => navigate("/admin/demandes"),
    },
    {
      id: "accepted",
      title: "Traitées",
      value: accepted,
      icon: <Check className="h-5 w-5" strokeWidth={3} />,
      cardClass: "bg-white/95 border-slate-200/80 dark:bg-card dark:border-border",
      iconCircleClass: "bg-[#10b981] text-white",
      arrowCircleClass: "bg-[#ecfdf5] text-[#10b981] dark:bg-emerald-500/15 dark:text-emerald-400",
      waveFrom: "#059669",
      waveTo: "#6ee7b7",
      onClick: () => navigate("/admin/historique"),
    },
    {
      id: "rejected",
      title: "Refusées",
      value: rejected,
      icon: <X className="h-5 w-5" strokeWidth={3.5} />,
      cardClass:
        "bg-gradient-to-br from-[#fff5f7] to-[#ffecef] border-[#fecdd3]/70 dark:bg-none dark:bg-card dark:border-border",
      iconCircleClass: "bg-[#ffdce3] text-[#e11d48] dark:bg-rose-500/20 dark:text-rose-400",
      arrowCircleClass: "bg-[#ffe4e9] text-[#e11d48] dark:bg-rose-500/15 dark:text-rose-400",
      waveFrom: "#e11d48",
      waveTo: "#fda4af",
      onClick: () => navigate("/admin/historique"),
    },
    {
      id: "open-complaints",
      title: "Réclamations ouvertes",
      value: openComplaints,
      icon: <Bell className="h-5 w-5" />,
      cardClass: "bg-white/95 border-slate-200/80 dark:bg-card dark:border-border",
      iconCircleClass: "bg-[#ede9fe] text-[#7c3aed] dark:bg-purple-500/20 dark:text-purple-400",
      arrowCircleClass: "bg-[#f3e8ff] text-[#7c3aed] dark:bg-purple-500/15 dark:text-purple-400",
      waveFrom: "#7c3aed",
      waveTo: "#c4b5fd",
      onClick: () => navigate("/admin/reclamations"),
    },
  ];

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
        {kpiCards.map((card) => (
          <KpiWaveCard key={card.id} {...card} id={`dashboard-${card.id}`} />
        ))}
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