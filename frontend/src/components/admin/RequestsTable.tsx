import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { CheckCircle, ChevronRight, Download, Eye, FileCheck2, History, Loader2, Mail, Printer, RotateCcw, ShieldAlert, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TablePagination } from "./TablePagination";
import { usePagination } from "@/hooks/usePagination";
import { DocumentRequest, RequestHistoryItem, documentTypeLabels, statusLabels } from "@/types";
import { useApp } from "@/contexts/AppContext";
import { downloadDocument, getRequestHistory, sendEmailToStudent } from "@/lib/api";
import { toast } from "sonner";

interface RequestsTableProps {
  requests: DocumentRequest[];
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
  pending: "bg-[#fff4d6] text-[#9a6500] border-[#f2d27a]",
  accepted: "bg-[#e8f8ef] text-[#138a5b] border-[#b9e7ce]",
  rejected: "bg-[#fde8ea] text-[#d22c3c] border-[#f2b9bf]",
};

const isStage = (request: DocumentRequest) => request.documentType === "convention_stage";

const maskCin = (cin: string) => {
  if (!cin) return "—";
  if (cin.length <= 3) return "***";
  return `${cin.slice(0, 2)}${"*".repeat(Math.max(2, cin.length - 4))}${cin.slice(-2)}`;
};

function criteriaFor(request: DocumentRequest): Criterion[] {
  const criteria: Criterion[] = [
    { id: "identity", label: "Identité et dossier étudiant vérifiés", source: "Auto", checked: true },
    { id: "fees", label: "Frais d'inscription réglés", source: "Auto", checked: request.student.fraisPayes !== false },
    { id: "results", label: "Résultats / situation pédagogique à jour", source: "Auto", checked: request.student.resultatsPublies !== false },
    { id: "documents", label: "Pièces justificatives contrôlées", source: "Agent", checked: false },
    { id: "data", label: "Informations de la demande conformes", source: "Agent", checked: false },
  ];
  if (isStage(request)) {
    criteria.splice(2, 1,
      { id: "overlap", label: "Aucun chevauchement de stage détecté", source: "Auto", checked: request.hasOverlap !== true },
      { id: "duration", label: "Durée du stage conforme", source: "Auto", checked: request.stageDurationValid !== false },
    );
    criteria.push({ id: "convention", label: "Convention et informations entreprise contrôlées", source: "Agent", checked: false });
  } else {
    criteria.splice(2, 0, { id: "insurance", label: "Assurance étudiante réglée", source: "Auto", checked: request.student.assurancePayee !== false });
  }
  return criteria;
}

export function RequestsTable({ requests, showActions = true, enablePagination = false, itemsPerPage = 10, historyMode = false }: RequestsTableProps) {
  const { updateRequestStatus, currentAdmin } = useApp();
  const [selectedRequest, setSelectedRequest] = useState<DocumentRequest | null>(requests[0] ?? null);
  const [criteria, setCriteria] = useState<Criterion[]>(() => requests[0] ? criteriaFor(requests[0]) : []);
  const [historyItems, setHistoryItems] = useState<RequestHistoryItem[]>([]);
  const [historySummaries, setHistorySummaries] = useState<Record<string, string>>({});
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [decision, setDecision] = useState<"accept" | "reject" | "reopen" | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sendingEmail, setSendingEmail] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState("");
  const previewFrame = useRef<HTMLIFrameElement>(null);
  const pagination = usePagination({ data: requests, itemsPerPage: enablePagination ? itemsPerPage : requests.length || 1 });
  const displayRequests = enablePagination ? pagination.paginatedData : requests;
  const isReadOnly = currentAdmin?.role === "ADMIN" || (!historyMode && !showActions);
  const hasMissingCriteria = criteria.some((item) => !item.checked);
  const missingCriteria = criteria.filter((item) => !item.checked).map((item) => `- ${item.label}`).join("\n");

  useEffect(() => {
    const refreshedRequest = selectedRequest && requests.find((request) => request.id === selectedRequest.id);
    if (!refreshedRequest) setSelectedRequest(requests[0] ?? null);
    else if (refreshedRequest !== selectedRequest) setSelectedRequest(refreshedRequest);
  }, [requests, selectedRequest]);

  useEffect(() => {
    if (!selectedRequest) { setCriteria([]); setHistoryItems([]); return; }
    setCriteria(criteriaFor(selectedRequest));
    setIsLoadingHistory(true);
    getRequestHistory(selectedRequest.id).then(setHistoryItems).catch(() => setHistoryItems([])).finally(() => setIsLoadingHistory(false));
  }, [selectedRequest]);

  useEffect(() => {
    if (!historyMode || requests.length === 0) {
      setHistorySummaries({});
      return;
    }
    let cancelled = false;
    Promise.all(requests.map(async (request) => {
      try {
        const items = await getRequestHistory(request.id);
        const last = items[items.length - 1];
        return [request.id, last ? `${last.action} — ${last.comment || "Événement enregistré"}` : "Aucun événement"] as const;
      } catch {
        return [request.id, "Historique indisponible"] as const;
      }
    })).then((entries) => {
      if (!cancelled) setHistorySummaries(Object.fromEntries(entries));
    });
    return () => { cancelled = true; };
  }, [historyMode, requests]);

  useEffect(() => () => { if (previewUrl) window.URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const activeRequest = selectedRequest;
  const processable = activeRequest && currentAdmin?.role === "AGENT" && ((currentAdmin.serviceCode === "CONVENTION_STAGE" && isStage(activeRequest)) || (currentAdmin.serviceCode === "SCOLARITE" && !isStage(activeRequest)));

  const selectRequest = (request: DocumentRequest) => { setSelectedRequest(request); setDecision(null); setDecisionReason(""); };
  const refreshHistory = async (request: DocumentRequest) => { try { setHistoryItems(await getRequestHistory(request.id)); } catch { setHistoryItems([]); } };

  const handleDownload = async (request: DocumentRequest, preview = false) => {
    try {
      const blob = await downloadDocument(request.id);
      const url = window.URL.createObjectURL(blob);
      const name = `document_${request.referenceNumber}.pdf`;
      if (preview) { if (previewUrl) window.URL.revokeObjectURL(previewUrl); setPreviewUrl(url); setPreviewName(name); }
      else { const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click(); window.URL.revokeObjectURL(url); toast.success("Document téléchargé avec succès"); }
    } catch { toast.error("Erreur lors du téléchargement du document"); }
  };

  const handleSendEmail = async (request: DocumentRequest) => {
    if (!currentAdmin) return;
    setSendingEmail(request.id);
    try { const result = await sendEmailToStudent(request.id, String(currentAdmin.id)); result.sent ? toast.success(`Email envoyé à ${request.student.email}`) : toast.warning(result.message); }
    catch { toast.error("Erreur lors de l'envoi de l'email"); }
    finally { setSendingEmail(null); }
  };

  const openDecision = (kind: "accept" | "reject" | "reopen") => {
    if (!activeRequest || isReadOnly || !processable) return;
    setDecision(kind);
    setDecisionReason(kind === "reject" && hasMissingCriteria ? `Critères manquants :\n${missingCriteria}` : "");
  };

  const confirmDecision = async () => {
    if (!activeRequest || !decision || !currentAdmin) return;
    if ((decision === "reject" || decision === "reopen") && !decisionReason.trim()) { toast.error("Un motif est obligatoire."); return; }
    setIsSubmitting(true);
    try {
      const status = decision === "accept" ? "accepted" : decision === "reject" ? "rejected" : "pending";
      await updateRequestStatus(activeRequest.id, status, String(currentAdmin.id), decisionReason.trim() || undefined);
      await refreshHistory(activeRequest);
      toast.success(decision === "accept" ? "Demande validée : PDF généré et e-mail N2 envoyé." : decision === "reject" ? "Demande refusée : notification N3 envoyée." : "Demande réouverte.");
      setDecision(null); setDecisionReason("");
    } catch { toast.error("Impossible d'enregistrer cette décision."); }
    finally { setIsSubmitting(false); }
  };

  const detailFields = useMemo(() => {
    if (!activeRequest) return [] as [string, string][];
    const fields: [string, string][] = [["Référence", activeRequest.referenceNumber], ["Email", activeRequest.student.email], ["Apogée / CIN", `${activeRequest.student.apogee} / ${maskCin(activeRequest.student.cin)}`], ["Filière / niveau", `${activeRequest.student.filiere || "ENSA"} / ${activeRequest.student.niveau || "—"}`]];
    if (isStage(activeRequest)) fields.push(["Entreprise", activeRequest.companyName || "—"], ["Sujet", activeRequest.stageSubject || "—"]);
    else fields.push(["Année universitaire", activeRequest.academicYear || "—"], ["Semestre", activeRequest.semester || "—"]);
    return fields;
  }, [activeRequest]);

  return (
    <>
      {currentAdmin?.role === "ADMIN" && <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#c9d8f5] bg-[#f4f7ff] px-4 py-3 text-sm text-[#1554e9]"><ShieldAlert className="h-5 w-5 shrink-0" /><span><strong>Supervision uniquement :</strong> lecture seule. Les décisions sont réservées au service compétent.</span></div>}
      <div className="grid gap-4 xl:grid-cols-[minmax(280px,34%)_1fr]">
        <div className="rounded-lg border border-[#dbe5f3] bg-white p-3">
          <div className="mb-3 flex items-center justify-between"><div><p className="font-sans font-semibold text-[#0d0f17]">Demandes</p><p className="text-xs text-[#64748b]">{requests.length} résultat(s)</p></div><Badge variant="outline" className="border-[#c9d8f5] bg-[#f4f7ff] text-[#1554e9]">Liste</Badge></div>
          {historyMode && <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Chronologie</div>}
          <div className="space-y-2">
            {displayRequests.length === 0 ? <p className="py-10 text-center text-sm text-[#64748b]">Aucune demande trouvée</p> : displayRequests.map((request) => <button key={request.id} type="button" onClick={() => selectRequest(request)} className={`w-full rounded-lg border p-3 text-left transition hover:border-[#1554e9]/60 ${activeRequest?.id === request.id ? "border-[#1554e9] bg-[#eff5ff] ring-1 ring-[#1554e9]/20" : "border-[#dbe5f3] bg-white"}`}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#0d0f17]">{request.student.firstName} {request.student.lastName}</p><p className="font-mono text-xs text-[#64748b]">{request.referenceNumber}</p></div><ChevronRight className="h-4 w-4 shrink-0 text-[#64748b]" /></div><div className="mt-2 flex items-center justify-between gap-2"><span className="truncate text-xs text-[#64748b]">{documentTypeLabels[request.documentType]}</span><Badge variant="outline" className={`text-[10px] ${statusColors[request.status]}`}>{statusLabels[request.status]}</Badge></div>{historyMode && <p className="mt-2 truncate border-t border-[#dbe5f3] pt-2 text-xs text-[#64748b]"><span className="font-semibold text-[#0d0f17]">Chronologie :</span> {historySummaries[request.id] || "Chargement..."}</p>}</button>)}
          </div>
          {enablePagination && <TablePagination currentPage={pagination.currentPage} totalPages={pagination.totalPages} onPageChange={pagination.goToPage} onPrevious={pagination.previousPage} onNext={pagination.nextPage} canGoPrevious={pagination.canGoPrevious} canGoNext={pagination.canGoNext} startIndex={pagination.startIndex} endIndex={pagination.endIndex} totalItems={pagination.totalItems} />}
        </div>

        <div className="rounded-lg border border-[#dbe5f3] bg-white p-4">
          {!activeRequest ? <div className="flex min-h-[420px] items-center justify-center text-sm text-[#64748b]">Sélectionnez une demande.</div> : <div className="space-y-5">
            <div className="flex flex-col gap-3 border-b border-[#dbe5f3] pb-4 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs uppercase tracking-wide text-[#64748b]">Panneau de traitement</p><h2 className="font-sans text-xl font-bold text-[#0d0f17]">{activeRequest.student.firstName} {activeRequest.student.lastName}</h2><p className="text-sm text-[#64748b]">{documentTypeLabels[activeRequest.documentType]} · {activeRequest.referenceNumber}</p></div><Badge variant="outline" className={statusColors[activeRequest.status]}>{statusLabels[activeRequest.status]}</Badge></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{detailFields.map(([label, value]) => <div key={label} className="min-w-0 rounded-md bg-[#f4f7ff] p-3"><p className="text-xs text-[#64748b]">{label}</p><p className="mt-1 break-words text-sm font-medium text-[#0d0f17] [overflow-wrap:anywhere]">{value}</p></div>)}</div>
            <section className="rounded-lg border border-[#dbe5f3] bg-[#f7f9ff] p-4"><div className="mb-3 flex items-center justify-between"><div><h3 className="font-sans font-semibold text-[#0d0f17]">Checklist de conformité</h3><p className="text-xs text-[#64748b]">Contrôles automatiques et validation de l'agent</p></div><FileCheck2 className="h-5 w-5 text-[#1554e9]" /></div><div className="space-y-2">{criteria.map((item) => <label key={item.id} className="flex items-center gap-3 rounded-md border border-[#dbe5f3] bg-white p-2.5 text-sm text-[#0d0f17]"><Checkbox checked={item.checked} disabled={item.source === "Auto" || isReadOnly || !processable} onCheckedChange={(checked) => setCriteria((items) => items.map((current) => current.id === item.id && current.source === "Agent" ? { ...current, checked: checked === true } : current))} /><span className="flex-1">{item.label}</span><Badge variant={item.source === "Auto" ? "secondary" : "outline"}>{item.source}</Badge></label>)}</div>{activeRequest.status === "pending" && hasMissingCriteria && !isReadOnly && <p className="mt-3 text-xs text-[#9a6500]">Complétez tous les critères avant de valider.</p>}</section>
            {activeRequest.rejectionReason && <div className="rounded-lg border border-[#f2b9bf] bg-[#fde8ea] p-3 text-sm text-[#d22c3c]"><p className="font-semibold">Motif associé</p><p className="mt-1 whitespace-pre-line">{activeRequest.rejectionReason}</p></div>}
            {!isReadOnly && processable && <div className="flex flex-wrap gap-2">{activeRequest.status === "pending" && <><Button variant="success" className="bg-[#dff4e8] text-[#138a5b] shadow-none hover:bg-[#ccebd9]" disabled={hasMissingCriteria} onClick={() => openDecision("accept")}><CheckCircle /> Valider</Button><Button variant="outline" className="border-[#d22c3c] bg-white text-[#d22c3c] shadow-none hover:bg-[#fde8ea]" onClick={() => openDecision("reject")}><XCircle /> Refuser</Button></>}{(activeRequest.status === "accepted" || activeRequest.status === "rejected") && <Button variant="outline" className="border-[#1554e9] text-[#1554e9] shadow-none hover:bg-[#eff5ff]" onClick={() => openDecision("reopen")}><RotateCcw /> Réouvrir (motivé)</Button>}</div>}
            <div className="flex flex-wrap gap-2 border-t border-[#dbe5f3] pt-4">{(activeRequest.status === "pending" || activeRequest.status === "accepted") && <><Button variant="outline" className="border-[#1554e9] bg-white text-[#1554e9] shadow-none hover:bg-[#eff5ff]" onClick={() => handleDownload(activeRequest, true)}><Eye /> Aperçu PDF</Button><Button variant="ghost" className="border border-[#1554e9] bg-[#1554e9] text-white shadow-none hover:bg-[#0f47cf]" onClick={() => handleDownload(activeRequest)}><Download /> Télécharger</Button></>}{activeRequest.status === "accepted" && <Button variant="ghost" className="text-[#1554e9] hover:bg-[#eff5ff]" disabled={sendingEmail === activeRequest.id} onClick={() => handleSendEmail(activeRequest)}><Mail /> {sendingEmail === activeRequest.id ? "Envoi..." : "Relancer l'e-mail"}</Button>}</div>
            <section>
              <div className="mb-3 flex items-center gap-2">
                <History className="h-4 w-4 text-[#1554e9]" />
                <h3 className="font-sans font-semibold text-[#0d0f17]">Chronologie de la demande</h3>
              </div>
              {isLoadingHistory ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : historyItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun événement consigné.</p>
              ) : (
                <div className="space-y-3 border-l-2 border-[#dbe5f3] pl-4">
                  {historyItems.map((item) => {
                    const deliveryFailed = item.action === "ENVOI" && /échec|echec/i.test(item.comment || "");

                    return (
                      <article
                        key={item.id}
                        className={`relative rounded-lg border p-3 ${
                          deliveryFailed
                            ? "border-[#f2b9bf] bg-[#fde8ea]"
                            : "border-[#dbe5f3] bg-[#f7f9ff]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute -left-[25px] top-4 h-3 w-3 rounded-full border-2 border-background ${
                            deliveryFailed ? "bg-[#d22c3c]" : "bg-[#1554e9]"
                          }`}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="text-xs">{item.action}</Badge>
                            {deliveryFailed && (
                              <Badge variant="destructive" className="text-xs">Échec d’envoi</Badge>
                            )}
                          </div>
                          <time className="text-xs text-muted-foreground">
                            {format(new Date(item.date), "dd MMM yyyy 'à' HH:mm", { locale: fr })}
                          </time>
                        </div>
                        <p className="mt-2 text-sm">{item.comment || "—"}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.accountName || "Système"}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>}
        </div>
      </div>

      <Dialog open={!!decision} onOpenChange={(open) => !open && setDecision(null)}><DialogContent><DialogHeader><DialogTitle>{decision === "accept" ? "Confirmer la validation" : decision === "reject" ? "Confirmer le refus" : "Réouvrir la demande"}</DialogTitle><DialogDescription>{decision === "accept" ? "La génération du PDF Template_X et l'envoi N2 seront déclenchés." : decision === "reject" ? "Le motif sera enregistré et une notification N3 sera envoyée à l'étudiant." : "La demande repassera en attente et le motif sera journalisé."}</DialogDescription></DialogHeader>{(decision === "reject" || decision === "reopen") && <div className="space-y-2"><Label htmlFor="decision-reason">Motif obligatoire</Label><Textarea id="decision-reason" value={decisionReason} onChange={(event) => setDecisionReason(event.target.value)} rows={5} placeholder="Indiquez le motif..." /></div>}{decision === "reject" && hasMissingCriteria && <p className="whitespace-pre-line rounded-md bg-muted p-3 text-xs text-muted-foreground">Les critères suivants manquent :{`\n`}{missingCriteria}</p>}<DialogFooter><Button variant="outline" onClick={() => setDecision(null)} disabled={isSubmitting}>Annuler</Button><Button variant={decision === "reject" ? "destructive" : "default"} onClick={confirmDecision} disabled={isSubmitting || ((decision === "reject" || decision === "reopen") && !decisionReason.trim())}>{isSubmitting ? <Loader2 className="animate-spin" /> : <CheckCircle />} Confirmer</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={!!previewUrl} onOpenChange={(open) => { if (!open) { if (previewUrl) window.URL.revokeObjectURL(previewUrl); setPreviewUrl(null); } }}><DialogContent className="max-w-5xl"><DialogHeader><DialogTitle>Aperçu PDF</DialogTitle><DialogDescription>{previewName}</DialogDescription></DialogHeader>{previewUrl && <iframe ref={previewFrame} src={previewUrl} title="Aperçu du document PDF" className="h-[65vh] w-full rounded border" />}<DialogFooter><Button variant="outline" onClick={() => previewFrame.current?.contentWindow?.print()}><Printer /> Imprimer</Button>{previewUrl && <Button onClick={() => { const anchor = document.createElement("a"); anchor.href = previewUrl; anchor.download = previewName; anchor.click(); }}><Download /> Télécharger</Button>}</DialogFooter></DialogContent></Dialog>
    </>
  );
}
