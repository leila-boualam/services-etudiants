import { useEffect, useState } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ComplaintsTable, ComplaintDetail } from "@/components/admin/ComplaintsTable";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Filter = "all" | "open" | "escalated" | "resolved";

const PILL =
  "rounded-full border border-input bg-background px-3.5 py-2 text-[13px] text-foreground outline-none focus:border-blue-600";
const PANEL = "rounded-[14px] border border-border bg-card p-[18px] shadow-sm";

export default function AdminReclamations() {
  const { complaints, currentAdmin, services, adminServiceFilter, setAdminServiceFilter } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const isAdmin = currentAdmin?.role === "ADMIN";
  const isStage = currentAdmin?.serviceCode === "CONVENTION_STAGE";

  type C = (typeof complaints)[number];
  const isEscalated = (c: C) => c.status === "pending" && c.escalated === true;
  const isOpen = (c: C) => c.status === "pending" && !c.escalated;
  const isResolved = (c: C) => c.status === "resolved";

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

  const selected = filtered.find((c) => c.id === selectedId) ?? null;

  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
  }, [selected, selectedId]);

  const title = isAdmin
    ? "Réclamations — Supervision"
    : isStage
    ? "Réclamations — Service des Stages"
    : "Réclamations — Service Scolarité";
  const subtitle = isAdmin
    ? "Vue d'ensemble en lecture seule des deux services"
    : isStage
      ? "Réclamations relatives aux conventions de stage"
      : "Réclamations relatives aux attestations et relevés de notes";

  const stats = [
    { label: "Total réclamations", value: counts.total, bar: "bg-blue-600 opacity-30" },
    { label: "Ouvertes", value: counts.open, bar: "bg-amber-500 opacity-60" },
    { label: "Escaladées", value: counts.escalated, bar: "bg-rose-500 opacity-60" },
    { label: "Clôturées", value: counts.resolved, bar: "bg-emerald-500 opacity-60" },
  ];

  return (
    <AdminLayout>
      <div className="mx-auto max-w-[1200px]">
        {/* Barre de titre (.tb) */}
        <div className="mb-[18px] border-b border-border pb-4">
          <h2 className="m-0 font-sans text-[21px] font-extrabold tracking-tight">{title}</h2>
          <small className="mt-0.5 block text-xs text-muted-foreground">{subtitle}</small>
        </div>

        {counts.escalated > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-rose-500/15 px-3.5 py-3 text-[12.5px] text-rose-700 dark:text-rose-300">
            <span>
              <b>{counts.escalated}</b> réclamation(s) non traitée(s) depuis plus de 5 jours
              {isAdmin ? " : à signaler au service concerné." : " : à traiter en priorité."}
            </span>
            <button
              type="button"
              onClick={() => setFilter("escalated")}
              className="rounded-full px-3 py-1 text-xs font-bold shadow-[inset_0_0_0_2px_currentColor] hover:bg-rose-500/10"
            >
              Voir les escaladées
            </button>
          </div>
        )}

        {/* Cartes de statistiques (.stats) */}
        <div className="mb-[18px] grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="relative overflow-hidden rounded-[14px] border border-border bg-card p-4 shadow-sm">
              <span className="text-[12.5px] font-semibold text-muted-foreground">{s.label}</span>
              <b className="mt-1 block font-sans text-[30px] font-extrabold tracking-tight">{s.value}</b>
              <div className={`absolute inset-x-0 bottom-0 h-[3px] ${s.bar}`} />
            </div>
          ))}
        </div>

        {/* Filtres (.filt) */}
        <div className="mb-3 flex flex-wrap gap-2">
          {isAdmin && (
            <select
              aria-label="Filtrer par service"
              className={PILL}
              value={adminServiceFilter}
              onChange={(e) => setAdminServiceFilter(e.target.value as typeof adminServiceFilter)}
            >
              <option value="ALL">Tous les services</option>
              {services.map((service) => (
                <option key={service.id_service} value={service.code}>
                  {service.nom_service}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Filtrer par état"
            className={PILL}
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
          >
            <option value="all">Tous les états ({counts.total})</option>
            <option value="open">Ouvertes ({counts.open})</option>
            <option value="escalated">Escaladées ({counts.escalated})</option>
            <option value="resolved">Clôturées ({counts.resolved})</option>
          </select>
        </div>

        <div className={PANEL}>
          <ComplaintsTable
            complaints={filtered}
            selectedId={selected?.id}
            onSelect={(c) => setSelectedId(c.id)}
            enablePagination
            itemsPerPage={8}
          />
        </div>

        <Dialog
          open={Boolean(selected)}
          onOpenChange={(open) => {
            if (!open) setSelectedId(null);
          }}
        >
          <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-sans">
                Réclamation {selected?.referenceNumber}
              </DialogTitle>
              <DialogDescription>
                Détails et traitement de la réclamation.
              </DialogDescription>
            </DialogHeader>
            {selected && <ComplaintDetail key={selected.id} complaint={selected} />}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
