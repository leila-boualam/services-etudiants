import { useNavigate } from "react-router-dom";
import { useApp } from "@/contexts/AppContext";
import { KpiWaveCard } from "@/components/admin/KpiWaveCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RequestStatus, documentTypeLabels } from "@/types";
import { GraduationCap, Check, X, Bell } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const REPARTITION_COLORS = ["var(--chart-blue)", "var(--chart-amber)", "var(--chart-pink)", "var(--chart-cyan)"];

// Pastilles de statut (couleurs de la maquette)
const STATUS_BADGE: Record<
  RequestStatus,
  { label: string; className: string }
> = {
  pending: { label: "En attente", className: "bg-warning/10 text-warning" },
  accepted: { label: "Traitée", className: "bg-success/10 text-success" },
  rejected: { label: "Refusée", className: "bg-destructive/10 text-destructive" },
};

// Lignes de la répartition pour la Scolarité
// Types de stage pour le service des Stages
const STAGE_TYPES = ["Initiation", "Technique", "PFA", "PFE"];

export function ServiceDashboard() {
  const { requests, complaints, currentAdmin, isLoadingRequests } = useApp();
  const navigate = useNavigate();

  // Quel service ? (requests et complaints sont déjà filtrés par AppContext)
  const documentTypes = Array.from(new Set([
    ...(currentAdmin?.documentTypes ?? []),
    ...requests.map(request => request.documentType),
  ]));
  const isStageOnly =
    documentTypes.length === 1 && documentTypes[0] === "convention_stage";

  // 1) Les 4 compteurs
  const pending = requests.filter((r) => r.status === "pending").length;
  const accepted = requests.filter((r) => r.status === "accepted").length;
  const rejected = requests.filter((r) => r.status === "rejected").length;
  const openComplaints = complaints.filter(
    (c) => c.status === "pending",
  ).length;

  // 2) La répartition (diagramme circulaire)
  const repartition = (
    isStageOnly
      ? STAGE_TYPES.map((t) => ({
          label: `Stage ${t}`,
          count: requests.filter((r) => r.stageType === t).length,
        }))
      : documentTypes.map((type) => ({
          label: documentTypeLabels[type],
          count: requests.filter((r) => r.documentType === type).length,
        }))
  ).map((item, index) => ({
    ...item,
    color: REPARTITION_COLORS[index % REPARTITION_COLORS.length],
  }));
  const totalRepartition = repartition.reduce(
    (sum, item) => sum + item.count,
    0,
  );
  const activeSlices = repartition.filter((item) => item.count > 0);

  // 3) Les 5 dernières demandes (déjà triées de la plus récente à la plus ancienne)
  const latest = requests.slice(0, 5);

  const kpiCards = [
    {
      id: "pending",
      title: "En attente",
      value: pending,
      icon: <GraduationCap className="h-5 w-5" />,
      cardClass:
        "border-border bg-card",
      iconCircleClass:
        "bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400",
      arrowCircleClass:
        "bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
      waveFrom: "#2563eb",
      waveTo: "#93c5fd",
      onClick: () => navigate("/admin/demandes"),
    },
    {
      id: "accepted",
      title: "Traitées",
      value: accepted,
      icon: <Check className="h-5 w-5" strokeWidth={3} />,
      cardClass:
        "border-border bg-card",
      iconCircleClass: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
      arrowCircleClass:
        "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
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
        "border-pink-200 bg-pink-50/70 dark:border-pink-500/30 dark:bg-card",
      iconCircleClass:
        "bg-pink-600/10 text-pink-600 dark:bg-pink-500/20 dark:text-pink-400",
      arrowCircleClass:
        "bg-pink-600/10 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400",
      waveFrom: "#e11d48",
      waveTo: "#fda4af",
      onClick: () => navigate("/admin/historique"),
    },
    {
      id: "open-complaints",
      title: "Réclamations ouvertes",
      value: openComplaints,
      icon: <Bell className="h-5 w-5" />,
      cardClass:
        "border-border bg-card",
      iconCircleClass:
        "bg-purple-600/10 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400",
      arrowCircleClass:
        "bg-purple-600/10 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400",
      waveFrom: "#7c3aed",
      waveTo: "#c4b5fd",
      onClick: () => navigate("/admin/reclamations"),
    },
  ];

  return (
    <div className="min-h-full space-y-6 bg-transparent font-sans">
      <div>
        <h1 className="font-sans text-3xl font-bold text-foreground">
          {currentAdmin?.serviceName ?? "Service"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Services pour les étudiants › Tableau de bord
        </p>
      </div>

      {/* Les 4 compteurs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <KpiWaveCard key={card.id} {...card} id={`dashboard-${card.id}`} />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Répartition */}
        <Card className="rounded-2xl border border-border bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="font-sans">Répartition</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingRequests ? (
              <p className="text-sm text-muted-foreground">Chargement…</p>
            ) : totalRepartition === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Aucune demande pour afficher la répartition.
              </p>
            ) : (
              <div className="grid items-center gap-6 sm:grid-cols-[220px_1fr]">
                <div className="relative mx-auto h-[220px] w-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={activeSlices}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={92}
                        paddingAngle={3}
                        cornerRadius={5}
                        stroke="none"
                      >
                        {activeSlices.map((entry) => (
                          <Cell key={entry.label} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number, name: string) => {
                          const pct =
                            totalRepartition > 0
                              ? Math.round((value / totalRepartition) * 100)
                              : 0;
                          return [`${value} (${pct}%)`, name];
                        }}
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "10px",
                          fontSize: "12px",
                          color: "hsl(var(--foreground))",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Total
                    </span>
                    <span className="text-2xl font-bold text-foreground tabular-nums">
                      {totalRepartition}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {repartition.map((item) => {
                    const pct =
                      totalRepartition > 0
                        ? Math.round((item.count / totalRepartition) * 100)
                        : 0;
                    return (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-sm font-medium text-foreground">
                            {item.label}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 text-sm tabular-nums">
                          <span className="font-bold text-foreground">
                            {item.count}
                          </span>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                            {pct}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Dernières demandes */}
        <Card className="rounded-2xl border border-border bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="font-sans">Dernières demandes</CardTitle>
          </CardHeader>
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
                      <td className="py-3 font-bold whitespace-nowrap">
                        {r.referenceNumber}
                      </td>
                      <td className="py-3">
                        {r.student.firstName} {r.student.lastName}
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${STATUS_BADGE[r.status].className}`}
                        >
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
