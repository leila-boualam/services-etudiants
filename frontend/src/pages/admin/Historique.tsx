import { useMemo, useState } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { RequestsTable } from "@/components/admin/RequestsTable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DocumentType,
  documentTypeLabels,
  RequestStatus,
  statusLabels,
} from "@/types";

// Only document types, exclude reclamation
const allDocumentTypes: Exclude<DocumentType, "reclamation">[] = [
  "attestation_scolarite",
  "attestation_reussite",
  "releve_notes",
  "convention_stage",
];

export default function AdminHistorique() {
  const { requests, allRequests, currentAdmin } = useApp();
  const isAdmin = currentAdmin?.role === "ADMIN";
  const [agentFilter, setAgentFilter] = useState("all");
  const [documentTypeFilter, setDocumentTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const availableDocumentTypes = useMemo(() => {
    if (currentAdmin?.role !== "AGENT") return allDocumentTypes;
    return currentAdmin.documentTypes ?? [];
  }, [currentAdmin]);

  // Filter out reclamation from requests and only show accepted and rejected requests in history, sorted by date (newest first)
  const processedRequests = (isAdmin ? allRequests : requests)
    .filter(
      (r) =>
        r.documentType !== "reclamation" &&
        (r.status === "accepted" || r.status === "rejected"),
    )
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const agents = new Map<string, string>();
  if (isAdmin) {
    for (const request of processedRequests) {
      if (!request.processedBy) continue;
      const key = JSON.stringify([request.processedBy.id, request.serviceCode]);
      agents.set(key, request.processedBy.name + " — " + (request.serviceName || "Service inconnu"));
    }
  }

  const filteredRequests = processedRequests.filter((request) => {
    const matchesType =
      documentTypeFilter === "all" ||
      request.documentType === documentTypeFilter;

    const matchesStatus =
      statusFilter === "all" || request.status === statusFilter;

    const matchesAgent = !isAdmin || agentFilter === "all" ||
      (agentFilter === "unknown" ? !request.processedBy :
        agentFilter === JSON.stringify([request.processedBy?.id, request.serviceCode]));
    return matchesType && matchesStatus && matchesAgent;
  });

  return (
    <AdminLayout>
      <div className="space-y-5">
        {/* Filters */}
        <div className="flex flex-wrap gap-4">
          {isAdmin && (
            <Select value={agentFilter} onValueChange={setAgentFilter}>
              <SelectTrigger aria-label="Filtrer par agent et service" className="w-full border-border bg-card sm:w-96 [&>span]:truncate">
                <SelectValue placeholder="Tous les agents" />
              </SelectTrigger>
              <SelectContent className="bg-popover z-50">
                <SelectItem value="all">Tous les agents</SelectItem>
                {Array.from(agents).sort((a,b) => a[1].localeCompare(b[1], "fr")).map(([key, label]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
                {processedRequests.some(request => !request.processedBy) && (
                  <SelectItem value="unknown">Agent non renseigné</SelectItem>
                )}
              </SelectContent>
            </Select>
          )}
              <div className="w-full sm:w-[240px]">
                <Select
                  value={documentTypeFilter}
                  onValueChange={setDocumentTypeFilter}
                >
                  <SelectTrigger className="border-border bg-card">
                    <SelectValue placeholder="Tous les documents" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="all">Tous les documents</SelectItem>
                    {availableDocumentTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {documentTypeLabels[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-full sm:w-[200px]">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="border-border bg-card">
                    <SelectValue placeholder="Tous les états" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="all">Tous les états</SelectItem>
                    <SelectItem value="accepted">
                      {statusLabels.accepted}
                    </SelectItem>
                    <SelectItem value="rejected">
                      {statusLabels.rejected}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
        </div>

        {/* Results */}
        <RequestsTable
          requests={filteredRequests}
          showActions={false}
          historyMode={true}
          enablePagination={true}
          itemsPerPage={10}
        />
      </div>
    </AdminLayout>
  );
}
