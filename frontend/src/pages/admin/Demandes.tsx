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
        title: "Supervision Générale des Demandes",
        subtitle: "L'administrateur supervise l'ensemble des demandes des deux services (Scolarité et Stages).",
        badge: "Superviseur (Vue Globale)",
      };
    }
    if (currentAdmin?.serviceCode === "CONVENTION_STAGE") {
      return {
        title: "Espace Traitement — Service des Stages",
        subtitle: "Traitement exclusif des conventions de stage (Initiation, PFA, Technique, PFE).",
        badge: "Service des Stages",
      };
    }
    return {
      title: "Espace Traitement — Service Scolarité",
      subtitle: "Traitement des attestations d'inscription, attestations de réussite et relevés de notes.",
      badge: "Service Scolarité",
    };
  }, [currentAdmin]);

  // Filter out reclamation and only show pending requests, sorted by date (newest first)
  const pendingDocumentRequests = requests
    .filter((r) => r.documentType !== "reclamation" && r.status === "pending")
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
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="font-display text-3xl font-bold text-foreground">{roleContext.title}</h1>
              <Badge variant="secondary" className="text-xs">
                {roleContext.badge}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              {roleContext.subtitle}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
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
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg border border-border px-4 py-2"
            >
              <FileText className="mr-2 h-4 w-4" />
              Toutes les demandes ({pendingDocumentRequests.length})
            </TabsTrigger>
            {availableDocumentTypes.map((type) => {
              const Icon = typeIcons[type];
              const count = pendingDocumentRequests.filter((r) => r.documentType === type).length;
              return (
                <TabsTrigger
                  key={type}
                  value={type}
                  className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-lg border border-border px-4 py-2"
                >
                  <Icon className="mr-2 h-4 w-4" />
                  {documentTypeLabels[type]} ({count})
                </TabsTrigger>
              );
            })}
          </TabsList>

          <TabsContent value={activeTab} className="mt-6">
            <Card className="shadow-elegant">
              <CardHeader>
                <CardTitle className="font-display">
                  {activeTab === "all"
                    ? `Toutes les demandes en attente (${filteredRequests.length})`
                    : `${documentTypeLabels[activeTab]} en attente (${filteredRequests.length})`}
                </CardTitle>
                <CardDescription>
                  {currentAdmin?.role === "ADMIN"
                    ? "Vue de supervision générale — Vous pouvez contrôler et superviser les demandes des deux services."
                    : currentAdmin?.serviceCode === "CONVENTION_STAGE"
                    ? "Périmètre exclusif : Service des Stages. Contrôlez les critères de stage et prenez une décision."
                    : "Périmètre exclusif : Service Scolarité. Contrôlez les critères pédagogiques et prenez une décision."}
                </CardDescription>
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
