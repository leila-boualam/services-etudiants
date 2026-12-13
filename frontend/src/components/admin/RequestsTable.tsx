import { useState } from "react";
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

import { DocumentRequest, DocumentType, RequestHistoryItem, documentTypeLabels, statusLabels } from "@/types";
import { useApp } from "@/contexts/AppContext";
import { sendEmailToStudent, downloadDocument, getRequestHistory } from "@/lib/api";
import { toast } from "sonner";
import {
  CheckCircle,
  XCircle,
  Download,
  Eye,
  Loader2,
  Mail,
  History,
  ShieldAlert,
  Building2,
  GraduationCap,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { TablePagination } from "./TablePagination";
import { usePagination } from "@/hooks/usePagination";

interface RequestsTableProps {
  requests: DocumentRequest[];
  showActions?: boolean;
  enablePagination?: boolean;
  itemsPerPage?: number;
  historyMode?: boolean;
}

const statusColors = {
  pending: "bg-warning/10 text-warning border-warning/20",
  accepted: "bg-success/10 text-success border-success/20",
  rejected: "bg-destructive/10 text-destructive border-destructive/20",
};

export function RequestsTable({
  requests,
  showActions = true,
  enablePagination = false,
  itemsPerPage = 10,
  historyMode = false,
}: RequestsTableProps) {
  const { updateRequestStatus, currentAdmin } = useApp();
  const [selectedRequest, setSelectedRequest] = useState<DocumentRequest | null>(null);
  const [historyRequest, setHistoryRequest] = useState<DocumentRequest | null>(null);
  const [historyItems, setHistoryItems] = useState<RequestHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [sendingEmail, setSendingEmail] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [requestToReject, setRequestToReject] = useState<DocumentRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);

  const isScolariteDoc = (type: DocumentType) => type !== "convention_stage";
  const isStageDoc = (type: DocumentType) => type === "convention_stage";

  const canProcess = (request: DocumentRequest) => {
    if (!currentAdmin) return true;
    if (currentAdmin.role === "ADMIN") return true; // L'administrateur peut voir et contrôler les deux services
    if (currentAdmin.role === "AGENT") {
      if (currentAdmin.serviceCode === "CONVENTION_STAGE") return isStageDoc(request.documentType);
      if (currentAdmin.serviceCode === "SCOLARITE") return isScolariteDoc(request.documentType);
    }
    return false;
  };

  const pagination = usePagination({
    data: requests,
    itemsPerPage: enablePagination ? itemsPerPage : requests.length,
  });

  const displayRequests = enablePagination ? pagination.paginatedData : requests;

  const handleAccept = async (id: string) => {
    try {
      await updateRequestStatus(id, "accepted");
      toast.success("Demande validée. L'email avec le document a été transmis à l'étudiant.");
    } catch (error) {
      console.error("Erreur lors de l'acceptation:", error);
      toast.error("Erreur lors de la validation de la demande");
    }
  };

  const handleRejectClick = (request: DocumentRequest) => {
    setRequestToReject(request);
    setRejectionReason("");
    setRejectDialogOpen(true);
  };

  const handleReject = async () => {
    if (!requestToReject) return;
    if (!rejectionReason.trim()) {
      toast.error("Le motif du refus est obligatoire selon les règles de gestion (RG07).");
      return;
    }

    setIsRejecting(true);
    try {
      await updateRequestStatus(requestToReject.id, "rejected", undefined, rejectionReason.trim());
      toast.success("Demande refusée avec notification à l'étudiant.");
      setRejectDialogOpen(false);
      setRequestToReject(null);
      setRejectionReason("");
    } catch (error) {
      console.error("Erreur lors du refus:", error);
      toast.error("Erreur lors du refus de la demande");
    } finally {
      setIsRejecting(false);
    }
  };

  const handleSendEmail = async (request: DocumentRequest) => {
    setSendingEmail(request.id);
    try {
      const result = await sendEmailToStudent(request.id);
      if (result.sent) {
        toast.success(`Email envoyé avec succès à ${request.student.email}`);
      } else {
        toast.warning(`Email non envoyé: ${result.message}`);
      }
    } catch (error) {
      toast.error("Erreur lors de l'envoi de l'email");
    } finally {
      setSendingEmail(null);
    }
  };

  const handleDownload = async (request: DocumentRequest) => {
    setDownloading(request.id);
    try {
      const blob = await downloadDocument(request.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `document_${request.referenceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Document téléchargé avec succès");
    } catch (error) {
      toast.error("Erreur lors du téléchargement du document");
    } finally {
      setDownloading(null);
    }
  };

  const handleOpenHistory = async (request: DocumentRequest) => {
    setHistoryRequest(request);
    setIsLoadingHistory(true);
    try {
      const items = await getRequestHistory(request.id);
      setHistoryItems(items);
    } catch (error) {
      console.error("Erreur chargement historique:", error);
      toast.error("Impossible de charger l'historique");
      setHistoryItems([]);
    } finally {
      setIsLoadingHistory(false);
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
              <TableHead className="font-semibold">Service</TableHead>
              <TableHead className="font-semibold">Type Document</TableHead>
              <TableHead className="font-semibold">Statut</TableHead>
              {showActions && <TableHead className="text-right font-semibold">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {displayRequests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={showActions ? 7 : 6} className="h-24 text-center text-muted-foreground">
                  Aucune demande trouvée
                </TableCell>
              </TableRow>
            ) : (
              displayRequests.map((request) => (
                <TableRow key={request.id} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="text-muted-foreground">
                    {format(new Date(request.createdAt), "dd MMM yyyy", { locale: fr })}
                  </TableCell>
                  <TableCell className="font-mono text-sm">{request.referenceNumber}</TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {request.student.firstName} {request.student.lastName}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono">{request.student.apogee}</div>
                  </TableCell>
                  <TableCell>
                    {request.documentType === "convention_stage" ? (
                      <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                        <Building2 className="w-3 h-3 mr-1" /> Stages
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                        <GraduationCap className="w-3 h-3 mr-1" /> Scolarité
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">
                    {documentTypeLabels[request.documentType]}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusColors[request.status]}>
                      {statusLabels[request.status]}
                    </Badge>
                  </TableCell>
                  {showActions && (
                    <TableCell className="text-right">
                      <TooltipProvider>
                        <div className="flex items-center justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setSelectedRequest(request)}
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              >
                                <Eye className="h-4 w-4" />
                                <span className="sr-only">Voir détails</span>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Voir détails</TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleOpenHistory(request)}
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              >
                                <History className="h-4 w-4" />
                                <span className="sr-only">Traçabilité</span>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Historique & Traçabilité</TooltipContent>
                          </Tooltip>

                          {request.status === "pending" && canProcess(request) && (
                            <>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleAccept(request.id)}
                                    className="h-8 w-8 text-success hover:text-success hover:bg-success/10"
                                  >
                                    <CheckCircle className="h-4 w-4" />
                                    <span className="sr-only">Valider</span>
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Valider</TooltipContent>
                              </Tooltip>

                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleRejectClick(request)}
                                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                  >
                                    <XCircle className="h-4 w-4" />
                                    <span className="sr-only">Refuser</span>
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Refuser</TooltipContent>
                              </Tooltip>
                            </>
                          )}

                          {request.status === "pending" && !canProcess(request) && (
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

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDownload(request)}
                                disabled={downloading === request.id}
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              >
                                {downloading === request.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Download className="h-4 w-4" />
                                )}
                                <span className="sr-only">Télécharger PDF</span>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Télécharger PDF</TooltipContent>
                          </Tooltip>

                          {request.status === "accepted" && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleSendEmail(request)}
                                  disabled={sendingEmail === request.id}
                                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                >
                                  {sendingEmail === request.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Mail className="h-4 w-4" />
                                  )}
                                  <span className="sr-only">Renvoyer Email</span>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Renvoyer Email</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TooltipProvider>
                    </TableCell>
                  )}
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

      {/* Request Detail Dialog */}
      <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Détails de la demande</DialogTitle>
            <DialogDescription>
              Référence: {selectedRequest?.referenceNumber}
            </DialogDescription>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm bg-muted/20 p-4 rounded-lg">
                <div>
                  <p className="text-muted-foreground">Étudiant</p>
                  <p className="font-medium">
                    {selectedRequest.student.firstName} {selectedRequest.student.lastName}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Email</p>
                  <p className="font-medium">{selectedRequest.student.email}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">N° Apogée / CIN</p>
                  <p className="font-mono">{selectedRequest.student.apogee} | {selectedRequest.student.cin}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Filière / Niveau</p>
                  <p className="font-medium">{selectedRequest.student.filiere || 'ENSA'} (Niveau {selectedRequest.student.niveau || 1})</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Type de document</p>
                  <p className="font-medium">{documentTypeLabels[selectedRequest.documentType]}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Statut</p>
                  <Badge variant="outline" className={statusColors[selectedRequest.status]}>
                    {statusLabels[selectedRequest.status]}
                  </Badge>
                </div>
              </div>

              {/* Contrôle automatique des critères d'admissibilité */}
              <div className="rounded-lg border border-border p-3 text-xs bg-card space-y-2">
                <p className="font-semibold text-muted-foreground uppercase tracking-wider">Indicateurs de conformité Apogée</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${selectedRequest.student.fraisPayes ? "bg-success" : "bg-destructive"}`} />
                    <span>Frais réglés : <strong>{selectedRequest.student.fraisPayes ? "Oui" : "Non"}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${selectedRequest.student.assurancePayee ? "bg-success" : "bg-destructive"}`} />
                    <span>Assurance : <strong>{selectedRequest.student.assurancePayee ? "Validée" : "Non"}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${selectedRequest.student.resultatsPublies ? "bg-success" : "bg-destructive"}`} />
                    <span>Résultats publiés : <strong>{selectedRequest.student.resultatsPublies ? "Oui" : "Non"}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${selectedRequest.student.deliberationTerminee ? "bg-success" : "bg-destructive"}`} />
                    <span>Délibération : <strong>{selectedRequest.student.deliberationTerminee ? "Oui" : "Non"}</strong></span>
                  </div>
                </div>
              </div>

              {/* Motif de refus si statut refusé */}
              {selectedRequest.status === "rejected" && selectedRequest.rejectionReason && (
                <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm">
                  <p className="font-semibold text-destructive flex items-center gap-1.5 mb-1">
                    <ShieldAlert className="w-4 h-4" /> Motif du refus (RG07)
                  </p>
                  <p className="text-destructive/90">{selectedRequest.rejectionReason}</p>
                </div>
              )}

              {/* Attestation Scolarité */}
              {selectedRequest.documentType === "attestation_scolarite" && (
                <div className="rounded-lg border border-border p-4 space-y-2 text-sm">
                  <h4 className="font-medium text-foreground">Détails de l'attestation</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-muted-foreground">Organisme destinataire</p>
                      <p className="font-medium">{selectedRequest.targetOrganization || "Toutes administrations"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Nombre d'exemplaires</p>
                      <p className="font-medium">{selectedRequest.copiesCount || 1}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Relevé de notes */}
              {selectedRequest.documentType === "releve_notes" && (
                <div className="rounded-lg border border-border p-4 space-y-3">
                  <h4 className="font-medium">Informations du relevé de notes</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">Année universitaire</p>
                      <p className="font-medium">{selectedRequest.academicYear || "En cours"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Semestre</p>
                      <p className="font-medium">{selectedRequest.semester || "S1"}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Attestation Réussite */}
              {selectedRequest.documentType === "attestation_reussite" && (
                <div className="rounded-lg border border-border p-4 space-y-3">
                  <h4 className="font-medium">Informations de l'attestation de réussite</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">Année universitaire</p>
                      <p className="font-medium">{selectedRequest.academicYear}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Convention Stage */}
              {selectedRequest.documentType === "convention_stage" && (
                <div className="rounded-lg border border-border p-4 space-y-3">
                  <h4 className="font-medium">Informations de la convention de stage</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">Type de stage</p>
                      <Badge variant="secondary">{selectedRequest.stageType || "Technique"}</Badge>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Entreprise</p>
                      <p className="font-medium">{selectedRequest.companyName}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Secteur / Ville</p>
                      <p className="font-medium">{selectedRequest.companySector || "Informatique"} | {selectedRequest.companyCityCountry || "Maroc"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Tuteur entreprise</p>
                      <p className="font-medium">{selectedRequest.tutorName || selectedRequest.supervisorName} ({selectedRequest.tutorFunction || "Tuteur"})</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Responsable légal</p>
                      <p className="font-medium">{selectedRequest.supervisorName} ({selectedRequest.supervisorPhone})</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Encadrant académique ENSA</p>
                      <p className="font-medium">{selectedRequest.academicSupervisor || "Non spécifié"}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-muted-foreground">Sujet du stage</p>
                      <p className="font-medium">{selectedRequest.stageSubject}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* History & Traceability Dialog */}
      <Dialog open={!!historyRequest} onOpenChange={() => setHistoryRequest(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Traçabilité & Historique de la demande</DialogTitle>
            <DialogDescription>
              Référence: {historyRequest?.referenceNumber} ({historyRequest && documentTypeLabels[historyRequest.documentType]})
            </DialogDescription>
          </DialogHeader>

          {isLoadingHistory ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Chargement de l'historique...</span>
            </div>
          ) : historyItems.length === 0 ? (
            <div className="py-6 text-center text-muted-foreground text-sm">
              Aucun événement consigné dans le journal pour le moment.
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="relative border-l-2 border-border ml-3 space-y-6">
                {historyItems.map((item) => (
                  <div key={item.id} className="relative pl-6">
                    <span className="absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-background bg-primary" />
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-xs font-semibold">
                        {item.action}
                      </Badge>
                      <span className="text-xs text-muted-foreground font-mono">
                        {format(new Date(item.date), "dd/MM/yyyy à HH:mm:ss", { locale: fr })}
                      </span>
                    </div>
                    <p className="text-sm font-medium mt-1">{item.comment}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Opérateur : {item.accountName || "Système"}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Request Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display">Refuser la demande</DialogTitle>
            <DialogDescription>
              Veuillez indiquer le motif obligatoire du refus (RG07). L'étudiant sera automatiquement notifié par email.
            </DialogDescription>
          </DialogHeader>
          {requestToReject && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm grid grid-cols-2 gap-2">
                <div>
                  <p className="text-muted-foreground">Étudiant</p>
                  <p className="font-medium">{requestToReject.student.firstName} {requestToReject.student.lastName}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">N° Référence</p>
                  <p className="font-mono">{requestToReject.referenceNumber}</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="rejection-reason">
                  Motif du refus *
                </Label>
                <Textarea
                  id="rejection-reason"
                  placeholder="Ex: Frais d'inscription impayés, non respect des délais, prérequis non validés..."
                  rows={4}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="resize-none"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRejectDialogOpen(false);
                setRequestToReject(null);
                setRejectionReason("");
              }}
              disabled={isRejecting}
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={isRejecting || !rejectionReason.trim()}
              className="gap-2"
            >
              {isRejecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Refus en cours...
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4" />
                  Confirmer le refus
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
