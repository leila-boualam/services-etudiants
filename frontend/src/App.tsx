import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AppProvider } from "@/contexts/AppContext";
import { Header } from "@/components/layout/Header";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

// Pages
import Index from "./pages/Index";
import Reclamation from "./pages/Reclamation";
import RequestTracking from "./pages/RequestTracking";
import AdminLogin from "./pages/admin/Login";
import Comptes from "./pages/admin/Comptes";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminDemandes from "./pages/admin/Demandes";
import AdminDemandeDetails from "./pages/admin/DemandeDetails";
import AdminHistorique from "./pages/admin/Historique";
import AdminReclamations from "./pages/admin/Reclamations";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <AppProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner position="top-center" />
          <BrowserRouter>
            <Header />
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Index />} />
              <Route path="/suivi" element={<RequestTracking />} />
              <Route path="/reclamation" element={<Reclamation />} />

              {/* Admin Routes */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin/comptes" element={
                <ProtectedRoute roles={["ADMIN"]}><Comptes /></ProtectedRoute>
              } />
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/demandes/:id"
                element={
                  <ProtectedRoute>
                    <AdminDemandeDetails />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/demandes"
                element={
                  <ProtectedRoute>
                    <AdminDemandes />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/historique"
                element={
                  <ProtectedRoute>
                    <AdminHistorique />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reclamations"
                element={
                  <ProtectedRoute>
                    <AdminReclamations />
                  </ProtectedRoute>
                }
              />

              {/* Catch-all */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AppProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
