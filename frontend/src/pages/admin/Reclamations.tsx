import { useState } from "react";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ComplaintsTable } from "@/components/admin/ComplaintsTable";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatsCard } from "@/components/admin/StatsCard";
import {
  MessageSquare,
  Clock,
  CheckCircle,
  Building2,
  GraduationCap,
  LayoutDashboard,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function AdminReclamations() {
  const {
    complaints,
    allComplaints,
    currentAdmin,
    adminServiceFilter,
    setAdminServiceFilter,
  } = useApp();
  const [activeTab, setActiveTab] = useState<"all" | "pending" | "resolved">(
    "all",
  );

  const isAdmin = currentAdmin?.role === "ADMIN";
  const isScolarite = currentAdmin?.serviceCode === "SCOLARITE";
  const isStage = currentAdmin?.serviceCode === "CONVENTION_STAGE";

  // Stats computed on the visible (filtered) complaints
  const stats = {
    total: complaints.length,
    pending: complaints.filter((c) => c.status === "pending").length,
    resolved: complaints.filter((c) => c.status === "resolved").length,
  };

  // Admin-level global stats (all complaints, unfiltered)
  const globalStats = {
    scolarite: (allComplaints ?? complaints).filter(
      (c) => c.documentType !== "convention_stage",
    ).length,
    stage: (allComplaints ?? complaints).filter(
      (c) => c.documentType === "convention_stage",
    ).length,
  };

  const filteredComplaints = complaints
    .filter((c) => {
      if (activeTab === "all") return true;
      return c.status === activeTab;
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  // Page title/subtitle based on role
  const pageTitle = isAdmin
    ? "Réclamations — Supervision globale"
    : isStage
      ? "Réclamations — Service des Stages"
      : "Réclamations — Service Scolarité";

  const pageSubtitle = isAdmin
    ? "Vue d'ensemble de toutes les réclamations (les deux services)"
    : isStage
      ? "Réclamations relatives aux conventions de stage"
      : "Réclamations relatives aux attestations et relevés de notes";

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">
            {pageTitle}
          </h1>
          <p className="text-muted-foreground">{pageSubtitle}</p>
        </div>

        {/* Admin: service filter selector */}
        {isAdmin && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">
              Filtrer par service :
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setAdminServiceFilter("ALL")}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors",
                  adminServiceFilter === "ALL"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-muted/50",
                )}
              >
                <LayoutDashboard className="h-4 w-4" />
                Tous les services ({globalStats.scolarite + globalStats.stage})
              </button>
              <button
                onClick={() => setAdminServiceFilter("SCOLARITE")}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors",
                  adminServiceFilter === "SCOLARITE"
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-background text-muted-foreground border-border hover:bg-muted/50",
                )}
              >
                <GraduationCap className="h-4 w-4" />
                Scolarité ({globalStats.scolarite})
              </button>
              <button
                onClick={() => setAdminServiceFilter("CONVENTION_STAGE")}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors",
                  adminServiceFilter === "CONVENTION_STAGE"
                    ? "bg-purple-600 text-white border-purple-600"
                    : "bg-background text-muted-foreground border-border hover:bg-muted/50",
                )}
              >
                <Building2 className="h-4 w-4" />
                Stages ({globalStats.stage})
              </button>
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatsCard
            title="Total réclamations"
            value={stats.total}
            icon={<MessageSquare className="h-6 w-6" />}
            variant="primary"
          />
          <StatsCard
            title="En attente"
            value={stats.pending}
            icon={<Clock className="h-6 w-6" />}
            variant="warning"
          />
          <StatsCard
            title="Résolues"
            value={stats.resolved}
            icon={<CheckCircle className="h-6 w-6" />}
            variant="success"
          />
        </div>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as typeof activeTab)}
        >
          <TabsList className="bg-muted/50">
            <TabsTrigger value="all">
              <span>Toutes</span>
              <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-foreground/10 px-2 py-0.5 text-xs font-semibold tabular-nums">
                {stats.total}
              </span>
            </TabsTrigger>
            <TabsTrigger value="pending">
              <span>En attente</span>
              <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-foreground/10 px-2 py-0.5 text-xs font-semibold tabular-nums">
                {stats.pending}
              </span>
            </TabsTrigger>
            <TabsTrigger value="resolved">
              <span>Résolues</span>
              <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-foreground/10 px-2 py-0.5 text-xs font-semibold tabular-nums">
                {stats.resolved}
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="mt-6">
            <Card className="shadow-elegant">
              <CardHeader>
                <CardTitle className="font-display">
                  {activeTab === "all"
                    ? "Toutes les réclamations"
                    : activeTab === "pending"
                      ? "Réclamations en attente"
                      : "Réclamations résolues"}
                </CardTitle>
                <CardDescription>
                  {filteredComplaints.length} réclamation(s)
                  {isAdmin && adminServiceFilter !== "ALL" && (
                    <span className="ml-2 text-xs">
                      — filtré :{" "}
                      {adminServiceFilter === "SCOLARITE"
                        ? "Service Scolarité"
                        : "Service des Stages"}
                    </span>
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ComplaintsTable
                  complaints={filteredComplaints}
                  enablePagination={true}
                  itemsPerPage={6}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}
