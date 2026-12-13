import RequestTracker from "@/components/forms/RequestTracker";

const Suivi = () => {
  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#0d0f17] px-4 py-8 text-white sm:px-6 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <section className="rounded-2xl border border-blue-500/40 bg-[#111827] px-6 py-7 shadow-2xl sm:px-8 sm:py-9">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Suivre ma demande
          </h1>
          <p className="mt-4 max-w-5xl text-base leading-7 text-slate-400 sm:text-lg">
            Saisissez uniquement votre numéro de référence reçu par e-mail. Exemples : REQ-2026-0412 (En attente), REQ-2026-0398 (Traité), REQ-2026-0377 (Refusé).
          </p>

          <div className="mt-8">
            <label className="mb-3 block text-base font-semibold text-slate-100">
              Numéro de référence <span className="text-pink-500">*</span>
            </label>
            <RequestTracker />
          </div>
        </section>
      </div>

      <footer className="mx-auto mt-10 max-w-6xl border-t border-border/40 pt-6 text-center text-sm text-slate-500">
        © 2026 Espace Étudiant · Portail des documents scolaires
      </footer>
    </main>
  );
};

export default Suivi;
