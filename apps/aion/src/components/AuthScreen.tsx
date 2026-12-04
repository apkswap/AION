import { FormEvent, useState } from "react";
import { useAuth } from "../local/auth";

export default function AuthScreen() {
  const { setupRequired, login, setup, register } = useAuth();
  const [registerMode, setRegisterMode] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const createMode = setupRequired || registerMode;
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 12) {
      setError("Use a password with at least 12 characters.");
      return;
    }
    if (createMode && password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      if (setupRequired) await setup(name.trim(), email.trim(), password);
      else if (registerMode) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
    } catch (e) {
      setError((e as Error).message || "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen grid place-items-center bg-background px-5 py-10">
      <section className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-xl">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary text-2xl font-bold text-primary-foreground">A</div>
          <div><div className="text-xl font-semibold tracking-[0.22em]">AION</div><div className="text-xs text-muted-foreground">PRIVATE OPERATIONS CONSOLE</div></div>
        </div>
        <h1 className="mb-2 text-2xl font-semibold">{setupRequired ? "Create your owner account" : registerMode ? "Activate your AION account" : "Sign in to AION"}</h1>
        <p className="mb-6 text-sm leading-6 text-muted-foreground">
          {setupRequired
            ? "Create the first local account. This account becomes the AION CEO and controls workspace access."
            : registerMode
              ? "Account activation is available only for email addresses already invited by the AION CEO."
              : "Sign in with your AION account to open your private workspace."}
        </p>
        <form onSubmit={submit} className="space-y-4">
          {createMode && <div className="space-y-2"><label className="text-sm font-medium" htmlFor="aion-name">Full name</label><input id="aion-name" required value={name} onChange={e=>setName(e.target.value)} autoComplete="name" className="h-11 w-full rounded-lg border bg-background px-3 outline-none focus:ring-2 focus:ring-primary" /></div>}
          <div className="space-y-2"><label className="text-sm font-medium" htmlFor="aion-email">Email</label><input id="aion-email" required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" className="h-11 w-full rounded-lg border bg-background px-3 outline-none focus:ring-2 focus:ring-primary" /></div>
          <div className="space-y-2"><label className="text-sm font-medium" htmlFor="aion-password">Password</label><input id="aion-password" required type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={createMode?"new-password":"current-password"} minLength={12} className="h-11 w-full rounded-lg border bg-background px-3 outline-none focus:ring-2 focus:ring-primary" /><p className="text-xs text-muted-foreground">At least 12 characters.</p></div>
          {createMode && <div className="space-y-2"><label className="text-sm font-medium" htmlFor="aion-confirm">Confirm password</label><input id="aion-confirm" required type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="new-password" minLength={12} className="h-11 w-full rounded-lg border bg-background px-3 outline-none focus:ring-2 focus:ring-primary" /></div>}
          {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          <button type="submit" disabled={busy} className="h-11 w-full rounded-lg bg-primary px-4 font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60">{busy ? "Please wait…" : setupRequired ? "Create AION account" : registerMode ? "Activate account" : "Sign in"}</button>
        </form>
        {!setupRequired && <div className="mt-5 text-center text-sm text-muted-foreground">
          {registerMode ? "Already activated? " : "Invited to this AION workspace? "}
          <button type="button" className="font-medium text-primary underline-offset-4 hover:underline" onClick={()=>{setRegisterMode(!registerMode);setError("");}}>
            {registerMode ? "Sign in" : "Activate your account"}
          </button>
        </div>}
      </section>
      <p className="mt-6 text-center text-xs text-muted-foreground">Local account · Local database · Your computer</p>
    </main>
  );
}
