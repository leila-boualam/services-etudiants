import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Briefcase,
  Calendar,
  CheckCircle,
  ChevronRight,
  Download,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  History,
  Loader2,
  Printer,
  ShieldAlert,
  User,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TablePagination } from "./TablePagination";
import { usePagination } from "@/hooks/usePagination";
import { DocumentRequest, RequestHistoryItem, documentTypeLabels, statusLabels } from "@/types";
import { useApp } from "@/contexts/AppContext";
import { getDocumentUrl, getRequestHistory } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface RequestsTableProps {
  requests: DocumentRequest[];
  mode?: "split" | "list" | "detail";
  showActions?: boolean;
  enablePagination?: boolean;
  itemsPerPage?: number;
  historyMode?: boolean;
}

interface Criterion {
  id: string;
  label: string;
  source: "Auto" | "Agent";
  checked: boolean;
}

const statusColors = {
  pending: "border-warning/40 bg-warning/10 text-warning",
  accepted: "border-success/40 bg-success/10 text-success",
  rejected: "border-destructive/40 bg-destructive/10 text-destructive",
};

const isStage = (request: DocumentRequest) => request.documentType === "convention_stage";

const maskCin = (cin: string) => {
  if (!cin) return "—";
  if (cin.length <= 3) return "***";
  return `${cin.slice(0, 2)}${"*".repeat(Math.max(2, cin.length - 4))}${cin.slice(-2)}`;
};

const formatSafeDate = (value?: Date | string | null, pattern = "dd MMM yyyy"): string => {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, pattern, { locale: fr });
};

function criteriaFor(request: DocumentRequest): Criterion[] {
  const criteria: Criterion[] = [
    { id: "identity", label: "Identité et dossier étudiant vérifiés", source: "Auto", checked: true },
    { id: "fees", label: "Frais d'inscription réglés", source: "Auto", checked: request.student.fraisPayes !== false },
    { id: "results", label: "Résultats / situation pédagogique à jour", source: "Auto", checked: request.student.resultatsPublies !== false },
  ];
  if (isStage(request)) {
    criteria.splice(
      2,
      1,
      { id: "overlap", label: "Aucun chevauchement de stage détecté", source: "Auto", checked: request.hasOverlap !== true },
      { id: "duration", label: "Durée du stage conforme", source: "Auto", checked: request.stageDurationValid !== false }
    );
    const requiredStageFields = [
      request.companyName,
      request.companyAddress,
      request.supervisorName,
      request.supervisorEmail,
      request.tutorName,
      request.tutorFunction,
    ];
    criteria.push({
      id: "convention",
      label: "Informations de la convention de stage présentes",
      source: "Auto",
      checked: requiredStageFields.every((value) => Boolean(value?.trim())),
    });
  } else {
    criteria.splice(2, 0, {
      id: "insurance",
      label: "Assurance étudiante réglée",
      source: "Auto",
      checked: request.student.assurancePayee !== false,
    });
  }
  return criteria;
}

function DetailItem({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-1 break-words text-sm font-medium text-foreground [overflow-wrap:anywhere]", mono && "font-mono")}>
        {value || "—"}
      </p>
    </div>
  );
}

export function RequestsTable({
  requests,
  mode = "split",
  showActions = true,
  enablePagination = false,
  itemsPerPage = 10,
  historyMode = false,
}: RequestsTableProps) {
  const { updateRequestStatus, currentAdmin } = useApp();
  const [selectedRequest, setSelectedRequest] = useState<DocumentRequest | null>(requests[0] ?? null);
  const [criteria, setCriteria] = useState<Criterion[]>(() =>
    requests[0] ? criteriaFor(requests[0]) : [],
  );
  const [historyItems, setHistoryItems] = useState<RequestHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [decision, setDecision] = useState<"accept" | "reject" | null>(null);
  const [decisionRequest, setDecisionRequest] = useState<DocumentRequest | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewRequest, setPreviewRequest] = useState<DocumentRequest | null>(null);
  const [previewName, setPreviewName] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewFrame = useRef<HTMLIFrameElement>(null);

  const pagination = usePagination({
    data: requests,
    itemsPerPage: enablePagination ? itemsPerPage : requests.length || 1,
  });
  const displayRequests = enablePagination ? pagination.paginatedData : requests;
  const isReadOnly = currentAdmin?.role === "ADMIN" || (!historyMode && !showActions);
  const hasMissingCriteria = criteria.some((item) => !item.checked);
  const checkedCount = criteria.filter((item) => item.checked).length;
  const decisionCriteria = decisionRequest
    ? decisionRequest.id === selectedRequest?.id
      ? criteria
      : criteriaFor(decisionRequest)
    : [];
  const decisionMissingCriteria = decisionCriteria
    .filter((item) => !item.checked)
    .map((item) => `- ${item.label}`)
    .join("\n");

  useEffect(() => {
    const refreshedRequest = selectedRequest && requests.find((request) => request.id === selectedRequest.id);
    if (!refreshedRequest) setSelectedRequest(requests[0] ?? null);
    else if (refreshedRequest !== selectedRequest) setSelectedRequest(refreshedRequest);
  }, [requests, selectedRequest]);

  useEffect(() => {
    if (historyMode || !selectedRequest) {
      setCriteria([]);
      setHistoryItems([]);
      setIsLoadingHistory(false);
      return;
    }
    setCriteria(criteriaFor(selectedRequest));
    setIsLoadingHistory(true);
    getRequestHistory(selectedRequest.id)
      .then(setHistoryItems)
      .catch(() => setHistoryItems([]))
      .finally(() => setIsLoadingHistory(false));
  }, [historyMode, selectedRequest]);

  const activeRequest = selectedRequest;
  const canProcessRequest = (request: DocumentRequest) =>
    currentAdmin?.role === "AGENT" &&
    request.documentType !== "reclamation" &&
    (currentAdmin.documentTypes?.includes(request.documentType) ?? false);
  const processable = activeRequest ? canProcessRequest(activeRequest) : false;

  const selectRequest = (request: DocumentRequest) => {
    setSelectedRequest(request);
    setDecision(null);
    setDecisionReason("");
  };

  const refreshHistory = async (request: DocumentRequest) => {
    try {
      setHistoryItems(await getRequestHistory(request.id));
    } catch {
      setHistoryItems([]);
    }
  };

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleDownload = async (request: DocumentRequest, preview = false) => {
    const name = `document_${request.referenceNumber}.pdf`;
    if (preview) {
      try {
        const response = await fetch(getDocumentUrl(request.id, true), {
          credentials: "include",
        });
        if (!response.ok) {
          let message = `Impossible de générer l'aperçu (${response.status}).`;
          try {
            const error = await response.json();
            if (error?.error) message = error.error;
          } catch {
            // La réponse peut être une erreur texte ou HTML.
          }
          throw new Error(message);
        }

        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("application/pdf")) {
          throw new Error("Le serveur n'a pas retourné un fichier PDF valide.");
        }

        const blob = await response.blob();
        const nextUrl = URL.createObjectURL(blob);
        setPreviewUrl((currentUrl) => {
          if (currentUrl) URL.revokeObjectURL(currentUrl);
          return nextUrl;
        });
        setPreviewRequest(request);
        setPreviewName(name);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Impossible d'afficher l'aperçu PDF.");
      }
      return;
    }

    const anchor = document.createElement("a");
    anchor.href = getDocumentUrl(request.id);
    anchor.download = name;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    toast.success("Téléchargement du document lancé");
  };

  const openDecision = (kind: "accept" | "reject", request = activeRequest) => {
    if (!request) {
      toast.error("Aucune demande sélectionnée.");
      return;
    }
    if (isReadOnly || !canProcessRequest(request)) {
      toast.error("Seul l'agent du service concerné peut traiter cette demande.");
      return;
    }
    const requestCriteria =
      request.id === activeRequest?.id ? criteria : criteriaFor(request);
    const missingRequestCriteria = requestCriteria
      .filter((item) => !item.checked)
      .map((item) => `- ${item.label}`)
      .join("\n");
    setDecisionRequest(request);
    setDecision(kind);
    setDecisionReason(
      kind === "reject" && missingRequestCriteria
        ? `Critères manquants :\n${missingRequestCriteria}`
        : "",
    );
  };

  const confirmDecision = async () => {
    if (!decisionRequest || !decision || !currentAdmin || !canProcessRequest(decisionRequest)) return;
    if (decision === "reject" && !decisionReason.trim()) {
      toast.error("Un motif est obligatoire.");
      return;
    }
    const requestCriteria =
      decisionRequest.id === activeRequest?.id ? criteria : criteriaFor(decisionRequest);
    const missingRequestCriteria = requestCriteria
      .filter((item) => !item.checked)
      .map((item) => `- ${item.label}`)
      .join("\n");
    if (decision === "accept" && missingRequestCriteria) {
      toast.error("Tous les contrôles requis doivent être validés avant d'accepter.");
      return;
    }
    setIsSubmitting(true);
    try {
      const status = decision === "accept" ? "accepted" : "rejected";
      const result = await updateRequestStatus(
        decisionRequest.id,
        status,
        decisionReason.trim() || undefined
      );
      await refreshHistory(decisionRequest);
      if (result.emailSent) {
        toast.success(
          decision === "accept"
            ? "Demande validée : PDF généré et e-mail envoyé."
            : "Demande refusée : notification envoyée."
        );
      } else {
        toast.warning(
          result.emailMessage ||
            "La décision est enregistrée, mais l’e-mail n’a pas pu être envoyé."
        );
      }
      setDecision(null);
      setDecisionRequest(null);
      setDecisionReason("");
    } catch {
      toast.error("Impossible d'enregistrer cette décision.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const studentFields = useMemo(() => {
    if (!activeRequest) return [] as { label: string; value: string; mono?: boolean }[];
    const items: { label: string; value: string; mono?: boolean }[] = [
      {
        label: "Nom complet",
        value: `${activeRequest.student.firstName} ${activeRequest.student.lastName}`.trim() || "—",
      },
      { label: "Email institutionnel", value: activeRequest.student.email || "—" },
      { label: "N° Apogée", value: activeRequest.student.apogee || "—", mono: true },
      { label: "C.I.N.", value: maskCin(activeRequest.student.cin), mono: true },
      {
        label: "Filière & Niveau",
        value: `${activeRequest.student.filiere || "ENSA"} · Niveau ${activeRequest.student.niveau || "—"}`,
      },
    ];
    if (activeRequest.student.dateNaissance) {
      items.push({
        label: "Date de naissance",
        value: formatSafeDate(activeRequest.student.dateNaissance),
      });
    }
    return items;
  }, [activeRequest]);

  const requestSpecificFields = useMemo(() => {
    if (!activeRequest) return [] as { label: string; value: string }[];
    if (isStage(activeRequest)) {
      const fields: { label: string; value: string }[] = [
        { label: "Type de stage", value: activeRequest.stageType || "—" },
        { label: "Sujet / Thème", value: activeRequest.stageSubject || "—" },
        {
          label: "Période du stage",
          value:
            activeRequest.stageStartDate || activeRequest.stageEndDate
              ? `Du ${formatSafeDate(activeRequest.stageStartDate)} au ${formatSafeDate(activeRequest.stageEndDate)}`
              : "—",
        },
        { label: "Entreprise d'accueil", value: activeRequest.companyName || "—" },
        { label: "Secteur d'activité", value: activeRequest.companySector || "—" },
        {
          label: "Localisation",
          value:
            [activeRequest.companyAddress, activeRequest.companyCityCountry]
              .filter(Boolean)
              .join(" — ") || "—",
        },
        {
          label: "Représentant légal",
          value:
            [activeRequest.supervisorName, activeRequest.supervisorEmail, activeRequest.supervisorPhone]
              .filter(Boolean)
              .join(" · ") || "—",
        },
        {
          label: "Tuteur professionnel",
          value:
            [activeRequest.tutorName, activeRequest.tutorFunction]
              .filter(Boolean)
              .join(" — ") || "—",
        },
        { label: "Encadrant pédagogique", value: activeRequest.academicSupervisor || "Non renseigné" },
      ];
      if (activeRequest.indemnity !== undefined && activeRequest.indemnity !== "") {
        fields.push({ label: "Indemnité mensuelle", value: `${activeRequest.indemnity} MAD` });
      }
      return fields;
    }

    if (activeRequest.documentType === "attestation_scolarite") {
      return [
        {
          label: "Organisme destinataire",
          value: activeRequest.targetOrganization || "Usage standard",
        },
        {
          label: "Nombre d'exemplaires",
          value: String(activeRequest.copiesCount ?? 1),
        },
        {
          label: "Année universitaire",
          value: activeRequest.academicYear || "Année en cours",
        },
      ];
    }

    if (activeRequest.documentType === "attestation_reussite") {
      return [
        { label: "Année universitaire", value: activeRequest.academicYear || "—" },
      ];
    }

    return [
      { label: "Année universitaire", value: activeRequest.academicYear || "—" },
      { label: "Semestre concerné", value: activeRequest.semester || "—" },
    ];
  }, [activeRequest]);

  const actionDialogs = (
    <>
      <Dialog
        open={!!decision}
        onOpenChange={(open) => {
          if (!open) {
            setDecision(null);
            setDecisionRequest(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-sans">
              {decision === "accept" ? "Confirmer la validation" : "Confirmer le refus"}
            </DialogTitle>
            <DialogDescription>
              {decision === "accept"
                ? "La génération du PDF Template_X et l'envoi N2 seront déclenchés."
                : "Le motif sera enregistré et une notification N3 sera envoyée à l'étudiant."}
            </DialogDescription>
          </DialogHeader>

          {decision === "reject" && (
            <div className="space-y-2">
              <Label htmlFor="decision-reason">Motif obligatoire</Label>
              <Textarea
                id="decision-reason"
                value={decisionReason}
                onChange={(event) => setDecisionReason(event.target.value)}
                rows={5}
                placeholder="Indiquez le motif..."
              />
            </div>
          )}

          {decision === "reject" && decisionMissingCriteria && (
            <p className="whitespace-pre-line rounded-md bg-muted p-3 text-xs text-muted-foreground">
              Les critères suivants manquent :{"\n"}
              {decisionMissingCriteria}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDecision(null);
                setDecisionRequest(null);
              }}
              disabled={isSubmitting}
            >
              Annuler
            </Button>
            <Button
              type="button"
              variant={decision === "reject" ? "destructive" : "default"}
              onClick={confirmDecision}
              disabled={isSubmitting || (decision === "reject" && !decisionReason.trim())}
              className="gap-1.5"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!previewRequest}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewRequest(null);
            setPreviewUrl((currentUrl) => {
              if (currentUrl) URL.revokeObjectURL(currentUrl);
              return null;
            });
          }
        }}
      >
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle className="font-sans">Aperçu PDF</DialogTitle>
            <DialogDescription>{previewName}</DialogDescription>
          </DialogHeader>
          {previewRequest && previewUrl && (
            <iframe
              ref={previewFrame}
              src={previewUrl}
              title="Aperçu du document PDF"
              className="h-[65vh] w-full rounded border"
            />
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => previewFrame.current?.contentWindow?.print()}
              className="gap-1.5"
            >
              <Printer className="h-4 w-4" />
              Imprimer
            </Button>
            {previewRequest && (
              <Button
                onClick={() => handleDownload(previewRequest)}
                className="gap-1.5"
              >
                <Download className="h-4 w-4" />
                Télécharger
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  if (historyMode) {
    const showProcessor = currentAdmin?.role === "ADMIN";
    const showHistoryPdf = showProcessor || currentAdmin?.role === "AGENT";
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-transparent">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="w-[120px] px-3 py-3 text-sm font-semibold text-primary">Réf.</th>
                <th className="w-[150px] px-3 py-3 text-sm font-semibold text-primary">Étudiant</th>
                <th className="w-[180px] px-3 py-3 text-sm font-semibold text-primary">Document</th>
                <th className="w-[110px] px-3 py-3 text-sm font-semibold text-primary">État</th>
                {showProcessor && <th className="px-3 py-3 text-sm font-semibold text-primary">Traité par</th>}
                {showHistoryPdf && <th className="px-3 py-3 text-right text-sm font-semibold text-primary">PDF</th>}
              </tr>
            </thead>
            <tbody>
              {displayRequests.length === 0 ? (
                <tr>
                  <td colSpan={4 + Number(showProcessor) + Number(showHistoryPdf)} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Aucune demande trouvée
                  </td>
                </tr>
              ) : (
                displayRequests.map((request) => (
                  <tr key={request.id} className="border-b border-border last:border-b-0">
                    <td className="w-[120px] px-3 py-3 align-top font-mono text-sm font-semibold text-foreground">
                      {request.referenceNumber}
                    </td>
                    <td className="w-[150px] px-3 py-3 align-top text-sm font-medium text-foreground">
                      {request.student.firstName} {request.student.lastName}
                    </td>
                    <td className="w-[180px] px-3 py-3 align-top text-sm text-foreground">
                      {documentTypeLabels[request.documentType]}
                    </td>
                    <td className="w-[110px] px-3 py-3 align-top">
                      <Badge
                        variant="outline"
                        className={cn("rounded-full px-3 py-1 text-xs font-semibold", statusColors[request.status])}
                      >
                        {statusLabels[request.status]}
                      </Badge>
                    </td>
                    {showProcessor && (
                      <td className="px-3 py-3 align-top text-sm">
                        <div className="font-medium">{request.processedBy?.name || "Non renseigné"}</div>
                        <div className="text-xs text-muted-foreground">{request.serviceName}</div>
                      </td>
                    )}
                    {showHistoryPdf && (
                      <td className="px-3 py-3 text-right align-top">
                        {request.status === "accepted" ? (
                          <Button type="button" variant="outline" size="sm" className="gap-1.5"
                            aria-label={`Voir le PDF de la demande ${request.referenceNumber}`}
                            onClick={() => handleDownload(request, true)}>
                            <Eye className="h-4 w-4" />
                            Voir le PDF
                          </Button>
                        ) : (
                          <span className="text-sm text-muted-foreground">Aucun PDF délivré</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {showHistoryPdf && actionDialogs}
        {enablePagination && pagination.totalPages > 1 && (
          <div className="border-t border-border px-3 pb-3 pt-1">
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
      </div>
    );
  }

  if (mode === "list") {
    return (
      <>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="px-3 py-3 text-sm font-semibold text-primary">Réf.</th>
                <th className="px-3 py-3 text-sm font-semibold text-primary">Étudiant</th>
                <th className="px-3 py-3 text-sm font-semibold text-primary">Document</th>
                <th className="px-3 py-3 text-sm font-semibold text-primary">Date</th>
                <th className="px-3 py-3 text-sm font-semibold text-primary">État</th>
                <th className="px-3 py-3 text-right text-sm font-semibold text-primary">Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Aucune demande trouvée
                  </td>
                </tr>
              ) : (
                displayRequests.map((request) => (
                  <tr key={request.id} className="border-b border-border last:border-b-0">
                    <td className="whitespace-nowrap px-3 py-3 align-middle font-mono text-sm font-semibold text-foreground">
                      {request.referenceNumber}
                    </td>
                    <td className="px-3 py-3 align-middle text-sm font-medium text-foreground">
                      {request.student.firstName} {request.student.lastName}
                    </td>
                    <td className="px-3 py-3 align-middle text-sm text-foreground">
                      {documentTypeLabels[request.documentType]}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 align-middle text-sm text-foreground">
                      {formatSafeDate(request.createdAt, "dd/MM/yyyy")}
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <Badge
                        variant="outline"
                        className={cn("rounded-full px-3 py-1 text-xs font-semibold", statusColors[request.status])}
                      >
                        {statusLabels[request.status]}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button asChild variant="outline" size="sm" className="gap-1.5">
                          <Link to={`/admin/demandes/${request.id}`}>
                            <FileText className="h-4 w-4" />
                            Voir
                          </Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {enablePagination && pagination.totalPages > 1 && (
          <div className="border-t border-border px-3 pb-3 pt-1">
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
      </div>
      {actionDialogs}
      </>
    );
  }

  return (
    <>
      {currentAdmin?.role === "ADMIN" && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-primary/30 bg-muted/40 px-4 py-3 text-sm text-primary">
          <ShieldAlert className="h-5 w-5 shrink-0 text-primary" />
          <span>
            <strong>Supervision uniquement :</strong> lecture seule. Les décisions sont réservées au service compétent.
          </span>
        </div>
      )}

      <div className={cn("grid gap-5", mode === "detail" ? "grid-cols-1" : "xl:grid-cols-[minmax(300px,35%)_1fr]")}>
        {/* Colonne gauche : Liste structurée des demandes */}
        {mode !== "detail" && (
        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
            <div>
              <p className="font-sans text-sm font-semibold text-foreground">
                Liste des demandes
              </p>
              <p className="text-xs text-muted-foreground">
                {requests.length} résultat(s)
              </p>
            </div>
            <Badge variant="outline" className="rounded-full bg-card text-[11px] font-semibold">
              File active
            </Badge>
          </div>

          <div className="flex-1 space-y-2.5 p-3">
            {displayRequests.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <FileText className="mb-2 h-8 w-8 text-muted-foreground/50" />
                <p className="text-sm font-medium text-foreground">Aucune demande trouvée</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ajustez les filtres ou la recherche pour afficher d'autres dossiers.
                </p>
              </div>
            ) : (
              displayRequests.map((request) => {
                const isSelected = activeRequest?.id === request.id;
                return (
                  <button
                    key={request.id}
                    type="button"
                    onClick={() => selectRequest(request)}
                    className={cn(
                      "group relative w-full rounded-xl border p-3.5 text-left transition-all",
                      isSelected
                        ? "border-blue-600 bg-blue-600/10 shadow-sm ring-1 ring-blue-600/20"
                        : "border-border bg-card hover:border-blue-600/60 hover:bg-muted/50"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {request.student.firstName} {request.student.lastName}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                          <span className="font-mono font-medium text-foreground">
                            {request.referenceNumber}
                          </span>
                          <span>•</span>
                          <span>Apogée {request.student.apogee}</span>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold", statusColors[request.status])}
                      >
                        {statusLabels[request.status]}
                      </Badge>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                      <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        {isStage(request) ? (
                          <Briefcase className="h-3.5 w-3.5 shrink-0 text-primary" />
                        ) : (
                          <GraduationCap className="h-3.5 w-3.5 shrink-0 text-primary" />
                        )}
                        <span className="truncate">
                          {documentTypeLabels[request.documentType]}
                          {isStage(request) && request.stageType ? ` (${request.stageType})` : ""}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                        <span>{formatSafeDate(request.createdAt, "dd MMM")}</span>
                        <ChevronRight
                          className={cn(
                            "h-3.5 w-3.5 transition-transform",
                            isSelected ? "translate-x-0.5 text-primary" : "text-muted-foreground group-hover:translate-x-0.5"
                          )}
                        />
                      </div>
                    </div>

                  </button>
                );
              })
            )}
          </div>

          {enablePagination && pagination.totalPages > 1 && (
            <div className="border-t border-border bg-card px-3 pb-3 pt-1">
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
        </div>
        )}

        {/* Colonne droite : Panneau structuré de traitement */}
        <div className="rounded-xl border border-border bg-card">
          {!activeRequest ? (
            <div className="flex min-h-[460px] flex-col items-center justify-center p-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
                <FileText className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-foreground">Aucune demande sélectionnée</p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Sélectionnez un dossier dans la liste de gauche pour consulter les informations de l'étudiant, contrôler la checklist et statuer.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {/* 1. En-tête du dossier */}
              <div className="flex flex-col gap-4 bg-muted/40 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-sm font-bold text-white shadow-sm">
                    {(activeRequest.student.firstName?.[0] || "E").toUpperCase()}
                    {(activeRequest.student.lastName?.[0] || "T").toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-sans text-xl font-bold text-foreground">
                        {activeRequest.student.firstName} {activeRequest.student.lastName}
                      </h2>
                      <Badge
                        variant="outline"
                        className={cn("rounded-full px-3 py-0.5 text-xs font-semibold", statusColors[activeRequest.status])}
                      >
                        {statusLabels[activeRequest.status]}
                      </Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        {isStage(activeRequest) ? (
                          <Briefcase className="h-3.5 w-3.5 text-primary" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 text-primary" />
                        )}
                        {documentTypeLabels[activeRequest.documentType]}
                      </span>
                      <span className="font-mono">{activeRequest.referenceNumber}</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Déposée le {formatSafeDate(activeRequest.createdAt, "dd MMM yyyy 'à' HH:mm")}
                      </span>
                    </div>
                  </div>
                </div>

              </div>

              <div className="space-y-6 p-5">
                {/* 2. Section Informations de l'étudiant */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600/10 text-primary">
                      <User className="h-4 w-4" />
                    </div>
                    <h3 className="font-sans text-sm font-semibold uppercase tracking-wide text-foreground">
                      Dossier étudiant
                    </h3>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {studentFields.map((field) => (
                      <DetailItem
                        key={field.label}
                        label={field.label}
                        value={field.value}
                        mono={field.mono}
                      />
                    ))}
                  </div>
                </section>

                {/* 3. Section Détails spécifiques de la demande */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600/10 text-primary">
                      {isStage(activeRequest) ? (
                        <Briefcase className="h-4 w-4" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                    </div>
                    <h3 className="font-sans text-sm font-semibold uppercase tracking-wide text-foreground">
                      {isStage(activeRequest)
                        ? "Informations de la convention de stage"
                        : "Détails du document demandé"}
                    </h3>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {requestSpecificFields.map((field) => (
                      <DetailItem
                        key={field.label}
                        label={field.label}
                        value={field.value}
                      />
                    ))}
                  </div>
                </section>

                {/* 4. Section Checklist de conformité */}
                <section className="rounded-xl border border-border bg-muted/40 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/10 text-primary">
                        <FileCheck2 className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-sans text-sm font-semibold text-foreground">Checklist de conformité</h3>
                        <p className="text-xs text-muted-foreground">
                          Contrôles automatiques du système et vérifications de l'agent
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-semibold tabular-nums",
                        hasMissingCriteria
                          ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                      )}
                    >
                      {checkedCount} / {criteria.length} validés
                    </Badge>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {criteria.map((item) => (
                      <label
                        key={item.id}
                        className={cn(
                          "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors",
                          item.checked
                            ? "border-emerald-200/80 bg-card dark:border-emerald-500/30"
                            : "border-border bg-card",
                          item.source === "Agent" && !isReadOnly && processable
                            ? "cursor-pointer hover:border-blue-600/50"
                            : "cursor-default"
                        )}
                      >
                        <Checkbox
                          checked={item.checked}
                          disabled={item.source === "Auto" || isReadOnly || !processable}
                          onCheckedChange={(checked) =>
                            setCriteria((items) =>
                              items.map((current) =>
                                current.id === item.id && current.source === "Agent"
                                  ? { ...current, checked: checked === true }
                                  : current
                              )
                            )
                          }
                        />
                        <span className="flex-1 text-xs font-medium text-foreground sm:text-sm">
                          {item.label}
                        </span>
                        <Badge
                          variant={item.source === "Auto" ? "secondary" : "outline"}
                          className="shrink-0 text-[10px]"
                        >
                          {item.source}
                        </Badge>
                      </label>
                    ))}
                  </div>

                  {activeRequest.status === "pending" && hasMissingCriteria && (
                    <p className="mt-3 text-xs font-medium text-destructive">
                      Erreur : certains critères de conformité ne sont pas validés par le système.
                    </p>
                  )}
                </section>

                <div className="-mt-6 flex flex-wrap items-center justify-end gap-2 border-0 pt-0">
                  <Button
                type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownload(activeRequest, true)}
                    className="gap-1.5"
                  >
                    <Eye className="h-4 w-4" />
                    Aperçu PDF
                  </Button>
                  <Button
                type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownload(activeRequest)}
                    className="gap-1.5"
                  >
                    <Download className="h-4 w-4" />
                    Télécharger
                  </Button>
                  {!isReadOnly && activeRequest.status === "pending" && canProcessRequest(activeRequest) && (
                    <>
                      <Button
                        type="button"
                        variant="success"
                        size="sm"
                        onClick={() => openDecision("accept", activeRequest)}
                        className="gap-1.5"
                      >
                        <CheckCircle className="h-4 w-4" />
                        Accepter
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => openDecision("reject", activeRequest)}
                        className="gap-1.5"
                      >
                        <XCircle className="h-4 w-4" />
                        Refuser
                      </Button>
                    </>
                  )}
                </div>

                {/* 5. Motif associé au refus */}
                {activeRequest.rejectionReason && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
                    <p className="font-semibold text-destructive">Motif associé</p>
                    <p className="mt-1 whitespace-pre-line text-foreground">
                      {activeRequest.rejectionReason}
                    </p>
                  </div>
                )}

                {/* 6. Chronologie de la demande */}
                <section className="space-y-3 pt-1">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600/10 text-primary">
                      <History className="h-4 w-4" />
                    </div>
                    <h3 className="font-sans text-sm font-semibold uppercase tracking-wide text-foreground">
                      Chronologie de la demande
                    </h3>
                  </div>

                  {isLoadingHistory ? (
                    <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Chargement de l'historique...
                    </div>
                  ) : historyItems.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                      Aucun événement consigné.
                    </p>
                  ) : (
                    <div className="space-y-3 border-l-2 border-border pl-4">
                      {historyItems.map((item) => {
                        const deliveryFailed =
                          item.action === "ENVOI" && /échec|echec/i.test(item.comment || "");

                        return (
                          <article
                            key={item.id}
                            className={cn(
                              "relative rounded-xl border p-3.5",
                              deliveryFailed
                                ? "border-destructive/30 bg-destructive/10"
                                : "border-border bg-muted/40"
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "absolute -left-[25px] top-4 h-3 w-3 rounded-full border-2 border-background",
                                deliveryFailed ? "bg-rose-700" : "bg-blue-600"
                              )}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline" className="text-xs font-semibold">
                                  {item.action}
                                </Badge>
                                {deliveryFailed && (
                                  <Badge variant="destructive" className="text-xs">
                                    Échec d’envoi
                                  </Badge>
                                )}
                              </div>
                              <time className="text-xs text-muted-foreground">
                                {formatSafeDate(item.date, "dd MMM yyyy 'à' HH:mm")}
                              </time>
                            </div>
                            <p className="mt-2 text-sm text-foreground">{item.comment || "—"}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {item.accountName || "Système"}
                            </p>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}
        </div>
      </div>
      {actionDialogs}
    </>
  );
}
