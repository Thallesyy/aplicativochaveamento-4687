import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

export * from "./auth-schema";

/**
 * Torneio. A estrutura das rodadas NUNCA é salva como ponteiros entre partidas —
 * ela é derivada da configuração pelo engine em src/api/lib/bracket.ts.
 */
export const tournaments = sqliteTable(
  "tournaments",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    ownerId: text("owner_id").notNull(),
    name: text("name").notNull(),
    /** Total de times inscritos: 8, 16, 32 ou 64. */
    teamCount: integer("team_count").notNull(),
    /** Fase de grupos (grupos de 4, dois classificados por grupo). */
    hasGroups: integer("has_groups", { mode: "boolean" }).notNull().default(false),
    /** Chave de repescagem para os eliminados na 1ª rodada do mata-mata. */
    hasRepechage: integer("has_repechage", { mode: "boolean" }).notNull().default(false),
    /** Disputa de 3º lugar. */
    hasThirdPlace: integer("has_third_place", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("tournaments_owner_idx").on(table.ownerId)],
);

export const teams = sqliteTable(
  "teams",
  {
    id: text("id").primaryKey(),
    tournamentId: text("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Sigla de 3 letras exibida em telas pequenas. */
    shortName: text("short_name"),
    color: text("color").notNull().default("#22D3EE"),
    /** Chave do escudo no storage (Tigris) — servida por /api/assets/:key. */
    logoKey: text("logo_key"),
    /** Posição na ordem de entrada: grupos ou 1ª rodada do mata-mata. */
    seed: integer("seed").notNull(),
  },
  (table) => [index("teams_tournament_idx").on(table.tournamentId)],
);

/**
 * Partida. Guarda apenas resultado e metadados; os participantes das rodadas
 * seguintes são recalculados a cada leitura (nunca existe link quebrado).
 *
 * bracket: "group" | "main" | "rep" | "playoff" | "third"
 * roundIndex: índice da rodada dentro do bracket (0 = primeira)
 * slot: índice da partida dentro da rodada
 */
export const matches = sqliteTable(
  "matches",
  {
    id: text("id").primaryKey(),
    tournamentId: text("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    bracket: text("bracket").notNull(),
    roundIndex: integer("round_index").notNull(),
    slot: integer("slot").notNull(),
    /** Só usado na fase de grupos (participantes fixos no sorteio). */
    homeTeamId: text("home_team_id"),
    awayTeamId: text("away_team_id"),
    /** Grupo (0 = A, 1 = B, ...) nas partidas de fase de grupos. */
    groupIndex: integer("group_index"),
    homeScore: integer("home_score"),
    awayScore: integer("away_score"),
    homeExtraScore: integer("home_extra_score"),
    awayExtraScore: integer("away_extra_score"),
    homePenalties: integer("home_penalties"),
    awayPenalties: integer("away_penalties"),
    /** Decisão manual: "home" | "away" (W.O., desclassificação etc.). */
    overrideWinner: text("override_winner"),
    overrideNote: text("override_note"),
    /** Data/hora em texto ISO local (YYYY-MM-DDTHH:mm), opcional. */
    playedAt: text("played_at"),
    venue: text("venue"),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("matches_tournament_idx").on(table.tournamentId),
    uniqueIndex("matches_position_idx").on(
      table.tournamentId,
      table.bracket,
      table.roundIndex,
      table.slot,
    ),
  ],
);
