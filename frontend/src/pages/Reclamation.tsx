import { ComplaintForm } from "@/components/forms/ComplaintForm";

// Maquette : titre de section avec barres colorées, cartes d'étapes, carte de formulaire
const FONT = "font-sans";

const steps = [
  { n: "1", title: "Soumettez", text: "Identifiez-vous et décrivez votre problème. Vous recevez la référence REC-… par e-mail (N4)." },
  { n: "2", title: "Traitement", text: "Le service concerné instruit votre réclamation. Sans réponse sous 5 jours, elle est escaladée à l'administrateur." },
  { n: "3", title: "Réponse", text: "Vous recevez le résultat (fondée, non fondée, sans objet) et l'explication par e-mail (N5)." },
];

const rules = [
  "Retard : possible après 5 jours (15 jours pour une convention de stage), comptés à partir du dépôt.",
  "Refus : vous pouvez le contester dès sa notification.",
  "Document transmis : réclamation « non reçu » ou « erroné ».",
  "Une seule réclamation est autorisée par demande.",
];

export default function Reclamation() {
  return (
    <div className={`min-h-screen bg-background text-foreground ${FONT}`}>
      <div className="mx-auto max-w-[1200px] px-5 pb-[70px]">
        <h1 className={`mb-4 mt-8 flex items-center gap-2.5 text-[28px] font-extrabold tracking-tight ${FONT}`}>
          <span className="inline-flex gap-1" aria-hidden>
            <i className="block h-[5px] w-5 rounded-full bg-blue-600" />
            <i className="block h-[5px] w-3 rounded-full bg-[#f5a623]" />
            <i className="block h-[5px] w-2 rounded-full bg-[#ec407a]" />
          </span>
          Espace Réclamation
        </h1>
        <p className="m-0 max-w-[620px] text-[14px] leading-relaxed text-muted-foreground">
          Vous rencontrez un problème avec une demande de document ? Déposez une réclamation encadrée et suivez sa
          réponse par e-mail.
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map((s) => (
            <div
              key={s.n}
              className="flex flex-col gap-2.5 rounded-[14px] border border-border bg-muted/40 p-[18px] shadow-sm transition hover:-translate-y-0.5 hover:border-blue-600"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-[13px] font-extrabold text-white">
                {s.n}
              </span>
              <h3 className={`m-0 text-[15px] font-extrabold ${FONT}`}>{s.title}</h3>
              <p className="m-0 text-[12.5px] leading-normal text-muted-foreground">{s.text}</p>
            </div>
          ))}
        </div>

        <div className="mx-auto mt-6 max-w-[600px] rounded-xl border border-border bg-card p-3.5">
          <h4 className="m-0 mb-2 text-[13px] font-extrabold text-blue-600 dark:text-blue-400">Règles de réclamation</h4>
          <ul className="m-0 list-disc space-y-1 pl-5 text-[12.5px] leading-normal text-muted-foreground">
            {rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>

        <ComplaintForm />
      </div>
    </div>
  );
}
