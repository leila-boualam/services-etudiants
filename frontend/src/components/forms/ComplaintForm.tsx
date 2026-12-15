import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { getStudentDemands, type StudentDemand } from "@/lib/api";
import { ComplaintNature } from "@/types";

const complaintSchema = z.object({
  email: z.string().email("Format d'email invalide"),
  apogee: z
    .string()
    .regex(/^\d{8}$/, "Le numéro Apogée doit contenir exactement 8 chiffres"),
  cin: z.string().min(1, "Le CIN est obligatoire"),
  nature: z.enum(["Retard", "Refus contesté", "Document non reçu", "Document erroné"], {
    errorMap: () => ({ message: "Veuillez choisir la nature de la réclamation" }),
  }),
  relatedRequestNumber: z.string().min(1, "Veuillez sélectionner une demande"),
  subject: z.string().min(1, "L'objet est obligatoire").max(100, "L'objet ne doit pas dépasser 100 caractères"),
  description: z
    .string()
    .min(10, "La description doit contenir au moins 10 caractères")
    .max(1000, "La description ne doit pas dépasser 1000 caractères"),
});

type FormData = z.infer<typeof complaintSchema>;

// Styles de la maquette (.card, .fld, .inp, .msg, .btn) avec les couleurs du thème (clair / sombre)
const FONT = "font-sans";
const INP =
  "w-full rounded-[10px] border border-border bg-background px-3 py-2.5 text-[13.5px] text-foreground outline-none transition focus:border-blue-600 disabled:opacity-50";
const INP_ERR = "border-rose-500";
const FLD = "mb-1 mt-3 block text-[12.5px] font-semibold text-muted-foreground";
const ERR = "mt-1 text-xs text-rose-600 dark:text-rose-400";
const BTN =
  "inline-flex items-center justify-center gap-2 rounded-full bg-blue-600 px-[22px] py-[11px] text-[13.5px] font-bold text-white transition hover:-translate-y-px hover:bg-blue-500 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40";

const natureLabels: Record<string, string> = {
  Retard: "Retard de traitement",
  "Refus contesté": "Refus contesté",
  "Document non reçu": "Document non reçu",
  "Document erroné": "Document erroné",
};

// Ce que l'étudiant voit de l'état de sa réclamation (§9.5)
const stateLabels: Record<string, string> = {
  Ouverte: "Ouverte (en cours de traitement)",
  Escaladée: "Escaladée à l'administration",
  Clôturée: "Clôturée",
};

export function ComplaintForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingDemands, setIsLoadingDemands] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    success: boolean;
    message: string;
    reference?: string;
  } | null>(null);
  const [studentDemands, setStudentDemands] = useState<StudentDemand[]>([]);
  const [verifiedStudent, setVerifiedStudent] = useState<{ email: string; apogee: string; cin: string } | null>(null);
  const { addComplaint, validateStudent } = useApp();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(complaintSchema) });

  const email = watch("email");
  const apogee = watch("apogee");
  const cin = watch("cin");
  const relatedRequestNumber = watch("relatedRequestNumber");
  const nature = watch("nature");

  // Demandes sur lesquelles une réclamation est possible / impossible (règles du §9)
  const claimable = studentDemands.filter((d) => d.claim?.allowed);
  const notClaimable = studentDemands.filter((d) => !d.claim?.allowed);
  const selectedDemand = claimable.find((d) => d.referenceNumber === relatedRequestNumber);
  const allowedNatures = selectedDemand?.claim.natures ?? [];

  const loadDemands = async (student: { email: string; apogee: string; cin: string }) => {
    setIsLoadingDemands(true);
    try {
      setStudentDemands(await getStudentDemands(student.email, student.apogee, student.cin));
    } catch (error) {
      console.error("Erreur lors du chargement des demandes:", error);
      toast.error("Erreur lors du chargement de vos demandes");
      setStudentDemands([]);
    } finally {
      setIsLoadingDemands(false);
    }
  };

  useEffect(() => {
    if (!verifiedStudent) {
      setStudentDemands([]);
      setValue("relatedRequestNumber", "");
      return;
    }
    loadDemands(verifiedStudent);
  }, [verifiedStudent, setValue]);

  // Vérification automatique de l'identité (message unique, rien n'est révélé en cas d'échec)
  useEffect(() => {
    const validate = async () => {
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "");
      const apogeeValid = /^\d{8}$/.test(apogee || "");
      const cinValid = !!cin && cin.length >= 1;

      if (!emailValid || !apogeeValid || !cinValid) {
        setVerifiedStudent(null);
        return;
      }
      try {
        const student = await validateStudent(email, apogee, cin);
        setVerifiedStudent(student ? { email, apogee, cin } : null);
      } catch (error) {
        console.error("Erreur de validation:", error);
        setVerifiedStudent(null);
      }
    };
    const timeoutId = setTimeout(validate, 600);
    return () => clearTimeout(timeoutId);
  }, [email, apogee, cin, validateStudent]);

  const handleSelectDemand = (value: string) => {
    setValue("relatedRequestNumber", value, { shouldValidate: true });
    const d = claimable.find((x) => x.referenceNumber === value);
    // La nature dépend de l'état de la demande : on pré-sélectionne la première autorisée
    if (d && d.claim.natures.length > 0) {
      setValue("nature", d.claim.natures[0] as ComplaintNature, { shouldValidate: true });
    }
  };

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    setSubmitResult(null);

    try {
      const student = await validateStudent(data.email, data.apogee, data.cin);
      if (!student) {
        setSubmitResult({
          success: false,
          message:
            "Les informations saisies ne correspondent à aucun étudiant enregistré. Veuillez vérifier votre email, numéro Apogée et CIN.",
        });
        return;
      }

      const result = await addComplaint({
        studentEmail: data.email,
        apogee: data.apogee,
        cin: data.cin,
        nature: data.nature,
        subject: data.subject,
        description: data.description,
        status: "pending",
        relatedRequestNumber: data.relatedRequestNumber,
      });

      setSubmitResult({
        success: true,
        reference: result.referenceNumber,
        message:
          "Votre réclamation a été enregistrée. Un e-mail de confirmation vous a été envoyé et vous recevrez la réponse du service par e-mail.",
      });
      toast.success("Réclamation envoyée avec succès !", { duration: 5000 });

      const keep = verifiedStudent;
      reset({ email: data.email, apogee: data.apogee, cin: data.cin, subject: "", description: "" });
      setValue("relatedRequestNumber", "");
      if (keep) loadDemands(keep); // met à jour la liste : la demande n'est plus réclamable (RG14)
    } catch (error) {
      setSubmitResult({
        success: false,
        message:
          error instanceof Error && error.message && !error.message.startsWith("API error")
            ? error.message
            : "Une erreur est survenue lors de l'envoi de votre réclamation. Veuillez réessayer.",
      });
      toast.error("Erreur lors de l'envoi de la réclamation");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`relative mx-auto my-7 w-full max-w-[600px] overflow-hidden rounded-2xl border border-border bg-muted/40 p-[26px] text-foreground shadow-sm ${FONT}`}
    >
      {/* Bandeau multicolore (.card-stripe) */}
      <div
        className="absolute inset-x-0 top-0 h-1"
        style={{ background: "linear-gradient(90deg,#0f52d6,#42a5f5,#f5a623,#ec407a)" }}
      />

      <h2 className={`m-0 mb-2.5 text-[22px] font-extrabold tracking-tight ${FONT}`}>Déposer une réclamation</h2>
      <p className="m-0 mb-1.5 text-[12.5px] leading-normal text-muted-foreground">
        Identifiez-vous, choisissez la demande concernée puis décrivez votre réclamation. Une seule réclamation est
        autorisée par demande (RG14).
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className={FLD} htmlFor="email">
              Adresse e-mail institutionnelle *
            </label>
            <input
              id="email"
              type="email"
              autoComplete="off"
              placeholder="prenom.nom@etu.uae.ac.ma"
              {...register("email")}
              className={`${INP} ${errors.email ? INP_ERR : ""}`}
            />
            {errors.email && <p className={ERR}>{errors.email.message}</p>}
          </div>
          <div>
            <label className={FLD} htmlFor="apogee">
              N° Apogée *
            </label>
            <input
              id="apogee"
              inputMode="numeric"
              placeholder="12345678"
              {...register("apogee")}
              className={`${INP} ${errors.apogee ? INP_ERR : ""}`}
            />
            {errors.apogee && <p className={ERR}>{errors.apogee.message}</p>}
          </div>
        </div>

        <label className={FLD} htmlFor="cin">
          C.I.N. *
        </label>
        <input
          id="cin"
          type="password"
          autoComplete="off"
          placeholder="AB123456"
          {...register("cin")}
          className={`${INP} ${errors.cin ? INP_ERR : ""}`}
        />
        {errors.cin && <p className={ERR}>{errors.cin.message}</p>}

        {verifiedStudent && (
          <div className="mt-3 rounded-[10px] bg-emerald-500/15 px-3 py-2.5 text-[12.5px] leading-normal text-emerald-700 dark:text-emerald-300">
            <b>Identité vérifiée</b> — les informations saisies correspondent à votre fiche étudiant.
          </div>
        )}

        {verifiedStudent && (
          <div className="mt-1">
            {isLoadingDemands ? (
              <p className="mt-3 flex items-center gap-2 text-[12.5px] text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Chargement de vos demandes...
              </p>
            ) : studentDemands.length === 0 ? (
              <div className="mt-3 rounded-[10px] bg-rose-500/15 px-3 py-2.5 text-[12.5px] text-rose-700 dark:text-rose-300">
                Aucune demande trouvée pour cet étudiant.
              </div>
            ) : (
              <>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className={FLD} htmlFor="relatedRequestNumber">
                      Demande concernée *
                    </label>
                    {claimable.length === 0 ? (
                      <p className="m-0 rounded-[10px] bg-amber-500/15 px-3 py-2.5 text-[12.5px] leading-normal text-amber-700 dark:text-amber-300">
                        Aucune de vos demandes ne peut faire l'objet d'une réclamation pour le moment.
                      </p>
                    ) : (
                      <select
                        id="relatedRequestNumber"
                        className={`${INP} ${errors.relatedRequestNumber ? INP_ERR : ""}`}
                        value={relatedRequestNumber || ""}
                        onChange={(e) => handleSelectDemand(e.target.value)}
                      >
                        <option value="">Sélectionner une demande</option>
                        {claimable.map((d) => (
                          <option key={d.id} value={d.referenceNumber}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    )}
                    {errors.relatedRequestNumber && <p className={ERR}>{errors.relatedRequestNumber.message}</p>}
                  </div>

                  <div>
                    <label className={FLD} htmlFor="nature">
                      Nature *
                    </label>
                    <select
                      id="nature"
                      className={`${INP} ${errors.nature ? INP_ERR : ""}`}
                      value={nature || ""}
                      disabled={!selectedDemand}
                      onChange={(e) => setValue("nature", e.target.value as ComplaintNature, { shouldValidate: true })}
                    >
                      {!selectedDemand && <option value="">Choisissez d'abord la demande</option>}
                      {allowedNatures.map((n) => (
                        <option key={n} value={n}>
                          {natureLabels[n] ?? n}
                        </option>
                      ))}
                    </select>
                    {errors.nature && <p className={ERR}>{errors.nature.message}</p>}
                  </div>
                </div>

                {notClaimable.length > 0 && (
                  <div className="mt-3 rounded-xl border border-border bg-card p-3.5">
                    <h4 className="m-0 mb-2 text-[13px] font-extrabold text-blue-600 dark:text-blue-400">
                      Demandes sans réclamation possible actuellement
                    </h4>
                    <ul className="m-0 list-none space-y-1.5 p-0 text-[12.5px] leading-normal text-muted-foreground">
                      {notClaimable.map((d) => (
                        <li key={d.id}>
                          <b className="text-foreground">{d.referenceNumber}</b>
                          {" — "}
                          {d.complaint ? (
                            <>
                              réclamation <b>{d.complaint.referenceNumber}</b> :{" "}
                              <b>{stateLabels[d.complaint.state] ?? d.complaint.state}</b>
                              {d.complaint.state === "Clôturée" && d.complaint.result ? ` (${d.complaint.result})` : ""}
                            </>
                          ) : (
                            d.claim?.message
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <label className={FLD} htmlFor="subject">
          Objet *
        </label>
        <input
          id="subject"
          placeholder="Résumé court"
          {...register("subject")}
          className={`${INP} ${errors.subject ? INP_ERR : ""}`}
        />
        {errors.subject && <p className={ERR}>{errors.subject.message}</p>}

        <label className={FLD} htmlFor="description">
          Description *
        </label>
        <textarea
          id="description"
          rows={4}
          placeholder="Détaillez votre réclamation..."
          {...register("description")}
          className={`${INP} ${errors.description ? INP_ERR : ""}`}
        />
        {errors.description && <p className={ERR}>{errors.description.message}</p>}

        {submitResult && (
          <div
            role="status"
            className={`mt-3 rounded-[10px] px-3 py-2.5 text-[12.5px] leading-normal ${
              submitResult.success ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
            }`}
          >
            {submitResult.message}
            {submitResult.reference && (
              <>
                <br />
                Référence de votre réclamation : <b>{submitResult.reference}</b>
              </>
            )}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="submit" className={BTN} disabled={isSubmitting || !verifiedStudent || !selectedDemand}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Envoi en cours...
              </>
            ) : (
              "Envoyer la réclamation"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
