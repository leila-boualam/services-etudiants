import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, Clock, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { trackRequest } from "@/lib/api";

const RequestTracker = () => {
  const [referenceNumber, setReferenceNumber] = useState("");
  const [searchResult, setSearchResult] = useState<{
    found: boolean;
    status?: string;
    type?: string;
  } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleSearch = async () => {
    const reference = referenceNumber.trim();
    if (!reference || isSearching) return;

    setIsSearching(true);
    setSearchError(null);
    try {
      const request = await trackRequest(reference);
      setSearchResult({
        found: request !== null,
        status: request?.status,
        type: request?.documentType === "reclamation" ? "réclamation" : "demande",
      });
    } catch (error) {
      console.error("Erreur lors du suivi de la demande:", error);
      setSearchResult(null);
      setSearchError("Impossible de vérifier cette référence pour le moment. Réessayez.");
    } finally {
      setIsSearching(false);
    }
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "pending":
        return {
          label: "En attente",
          variant: "secondary" as const,
          icon: Clock,
          color: "text-warning"
        };
      case "accepted":
      case "approved":
      case "resolved":
        return {
          label: "Traité",
          variant: "default" as const,
          icon: CheckCircle,
          color: "text-success"
        };
      case "rejected":
        return {
          label: "Refusé",
          variant: "destructive" as const,
          icon: XCircle,
          color: "text-destructive"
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
    <Card className="relative overflow-hidden border-blue-200/70 bg-card shadow-xl dark:border-blue-900/70">
      <div className="h-1.5 bg-gradient-to-r from-blue-700 via-sky-500 to-blue-400" />
      <CardHeader className="space-y-3 pb-5 pt-7 sm:px-8 sm:pt-8">
        <CardTitle className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <Search className="h-6 w-6 text-blue-600 dark:text-blue-400" />
          Suivre ma demande
        </CardTitle>
        <p className="text-sm leading-6 text-muted-foreground sm:text-base">
          Saisissez uniquement le numéro de référence reçu par e-mail pour consulter l’état de votre demande.
        </p>
      </CardHeader>
      <CardContent className="space-y-4 sm:px-8 sm:pb-8">
        <div className="space-y-2">
          <label htmlFor="request-reference" className="text-sm font-semibold text-foreground">
            Numéro de référence <span className="text-blue-600 dark:text-blue-400">*</span>
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              id="request-reference"
              placeholder="Ex. : REQ-2026-0412"
              name="request-tracking-reference"
              type="text"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={referenceNumber}
              onChange={(e) => {
                setReferenceNumber(e.target.value);
                setSearchResult(null);
                setSearchError(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="h-12 flex-1 border-blue-200 focus-visible:ring-blue-600 dark:border-blue-900"
            />
            <Button
              onClick={handleSearch}
              disabled={isSearching || !referenceNumber.trim()}
              className="h-12 bg-blue-600 px-7 text-white hover:bg-blue-700"
            >
              {isSearching ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Search className="mr-2 h-4 w-4" />
              )}
              {isSearching ? "Recherche…" : "Rechercher"}
            </Button>
          </div>
        </div>

        {searchError && (
          <p role="alert" className="text-center text-destructive">
            {searchError}
          </p>
        )}

        {searchResult && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/40"
          >
            {searchResult.found ? (
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    Type: <span className="font-medium text-foreground capitalize">{searchResult.type}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Numéro: <span className="font-medium text-foreground">{referenceNumber}</span>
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
      </CardContent>
    </Card>
  );
};

export default RequestTracker;
