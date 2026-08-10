import { useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import {
  Check,
  Copy,
  Download,
  FileDown,
  Loader2,
  Lock,
  RotateCcw,
  Settings2,
  Trophy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SiteHeader } from "../components/site-header";
import { Bracket, MatchList } from "../components/bracket";
import { GroupTables } from "../components/group-tables";
import { MatchDialog } from "../components/match-dialog";
import { Modal } from "../components/modal";
import { Podium } from "../components/podium";
import { Button } from "../components/ui/button";
import { Field, Input, Toggle } from "../components/ui/field";
import { exportPdf, exportPng } from "../lib/export";
import { teamMapOf } from "../lib/format";
import {
  useResetAll,
  useShuffleTeams,
  useTournament,
  useUpdateSettings,
  type ResolvedMatch,
} from "../queries/tournaments";

type Tab = "groups" | "bracket" | "repechage" | "standings";

function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: Tab; label: string }[];
  active: Tab;
  onChange: (tab: Tab) => void;
}) {
  return (
    <div className="bracket-scroll flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface/60 p-1">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => onChange(tab.key)}
          className={cn(
            "shrink-0 cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold tracking-wide whitespace-nowrap transition",
            active === tab.key ? "bg-neon text-ink" : "text-mute hover:bg-surface-2 hover:text-cream",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function SettingsDialog({
  open,
  onClose,
  slug,
  tournament,
}: {
  open: boolean;
  onClose: () => void;
  slug: string;
  tournament: {
    id: string;
    name: string;
    hasRepechage: boolean;
    hasThirdPlace: boolean;
    canUseRepechage: boolean;
  };
}) {
  const update = useUpdateSettings(slug);
  const shuffle = useShuffleTeams(slug);
  const reset = useResetAll(slug);
  const [name, setName] = useState(tournament.name);
  const [hasRepechage, setHasRepechage] = useState(tournament.hasRepechage);
  const [hasThirdPlace, setHasThirdPlace] = useState(tournament.hasThirdPlace);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    try {
      await update.mutateAsync({
        id: tournament.id,
        name: name.trim() || tournament.name,
        hasRepechage,
        hasThirdPlace,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Configurações do torneio"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Fechar
          </Button>
          <Button size="sm" className="ml-auto" onClick={save} disabled={update.isPending}>
            {update.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Salvar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nome do torneio">
          <Input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>

        <Toggle
          checked={hasRepechage}
          onChange={setHasRepechage}
          disabled={!tournament.canUseRepechage}
          title="Repescagem"
          description={
            tournament.canUseRepechage
              ? "Chave paralela dos perdedores da primeira rodada, com playoff de volta à semifinal."
              : "Indisponível: o mata-mata precisa de pelo menos 8 times."
          }
        />
        <Toggle
          checked={hasThirdPlace}
          onChange={setHasThirdPlace}
          title="Disputa de terceiro lugar"
        />

        <div className="space-y-2 border-t border-line pt-4">
          <p className="text-[11px] font-bold tracking-[0.16em] text-mute uppercase">Ações</p>
          <Button
            variant="outline"
            className="w-full"
            disabled={shuffle.isPending}
            onClick={() => shuffle.mutate({ tournamentId: tournament.id })}
          >
            {shuffle.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Sortear times novamente
          </Button>
          <Button
            variant="danger"
            className="w-full"
            disabled={reset.isPending}
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                setTimeout(() => setConfirmReset(false), 4000);
                return;
              }
              reset.mutate({ tournamentId: tournament.id });
              setConfirmReset(false);
            }}
          >
            {reset.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RotateCcw className="size-4" />
            )}
            {confirmReset ? "Confirmar: apagar todos os placares" : "Zerar todos os placares"}
          </Button>
        </div>

        {error ? <p className="text-xs font-semibold text-danger">{error}</p> : null}
      </div>
    </Modal>
  );
}

function Tournament() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const query = useTournament(slug);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>("bracket");
  const [editing, setEditing] = useState<ResolvedMatch | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<null | "png" | "pdf">(null);

  const teams = useMemo(() => teamMapOf(query.data?.teams ?? []), [query.data]);

  if (query.isLoading) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <div className="flex justify-center py-24">
          <Loader2 className="size-6 animate-spin text-mute" />
        </div>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <main className="mx-auto max-w-md px-4 py-24 text-center">
          <Trophy className="mx-auto size-9 text-mute/50" />
          <h1 className="font-display mt-4 text-xl font-extrabold text-cream">
            Torneio não encontrado
          </h1>
          <p className="mt-2 text-sm text-mute">O link pode estar errado ou o torneio foi excluído.</p>
          <Button asChild className="mt-6" variant="outline">
            <Link to="/">Voltar ao início</Link>
          </Button>
        </main>
      </div>
    );
  }

  const { tournament, canEdit, bracket } = query.data;
  const hasGroups = bracket.groupRounds.length > 0;
  const hasRep = bracket.repRounds.length > 0;

  const tabs: { key: Tab; label: string }[] = [
    ...(hasGroups ? ([{ key: "groups", label: "Fase de grupos" }] as const) : []),
    { key: "bracket", label: "Chave" },
    ...(hasRep ? ([{ key: "repechage", label: "Repescagem" }] as const) : []),
    { key: "standings", label: "Classificação" },
  ];

  const share = async () => {
    const url = `${window.location.origin}/t/${tournament.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copie o link do torneio:", url);
    }
  };

  const runExport = async (kind: "png" | "pdf") => {
    const node = canvasRef.current;
    if (!node) return;
    setExporting(kind);
    try {
      if (kind === "png") await exportPng(node, tournament.name);
      else await exportPdf(node, tournament.name);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0">
            <h1 className="font-display truncate text-2xl font-extrabold tracking-tight text-cream sm:text-3xl">
              {tournament.name}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-mute">
              <span>{tournament.teamCount} times</span>
              {hasGroups ? <span>• {bracket.structure.groupCount} grupos</span> : null}
              {tournament.hasRepechage ? <span>• repescagem</span> : null}
              {tournament.hasThirdPlace ? <span>• disputa de 3º</span> : null}
              {!canEdit ? (
                <span className="inline-flex items-center gap-1 text-mute">
                  <Lock className="size-3" />
                  somente leitura
                </span>
              ) : null}
            </p>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={share}>
              {copied ? <Check className="size-4 text-grass" /> : <Copy className="size-4" />}
              {copied ? "Link copiado" : "Compartilhar"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={exporting !== null || tab === "standings"}
              onClick={() => runExport("png")}
            >
              {exporting === "png" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              PNG
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={exporting !== null || tab === "standings"}
              onClick={() => runExport("pdf")}
            >
              {exporting === "pdf" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileDown className="size-4" />
              )}
              PDF
            </Button>
            {canEdit ? (
              <Button size="sm" variant="ghost" onClick={() => setSettingsOpen(true)}>
                <Settings2 className="size-4" />
                Ajustes
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-5">
          <Tabs tabs={tabs} active={tab} onChange={setTab} />
        </div>

        <div className="mt-5">
          {tab === "groups" ? (
            <div ref={canvasRef} className="space-y-6 rounded-xl bg-ink p-1">
              <GroupTables tables={bracket.groupTables} teams={teams} />
              <div className="space-y-5">
                {bracket.groupRounds.map((round) => (
                  <div key={round.key}>
                    <h2 className="mb-2.5 text-[11px] font-bold tracking-[0.16em] text-mute uppercase">
                      {round.label}
                    </h2>
                    <MatchList
                      matches={round.matches}
                      teams={teams}
                      canEdit={canEdit}
                      onEdit={setEditing}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {tab === "bracket" ? (
            <div className="space-y-6 rounded-xl bg-ink p-1">
              <Bracket
                rounds={bracket.mainRounds}
                teams={teams}
                canEdit={canEdit}
                onEdit={setEditing}
                canvasRef={canvasRef}
                goldFinal
              />
              {bracket.playoffRound ? (
                <div>
                  <h2 className="mb-2.5 text-[11px] font-bold tracking-[0.16em] text-mute uppercase">
                    {bracket.playoffRound.label}
                  </h2>
                  <MatchList
                    matches={bracket.playoffRound.matches}
                    teams={teams}
                    canEdit={canEdit}
                    onEdit={setEditing}
                  />
                </div>
              ) : null}
              {bracket.thirdRound ? (
                <div>
                  <h2 className="mb-2.5 text-[11px] font-bold tracking-[0.16em] text-mute uppercase">
                    {bracket.thirdRound.label}
                  </h2>
                  <MatchList
                    matches={bracket.thirdRound.matches}
                    teams={teams}
                    canEdit={canEdit}
                    onEdit={setEditing}
                    accent="bronze"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {tab === "repechage" ? (
            <div className="space-y-6 rounded-xl bg-ink p-1">
              <Bracket
                rounds={bracket.repRounds}
                teams={teams}
                canEdit={canEdit}
                onEdit={setEditing}
                canvasRef={canvasRef}
              />
              {bracket.playoffRound ? (
                <div>
                  <h2 className="mb-2.5 text-[11px] font-bold tracking-[0.16em] text-mute uppercase">
                    {bracket.playoffRound.label}
                  </h2>
                  <MatchList
                    matches={bracket.playoffRound.matches}
                    teams={teams}
                    canEdit={canEdit}
                    onEdit={setEditing}
                    accent="gold"
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {tab === "standings" ? (
            <div className="space-y-6">
              <Podium standings={bracket.standings} teams={teams} />
              {bracket.groupTables.length > 0 ? (
                <div>
                  <h2 className="mb-3 text-[11px] font-bold tracking-[0.16em] text-mute uppercase">
                    Fase de grupos
                  </h2>
                  <GroupTables tables={bracket.groupTables} teams={teams} />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </main>

      <MatchDialog
        match={editing}
        tournamentId={tournament.id}
        slug={slug}
        teams={teams}
        onClose={() => setEditing(null)}
      />

      {canEdit && settingsOpen ? (
        <SettingsDialog
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          slug={slug}
          tournament={tournament}
        />
      ) : null}
    </div>
  );
}

export default Tournament;
