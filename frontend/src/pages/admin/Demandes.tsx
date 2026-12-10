import { useState, useMemo } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { RequestsTable } from "@/components/admin/RequestsTable";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DocumentType, documentTypeLabels } from "@/types";
import { Search, FileText, GraduationCap, Award, BookOpen, Briefcase, Building2, ShieldCheck } from "lucide-react";

const allDocumentTypes: Exclude<DocumentType, "reclamation">[] = [
  "attestation_scolarite",
  "attestation_reussite",
  "releve_notes",
  "convention_stage"
];

const typeIcons: Record<Exclude<DocumentType, "reclamation">, React.ElementType> = {
  attestation_scolarite: GraduationCap,
  attestation_reussite: Award,
  releve_notes: BookOpen,
  convention_stage: Briefcase,
};

export default function AdminDemandes() {
  const { requests, currentAdmin, adminServiceFilter, setAdminServiceFilter } = useApp();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | Exclude<DocumentType, "reclamation">>("all");

  // Définition des types de documents selon le périmètre strict de l'acteur (Rapport de Conception)
  const availableDocumentTypes = useMemo(() => {
    if (currentAdmin?.role === "AGENT") {
      if (currentAdmin.serviceCode === "CONVENTION_STAGE") {
        return ["convention_stage"] as Exclude<DocumentType, "reclamation">[];
      }
      if (currentAdmin.serviceCode === "SCOLARITE") {
        return ["attestation_scolarite", "attestation_reussite", "releve_notes"] as Exclude<DocumentType, "reclamation">[];
      }
    }
    return allDocumentTypes;
  }, [currentAdmin]);

  // Titre et sous-titre contextualisés
  const roleContext = useMemo(() => {
    if (currentAdmin?.role === "ADMIN") {
      return {
        title: "Supervision des demandes",
        subtitle: "Vue globale en lecture seule des services Scolarité et Stages.",
        badge: "Superviseur",
      };
    }
    if (currentAdmin?.serviceCode === "CONVENTION_STAGE") {
      return {
        title: "Traitement des demandes de stage",
        subtitle: "Gestion des conventions de stage : Initiation, Technique, PFA et PFE.",
        badge: "Service des Stages",
      };
    }
    return {
      title: "Traitement des demandes",
      subtitle: "Gestion des attestations et des relevés de notes.",
      badge: "Service Scolarité",
    };
  }, [currentAdmin]);

  // Toutes les demandes sont visibles afin de permettre le suivi et la réouverture motivée.
  const pendingDocumentRequests = requests
    .filter((r) => r.documentType !== "reclamation")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const filteredRequests = pendingDocumentRequests.filter((request) => {
    const matchesSearch =
      request.student.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.student.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.student.apogee.includes(searchTerm) ||
      request.referenceNumber.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesType = activeTab === "all" || request.documentType === activeTab;

    return matchesSearch && matchesType;
  });

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header contextualisé par acteur */}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="min-w-0 break-words font-display text-3xl font-bold leading-tight text-foreground">
                {roleContext.title}
              </h1>
              <Badge variant="secondary" className="shrink-0 text-xs">
                {roleContext.badge}
              </Badge>
            </div>
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {roleContext.subtitle}
            </p>
          </div>

          <div className="relative w-full shrink-0 xl:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher par nom, Apogée, réf..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Sélecteur de service pour l'administrateur (supervision) */}
        {currentAdmin?.role === "ADMIN" && (
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Building2 className="h-4 w-4 text-primary" />
                <span>Filtrer la supervision par service :</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setAdminServiceFilter("ALL")}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                    adminServiceFilter === "ALL"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-background hover:bg-muted text-muted-foreground"
                  }`}
                >
                  Tous les services ({requests.length})
                </button>
                <button
                  onClick={() => setAdminServiceFilter("SCOLARITE")}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                    adminServiceFilter === "SCOLARITE"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-background hover:bg-muted text-muted-foreground"
                  }`}
                >
                  🏫 Service Scolarité
                </button>
                <button
                  onClick={() => setAdminServiceFilter("CONVENTION_STAGE")}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                    adminServiceFilter === "CONVENTION_STAGE"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-background hover:bg-muted text-muted-foreground"
                  }`}
                >
                  💼 Service des Stages
                </button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabs by document type (adaptés au périmètre strict de l'acteur) */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
          <TabsList className="flex-wrap h-auto gap-2 bg-transparent p-0">
            <TabsTrigger
              value="all"
              className="rounded-lg border border-border px-4 py-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              <FileText className="mr-2 h-4 w-4" />
              <span>Toutes les demandes</span>
              <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-foreground/10 px-2 py-0.5 text-xs font-semibold tabular-nums">
                {pendingDocumentRequests.length}
              </span>
            </TabsTrigger>
            {availableDocumentTypes.map((type) => {
              const Icon = typeIcons[type];
              const count = pendingDocumentRequests.filter((r) => r.documentType === type).length;
              return (
                <TabsTrigger
                  key={type}
                  value={type}
                  className="rounded-lg border border-border px-4 py-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                >
                  <Icon className="mr-2 h-4 w-4" />
                  <span>{documentTypeLabels[type]}</span>
                  <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-foreground/10 px-2 py-0.5 text-xs font-semibold tabular-nums">
                    {count}
                  </span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          <TabsContent value={activeTab} className="mt-6">
            <Card className="shadow-elegant">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-3">
                  <CardTitle className="font-display">
                    {activeTab === "all" ? "Toutes les demandes" : documentTypeLabels[activeTab]}
                  </CardTitle>
                  <Badge variant="secondary">{filteredRequests.length}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Badge variant="outline">
                    {currentAdmin?.role === "ADMIN"
                      ? "Supervision"
                      : currentAdmin?.serviceCode === "CONVENTION_STAGE"
                      ? "Service des Stages"
                      : "Service Scolarité"}
                  </Badge>
                  <CardDescription className="min-w-0 flex-1">
                    {currentAdmin?.role === "ADMIN"
                      ? "Vue générale en lecture seule, conformément à RG16."
                      : currentAdmin?.serviceCode === "CONVENTION_STAGE"
                      ? "Vérifiez les critères de stage avant de prendre une décision."
                      : "Vérifiez les critères pédagogiques avant de prendre une décision."}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <RequestsTable
                  requests={filteredRequests}
                  showActions={true}
                  enablePagination={true}
                  itemsPerPage={6}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}
