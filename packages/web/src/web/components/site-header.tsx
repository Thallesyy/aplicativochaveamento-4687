import { Link, useLocation } from "wouter";
import { LogOut, Plus, Trophy } from "lucide-react";
import { authClient } from "../lib/auth";
import { Button } from "./ui/button";

export function SiteHeader() {
  const { data: session, isPending } = authClient.useSession();
  const [location] = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-ink/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-neon to-[#0e7490] text-ink">
            <Trophy className="size-5" strokeWidth={2.4} />
          </span>
          <span className="font-display text-lg leading-none font-extrabold tracking-tight text-cream">
            Chaveamento
          </span>
        </Link>

        <div className="ml-auto flex items-center gap-2">
          {isPending ? (
            <div className="h-8 w-28 animate-pulse rounded-lg bg-surface-2" />
          ) : session ? (
            <>
              {location !== "/novo" ? (
                <Button asChild size="sm" className="hidden sm:inline-flex">
                  <Link to="/novo">
                    <Plus className="size-4" />
                    Novo torneio
                  </Link>
                </Button>
              ) : null}
              <span className="hidden max-w-40 truncate text-sm text-mute md:inline">
                {session.user.name || session.user.email}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                title="Sair"
                onClick={() => authClient.signOut()}
              >
                <LogOut className="size-4" />
              </Button>
            </>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link to="/entrar">Entrar</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
