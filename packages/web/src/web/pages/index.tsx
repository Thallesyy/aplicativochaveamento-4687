import { useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  Check,
  Copy,
  Layers,
  Loader2,
  Plus,
  Share2,
  Shield,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { authClient } from "../lib/auth";
import { SiteHeader } from "../components/site-header";
import { Button } from "../components/ui/button";
import { useMyTournaments, useRemoveTournament } from "../queries/tournaments";
import { formatDay, pluralize } from "../lib/format";

const FEATURES = [
  {
    icon: Layers,
    title: "8 a 64 times",
    text: "Chave gerada automaticamente, com fase de grupos opcional e cruzamento olímpico.",
  },
  {
    icon: Trophy,
    title: "Repescagem e 3º lugar",
    text: "Perdedores voltam por uma chave paralela e o vencedor reentra na semifinal.",
  },
  {
    icon: Shield,
    title: "Escudos e placares",
    text: "Prorrogação, pênaltis, W.O. e desclassificação — o avanço recalcula em cascata.",
  },
  {
    icon: Share2,
    title: "Link e exportação",
    text: "Compartilhe em modo leitura ou exporte a chave inteira em PNG e PDF.",
  },
];

function Hero({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="relative overflow-hidden px-4 pt-14 pb-10 sm:px-6 sm:pt-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(34,211,238,0.18),transparent)]"
      />
      <div className="relative mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-line-2 bg-surface/70 px-3 py-1 text-[11px] font-semibold tracking-[0.16em] text-mute uppercase">
          Torneios eliminatórios
        </span>
        <h1 className="font-display mt-5 text-4xl leading-[1.05] font-extrabold tracking-tight text-cream sm:text-6xl">
          Monte sua chave estilo <span className="text-neon">Copa do Mundo</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-mute">
          Sorteio automático, fase de grupos, repescagem, disputa de terceiro lugar e classificação
          final. Você só preenche os placares — a chave se organiza sozinha.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link to={signedIn ? "/novo" : "/entrar"}>
              {signedIn ? "Criar torneio" : "Começar agora"}
              <ArrowRight className="size-4" />
            </Link>
          </Button>
          {!signedIn ? (
            <Button asChild size="lg" variant="outline">
              <Link to="/entrar">Já tenho conta</Link>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="relative mx-auto mt-14 grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="panel rounded-xl p-4">
            <Icon className="size-5 text-neon" />
            <h3 className="mt-3 text-sm font-bold text-cream">{title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-mute">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function TournamentList() {
  const list = useMyTournaments(true);
  const remove = useRemoveTournament();
  const [copied, setCopied] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const share = async (slug: string) => {
    const url = `${window.location.origin}/t/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(slug);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      window.prompt("Copie o link do torneio:", url);
    }
  };

  if (list.isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="size-5 animate-spin text-mute" />
      </div>
    );
  }

  const items = list.data ?? [];

  if (items.length === 0) {
    return (
      <div className="panel rounded-2xl px-6 py-14 text-center">
        <Trophy className="mx-auto size-9 text-mute/50" />
        <h2 className="font-display mt-4 text-lg font-extrabold text-cream">
          Nenhum torneio ainda
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-mute">
          Crie o primeiro chaveamento: escolha o número de times, cadastre os participantes e sorteie
          a chave.
        </p>
        <Button asChild className="mt-6">
          <Link to="/novo">
            <Plus className="size-4" />
            Novo torneio
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <div key={item.id} className="panel group flex flex-col rounded-xl p-4">
          <div className="flex items-start gap-3">
            <Link to={`/t/${item.slug}`} className="min-w-0 flex-1">
              <h3 className="font-display truncate text-base font-extrabold text-cream transition group-hover:text-neon">
                {item.name}
              </h3>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-mute">
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3" />
                  {item.teamCount} times
                </span>
                {item.hasGroups ? <span>• grupos</span> : null}
                {item.hasRepechage ? <span>• repescagem</span> : null}
                <span>• {formatDay(item.updatedAt)}</span>
              </p>
            </Link>
            {item.champion ? (
              <span className="flex shrink-0 items-center gap-1 rounded-md border border-gold/40 bg-gold/10 px-2 py-1 text-[10px] font-bold text-gold">
                <Trophy className="size-3" />
                <span className="max-w-20 truncate">{item.champion}</span>
              </span>
            ) : null}
          </div>

          <div className="mt-4 h-1 overflow-hidden rounded-full bg-surface-3">
            <div
              className="h-full rounded-full bg-neon transition-all"
              style={{
                width: `${item.totalCount ? (item.playedCount / item.totalCount) * 100 : 0}%`,
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-mute">
            {pluralize(item.playedCount, "jogo realizado", "jogos realizados")} de {item.totalCount}
          </p>

          <div className="mt-4 flex items-center gap-1.5">
            <Button asChild size="sm" variant="outline" className="flex-1">
              <Link to={`/t/${item.slug}`}>Abrir chave</Link>
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              title="Copiar link"
              onClick={() => share(item.slug)}
            >
              {copied === item.slug ? (
                <Check className="size-4 text-grass" />
              ) : (
                <Copy className="size-4" />
              )}
            </Button>
            {confirming === item.id ? (
              <Button
                size="sm"
                variant="danger"
                disabled={remove.isPending}
                onClick={() => remove.mutate({ id: item.id })}
              >
                Confirmar
              </Button>
            ) : (
              <Button
                size="icon-sm"
                variant="ghost"
                title="Excluir"
                onClick={() => {
                  setConfirming(item.id);
                  setTimeout(() => setConfirming((c) => (c === item.id ? null : c)), 4000);
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function Index() {
  const { data: session, isPending } = authClient.useSession();

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      {session ? (
        <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-cream">
                Meus torneios
              </h1>
              <p className="mt-1 text-sm text-mute">
                Olá, {session.user.name || session.user.email}.
              </p>
            </div>
            <Button asChild className="ml-auto sm:hidden" size="icon">
              <Link to="/novo">
                <Plus className="size-4" />
              </Link>
            </Button>
          </div>
          <div className="mt-6">
            <TournamentList />
          </div>
        </main>
      ) : (
        <main>{isPending ? <div className="h-40" /> : <Hero signedIn={false} />}</main>
      )}
    </div>
  );
}

export default Index;
