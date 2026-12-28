import { ServiceDashboard } from "@/components/admin/ServiceDashboard";
import { useApp } from "@/contexts/AppContext";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { StatsCard } from "@/components/admin/StatsCard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  MessageSquare,
  Building2,
  Briefcase,
  GraduationCap,
} from "lucide-react";
import { documentTypeLabels, DocumentType } from "@/types";
import {
  DocumentTypeBarChart,
  StatusPieChart,
  ComplaintsStatusPieChart,
} from "@/components/admin/ChartComponents";

export default function AdminDashboard() {
  const {
    requests,
    complaints,
    allRequests,
    currentAdmin,
    services,
    adminServiceFilter,
    setAdminServiceFilter,
  } = useApp();
  //samira
  if (currentAdmin?.role !== "ADMIN") {
    return (
      <AdminLayout>
        <div className="max-w-7xl mx-auto">
          <ServiceDashboard />
        </div>
      </AdminLayout>
    );
  }
  const stats = {
    total: requests.length,
    pending: requests.filter((r) => r.status === "pending").length,
    accepted: requests.filter((r) => r.status === "accepted").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
    pendingComplaints: complaints.filter((c) => c.status === "pending").length,
    resolvedComplaints: complaints.filter((c) => c.status === "resolved")
      .length,
  };

  const pendingPercentage =
    stats.total > 0 ? Math.round((stats.pending / stats.total) * 100) : 0;
  const acceptedPercentage =
    stats.total > 0 ? Math.round((stats.accepted / stats.total) * 100) : 0;
  const rejectedPercentage =
    stats.total > 0 ? Math.round((stats.rejected / stats.total) * 100) : 0;

  const totalComplaints = complaints.length;
  const pendingComplaintsPercentage =
    totalComplaints > 0
      ? Math.round((stats.pendingComplaints / totalComplaints) * 100)
      : 0;
  const resolvedComplaintsPercentage =
    totalComplaints > 0
      ? Math.round((stats.resolvedComplaints / totalComplaints) * 100)
      : 0;

  // Filter out reclamations from document requests
  const documentRequests = requests.filter(
    (r) => r.documentType !== "reclamation",
  );
  const totalDocumentRequests = documentRequests.length;

  // Group by document type (excluding reclamation)
  const byType = Object.keys(documentTypeLabels)
    .filter((type) => type !== "reclamation")
    .reduce(
      (acc, type) => {
        acc[type as DocumentType] = documentRequests.filter(
          (r) => r.documentType === type,
        ).length;
        return acc;
      },
      {} as Record<Exclude<DocumentType, "reclamation">, number>,
    );

  const roleTitle =
    currentAdmin?.role === "ADMIN"
      ? "Tableau de Bord Général — Supervision des Services"
      : `Tableau de Bord — ${currentAdmin?.serviceName ?? "Service"}`;

  const roleDesc =
    currentAdmin?.role === "ADMIN"
      ? "L'administrateur supervise l'activité globale de tous les services."
      : `Suivi des demandes : ${(currentAdmin?.documentTypes ?? []).map((type) => documentTypeLabels[type]).join(", ")}`;

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-sans text-3xl font-bold text-foreground">
                {roleTitle}
              </h1>
              <Badge variant="outline" className="text-xs font-semibold">
                {currentAdmin?.role === "ADMIN"
                  ? "SUPERVISION"
                  : "GESTION DE SERVICE"}
              </Badge>
            </div>
            <p className="text-muted-foreground">{roleDesc}</p>
          </div>
        </div>

        {/* Supervision filter for Admin */}
        {currentAdmin?.role === "ADMIN" && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Card
              onClick={() => setAdminServiceFilter("ALL")}
              className={`cursor-pointer transition-all hover:shadow-md ${adminServiceFilter === "ALL" ? "border-primary ring-2 ring-primary/20 bg-primary/5" : ""}`}
            >
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase">
                    Vue Globale
                  </p>
                  <p className="text-xl font-bold text-foreground">
                    {allRequests.length} Demandes
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tous les services
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                  <Building2 className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            {services.map((service) => (
              <Card
                key={service.id_service}
                onClick={() => setAdminServiceFilter(service.code)}
                className={`cursor-pointer transition-all hover:shadow-md ${adminServiceFilter === service.code ? "border-primary ring-2 ring-primary/20 bg-primary/5" : ""}`}
              >
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">
                      {service.nom_service}
                    </p>
                    <p className="text-xl font-bold text-foreground">
                      {allRequests.filter((request) => request.serviceCode === service.code).length} Demandes
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {service.documentTypes.map((type) => documentTypeLabels[type]).join(" · ")}
                    </p>
                  </div>
                  <div className="rounded-xl bg-blue-500/10 p-2.5 text-blue-600">
                    {service.documentTypes.includes("convention_stage") ? (
                      <Briefcase className="h-5 w-5" />
                    ) : (
                      <GraduationCap className="h-5 w-5" />
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Main Layout Grid */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Side - Stats Cards */}
          <div className="lg:col-span-2 space-y-4">
            {/* Request Stats Grid */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <StatsCard
                title="Total Demandes"
                value={stats.total}
                icon={<FileText className="h-6 w-6" />}
                variant="primary"
              />
              <StatsCard
                title="En attente"
                value={stats.pending}
                description={`${pendingPercentage}%`}
                icon={<Clock className="h-6 w-6" />}
                variant="warning"
              />
              <StatsCard
                title="Acceptées"
                value={stats.accepted}
                description={`${acceptedPercentage}%`}
                icon={<CheckCircle className="h-6 w-6" />}
                variant="success"
              />
              <StatsCard
                title="Refusées"
                value={stats.rejected}
                description={`${rejectedPercentage}%`}
                icon={<XCircle className="h-6 w-6" />}
                variant="destructive"
              />
            </div>

            {/* Complaint Stats Grid */}
            <div className="grid gap-4 md:grid-cols-3">
              <StatsCard
                title="Total Réclamations"
                value={complaints.length}
                icon={<MessageSquare className="h-6 w-6" />}
                variant="primary"
              />
              <StatsCard
                title="En attente"
                value={stats.pendingComplaints}
                description={`${pendingComplaintsPercentage}%`}
                icon={<Clock className="h-6 w-6" />}
                variant="warning"
              />
              <StatsCard
                title="Résolues"
                value={stats.resolvedComplaints}
                description={`${resolvedComplaintsPercentage}%`}
                icon={<CheckCircle className="h-6 w-6" />}
                variant="success"
              />
            </div>
          </div>

          {/* Right Side - Document Type Distribution */}
          <div>
            <Card className="shadow-elegant">
              <CardHeader>
                <CardTitle className="font-sans">
                  Par type de document
                </CardTitle>
                <CardDescription>Répartition des demandes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {Object.entries(documentTypeLabels)
                  .filter(([type]) => type !== "reclamation")
                  .map(([type, label]) => {
                    const count =
                      byType[type as Exclude<DocumentType, "reclamation">] || 0;
                    const percentage =
                      totalDocumentRequests > 0
                        ? Math.round((count / totalDocumentRequests) * 100)
                        : 0;
                    return (
                      <div key={type} className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{label}</span>
                          <span className="font-medium">{count}</span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-primary to-secondary transition-all duration-500"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Charts Section */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <DocumentTypeBarChart data={byType} />
          <StatusPieChart
            pending={stats.pending}
            accepted={stats.accepted}
            rejected={stats.rejected}
          />
          <ComplaintsStatusPieChart
            pending={stats.pendingComplaints}
            resolved={stats.resolvedComplaints}
          />
        </div>
      </div>
    </AdminLayout>
  );
}
