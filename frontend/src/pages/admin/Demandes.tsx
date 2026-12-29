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
  const { requests, allRequests, currentAdmin, services, adminServiceFilter, setAdminServiceFilter } = useApp();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | Exclude<DocumentType, "reclamation">>("all");
  const [stageTypeFilter, setStageTypeFilter] = useState<"all" | StageType>("all");

  const isAdmin = currentAdmin?.role === "ADMIN";
  // Périmètre des types de documents selon l'acteur
  const availableDocumentTypes = useMemo(() => {
    if (currentAdmin?.role === "AGENT") {
      return currentAdmin.documentTypes ?? [];
    }
    if (isAdmin) {
      if (adminServiceFilter !== "ALL") {
        return services.find((service) => service.code === adminServiceFilter)?.documentTypes ?? [];
      }
    }
    return allDocumentTypes;
  }, [currentAdmin, isAdmin, adminServiceFilter, services]);

  const effectiveActiveTab =
    activeTab !== "all" && !availableDocumentTypes.includes(activeTab) ? "all" : activeTab;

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
    return Object.fromEntries(
      services.map((service) => [
        service.code,
        base.filter((request) => request.serviceCode === service.code).length,
      ]),
    ) as Record<string, number>;
  }, [allRequests, requests, services]);
  const globalPendingCount = Object.values(globalStats).reduce((sum, count) => sum + count, 0);

  const showStageTypeFilters =
    (availableDocumentTypes.length === 1 && availableDocumentTypes[0] === "convention_stage") ||
    effectiveActiveTab === "convention_stage";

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
      <div className="-mt-6 space-y-6">
        {/* Conteneur principal structuré */}
        <div className="overflow-hidden bg-transparent">
          {/* Barre d'outils supérieure */}
          <div className="flex flex-col gap-4 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-sans text-lg font-bold tracking-tight text-foreground dark:text-foreground">
                    {effectiveActiveTab === "all"
                      ? "File des demandes"
                      : documentTypeLabels[effectiveActiveTab]}
                  </h2>
                  <Badge
                    variant="secondary"
                    className="rounded-full bg-blue-600/10 px-2.5 py-0.5 text-xs font-semibold text-blue-600 tabular-nums dark:bg-primary/15 dark:text-primary"
                  >
                    {filteredRequests.length}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {isAdmin
                    ? "Consultation en lecture seule, conformément à RG16."
                    : showStageTypeFilters
                    ? "Sélectionnez une convention pour contrôler les critères et statuer."
                    : "Sélectionnez une demande pour vérifier les critères et générer le document."}
                </p>
              </div>
            </div>

            {/* Recherche et filtres */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-64 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Nom, Apogée, référence..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-9 rounded-full border-slate-200 bg-slate-50/70 pl-9 pr-4 text-sm text-slate-700 placeholder:text-muted-foreground focus-visible:ring-blue-500/30 dark:border-border dark:bg-background dark:text-foreground"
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

          {/* Sélecteur de service pour l'administrateur (supervision) */}
          {isAdmin && (
            <div className="border-t py-4">
              <div className="min-w-0 space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Service</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAdminServiceFilter("ALL");
                    setStageTypeFilter("all");
                  }}
                  className={cn(
                    "flex items-center gap-2 h-10 rounded-lg border px-3 text-sm font-medium transition-colors",
                    adminServiceFilter === "ALL"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                  )}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Tous les services ({globalPendingCount})
                </button>
                {services.map((service) => (
                  <button
                    key={service.id_service}
                    type="button"
                    onClick={() => {
                      setAdminServiceFilter(service.code);
                      setStageTypeFilter("all");
                    }}
                    className={cn(
                      "flex items-center gap-2 h-10 rounded-lg border px-3 text-sm font-medium transition-colors",
                      adminServiceFilter === service.code
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                    )}
                  >
                    <Building2 className="h-4 w-4" />
                    {service.nom_service} ({globalStats[service.code] ?? 0})
                  </button>
                ))}
              </div>
              </div>
            </div>
          )}

          {/* Barre de segmentation par type de document ou type de stage */}
          <div className="flex flex-wrap items-center gap-2 border-y border-slate-200/70 bg-muted/40 py-3 dark:border-border dark:bg-muted/30">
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
                      ? "border-blue-600 bg-blue-600 text-white shadow-sm dark:border-primary dark:bg-primary dark:text-primary-foreground"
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
                          ? "border-blue-600 bg-blue-600 text-white shadow-sm dark:border-primary dark:bg-primary dark:text-primary-foreground"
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
                      ? "border-blue-600 bg-blue-600 text-white shadow-sm dark:border-primary dark:bg-primary dark:text-primary-foreground"
                      : "border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 dark:border-border dark:bg-card dark:text-muted-foreground"
                  )}
                >
                  <span>Tous</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                      stageTypeFilter === "all"
                        ? "bg-white/20 text-white dark:bg-primary-foreground/10 dark:text-primary-foreground"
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
                          ? "border-blue-600 bg-blue-600 text-white shadow-sm dark:border-primary dark:bg-primary dark:text-primary-foreground"
                          : "border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 dark:border-border dark:bg-card dark:text-muted-foreground"
                      )}
                    >
                      <span>{st}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                          active
                            ? "bg-white/20 text-white dark:bg-primary-foreground/10 dark:text-primary-foreground"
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
          <div>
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
