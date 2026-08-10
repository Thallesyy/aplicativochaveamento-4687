import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Loader2,
  Shuffle,
  Trophy,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { authClient } from "../lib/auth";
import { SiteHeader } from "../components/site-header";
import { Button } from "../components/ui/button";
import { Field, Input, Label, Toggle } from "../components/ui/field";
import { useCreateTournament, usePreview } from "../queries/tournaments";
import { useUploadLogo } from "../queries/uploads";
import { initialsOf, logoUrl } from "../lib/format";

const COUNTS = [8, 16, 32, 64] as const;
type TeamCount = (typeof COUNTS)[number];

const PALETTE = [
  "#22D3EE",
  "#F5C542",
  "#F04E4E",
  "#4ADE80",
  "#A78BFA",
  "#FB923C",
  "#38BDF8",
  "#F472B6",
  "#34D399",
  "#FBBF24",
  "#818CF8",
  "#F87171",
];

interface TeamDraft {
  name: string;
  shortName: string;
  color: string;
  logoKey: string | null;
}

function makeTeams(count: number, previous: TeamDraft[]): TeamDraft[] {
  return Array.from({ length: count }, (_, index) => {
    const prev = previous[index];
    return (
      prev ?? {
        name: "",
        shortName: "",
        color: PALETTE[index % PALETTE.length],
        logoKey: null,
      }
    );
  });
}

function TeamRow({
  index,
  team,
  onChange,
}: {
  index: number;
  team: TeamDraft;
  onChange: (patch: Partial<TeamDraft>) => void;
}) {
  const upload = useUploadLogo();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(false);
    try {
      const key = await upload.mutateAsync(file);
      onChange({ logoKey: key });
    } catch {
      setError(true);
    }
  };

  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-surface/60 p-2">
      <span className="score-num w-6 shrink-0 text-center text-xs text-mute">{index + 1}</span>

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        title="Enviar escudo"
        className="relative grid size-9 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-line-2 bg-surface-2 transition hover:border-neon/60"
      >
        {upload.isPending ? (
          <Loader2 className="size-4 animate-spin text-mute" />
        ) : team.logoKey ? (
          <img src={logoUrl(team.logoKey)!} alt="" className="size-full object-cover" />
        ) : team.name ? (
          <span
            className="grid size-full place-items-center text-[10px] font-bold text-ink"
            style={{ background: team.color }}
          >
            {initialsOf({
              id: "",
              name: team.name,
              shortName: team.shortName || null,
              color: team.color,
              logoKey: null,
              seed: index,
            })}
          </span>
        ) : (
          <ImagePlus className={cn("size-4", error ? "text-danger" : "text-mute")} />
        )}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label="Escudo do time"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />

      <Input
        placeholder={`Time ${index + 1}`}
        maxLength={40}
        className="h-9 flex-1"
        value={team.name}
        onChange={(e) => onChange({ name: e.target.value })}
      />
      <Input
        placeholder="SIG"
        maxLength={5}
        className="h-9 w-16 text-center uppercase"
        value={team.shortName}
        onChange={(e) => onChange({ shortName: e.target.value.toUpperCase() })}
      />
      <label className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-line-2">
        <span className="block size-full" style={{ background: team.color }} />
        <input
          type="color"
          aria-label={`Cor do time ${index + 1}`}
          value={team.color}
          onChange={(e) => onChange({ color: e.target.value })}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
      {team.logoKey ? (
        <Button
          size="icon-sm"
          variant="ghost"
          title="Remover escudo"
          onClick={() => onChange({ logoKey: null })}
        >
          <X className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}

function New() {
  const [, navigate] = useLocation();
  const { data: session, isPending } = authClient.useSession();
  const create = useCreateTournament();

  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [teamCount, setTeamCount] = useState<TeamCount>(16);
  const [hasGroups, setHasGroups] = useState(false);
  const [hasRepechage, setHasRepechage] = useState(false);
  const [hasThirdPlace, setHasThirdPlace] = useState(true);
  const [teams, setTeams] = useState<TeamDraft[]>(() => makeTeams(16, []));
  const [error, setError] = useState<string | null>(null);

  const preview = usePreview({ teamCount, hasGroups, hasRepechage, hasThirdPlace });

  useEffect(() => {
    if (!isPending && !session) navigate("/entrar", { replace: true });
  }, [isPending, session, navigate]);

  useEffect(() => {
    setTeams((prev) => makeTeams(teamCount, prev));
  }, [teamCount]);

  const repechageAllowed = preview.data?.canUseRepechage ?? true;
  useEffect(() => {
    if (preview.data && !preview.data.canUseRepechage && hasRepechage) setHasRepechage(false);
  }, [preview.data, hasRepechage]);

  const filled = teams.filter((t) => t.name.trim()).length;
  const ready = filled === teamCount;

  const shuffle = () => {
    setTeams((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
  };

  const autofill = () => {
    setTeams((prev) =>
      prev.map((team, index) => (team.name.trim() ? team : { ...team, name: `Time ${index + 1}` })),
    );
  };

  const submit = async () => {
    setError(null);
    try {
      const result = await create.mutateAsync({
        name: name.trim() || "Meu torneio",
        teamCount,
        hasGroups,
        hasRepechage,
        hasThirdPlace,
        teams: teams.map((team) => ({
          name: team.name.trim(),
          shortName: team.shortName.trim() || null,
          color: team.color,
          logoKey: team.logoKey,
        })),
      });
      navigate(`/t/${result.slug}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível criar o torneio.");
    }
  };

  const steps = useMemo(
    () => ["Torneio", "Formato", "Times"] as const,
    [],
  );

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-mute hover:text-cream">
          <ArrowLeft className="size-3.5" />
          Voltar
        </Link>

        <div className="mt-4 flex items-center gap-2">
          {steps.map((label, index) => (
            <div key={label} className="flex flex-1 items-center gap-2">
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                  index < step
                    ? "bg-neon/20 text-neon"
                    : index === step
                      ? "bg-neon text-ink"
                      : "bg-surface-2 text-mute",
                )}
              >
                {index < step ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span
                className={cn(
                  "text-xs font-semibold",
                  index === step ? "text-cream" : "text-mute",
                )}
              >
                {label}
              </span>
              {index < steps.length - 1 ? <span className="h-px flex-1 bg-line" /> : null}
            </div>
          ))}
        </div>

        <div className="panel mt-5 rounded-2xl p-5 sm:p-6">
          {step === 0 ? (
            <div className="space-y-4">
              <h1 className="font-display text-xl font-extrabold text-cream">Dados do torneio</h1>
              <Field label="Nome do torneio" hint="Aparece no cabeçalho e no link compartilhado.">
                <Input
                  maxLength={80}
                  placeholder="Copa da Firma 2026"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-5">
              <h1 className="font-display text-xl font-extrabold text-cream">Formato</h1>

              <div>
                <Label>Número de times</Label>
                <div className="grid grid-cols-4 gap-2">
                  {COUNTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setTeamCount(count)}
                      className={cn(
                        "score-num cursor-pointer rounded-xl border py-3 text-lg font-bold transition",
                        teamCount === count
                          ? "border-neon bg-neon/12 text-neon"
                          : "border-line bg-surface/60 text-cream/80 hover:border-line-2",
                      )}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <Toggle
                  checked={hasGroups}
                  onChange={setHasGroups}
                  title="Fase de grupos"
                  description={`Grupos de 4 times, todos contra todos, com os 2 melhores avançando (${
                    teamCount / 4
                  } grupos).`}
                />
                <Toggle
                  checked={hasRepechage}
                  onChange={setHasRepechage}
                  disabled={!repechageAllowed}
                  title="Repescagem"
                  description={
                    repechageAllowed
                      ? "Perdedores da primeira rodada disputam uma chave paralela; o campeão volta pela semifinal."
                      : "Indisponível neste formato: o mata-mata precisa de pelo menos 8 times."
                  }
                />
                <Toggle
                  checked={hasThirdPlace}
                  onChange={setHasThirdPlace}
                  title="Disputa de terceiro lugar"
                  description="Perdedores das semifinais decidem o 3º e o 4º lugar."
                />
              </div>

              <div className="rounded-xl border border-line bg-surface-2/40 p-4">
                <p className="text-[11px] font-bold tracking-[0.16em] text-mute uppercase">
                  Prévia da estrutura
                </p>
                {preview.isLoading || !preview.data ? (
                  <Loader2 className="mt-3 size-4 animate-spin text-mute" />
                ) : (
                  <>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {preview.data.rounds.map((round) => (
                        <span
                          key={round.key}
                          className="rounded-md border border-line-2 bg-surface px-2 py-1 text-[11px] text-cream/80"
                        >
                          {round.label}
                          <span className="score-num ml-1.5 text-mute">{round.matches}</span>
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-mute">
                      {preview.data.totalMatches} partidas no total • mata-mata com{" "}
                      {preview.data.knockoutSize} times
                      {preview.data.groupCount ? ` • ${preview.data.groupCount} grupos` : ""}
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-extrabold text-cream">
                  Times
                  <span className="score-num ml-2 text-sm font-semibold text-mute">
                    {filled}/{teamCount}
                  </span>
                </h1>
                <div className="ml-auto flex gap-1.5">
                  <Button size="sm" variant="ghost" onClick={autofill}>
                    Preencher vazios
                  </Button>
                  <Button size="sm" variant="outline" onClick={shuffle}>
                    <Shuffle className="size-4" />
                    Sortear ordem
                  </Button>
                </div>
              </div>
              <p className="text-xs text-mute">
                A ordem define o cruzamento inicial da chave. Use “Sortear ordem” para um sorteio
                aleatório ou arraste os nomes manualmente digitando na posição desejada.
              </p>
              <div className="space-y-2">
                {teams.map((team, index) => (
                  <TeamRow
                    key={index}
                    index={index}
                    team={team}
                    onChange={(patch) =>
                      setTeams((prev) =>
                        prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
                      )
                    }
                  />
                ))}
              </div>
            </div>
          ) : null}

          {error ? <p className="mt-4 text-xs font-semibold text-danger">{error}</p> : null}

          <div className="mt-6 flex items-center gap-2 border-t border-line pt-5">
            {step > 0 ? (
              <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
                <ArrowLeft className="size-4" />
                Voltar
              </Button>
            ) : null}
            <div className="ml-auto">
              {step < 2 ? (
                <Button onClick={() => setStep((s) => s + 1)}>
                  Continuar
                  <ArrowRight className="size-4" />
                </Button>
              ) : (
                <Button
                  variant="gold"
                  disabled={!ready || create.isPending}
                  onClick={submit}
                  title={ready ? undefined : "Preencha o nome de todos os times."}
                >
                  {create.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trophy className="size-4" />
                  )}
                  Gerar chaveamento
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default New;
