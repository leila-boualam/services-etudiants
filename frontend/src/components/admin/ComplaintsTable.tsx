import { useState, useEffect } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Complaint, ComplaintResult, documentTypeLabels } from "@/types";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";
import { Eye, Send, Loader2, ShieldAlert } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getComplaintDetails, type ComplaintDetails } from "@/lib/api";
import { TablePagination } from "./TablePagination";
import { usePagination } from "@/hooks/usePagination";

interface ComplaintsTableProps {
  complaints: Complaint[];
  enablePagination?: boolean;
  itemsPerPage?: number;
}

export function ComplaintsTable({
  complaints,
  enablePagination = false,
  itemsPerPage = 10,
}: ComplaintsTableProps) {
  const { respondToComplaint, currentAdmin } = useApp();
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);

  // RBAC: can this actor process this complaint?
  const canProcessComplaint = (complaint: Complaint) => {
    if (!currentAdmin) return true;
    if (currentAdmin.role === "ADMIN") return true;
    if (currentAdmin.role === "AGENT") {
      const isStage = complaint.documentType === "convention_stage";
      if (currentAdmin.serviceCode === "CONVENTION_STAGE") return isStage;
      if (currentAdmin.serviceCode === "SCOLARITE") return !isStage;
    }
    return false;
  };
  const [complaintDetails, setComplaintDetails] = useState<ComplaintDetails | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [response, setResponse] = useState("");
  const [resultat, setResultat] = useState<ComplaintResult>("Fondée");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const pagination = usePagination({
    data: complaints,
    itemsPerPage: enablePagination ? itemsPerPage : complaints.length,
  });

  const displayComplaints = enablePagination ? pagination.paginatedData : complaints;

  useEffect(() => {
    if (selectedComplaint) {
      setIsLoadingDetails(true);
      getComplaintDetails(selectedComplaint.id)
        .then((details) => {
          setComplaintDetails(details);
        })
        .catch((error) => {
          console.error("Erreur lors du chargement des détails:", error);
          toast.error("Impossible de charger les détails de la réclamation");
          setComplaintDetails(null);
        })
        .finally(() => {
          setIsLoadingDetails(false);
        });
    } else {
      setComplaintDetails(null);
    }
  }, [selectedComplaint]);

  const handleViewDetails = (complaint: Complaint) => {
    setSelectedComplaint(complaint);
    setIsResponding(false);
    setResponse("");
    setResultat("Fondée");
  };

  const handleStartResponse = () => {
    setIsResponding(true);
  };

  const handleSubmitResponse = async () => {
    if (!complaintDetails || !response.trim()) return;

    setIsSubmitting(true);
    try {
      await respondToComplaint(complaintDetails.id, response, undefined, resultat);
      toast.success("Réponse envoyée avec succès");
      setSelectedComplaint(null);
      setComplaintDetails(null);
      setIsResponding(false);
      setResponse("");
    } catch (error) {
      toast.error("Erreur lors de l'envoi de la réponse");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="font-semibold">Date</TableHead>
              <TableHead className="font-semibold">N° Référence</TableHead>
              <TableHead className="font-semibold">Étudiant</TableHead>
              <TableHead className="font-semibold">Nature</TableHead>
              <TableHead className="font-semibold">Objet</TableHead>
              <TableHead className="font-semibold">Statut</TableHead>
              <TableHead className="text-right font-semibold">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {displayComplaints.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  Aucune réclamation trouvée
                </TableCell>
              </TableRow>
            ) : (
              displayComplaints.map((complaint) => (
                <TableRow key={complaint.id} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="text-muted-foreground">
                    {format(new Date(complaint.createdAt), "dd MMM yyyy", { locale: fr })}
                  </TableCell>
                  <TableCell className="font-mono text-sm">{complaint.referenceNumber}</TableCell>
                  <TableCell className="font-medium">{complaint.studentEmail}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="font-normal text-xs">
                      {complaint.nature || "Retard"}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate">{complaint.subject}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        complaint.status === "pending"
                          ? "bg-warning/10 text-warning border-warning/20"
                          : "bg-success/10 text-success border-success/20"
                      }
                    >
                      {complaint.status === "pending" ? "Ouverte" : "Clôturée"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <TooltipProvider>
                      <div className="flex items-center justify-end gap-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleViewDetails(complaint)}
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            >
                              <Eye className="h-4 w-4" />
                              <span className="sr-only">Voir détails</span>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Voir détails</TooltipContent>
                        </Tooltip>

                        {!canProcessComplaint(complaint) && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-muted-foreground bg-muted/50 cursor-default">
                                <ShieldAlert className="h-3 w-3" />
                                Supervision
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>Vue superviseur — traitement réservé au service compétent</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TooltipProvider>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {enablePagination && (
        <TablePagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          onPageChange={pagination.goToPage}
          onPrevious={pagination.previousPage}
          onNext={pagination.nextPage}
          canGoPrevious={pagination.canGoPrevious}
          canGoNext={pagination.canGoNext}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          totalItems={pagination.totalItems}
        />
      )}

      {/* Complaint Detail Dialog */}
      <Dialog open={!!selectedComplaint} onOpenChange={() => setSelectedComplaint(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Détails de la réclamation</DialogTitle>
            <DialogDescription>
              Soumise le {selectedComplaint && format(new Date(selectedComplaint.createdAt), "dd MMMM yyyy à HH:mm", { locale: fr })}
            </DialogDescription>
          </DialogHeader>
          {isLoadingDetails ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Chargement des détails...</span>
            </div>
          ) : complaintDetails ? (
            <div className="space-y-4">
              {/* Student Information */}
              <div className="rounded-lg border border-border bg-card p-4">
                <h3 className="font-semibold mb-3">Informations de l'étudiant</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Nom complet</p>
                    <p className="font-medium">{complaintDetails.student.firstName} {complaintDetails.student.lastName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="font-medium">{complaintDetails.student.email}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">N° Apogée</p>
                    <p className="font-mono">{complaintDetails.student.apogee}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">CIN</p>
                    <p className="font-mono">{complaintDetails.student.cin}</p>
                  </div>
                </div>
              </div>

              {/* Related Document Information */}
              {complaintDetails.relatedRequest && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                  <h3 className="font-semibold mb-3">Document concerné par la réclamation</h3>
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">N° de référence</p>
                        <p className="font-mono font-medium">{complaintDetails.relatedRequest.referenceNumber}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Type de document</p>
                        <p className="font-medium">{documentTypeLabels[complaintDetails.relatedRequest.documentType as keyof typeof documentTypeLabels]}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Statut</p>
                        <Badge
                          variant="outline"
                          className={
                            complaintDetails.relatedRequest.status === "pending"
                              ? "bg-warning/10 text-warning border-warning/20"
                              : complaintDetails.relatedRequest.status === "accepted"
                                ? "bg-success/10 text-success border-success/20"
                                : "bg-destructive/10 text-destructive border-destructive/20"
                          }
                        >
                          {complaintDetails.relatedRequest.status === "pending"
                            ? "En attente"
                            : complaintDetails.relatedRequest.status === "accepted"
                              ? "Traitée"
                              : "Refusée"}
                        </Badge>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Date de demande</p>
                        <p className="font-medium">
                          {format(new Date(complaintDetails.relatedRequest.requestDate), "dd MMMM yyyy", { locale: fr })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Complaint Details */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Nature de la réclamation</p>
                  <Badge variant="secondary" className="mt-1">
                    {complaintDetails.nature || "Retard"}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Statut de la réclamation</p>
                  <Badge
                    variant="outline"
                    className={`mt-1 ${
                      complaintDetails.status === "pending"
                        ? "bg-warning/10 text-warning border-warning/20"
                        : "bg-success/10 text-success border-success/20"
                    }`}
                  >
                    {complaintDetails.status === "pending" ? "Ouverte" : "Clôturée"}
                  </Badge>
                </div>
              </div>

              <div>
                <p className="text-sm text-muted-foreground mb-1">Objet</p>
                <p className="font-medium">{complaintDetails.subject}</p>
              </div>

              <div>
                <p className="text-sm text-muted-foreground mb-1">Description</p>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-sm whitespace-pre-wrap">{complaintDetails.description}</p>
                </div>
              </div>

              {complaintDetails.result && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Résultat</p>
                  <Badge variant={complaintDetails.result === "Fondée" ? "default" : "outline"}>
                    {complaintDetails.result}
                  </Badge>
                </div>
              )}

              {complaintDetails.response && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Réponse de l'administration</p>
                  <div className="rounded-lg bg-success/5 border border-success/20 p-3">
                    <p className="text-sm whitespace-pre-wrap">{complaintDetails.response}</p>
                    {complaintDetails.respondedAt && (
                      <p className="text-xs text-muted-foreground mt-2">
                        Clôturée le {format(new Date(complaintDetails.respondedAt), "dd MMMM yyyy à HH:mm", { locale: fr })}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {complaintDetails.status === "pending" && isResponding && (
                <div className="space-y-3 border-t pt-3">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Résultat d'instruction</label>
                    <Select value={resultat} onValueChange={(val) => setResultat(val as ComplaintResult)}>
                      <SelectTrigger className="bg-background">
                        <SelectValue placeholder="Résultat" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Fondée">Fondée (erreur reconnue / régularisation)</SelectItem>
                        <SelectItem value="Non fondée">Non fondée (critères non remplis)</SelectItem>
                        <SelectItem value="Sans objet">Sans objet</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Votre réponse officielle à l'étudiant</p>
                    <Textarea
                      placeholder="Rédigez les explications et la décision..."
                      rows={4}
                      value={response}
                      onChange={(e) => setResponse(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : selectedComplaint ? (
            <div className="text-center py-4 text-muted-foreground">
              Impossible de charger les détails
            </div>
          ) : null}
          <DialogFooter>
            {complaintDetails?.status === "pending" && !isResponding && selectedComplaint && canProcessComplaint(selectedComplaint) && (
              <Button onClick={handleStartResponse} className="gap-2">
                <Send className="h-4 w-4" />
                Traiter & Répondre
              </Button>
            )}
            {complaintDetails?.status === "pending" && !isResponding && selectedComplaint && !canProcessComplaint(selectedComplaint) && (
              <span className="inline-flex items-center gap-2 text-sm text-muted-foreground px-3 py-2 rounded bg-muted/50">
                <ShieldAlert className="h-4 w-4" />
                Traitement réservé au service compétent (vue superviseur)
              </span>
            )}
            {isResponding && (
              <Button
                onClick={handleSubmitResponse}
                disabled={!response.trim() || isSubmitting}
                className="gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Envoi...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Clôturer & Envoyer la réponse
                  </>
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
