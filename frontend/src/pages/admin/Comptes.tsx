import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApp } from "@/contexts/AppContext";
import { createStaffAccount, getStaffAccounts, updateStaffAccount } from "@/lib/api";
import { type StaffAccount } from "@/types";

type Mode = "create" | "edit";

export default function Comptes() {
  const { services, currentAdmin } = useApp();
  const client = useQueryClient();
  const accounts = useQuery({ queryKey: ["accounts", currentAdmin?.id], queryFn: getStaffAccounts, gcTime: 0 });
  const [agent, setAgent] = useState<StaffAccount>();
  const [mode, setMode] = useState<Mode>();
  const [busy, setBusy] = useState(false);

  const [resetPassword, setResetPassword] = useState(false);

  function open(next?: Mode, account?: StaffAccount) {
    setResetPassword(false);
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
      const fields = {
        firstName: value("firstName"), lastName: value("lastName"),
        login: value("login"), email: value("email"), serviceId: Number(value("service")),
      };
      const password = value("password");
      if (agent) {
        if (resetPassword && password !== value("confirmation")) {
          throw new Error("Les mots de passe ne correspondent pas.");
        }
        await updateStaffAccount(String(agent.id), {
          ...fields, active: data.has("active"),
          ...(resetPassword ? { password, confirmation: value("confirmation") } : {}),
        });
      } else {
        await createStaffAccount({ ...fields, password });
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
        </div>}
        {mode && <form onSubmit={save} className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="font-semibold">{agent ? "Modifier le compte" : "Nouveau compte agent"}</h2>
          <fieldset disabled={busy} className="grid gap-4 text-sm sm:grid-cols-2">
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
            {agent && <label className="sm:col-span-2 flex items-center gap-2">
              <input type="checkbox" checked={resetPassword} onChange={e => setResetPassword(e.target.checked)} />
              Réinitialiser le mot de passe
            </label>}
            {(!agent || resetPassword) && <label>Nouveau mot de passe (12 caractères minimum)
              <Input required type="password" autoComplete="new-password" name="password" minLength={12} maxLength={72} />
            </label>}
            {agent && resetPassword && <label>Confirmer le nouveau mot de passe
              <Input required type="password" autoComplete="new-password" name="confirmation" minLength={12} maxLength={72} />
            </label>}
          </fieldset>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>Enregistrer</Button>
            <Button type="button" disabled={busy} variant="outline" onClick={() => open()}>Annuler</Button>
          </div>
        </form>}
        {!mode && <>
          {accounts.isLoading && <p>Chargement des comptes…</p>}
          {accounts.isError && <p role="alert">Impossible de charger les comptes.</p>}
          <div className="divide-y rounded-xl border bg-card">
            {accounts.data?.filter(a => a.role === "AGENT").map(a => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div><strong>{a.firstName} {a.lastName} ({a.name})</strong>
                  <p>{a.email}</p><p>{a.serviceName} · {a.active ? "Actif" : "Désactivé"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => open("edit", a)}>Modifier</Button>
                </div>
              </div>
            ))}
          </div>
        </>}
      </div>
    </AdminLayout>
  );
}
