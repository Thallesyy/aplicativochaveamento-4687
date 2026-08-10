import { Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { initialsOf, logoUrl, type TeamLike } from "../lib/format";
import type { ResolvedBracket } from "../queries/tournaments";

const PLACES = [
  { key: "champion", label: "Campeão", position: "1º", tone: "gold" },
  { key: "runnerUp", label: "Vice-campeão", position: "2º", tone: "silver" },
  { key: "third", label: "Terceiro lugar", position: "3º", tone: "bronze" },
  { key: "fourth", label: "Quarto lugar", position: "4º", tone: "plain" },
] as const;

const TONES: Record<string, string> = {
  gold: "border-gold/50 bg-gradient-to-br from-gold/16 to-surface trophy-glow",
  silver: "border-silver/35 bg-gradient-to-br from-silver/10 to-surface",
  bronze: "border-bronze/40 bg-gradient-to-br from-bronze/12 to-surface",
  plain: "border-line bg-surface/70",
};

const TEXT: Record<string, string> = {
  gold: "text-gold",
  silver: "text-silver",
  bronze: "text-bronze",
  plain: "text-mute",
};

export function Podium({
  standings,
  teams,
  className,
}: {
  standings: ResolvedBracket["standings"];
  teams: Map<string, TeamLike>;
  className?: string;
}) {
  const anything = PLACES.some(({ key }) => standings[key]);

  if (!anything) {
    return (
      <div className={cn("panel rounded-xl px-5 py-10 text-center", className)}>
        <Trophy className="mx-auto size-8 text-mute/50" />
        <p className="mt-3 text-sm text-mute">
          A classificação final aparece aqui quando a final for decidida.
        </p>
      </div>
    );
  }

  return (
    <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-4", className)}>
      {PLACES.map(({ key, label, position, tone }) => {
        const teamId = standings[key];
        const team = teamId ? teams.get(teamId) : undefined;
        return (
          <div
            key={key}
            className={cn("flex items-center gap-3 rounded-xl border p-4", TONES[tone])}
          >
            <span className={cn("font-display text-2xl font-extrabold", TEXT[tone])}>
              {position}
            </span>
            {team?.logoKey ? (
              <img
                src={logoUrl(team.logoKey)!}
                alt=""
                className="size-10 shrink-0 rounded-lg bg-surface-3 object-cover"
              />
            ) : (
              <span
                className="grid size-10 shrink-0 place-items-center rounded-lg text-xs font-bold text-ink"
                style={{ background: team?.color ?? "#2b3a5f" }}
              >
                {team ? initialsOf(team) : "?"}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-cream" title={team?.name}>
                {team?.name ?? "A definir"}
              </p>
              <p className="text-[11px] tracking-wider text-mute uppercase">{label}</p>
            </div>
            {tone === "gold" && team ? (
              <Trophy className="ml-auto size-5 shrink-0 text-gold" />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
