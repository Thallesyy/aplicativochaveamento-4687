import { useEffect, useState } from "react";
import { Gavel, Loader2, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Modal } from "./modal";
import { Button } from "./ui/button";
import { Field, Input, Toggle } from "./ui/field";
import { initialsOf, logoUrl, type TeamLike } from "../lib/format";
import { useResetMatch, useUpdateMatch, type ResolvedMatch } from "../queries/tournaments";

function num(value: string) {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.floor(parsed);
}

function str(value: number | null) {
  return value == null ? "" : String(value);
}

interface FormState {
  homeScore: string;
  awayScore: string;
  homeExtraScore: string;
  awayExtraScore: string;
  homePenalties: string;
  awayPenalties: string;
  overrideWinner: "" | "home" | "away";
  overrideNote: string;
  playedAt: string;
  venue: string;
}

function stateOf(match: ResolvedMatch): FormState {
  return {
    homeScore: str(match.homeScore),
    awayScore: str(match.awayScore),
    homeExtraScore: str(match.homeExtraScore),
    awayExtraScore: str(match.awayExtraScore),
    homePenalties: str(match.homePenalties),
    awayPenalties: str(match.awayPenalties),
    overrideWinner:
      match.overrideWinner === "home" || match.overrideWinner === "away"
        ? match.overrideWinner
        : "",
    overrideNote: match.overrideNote ?? "",
    playedAt: match.playedAt ? match.playedAt.slice(0, 16) : "",
    venue: match.venue ?? "",
  };
}

function TeamHead({
  team,
  placeholder,
  align,
}: {
  team: TeamLike | undefined;
  placeholder: string;
  align: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2",
        align === "right" && "flex-row-reverse text-right",
      )}
    >
      {team?.logoKey ? (
        <img
          src={logoUrl(team.logoKey)!}
          alt=""
          className="size-7 shrink-0 rounded-md bg-surface-3 object-cover"
        />
      ) : (
        <span
          className="grid size-7 shrink-0 place-items-center rounded-md text-[10px] font-bold text-ink"
          style={{ background: team?.color ?? "#2b3a5f" }}
        >
          {team ? initialsOf(team) : "?"}
        </span>
      )}
      <span className="min-w-0 truncate text-sm font-bold text-cream">
        {team?.name ?? placeholder}
      </span>
    </div>
  );
}

export function MatchDialog({
  match,
  tournamentId,
  slug,
  teams,
  onClose,
}: {
  match: ResolvedMatch | null;
  tournamentId: string;
  slug: string;
  teams: Map<string, TeamLike>;
  onClose: () => void;
}) {
  const update = useUpdateMatch(slug);
  const reset = useResetMatch(slug);
  const [form, setForm] = useState<FormState>(() => stateOf(match ?? EMPTY));
  const [showExtra, setShowExtra] = useState(false);
  const [showOverride, setShowOverride] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!match) return;
    const next = stateOf(match);
    setForm(next);
    setShowExtra(
      Boolean(
        next.homeExtraScore ||
          next.awayExtraScore ||
          next.homePenalties ||
          next.awayPenalties,
      ),
    );
    setShowOverride(Boolean(next.overrideWinner));
    setError(null);
  }, [match]);

  if (!match) return null;

  const home = match.home.teamId ? teams.get(match.home.teamId) : undefined;
  const away = match.away.teamId ? teams.get(match.away.teamId) : undefined;
  const bothDefined = Boolean(home && away);
  const set = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }));

  const save = async () => {
    setError(null);
    try {
      await update.mutateAsync({
        tournamentId,
        matchId: match.id,
        homeScore: num(form.homeScore),
        awayScore: num(form.awayScore),
        homeExtraScore: showExtra ? num(form.homeExtraScore) : null,
        awayExtraScore: showExtra ? num(form.awayExtraScore) : null,
        homePenalties: showExtra ? num(form.homePenalties) : null,
        awayPenalties: showExtra ? num(form.awayPenalties) : null,
        overrideWinner: showOverride && form.overrideWinner ? form.overrideWinner : null,
        overrideNote: showOverride && form.overrideNote.trim() ? form.overrideNote.trim() : null,
        playedAt: form.playedAt ? form.playedAt : null,
        venue: form.venue.trim() ? form.venue.trim() : null,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  };

  const clear = async () => {
    setError(null);
    try {
      await reset.mutateAsync({ tournamentId, matchId: match.id });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível limpar.");
    }
  };

  const busy = update.isPending || reset.isPending;

  return (
    <Modal
      open
      onClose={onClose}
      title={match.label}
      subtitle={match.roundLabel === match.label ? undefined : match.roundLabel}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={clear} disabled={busy}>
            <RotateCcw className="size-4" />
            Limpar
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            <Button size="sm" onClick={save} disabled={busy || !bothDefined}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Salvar
            </Button>
          </div>
        </>
      }
    >
      <div className="space-y-5">
        {!bothDefined ? (
          <p className="rounded-lg border border-gold/30 bg-gold/8 px-3 py-2.5 text-xs leading-relaxed text-gold">
            Esta partida ainda depende de resultados anteriores. Preencha as fases anteriores para
            liberar o placar.
          </p>
        ) : null}

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <TeamHead team={home} placeholder={match.home.placeholder} align="left" />
          <span className="text-[11px] font-bold tracking-widest text-mute">VS</span>
          <TeamHead team={away} placeholder={match.away.placeholder} align="right" />
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            aria-label="Gols do time da casa"
            className="score-num h-14 text-center text-2xl"
            value={form.homeScore}
            onChange={(e) => set({ homeScore: e.target.value })}
          />
          <span className="text-mute">×</span>
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            aria-label="Gols do time visitante"
            className="score-num h-14 text-center text-2xl"
            value={form.awayScore}
            onChange={(e) => set({ awayScore: e.target.value })}
          />
        </div>

        <Toggle
          checked={showExtra}
          onChange={setShowExtra}
          title="Prorrogação e pênaltis"
          description="Use quando a partida empatar no tempo normal."
        />

        {showExtra ? (
          <div className="space-y-3 rounded-xl border border-line bg-surface-2/40 p-3.5">
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
              <Field label="Prorrogação">
                <Input
                  type="number"
                  min={0}
                  className="score-num text-center"
                  value={form.homeExtraScore}
                  onChange={(e) => set({ homeExtraScore: e.target.value })}
                />
              </Field>
              <span className="pb-2.5 text-mute">×</span>
              <div>
                <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.14em] text-transparent uppercase">
                  .
                </span>
                <Input
                  type="number"
                  min={0}
                  aria-label="Prorrogação visitante"
                  className="score-num text-center"
                  value={form.awayExtraScore}
                  onChange={(e) => set({ awayExtraScore: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
              <Field label="Pênaltis">
                <Input
                  type="number"
                  min={0}
                  className="score-num text-center"
                  value={form.homePenalties}
                  onChange={(e) => set({ homePenalties: e.target.value })}
                />
              </Field>
              <span className="pb-2.5 text-mute">×</span>
              <div>
                <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.14em] text-transparent uppercase">
                  .
                </span>
                <Input
                  type="number"
                  min={0}
                  aria-label="Pênaltis visitante"
                  className="score-num text-center"
                  value={form.awayPenalties}
                  onChange={(e) => set({ awayPenalties: e.target.value })}
                />
              </div>
            </div>
            <p className="text-xs text-mute">
              Os gols da prorrogação somam ao tempo normal. Os pênaltis só decidem em caso de
              empate.
            </p>
          </div>
        ) : null}

        <Toggle
          checked={showOverride}
          onChange={(value) => {
            setShowOverride(value);
            if (!value) set({ overrideWinner: "", overrideNote: "" });
          }}
          title="Decisão manual (W.O. / desclassificação)"
          description="Define o classificado ignorando o placar."
        />

        {showOverride ? (
          <div className="space-y-3 rounded-xl border border-gold/30 bg-gold/6 p-3.5">
            <div className="grid grid-cols-2 gap-2">
              {(["home", "away"] as const).map((side) => {
                const team = side === "home" ? home : away;
                const label =
                  team?.name ?? (side === "home" ? match.home.placeholder : match.away.placeholder);
                const active = form.overrideWinner === side;
                return (
                  <button
                    key={side}
                    type="button"
                    onClick={() => set({ overrideWinner: active ? "" : side })}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition",
                      active
                        ? "border-gold bg-gold/15 text-gold"
                        : "border-line-2 bg-surface/60 text-cream/80 hover:border-gold/50",
                    )}
                  >
                    <Gavel className="size-3.5 shrink-0" />
                    <span className="min-w-0 truncate">{label}</span>
                  </button>
                );
              })}
            </div>
            <Field label="Motivo (opcional)">
              <Input
                placeholder="Ex.: W.O. — time não compareceu"
                maxLength={120}
                value={form.overrideNote}
                onChange={(e) => set({ overrideNote: e.target.value })}
              />
            </Field>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Data e hora">
            <Input
              type="datetime-local"
              value={form.playedAt}
              onChange={(e) => set({ playedAt: e.target.value })}
            />
          </Field>
          <Field label="Local">
            <Input
              placeholder="Estádio / quadra"
              maxLength={80}
              value={form.venue}
              onChange={(e) => set({ venue: e.target.value })}
            />
          </Field>
        </div>

        {error ? <p className="text-xs font-semibold text-danger">{error}</p> : null}
      </div>
    </Modal>
  );
}

const EMPTY = {
  homeScore: null,
  awayScore: null,
  homeExtraScore: null,
  awayExtraScore: null,
  homePenalties: null,
  awayPenalties: null,
  overrideWinner: null,
  overrideNote: null,
  playedAt: null,
  venue: null,
} as unknown as ResolvedMatch;
