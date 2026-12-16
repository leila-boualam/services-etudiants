import { useMemo, useState } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { RequestsTable } from "@/components/admin/RequestsTable";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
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
  const { requests, currentAdmin } = useApp();
  const [documentTypeFilter, setDocumentTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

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

  const filteredRequests = processedRequests.filter((request) => {
    const matchesType =
      documentTypeFilter === "all" ||
      request.documentType === documentTypeFilter;

    const matchesStatus =
      statusFilter === "all" || request.status === statusFilter;

    return matchesType && matchesStatus;
  });

  return (
    <AdminLayout>
      <div className="space-y-5">
        {/* Filters */}
        <Card className="border-[#dbe5f3] bg-white shadow-sm">
          <CardContent className="p-5">
            <div className="flex flex-wrap gap-4">
              <div className="w-full sm:w-[240px]">
                <Select
                  value={documentTypeFilter}
                  onValueChange={setDocumentTypeFilter}
                >
                  <SelectTrigger className="border-[#dbe5f3] bg-white text-black">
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
                  <SelectTrigger className="border-[#dbe5f3] bg-white text-black">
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
          </CardContent>
        </Card>

        {/* Results */}
        <Card className="border-[#dbe5f3] bg-white shadow-sm">
          <CardContent>
            <RequestsTable
              requests={filteredRequests}
              showActions={false}
              historyMode={true}
              enablePagination={true}
              itemsPerPage={10}
            />
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
