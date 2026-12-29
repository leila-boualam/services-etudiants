export type DocumentType =
  | "attestation_scolarite"
  | "attestation_reussite"
  | "releve_notes"
  | "convention_stage"
  | "reclamation";

export type RequestStatus = "pending" | "accepted" | "rejected";

export type StageType = "Initiation" | "Technique" | "PFA" | "PFE";

export type ComplaintNature =
  | "Retard"
  | "Refus contesté"
  | "Document non reçu"
  | "Document erroné";
export type ComplaintResult = "Fondée" | "Non fondée" | "Sans objet";

export interface Student {
  id: string | number;
  email: string;
  apogee: string;
  cin: string;
  firstName: string;
  lastName: string;
  filiere?: string;
  niveau?: number | string;
  dateNaissance?: string;
  lieuNaissance?: string;
  assurancePayee?: boolean;
  fraisPayes?: boolean;
  resultatsPublies?: boolean;
  deliberationTerminee?: boolean;
}

export interface DocumentRequest {
  id: string;
  referenceNumber: string;
  studentId: string;
  student: Student;
  documentType: DocumentType;
  status: RequestStatus;
  rejectionReason?: string;
  createdAt: Date;
  processedAt?: Date;

  // Additional fields based on document type
  academicYear?: string;
  semester?: string;

  // Attestation scolarite fields
  targetOrganization?: string;
  copiesCount?: number;

  // Convention de stage fields
  stageType?: StageType | string;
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
  academicApproval?: boolean;
  stageStartDate?: Date;
  stageEndDate?: Date;
  stageSubject?: string;
  academicSupervisor?: string;
  academicSupervisorId?: number | string;

  // Service tracking
  serviceCode?: string;
  processedBy?: { id: string; name: string } | null;
  serviceName?: string;

  // Automatic validation flags
  hasOverlap?: boolean;
  stageDurationValid?: boolean | null;
  rattrapageEnCours?: boolean;

  // Reclamation fields
  reclamationSubject?: string;
  reclamationMessage?: string;
  relatedRequestNumber?: string;
}

export interface RequestHistoryItem {
  id: number;
  requestId: number | string;
  accountName?: string;
  action:
    | "DEPOT"
    | "CONTROLE"
    | "VALIDATION"
    | "REFUS"
    | "GENERATION"
    | "ENVOI";
  comment?: string;
  date: string;
}

export interface Complaint {
  id: string;
  referenceNumber: string;
  studentEmail: string;
  apogee: string;
  cin: string;
  nature?: ComplaintNature;
  subject: string;
  description: string;
  status: "pending" | "resolved";
   dbStatus?: "Ouverte" | "Escaladée" | "Clôturée";
  escalated?: boolean;
  ageDays?: number;
  result?: ComplaintResult;
  createdAt: Date;
  response?: string;
  respondedAt?: Date;
  relatedRequestNumber?: string;
  responderName?: string;
  documentType?: DocumentType;
  serviceCode?: string;
  serviceName?: string;
}

export interface AdminUser {
  id: string | number;
  email: string;
  name: string;
  firstName?: string;
  lastName?: string;
  role: "AGENT" | "ADMIN";
  serviceId?: number | null;
  serviceCode?: string | null;
  serviceName?: string | null;
  documentTypes?: Exclude<DocumentType, "reclamation">[];
}

export interface AdminService {
  id_service: number;
  code: string;
  nom_service: string;
  documentTypes: Exclude<DocumentType, "reclamation">[];
}

export interface StaffAccount extends AdminUser {
  active: boolean;
}

export interface StageParameter {
  typeStage: StageType;
  minDurationDays: number;
  maxDurationDays: number;
  periodStartMin?: string;
  periodEndMax?: string;
}

export interface DelayParameter {
  documentType: DocumentType;
  delayDays: number;
}

export const documentTypeLabels: Record<DocumentType, string> = {
  attestation_scolarite: "Attestation de scolarité",
  attestation_reussite: "Attestation de réussite",
  releve_notes: "Relevé de notes",
  convention_stage: "Convention de stage",
  reclamation: "Réclamation",
};

export const statusLabels: Record<RequestStatus, string> = {
  pending: "En attente",
  accepted: "Traitée",
  rejected: "Refusée",
};

export const complaintNatureLabels: Record<ComplaintNature, string> = {
  Retard: "Retard",
  "Refus contesté": "Refus contesté",
  "Document non reçu": "Document non reçu",
  "Document erroné": "Document erroné",
};
