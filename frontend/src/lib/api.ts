import type { 
  AdminUser, 
  AdminService,
  DocumentType,
  Complaint, 
  DocumentRequest, 
  StaffAccount,
  Student, 
  RequestHistoryItem, 
  DelayParameter, 
  StageParameter 
} from "@/types";

export class LoginError extends Error {
  constructor(
    public readonly kind: "invalid" | "inactive" | "network" | "server",
    message: string,
  ) {
    super(message);
    this.name = "LoginError";
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Configuration de l'URL de base de l'API
 */
function getApiBase(): string {
  if (import.meta.env.VITE_API_URL) {
    const url = import.meta.env.VITE_API_URL.trim();
    return url.endsWith('/') ? url.slice(0, -1) : url;
  }

  if (import.meta.env.DEV) {
    return "";
  }

  return "http://localhost/services-etudiants/back/index.php";
}

const API_BASE = getApiBase();

async function fetchJson<T>(path: string, options?: RequestInit): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
      },
      ...options,
      credentials: "include",
    });

    if (!res.ok) {
      let errorMessage = `Erreur API (${res.status})`;
      try {
        const errorData = await res.json();
        errorMessage = errorData.error || errorMessage;
      } catch {
        try {
          const text = await res.text();
          if (text) errorMessage = text;
        } catch {
          // Ignorer
        }
      }
      throw new ApiError(errorMessage, res.status);
    }

    const contentType = res.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      return res.json();
    } else {
      const text = await res.text();
      return text as unknown as T;
    }
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    if (typeof error === "string") {
      throw new Error(error);
    }
    throw new Error("Erreur de connexion au serveur. Vérifiez votre connexion internet.");
  }
}

const toDate = (value?: string | null): Date | undefined => {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

const mapStudent = (s: any): Student => {
  if (!s || !s.id) {
    console.warn("Données étudiant incomplètes:", s);
    throw new Error("Données étudiant incomplètes");
  }

  return {
    id: String(s.id),
    email: s.email ? String(s.email) : '',
    apogee: s.apogee ? String(s.apogee) : '',
    cin: s.cin ? String(s.cin) : '',
    firstName: s.firstName ? String(s.firstName) : '',
    lastName: s.lastName ? String(s.lastName) : '',
    filiere: s.filiere ? String(s.filiere) : undefined,
    niveau: s.niveau !== undefined ? s.niveau : undefined,
    dateNaissance: s.dateNaissance ? String(s.dateNaissance) : undefined,
    lieuNaissance: s.lieuNaissance ? String(s.lieuNaissance) : undefined,
    assurancePayee: s.assurancePayee !== undefined ? Boolean(s.assurancePayee) : undefined,
    fraisPayes: s.fraisPayes !== undefined ? Boolean(s.fraisPayes) : undefined,
    resultatsPublies: s.resultatsPublies !== undefined ? Boolean(s.resultatsPublies) : undefined,
    deliberationTerminee: s.deliberationTerminee !== undefined ? Boolean(s.deliberationTerminee) : undefined,
  };
};

const mapRequest = (r: any): DocumentRequest => {
  if (!r || !r.id || !r.referenceNumber || !r.studentId || !r.student) {
    console.warn("Données de demande incomplètes:", r);
    throw new Error("Données de demande incomplètes");
  }

  return {
    id: String(r.id),
    referenceNumber: String(r.referenceNumber),
    studentId: String(r.studentId),
    student: mapStudent(r.student),
    documentType: r.documentType || 'attestation_scolarite',
    status: r.status || 'pending',
    rejectionReason: r.rejectionReason ? String(r.rejectionReason) : undefined,
    createdAt: toDate(r.createdAt) || new Date(),
    processedAt: toDate(r.processedAt),
    academicYear: r.academicYear ? String(r.academicYear) : undefined,
    semester: r.semester ? String(r.semester) : undefined,
    
    // Attestation scolarite
    targetOrganization: r.targetOrganization ? String(r.targetOrganization) : undefined,
    copiesCount: r.copiesCount ? Number(r.copiesCount) : undefined,

    // Convention stage
    stageType: r.stageType ? String(r.stageType) : undefined,
    stageLocation: r.stageLocation ? String(r.stageLocation) : undefined,
    indemnity: r.indemnity !== undefined && r.indemnity !== null ? r.indemnity : undefined,
    companyName: r.companyName ? String(r.companyName) : undefined,
    companySector: r.companySector ? String(r.companySector) : undefined,
    companyAddress: r.companyAddress ? String(r.companyAddress) : undefined,
    companyCityCountry: r.companyCityCountry ? String(r.companyCityCountry) : undefined,
    supervisorName: r.supervisorName ? String(r.supervisorName) : undefined,
    supervisorEmail: r.supervisorEmail ? String(r.supervisorEmail) : undefined,
    supervisorPhone: r.supervisorPhone ? String(r.supervisorPhone) : undefined,
    tutorName: r.tutorName ? String(r.tutorName) : undefined,
    tutorFunction: r.tutorFunction ? String(r.tutorFunction) : undefined,
    academicApproval: r.academicApproval !== undefined ? Boolean(r.academicApproval) : undefined,
    stageStartDate: toDate(r.stageStartDate),
    stageEndDate: toDate(r.stageEndDate),
    stageSubject: r.stageSubject ? String(r.stageSubject) : undefined,
    academicSupervisor: r.academicSupervisor ? String(r.academicSupervisor) : undefined,
    academicSupervisorId: r.academicSupervisorId ? String(r.academicSupervisorId) : undefined,

    serviceCode: r.serviceCode,
    processedBy: r.processedBy,
    serviceName: r.serviceName,

    hasOverlap: r.hasOverlap === undefined || r.hasOverlap === null ? undefined : Boolean(r.hasOverlap),
    stageDurationValid: r.stageDurationValid === undefined || r.stageDurationValid === null ? null : Boolean(r.stageDurationValid),
    rattrapageEnCours: r.rattrapageEnCours === undefined || r.rattrapageEnCours === null ? undefined : Boolean(r.rattrapageEnCours),
  };
};

const mapComplaint = (c: any): Complaint => {
  if (!c || !c.id || !c.referenceNumber) {
    console.warn("Données réclamation incomplètes:", c);
    throw new Error("Données réclamation incomplètes");
  }


  return {
    id: String(c.id),
    referenceNumber: String(c.referenceNumber),
    studentEmail: c.studentEmail ? String(c.studentEmail) : '',
    apogee: c.apogee ? String(c.apogee) : '',
    cin: c.cin ? String(c.cin) : '',
    nature: c.nature ? c.nature : undefined,
    subject: c.subject ? String(c.subject) : '',
    description: c.description ? String(c.description) : '',
    status: c.status || 'pending',
    dbStatus: c.dbStatus || undefined,
    escalated: c.escalated === true,
    ageDays: typeof c.ageDays === "number" ? c.ageDays : undefined,
    result: c.result ? c.result : undefined,
    createdAt: toDate(c.createdAt) || new Date(),
    response: c.response ? String(c.response) : undefined,
    respondedAt: toDate(c.respondedAt),
    relatedRequestNumber: c.relatedRequestNumber ? String(c.relatedRequestNumber) : undefined,
    responderName: c.responderName ? String(c.responderName) : undefined,
    documentType: c.documentType,
    serviceCode: c.serviceCode,
    serviceName: c.serviceName,
  };
};

export async function getRequests(service?: string): Promise<DocumentRequest[]> {
  try {
    const url = service ? `/api/requests?service=${encodeURIComponent(service)}` : "/api/requests";
    const data = await fetchJson<any[]>(url);
    if (!Array.isArray(data)) {
      console.error("La réponse API n'est pas un tableau:", data);
      return [];
    }
    const requests = data.map((r) => {
      try {
        return mapRequest(r);
      } catch (error) {
        console.error("Erreur lors du mapping d'une demande:", error, r);
        return null;
      }
    }).filter((r): r is DocumentRequest => r !== null);
    
    return requests.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (error) {
    console.error("Erreur lors de la récupération des demandes:", error);
    throw error;
  }
}

export async function trackRequest(
  referenceNumber: string,
): Promise<Pick<DocumentRequest, "referenceNumber" | "documentType" | "status"> | null> {
  const result = await fetchJson<{
    found: boolean;
    request?: Pick<DocumentRequest, "referenceNumber" | "documentType" | "status">;
  }>(`/api/requests/track?referenceNumber=${encodeURIComponent(referenceNumber)}`);
  return result.found ? result.request ?? null : null;
}

export async function updateRequestStatus(
  id: string, 
  status: "accepted" | "rejected", 
  rejectionReason?: string
) {
  return fetchJson<{
    ok: boolean;
    emailSent: boolean | null;
    emailMessage: string | null;
  }>(`/api/requests/${id}/status`, {
    method: "POST",
    body: JSON.stringify({ status, rejectionReason }),
  });
}

export async function getRequestHistory(requestId: string): Promise<RequestHistoryItem[]> {
  return fetchJson<RequestHistoryItem[]>(`/api/requests/${requestId}/history`);
}

export async function getComplaints(service?: string): Promise<Complaint[]> {
  try {
    const url = service ? `/api/complaints?service=${encodeURIComponent(service)}` : "/api/complaints";
    const data = await fetchJson<any[]>(url);
    if (!Array.isArray(data)) {
      console.error("La réponse API n'est pas un tableau:", data);
      return [];
    }
    const complaints = data.map((c) => {
      try {
        return mapComplaint(c);
      } catch (error) {
        console.error("Erreur lors du mapping d'une réclamation:", error, c);
        return null;
      }
    }).filter((c): c is Complaint => c !== null);
    
    return complaints.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (error) {
    console.error("Erreur lors de la récupération des réclamations:", error);
    throw error;
  }
}

export async function loginAdmin(identifier: string, password: string): Promise<AdminUser> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password }),
      credentials: "include",
    });
  } catch {
    throw new LoginError("network", "Serveur injoignable");
  }

  if (res.status === 403) {
    const body = await res.json().catch(() => null);
    if (body?.code === "ACCOUNT_INACTIVE") {
      throw new LoginError("inactive", body.error);
    }
  }
  // 400 / 401 : identifiants refusés (message unique, on ne dit pas ce qui est faux)
  if (res.status === 400 || res.status === 401) {
    throw new LoginError("invalid", "Identifiants incorrects");
  }
  // Tout le reste (404, 500...) : problème serveur, détail dans la console du navigateur
  if (!res.ok) {
    console.error("Login : erreur serveur", res.status, res.bodyUsed ? "" : await res.text().catch(() => ""));
    throw new LoginError("server", `Erreur serveur (${res.status})`);
  }

  let user: AdminUser;
  try {
    user = await res.json();
  } catch {
    throw new LoginError("server", "Réponse invalide du serveur");
  }
  if (!user || (user.role !== "ADMIN" && user.role !== "AGENT")) {
    throw new LoginError("server", "Réponse invalide du serveur");
  }
  return user;
}

export async function getCurrentStaff(): Promise<AdminUser> {
  return fetchJson<AdminUser>("/api/session");
}

export async function logoutAdmin(): Promise<void> {
  await fetchJson<{ ok: boolean }>("/api/logout", { method: "POST" });
}

export async function getStaffAccounts(): Promise<StaffAccount[]> {
  return fetchJson<StaffAccount[]>("/api/admin/accounts");
}

export async function createStaffAccount(account: {
  firstName: string;
  lastName: string;
  email: string;
  login: string;
  password: string;
  serviceId: number;
}): Promise<{ ok: boolean; id: string }> {
  return fetchJson<{ ok: boolean; id: string }>("/api/admin/accounts", {
    method: "POST",
    body: JSON.stringify(account),
  });
}

export async function updateStaffAccount(
  id: string,
  account: {
    firstName: string;
    lastName: string;
    email: string;
    login: string;
    serviceId: number;
    active: boolean;
    password?: string;
    confirmation?: string;
  },
): Promise<{ ok: boolean }> {
  return fetchJson<{ ok: boolean }>(`/api/admin/accounts/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(account),
  });
}

export async function resetStaffAccountPassword(
  id: string,
  password: string,
): Promise<{ ok: boolean }> {
  return fetchJson<{ ok: boolean }>(
    `/api/admin/accounts/${encodeURIComponent(id)}/password`,
    { method: "POST", body: JSON.stringify({ password }) },
  );
}

export async function createAdminService(service: {
  code: string;
  name: string;
  documentTypes: Exclude<DocumentType, "reclamation">[];
  transferDocumentTypes: boolean;
}): Promise<{ ok: boolean; id: number }> {
  return fetchJson<{ ok: boolean; id: number }>("/api/admin/services", {
    method: "POST",
    body: JSON.stringify(service),
  });
}

export async function createRequest(request: {
  studentId: string;
  documentType: string;
  referenceNumber?: string;
  academicYear?: string;
  semester?: string;
  targetOrganization?: string;
  copiesCount?: number;
  stageType?: string;
  stageLocation?: string;
  indemnity?: number | string;
  companyName?: string;
  companySector?: string;
  companyAddress?: string;
  companyCityCountry?: string;
  supervisorName?: string;
  supervisorEmail?: string;
  supervisorPhone?: string;
  tutorName?: string;
  tutorFunction?: string;
  stageStartDate?: string;
  stageEndDate?: string;
  stageSubject?: string;
  academicSupervisor?: string;
  academicSupervisorId?: string;
}): Promise<{ ok: boolean; id: string; referenceNumber: string }> {
  return fetchJson<{ ok: boolean; id: string; referenceNumber: string }>("/api/requests", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export async function createComplaint(complaint: {
  email: string;
  apogee: string;
  cin: string;
  nature?: string;
  subject: string;
  description: string;
  relatedRequestNumber?: string;
}): Promise<{ ok: boolean; id: string; referenceNumber: string }> {
  return fetchJson<{ ok: boolean; id: string; referenceNumber: string }>("/api/complaints", {
    method: "POST",
    body: JSON.stringify(complaint),
  });
}

export async function respondToComplaint(
  id: string, 
  response: string, 
  resultat?: "Fondée" | "Non fondée" | "Sans objet"
): Promise<{ ok: boolean }> {
  return fetchJson<{ ok: boolean }>(`/api/complaints/${id}/response`, {
    method: "POST",
    body: JSON.stringify({ response, resultat }),
  });
}

export async function validateStudent(email: string, apogee: string, cin: string): Promise<{
  valid: boolean;
  student: Student | null;
}> {
  return fetchJson<{ valid: boolean; student: Student | null }>("/api/students/validate", {
    method: "POST",
    body: JSON.stringify({ email, apogee, cin }),
  });
}

export async function sendEmailToStudent(
  requestId: string,
  subject?: string,
  message?: string
): Promise<{ ok: boolean; email: string; sent: boolean; message: string }> {
  return fetchJson<{ ok: boolean; email: string; sent: boolean; message: string }>(
    `/api/requests/${requestId}/send-email`,
    {
      method: "POST",
      body: JSON.stringify({ subject, message }),
    }
  );
}

export function getDocumentUrl(requestId: string, preview = false): string {
  const previewQuery = preview ? "?preview=1" : "";
  return `${API_BASE}/api/requests/${encodeURIComponent(requestId)}/download${previewQuery}`;
}

export async function getAcademicYears(): Promise<string[]> {
  return fetchJson<string[]>("/api/academic-years");
}

export async function getSemesters(): Promise<string[]> {
  return fetchJson<string[]>("/api/semesters");
}

export async function getSupervisors(): Promise<{ id: number | string; name: string }[] | string[]> {
  return fetchJson<any[]>("/api/supervisors");
}

export async function getServices(): Promise<AdminService[]> {
  return fetchJson<AdminService[]>("/api/services");
}

export async function getDelayParameters(): Promise<DelayParameter[]> {
  return fetchJson<DelayParameter[]>("/api/parameters/delays");
}

export async function updateDelayParameter(documentType: string, delayDays: number): Promise<{ ok: boolean }> {
  return fetchJson<{ ok: boolean }>("/api/parameters/delays", {
    method: "PUT",
    body: JSON.stringify({ documentType, delayDays }),
  });
}

export async function getStageParameters(): Promise<StageParameter[]> {
  return fetchJson<StageParameter[]>("/api/parameters/stages");
}

export async function updateStageParameter(param: StageParameter): Promise<{ ok: boolean }> {
  return fetchJson<{ ok: boolean }>("/api/parameters/stages", {
    method: "PUT",
    body: JSON.stringify(param),
  });
}

export interface StudentDemand {
  id: string;
  referenceNumber: string;
  documentType: string;
  status: string;
  date: string;
  label: string;
  claim: {
    allowed: boolean;
    natures: string[];
    reason: "already" | "delay" | null;
    daysLeft: number | null;
    message: string | null;
  };
  complaint: {
    referenceNumber: string;
    nature: string;
    state: "Ouverte" | "Escaladée" | "Clôturée";
    result: string | null;
    response: string | null;
    createdAt: string;
  } | null;
}

export async function getStudentDemands(email: string, apogee: string, cin: string): Promise<StudentDemand[]> {
  const demands = await fetchJson<StudentDemand[]>("/api/students/demands", {
    method: "POST",
    body: JSON.stringify({ email, apogee, cin }),
  });
  
  return demands.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export interface ComplaintDetails extends Complaint {
  student: {
    id: string;
    email: string;
    apogee: string;
    cin: string;
    firstName: string;
    lastName: string;
    dateOfBirth?: string;
    placeOfBirth?: string;
    level?: string;
  };
  relatedRequest?: {
    referenceNumber: string;
    documentType: string;
    status: string;
    requestDate: string;
    academicYear?: string;
    semester?: string;
    companyName?: string;
    companyAddress?: string;
    stageSubject?: string;
    startDate?: string;
    endDate?: string;
    supervisorName?: string;
    supervisorEmail?: string;
    supervisorPhone?: string;
    academicSupervisor?: {
      id: string;
      name: string;
      email?: string;
      phone?: string;
    };
  };
}

export async function getComplaintDetails(id: string): Promise<ComplaintDetails> {
  return fetchJson<ComplaintDetails>(`/api/complaints/${id}`);
}

export type ApiStatus = "idle" | "loading" | "error" | "ready";

export interface StudentHistory {
  year: string;
  semesters: string[];
}

export async function getStudentAcademicHistory(studentId: string): Promise<StudentHistory[]> {
  return fetchJson<StudentHistory[]>("/api/students/history", {
    method: "POST",
    body: JSON.stringify({ studentId }),
  });
}
