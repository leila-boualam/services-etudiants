import { useMemo, useState } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { RequestsTable } from "@/components/admin/RequestsTable";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  DocumentType,
  documentTypeLabels,
  RequestStatus,
  statusLabels,
} from "@/types";
import { Search, Filter, RotateCcw } from "lucide-react";

// Only document types, exclude reclamation
const allDocumentTypes: Exclude<DocumentType, "reclamation">[] = [
  "attestation_scolarite",
  "attestation_reussite",
  "releve_notes",
  "convention_stage",
];

export default function AdminHistorique() {
  const { requests, currentAdmin } = useApp();
  const [searchTerm, setSearchTerm] = useState("");
  const [documentTypeFilter, setDocumentTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<
    "ALL" | "SCOLARITE" | "CONVENTION_STAGE"
  >("ALL");

  const availableDocumentTypes = useMemo(() => {
    if (currentAdmin?.role !== "AGENT") return allDocumentTypes;
    return currentAdmin.serviceCode === "CONVENTION_STAGE"
      ? (["convention_stage"] as Exclude<DocumentType, "reclamation">[])
      : ([
          "attestation_scolarite",
          "attestation_reussite",
          "releve_notes",
        ] as Exclude<DocumentType, "reclamation">[]);
  }, [currentAdmin]);

  // Filter out reclamation from requests and only show accepted and rejected requests in history, sorted by date (newest first)
  const processedRequests = requests
    .filter(
      (r) =>
        r.documentType !== "reclamation" &&
        (r.status === "accepted" || r.status === "rejected"),
    )
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const serviceFilteredRequests = processedRequests.filter((request) => {
    if (currentAdmin?.role !== "ADMIN" || serviceFilter === "ALL") return true;
    return serviceFilter === "CONVENTION_STAGE"
      ? request.serviceCode === "CONVENTION_STAGE" ||
          request.documentType === "convention_stage"
      : request.serviceCode === "SCOLARITE" ||
          request.documentType !== "convention_stage";
  });

  const filteredRequests = serviceFilteredRequests.filter((request) => {
    const matchesSearch =
      request.student.firstName
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      request.student.lastName
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      request.student.apogee.includes(searchTerm) ||
      request.referenceNumber.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesType =
      documentTypeFilter === "all" ||
      request.documentType === documentTypeFilter;

    const matchesStatus =
      statusFilter === "all" || request.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  const resetFilters = () => {
    setSearchTerm("");
    setDocumentTypeFilter("all");
    setStatusFilter("all");
    setServiceFilter("ALL");
  };

  const hasActiveFilters =
    searchTerm ||
    documentTypeFilter !== "all" ||
    statusFilter !== "all" ||
    serviceFilter !== "ALL";

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <section className="relative overflow-hidden rounded-3xl border border-[#dbe5f3] bg-white px-6 py-7 text-[#0d0f17] shadow-sm sm:px-8 sm:py-8">
          <div className="pointer-events-none absolute inset-0 opacity-[0.10] [background-image:radial-gradient(#1554e9_1px,transparent_1px)] [background-size:24px_24px]" />
          <div className="relative max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#c9d8f5] bg-[#f4f7ff] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#1554e9]">
              <Filter className="h-4 w-4" />
              Historique des demandes
            </div>
            <h1 className="font-sans text-3xl font-bold tracking-tight text-[#0d0f17] sm:text-4xl">
              Historique
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#64748b] sm:text-base">
              Consultez l'historique complet des demandes traitées
            </p>
          </div>
        </section>

        {/* Filters */}
        <Card className="border-[#dbe5f3] bg-white shadow-elegant">
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {currentAdmin?.role === "ADMIN" && (
                <div className="space-y-2">
                  <Label>Service</Label>
                  <Select
                    value={serviceFilter}
                    onValueChange={(value) =>
                      setServiceFilter(value as typeof serviceFilter)
                    }
                  >
                    <SelectTrigger className="border-[#dbe5f3] bg-white">
                      <SelectValue placeholder="Tous les services" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover z-50">
                      <SelectItem value="ALL">Tous les services</SelectItem>
                      <SelectItem value="SCOLARITE">
                        Service Scolarité
                      </SelectItem>
                      <SelectItem value="CONVENTION_STAGE">
                        Service des Stages
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label>Recherche</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Nom, Apogée, référence..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="border-[#dbe5f3] bg-white pl-10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Type de document</Label>
                <Select
                  value={documentTypeFilter}
                  onValueChange={setDocumentTypeFilter}
                >
                  <SelectTrigger className="border-[#dbe5f3] bg-white">
                    <SelectValue placeholder="Tous les types" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="all">Tous les types</SelectItem>
                    {availableDocumentTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {documentTypeLabels[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Statut</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="border-[#dbe5f3] bg-white">
                    <SelectValue placeholder="Tous les statuts" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="all">Tous les statuts</SelectItem>
                    <SelectItem value="accepted">
                      {statusLabels.accepted}
                    </SelectItem>
                    <SelectItem value="rejected">
                      {statusLabels.rejected}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-end">
                <Button
                  variant="outline"
                  onClick={resetFilters}
                  disabled={!hasActiveFilters}
                  className="w-full gap-2 border-[#1554e9] bg-white text-[#1554e9] shadow-none hover:bg-[#eff5ff]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Réinitialiser
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <Card className="border-[#dbe5f3] bg-white shadow-elegant">
          <CardHeader>
            <CardTitle className="font-sans text-[#0d0f17]">
              Demandes traitées
            </CardTitle>
            <CardDescription className="text-[#64748b]">
              {filteredRequests.length} résultat(s) sur{" "}
              {serviceFilteredRequests.length} demandes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RequestsTable
              requests={filteredRequests}
              showActions={false}
              historyMode={true}
              enablePagination={true}
              itemsPerPage={6}
            />
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
