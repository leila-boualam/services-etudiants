import { useState, useMemo } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { RequestsTable } from "@/components/admin/RequestsTable";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { DocumentType, documentTypeLabels } from "@/types";
import { FileText, GraduationCap, Award, BookOpen, Briefcase, Building2, ShieldCheck } from "lucide-react";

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
  const isStageAgent =
    currentAdmin?.role === "AGENT" &&
    currentAdmin.serviceCode === "CONVENTION_STAGE";
  const [activeTab, setActiveTab] = useState<
    "all" | Exclude<DocumentType, "reclamation">
  >(isStageAgent ? "convention_stage" : "all");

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

  const filteredRequests = pendingDocumentRequests.filter(
    (request) => activeTab === "all" || request.documentType === activeTab,
  );

  return (
    <AdminLayout>
      <div className="space-y-6">
        <section className="relative overflow-hidden rounded-3xl border border-[#dbe5f3] bg-white px-6 py-7 text-[#0d0f17] shadow-sm sm:px-8 sm:py-8">
          <div className="pointer-events-none absolute inset-0 opacity-[0.10] [background-image:radial-gradient(#1554e9_1px,transparent_1px)] [background-size:24px_24px]" />
          <div className="relative">
            <div className="max-w-3xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#c9d8f5] bg-[#f4f7ff] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#1554e9]">
                <ShieldCheck className="h-4 w-4" />
                {roleContext.badge}
              </div>
              <h1 className="font-sans text-3xl font-bold tracking-tight text-[#0d0f17] sm:text-4xl">
                {roleContext.title}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[#64748b] sm:text-base">
                {roleContext.subtitle}
              </p>
            </div>
          </div>

        </section>

        {/* Sélecteur de service pour l'administrateur (supervision) */}
        {currentAdmin?.role === "ADMIN" && (
          <Card className="border-[#dbe5f3] bg-[#f4f7ff]">
            <CardContent className="py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#0d0f17]">
                <Building2 className="h-4 w-4 text-[#1554e9]" />
                <span>Filtrer la supervision par service :</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setAdminServiceFilter("ALL")}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                    adminServiceFilter === "ALL"
                      ? "bg-[#1554e9] text-white shadow-sm"
                      : "bg-white hover:bg-[#eef4ff] text-[#64748b]"
                  }`}
                >
                  Tous les services ({requests.length})
                </button>
                <button
                  onClick={() => setAdminServiceFilter("SCOLARITE")}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                    adminServiceFilter === "SCOLARITE"
                      ? "bg-[#1554e9] text-white shadow-sm"
                      : "bg-white hover:bg-[#eef4ff] text-[#64748b]"
                  }`}
                >
                  🏫 Service Scolarité
                </button>
                <button
                  onClick={() => setAdminServiceFilter("CONVENTION_STAGE")}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                    adminServiceFilter === "CONVENTION_STAGE"
                      ? "bg-[#1554e9] text-white shadow-sm"
                      : "bg-white hover:bg-[#eef4ff] text-[#64748b]"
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
            {!isStageAgent && (
              <TabsTrigger
                value="all"
                className="rounded-lg border border-[#dbe5f3] bg-white px-4 py-2 text-[#64748b] data-[state=active]:border-[#1554e9] data-[state=active]:bg-[#1554e9] data-[state=active]:text-white"
              >
                <FileText className="mr-2 h-4 w-4" />
                <span>Toutes les demandes</span>
                <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-foreground/10 px-2 py-0.5 text-xs font-semibold tabular-nums">
                  {pendingDocumentRequests.length}
                </span>
              </TabsTrigger>
            )}
            {availableDocumentTypes.map((type) => {
              const Icon = typeIcons[type];
              const count = pendingDocumentRequests.filter((r) => r.documentType === type).length;
              return (
                <TabsTrigger
                  key={type}
                  value={type}
                  className="rounded-lg border border-[#dbe5f3] bg-white px-4 py-2 text-[#64748b] data-[state=active]:border-[#1554e9] data-[state=active]:bg-[#1554e9] data-[state=active]:text-white"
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
            <Card className="border-[#dbe5f3] bg-white shadow-elegant">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-3">
                  <CardTitle className="font-sans text-[#0d0f17]">
                    {activeTab === "all" ? "Toutes les demandes" : documentTypeLabels[activeTab]}
                  </CardTitle>
                  <Badge className="bg-[#eaf1ff] text-[#1554e9]">{filteredRequests.length}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Badge variant="outline" className="border-[#c9d8f5] bg-[#f4f7ff] text-[#1554e9]">
                    {currentAdmin?.role === "ADMIN"
                      ? "Supervision"
                      : currentAdmin?.serviceCode === "CONVENTION_STAGE"
                      ? "Service des Stages"
                      : "Service Scolarité"}
                  </Badge>
                  <CardDescription className="min-w-0 flex-1 text-[#64748b]">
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
