import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApp } from "@/contexts/AppContext";
import { createAdminService, createStaffAccount, getStaffAccounts, resetStaffAccountPassword, updateStaffAccount } from "@/lib/api";
import { documentTypeLabels, type StaffAccount, type AdminService } from "@/types";

type Mode = "create" | "edit" | "reset" | "service";
const types = Object.keys(documentTypeLabels).filter(t => t !== "reclamation") as AdminService["documentTypes"];

export default function Comptes() {
  const { services, currentAdmin } = useApp();
  const client = useQueryClient();
  const accounts = useQuery({ queryKey: ["accounts", currentAdmin?.id], queryFn: getStaffAccounts, gcTime: 0 });
  const [agent, setAgent] = useState<StaffAccount>();
  const [mode, setMode] = useState<Mode>();
  const [busy, setBusy] = useState(false);

  function open(next?: Mode, account?: StaffAccount) {
    setAgent(account);
    setMode(next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "");
    setBusy(true);
    try {
      if (mode === "service") {
        const documentTypes = types.filter(type => data.has(type));
        if (!documentTypes.length) throw new Error("Sélectionnez au moins un type de demande.");
        const transfer = services.some(s => s.documentTypes.some(t => documentTypes.includes(t)));
        if (transfer && !window.confirm("Transférer les types sélectionnés au nouveau service pour les futures demandes ? Les dossiers existants resteront dans leur service actuel.")) return;
        await createAdminService({ code: value("code"), name: value("name"), documentTypes, transferDocumentTypes: transfer });
        await client.invalidateQueries({ queryKey: ["services"] });
      } else if (mode === "reset" && agent) {
        await resetStaffAccountPassword(String(agent.id), value("password"));
      } else {
        const fields = {
          firstName: value("firstName"), lastName: value("lastName"),
          login: value("login"), email: value("email"), serviceId: Number(value("service")),
        };
        if (agent) await updateStaffAccount(String(agent.id), { ...fields, active: data.has("active") });
        else await createStaffAccount({ ...fields, password: value("password") });
      }
      open();
      toast.success("Modifications enregistrées.");
      await client.invalidateQueries({ queryKey: ["accounts"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <h1 className="text-2xl font-bold">Comptes des services</h1>
        {!mode && <div className="flex flex-wrap gap-3">
          <Button onClick={() => open("create")}>Créer un compte agent</Button>
          <Button variant="outline" onClick={() => open("service")}>Créer un service</Button>
        </div>}
        {mode && <form onSubmit={save} className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="font-semibold">{mode === "service" ? "Nouveau service" : mode === "reset" ? "Réinitialiser le mot de passe de " + agent?.name : agent ? "Modifier le compte" : "Nouveau compte agent"}</h2>
          <fieldset disabled={busy} className="grid gap-4 text-sm sm:grid-cols-2">
            {mode === "service" ? <>
              <label>Nom du service<Input required name="name" maxLength={100} /></label>
              <label>Code du service<Input required name="code" pattern="[a-zA-Z][a-zA-Z0-9_]{1,49}" /></label>
              <p className="sm:col-span-2">Types de demandes à affecter au nouveau service</p>
              {types.map(type => <label key={type}>
                <input type="checkbox" name={type} /> {documentTypeLabels[type]}
                <span className="block text-muted-foreground">{services.find(s => s.documentTypes.includes(type))?.nom_service}</span>
              </label>)}
            </> : <>
              {mode !== "reset" && <>
                <label>Prénom<Input required name="firstName" defaultValue={agent?.firstName} /></label>
                <label>Nom<Input required name="lastName" defaultValue={agent?.lastName} /></label>
                <label>Adresse e-mail<Input required type="email" name="email" maxLength={150} defaultValue={agent?.email} /></label>
                <label>Identifiant<Input required name="login" defaultValue={agent?.name} minLength={3} maxLength={50} /></label>
                <label>Service
                  <select required name="service" defaultValue={agent?.serviceId ?? ""} className="block h-10 w-full rounded-md border bg-background px-3">
                    <option value="">Choisir un service</option>
                    {services.map(s => <option key={s.id_service} value={s.id_service}>{s.nom_service}</option>)}
                  </select>
                </label>
                {agent && <label className="self-center"><input type="checkbox" name="active" defaultChecked={agent.active} /> Compte actif</label>}
              </>}
              {mode !== "edit" && <label>Nouveau mot de passe (12 caractères minimum)
                <Input required type="password" autoComplete="new-password" name="password" minLength={12} maxLength={72} />
              </label>}
            </>}
          </fieldset>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>Enregistrer</Button>
            <Button type="button" disabled={busy} variant="outline" onClick={() => open()}>Annuler</Button>
          </div>
        </form>}
        {accounts.isLoading && <p>Chargement des comptes…</p>}
        {accounts.isError && <p role="alert">Impossible de charger les comptes.</p>}
        <div className="divide-y rounded-xl border bg-card">
          {accounts.data?.filter(a => a.role === "AGENT").map(a => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div><strong>{a.firstName} {a.lastName} ({a.name})</strong>
                <p>{a.email}</p><p>{a.serviceName} · {a.active ? "Actif" : "Désactivé"}</p>
              </div>
              {!mode && <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => open("edit", a)}>Modifier</Button>
                <Button variant="outline" onClick={() => open("reset", a)}>Réinitialiser le mot de passe</Button>
              </div>}
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}
