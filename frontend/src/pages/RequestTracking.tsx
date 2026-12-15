import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import RequestTracker from "@/components/forms/RequestTracker";

const RequestTracking = () => (
  <main className="min-h-[calc(100vh-4rem)] bg-sky-50/70 py-12 dark:bg-[hsl(205,83%,8%)] sm:py-20">
    <div className="container max-w-4xl">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 transition-colors hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-100"
      >
        <ArrowLeft className="h-4 w-4" />
        Retour à l’accueil étudiant
      </Link>
      <RequestTracker />
    </div>
  </main>
);

export default RequestTracking;
