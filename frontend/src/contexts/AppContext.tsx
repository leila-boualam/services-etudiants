import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
  useMemo,
} from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DocumentRequest,
  Complaint,
  Student,
  AdminUser,
  ComplaintResult,
} from "@/types";
import {
  getRequests,
  getComplaints,
  validateStudent as validateStudentAPI,
  createRequest as createRequestAPI,
  createComplaint as createComplaintAPI,
  updateRequestStatus as updateRequestStatusAPI,
  respondToComplaint as respondToComplaintAPI,
  loginAdmin as loginAdminAPI,
} from "@/lib/api";
import { mockStudents } from "@/data/mockData";

interface AppContextType {
  // Data (filtré par périmètre d'acteur)
  requests: DocumentRequest[];
  complaints: Complaint[];
  allRequests: DocumentRequest[];
  allComplaints: Complaint[];
  students: Student[];

  // Loading states
  isLoadingRequests: boolean;
  isLoadingComplaints: boolean;

  // Auth & Rôles
  isAdminLoggedIn: boolean;
  currentAdmin: AdminUser | null;
  adminServiceFilter: "ALL" | "SCOLARITE" | "CONVENTION_STAGE";
  setAdminServiceFilter: (
    filter: "ALL" | "SCOLARITE" | "CONVENTION_STAGE",
  ) => void;

  // Actions
  addRequest: (
    request: Omit<DocumentRequest, "id" | "referenceNumber" | "createdAt">,
  ) => Promise<{ id: string; referenceNumber: string }>;
  updateRequestStatus: (
    id: string,
    status: "accepted" | "rejected" | "pending",
    adminId?: string,
    rejectionReason?: string,
  ) => Promise<{
    ok: boolean;
    emailSent: boolean | null;
    emailMessage: string | null;
  }>;
  addComplaint: (
    complaint: Omit<Complaint, "id" | "referenceNumber" | "createdAt">,
  ) => Promise<{ id: string; referenceNumber: string }>;
  respondToComplaint: (
    id: string,
    response: string,
    adminId?: string,
    resultat?: ComplaintResult,
  ) => Promise<void>;
  loginAdmin: (identifier: string, password: string) => Promise<AdminUser>;
  logoutAdmin: () => void;
  validateStudent: (
    email: string,
    apogee: string,
    cin: string,
  ) => Promise<Student | null>;
  refetchRequests: () => void;
  refetchComplaints: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const ADMIN_STORAGE_KEY = "admin";

function readStoredAdmin(): AdminUser | null {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw);
    if (u && (u.role === "ADMIN" || u.role === "AGENT")) return u as AdminUser;
  } catch {
    /* ignoré */
  }
  localStorage.removeItem(ADMIN_STORAGE_KEY);
  return null;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [currentAdmin, setCurrentAdmin] = useState<AdminUser | null>(() =>
    readStoredAdmin(),
  );
  const isAdminLoggedIn = currentAdmin !== null;
  const [adminServiceFilter, setAdminServiceFilter] = useState<
    "ALL" | "SCOLARITE" | "CONVENTION_STAGE"
  >("ALL");
  const [students] = useState<Student[]>(mockStudents);

  // Synchronisation entre onglets (connexion / déconnexion)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === ADMIN_STORAGE_KEY) setCurrentAdmin(readStoredAdmin());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Fetch raw requests from API
  const {
    data: rawRequests = [],
    isLoading: isLoadingRequests,
    refetch: refetchRequests,
    error: requestsError,
  } = useQuery({
    queryKey: ["requests"],
    queryFn: () => getRequests(),
    refetchInterval: 30000,
    retry: 2,
    retryDelay: 1000,
  });

  useEffect(() => {
    if (requestsError) {
      console.error("Erreur lors du chargement des demandes:", requestsError);
    }
  }, [requestsError]);

  // Fetch raw complaints from API
  const {
    data: rawComplaints = [],
    isLoading: isLoadingComplaints,
    refetch: refetchComplaints,
    error: complaintsError,
  } = useQuery({
    queryKey: ["complaints"],
    queryFn: () => getComplaints(),
    refetchInterval: 30000,
    retry: 2,
    retryDelay: 1000,
  });

  useEffect(() => {
    if (complaintsError) {
      console.error(
        "Erreur lors du chargement des réclamations:",
        complaintsError,
      );
    }
  }, [complaintsError]);

  // Séparation stricte des responsabilités par acteur (Rapport de Conception - Pages 2, 3, 9, 13)
  const requests = useMemo(() => {
    if (!currentAdmin) return rawRequests;
    if (currentAdmin.role === "ADMIN") {
      // L'administrateur supervise les deux services
      if (adminServiceFilter === "SCOLARITE") {
        return rawRequests.filter(
          (r) =>
            r.serviceCode === "SCOLARITE" ||
            r.documentType !== "convention_stage",
        );
      }
      if (adminServiceFilter === "CONVENTION_STAGE") {
        return rawRequests.filter(
          (r) =>
            r.serviceCode === "CONVENTION_STAGE" ||
            r.documentType === "convention_stage",
        );
      }
      return rawRequests;
    }
    if (currentAdmin.role === "AGENT") {
      if (currentAdmin.serviceCode === "CONVENTION_STAGE") {
        // Le service des stages traite seulement les demandes de stages
        return rawRequests.filter(
          (r) =>
            r.serviceCode === "CONVENTION_STAGE" ||
            r.documentType === "convention_stage",
        );
      }
      if (currentAdmin.serviceCode === "SCOLARITE") {
        // Le service scolarité traite les autres demandes
        return rawRequests.filter(
          (r) =>
            r.serviceCode === "SCOLARITE" ||
            r.documentType !== "convention_stage",
        );
      }
    }
    return rawRequests;
  }, [rawRequests, currentAdmin, adminServiceFilter]);

  const complaints = useMemo(() => {
    if (!currentAdmin) return rawComplaints;
    if (currentAdmin.role === "ADMIN") {
      if (adminServiceFilter === "SCOLARITE") {
        return rawComplaints.filter(
          (c) =>
            c.serviceCode === "SCOLARITE" ||
            c.documentType !== "convention_stage",
        );
      }
      if (adminServiceFilter === "CONVENTION_STAGE") {
        return rawComplaints.filter(
          (c) =>
            c.serviceCode === "CONVENTION_STAGE" ||
            c.documentType === "convention_stage",
        );
      }
      return rawComplaints;
    }
    if (currentAdmin.role === "AGENT") {
      if (currentAdmin.serviceCode === "CONVENTION_STAGE") {
        return rawComplaints.filter(
          (c) =>
            c.serviceCode === "CONVENTION_STAGE" ||
            c.documentType === "convention_stage",
        );
      }
      if (currentAdmin.serviceCode === "SCOLARITE") {
        return rawComplaints.filter(
          (c) =>
            c.serviceCode === "SCOLARITE" ||
            c.documentType !== "convention_stage",
        );
      }
    }
    return rawComplaints;
  }, [rawComplaints, currentAdmin, adminServiceFilter]);

  // Create request mutation
  const createRequestMutation = useMutation({
    mutationFn: createRequestAPI,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
      await queryClient.refetchQueries({ queryKey: ["requests"] });
    },
  });

  // Create complaint mutation
  const createComplaintMutation = useMutation({
    mutationFn: createComplaintAPI,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["complaints"] });
      await queryClient.refetchQueries({ queryKey: ["complaints"] });
    },
  });

  // Update request status mutation
  const updateRequestStatusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      adminId,
      rejectionReason,
    }: {
      id: string;
      status: "accepted" | "rejected" | "pending";
      adminId?: string;
      rejectionReason?: string;
    }) => updateRequestStatusAPI(id, status, adminId, rejectionReason),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
      await queryClient.refetchQueries({ queryKey: ["requests"] });
    },
  });

  // Respond to complaint mutation
  const respondToComplaintMutation = useMutation({
    mutationFn: ({
      id,
      response,
      adminId,
      resultat,
    }: {
      id: string;
      response: string;
      adminId?: string;
      resultat?: ComplaintResult;
    }) => respondToComplaintAPI(id, response, adminId, resultat),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["complaints"] });
      await queryClient.refetchQueries({ queryKey: ["complaints"] });
    },
  });

  const addRequest = async (
    requestData: Omit<DocumentRequest, "id" | "referenceNumber" | "createdAt">,
  ): Promise<{ id: string; referenceNumber: string }> => {
    try {
      const result = await createRequestMutation.mutateAsync({
        studentId: String(requestData.studentId),
        documentType: requestData.documentType,
        academicYear: requestData.academicYear,
        semester: requestData.semester,
        targetOrganization: requestData.targetOrganization,
        copiesCount: requestData.copiesCount,
        stageType: requestData.stageType,
        stageLocation: requestData.stageLocation,
        indemnity: requestData.indemnity,
        companyName: requestData.companyName,
        companySector: requestData.companySector,
        companyAddress: requestData.companyAddress,
        companyCityCountry: requestData.companyCityCountry,
        supervisorName: requestData.supervisorName,
        supervisorEmail: requestData.supervisorEmail,
        supervisorPhone: requestData.supervisorPhone,
        tutorName: requestData.tutorName,
        tutorFunction: requestData.tutorFunction,
        stageStartDate:
          requestData.stageStartDate instanceof Date
            ? requestData.stageStartDate.toISOString().split("T")[0]
            : (requestData.stageStartDate as any),
        stageEndDate:
          requestData.stageEndDate instanceof Date
            ? requestData.stageEndDate.toISOString().split("T")[0]
            : (requestData.stageEndDate as any),
        stageSubject: requestData.stageSubject,
        academicSupervisor: requestData.academicSupervisor,
        academicSupervisorId: requestData.academicSupervisorId
          ? String(requestData.academicSupervisorId)
          : undefined,
      });
      return { id: result.id, referenceNumber: result.referenceNumber };
    } catch (error) {
      console.error("Erreur lors de la création de la demande:", error);
      throw error;
    }
  };

  const updateRequestStatus = async (
    id: string,
    status: "accepted" | "rejected" | "pending",
    adminId?: string,
    rejectionReason?: string,
  ) => {
    try {
      return await updateRequestStatusMutation.mutateAsync({
        id,
        status,
        adminId:
          adminId || (currentAdmin?.id ? String(currentAdmin.id) : undefined),
        rejectionReason,
      });
    } catch (error) {
      console.error("Erreur lors de la mise à jour du statut:", error);
      throw error;
    }
  };

  const addComplaint = async (
    complaintData: Omit<Complaint, "id" | "referenceNumber" | "createdAt">,
  ): Promise<{ id: string; referenceNumber: string }> => {
    try {
      const result = await createComplaintMutation.mutateAsync({
        email: complaintData.studentEmail,
        apogee: complaintData.apogee,
        cin: complaintData.cin,
        nature: complaintData.nature,
        subject: complaintData.subject,
        description: complaintData.description,
        relatedRequestNumber: complaintData.relatedRequestNumber,
      });
      return { id: result.id, referenceNumber: result.referenceNumber };
    } catch (error) {
      console.error("Erreur lors de la création de la réclamation:", error);
      throw error;
    }
  };

  const respondToComplaint = async (
    id: string,
    response: string,
    adminId?: string,
    resultat?: ComplaintResult,
  ) => {
    try {
      await respondToComplaintMutation.mutateAsync({
        id,
        response,
        adminId:
          adminId || (currentAdmin?.id ? String(currentAdmin.id) : undefined),
        resultat,
      });
    } catch (error) {
      console.error("Erreur lors de la réponse à la réclamation:", error);
      throw error;
    }
  };

  const loginAdmin = async (
    identifier: string,
    password: string,
  ): Promise<AdminUser> => {
    const admin = await loginAdminAPI(identifier, password); // lève LoginError en cas d'échec
    setCurrentAdmin(admin);
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(admin));
    return admin;
  };

  const logoutAdmin = () => {
    setCurrentAdmin(null);
    setAdminServiceFilter("ALL");
    localStorage.removeItem(ADMIN_STORAGE_KEY);
  };

  const validateStudent = async (
    email: string,
    apogee: string,
    cin: string,
  ): Promise<Student | null> => {
    try {
      const result = await validateStudentAPI(email, apogee, cin);
      return result.valid ? result.student : null;
    } catch (error) {
      console.error("Validation error:", error);
      return null;
    }
  };

  return (
    <AppContext.Provider
      value={{
        requests,
        complaints,
        allRequests: rawRequests,
        allComplaints: rawComplaints,
        students,
        isLoadingRequests,
        isLoadingComplaints,
        isAdminLoggedIn,
        currentAdmin,
        adminServiceFilter,
        setAdminServiceFilter,
        addRequest,
        updateRequestStatus,
        addComplaint,
        respondToComplaint,
        loginAdmin,
        logoutAdmin,
        validateStudent,
        refetchRequests: () => refetchRequests(),
        refetchComplaints: () => refetchComplaints(),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
