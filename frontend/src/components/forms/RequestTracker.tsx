import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, CheckCircle, XCircle } from "lucide-react";
import { useApp } from "@/contexts/AppContext";

const RequestTracker = () => {
  const { requests, complaints } = useApp();
  const [referenceNumber, setReferenceNumber] = useState("");
  const [searchResult, setSearchResult] = useState<{
    found: boolean;
    status?: string;
    type?: string;
  } | null>(null);

  const handleSearch = () => {
    if (!referenceNumber.trim()) {
      setSearchResult(null);
      return;
    }

    // Search in requests (includes reclamations)
    const request = requests.find(r => r.referenceNumber === referenceNumber.trim());
    if (request) {
      const isReclamation = request.documentType === "reclamation";
      setSearchResult({
        found: true,
        status: request.status,
        type: isReclamation ? "réclamation" : "demande"
      });
      return;
    }

    // Search in old complaints format (for backwards compatibility)
    const complaint = complaints.find(c => c.id === referenceNumber.trim());
    if (complaint) {
      setSearchResult({
        found: true,
        status: complaint.status,
        type: "réclamation"
      });
      return;
    }

    setSearchResult({ found: false });
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "pending":
        return {
          label: "En attente",
          variant: "secondary" as const,
          icon: Clock,
          color: "text-yellow-600"
        };
      case "accepted":
      case "approved":
      case "resolved":
        return {
          label: "Traité",
          variant: "default" as const,
          icon: CheckCircle,
          color: "text-green-600"
        };
      case "rejected":
        return {
          label: "Refusé",
          variant: "destructive" as const,
          icon: XCircle,
          color: "text-red-600"
        };
      default:
        return {
          label: status,
          variant: "outline" as const,
          icon: Clock,
          color: "text-muted-foreground"
        };
    }
  };

  return (
    <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
          <Input
            placeholder="Ex : REQ-2026-0412"
            value={referenceNumber}
            onChange={(e) => {
              setReferenceNumber(e.target.value);
              setSearchResult(null);
            }}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="h-14 border-blue-400/10 bg-[#20283c] px-5 text-base text-white placeholder:text-slate-400 focus-visible:ring-blue-500"
            aria-label="Numéro de référence"
          />
          <Button onClick={handleSearch} className="h-14 rounded-full bg-[#1554e9] px-7 text-base font-bold text-white hover:bg-blue-500">
            Rechercher
          </Button>
        </div>

        {searchResult && (
          <div className="mt-4 rounded-lg border border-border bg-[#20283c] p-4">
            {searchResult.found ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    Type : <span className="font-medium text-foreground capitalize">{searchResult.type}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Numéro : <span className="font-medium text-foreground">{referenceNumber}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(() => {
                    const statusInfo = getStatusDisplay(searchResult.status!);
                    const Icon = statusInfo.icon;
                    return (
                      <>
                        <Icon className={`h-5 w-5 ${statusInfo.color}`} />
                        <Badge variant={statusInfo.variant} className="text-sm px-3 py-1">
                          {statusInfo.label}
                        </Badge>
                      </>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <p className="text-center text-destructive">
                Aucune demande trouvée avec ce numéro.
              </p>
            )}
          </div>
        )}
    </div>
  );
};

export default RequestTracker;
