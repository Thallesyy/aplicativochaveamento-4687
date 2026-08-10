import { cn } from "@/lib/utils";
import { initialsOf, logoUrl, type TeamLike } from "../lib/format";
import type { GroupTable } from "../queries/tournaments";

const HEADERS = ["P", "J", "V", "E", "D", "GP", "GC", "SG"] as const;

function GroupCard({ table, teams }: { table: GroupTable; teams: Map<string, TeamLike> }) {
  return (
    <div className="panel overflow-hidden rounded-xl">
      <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
        <span className="grid size-6 place-items-center rounded-md bg-neon/15 text-[11px] font-extrabold text-neon">
          {table.letter}
        </span>
        <span className="text-[11px] font-bold tracking-[0.16em] text-mute uppercase">
          Grupo {table.letter}
        </span>
        {table.complete ? (
          <span className="ml-auto text-[10px] font-bold tracking-wider text-grass uppercase">
            Encerrado
          </span>
        ) : null}
      </div>

      <table className="w-full text-left">
        <thead>
          <tr className="text-[10px] tracking-wider text-mute uppercase">
            <th className="py-1.5 pl-3.5 font-semibold">Time</th>
            {HEADERS.map((h) => (
              <th key={h} className="w-7 py-1.5 text-center font-semibold last:pr-3.5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.standings.map((row, index) => {
            const team = teams.get(row.teamId);
            return (
              <tr
                key={row.teamId}
                className={cn(
                  "border-t border-line/60 text-[13px]",
                  row.qualified ? "bg-neon/6" : index >= 2 ? "opacity-70" : undefined,
                )}
              >
                <td className="py-2 pl-3.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "score-num w-3 text-[11px]",
                        row.qualified ? "text-neon" : "text-mute",
                      )}
                    >
                      {index + 1}
                    </span>
                    {team?.logoKey ? (
                      <img
                        src={logoUrl(team.logoKey)!}
                        alt=""
                        className="size-5 shrink-0 rounded-[4px] bg-surface-3 object-cover"
                      />
                    ) : (
                      <span
                        className="grid size-5 shrink-0 place-items-center rounded-[4px] text-[9px] font-bold text-ink"
                        style={{ background: team?.color ?? "#2b3a5f" }}
                      >
                        {team ? initialsOf(team) : "?"}
                      </span>
                    )}
                    <span
                      className={cn(
                        "max-w-[130px] truncate",
                        row.qualified ? "font-bold text-cream" : "text-cream/85",
                      )}
                      title={team?.name}
                    >
                      {team?.name ?? "—"}
                    </span>
                  </div>
                </td>
                <td className="score-num py-2 text-center font-bold text-cream">{row.points}</td>
                <td className="score-num py-2 text-center text-cream/70">{row.played}</td>
                <td className="score-num py-2 text-center text-cream/70">{row.wins}</td>
                <td className="score-num py-2 text-center text-cream/70">{row.draws}</td>
                <td className="score-num py-2 text-center text-cream/70">{row.losses}</td>
                <td className="score-num py-2 text-center text-cream/70">{row.goalsFor}</td>
                <td className="score-num py-2 text-center text-cream/70">{row.goalsAgainst}</td>
                <td className="score-num py-2 pr-3.5 text-center text-cream/70">
                  {row.diff > 0 ? `+${row.diff}` : row.diff}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function GroupTables({
  tables,
  teams,
  className,
}: {
  tables: GroupTable[];
  teams: Map<string, TeamLike>;
  className?: string;
}) {
  if (tables.length === 0) return null;
  return (
    <div className={cn("grid gap-4 md:grid-cols-2 xl:grid-cols-3", className)}>
      {tables.map((table) => (
        <GroupCard key={table.groupIndex} table={table} teams={teams} />
      ))}
    </div>
  );
}
