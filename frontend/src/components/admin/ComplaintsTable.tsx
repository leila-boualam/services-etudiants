import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Loader2, Send, CornerUpLeft, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Complaint, ComplaintResult, documentTypeLabels } from "@/types";
import { useApp } from "@/contexts/AppContext";
import { getComplaintDetails, reassignComplaint, type ComplaintDetails } from "@/lib/api";
import { TablePagination } from "./TablePagination";
import { usePagination } from "@/hooks/usePagination";

/**
 * Réclamations côté personnel — mise en page de la maquette :
 *   panneau gauche : tableau (Réf. | Demande | Étudiant | Nature | État), ligne cliquable
 *   panneau droit  : détail + traitement (Résultat, Réponse e-mail N5, « Clôturer et répondre »)
 */

// Les titres du projet sont en Playfair par défaut : la maquette utilise Plus Jakarta Sans
const FONT = "font-['Plus_Jakarta_Sans',Inter,sans-serif]";

type ChipTone = "wa" | "bl" | "ok" | "ko";
const chipTone: Record<ChipTone, string> = {
  wa: "bg-[#fff0d1] text-[#9a6400]",
  bl: "bg-[#e3ecff] text-[#0f52d6]",
  ok: "bg-[#dff5ec] text-[#12805c]",
  ko: "bg-[#fde6ea] text-[#c0334d]",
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
  "w-full rounded-[10px] border border-[#dde2ee] bg-white px-3 py-2.5 text-[13.5px] text-[#1c1d26] outline-none transition focus:border-[#0f52d6]";
const FLD = "mb-1 mt-3 block text-[12.5px] font-semibold text-[#6b6f80]";
const BTN =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#0f52d6] px-[22px] py-[11px] text-[13.5px] font-bold text-white transition hover:-translate-y-px hover:bg-[#0b3ea8] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40";
const BTN_BL =
  "inline-flex items-center justify-center gap-2 rounded-full bg-transparent px-[14px] py-[7px] text-xs font-bold text-[#0f52d6] shadow-[inset_0_0_0_2px_#0f52d6] transition hover:bg-[#e3ecff]";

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
    <div className={FONT}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              {["Réf.", "Demande", "Étudiant", "Nature", "État"].map((h, i, arr) => (
                <th
                  key={h}
                  className={`bg-[#f5f7fc] px-2 py-[9px] text-left text-xs font-bold text-[#6b6f80] ${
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
                <td colSpan={5} className="border-t border-[#dde2ee] px-2 py-6 text-center text-[#6b6f80]">
                  Aucune réclamation.
                </td>
              </tr>
            ) : (
              rows.map((c) => {
                const sel = c.id === selectedId;
                const td = `border-t border-[#dde2ee] px-2 py-2.5 align-middle transition ${
                  sel ? "bg-[#e3ecff]" : "group-hover:bg-[#f5f7fc]"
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
  const [instruction, setInstruction] = useState("");
  const [mode, setMode] = useState<"answer" | "reassign">("answer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const id = complaint?.id;

  useEffect(() => {
    setDetails(null);
    setResultat("Fondée");
    setResponse("");
    setInstruction("");
    setMode("answer");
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
    return <h3 className={`m-0 text-[15.5px] font-extrabold ${FONT}`}>Aucune réclamation</h3>;
  }
  if (loading || !details) {
    return (
      <div className="flex items-center gap-2 py-6 text-[13px] text-[#6b6f80]">
        <Loader2 className="h-4 w-4 animate-spin" /> Chargement...
      </div>
    );
  }

  const closed = details.status === "resolved";
  const isAdmin = currentAdmin?.role === "ADMIN";
  const isStage = details.documentType === "convention_stage";
  const agentInScope =
    currentAdmin?.role === "AGENT" &&
    (isStage ? currentAdmin.serviceCode === "CONVENTION_STAGE" : currentAdmin.serviceCode === "SCOLARITE");
  const canAnswer = !closed && (agentInScope || (isAdmin && details.escalated === true));
  const canReassign = !closed && isAdmin && details.escalated === true;

  const reload = async () => {
    setDetails(await getComplaintDetails(details.id));
    refetchComplaints();
  };

  const submitAnswer = async () => {
    if (!response.trim()) {
      setError("La réponse est obligatoire.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await respondToComplaint(details.id, response.trim(), undefined, resultat);
      toast.success("Réclamation clôturée — e-mail N5 envoyé à l'étudiant");
      await reload();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Erreur lors de l'envoi de la réponse.");
    } finally {
      setBusy(false);
    }
  };

  const submitReassign = async () => {
    if (!instruction.trim() || !currentAdmin) {
      setError("L'instruction pour le service est obligatoire.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await reassignComplaint(details.id, instruction.trim(), String(currentAdmin.id));
      toast.success("Réclamation réaffectée au service avec votre instruction");
      await reload();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Erreur lors de la réaffectation.");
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

  const subsec = "mt-3 rounded-xl border border-[#dde2ee] bg-white p-3.5";
  const subsecTitle = "m-0 mb-2 text-[13px] font-extrabold text-[#0f52d6]";

  return (
    <div className={FONT}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-[15.5px] font-extrabold text-[#1c1d26]">{details.referenceNumber}</h3>
        <ComplaintStateChip complaint={details} />
      </div>

      <div className={subsec}>
        <h4 className={subsecTitle}>
          {details.nature} — {details.subject}
        </h4>
        <p className="m-0 whitespace-pre-wrap text-[12.5px] leading-normal text-[#6b6f80]">{details.description}</p>
        <p className="m-0 mt-2 text-[11.5px] text-[#6b6f80]">Déposée le {fmt(details.createdAt)}</p>
      </div>

      {/* Étudiant (CIN toujours masqué : RG17) */}
      <div className="my-3 grid grid-cols-2 gap-2 rounded-xl border border-[#dde2ee] bg-white px-3.5 py-3 text-xs">
        {[
          ["Étudiant", `${details.student.firstName} ${details.student.lastName}`],
          ["E-mail", details.student.email],
          ["N° Apogée", details.student.apogee],
          ["CIN (masqué)", details.student.cin],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <b className="block text-[10.5px] font-semibold text-[#6b6f80]">{k}</b>
            <span className="block truncate">{v}</span>
          </div>
        ))}
      </div>

      {/* Demande concernée */}
      {details.relatedRequest && (
        <div className={subsec}>
          <h4 className={subsecTitle}>Demande concernée</h4>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <span>
              <b>{details.relatedRequest.referenceNumber}</b> ·{" "}
              {documentTypeLabels[details.relatedRequest.documentType as keyof typeof documentTypeLabels]}
            </span>
            {reqChip}
          </div>
          <p className="m-0 mt-1.5 text-[11.5px] text-[#6b6f80]">Déposée le {fmt(details.relatedRequest.requestDate)}</p>
        </div>
      )}

      {/* Escalade et instruction de l'administrateur (§9.5) */}
      {!closed && details.escalated && (
        <div className="mt-3 rounded-[10px] bg-[#fde6ea] px-3 py-2.5 text-[12.5px] leading-normal text-[#c0334d]">
          <b>Réclamation escaladée</b> : non traitée depuis {details.ageDays} jours (délai de traitement : 5 jours).
        </div>
      )}
      {details.adminInstruction && (
        <div className="mt-3 rounded-[10px] bg-[#e3ecff] px-3 py-2.5 text-[12.5px] leading-normal text-[#0f52d6]">
          <b>Instruction de l'administrateur</b>
          <br />
          <span className="whitespace-pre-wrap">{details.adminInstruction}</span>
        </div>
      )}

      {/* Clôturée : résultat + réponse tracée au nom de l'agent */}
      {closed && (
        <div className="mt-3 rounded-[10px] bg-[#dff5ec] px-3 py-2.5 text-[12.5px] leading-normal text-[#12805c]">
          <b>
            Clôturée ({details.result}){details.responderName ? ` par ${details.responderName}` : ""}
          </b>
          <br />
          <span className="whitespace-pre-wrap">{details.response}</span>
          {details.respondedAt && <div className="mt-1 text-[11.5px] opacity-80">Le {fmt(details.respondedAt)}</div>}
        </div>
      )}

      {/* Traitement */}
      {canAnswer && (
        <>
          {canReassign && (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className={mode === "answer" ? BTN_BL + " bg-[#e3ecff]" : BTN_BL}
                onClick={() => setMode("answer")}
              >
                <Send className="h-3.5 w-3.5" /> Répondre moi-même
              </button>
              <button
                type="button"
                className={mode === "reassign" ? BTN_BL + " bg-[#e3ecff]" : BTN_BL}
                onClick={() => setMode("reassign")}
              >
                <CornerUpLeft className="h-3.5 w-3.5" /> Réaffecter au service
              </button>
            </div>
          )}

          {mode === "answer" ? (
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
              {error && <div className="mt-3 rounded-[10px] bg-[#fde6ea] px-3 py-2.5 text-[12.5px] text-[#c0334d]">{error}</div>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" className={BTN} disabled={busy || !response.trim()} onClick={submitAnswer}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />} Clôturer et répondre
                </button>
              </div>
            </>
          ) : (
            <>
              <label className={FLD} htmlFor="rcIns">
                Instruction pour le service *
              </label>
              <textarea
                id="rcIns"
                rows={3}
                className={INP}
                placeholder="Ex : Merci de répondre à l'étudiant sous 48 h et de régulariser le document."
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
              />
              {error && <div className="mt-3 rounded-[10px] bg-[#fde6ea] px-3 py-2.5 text-[12.5px] text-[#c0334d]">{error}</div>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" className={BTN} disabled={busy || !instruction.trim()} onClick={submitReassign}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />} Confirmer la réaffectation
                </button>
              </div>
            </>
          )}
        </>
      )}

      {!closed && !canAnswer && (
        <div className="mt-3 flex items-start gap-2 rounded-[10px] bg-[#fff0d1] px-3 py-2.5 text-[12.5px] leading-normal text-[#9a6400]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Vue superviseur : le traitement est réservé au service compétent. Vous intervenez si la réclamation est
            escaladée (non traitée après 5 jours).
          </span>
        </div>
      )}
    </div>
  );
}