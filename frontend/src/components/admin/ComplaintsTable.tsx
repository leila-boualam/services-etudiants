import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Loader2, Send, Eye } from "lucide-react";
import { toast } from "sonner";
import { Complaint, ComplaintResult, documentTypeLabels } from "@/types";
import { useApp } from "@/contexts/AppContext";
import { getComplaintDetails, type ComplaintDetails } from "@/lib/api";
import { TablePagination } from "./TablePagination";
import { usePagination } from "@/hooks/usePagination";

/**
 * Réclamations côté personnel — mise en page de la maquette :
 *   panneau gauche : tableau (Réf. | Demande | Étudiant | Nature | État), ligne cliquable
 *   panneau droit  : détail + traitement (Résultat, Réponse e-mail N5, « Clôturer et répondre »)
 *
 * Droits (RG16) : seuls les AGENTS du service concerné répondent.
 * L'administrateur de la plateforme consulte en lecture seule.
 */

type ChipTone = "wa" | "bl" | "ok" | "ko";
const chipTone: Record<ChipTone, string> = {
  wa: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  bl: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  ok: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  ko: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

export function Chip({ tone, children }: { tone: ChipTone; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-bold ${chipTone[tone]}`}
    >
      {children}
    </span>
  );
}

/** État d'une réclamation : Ouverte | Escaladée | Clôturée (§9.5) */
export function ComplaintStateChip({ complaint }: { complaint: Pick<Complaint, "dbStatus" | "status" | "ageDays"> }) {
  const state = complaint.dbStatus ?? (complaint.status === "pending" ? "Ouverte" : "Clôturée");
  if (state === "Escaladée") {
    return <Chip tone="ko">Escaladée{complaint.ageDays != null ? ` · ${complaint.ageDays} j` : ""}</Chip>;
  }
  return <Chip tone={state === "Ouverte" ? "wa" : "ok"}>{state}</Chip>;
}

const INP =
  "w-full rounded-[10px] border border-input bg-background px-3 py-2.5 text-[13.5px] text-foreground outline-none transition focus:border-blue-600";
const FLD = "mb-1 mt-3 block text-[12.5px] font-semibold text-muted-foreground";
const BTN =
  "inline-flex items-center justify-center gap-2 rounded-full bg-blue-600 px-[22px] py-[11px] text-[13.5px] font-bold text-white transition hover:-translate-y-px hover:bg-blue-700 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40";
const SUBSEC = "mt-3 rounded-xl border border-border bg-background p-3.5";
const SUBSEC_TITLE = "m-0 mb-2 font-sans text-[13px] font-extrabold text-blue-600 dark:text-blue-400";
const MSG = "mt-3 rounded-[10px] px-3 py-2.5 text-[12.5px] leading-normal";

const fmt = (d?: Date | string | null) => (d ? format(new Date(d), "dd/MM/yyyy") : "—");

// ---------------------------------------------------------------------------
// Tableau (panneau de gauche)
// ---------------------------------------------------------------------------

interface ComplaintsTableProps {
  complaints: Complaint[];
  selectedId?: string | null;
  onSelect?: (complaint: Complaint) => void;
  enablePagination?: boolean;
  itemsPerPage?: number;
}

export function ComplaintsTable({
  complaints,
  selectedId,
  onSelect,
  enablePagination = false,
  itemsPerPage = 8,
}: ComplaintsTableProps) {
  const pagination = usePagination({
    data: complaints,
    itemsPerPage: enablePagination ? itemsPerPage : Math.max(complaints.length, 1),
  });
  const rows = enablePagination ? pagination.paginatedData : complaints;

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              {["Réf.", "Demande", "Étudiant", "Nature", "État"].map((h, i, arr) => (
                <th
                  key={h}
                  className={`bg-muted/50 px-2 py-[9px] text-left text-xs font-bold text-muted-foreground ${
                    i === 0 ? "rounded-l-lg" : ""
                  } ${i === arr.length - 1 ? "rounded-r-lg" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="border-t border-border px-2 py-6 text-center text-muted-foreground">
                  Aucune réclamation.
                </td>
              </tr>
            ) : (
              rows.map((c) => {
                const sel = c.id === selectedId;
                const td = `border-t border-border px-2 py-2.5 align-middle transition ${
                  sel ? "bg-blue-500/10" : "group-hover:bg-muted/50"
                }`;
                return (
                  <tr key={c.id} className="group cursor-pointer" onClick={() => onSelect?.(c)}>
                    <td className={td}>
                      <b>{c.referenceNumber}</b>
                    </td>
                    <td className={td}>{c.relatedRequestNumber ?? "—"}</td>
                    <td className={`${td} max-w-[180px] truncate`}>{c.studentEmail}</td>
                    <td className={td}>{c.nature || "Retard"}</td>
                    <td className={td}>
                      <ComplaintStateChip complaint={c} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {enablePagination && pagination.totalPages > 1 && (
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
    </div>
  );
}

// ---------------------------------------------------------------------------
// Détail + traitement (panneau de droite)
// ---------------------------------------------------------------------------

export function ComplaintDetail({ complaint }: { complaint: Complaint | null }) {
  const { respondToComplaint, refetchComplaints, currentAdmin } = useApp();
  const [details, setDetails] = useState<ComplaintDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [resultat, setResultat] = useState<ComplaintResult>("Fondée");
  const [response, setResponse] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const id = complaint?.id;

  useEffect(() => {
    setDetails(null);
    setResultat("Fondée");
    setResponse("");
    setError(null);
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    getComplaintDetails(id)
      .then((d) => !cancelled && setDetails(d))
      .catch(() => !cancelled && toast.error("Impossible de charger les détails de la réclamation"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!complaint) {
    return <h3 className="m-0 font-sans text-[15.5px] font-extrabold">Aucune réclamation</h3>;
  }
  if (loading || !details) {
    return (
      <div className="flex items-center gap-2 py-6 text-[13px] text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Chargement...
      </div>
    );
  }

  const closed = details.status === "resolved";
  const isStage = details.documentType === "convention_stage";

  // RG16 : seul un AGENT du service concerné peut répondre ; l'administrateur consulte seulement
  const canAnswer =
    !closed &&
    currentAdmin?.role === "AGENT" &&
    details.documentType !== undefined &&
    currentAdmin.documentTypes?.some((type) => type === details.documentType);

  const submitAnswer = async () => {
    if (!response.trim()) {
      setError("La réponse est obligatoire.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await respondToComplaint(details.id, response.trim(), resultat);
      toast.success("Réclamation clôturée — e-mail N5 envoyé à l'étudiant");
      setDetails(await getComplaintDetails(details.id));
      refetchComplaints();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Erreur lors de l'envoi de la réponse.");
    } finally {
      setBusy(false);
    }
  };

  const reqStatus = details.relatedRequest?.status;
  const reqChip =
    reqStatus === "accepted" ? (
      <Chip tone="ok">Traitée</Chip>
    ) : reqStatus === "rejected" ? (
      <Chip tone="ko">Refusée</Chip>
    ) : (
      <Chip tone="wa">En attente</Chip>
    );

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 font-sans text-[15.5px] font-extrabold">{details.referenceNumber}</h3>
        <ComplaintStateChip complaint={details} />
      </div>

      <div className={SUBSEC}>
        <h4 className={SUBSEC_TITLE}>
          {details.nature} — {details.subject}
        </h4>
        <p className="m-0 whitespace-pre-wrap text-[12.5px] leading-normal text-muted-foreground">
          {details.description}
        </p>
        <p className="m-0 mt-2 text-[11.5px] text-muted-foreground">Déposée le {fmt(details.createdAt)}</p>
      </div>

      {/* Étudiant (CIN toujours masqué : RG17) */}
      <div className="my-3 grid grid-cols-2 gap-2 rounded-xl border border-border bg-background px-3.5 py-3 text-xs">
        {[
          ["Étudiant", `${details.student.firstName} ${details.student.lastName}`],
          ["E-mail", details.student.email],
          ["N° Apogée", details.student.apogee],
          ["CIN (masqué)", details.student.cin],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <b className="block text-[10.5px] font-semibold text-muted-foreground">{k}</b>
            <span className="block truncate">{v}</span>
          </div>
        ))}
      </div>

      {/* Demande concernée */}
      {details.relatedRequest && (
        <div className={SUBSEC}>
          <h4 className={SUBSEC_TITLE}>Demande concernée</h4>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <span>
              <b>{details.relatedRequest.referenceNumber}</b> ·{" "}
              {documentTypeLabels[details.relatedRequest.documentType as keyof typeof documentTypeLabels]}
            </span>
            {reqChip}
          </div>
          <p className="m-0 mt-1.5 text-[11.5px] text-muted-foreground">
            Déposée le {fmt(details.relatedRequest.requestDate)}
          </p>
        </div>
      )}

      {/* Escalade (§9.5) : alerte visible du service et de l'administrateur */}
      {!closed && details.escalated && (
        <div className={`${MSG} bg-rose-500/15 text-rose-700 dark:text-rose-300`}>
          <b>Réclamation escaladée</b> : non traitée depuis {details.ageDays} jours (délai de traitement : 5 jours).
          {currentAdmin?.role === "AGENT" ? " À traiter en priorité." : ""}
        </div>
      )}

      {/* Clôturée : résultat + réponse tracée au nom de l'agent */}
      {closed && (
        <div className={`${MSG} bg-emerald-500/15 text-emerald-700 dark:text-emerald-300`}>
          <b>
            Clôturée ({details.result}){details.responderName ? ` par ${details.responderName}` : ""}
          </b>
          <br />
          <span className="whitespace-pre-wrap">{details.response}</span>
          {details.respondedAt && <div className="mt-1 text-[11.5px] opacity-80">Le {fmt(details.respondedAt)}</div>}
        </div>
      )}

      {/* Traitement : agent du service concerné uniquement */}
      {canAnswer && (
        <>
          <label className={FLD} htmlFor="rcRes">
            Résultat *
          </label>
          <select
            id="rcRes"
            className={INP}
            value={resultat}
            onChange={(e) => setResultat(e.target.value as ComplaintResult)}
          >
            <option value="Fondée">Fondée (erreur de l'administration)</option>
            <option value="Non fondée">Non fondée (cause extérieure)</option>
            <option value="Sans objet">Sans objet</option>
          </select>

          <label className={FLD} htmlFor="rcRep">
            Réponse e-mail (N5) *
          </label>
          <textarea
            id="rcRep"
            rows={3}
            className={INP}
            placeholder="Explication envoyée à l'étudiant..."
            value={response}
            onChange={(e) => setResponse(e.target.value)}
          />

          {error && <div className={`${MSG} bg-rose-500/15 text-rose-700 dark:text-rose-300`}>{error}</div>}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className={BTN} disabled={busy || !response.trim()} onClick={submitAnswer}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Clôturer et répondre
            </button>
          </div>
        </>
      )}

      {/* Administrateur : lecture seule */}
      {!closed && !canAnswer && (
        <div className={`${MSG} flex items-start gap-2 bg-blue-500/15 text-blue-700 dark:text-blue-300`}>
          <Eye className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Vue superviseur en lecture seule : la réclamation est traitée par les agents du service concerné.
          </span>
        </div>
      )}
    </div>
  );
}
