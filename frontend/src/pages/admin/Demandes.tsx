import { useState, useMemo } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { RequestsTable } from "@/components/admin/RequestsTable";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DocumentType, StageType, documentTypeLabels } from "@/types";
import { cn } from "@/lib/utils";
import {
  Search,
  FileText,
  GraduationCap,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  LayoutDashboard,
  RotateCcw,
} from "lucide-react";

const allDocumentTypes: Exclude<DocumentType, "reclamation">[] = [
  "attestation_scolarite",
  "attestation_reussite",
  "releve_notes",
  "convention_stage",
];

const stageTypes: StageType[] = ["Initiation", "Technique", "PFA", "PFE"];

const typeIcons: Record<Exclude<DocumentType, "reclamation">, React.ElementType> = {
  attestation_scolarite: GraduationCap,
  attestation_reussite: Award,
  releve_notes: BookOpen,
  convention_stage: Briefcase,
};

export default function AdminDemandes() {
  const { requests, allRequests, currentAdmin, adminServiceFilter, setAdminServiceFilter } = useApp();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | Exclude<DocumentType, "reclamation">>("all");
  const [stageTypeFilter, setStageTypeFilter] = useState<"all" | StageType>("all");

  const isAdmin = currentAdmin?.role === "ADMIN";
  const isStageService = currentAdmin?.serviceCode === "CONVENTION_STAGE";

  // Périmètre des types de documents selon l'acteur
  const availableDocumentTypes = useMemo(() => {
    if (currentAdmin?.role === "AGENT") {
      if (currentAdmin.serviceCode === "CONVENTION_STAGE") {
        return ["convention_stage"] as Exclude<DocumentType, "reclamation">[];
      }
      if (currentAdmin.serviceCode === "SCOLARITE") {
        return ["attestation_scolarite", "attestation_reussite", "releve_notes"] as Exclude<DocumentType, "reclamation">[];
      }
    }
    if (isAdmin) {
      if (adminServiceFilter === "CONVENTION_STAGE") {
        return ["convention_stage"] as Exclude<DocumentType, "reclamation">[];
      }
      if (adminServiceFilter === "SCOLARITE") {
        return ["attestation_scolarite", "attestation_reussite", "releve_notes"] as Exclude<DocumentType, "reclamation">[];
      }
    }
    return allDocumentTypes;
  }, [currentAdmin, isAdmin, adminServiceFilter]);

  const effectiveActiveTab =
    activeTab !== "all" && !availableDocumentTypes.includes(activeTab) ? "all" : activeTab;

  // En-tête contextualisé par acteur
  const roleContext = useMemo(() => {
    if (isAdmin) {
      return {
        title: "Supervision des demandes",
        subtitle: "Vue globale en lecture seule des services Scolarité et Stages.",
        badge: "Superviseur",
      };
    }
    if (isStageService) {
      return {
        title: "Demandes — Service des Stages",
        subtitle: "Instruction et validation des conventions de stage : Initiation, Technique, PFA et PFE.",
        badge: "Service des Stages",
      };
    }
    return {
      title: "Demandes — Service Scolarité",
      subtitle: "Instruction et validation des attestations et des relevés de notes.",
      badge: "Service Scolarité",
    };
  }, [isAdmin, isStageService]);

  // La file des demandes ne contient que les dossiers qui restent à traiter.
  const scopedDocumentRequests = useMemo(
    () =>
      requests
        .filter((r) => r.documentType !== "reclamation" && r.status === "pending")
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    [requests]
  );

  // Compteurs globaux pour la barre de supervision Admin
  const globalStats = useMemo(() => {
    const base = (allRequests ?? requests).filter(
      (r) => r.documentType !== "reclamation" && r.status === "pending",
    );
    return {
      scolarite: base.filter((r) => r.serviceCode === "SCOLARITE" || r.documentType !== "convention_stage").length,
      stage: base.filter((r) => r.serviceCode === "CONVENTION_STAGE" || r.documentType === "convention_stage").length,
    };
  }, [allRequests, requests]);

  const showStageTypeFilters = isStageService || effectiveActiveTab === "convention_stage" || (isAdmin && adminServiceFilter === "CONVENTION_STAGE");

  const filteredRequests = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return scopedDocumentRequests.filter((request) => {
      const matchesSearch =
        !query ||
        request.student.firstName.toLowerCase().includes(query) ||
        request.student.lastName.toLowerCase().includes(query) ||
        `${request.student.firstName} ${request.student.lastName}`.toLowerCase().includes(query) ||
        request.student.apogee.toLowerCase().includes(query) ||
        request.referenceNumber.toLowerCase().includes(query);

      const matchesType = effectiveActiveTab === "all" || request.documentType === effectiveActiveTab;
      const matchesStageType =
        !showStageTypeFilters ||
        stageTypeFilter === "all" ||
        request.stageType === stageTypeFilter;

      return matchesSearch && matchesType && matchesStageType;
    });
  }, [scopedDocumentRequests, searchTerm, effectiveActiveTab, showStageTypeFilters, stageTypeFilter]);

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    effectiveActiveTab !== "all" ||
    (showStageTypeFilters && stageTypeFilter !== "all");

  const resetFilters = () => {
    setSearchTerm("");
    setActiveTab("all");
    setStageTypeFilter("all");
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* En-tête contextualisé par acteur */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl font-bold text-foreground">
                {roleContext.title}
              </h1>
              <Badge variant="secondary" className="rounded-full px-3 py-0.5 text-xs font-semibold">
                {roleContext.badge}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
              {roleContext.subtitle}
            </p>
          </div>
        </div>

        {/* Sélecteur de service pour l'administrateur (supervision) */}
        {isAdmin && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Filtrer par service :</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setAdminServiceFilter("ALL");
                  setStageTypeFilter("all");
                }}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors",
                  adminServiceFilter === "ALL"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                )}
              >
                <LayoutDashboard className="h-4 w-4" />
                Tous les services ({globalStats.scolarite + globalStats.stage})
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminServiceFilter("SCOLARITE");
                  setStageTypeFilter("all");
                }}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors",
                  adminServiceFilter === "SCOLARITE"
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                )}
              >
                <GraduationCap className="h-4 w-4" />
                Scolarité ({globalStats.scolarite})
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminServiceFilter("CONVENTION_STAGE");
                  setStageTypeFilter("all");
                }}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors",
                  adminServiceFilter === "CONVENTION_STAGE"
                    ? "border-purple-600 bg-purple-600 text-white"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                )}
              >
                <Building2 className="h-4 w-4" />
                Stages ({globalStats.stage})
              </button>
            </div>
          </div>
        )}

        {/* Conteneur principal structuré */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-[0_8px_30px_rgb(15,41,74,0.06)] dark:border-border dark:bg-card">
          {/* Barre d'outils supérieure */}
          <div className="flex flex-col gap-4 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0f294a] text-white shadow-sm">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-sans text-lg font-bold tracking-tight text-[#0f294a] dark:text-foreground">
                    {effectiveActiveTab === "all"
                      ? "File des demandes"
                      : documentTypeLabels[effectiveActiveTab]}
                  </h2>
                  <Badge
                    variant="secondary"
                    className="rounded-full bg-[#edf3fc] px-2.5 py-0.5 text-xs font-semibold text-[#1e40af] tabular-nums dark:bg-primary/15 dark:text-primary"
                  >
                    {filteredRequests.length}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {isAdmin
                    ? "Consultation en lecture seule, conformément à RG16."
                    : isStageService
                    ? "Sélectionnez une convention pour contrôler les critères et statuer."
                    : "Sélectionnez une demande pour vérifier les critères et générer le document."}
                </p>
              </div>
            </div>

            {/* Recherche et filtres */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-64 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Nom, Apogée, référence..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-9 rounded-full border-slate-200 bg-slate-50/70 pl-9 pr-4 text-sm text-slate-700 placeholder:text-slate-400 focus-visible:ring-blue-500/30 dark:border-border dark:bg-background dark:text-foreground"
                />
              </div>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-9 gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Réinitialiser
                </Button>
              )}
            </div>
          </div>

          {/* Barre de segmentation par type de document ou type de stage */}
          <div className="flex flex-wrap items-center gap-2 border-y border-slate-200/70 bg-[#f6f9fe] px-6 py-3 dark:border-border dark:bg-muted/30">
            {availableDocumentTypes.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("all");
                    setStageTypeFilter("all");
                  }}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                    effectiveActiveTab === "all"
                      ? "border-[#0f294a] bg-[#0f294a] text-white shadow-sm dark:border-primary dark:bg-primary dark:text-primary-foreground"
                      : "border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-border dark:bg-card dark:text-muted-foreground dark:hover:text-foreground"
                  )}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Toutes</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                      effectiveActiveTab === "all"
                        ? "bg-white/20 text-white dark:bg-primary-foreground/20 dark:text-primary-foreground"
                        : "bg-slate-100 text-slate-700 dark:bg-muted dark:text-muted-foreground"
                    )}
                  >
                    {scopedDocumentRequests.length}
                  </span>
                </button>
                {availableDocumentTypes.map((type) => {
                  const Icon = typeIcons[type];
                  const count = scopedDocumentRequests.filter((r) => r.documentType === type).length;
                  const active = effectiveActiveTab === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setActiveTab(type);
                        if (type !== "convention_stage") setStageTypeFilter("all");
                      }}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                        active
                          ? "border-[#0f294a] bg-[#0f294a] text-white shadow-sm dark:border-primary dark:bg-primary dark:text-primary-foreground"
                          : "border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-border dark:bg-card dark:text-muted-foreground dark:hover:text-foreground"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{documentTypeLabels[type]}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                          active
                            ? "bg-white/20 text-white dark:bg-primary-foreground/20 dark:text-primary-foreground"
                            : "bg-slate-100 text-slate-700 dark:bg-muted dark:text-muted-foreground"
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </>
            ) : (
              <>
                <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Type de stage :
                </span>
                <button
                  type="button"
                  onClick={() => setStageTypeFilter("all")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                    stageTypeFilter === "all"
                      ? "border-[#0f294a] bg-[#0f294a] text-white shadow-sm dark:border-primary dark:bg-primary dark:text-primary-foreground"
                      : "border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 dark:border-border dark:bg-card dark:text-muted-foreground"
                  )}
                >
                  <span>Tous</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                      stageTypeFilter === "all"
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-700 dark:bg-muted dark:text-muted-foreground"
                    )}
                  >
                    {scopedDocumentRequests.length}
                  </span>
                </button>
                {stageTypes.map((st) => {
                  const count = scopedDocumentRequests.filter((r) => r.stageType === st).length;
                  const active = stageTypeFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStageTypeFilter(st)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                        active
                          ? "border-[#0f294a] bg-[#0f294a] text-white shadow-sm dark:border-primary dark:bg-primary dark:text-primary-foreground"
                          : "border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 dark:border-border dark:bg-card dark:text-muted-foreground"
                      )}
                    >
                      <span>{st}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                          active
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 text-slate-700 dark:bg-muted dark:text-muted-foreground"
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </div>

          {/* Espace maître-détail de traitement */}
          <div className="p-4 sm:p-6">
            <RequestsTable
              requests={filteredRequests}
              mode="list"
              showActions={true}
              enablePagination={true}
              itemsPerPage={6}
            />
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
