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
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getComplaintDetails, type ComplaintDetails } from "@/lib/api";
import { TablePagination } from "./TablePagination";
import { usePagination } from "@/hooks/usePagination";

const formatSafeDate = (value: Date | string | null | undefined, pattern: string): string => {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, pattern, { locale: fr });
};

const natureBadgeStyles: Record<string, string> = {
  Retard: "bg-[#dbeafe] text-[#2563eb] hover:bg-[#dbeafe] dark:bg-blue-500/20 dark:text-blue-300",
  "Refus contesté": "bg-[#93c5fd]/55 text-[#1d4ed8] hover:bg-[#93c5fd]/55 dark:bg-blue-600/25 dark:text-blue-200",
  "Document non reçu": "bg-[#e0f2fe] text-[#0369a1] hover:bg-[#e0f2fe] dark:bg-sky-500/20 dark:text-sky-300",
  "Document erroné": "bg-[#e0e7ff] text-[#4338ca] hover:bg-[#e0e7ff] dark:bg-indigo-500/20 dark:text-indigo-300",
};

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
    itemsPerPage: enablePagination ? itemsPerPage : Math.max(complaints.length, 1),
  });

  const displayComplaints = enablePagination ? pagination.paginatedData : complaints;

  useEffect(() => {
    if (!selectedComplaint) {
      setComplaintDetails(null);
      setIsLoadingDetails(false);
      return;
    }

    let cancelled = false;
    setIsLoadingDetails(true);
    getComplaintDetails(selectedComplaint.id)
      .then((details) => {
        if (!cancelled) {
          setComplaintDetails(details);
        }
      })
      .catch((error) => {
        console.error("Erreur lors du chargement des détails:", error);
        if (!cancelled) {
          setComplaintDetails(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingDetails(false);
        }
      });

    return () => {
      cancelled = true;
    };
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

  const activeComplaintId = complaintDetails?.id ?? selectedComplaint?.id;
  const activeStatus = complaintDetails?.status ?? selectedComplaint?.status;

  const handleSubmitResponse = async () => {
    if (!activeComplaintId || !response.trim()) return;

    setIsSubmitting(true);
    try {
      await respondToComplaint(activeComplaintId, response, undefined, resultat);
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
      <div>
        <Table>
          <TableHeader>
            <TableRow className="border-y border-slate-200/70 bg-[#edf3fc] hover:bg-[#edf3fc] dark:border-border dark:bg-muted/50 dark:hover:bg-muted/50">
              <TableHead className="py-3 pl-5 text-[13px] font-semibold text-[#2c4c7c] dark:text-muted-foreground">
                Date
              </TableHead>
              <TableHead className="py-3 text-[13px] font-semibold text-[#2c4c7c] dark:text-muted-foreground">
                N° Référence
              </TableHead>
              <TableHead className="py-3 text-[13px] font-semibold text-[#2c4c7c] dark:text-muted-foreground">
                Étudiant
              </TableHead>
              <TableHead className="py-3 text-[13px] font-semibold text-[#2c4c7c] dark:text-muted-foreground">
                Nature
              </TableHead>
              <TableHead className="py-3 text-[13px] font-semibold text-[#2c4c7c] dark:text-muted-foreground">
                Objet
              </TableHead>
              <TableHead className="py-3 text-[13px] font-semibold text-[#2c4c7c] dark:text-muted-foreground">
                Statut
              </TableHead>
              <TableHead className="py-3 pr-5 text-right text-[13px] font-semibold text-[#2c4c7c] dark:text-muted-foreground">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {displayComplaints.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-28 text-center text-sm text-muted-foreground">
                  Aucune réclamation trouvée
                </TableCell>
              </TableRow>
            ) : (
              displayComplaints.map((complaint) => {
                const natureLabel = complaint.nature || "Retard";
                const natureClass =
                  natureBadgeStyles[natureLabel] ??
                  "bg-[#dbeafe] text-[#2563eb] hover:bg-[#dbeafe] dark:bg-blue-500/20 dark:text-blue-300";

                return (
                  <TableRow
                    key={complaint.id}
                    className="border-b border-slate-100 transition-colors last:border-b-0 hover:bg-slate-50/70 dark:border-border/60 dark:hover:bg-muted/30"
                  >
                    <TableCell className="min-w-[90px] py-3.5 pl-5 text-[13px] leading-snug text-slate-600 dark:text-muted-foreground">
                      {formatSafeDate(complaint.createdAt, "dd MMM yyyy")}
                    </TableCell>
                    <TableCell className="whitespace-nowrap py-3.5 text-[13px] font-semibold text-slate-800 dark:text-foreground">
                      {complaint.referenceNumber}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate py-3.5 text-[13px] text-slate-700 dark:text-foreground">
                      {complaint.studentEmail}
                    </TableCell>
                    <TableCell className="py-3.5">
                      <Badge
                        variant="secondary"
                        className={`rounded-full border-0 px-3 py-1 text-center text-xs font-medium leading-tight ${natureClass}`}
                      >
                        {natureLabel}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[190px] truncate py-3.5 text-[13px] text-slate-700 dark:text-foreground">
                      {complaint.subject}
                    </TableCell>
                    <TableCell className="py-3.5">
                      <Badge
                        variant="outline"
                        className={
                          complaint.status === "pending"
                            ? "rounded-full border-0 bg-[#ffedd5] px-3.5 py-1 text-xs font-semibold text-[#ea580c] dark:bg-amber-500/20 dark:text-amber-300"
                            : "rounded-full border-0 bg-[#d1fae5] px-3.5 py-1 text-xs font-semibold text-[#059669] dark:bg-emerald-500/20 dark:text-emerald-300"
                        }
                      >
                        {complaint.status === "pending" ? "Ouverte" : "Clôturée"}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3.5 pr-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewDetails(complaint)}
                              aria-label="Voir détails"
                              className="h-7 rounded-full bg-[#e0ecff] px-3.5 text-[#2563eb] hover:bg-[#cfe0ff] hover:text-[#1d4ed8] dark:bg-primary/15 dark:text-primary"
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
                              <span className="inline-flex cursor-default items-center gap-1 rounded-full bg-muted/60 px-2.5 py-1 text-xs text-muted-foreground">
                                <ShieldAlert className="h-3 w-3" />
                                Supervision
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>Vue superviseur — traitement réservé au service compétent</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {enablePagination && pagination.totalPages > 1 && (
        <div className="border-t border-slate-100 px-6 pb-4 pt-1 dark:border-border">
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
        </div>
      )}

      {/* Complaint Detail Dialog */}
      <Dialog
        open={!!selectedComplaint}
        onOpenChange={(open) => {
          if (!open) setSelectedComplaint(null);
        }}
      >
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Détails de la réclamation</DialogTitle>
            <DialogDescription>
              Soumise le {selectedComplaint && formatSafeDate(selectedComplaint.createdAt, "dd MMMM yyyy à HH:mm")}
            </DialogDescription>
          </DialogHeader>
          {isLoadingDetails ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Chargement des détails...</span>
            </div>
          ) : selectedComplaint ? (
            <div className="space-y-4">
              {/* Student Information */}
              <div className="rounded-lg border border-border bg-card p-4">
                <h3 className="font-semibold mb-3">Informations de l'étudiant</h3>
                <div className="grid grid-cols-2 gap-4">
                  {(complaintDetails?.student?.firstName || complaintDetails?.student?.lastName) && (
                    <div>
                      <p className="text-sm text-muted-foreground">Nom complet</p>
                      <p className="font-medium">
                        {complaintDetails.student.firstName} {complaintDetails.student.lastName}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="font-medium">
                      {complaintDetails?.student?.email || selectedComplaint.studentEmail}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">N° Apogée</p>
                    <p className="font-mono">
                      {complaintDetails?.student?.apogee || selectedComplaint.apogee || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">CIN</p>
                    <p className="font-mono">
                      {complaintDetails?.student?.cin || selectedComplaint.cin || "—"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Related Document Information */}
              {complaintDetails?.relatedRequest ? (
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
                        <p className="font-medium">
                          {documentTypeLabels[complaintDetails.relatedRequest.documentType as keyof typeof documentTypeLabels] ||
                            complaintDetails.relatedRequest.documentType}
                        </p>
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
                          {formatSafeDate(complaintDetails.relatedRequest.requestDate, "dd MMMM yyyy")}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : selectedComplaint.relatedRequestNumber ? (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                  <h3 className="font-semibold mb-2">Document concerné par la réclamation</h3>
                  <p className="text-sm text-muted-foreground">N° de référence</p>
                  <p className="font-mono font-medium">{selectedComplaint.relatedRequestNumber}</p>
                </div>
              ) : null}

              {/* Complaint Details */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Nature de la réclamation</p>
                  <Badge variant="secondary" className="mt-1">
                    {complaintDetails?.nature || selectedComplaint.nature || "Retard"}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Statut de la réclamation</p>
                  <Badge
                    variant="outline"
                    className={`mt-1 ${
                      activeStatus === "pending"
                        ? "bg-warning/10 text-warning border-warning/20"
                        : "bg-success/10 text-success border-success/20"
                    }`}
                  >
                    {activeStatus === "pending" ? "Ouverte" : "Clôturée"}
                  </Badge>
                </div>
              </div>

              <div>
                <p className="text-sm text-muted-foreground mb-1">Objet</p>
                <p className="font-medium">{complaintDetails?.subject ?? selectedComplaint.subject}</p>
              </div>

              <div>
                <p className="text-sm text-muted-foreground mb-1">Description</p>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-sm whitespace-pre-wrap">
                    {complaintDetails?.description ?? selectedComplaint.description}
                  </p>
                </div>
              </div>

              {(complaintDetails?.result ?? selectedComplaint.result) && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Résultat</p>
                  <Badge
                    variant={(complaintDetails?.result ?? selectedComplaint.result) === "Fondée" ? "default" : "outline"}
                  >
                    {complaintDetails?.result ?? selectedComplaint.result}
                  </Badge>
                </div>
              )}

              {(complaintDetails?.response ?? selectedComplaint.response) && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Réponse de l'administration</p>
                  <div className="rounded-lg bg-success/5 border border-success/20 p-3">
                    <p className="text-sm whitespace-pre-wrap">
                      {complaintDetails?.response ?? selectedComplaint.response}
                    </p>
                    {(complaintDetails?.respondedAt ?? selectedComplaint.respondedAt) && (
                      <p className="text-xs text-muted-foreground mt-2">
                        Clôturée le{" "}
                        {formatSafeDate(
                          complaintDetails?.respondedAt ?? selectedComplaint.respondedAt,
                          "dd MMMM yyyy à HH:mm"
                        )}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeStatus === "pending" && isResponding && (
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
          ) : null}
          <DialogFooter>
            {activeStatus === "pending" && !isResponding && selectedComplaint && canProcessComplaint(selectedComplaint) && (
              <Button onClick={handleStartResponse} className="gap-2">
                <Send className="h-4 w-4" />
                Traiter & Répondre
              </Button>
            )}
            {activeStatus === "pending" && !isResponding && selectedComplaint && !canProcessComplaint(selectedComplaint) && (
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
