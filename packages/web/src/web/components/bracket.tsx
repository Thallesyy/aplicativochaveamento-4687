import { useMemo, useState, type RefObject } from "react";
import { Minus, Plus, Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { CARD_H, CARD_W, MatchCard } from "./match-card";
import type { ResolvedMatch, ResolvedRound } from "../queries/tournaments";
import type { TeamLike } from "../lib/format";

const GAP_V = 18;
const GAP_H = 68;
const HEADER_H = 32;

interface Placed {
  match: ResolvedMatch;
  x: number;
  y: number;
  center: number;
  round: number;
}

/** Layout de árvore binária: cada partida fica centralizada entre suas duas "filhas". */
function layout(rounds: ResolvedRound[]) {
  const centers: number[][] = [];
  const placed: Placed[] = [];

  rounds.forEach((round, r) => {
    const rowCenters: number[] = [];
    round.matches.forEach((match, s) => {
      let center: number;
      if (r === 0) {
        center = s * (CARD_H + GAP_V) + CARD_H / 2;
      } else {
        const prev = centers[r - 1] ?? [];
        const a = prev[s * 2];
        const b = prev[s * 2 + 1];
        if (a != null && b != null) center = (a + b) / 2;
        else if (a != null) center = a;
        else center = s * (CARD_H + GAP_V) + CARD_H / 2;
      }
      rowCenters.push(center);
      placed.push({
        match,
        x: r * (CARD_W + GAP_H),
        y: center - CARD_H / 2,
        center,
        round: r,
      });
    });
    centers.push(rowCenters);
  });

  const maxCenter = placed.reduce((max, p) => Math.max(max, p.center), 0);
  const width = rounds.length * (CARD_W + GAP_H) - GAP_H;
  const height = maxCenter + CARD_H / 2;

  return { placed, centers, width, height };
}

export function Bracket({
  rounds,
  teams,
  canEdit,
  onEdit,
  goldFinal = false,
  canvasRef,
  className,
}: {
  rounds: ResolvedRound[];
  teams: Map<string, TeamLike>;
  canEdit: boolean;
  onEdit?: (match: ResolvedMatch) => void;
  /** Destaca a última rodada em dourado (final). */
  goldFinal?: boolean;
  canvasRef?: RefObject<HTMLDivElement | null>;
  className?: string;
}) {
  const [zoom, setZoom] = useState(1);
  const { placed, centers, width, height } = useMemo(() => layout(rounds), [rounds]);

  if (rounds.length === 0) return null;

  const lastRound = rounds.length - 1;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-end gap-1.5 lg:hidden">
        <Button
          variant="outline"
          size="icon"
          aria-label="Diminuir zoom"
          onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.1) * 10) / 10))}
        >
          <Minus className="size-4" />
        </Button>
        <span className="score-num w-11 text-center text-xs text-mute">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Aumentar zoom"
          onClick={() => setZoom((z) => Math.min(1.2, Math.round((z + 0.1) * 10) / 10))}
        >
          <Plus className="size-4" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Zoom padrão" onClick={() => setZoom(1)}>
          <Maximize2 className="size-4" />
        </Button>
      </div>

      <div className="bracket-scroll overflow-x-auto pb-3">
        <div
          style={{
            width: width * zoom,
            height: (height + HEADER_H) * zoom,
          }}
        >
          <div
            ref={canvasRef}
            className="relative origin-top-left"
            style={{ width, height: height + HEADER_H, transform: `scale(${zoom})` }}
          >
            {/* cabeçalhos de rodada */}
            {rounds.map((round, r) => (
              <div
                key={round.key}
                className="absolute top-0 flex items-center"
                style={{ left: r * (CARD_W + GAP_H), width: CARD_W, height: HEADER_H }}
              >
                <span
                  className={cn(
                    "truncate text-[11px] font-bold tracking-[0.16em] uppercase",
                    goldFinal && r === lastRound ? "text-gold" : "text-mute",
                  )}
                >
                  {round.label}
                </span>
              </div>
            ))}

            {/* conectores */}
            <svg
              className="pointer-events-none absolute left-0"
              style={{ top: HEADER_H, width, height }}
              width={width}
              height={height}
              aria-hidden="true"
            >
              {rounds.map((round, r) => {
                if (r === 0) return null;
                return round.matches.map((match, s) => {
                  const parentCenter = centers[r]?.[s];
                  if (parentCenter == null) return null;
                  const parentX = r * (CARD_W + GAP_H);
                  const childRight = parentX - GAP_H;
                  const midX = childRight + GAP_H / 2;
                  const kids = [s * 2, s * 2 + 1]
                    .map((i) => ({ i, center: centers[r - 1]?.[i] }))
                    .filter((k): k is { i: number; center: number } => k.center != null);

                  return kids.map((kid) => {
                    const childMatch = rounds[r - 1]?.matches[kid.i];
                    const done = Boolean(childMatch?.winner);
                    return (
                      <path
                        key={`${round.key}-${s}-${kid.i}`}
                        d={`M ${childRight} ${kid.center} H ${midX} V ${parentCenter} H ${parentX}`}
                        fill="none"
                        strokeWidth={done ? 2 : 1.5}
                        className={done ? "stroke-neon/70" : "stroke-line-2"}
                      />
                    );
                  });
                });
              })}
            </svg>

            {/* cards */}
            {placed.map((p) => (
              <div
                key={p.match.id}
                className="absolute"
                style={{ left: p.x, top: p.y + HEADER_H }}
              >
                <MatchCard
                  match={p.match}
                  teams={teams}
                  canEdit={canEdit}
                  onEdit={onEdit}
                  accent={goldFinal && p.round === lastRound ? "gold" : "neon"}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Lista simples de partidas (fase de grupos, playoff, 3º lugar). */
export function MatchList({
  matches,
  teams,
  canEdit,
  onEdit,
  accent = "neon",
  className,
}: {
  matches: ResolvedMatch[];
  teams: Map<string, TeamLike>;
  canEdit: boolean;
  onEdit?: (match: ResolvedMatch) => void;
  accent?: "neon" | "gold" | "bronze";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {matches.map((match) => (
        <MatchCard
          key={match.id}
          match={match}
          teams={teams}
          canEdit={canEdit}
          onEdit={onEdit}
          accent={accent}
        />
      ))}
    </div>
  );
}
