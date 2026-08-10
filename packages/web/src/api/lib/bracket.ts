/**
 * Engine de chaveamento — puro, sem banco.
 *
 * Princípio: a estrutura do torneio (rodadas, partidas e de onde vem cada
 * participante) é SEMPRE derivada da configuração. O banco guarda apenas
 * resultados. Assim é impossível existir link quebrado entre rodadas.
 *
 * Formato:
 *  - Fase de grupos (opcional): grupos de 4, todos contra todos (3 rodadas),
 *    dois classificados por grupo → cruzamento olímpico no mata-mata.
 *  - Mata-mata: eliminatória simples até a final.
 *  - Repescagem (opcional): os perdedores da 1ª rodada do mata-mata disputam
 *    uma chave paralela; o campeão da repescagem joga o "Playoff da Repescagem"
 *    contra o vencedor da última partida das quartas e quem ganhar assume a
 *    4ª vaga na semifinal.
 *  - Disputa de 3º lugar (opcional): perdedores das semifinais.
 */

export const TEAM_COUNTS = [8, 16, 32, 64] as const;

export type BracketKind = "group" | "main" | "rep" | "playoff" | "third";
export type Side = "home" | "away";

export interface TournamentConfig {
  teamCount: number;
  hasGroups: boolean;
  hasRepechage: boolean;
  hasThirdPlace: boolean;
}

export interface MatchPosition {
  bracket: BracketKind;
  roundIndex: number;
  slot: number;
}

export type SlotSource =
  | { kind: "seed"; index: number }
  | { kind: "group"; groupIndex: number; position: number }
  | { kind: "winner"; from: MatchPosition }
  | { kind: "loser"; from: MatchPosition };

export interface MatchDef extends MatchPosition {
  home: SlotSource;
  away: SlotSource;
  groupIndex: number | null;
}

export interface RoundDef {
  bracket: BracketKind;
  roundIndex: number;
  key: string;
  label: string;
  short: string;
  matches: MatchDef[];
}

export interface Structure {
  config: TournamentConfig;
  knockoutSize: number;
  groupCount: number;
  repechage: boolean;
  groupRounds: RoundDef[];
  mainRounds: RoundDef[];
  repRounds: RoundDef[];
  playoffRound: RoundDef | null;
  thirdRound: RoundDef | null;
  /** Todas as rodadas, em ordem de dependência (grupos → mata-mata → final). */
  allRounds: RoundDef[];
}

export const GROUP_LETTERS = "ABCDEFGHIJKLMNOP".split("");

export function groupLetter(index: number) {
  return GROUP_LETTERS[index] ?? String(index + 1);
}

export function knockoutSize(config: TournamentConfig) {
  return config.hasGroups ? config.teamCount / 2 : config.teamCount;
}

export function groupCountOf(config: TournamentConfig) {
  return config.hasGroups ? config.teamCount / 4 : 0;
}

/** Repescagem só faz sentido quando existe uma rodada de quartas. */
export function canUseRepechage(config: TournamentConfig) {
  return knockoutSize(config) >= 8;
}

export function repechageEnabled(config: TournamentConfig) {
  return config.hasRepechage && canUseRepechage(config);
}

export function positionKey(p: MatchPosition) {
  return `${p.bracket}:${p.roundIndex}:${p.slot}`;
}

function log2(n: number) {
  return Math.round(Math.log2(n));
}

function mainRoundNames(teamsInRound: number): { label: string; short: string } {
  switch (teamsInRound) {
    case 64:
      return { label: "Rodada de 64", short: "R64" };
    case 32:
      return { label: "Rodada de 32", short: "R32" };
    case 16:
      return { label: "Oitavas de final", short: "Oitavas" };
    case 8:
      return { label: "Quartas de final", short: "Quartas" };
    case 4:
      return { label: "Semifinal", short: "Semi" };
    default:
      return { label: "Final", short: "Final" };
  }
}

function repRoundNames(teamsInRound: number, isLast: boolean): { label: string; short: string } {
  if (isLast) return { label: "Final da Repescagem", short: "Final Rep." };
  return {
    label: `Repescagem — ${teamsInRound} times`,
    short: `Rep. ${teamsInRound}`,
  };
}

/** Rodízio de 4 times: 3 rodadas × 2 partidas. */
const ROUND_ROBIN_4: [number, number][][] = [
  [
    [0, 1],
    [2, 3],
  ],
  [
    [0, 2],
    [3, 1],
  ],
  [
    [0, 3],
    [1, 2],
  ],
];

export function buildStructure(config: TournamentConfig): Structure {
  const koSize = knockoutSize(config);
  const groups = groupCountOf(config);
  const rep = repechageEnabled(config);
  const mainRoundCount = log2(koSize);

  // ---------- Fase de grupos ----------
  const groupRounds: RoundDef[] = [];
  if (config.hasGroups) {
    for (let r = 0; r < ROUND_ROBIN_4.length; r++) {
      const matches: MatchDef[] = [];
      for (let g = 0; g < groups; g++) {
        ROUND_ROBIN_4[r].forEach(([a, b], j) => {
          matches.push({
            bracket: "group",
            roundIndex: r,
            slot: g * 2 + j,
            groupIndex: g,
            home: { kind: "seed", index: g * 4 + a },
            away: { kind: "seed", index: g * 4 + b },
          });
        });
      }
      groupRounds.push({
        bracket: "group",
        roundIndex: r,
        key: `group:${r}`,
        label: `${r + 1}ª rodada dos grupos`,
        short: `Rodada ${r + 1}`,
        matches,
      });
    }
  }

  // ---------- Repescagem (perdedores da 1ª rodada do mata-mata) ----------
  const repRounds: RoundDef[] = [];
  if (rep) {
    const repTeams = koSize / 2;
    const repRoundCount = log2(repTeams);
    for (let r = 0; r < repRoundCount; r++) {
      const teamsInRound = repTeams / 2 ** r;
      const matchCount = teamsInRound / 2;
      const matches: MatchDef[] = [];
      for (let s = 0; s < matchCount; s++) {
        if (r === 0) {
          // Perdedores cruzados: 1º com o último, para espalhar a chave.
          matches.push({
            bracket: "rep",
            roundIndex: 0,
            slot: s,
            groupIndex: null,
            home: { kind: "loser", from: { bracket: "main", roundIndex: 0, slot: s } },
            away: {
              kind: "loser",
              from: { bracket: "main", roundIndex: 0, slot: repTeams - 1 - s },
            },
          });
        } else {
          matches.push({
            bracket: "rep",
            roundIndex: r,
            slot: s,
            groupIndex: null,
            home: { kind: "winner", from: { bracket: "rep", roundIndex: r - 1, slot: s * 2 } },
            away: { kind: "winner", from: { bracket: "rep", roundIndex: r - 1, slot: s * 2 + 1 } },
          });
        }
      }
      const names = repRoundNames(teamsInRound, r === repRoundCount - 1);
      repRounds.push({
        bracket: "rep",
        roundIndex: r,
        key: `rep:${r}`,
        label: names.label,
        short: names.short,
        matches,
      });
    }
  }

  // ---------- Playoff da Repescagem ----------
  const quarterRoundIndex = mainRoundCount - 3; // rodada com 4 partidas
  const playoffRound: RoundDef | null = rep
    ? {
        bracket: "playoff",
        roundIndex: 0,
        key: "playoff:0",
        label: "Playoff da Repescagem",
        short: "Playoff",
        matches: [
          {
            bracket: "playoff",
            roundIndex: 0,
            slot: 0,
            groupIndex: null,
            home: {
              kind: "winner",
              from: { bracket: "main", roundIndex: quarterRoundIndex, slot: 3 },
            },
            away: {
              kind: "winner",
              from: { bracket: "rep", roundIndex: repRounds.length - 1, slot: 0 },
            },
          },
        ],
      }
    : null;

  // ---------- Mata-mata principal ----------
  const semiRoundIndex = mainRoundCount - 2;
  const mainRounds: RoundDef[] = [];
  for (let r = 0; r < mainRoundCount; r++) {
    const teamsInRound = koSize / 2 ** r;
    const matchCount = teamsInRound / 2;
    const matches: MatchDef[] = [];
    for (let s = 0; s < matchCount; s++) {
      let home: SlotSource;
      let away: SlotSource;
      if (r === 0) {
        if (config.hasGroups) {
          // Cruzamento olímpico: 1º do grupo g x 2º do grupo vizinho.
          const other = s % 2 === 0 ? s + 1 : s - 1;
          home = { kind: "group", groupIndex: s, position: 0 };
          away = { kind: "group", groupIndex: other, position: 1 };
        } else {
          home = { kind: "seed", index: s * 2 };
          away = { kind: "seed", index: s * 2 + 1 };
        }
      } else {
        home = { kind: "winner", from: { bracket: "main", roundIndex: r - 1, slot: s * 2 } };
        away = { kind: "winner", from: { bracket: "main", roundIndex: r - 1, slot: s * 2 + 1 } };
        // Com repescagem, a última vaga da semi sai do playoff.
        if (rep && r === semiRoundIndex && s === matchCount - 1) {
          away = { kind: "winner", from: { bracket: "playoff", roundIndex: 0, slot: 0 } };
        }
      }
      matches.push({ bracket: "main", roundIndex: r, slot: s, groupIndex: null, home, away });
    }
    const names = mainRoundNames(teamsInRound);
    mainRounds.push({
      bracket: "main",
      roundIndex: r,
      key: `main:${r}`,
      label: names.label,
      short: names.short,
      matches,
    });
  }

  // ---------- Disputa de 3º lugar ----------
  const thirdRound: RoundDef | null = config.hasThirdPlace
    ? {
        bracket: "third",
        roundIndex: 0,
        key: "third:0",
        label: "Disputa de 3º lugar",
        short: "3º lugar",
        matches: [
          {
            bracket: "third",
            roundIndex: 0,
            slot: 0,
            groupIndex: null,
            home: { kind: "loser", from: { bracket: "main", roundIndex: semiRoundIndex, slot: 0 } },
            away: { kind: "loser", from: { bracket: "main", roundIndex: semiRoundIndex, slot: 1 } },
          },
        ],
      }
    : null;

  const allRounds: RoundDef[] = [
    ...groupRounds,
    ...mainRounds,
    ...repRounds,
    ...(playoffRound ? [playoffRound] : []),
    ...(thirdRound ? [thirdRound] : []),
  ];

  return {
    config,
    knockoutSize: koSize,
    groupCount: groups,
    repechage: rep,
    groupRounds,
    mainRounds,
    repRounds,
    playoffRound,
    thirdRound,
    allRounds,
  };
}

/** Todas as posições de partida que o torneio deve ter no banco. */
export function structurePositions(config: TournamentConfig): MatchDef[] {
  return buildStructure(config).allRounds.flatMap((r) => r.matches);
}

// ---------------------------------------------------------------------------
// Resolução de resultados
// ---------------------------------------------------------------------------

export interface MatchResultRow {
  id: string;
  bracket: string;
  roundIndex: number;
  slot: number;
  groupIndex: number | null;
  homeScore: number | null;
  awayScore: number | null;
  homeExtraScore: number | null;
  awayExtraScore: number | null;
  homePenalties: number | null;
  awayPenalties: number | null;
  overrideWinner: string | null;
  overrideNote: string | null;
  playedAt: string | null;
  venue: string | null;
}

export interface TeamRow {
  id: string;
  name: string;
  shortName: string | null;
  color: string;
  logoKey: string | null;
  seed: number;
}

/** Quem ganhou: tempo normal + prorrogação, depois pênaltis, ou decisão manual. */
export function matchOutcome(m: MatchResultRow): Side | null {
  if (m.overrideWinner === "home" || m.overrideWinner === "away") return m.overrideWinner;
  if (m.homeScore == null || m.awayScore == null) return null;
  const home = m.homeScore + (m.homeExtraScore ?? 0);
  const away = m.awayScore + (m.awayExtraScore ?? 0);
  if (home !== away) return home > away ? "home" : "away";
  if (m.homePenalties == null || m.awayPenalties == null) return null;
  if (m.homePenalties === m.awayPenalties) return null;
  return m.homePenalties > m.awayPenalties ? "home" : "away";
}

export function hasScore(m: MatchResultRow) {
  return (
    m.homeScore != null ||
    m.awayScore != null ||
    m.overrideWinner === "home" ||
    m.overrideWinner === "away"
  );
}

export interface ResolvedSlot {
  teamId: string | null;
  /** Texto exibido quando o time ainda não está definido. */
  placeholder: string;
}

export interface ResolvedMatch extends MatchPosition {
  id: string;
  number: number;
  label: string;
  roundLabel: string;
  roundShort: string;
  groupIndex: number | null;
  home: ResolvedSlot;
  away: ResolvedSlot;
  homeScore: number | null;
  awayScore: number | null;
  homeExtraScore: number | null;
  awayExtraScore: number | null;
  homePenalties: number | null;
  awayPenalties: number | null;
  overrideWinner: string | null;
  overrideNote: string | null;
  playedAt: string | null;
  venue: string | null;
  winner: Side | null;
  played: boolean;
}

export interface ResolvedRound {
  bracket: BracketKind;
  roundIndex: number;
  key: string;
  label: string;
  short: string;
  matches: ResolvedMatch[];
}

export interface GroupStanding {
  teamId: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  diff: number;
  points: number;
  qualified: boolean;
}

export interface GroupTable {
  groupIndex: number;
  letter: string;
  complete: boolean;
  standings: GroupStanding[];
}

export interface FinalStandings {
  champion: string | null;
  runnerUp: string | null;
  third: string | null;
  fourth: string | null;
  /** Semifinalistas quando não há disputa de 3º lugar. */
  semifinalists: string[];
  repechageChampion: string | null;
}

export interface ResolvedTournament {
  structure: {
    knockoutSize: number;
    groupCount: number;
    repechage: boolean;
  };
  groupRounds: ResolvedRound[];
  groupTables: GroupTable[];
  mainRounds: ResolvedRound[];
  repRounds: ResolvedRound[];
  playoffRound: ResolvedRound | null;
  thirdRound: ResolvedRound | null;
  standings: FinalStandings;
}

function slotPlaceholder(source: SlotSource, roundsByKey: Map<string, RoundDef>): string {
  switch (source.kind) {
    case "seed":
      return `Time ${source.index + 1}`;
    case "group":
      return `${source.position + 1}º do Grupo ${groupLetter(source.groupIndex)}`;
    case "winner":
    case "loser": {
      const round = roundsByKey.get(`${source.from.bracket}:${source.from.roundIndex}`);
      const prefix = source.kind === "winner" ? "Vencedor" : "Perdedor";
      if (!round) return `${prefix} da fase anterior`;
      const many = round.matches.length > 1;
      return many
        ? `${prefix} ${round.short} ${source.from.slot + 1}`
        : `${prefix} ${round.short}`;
    }
  }
}

export function resolveTournament(
  config: TournamentConfig,
  teams: TeamRow[],
  rows: MatchResultRow[],
): ResolvedTournament {
  const structure = buildStructure(config);
  const roundsByKey = new Map(structure.allRounds.map((r) => [r.key, r]));
  const rowByPosition = new Map<string, MatchResultRow>();
  for (const row of rows) {
    rowByPosition.set(`${row.bracket}:${row.roundIndex}:${row.slot}`, row);
  }
  const teamBySeed = new Map(teams.map((t) => [t.seed, t]));

  // ---- Fase de grupos: participantes vêm direto do sorteio (seeds) ----
  const groupTables: GroupTable[] = [];
  const groupMatchesByGroup = new Map<number, { m: MatchDef; row?: MatchResultRow }[]>();
  for (const round of structure.groupRounds) {
    for (const m of round.matches) {
      const list = groupMatchesByGroup.get(m.groupIndex!) ?? [];
      list.push({ m, row: rowByPosition.get(positionKey(m)) });
      groupMatchesByGroup.set(m.groupIndex!, list);
    }
  }

  for (let g = 0; g < structure.groupCount; g++) {
    const entries = groupMatchesByGroup.get(g) ?? [];
    const stats = new Map<string, GroupStanding>();
    const ensure = (teamId: string) => {
      let s = stats.get(teamId);
      if (!s) {
        s = {
          teamId,
          played: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          diff: 0,
          points: 0,
          qualified: false,
        };
        stats.set(teamId, s);
      }
      return s;
    };
    for (let p = 0; p < 4; p++) {
      const team = teamBySeed.get(g * 4 + p);
      if (team) ensure(team.id);
    }

    let complete = entries.length > 0;
    for (const { m, row } of entries) {
      const homeTeam = m.home.kind === "seed" ? teamBySeed.get(m.home.index) : undefined;
      const awayTeam = m.away.kind === "seed" ? teamBySeed.get(m.away.index) : undefined;
      const hs = row?.homeScore ?? null;
      const as = row?.awayScore ?? null;
      if (hs == null || as == null || !homeTeam || !awayTeam) {
        complete = false;
        continue;
      }
      const h = ensure(homeTeam.id);
      const a = ensure(awayTeam.id);
      h.played += 1;
      a.played += 1;
      h.goalsFor += hs;
      h.goalsAgainst += as;
      a.goalsFor += as;
      a.goalsAgainst += hs;
      if (hs > as) {
        h.wins += 1;
        h.points += 3;
        a.losses += 1;
      } else if (as > hs) {
        a.wins += 1;
        a.points += 3;
        h.losses += 1;
      } else {
        h.draws += 1;
        a.draws += 1;
        h.points += 1;
        a.points += 1;
      }
    }

    const nameOf = (id: string) => teams.find((t) => t.id === id)?.name ?? "";
    const standings = [...stats.values()]
      .map((s) => ({ ...s, diff: s.goalsFor - s.goalsAgainst }))
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.diff - a.diff ||
          b.goalsFor - a.goalsFor ||
          b.wins - a.wins ||
          nameOf(a.teamId).localeCompare(nameOf(b.teamId), "pt-BR"),
      )
      .map((s, i) => ({ ...s, qualified: complete && i < 2 }));

    groupTables.push({ groupIndex: g, letter: groupLetter(g), complete, standings });
  }

  // ---- Mata-mata: resolvido com memo, seguindo as dependências ----
  const memo = new Map<string, { home: ResolvedSlot; away: ResolvedSlot; winner: Side | null }>();
  const defByPosition = new Map<string, MatchDef>();
  for (const round of structure.allRounds) {
    for (const m of round.matches) defByPosition.set(positionKey(m), m);
  }

  const resolving = new Set<string>();

  function resolveMatch(position: MatchPosition): {
    home: ResolvedSlot;
    away: ResolvedSlot;
    winner: Side | null;
  } {
    const key = positionKey(position);
    const cached = memo.get(key);
    if (cached) return cached;
    const def = defByPosition.get(key);
    const empty = {
      home: { teamId: null, placeholder: "—" },
      away: { teamId: null, placeholder: "—" },
      winner: null,
    };
    if (!def || resolving.has(key)) return empty;
    resolving.add(key);
    const home = resolveSlot(def.home);
    const away = resolveSlot(def.away);
    const row = rowByPosition.get(key);
    let winner: Side | null = null;
    if (row && home.teamId && away.teamId) winner = matchOutcome(row);
    const result = { home, away, winner };
    resolving.delete(key);
    memo.set(key, result);
    return result;
  }

  function resolveSlot(source: SlotSource): ResolvedSlot {
    const placeholder = slotPlaceholder(source, roundsByKey);
    switch (source.kind) {
      case "seed": {
        const team = teamBySeed.get(source.index);
        return { teamId: team?.id ?? null, placeholder };
      }
      case "group": {
        const table = groupTables[source.groupIndex];
        if (!table || !table.complete) return { teamId: null, placeholder };
        return { teamId: table.standings[source.position]?.teamId ?? null, placeholder };
      }
      case "winner":
      case "loser": {
        const parent = resolveMatch(source.from);
        if (!parent.winner) return { teamId: null, placeholder };
        const side: Side =
          source.kind === "winner"
            ? parent.winner
            : parent.winner === "home"
              ? "away"
              : "home";
        return { teamId: parent[side].teamId, placeholder };
      }
    }
  }

  let counter = 0;
  const numberByPosition = new Map<string, number>();
  for (const round of [
    ...structure.groupRounds,
    ...structure.mainRounds,
    ...structure.repRounds,
    ...(structure.playoffRound ? [structure.playoffRound] : []),
    ...(structure.thirdRound ? [structure.thirdRound] : []),
  ]) {
    for (const m of round.matches) numberByPosition.set(positionKey(m), ++counter);
  }

  function resolveRound(round: RoundDef): ResolvedRound {
    return {
      bracket: round.bracket,
      roundIndex: round.roundIndex,
      key: round.key,
      label: round.label,
      short: round.short,
      matches: round.matches.map((def) => {
        const key = positionKey(def);
        const row = rowByPosition.get(key);
        const resolved = resolveMatch(def);
        const number = numberByPosition.get(key) ?? 0;
        const single = round.matches.length === 1;
        return {
          id: row?.id ?? key,
          bracket: def.bracket,
          roundIndex: def.roundIndex,
          slot: def.slot,
          number,
          label: single ? round.label : `${round.short} • Jogo ${def.slot + 1}`,
          roundLabel: round.label,
          roundShort: round.short,
          groupIndex: def.groupIndex,
          home: resolved.home,
          away: resolved.away,
          homeScore: row?.homeScore ?? null,
          awayScore: row?.awayScore ?? null,
          homeExtraScore: row?.homeExtraScore ?? null,
          awayExtraScore: row?.awayExtraScore ?? null,
          homePenalties: row?.homePenalties ?? null,
          awayPenalties: row?.awayPenalties ?? null,
          overrideWinner: row?.overrideWinner ?? null,
          overrideNote: row?.overrideNote ?? null,
          playedAt: row?.playedAt ?? null,
          venue: row?.venue ?? null,
          winner: resolved.winner,
          played: row ? hasScore(row) : false,
        };
      }),
    };
  }

  const groupRounds = structure.groupRounds.map(resolveRound);
  const mainRounds = structure.mainRounds.map(resolveRound);
  const repRounds = structure.repRounds.map(resolveRound);
  const playoffRound = structure.playoffRound ? resolveRound(structure.playoffRound) : null;
  const thirdRound = structure.thirdRound ? resolveRound(structure.thirdRound) : null;

  const finalMatch = mainRounds.at(-1)?.matches[0] ?? null;
  const semiMatches = mainRounds.at(-2)?.matches ?? [];
  const thirdMatch = thirdRound?.matches[0] ?? null;
  const repFinal = repRounds.at(-1)?.matches[0] ?? null;

  const sideTeam = (m: ResolvedMatch | null, side: Side | null) =>
    m && side ? m[side].teamId : null;
  const other = (side: Side | null): Side | null =>
    side === "home" ? "away" : side === "away" ? "home" : null;

  const semifinalists = semiMatches
    .map((m) => sideTeam(m, other(m.winner)))
    .filter((id): id is string => Boolean(id));

  const standings: FinalStandings = {
    champion: sideTeam(finalMatch, finalMatch?.winner ?? null),
    runnerUp: sideTeam(finalMatch, other(finalMatch?.winner ?? null)),
    third: thirdMatch ? sideTeam(thirdMatch, thirdMatch.winner) : null,
    fourth: thirdMatch ? sideTeam(thirdMatch, other(thirdMatch.winner)) : null,
    semifinalists,
    repechageChampion: sideTeam(repFinal, repFinal?.winner ?? null),
  };

  return {
    structure: {
      knockoutSize: structure.knockoutSize,
      groupCount: structure.groupCount,
      repechage: structure.repechage,
    },
    groupRounds,
    groupTables,
    mainRounds,
    repRounds,
    playoffRound,
    thirdRound,
    standings,
  };
}
