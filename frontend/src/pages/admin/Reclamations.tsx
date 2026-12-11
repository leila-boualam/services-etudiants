import { useState, useMemo } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ComplaintsTable } from "@/components/admin/ComplaintsTable";
import { KpiWaveCard } from "@/components/admin/KpiWaveCard";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MessageSquare,
  Clock,
  CheckCircle,
  Building2,
  GraduationCap,
  LayoutDashboard,
  Search,
} from "lucide-react";
import { ComplaintNature, complaintNatureLabels } from "@/types";
import { cn } from "@/lib/utils";

export default function AdminReclamations() {
  const {
    complaints,
    allComplaints,
    currentAdmin,
    adminServiceFilter,
    setAdminServiceFilter,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState("");
  const [natureFilter, setNatureFilter] = useState<"all" | ComplaintNature>(
    "all",
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "resolved"
  >("all");

  const isAdmin = currentAdmin?.role === "ADMIN";
  const isStage = currentAdmin?.serviceCode === "CONVENTION_STAGE";

  // Stats computed on the visible (filtered) complaints
  const stats = {
    total: complaints.length,
    pending: complaints.filter((c) => c.status === "pending").length,
    resolved: complaints.filter((c) => c.status === "resolved").length,
  };

  const statCards = [
    {
      id: "total",
      title: "Total réclamations",
      value: stats.total,
      icon: <MessageSquare className="h-5 w-5" />,
      cardClass:
        "bg-white/95 border-slate-200/80 dark:bg-card dark:border-border",
      iconCircleClass:
        "bg-[#e6efff] text-[#2563eb] dark:bg-blue-500/20 dark:text-blue-400",
      waveFrom: "#2563eb",
      waveTo: "#93c5fd",
    },
    {
      id: "pending",
      title: "En attente",
      value: stats.pending,
      icon: <Clock className="h-5 w-5" />,
      cardClass:
        "bg-gradient-to-br from-[#fffcf5] to-[#fef7e6] border-[#fde68a]/70 dark:bg-none dark:bg-card dark:border-border",
      iconCircleClass:
        "bg-[#fef3c7] text-[#d97706] dark:bg-amber-500/20 dark:text-amber-400",
      waveFrom: "#f59e0b",
      waveTo: "#fcd34d",
    },
    {
      id: "resolved",
      title: "Résolues",
      value: stats.resolved,
      icon: <CheckCircle className="h-5 w-5" />,
      cardClass:
        "bg-white/95 border-slate-200/80 dark:bg-card dark:border-border",
      iconCircleClass: "bg-[#10b981] text-white",
      waveFrom: "#059669",
      waveTo: "#6ee7b7",
    },
  ];

  // Admin-level global stats (all complaints, unfiltered)
  const globalStats = {
    scolarite: (allComplaints ?? complaints).filter(
      (c) => c.documentType !== "convention_stage",
    ).length,
    stage: (allComplaints ?? complaints).filter(
      (c) => c.documentType === "convention_stage",
    ).length,
  };

  const filteredComplaints = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return complaints
      .filter((c) => {
        const matchesStatus =
          statusFilter === "all" || c.status === statusFilter;
        const complaintNature = c.nature || "Retard";
        const matchesNature =
          natureFilter === "all" || complaintNature === natureFilter;
        const matchesSearch =
          !query ||
          c.referenceNumber.toLowerCase().includes(query) ||
          c.studentEmail.toLowerCase().includes(query) ||
          c.subject.toLowerCase().includes(query) ||
          complaintNature.toLowerCase().includes(query) ||
          (c.apogee && c.apogee.toLowerCase().includes(query)) ||
          (c.relatedRequestNumber &&
            c.relatedRequestNumber.toLowerCase().includes(query));

        return matchesStatus && matchesNature && matchesSearch;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }, [complaints, searchTerm, natureFilter, statusFilter]);

  // Page title/subtitle based on role
  const pageTitle = isAdmin
    ? "Réclamations — Supervision globale"
    : isStage
      ? "Réclamations — Service des Stages"
      : "Réclamations — Service Scolarité";

  const pageSubtitle = isAdmin
    ? "Vue d'ensemble de toutes les réclamations (les deux services)"
    : isStage
      ? "Réclamations relatives aux conventions de stage"
      : "Réclamations relatives aux attestations et relevés de notes";

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">
            {pageTitle}
          </h1>
          <p className="text-muted-foreground">{pageSubtitle}</p>
        </div>

        {/* Admin: service filter selector */}
        {isAdmin && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">
              Filtrer par service :
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setAdminServiceFilter("ALL")}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors",
                  adminServiceFilter === "ALL"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-muted/50",
                )}
              >
                <LayoutDashboard className="h-4 w-4" />
                Tous les services ({globalStats.scolarite + globalStats.stage})
              </button>
              <button
                onClick={() => setAdminServiceFilter("SCOLARITE")}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors",
                  adminServiceFilter === "SCOLARITE"
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-background text-muted-foreground border-border hover:bg-muted/50",
                )}
              >
                <GraduationCap className="h-4 w-4" />
                Scolarité ({globalStats.scolarite})
              </button>
              <button
                onClick={() => setAdminServiceFilter("CONVENTION_STAGE")}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors",
                  adminServiceFilter === "CONVENTION_STAGE"
                    ? "bg-purple-600 text-white border-purple-600"
                    : "bg-background text-muted-foreground border-border hover:bg-muted/50",
                )}
              >
                <Building2 className="h-4 w-4" />
                Stages ({globalStats.stage})
              </button>
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          {statCards.map((card) => (
            <KpiWaveCard
              key={card.id}
              {...card}
              id={`reclamations-${card.id}`}
            />
          ))}
        </div>

        {/* Main Complaints Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-[0_8px_30px_rgb(15,41,74,0.06)] dark:border-border dark:bg-card">
          {/* Toolbar Header */}
          <div className="flex flex-col gap-3 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0f294a] text-white shadow-sm">
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <rect
                    x="3"
                    y="4.5"
                    width="4"
                    height="2"
                    rx="1"
                    fill="currentColor"
                  />
                  <rect
                    x="9"
                    y="4.5"
                    width="8"
                    height="2"
                    rx="1"
                    fill="currentColor"
                    opacity="0.85"
                  />
                  <rect
                    x="3"
                    y="9"
                    width="8"
                    height="2"
                    rx="1"
                    fill="currentColor"
                    opacity="0.85"
                  />
                  <rect
                    x="13"
                    y="9"
                    width="4"
                    height="2"
                    rx="1"
                    fill="currentColor"
                  />
                  <rect
                    x="3"
                    y="13.5"
                    width="5"
                    height="2"
                    rx="1"
                    fill="currentColor"
                  />
                  <rect
                    x="10"
                    y="13.5"
                    width="7"
                    height="2"
                    rx="1"
                    fill="currentColor"
                    opacity="0.85"
                  />
                </svg>
              </div>
              <h2 className="font-sans text-lg font-bold tracking-tight text-[#0f294a] dark:text-foreground">
                Toutes les réclamations
              </h2>
            </div>

            {/* Search + Nature + Status Filters */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-64 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Rechercher une réclamation..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-9 rounded-full border-slate-200 bg-slate-50/70 pl-9 pr-4 text-sm text-slate-700 placeholder:text-slate-400 focus-visible:ring-blue-500/30 dark:border-border dark:bg-background dark:text-foreground"
                />
              </div>

              <Select
                value={natureFilter}
                onValueChange={(value) =>
                  setNatureFilter(value as "all" | ComplaintNature)
                }
              >
                <SelectTrigger className="h-9 w-auto min-w-[165px] gap-2 rounded-full border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-none hover:bg-slate-50 dark:border-border dark:bg-background dark:text-foreground">
                  <SelectValue placeholder="Toutes les natures" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les natures</SelectItem>
                  {(
                    Object.keys(complaintNatureLabels) as ComplaintNature[]
                  ).map((nature) => (
                    <SelectItem key={nature} value={nature}>
                      {complaintNatureLabels[nature]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(value) =>
                  setStatusFilter(value as "all" | "pending" | "resolved")
                }
              >
                <SelectTrigger className="h-9 w-auto min-w-[155px] gap-2 rounded-full border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-none hover:bg-slate-50 dark:border-border dark:bg-background dark:text-foreground">
                  <SelectValue placeholder="Tous les statuts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les statuts</SelectItem>
                  <SelectItem value="pending">Ouverte</SelectItem>
                  <SelectItem value="resolved">Clôturée</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Complaints Table */}
          <ComplaintsTable
            complaints={filteredComplaints}
            enablePagination={true}
            itemsPerPage={6}
          />
        </div>
      </div>
    </AdminLayout>
  );
}
