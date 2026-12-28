import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, BookOpen, Briefcase, CheckCircle2, Clock3, FileText, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UnifiedRequestForm } from "@/components/forms/UnifiedRequestForm";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DocumentType } from "@/types";

type PhoneView = "requests" | "login" | "submitting";

const demoCredentials = ["etu@ensa.ma", "2601••••", "•••••••"];

function PhonePreview() {
  const [phoneView, setPhoneView] = useState<PhoneView>("requests");
  const [typedFields, setTypedFields] = useState(["", "", ""]);
  const [activeField, setActiveField] = useState(-1);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (phoneView === "requests" || phoneView === "submitting") {
      const delay = phoneView === "requests" ? 2800 : 400;
      const timeout = window.setTimeout(
        () => setPhoneView(phoneView === "requests" ? "login" : "requests"),
        delay,
      );
      return () => window.clearTimeout(timeout);
    }

    setTypedFields(["", "", ""]);
    let fieldIndex = 0;
    let characterIndex = 0;
    let timeout = 0;
    setActiveField(0);

    const typeNextCharacter = () => {
      const value = demoCredentials[fieldIndex];
      characterIndex += 1;
      setTypedFields((fields) =>
        fields.map((field, index) =>
          index === fieldIndex ? value.slice(0, characterIndex) : field,
        ),
      );

      if (characterIndex === value.length) {
        fieldIndex += 1;
        characterIndex = 0;
        if (fieldIndex === demoCredentials.length) {
          setActiveField(-1);
          timeout = window.setTimeout(() => setPhoneView("submitting"), 150);
          return;
        }
        setActiveField(fieldIndex);
        timeout = window.setTimeout(typeNextCharacter, 100);
        return;
      }

      timeout = window.setTimeout(typeNextCharacter, 24);
    };

    timeout = window.setTimeout(typeNextCharacter, 450);
    return () => window.clearTimeout(timeout);
  }, [phoneView]);

  const isShowingRequests = phoneView === "requests";

  return (
    <div className="absolute right-[13%] top-[9%] z-10 h-[76%] w-[46%] rounded-[2.4rem] border-[7px] border-[#11131a] bg-white p-2 shadow-2xl phone-float sm:right-[15%] sm:top-[8%] sm:h-[82%] sm:w-[42%] sm:rounded-[2.8rem] sm:border-[9px] lg:h-[84%] lg:w-[40%]">
      <div className="h-full overflow-hidden rounded-[1.8rem] bg-white">
        <div className="bg-blue-700 px-3 py-5 text-center text-white sm:px-4 sm:py-7">
          <p className="text-sm font-bold sm:text-base">
            {isShowingRequests ? "Mes demandes" : "S’identifier"}
          </p>
          <p className="mt-1 text-[9px] text-blue-100 sm:text-[10px]">
            {isShowingRequests ? "Un suivi simple et rapide" : "E-mail · Apogée · CIN"}
          </p>
        </div>
        {isShowingRequests ? (
          <div key="requests" className="space-y-2.5 p-2.5 sm:space-y-3 sm:p-3">
            <div
              className="phone-card-enter rounded-xl border border-slate-200 p-2.5 sm:p-3"
              style={{ animationDelay: "0ms" }}
            >
              <div className="flex items-center justify-between gap-1">
                <p className="text-[9px] font-semibold text-slate-800 sm:text-[11px]">Relevé de notes</p>
                <Clock3 className="h-3.5 w-3.5 shrink-0 text-blue-600" />
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-200">
                <div className="phone-progress-fill h-1.5 w-2/5 rounded-full bg-blue-600" />
              </div>
              <p className="mt-1 text-[8px] text-slate-500 sm:text-[9px]">En attente</p>
            </div>
            <div
              className="phone-card-enter rounded-xl border border-slate-200 p-2.5 sm:p-3"
              style={{ animationDelay: "350ms" }}
            >
              <div className="flex items-center justify-between gap-1">
                <p className="text-[9px] font-semibold text-slate-800 sm:text-[11px]">Attestation</p>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-emerald-600" />
              <p className="mt-1 text-[8px] text-slate-500 sm:text-[9px]">Traitée</p>
            </div>
            <div
              className="phone-card-enter rounded-xl border border-slate-200 p-2.5 sm:p-3"
              style={{ animationDelay: "700ms" }}
            >
              <p className="text-[9px] font-semibold text-slate-800 sm:text-[11px]">Convention de stage</p>
              <div className="mt-2 h-1.5 rounded-full bg-slate-200" />
              <p className="mt-1 text-[8px] text-slate-500 sm:text-[9px]">Suivi disponible</p>
            </div>
          </div>
        ) : (
          <div key="login" className="space-y-2.5 p-3 phone-form-enter sm:p-4">
            {["E-mail étudiant", "N° Apogée", "CIN"].map((label, index) => (
              <div key={label}>
                <p className="mb-1 text-[8px] font-semibold text-slate-500 sm:text-[9px]">{label}</p>
                <div
                  className={`min-h-7 rounded-lg border px-2 py-1.5 text-[8px] font-semibold text-slate-700 transition-colors sm:text-[9px] ${
                    activeField === index ? "border-blue-500 shadow-[0_0_0_2px_#e3ecff]" : "border-slate-200"
                  }`}
                >
                  {typedFields[index]}
                  {phoneView === "login" && activeField === index && (
                    <span className="phone-cursor ml-0.5 inline-block h-3 w-px bg-blue-600 align-middle" />
                  )}
                </div>
              </div>
            ))}
            <div
              className={`mt-3 rounded-full bg-blue-700 py-2 text-center text-[9px] font-bold text-white transition-transform ${
                phoneView === "submitting" ? "scale-95 bg-blue-800" : ""
              }`}
            >
              Continuer
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RequestIllustration() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-[420px] w-full max-w-[700px] sm:h-[520px] lg:h-[620px]"
    >
      <div className="absolute inset-y-4 right-0 w-[78%] rounded-[42%_0_0_42%] bg-[#1554e9] sm:inset-y-0" />
      <div className="absolute left-[5%] top-[15%] h-[58%] w-[47%] rotate-[-8deg] rounded-xl bg-slate-100 p-5 text-slate-900 shadow-2xl sm:left-[7%] sm:top-[17%]">
        <p className="text-xs font-bold text-blue-700 sm:text-sm">Attestation de scolarité</p>
        <div className="mt-5 space-y-2.5">
          <div className="h-2 rounded-full bg-slate-300" />
          <div className="h-2 w-4/5 rounded-full bg-slate-200" />
          <div className="h-2 w-11/12 rounded-full bg-slate-200" />
          <div className="h-2 w-3/5 rounded-full bg-slate-200" />
        </div>
      </div>
      <div className="absolute right-[2%] top-[18%] h-[56%] w-[42%] rotate-[8deg] rounded-xl bg-slate-100 p-5 text-slate-900 shadow-2xl sm:right-[4%] sm:top-[19%]">
        <p className="text-xs font-bold text-blue-700 sm:text-sm">Convention de stage</p>
        <div className="mt-5 space-y-2.5">
          <div className="h-2 rounded-full bg-slate-300" />
          <div className="h-2 w-4/5 rounded-full bg-slate-200" />
          <div className="h-2 w-11/12 rounded-full bg-slate-200" />
          <div className="h-2 w-3/5 rounded-full bg-slate-200" />
        </div>
      </div>
      <div className="absolute left-[20%] top-[35%] h-[57%] w-[40%] rotate-[-3deg] rounded-xl bg-white p-5 text-slate-900 shadow-2xl sm:left-[22%] sm:top-[35%]">
        <p className="text-xs font-bold text-blue-700 sm:text-sm">Relevé de notes</p>
        <div className="mt-5 space-y-2.5">
          <div className="h-2 rounded-full bg-slate-300" />
          <div className="h-2 w-4/5 rounded-full bg-slate-200" />
          <div className="h-2 w-11/12 rounded-full bg-slate-200" />
          <div className="h-2 w-3/5 rounded-full bg-slate-200" />
          <div className="mt-6 flex items-center gap-2 text-[10px] font-medium text-slate-500 sm:text-xs">
            <FileText className="h-4 w-4 text-blue-600" />
            Documents étudiants
          </div>
        </div>
      </div>
      <PhonePreview />
      <div className="absolute bottom-[10%] left-[6%] h-2.5 w-16 rotate-[-30deg] rounded-full bg-sky-400 sm:bottom-[9%] sm:left-[4%] sm:h-3 sm:w-24" />
      <div className="absolute right-[6%] top-[5%] h-2.5 w-10 rotate-[-35deg] rounded-full bg-amber-400 sm:right-[7%] sm:top-[4%] sm:h-3 sm:w-14" />
    </div>
  );
}

const Index = () => {
  const [selectedRequest, setSelectedRequest] = useState<DocumentType | null>(null);
  const [isRequestPanelOpen, setIsRequestPanelOpen] = useState(false);

  const openRequestPanel = (documentType?: DocumentType) => {
    setSelectedRequest(documentType ?? null);
    setIsRequestPanelOpen(true);
  };

  const documentRequests = [
    {
    type: "attestation_scolarite" as const,
    service: "Service Scolarité",
    title: "Attestation de scolarité",
    description: "Certifie votre inscription administrative pour l’année universitaire en cours.",
    icon: GraduationCap,
    },
    {
    type: "attestation_reussite" as const,
    service: "Service Scolarité",
    title: "Attestation de réussite",
    description: "Atteste la validation définitive de votre année universitaire par le jury.",
    icon: Award,
    },
    {
    type: "releve_notes" as const,
    service: "Service Scolarité",
    title: "Relevé de notes",
    description: "Détail officiel des notes par module, session et moyenne du semestre.",
    icon: BookOpen,
    },
    {
    type: "convention_stage" as const,
    service: "Service des Stages",
    title: "Convention de stage",
    description: "Convention officielle à 6 articles avec cachet numérisé de l’établissement.",
    icon: Briefcase,
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-background dark:text-foreground">
      <section className="relative isolate overflow-hidden bg-white py-12 text-slate-900 sm:py-16 dark:bg-[#0d0f17] dark:text-white lg:min-h-[calc(100vh-4rem)] lg:py-12">
        <div className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:radial-gradient(#1554e9_1px,transparent_1px)] [background-size:28px_28px] dark:[background-image:radial-gradient(#9fb9ff_1px,transparent_1px)]" />
        <div className="container relative grid items-center gap-8 lg:min-h-[calc(100vh-6rem)] lg:grid-cols-[1fr_1.05fr] lg:gap-4">
          <div className="z-10 max-w-2xl py-4 sm:py-8 lg:py-12">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-600/30 bg-blue-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700 sm:text-sm dark:border-blue-400/30 dark:text-blue-200">
              Espace étudiant · ENSA Tétouan
            </p>
            <h1 className="max-w-2xl font-sans text-4xl font-bold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl dark:text-white lg:text-6xl">
              Vos documents administratifs,{" "}
              <span className="text-blue-400">sans faire la queue</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8 dark:text-slate-300">
              Demandez une attestation de scolarité, une attestation de réussite,
              un relevé de notes ou une convention de stage, puis suivez votre
              demande jusqu’à sa réception.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                className="h-12 rounded-full bg-blue-600 px-7 text-base font-semibold text-white shadow-lg shadow-blue-950/30 hover:bg-blue-500"
                onClick={() => openRequestPanel()}
              >
                Faire une demande
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-12 rounded-full border-2 border-blue-600 bg-transparent px-7 text-base font-semibold text-blue-700 hover:bg-blue-600/10 hover:text-blue-800 dark:text-blue-300 dark:hover:text-white"
              >
                <Link to="/suivi">Suivre ma demande</Link>
              </Button>
            </div>
          </div>
          <RequestIllustration />
        </div>
      </section>

      <section id="demandes" className="scroll-mt-20 bg-white py-12 sm:py-16 dark:bg-background">
        <div className="container">
          <div className="mb-6 flex items-center gap-3">
            <h2 className="font-sans text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              4 documents disponibles
            </h2>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-1.5 w-7 rounded-full bg-blue-600" />
              <span className="h-1.5 w-3 rounded-full bg-amber-500" />
              <span className="h-1.5 w-2 rounded-full bg-pink-600" />
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {documentRequests.map(({ type, service, title, description, icon: Icon }) => (
              <article
                key={type}
                className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <span className="mb-4 inline-flex w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {service}
                </span>
                <Icon className="mb-3 h-6 w-6 text-primary" aria-hidden="true" />
                <h3 className="text-lg font-semibold text-card-foreground">{title}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{description}</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 w-full border-primary text-primary hover:bg-primary/10"
                  onClick={() => openRequestPanel(type)}
                >
                  Demander
                </Button>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Sheet
        open={isRequestPanelOpen}
        onOpenChange={(open) => {
          setIsRequestPanelOpen(open);
          if (!open) setSelectedRequest(null);
        }}
      >
        <SheetContent side="center">
          <SheetHeader className="border-b border-border px-6 py-6 pr-16">
            <SheetTitle className="text-2xl">S’identifier</SheetTitle>
            <SheetDescription className="text-left leading-6">
              Saisissez votre e-mail institutionnel, votre numéro Apogée et votre CIN pour continuer
              votre demande.
            </SheetDescription>
          </SheetHeader>
          <div className="px-6 py-6">
            <UnifiedRequestForm
              key={selectedRequest ?? "new-request"}
              initialDocumentType={selectedRequest ?? undefined}
              compact
            />
          </div>
        </SheetContent>
      </Sheet>

      <footer className="border-t border-border bg-white py-7 dark:bg-background">
        <div className="container text-center">
          <p className="text-sm text-muted-foreground">
            © 2026 Espace Étudiant · Portail des documents scolaires
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
