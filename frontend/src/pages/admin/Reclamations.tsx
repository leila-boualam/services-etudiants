import { useState } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ComplaintsTable, ComplaintDetail } from "@/components/admin/ComplaintsTable";

// Les titres du projet sont en Playfair par défaut : la maquette utilise Plus Jakarta Sans
const FONT = "font-['Plus_Jakarta_Sans',Inter,sans-serif]";

type Filter = "all" | "open" | "escalated" | "resolved";

const pill =
  "rounded-full border border-[#dde2ee] bg-white px-3.5 py-2 text-[13px] text-[#1c1d26] outline-none focus:border-[#0f52d6]";

export default function AdminReclamations() {
  const { complaints, currentAdmin, adminServiceFilter, setAdminServiceFilter } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const isAdmin = currentAdmin?.role === "ADMIN";
  const isStage = currentAdmin?.serviceCode === "CONVENTION_STAGE";

  const isEscalated = (c: (typeof complaints)[number]) => c.status === "pending" && c.escalated === true;
  const isOpen = (c: (typeof complaints)[number]) => c.status === "pending" && !c.escalated;
  const isResolved = (c: (typeof complaints)[number]) => c.status === "resolved";

  const counts = {
    total: complaints.length,
    open: complaints.filter(isOpen).length,
    escalated: complaints.filter(isEscalated).length,
    resolved: complaints.filter(isResolved).length,
  };

  const filtered = complaints
    .filter((c) => {
      if (filter === "open") return isOpen(c);
      if (filter === "escalated") return isEscalated(c);
      if (filter === "resolved") return isResolved(c);
      return true;
    })
    // Les escaladées d'abord, puis les plus récentes
    .sort((a, b) => {
      const ea = isEscalated(a) ? 1 : 0;
      const eb = isEscalated(b) ? 1 : 0;
      if (ea !== eb) return eb - ea;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

  const selected = filtered.find((c) => c.id === selectedId) ?? filtered[0] ?? null;

  const title = isAdmin
    ? "Réclamations — Supervision"
    : isStage
    ? "Réclamations — Service des Stages"
    : "Réclamations — Service Scolarité";
  const subtitle = isAdmin
    ? "Vue d'ensemble des deux services ; vous traitez les réclamations escaladées"
    : isStage
    ? "Réclamations relatives aux conventions de stage"
    : "Réclamations relatives aux attestations et relevés de notes";

  const stats = [
    { label: "Total réclamations", value: counts.total, bar: "bg-[#0f52d6] opacity-20" },
    { label: "Ouvertes", value: counts.open, bar: "bg-[#9a6400] opacity-50" },
    { label: "Escaladées", value: counts.escalated, bar: "bg-[#c0334d] opacity-50" },
    { label: "Clôturées", value: counts.resolved, bar: "bg-[#12805c] opacity-50" },
  ];

  return (
    <AdminLayout>
      <div className={`mx-auto max-w-[1200px] text-[#1c1d26] ${FONT}`}>
        {/* Barre de titre (.tb) */}
        <div className="mb-[18px] border-b border-[#dde2ee] pb-4">
          <h2 className={`m-0 text-[21px] font-extrabold tracking-tight ${FONT}`}>{title}</h2>
          <small className="mt-0.5 block text-xs text-[#6b6f80]">{subtitle}</small>
        </div>

        {counts.escalated > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-[#fde6ea] px-3.5 py-3 text-[12.5px] text-[#c0334d]">
            <span>
              <b>{counts.escalated}</b> réclamation(s) non traitée(s) depuis plus de 5 jours
              {isAdmin ? " : escaladée(s) à l'administrateur." : " : à traiter en priorité."}
            </span>
            <button
              type="button"
              onClick={() => setFilter("escalated")}
              className="rounded-full px-3 py-1 text-xs font-bold shadow-[inset_0_0_0_2px_#c0334d] hover:bg-white/60"
            >
              Voir les escaladées
            </button>
          </div>
        )}

        {/* Cartes de statistiques (.stats) */}
        <div className="mb-[18px] grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="relative overflow-hidden rounded-[14px] border border-[#dde2ee] bg-white p-4 shadow-[0_10px_30px_rgba(15,32,75,.07)]"
            >
              <span className="text-[12.5px] font-semibold text-[#6b6f80]">{s.label}</span>
              <b className="mt-1 block text-[30px] font-extrabold tracking-tight">{s.value}</b>
              <div className={`absolute inset-x-0 bottom-0 h-[3px] ${s.bar}`} />
            </div>
          ))}
        </div>

        {/* Filtres (.filt) */}
        <div className="mb-3 flex flex-wrap gap-2">
          {isAdmin && (
            <select
              aria-label="Filtrer par service"
              className={pill}
              value={adminServiceFilter}
              onChange={(e) => setAdminServiceFilter(e.target.value as typeof adminServiceFilter)}
            >
              <option value="ALL">Tous les services</option>
              <option value="SCOLARITE">Scolarité</option>
              <option value="CONVENTION_STAGE">Stages</option>
            </select>
          )}
          <select
            aria-label="Filtrer par état"
            className={pill}
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
          >
            <option value="all">Tous les états ({counts.total})</option>
            <option value="open">Ouvertes ({counts.open})</option>
            <option value="escalated">Escaladées ({counts.escalated})</option>
            <option value="resolved">Clôturées ({counts.resolved})</option>
          </select>
        </div>

        {/* Liste + détail (.grid2 / .panel) */}
        <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="rounded-[14px] border border-[#dde2ee] bg-white p-[18px] shadow-[0_10px_30px_rgba(15,32,75,.07)]">
            <ComplaintsTable
              complaints={filtered}
              selectedId={selected?.id}
              onSelect={(c) => setSelectedId(c.id)}
              enablePagination
              itemsPerPage={8}
            />
          </div>
          <div className="rounded-[14px] border border-[#dde2ee] bg-white p-[18px] shadow-[0_10px_30px_rgba(15,32,75,.07)]">
            <ComplaintDetail key={selected?.id ?? "none"} complaint={selected} />
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}