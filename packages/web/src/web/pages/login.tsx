import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Loader2, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { authClient } from "../lib/auth";
import { Button } from "../components/ui/button";
import { Field, Input } from "../components/ui/field";

type Mode = "signin" | "signup";

function Login() {
  const [, navigate] = useLocation();
  const { data: session, isPending } = authClient.useSession();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<null | "google" | "email">(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) navigate("/", { replace: true });
  }, [session, navigate]);

  const google = async () => {
    setError(null);
    setBusy("google");
    try {
      await authClient.managedAuth.signIn({ provider: "google" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível entrar com o Google.");
      setBusy(null);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy("email");
    try {
      const result =
        mode === "signin"
          ? await authClient.signIn.email({ email, password })
          : await authClient.signUp.email({ email, password, name: name || email.split("@")[0] });
      if (result.error) throw new Error(result.error.message ?? "Falha na autenticação.");
      navigate("/", { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha na autenticação.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-14">
      <Link to="/" className="mx-auto flex items-center gap-2.5">
        <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-neon to-[#0e7490] text-ink">
          <Trophy className="size-5" strokeWidth={2.4} />
        </span>
        <span className="font-display text-xl font-extrabold text-cream">Chaveamento</span>
      </Link>

      <div className="panel rise mt-8 rounded-2xl p-6">
        <div className="mb-5 flex rounded-lg border border-line bg-surface-2/50 p-1">
          {(
            [
              ["signin", "Entrar"],
              ["signup", "Criar conta"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setMode(value);
                setError(null);
              }}
              className={cn(
                "flex-1 cursor-pointer rounded-md py-2 text-sm font-semibold transition",
                mode === value ? "bg-neon text-ink" : "text-mute hover:text-cream",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <Button
          variant="outline"
          className="h-11 w-full"
          onClick={google}
          disabled={busy !== null || isPending}
        >
          {busy === "google" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1A6.2 6.2 0 1 1 16.1 7.4l2.7-2.6A9.9 9.9 0 1 0 22 12c0-.7-.08-1.2-.18-1.8H12Z"
              />
            </svg>
          )}
          Continuar com Google
        </Button>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-line" />
          <span className="text-[10px] tracking-widest text-mute uppercase">ou e-mail</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <form className="space-y-3.5" onSubmit={submit}>
          {mode === "signup" ? (
            <Field label="Nome">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
                autoComplete="name"
              />
            </Field>
          ) : null}
          <Field label="E-mail">
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@email.com"
              autoComplete="email"
            />
          </Field>
          <Field label="Senha" hint={mode === "signup" ? "Mínimo de 8 caracteres." : undefined}>
            <Input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
          </Field>

          {error ? <p className="text-xs font-semibold text-danger">{error}</p> : null}

          <Button type="submit" className="h-11 w-full" disabled={busy !== null}>
            {busy === "email" ? <Loader2 className="size-4 animate-spin" /> : null}
            {mode === "signin" ? "Entrar" : "Criar conta"}
          </Button>
        </form>
      </div>

      <p className="mt-6 text-center text-xs leading-relaxed text-mute">
        O login é necessário só para criar e editar chaves. Qualquer pessoa com o link consegue
        acompanhar o torneio.
      </p>
    </main>
  );
}

export default Login;
