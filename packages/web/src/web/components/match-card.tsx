import { Check, CalendarClock, Gavel, MapPin, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMatchDate, initialsOf, logoUrl, type TeamLike } from "../lib/format";
import type { ResolvedMatch } from "../queries/tournaments";

export const CARD_W = 252;
export const CARD_H = 102;

interface SideProps {
  slot: ResolvedMatch["home"];
  team: TeamLike | undefined;
  score: number | null;
  extra: number | null;
  penalties: number | null;
  isWinner: boolean;
  decided: boolean;
}

function TeamRow({ slot, team, score, extra, penalties, isWinner, decided }: SideProps) {
  const total = score == null ? null : score + (extra ?? 0);
  return (
    <div
      className={cn(
        "flex h-[30px] items-center gap-2 px-2.5",
        isWinner && "bg-neon/8",
        decided && !isWinner && "opacity-55",
      )}
    >
      {team ? (
        team.logoKey ? (
          <img
            src={logoUrl(team.logoKey)!}
            alt=""
            className="size-5 shrink-0 rounded-[4px] bg-surface-3 object-cover"
          />
        ) : (
          <span
            className="grid size-5 shrink-0 place-items-center rounded-[4px] text-[9px] font-bold text-ink"
            style={{ background: team.color }}
          >
            {initialsOf(team)}
          </span>
        )
      ) : (
        <span className="size-5 shrink-0 rounded-[4px] border border-dashed border-line-2" />
      )}

      <span
        className={cn(
          "min-w-0 flex-1 truncate text-[13px]",
          team
            ? isWinner
              ? "font-bold text-cream"
              : "font-medium text-cream/85"
            : "text-[11.5px] text-mute italic",
        )}
        title={team?.name ?? slot.placeholder}
      >
        {team?.name ?? slot.placeholder}
      </span>

      {isWinner ? <Check className="size-3.5 shrink-0 text-neon" strokeWidth={3} /> : null}

      {penalties != null ? (
        <span className="score-num shrink-0 text-[11px] text-mute">({penalties})</span>
      ) : null}

      <span
        className={cn(
          "score-num w-6 shrink-0 text-right text-[15px]",
          total == null ? "text-mute/40" : isWinner ? "text-neon" : "text-cream/80",
        )}
      >
        {total == null ? "–" : total}
      </span>
    </div>
  );
}

export function MatchCard({
  match,
  teams,
  canEdit,
  onEdit,
  className,
  accent = "neon",
}: {
  match: ResolvedMatch;
  teams: Map<string, TeamLike>;
  canEdit: boolean;
  onEdit?: (match: ResolvedMatch) => void;
  className?: string;
  accent?: "neon" | "gold" | "bronze";
}) {
  const home = match.home.teamId ? teams.get(match.home.teamId) : undefined;
  const away = match.away.teamId ? teams.get(match.away.teamId) : undefined;
  const decided = Boolean(match.winner);
  const date = formatMatchDate(match.playedAt);
  const hasExtra =
    match.homeExtraScore != null ||
    match.awayExtraScore != null ||
    match.homePenalties != null ||
    match.awayPenalties != null;

  const accentRing =
    accent === "gold"
      ? "border-gold/45 bg-gradient-to-b from-gold/12 to-surface/90"
      : accent === "bronze"
        ? "border-bronze/40 bg-gradient-to-b from-bronze/10 to-surface/90"
        : "border-line bg-surface/90";

  return (
    <button
      type="button"
      disabled={!canEdit}
      onClick={() => onEdit?.(match)}
      style={{ width: CARD_W, height: CARD_H }}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border text-left transition",
        accentRing,
        decided && "winner-glow",
        canEdit ? "cursor-pointer hover:border-neon/60 hover:bg-surface-2/90" : "cursor-default",
        className,
      )}
    >
      <div className="flex h-[25px] items-center gap-1.5 border-b border-line/70 px-2.5">
        <span className="truncate text-[10px] font-semibold tracking-[0.12em] text-mute uppercase">
          {match.label}
        </span>
        <span className="ml-auto flex items-center gap-1.5 text-[10px] text-mute">
          {match.overrideWinner ? (
            <Gavel className="size-3 text-gold" title={match.overrideNote ?? "Decisão manual"} />
          ) : null}
          {hasExtra ? <span className="text-[9px] font-bold text-gold">P/PRO</span> : null}
          {canEdit ? (
            <Pencil className="size-3 opacity-0 transition group-hover:opacity-100" />
          ) : null}
        </span>
      </div>

      <TeamRow
        slot={match.home}
        team={home}
        score={match.homeScore}
        extra={match.homeExtraScore}
        penalties={match.homePenalties}
        isWinner={match.winner === "home"}
        decided={decided}
      />
      <div className="h-px bg-line/60" />
      <TeamRow
        slot={match.away}
        team={away}
        score={match.awayScore}
        extra={match.awayExtraScore}
        penalties={match.awayPenalties}
        isWinner={match.winner === "away"}
        decided={decided}
      />

      <div className="mt-auto flex h-[16px] items-center gap-2 px-2.5 text-[9.5px] text-mute/80">
        {date ? (
          <span className="flex shrink-0 items-center gap-1">
            <CalendarClock className="size-2.5" />
            {date}
          </span>
        ) : null}
        {match.venue ? (
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="size-2.5 shrink-0" />
            <span className="truncate">{match.venue}</span>
          </span>
        ) : null}
      </div>
    </button>
  );
}
