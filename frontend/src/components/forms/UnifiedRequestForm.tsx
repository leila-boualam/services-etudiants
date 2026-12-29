import { useState, useEffect, useCallback, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useApp } from "@/contexts/AppContext";
import {
  DocumentType,
  documentTypeLabels,
  Student,
  ComplaintNature,
  StageParameter,
  StageType,
} from "@/types";
import {
  academicYears as defaultAcademicYears,
  academicSupervisors as defaultAcademicSupervisors,
} from "@/data/mockData";
import {
  getAcademicYears,
  getStageParameters,
  getSupervisors,
  getStudentAcademicHistory,
  getStudentDemands,
  type StudentHistory,
  type StudentDemand,
} from "@/lib/api";
import { toast } from "sonner";
import {
  FileText,
  CheckCircle,
  Loader2,
  ShieldCheck,
  ShieldX,
  AlertCircle,
} from "lucide-react";
import { debounce } from "@/lib/utils";

const baseSchema = z.object({
  email: z.string().email("Format d'email invalide").max(150, "L'adresse email est trop longue"),
  apogee: z
    .string()
    .regex(/^\d{8}$/, "Le numéro Apogée doit contenir exactement 8 chiffres"),
  cin: z.string().trim().min(1, "Le CIN est obligatoire").max(20, "Le CIN est trop long"),
  documentType: z.enum([
    "attestation_scolarite",
    "attestation_reussite",
    "releve_notes",
    "convention_stage",
    "reclamation",
  ]),
});

function getWholeCalendarMonthDuration(
  startValue?: string,
  endValue?: string,
): number | null {
  const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
  const startMatch = startValue?.match(datePattern);
  const endMatch = endValue?.match(datePattern);
  if (!startMatch || !endMatch) return null;

  const [, startYearValue, startMonthValue, startDayValue] = startMatch;
  const [, endYearValue, endMonthValue, endDayValue] = endMatch;
  const startYear = Number(startYearValue);
  const startMonth = Number(startMonthValue);
  const startDay = Number(startDayValue);
  const endYear = Number(endYearValue);
  const endMonth = Number(endMonthValue);
  const endDay = Number(endDayValue);

  const startDate = new Date(startYear, startMonth - 1, startDay);
  const endDate = new Date(endYear, endMonth - 1, endDay);
  if (
    startDate.getFullYear() !== startYear ||
    startDate.getMonth() !== startMonth - 1 ||
    startDate.getDate() !== startDay ||
    endDate.getFullYear() !== endYear ||
    endDate.getMonth() !== endMonth - 1 ||
    endDate.getDate() !== endDay
  ) {
    return null;
  }

  const months =
    (endYear - startYear) * 12 + (endMonth - startMonth);
  if (months < 1) return null;

  const lastDayOfEndMonth = new Date(endYear, endMonth, 0).getDate();
  const expectedEndDay = Math.min(startDay, lastDayOfEndMonth);
  return endDay === expectedEndDay ? months : null;
}

const extendedSchema = baseSchema
  .extend({
    academicYear: z.string().optional(),
    semester: z.string().optional(),

    // Attestation scolarite
    targetOrganization: z.string().optional(),
    copiesCount: z.string().optional(),

    // Convention stage
    stageType: z.enum(["Initiation", "Technique", "PFA", "PFE"]).optional(),
    stageLocation: z.string().optional(),
    indemnity: z.string().optional(),
    companyName: z.string().optional(),
    companySector: z.string().optional(),
    companyAddress: z.string().optional(),
    companyCityCountry: z.string().optional(),
    supervisorName: z.string().optional(),
    supervisorEmail: z
      .string()
      .email("Format d'email invalide")
      .optional()
      .or(z.literal("")),
    supervisorPhone: z.string().optional(),
    tutorName: z.string().optional(),
    tutorFunction: z.string().optional(),
    stageStartDate: z.string().optional(),
    stageEndDate: z.string().optional(),
    stageSubject: z.string().optional(),
    academicSupervisor: z.string().optional(),

    // Reclamation fields
    nature: z
      .enum([
        "Retard",
        "Refus contesté",
        "Document non reçu",
        "Document erroné",
      ])
      .optional(),
    reclamationSubject: z.string().optional(),
    reclamationMessage: z.string().optional(),
    relatedRequestNumber: z.string().optional(),
  })
  .refine(
    (data) => data.documentType !== "releve_notes" || !!data.semester,
    {
      message: "Veuillez sélectionner un semestre",
      path: ["semester"],
    },
  )
  .refine(
    (data) => {
      if (data.documentType === "reclamation") {
        return (
          !!data.relatedRequestNumber &&
          data.relatedRequestNumber.trim().length > 0
        );
      }
      return true;
    },
    {
      message:
        "Le numéro de référence de document est obligatoire pour une réclamation",
      path: ["relatedRequestNumber"],
    },
  )
  .refine(
    (data) =>
      data.documentType !== "convention_stage" || !!data.stageStartDate,
    {
      message: "Veuillez choisir la date de début du stage",
      path: ["stageStartDate"],
    },
  )
  .refine(
    (data) =>
      data.documentType !== "convention_stage" || !!data.stageEndDate,
    {
      message: "Veuillez choisir la date de fin du stage",
      path: ["stageEndDate"],
    },
  )
  .refine(
    (data) =>
      data.documentType !== "convention_stage" ||
      !data.stageStartDate ||
      !data.stageEndDate ||
      data.stageEndDate > data.stageStartDate,
    {
      message: "La date de fin doit être après la date de début",
      path: ["stageEndDate"],
    },
  )
  .superRefine((data, ctx) => {
    const validateText = (
      value: string | undefined,
      field: string,
      label: string,
      maxLength: number,
      required = true,
    ) => {
      const trimmed = value?.trim() ?? "";
      if (!trimmed) {
        if (required) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${label} est obligatoire`,
            path: [field],
          });
        }
        return;
      }
      if (trimmed.length > maxLength) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} ne doit pas dépasser ${maxLength} caractères`,
          path: [field],
        });
      }
    };

    if (
      data.documentType === "attestation_reussite" ||
      data.documentType === "releve_notes"
    ) {
      validateText(data.academicYear, "academicYear", "L'année universitaire", 9);
      const yearMatch = data.academicYear?.match(/^(\d{4})-(\d{4})$/);
      if (
        data.academicYear &&
        (!yearMatch || Number(yearMatch[2]) !== Number(yearMatch[1]) + 1)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Veuillez sélectionner une année universitaire valide",
          path: ["academicYear"],
        });
      }
    }

    if (data.documentType === "attestation_scolarite") {
      validateText(data.targetOrganization, "targetOrganization", "L'organisme destinataire", 150, false);
      if (data.copiesCount) {
        const copies = Number(data.copiesCount);
        if (!Number.isInteger(copies) || copies < 1 || copies > 10) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Le nombre d'exemplaires doit être un entier entre 1 et 10",
            path: ["copiesCount"],
          });
        }
      }
    }

    if (data.documentType === "reclamation") {
      validateText(data.nature, "nature", "La nature de la réclamation", 50);
      validateText(data.reclamationSubject, "reclamationSubject", "L'objet", 100);
      validateText(data.reclamationMessage, "reclamationMessage", "La description", 1000);
      if (
        data.reclamationMessage &&
        data.reclamationMessage.trim().length < 10
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "La description doit contenir au moins 10 caractères",
          path: ["reclamationMessage"],
        });
      }
    }

    if (data.documentType === "convention_stage") {
      validateText(data.stageType, "stageType", "Le type de stage", 20);
      validateText(data.stageSubject, "stageSubject", "Le sujet du stage", 255);
      validateText(data.companyName, "companyName", "Le nom de l'entreprise", 150);
      validateText(data.companySector, "companySector", "Le secteur d'activité", 100, false);
      validateText(data.companyAddress, "companyAddress", "L'adresse de l'entreprise", 255);
      validateText(data.companyCityCountry, "companyCityCountry", "La ville et le pays", 100);
      validateText(data.supervisorName, "supervisorName", "Le nom du représentant légal", 150);
      validateText(data.supervisorEmail, "supervisorEmail", "L'email du représentant légal", 150);
      validateText(data.supervisorPhone, "supervisorPhone", "Le téléphone du représentant légal", 20);
      validateText(data.tutorName, "tutorName", "Le nom du tuteur", 150);
      validateText(data.tutorFunction, "tutorFunction", "La fonction du tuteur", 100, false);

      const phone = data.supervisorPhone?.trim() ?? "";
      const phoneDigits = phone.replace(/\D/g, "").length;
      if (
        phone &&
        (!/^[+0-9().\s-]+$/.test(phone) || phoneDigits < 9 || phoneDigits > 15)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Veuillez saisir un numéro de téléphone valide",
          path: ["supervisorPhone"],
        });
      }

      if (
        data.stageStartDate &&
        data.stageStartDate < getLocalDateInputValue()
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "La date de début du stage ne peut pas être dans le passé",
          path: ["stageStartDate"],
        });
      }

      if (
        data.stageStartDate &&
        data.stageEndDate &&
        data.stageEndDate > data.stageStartDate &&
        getWholeCalendarMonthDuration(data.stageStartDate, data.stageEndDate) === null
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "La période doit correspondre à un nombre entier de mois",
          path: ["stageEndDate"],
        });
      }

      if (data.indemnity) {
        const amount = Number(data.indemnity);
        if (
          !Number.isFinite(amount) ||
          amount < 0 ||
          amount > 99999999.99 ||
          !/^\d+(?:\.\d{1,2})?$/.test(data.indemnity)
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "L'indemnité doit être un montant positif avec au plus deux décimales",
            path: ["indemnity"],
          });
        }
      }
    }
  });

function getLocalDateInputValue(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

type FormData = z.infer<typeof extendedSchema>;

const semesterLimitByLevel: Record<number, number> = {
  1: 2,
  2: 4,
  3: 6,
  4: 8,
  5: 9,
};

function getSemestersForLevel(level?: number | string): string[] {
  const limit = semesterLimitByLevel[Number(level)] ?? 0;
  return Array.from({ length: limit }, (_, index) => `S${index + 1}`);
}

interface UnifiedRequestFormProps {
  initialDocumentType?: DocumentType;
  compact?: boolean;
}

export function UnifiedRequestForm({
  initialDocumentType,
  compact = false,
}: UnifiedRequestFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [verifiedStudent, setVerifiedStudent] = useState<Student | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<{
    success: boolean;
    message: string;
    referenceNumber?: string;
  } | null>(null);
  const [academicYears, setAcademicYears] =
    useState<string[]>(defaultAcademicYears);
  const [academicSupervisors, setAcademicSupervisors] = useState<string[]>(
    defaultAcademicSupervisors,
  );
  const [stageParameters, setStageParameters] = useState<StageParameter[]>([]);
  const [studentHistory, setStudentHistory] = useState<StudentHistory[]>([]);
  const [studentDemands, setStudentDemands] = useState<StudentDemand[]>([]);
  const [isLoadingStudentDemands, setIsLoadingStudentDemands] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const validationSequenceRef = useRef(0);

  const { validateStudent, addRequest, addComplaint } = useApp();

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(extendedSchema),
    defaultValues: {
      documentType: initialDocumentType,
      stageType: "Technique",
      nature: "Retard",
      copiesCount: "1",
    },
  });

  const email = watch("email");
  const apogee = watch("apogee");
  const cin = watch("cin");
  const documentType = watch("documentType") as DocumentType;
  const relatedRequestNumber = watch("relatedRequestNumber");
  const nature = watch("nature");
  const stageType = watch("stageType");
  const stageStartDate = watch("stageStartDate");
  const todayDate = getLocalDateInputValue();
  const minimumStageEndDate =
    stageStartDate && stageStartDate > todayDate ? stageStartDate : todayDate;
  const formErrorMessages = Object.values(errors)
    .map((error) => error?.message)
    .filter((message): message is string => typeof message === "string");
  const availableSemesters = getSemestersForLevel(verifiedStudent?.niveau);
  const stageParameter = stageParameters.find(
    (parameter) => parameter.typeStage === stageType,
  );
  const stageDurationMinMonths = stageParameter
    ? Math.ceil(stageParameter.minDurationDays / 30)
    : undefined;
  const stageDurationMaxMonths = stageParameter
    ? Math.floor(stageParameter.maxDurationDays / 30)
    : undefined;
  const claimableDemands = studentDemands.filter((demand) => demand.claim.allowed);
  const selectedDemand = claimableDemands.find(
    (demand) => demand.referenceNumber === relatedRequestNumber,
  );
  const allowedComplaintNatures = selectedDemand?.claim.natures ?? [];

  const validateStudentIdentity = useCallback(
    async (emailVal: string, apogeeVal: string, cinVal: string) => {
      const validationSequence = ++validationSequenceRef.current;
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);
      const apogeeValid = /^\d{8}$/.test(apogeeVal);
      const cinValid = !!cinVal && cinVal.length >= 1;

      if (!emailValid || !apogeeValid || !cinValid) {
        setVerifiedStudent(null);
        setValidationError(null);
        setIsValidating(false);
        return;
      }

      setIsValidating(true);
      try {
        const student = await validateStudent(emailVal, apogeeVal, cinVal);
        if (validationSequence !== validationSequenceRef.current) return;
        if (student) {
          setVerifiedStudent(student);
          setValidationError(null);
        } else {
          setVerifiedStudent(null);
          setValidationError(
            "Les informations saisies ne correspondent à aucun étudiant enregistré.",
          );
        }
      } finally {
        if (validationSequence === validationSequenceRef.current) {
          setIsValidating(false);
        }
      }
    },
    [validateStudent],
  );

  useEffect(() => {
    validationSequenceRef.current += 1;
    setVerifiedStudent(null);
    setValidationError(null);

    if (email && apogee && cin) {
      const timeout = window.setTimeout(() => {
        void validateStudentIdentity(email, apogee, cin);
      }, 600);
      return () => window.clearTimeout(timeout);
    } else {
      setIsValidating(false);
    }
  }, [email, apogee, cin, validateStudentIdentity]);

  useEffect(() => {
    setValue("semester", undefined);
    if (verifiedStudent) {
      getStudentAcademicHistory(String(verifiedStudent.id))
        .then((history) => {
          setStudentHistory(history);
        })
        .catch((err) => {
          console.error("Failed to load student history", err);
          setStudentHistory([]);
        });
    } else {
      setStudentHistory([]);
    }
  }, [verifiedStudent, setValue]);

  useEffect(() => {
    let cancelled = false;

    if (!verifiedStudent || documentType !== "reclamation") {
      setStudentDemands([]);
      setIsLoadingStudentDemands(false);
      setValue("relatedRequestNumber", "");
      return () => {
        cancelled = true;
      };
    }

    setStudentDemands([]);
    setIsLoadingStudentDemands(true);
    setValue("relatedRequestNumber", "");
    getStudentDemands(verifiedStudent.email, verifiedStudent.apogee, verifiedStudent.cin)
      .then((demands) => {
        if (!cancelled) setStudentDemands(demands);
      })
      .catch((error) => {
        console.error("Erreur lors du chargement des demandes de l'étudiant", error);
        if (!cancelled) {
          setStudentDemands([]);
          toast.error("Impossible de charger les demandes de cet étudiant.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingStudentDemands(false);
      });

    return () => {
      cancelled = true;
    };
  }, [verifiedStudent, documentType, setValue]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [years, sups, stageRules] = await Promise.all([
          getAcademicYears().catch(() => defaultAcademicYears),
          getSupervisors().catch(() => defaultAcademicSupervisors),
          getStageParameters().catch((error) => {
            console.error("Erreur lors du chargement des durées de stage", error);
            return [];
          }),
        ]);
        setAcademicYears(years);
        setStageParameters(stageRules);
        setAcademicSupervisors(
          Array.isArray(sups) && typeof sups[0] === "string"
            ? (sups as string[])
            : defaultAcademicSupervisors,
        );
      } catch (error) {
        console.error("Erreur lors du chargement des données", error);
      }
    };
    loadData();
  }, []);

  const onSubmit = async (data: FormData) => {
    if (!verifiedStudent) {
      toast.error("Veuillez d'abord vérifier vos informations");
      return;
    }

    if (data.documentType === "convention_stage") {
      const monthDuration = getWholeCalendarMonthDuration(
        data.stageStartDate,
        data.stageEndDate,
      );
      const rules = stageParameters.find(
        (parameter) => parameter.typeStage === data.stageType,
      );
      if (monthDuration === null) {
        setError("stageEndDate", {
          type: "validate",
          message: "La période doit correspondre à un nombre entier de mois",
        });
        return;
      }
      if (rules) {
        const minMonths = Math.ceil(rules.minDurationDays / 30);
        const maxMonths = Math.floor(rules.maxDurationDays / 30);
        if (monthDuration < minMonths || monthDuration > maxMonths) {
          setError("stageEndDate", {
            type: "validate",
            message: `Pour ce type de stage, la durée doit être comprise entre ${minMonths} et ${maxMonths} mois`,
          });
          return;
        }
      }
    }

    setIsSubmitting(true);
    setSubmitResult(null);

    try {
      if (data.documentType === "reclamation") {
        if (!selectedDemand) {
          toast.error("Veuillez sélectionner une demande pouvant faire l'objet d'une réclamation.");
          return;
        }

        await addComplaint({
          studentEmail: data.email,
          apogee: data.apogee,
          cin: data.cin,
          nature: data.nature,
          subject: data.reclamationSubject || "",
          description: data.reclamationMessage || "",
          status: "pending" as const,
          relatedRequestNumber: data.relatedRequestNumber || undefined,
        });

        setSubmitResult({
          success: true,
          message:
            "Votre réclamation a été enregistrée avec succès. Vous recevrez une notification par email dès traitement.",
        });
      } else {
        await addRequest({
          studentId: String(verifiedStudent.id),
          student: verifiedStudent,
          documentType: data.documentType as DocumentType,
          status: "pending" as const,
          academicYear: data.academicYear,
          semester: data.semester,
          targetOrganization: data.targetOrganization,
          copiesCount: data.copiesCount ? parseInt(data.copiesCount, 10) : 1,
          stageType: data.stageType,
          stageLocation: data.stageLocation,
          indemnity: data.indemnity,
          companyName: data.companyName,
          companySector: data.companySector,
          companyAddress: data.companyAddress,
          companyCityCountry: data.companyCityCountry,
          supervisorName: data.supervisorName,
          supervisorEmail: data.supervisorEmail,
          supervisorPhone: data.supervisorPhone,
          tutorName: data.tutorName,
          tutorFunction: data.tutorFunction,
          stageStartDate: data.stageStartDate
            ? new Date(data.stageStartDate)
            : undefined,
          stageEndDate: data.stageEndDate
            ? new Date(data.stageEndDate)
            : undefined,
          stageSubject: data.stageSubject,
          academicSupervisor: data.academicSupervisor,
        });

        setSubmitResult({
          success: true,
          message:
            "Votre demande a été enregistrée avec succès. Un email de confirmation vous a été envoyé.",
        });
      }

      toast.success("Demande enregistrée avec succès !", { duration: 5000 });

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      reset({
        documentType: initialDocumentType,
        stageType: "Technique",
        nature: "Retard",
        copiesCount: "1",
      });
      setVerifiedStudent(null);
      setValidationError(null);
      setStudentHistory([]);

      timeoutRef.current = setTimeout(() => {
        setSubmitResult(null);
      }, 7000);
    } catch (error) {
      console.error("Erreur lors de l'envoi de la demande", error);
      const errorMessage =
        error instanceof TypeError
          ? "Serveur injoignable. Vérifiez votre connexion et réessayez."
          : error instanceof Error &&
              error.message &&
              !/^Erreur API \(\d+\)$/.test(error.message)
            ? error.message
            : "Une erreur est survenue lors de l'envoi de votre demande. Veuillez réessayer.";
      setSubmitResult({
        success: false,
        message: errorMessage,
      });
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isStudentFieldsComplete = email && apogee && cin;
  return (
    <Card
      className={`w-full animate-fade-in ${
        compact
          ? "border-0 bg-transparent shadow-none"
          : "mx-auto max-w-2xl shadow-elegant"
      }`}
    >
      {!compact && (
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <CardTitle className="font-display text-2xl">
                Espace Étudiant
              </CardTitle>
              <CardDescription>
                Demandez un document officiel ou soumettez une réclamation
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      )}
      <CardContent className={compact ? "p-0" : undefined}>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className={compact ? "space-y-4" : "space-y-6"}
        >
          {formErrorMessages.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
            >
              <p className="font-semibold">Veuillez corriger les champs suivants :</p>
              <ul className="mt-2 list-inside list-disc space-y-1">
                {formErrorMessages.map((message, index) => (
                  <li key={`${message}-${index}`}>{message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Identification Étudiant */}
          <div className="space-y-4">
            {!compact && (
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                  1. Identification de l'étudiant
                </h3>
                {isValidating && (
                  <div className="flex items-center gap-2 text-muted-foreground text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Vérification...
                  </div>
                )}
                {!isValidating && verifiedStudent && (
                  <div className="flex items-center gap-2 text-success text-sm">
                    <ShieldCheck className="h-4 w-4" />
                    Étudiant vérifié
                  </div>
                )}
                {!isValidating &&
                  validationError &&
                  isStudentFieldsComplete && (
                    <div className="flex items-center gap-2 text-destructive text-sm">
                      <ShieldX className="h-4 w-4" />
                      Non vérifié
                    </div>
                  )}
              </div>
            )}

            <div
              className={compact ? "grid gap-4" : "grid gap-4 sm:grid-cols-2"}
            >
              <div className="space-y-2">
                <Label htmlFor="email">Adresse email institutionnelle *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="prenom.nom@etu.uae.ac.ma"
                  {...register("email")}
                  className={
                    errors.email
                      ? "border-destructive"
                      : verifiedStudent
                        ? "border-success"
                        : ""
                  }
                />
                {errors.email && (
                  <p className="text-xs text-destructive">
                    {errors.email.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="apogee">N° Apogée *</Label>
                <Input
                  id="apogee"
                  placeholder="12345678"
                  {...register("apogee")}
                  className={
                    errors.apogee
                      ? "border-destructive"
                      : verifiedStudent
                        ? "border-success"
                        : ""
                  }
                />
                {errors.apogee && (
                  <p className="text-xs text-destructive">
                    {errors.apogee.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cin">C.I.N. *</Label>
              <Input
                id="cin"
                placeholder="AB123456"
                {...register("cin")}
                className={
                  errors.cin
                    ? "border-destructive"
                    : verifiedStudent
                      ? "border-success"
                      : ""
                }
              />
              {errors.cin && (
                <p className="text-xs text-destructive">{errors.cin.message}</p>
              )}
            </div>

            {validationError && isStudentFieldsComplete && !isValidating && (
              <div className="flex items-start gap-3 rounded-lg p-3 bg-destructive/10 text-destructive animate-fade-in">
                <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
                <p className="text-sm">{validationError}</p>
              </div>
            )}

            {verifiedStudent && (
              <div className="flex items-start gap-3 rounded-lg p-3 bg-success/10 text-success animate-fade-in">
                <CheckCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                  <p className="font-medium">
                    Étudiant : {verifiedStudent.firstName}{" "}
                    {verifiedStudent.lastName}
                  </p>
                  {verifiedStudent.filiere && (
                    <p className="text-success/80">
                      Filière : {verifiedStudent.filiere} (Niveau{" "}
                      {verifiedStudent.niveau || 1})
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {(!compact || verifiedStudent) && (
            <>
              {/* Type de Demande */}
              <div className="space-y-2">
                <Label>2. Type de démarche *</Label>
                <Select
                  value={documentType}
                  onValueChange={(value) =>
                    setValue("documentType", value as DocumentType)
                  }
                  disabled={!verifiedStudent}
                >
                  <SelectTrigger
                    className={`bg-background ${!verifiedStudent ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    <SelectValue
                      placeholder={
                        verifiedStudent
                          ? "Sélectionner le type de document"
                          : "Veuillez d'abord vous identifier"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    {Object.entries(documentTypeLabels).map(
                      ([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* Formulaire spécifique : Attestation de Scolarité */}
              {documentType === "attestation_scolarite" && (
                <div className="space-y-4 animate-fade-in rounded-lg border border-border bg-muted/20 p-4">
                  <h4 className="font-medium text-foreground">
                    Détails de l'attestation de scolarité
                  </h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Organisme destinataire</Label>
                      <Input
                        placeholder="Ex: Consulat, Banque, CNSS..."
                        {...register("targetOrganization")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Nombre d'exemplaires (1 à 10)</Label>
                      <Input
                        type="number"
                        min="1"
                        max="10"
                        defaultValue="1"
                        {...register("copiesCount")}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Formulaire spécifique : Réclamation */}
              {documentType === "reclamation" && (
                <div className="space-y-4 animate-fade-in rounded-lg border border-border bg-muted/30 p-4">
                  <h4 className="font-medium text-foreground">
                    Détails de la réclamation
                  </h4>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="relatedRequestNumber">
                        Référence de la demande concernée *
                      </Label>
                      <Select
                        value={relatedRequestNumber}
                        onValueChange={(value) => {
                          setValue("relatedRequestNumber", value, { shouldValidate: true });
                          const demand = claimableDemands.find(
                            (item) => item.referenceNumber === value,
                          );
                          const firstAllowedNature = demand?.claim.natures[0];
                          if (firstAllowedNature) {
                            setValue("nature", firstAllowedNature as ComplaintNature, {
                              shouldValidate: true,
                            });
                          }
                        }}
                        disabled={isLoadingStudentDemands || claimableDemands.length === 0}
                      >
                        <SelectTrigger
                          id="relatedRequestNumber"
                          className={`bg-background ${errors.relatedRequestNumber ? "border-destructive" : ""}`}
                        >
                          <SelectValue
                            placeholder={
                              isLoadingStudentDemands
                                ? "Chargement de vos demandes..."
                                : "Sélectionner une demande réclamable"
                            }
                          />
                        </SelectTrigger>
                        <SelectContent className="bg-popover z-50">
                          {claimableDemands.map((demand) => (
                            <SelectItem key={demand.id} value={demand.referenceNumber}>
                              {demand.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {isLoadingStudentDemands && (
                        <p className="text-xs text-muted-foreground">Chargement de vos demandes...</p>
                      )}
                      {!isLoadingStudentDemands && studentDemands.length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          Aucune demande trouvée pour cet étudiant.
                        </p>
                      )}
                      {!isLoadingStudentDemands &&
                        studentDemands.length > 0 &&
                        claimableDemands.length === 0 && (
                          <p className="text-xs text-muted-foreground">
                            Aucune demande ne peut faire l'objet d'une réclamation pour le moment.
                          </p>
                        )}
                      {errors.relatedRequestNumber && (
                        <p className="text-xs text-destructive">
                          {errors.relatedRequestNumber.message}
                        </p>
                      )}
                    </div>
                    {stageDurationMinMonths !== undefined &&
                      stageDurationMaxMonths !== undefined && (
                        <p className="text-xs text-muted-foreground">
                          Durée autorisée pour ce type de stage : de{" "}
                          {stageDurationMinMonths} à {stageDurationMaxMonths} mois.
                        </p>
                      )}

                    <div className="space-y-2">
                      <Label>Nature de la réclamation *</Label>
                      <Select
                        value={nature}
                        disabled={!selectedDemand}
                        onValueChange={(val) =>
                          setValue("nature", val as ComplaintNature, { shouldValidate: true })
                        }
                      >
                        <SelectTrigger className="bg-background">
                          <SelectValue placeholder="Sélectionner la nature" />
                        </SelectTrigger>
                        <SelectContent>
                          {allowedComplaintNatures.map((allowedNature) => (
                            <SelectItem key={allowedNature} value={allowedNature}>
                              {allowedNature === "Retard"
                                ? "Retard de traitement"
                                : allowedNature}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Objet *</Label>
                    <Input
                      placeholder="Objet court de la réclamation"
                      {...register("reclamationSubject")}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Description détaillée *</Label>
                    <Textarea
                      placeholder="Expliquez la situation avec précision..."
                      rows={4}
                      {...register("reclamationMessage")}
                    />
                  </div>
                </div>
              )}

              {/* Formulaire spécifique : Attestation de réussite ou Relevé de notes */}
              {(documentType === "attestation_reussite" ||
                documentType === "releve_notes") && (
                <div className="grid gap-4 sm:grid-cols-2 animate-fade-in rounded-lg border border-border bg-muted/20 p-4">
                  <div className="space-y-2">
                    <Label>Année universitaire *</Label>
                    <Select
                      onValueChange={(value) =>
                        setValue("academicYear", value, { shouldValidate: true })
                      }
                    >
                      <SelectTrigger className="bg-background">
                        <SelectValue placeholder="Sélectionner l'année" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover z-50">
                        {studentHistory.length > 0
                          ? studentHistory.map((h) => (
                              <SelectItem key={h.year} value={h.year}>
                                {h.year}
                              </SelectItem>
                            ))
                          : academicYears.map((year) => (
                              <SelectItem key={year} value={year}>
                                {year}
                              </SelectItem>
                            ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {documentType === "releve_notes" && (
                    <div className="space-y-2">
                      <Label>Semestre concerné *</Label>
                      <Select
                        onValueChange={(value) =>
                          setValue("semester", value, { shouldValidate: true })
                        }
                      >
                        <SelectTrigger className="bg-background">
                          <SelectValue placeholder="Sélectionner le semestre" />
                        </SelectTrigger>
                        <SelectContent className="bg-popover z-50">
                          {availableSemesters.map((sem) => (
                            <SelectItem key={sem} value={sem}>
                              {sem}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.semester && (
                        <p className="text-xs text-destructive">
                          {errors.semester.message}
                        </p>
                      )}
                      {availableSemesters.length === 0 && verifiedStudent && (
                        <p className="text-xs text-destructive">
                          Niveau étudiant non reconnu, aucun semestre disponible.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Formulaire spécifique : Convention de stage */}
              {documentType === "convention_stage" && (
                <div className="space-y-4 animate-fade-in rounded-lg border border-border bg-muted/30 p-4">
                  <h4 className="font-medium text-foreground">
                    Informations de la convention de stage
                  </h4>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Type de stage *</Label>
                      <Select
                        defaultValue="Technique"
                        onValueChange={(val) =>
                          setValue("stageType", val as StageType, {
                            shouldValidate: true,
                          })
                        }
                      >
                        <SelectTrigger className="bg-background">
                          <SelectValue placeholder="Type de stage" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Initiation">
                            Stage d'Initiation
                          </SelectItem>
                          <SelectItem value="Technique">
                            Stage Technique / Application
                          </SelectItem>
                          <SelectItem value="PFA">
                            Projet de Fin d'Année (PFA)
                          </SelectItem>
                          <SelectItem value="PFE">
                            Projet de Fin d'Études (PFE)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Sujet / Intitulé du stage *</Label>
                      <Input
                        placeholder="Ex: Développement d'une plateforme web"
                        {...register("stageSubject")}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Nom de l'entreprise d'accueil *</Label>
                      <Input
                        placeholder="Nom officiel"
                        {...register("companyName")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Secteur d'activité</Label>
                      <Input
                        placeholder="Ex: Informatique, Télécoms, Banque..."
                        {...register("companySector")}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Adresse de l'entreprise *</Label>
                      <Input
                        placeholder="Adresse complète"
                        {...register("companyAddress")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Ville / Pays *</Label>
                      <Input
                        placeholder="Ex: Tétouan, Maroc"
                        {...register("companyCityCountry")}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label>Représentant légal *</Label>
                      <Input
                        placeholder="Nom du responsable"
                        {...register("supervisorName")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email du responsable *</Label>
                      <Input
                        type="email"
                        placeholder="contact@entreprise.ma"
                        {...register("supervisorEmail")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Téléphone du responsable *</Label>
                      <Input
                        placeholder="05XXXXXXXX"
                        {...register("supervisorPhone")}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Nom du tuteur professionnel *</Label>
                      <Input
                        placeholder="Tuteur en entreprise"
                        {...register("tutorName")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Fonction du tuteur</Label>
                      <Input
                        placeholder="Ex: Chef de projet, Lead Dev..."
                        {...register("tutorFunction")}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label>Date de début *</Label>
                      <Input
                        type="date"
                        min={todayDate}
                        {...register("stageStartDate")}
                      />
                      {errors.stageStartDate && (
                        <p className="text-xs text-destructive">
                          {errors.stageStartDate.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Date de fin *</Label>
                      <Input
                        type="date"
                        min={minimumStageEndDate}
                        {...register("stageEndDate")}
                      />
                      {errors.stageEndDate && (
                        <p className="text-xs text-destructive">
                          {errors.stageEndDate.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Indemnité mensuelle (optionnelle)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Ex: 2500"
                        {...register("indemnity")}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>
                      Encadrant pédagogique souhaité (Professeur ENSA)
                    </Label>
                    <Select
                      onValueChange={(value) =>
                        setValue("academicSupervisor", value)
                      }
                    >
                      <SelectTrigger className="bg-background">
                        <SelectValue placeholder="Sélectionner un enseignant" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover z-50">
                        {academicSupervisors.map((sup) => (
                          <SelectItem key={sup} value={sup}>
                            {sup}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Résultat soumission */}
          {submitResult && (
            <div
              className={`flex items-start gap-3 rounded-lg p-4 animate-fade-in ${
                submitResult.success
                  ? "bg-success/10 text-success"
                  : "bg-destructive/10 text-destructive"
              }`}
            >
              {submitResult.success ? (
                <CheckCircle className="h-5 w-5 mt-0.5" />
              ) : (
                <AlertCircle className="h-5 w-5 mt-0.5" />
              )}
              <p className="font-medium text-sm">{submitResult.message}</p>
            </div>
          )}

          {(!compact || verifiedStudent) && (
            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={isSubmitting || !verifiedStudent || !documentType}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Traitement en cours...
                </>
              ) : (
                "Soumettre la démarche"
              )}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
