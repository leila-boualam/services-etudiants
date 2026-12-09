import { ComplaintForm } from "@/components/forms/ComplaintForm";

// Maquette : fond blanc, titre de section avec barres colorées, cartes #f5f7fc, Plus Jakarta Sans
const FONT = "font-['Plus_Jakarta_Sans',Inter,sans-serif]";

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
    <div className={`min-h-screen bg-white text-[#1c1d26] ${FONT}`}>
      <div className="mx-auto max-w-[1200px] px-5 pb-[70px]">
        <h1 className={`mb-4 mt-8 flex items-center gap-2.5 text-[28px] font-extrabold tracking-tight ${FONT}`}>
          <span className="inline-flex gap-1" aria-hidden>
            <i className="block h-[5px] w-5 rounded-full bg-[#0f52d6]" />
            <i className="block h-[5px] w-3 rounded-full bg-[#f5a623]" />
            <i className="block h-[5px] w-2 rounded-full bg-[#ec407a]" />
          </span>
          Espace Réclamation
        </h1>
        <p className="m-0 max-w-[620px] text-[14px] leading-relaxed text-[#6b6f80]">
          Vous rencontrez un problème avec une demande de document ? Déposez une réclamation encadrée et suivez sa
          réponse par e-mail.
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map((s) => (
            <div
              key={s.n}
              className="flex flex-col gap-2.5 rounded-[14px] border border-[#dde2ee] bg-[#f5f7fc] p-[18px] shadow-[0_10px_30px_rgba(15,32,75,.07)] transition hover:-translate-y-0.5 hover:border-[#0f52d6]"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0f52d6] text-[13px] font-extrabold text-white">
                {s.n}
              </span>
              <h3 className={`m-0 text-[15px] font-extrabold ${FONT}`}>{s.title}</h3>
              <p className="m-0 text-[12.5px] leading-normal text-[#6b6f80]">{s.text}</p>
            </div>
          ))}
        </div>

        <div className="mx-auto mt-6 max-w-[600px] rounded-xl border border-[#dde2ee] bg-white p-3.5">
          <h4 className="m-0 mb-2 text-[13px] font-extrabold text-[#0f52d6]">Règles de réclamation</h4>
          <ul className="m-0 list-disc space-y-1 pl-5 text-[12.5px] leading-normal text-[#6b6f80]">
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