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
  AdminService,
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
  getCurrentStaff,
  logoutAdmin as logoutAdminAPI,
  getServices as getServicesAPI,
  ApiError,
} from "@/lib/api";
import { mockStudents } from "@/data/mockData";

interface AppContextType {
  // Data (filtré par périmètre d'acteur)
  requests: DocumentRequest[];
  complaints: Complaint[];
  allRequests: DocumentRequest[];
  allComplaints: Complaint[];
  students: Student[];
  services: AdminService[];

  // Loading states
  isLoadingRequests: boolean;
  isLoadingComplaints: boolean;
  isAuthLoading: boolean;

  // Auth & Rôles
  isAdminLoggedIn: boolean;
  currentAdmin: AdminUser | null;
  adminServiceFilter: "ALL" | string;
  setAdminServiceFilter: (filter: "ALL" | string) => void;

  // Actions
  addRequest: (
    request: Omit<DocumentRequest, "id" | "referenceNumber" | "createdAt">,
  ) => Promise<{ id: string; referenceNumber: string }>;
  updateRequestStatus: (
    id: string,
    status: "accepted" | "rejected",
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
    resultat?: ComplaintResult,
  ) => Promise<void>;
  loginAdmin: (identifier: string, password: string) => Promise<AdminUser>;
  logoutAdmin: () => Promise<void>;
  validateStudent: (
    email: string,
    apogee: string,
    cin: string,
  ) => Promise<Student | null>;
  refetchRequests: () => void;
  refetchComplaints: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const AUTH_CHANGE_STORAGE_KEY = "staff-auth-change";

export function AppProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [currentAdmin, setCurrentAdmin] = useState<AdminUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const isAdminLoggedIn = currentAdmin !== null;
  const [adminServiceFilter, setAdminServiceFilter] = useState<"ALL" | string>("ALL");
  const [students] = useState<Student[]>(mockStudents);

  // The server session is authoritative; local storage only signals changes between tabs.
  useEffect(() => {
    let cancelled = false;
    const refreshSession = () => {
      getCurrentStaff()
        .then((user) => {
          if (!cancelled) setCurrentAdmin(user);
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          if (!(error instanceof ApiError && error.status === 401)) {
            console.error("Erreur lors de la vérification de la session:", error);
          }
          setCurrentAdmin(null);
        })
        .finally(() => {
          if (!cancelled) setIsAuthLoading(false);
        });
    };
    refreshSession();

    const onStorage = (e: StorageEvent) => {
      if (e.key === AUTH_CHANGE_STORAGE_KEY) refreshSession();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const { data: services = [] } = useQuery({
    queryKey: ["services"],
    queryFn: getServicesAPI,
    enabled: isAdminLoggedIn,
    staleTime: 60000,
  });

  // Fetch raw requests from API
  const {
    data: rawRequests = [],
    isLoading: isLoadingRequests,
    refetch: refetchRequests,
    error: requestsError,
  } = useQuery({
    queryKey: ["requests", currentAdmin?.id],
    queryFn: () => getRequests(),
    enabled: isAdminLoggedIn,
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
    queryKey: ["complaints", currentAdmin?.id],
    queryFn: () => getComplaints(),
    enabled: isAdminLoggedIn,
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
    if (currentAdmin?.role !== "ADMIN" || adminServiceFilter === "ALL") return rawRequests;
    return rawRequests.filter((request) => request.serviceCode === adminServiceFilter);
  }, [rawRequests, currentAdmin, adminServiceFilter]);

  const complaints = useMemo(() => {
    if (currentAdmin?.role !== "ADMIN" || adminServiceFilter === "ALL") return rawComplaints;
    return rawComplaints.filter((complaint) => complaint.serviceCode === adminServiceFilter);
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
      rejectionReason,
    }: {
      id: string;
      status: "accepted" | "rejected";
      rejectionReason?: string;
    }) => updateRequestStatusAPI(id, status, rejectionReason),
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
      resultat,
    }: {
      id: string;
      response: string;
      resultat?: ComplaintResult;
    }) => respondToComplaintAPI(id, response, resultat),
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
    status: "accepted" | "rejected",
    rejectionReason?: string,
  ) => {
    try {
      return await updateRequestStatusMutation.mutateAsync({
        id,
        status,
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
    resultat?: ComplaintResult,
  ) => {
    try {
      await respondToComplaintMutation.mutateAsync({
        id,
        response,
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
    setIsAuthLoading(false);
    queryClient.invalidateQueries({ queryKey: ["requests"] });
    queryClient.invalidateQueries({ queryKey: ["complaints"] });
    try {
      localStorage.setItem(AUTH_CHANGE_STORAGE_KEY, String(Date.now()));
    } catch {
      // Session authentication does not depend on local storage.
    }
    return admin;
  };

  const logoutAdmin = async () => {
    try {
      await logoutAdminAPI();
    } finally {
      setCurrentAdmin(null);
      setAdminServiceFilter("ALL");
      queryClient.removeQueries({ queryKey: ["requests"] });
      queryClient.removeQueries({ queryKey: ["complaints"] });
      try {
        localStorage.setItem(AUTH_CHANGE_STORAGE_KEY, String(Date.now()));
      } catch {
        // Session authentication does not depend on local storage.
      }
    }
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
        services,
        isLoadingRequests,
        isLoadingComplaints,
        isAuthLoading,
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
