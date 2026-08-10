import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { db } from "../database";
import * as schema from "../database/schema";
import { authed, withUser } from "../middleware/auth";
import {
  TEAM_COUNTS,
  buildStructure,
  canUseRepechage,
  hasScore,
  positionKey,
  resolveTournament,
  structurePositions,
  type TournamentConfig,
} from "../lib/bracket";

const teamInput = z.object({
  name: z.string().trim().min(1).max(40),
  shortName: z.string().trim().max(5).nullable().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  logoKey: z.string().max(300).nullable().optional(),
});

const configInput = z.object({
  name: z.string().trim().min(1).max(80),
  teamCount: z.union([z.literal(8), z.literal(16), z.literal(32), z.literal(64)]),
  hasGroups: z.boolean(),
  hasRepechage: z.boolean(),
  hasThirdPlace: z.boolean(),
});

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

/** Remove marcas de acento (U+0300..U+036F) sem depender de regex unicode. */
function stripDiacritics(value: string) {
  return [...value.normalize("NFD")]
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code < 0x0300 || code > 0x036f;
    })
    .join("");
}

function slugify(value: string) {
  return (
    stripDiacritics(value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32) || "torneio"
  );
}

function randomSuffix() {
  return Math.random().toString(36).slice(2, 8);
}

function configOf(row: typeof schema.tournaments.$inferSelect): TournamentConfig {
  return {
    teamCount: row.teamCount,
    hasGroups: row.hasGroups,
    hasRepechage: row.hasRepechage,
    hasThirdPlace: row.hasThirdPlace,
  };
}

/** Cria as linhas de partida que faltam e apaga as que não existem mais na estrutura. */
async function syncMatches(tournamentId: string, config: TournamentConfig) {
  const wanted = structurePositions(config);
  const existing = await db
    .select()
    .from(schema.matches)
    .where(eq(schema.matches.tournamentId, tournamentId));
  const existingKeys = new Set(
    existing.map((m) => `${m.bracket}:${m.roundIndex}:${m.slot}`),
  );
  const wantedKeys = new Set(wanted.map(positionKey));

  const toInsert = wanted
    .filter((m) => !existingKeys.has(positionKey(m)))
    .map((m) => ({
      id: crypto.randomUUID(),
      tournamentId,
      bracket: m.bracket,
      roundIndex: m.roundIndex,
      slot: m.slot,
      groupIndex: m.groupIndex,
    }));
  if (toInsert.length) await db.insert(schema.matches).values(toInsert);

  const toDelete = existing.filter(
    (m) => !wantedKeys.has(`${m.bracket}:${m.roundIndex}:${m.slot}`),
  );
  for (const m of toDelete) {
    await db.delete(schema.matches).where(eq(schema.matches.id, m.id));
  }
}

async function loadOwned(slugOrId: { slug?: string; id?: string }, userId: string) {
  const [row] = slugOrId.id
    ? await db.select().from(schema.tournaments).where(eq(schema.tournaments.id, slugOrId.id))
    : await db
        .select()
        .from(schema.tournaments)
        .where(eq(schema.tournaments.slug, slugOrId.slug!));
  if (!row) throw new ORPCError("NOT_FOUND", { message: "Torneio não encontrado." });
  if (row.ownerId !== userId) {
    throw new ORPCError("FORBIDDEN", { message: "Somente o criador pode editar este torneio." });
  }
  return row;
}

function touch(tournamentId: string) {
  return db
    .update(schema.tournaments)
    .set({ updatedAt: new Date() })
    .where(eq(schema.tournaments.id, tournamentId));
}

const scorePatch = z.object({
  matchId: z.string(),
  homeScore: z.number().int().min(0).max(999).nullable(),
  awayScore: z.number().int().min(0).max(999).nullable(),
  homeExtraScore: z.number().int().min(0).max(999).nullable(),
  awayExtraScore: z.number().int().min(0).max(999).nullable(),
  homePenalties: z.number().int().min(0).max(99).nullable(),
  awayPenalties: z.number().int().min(0).max(99).nullable(),
  overrideWinner: z.enum(["home", "away"]).nullable(),
  overrideNote: z.string().trim().max(120).nullable(),
  playedAt: z.string().max(30).nullable(),
  venue: z.string().trim().max(80).nullable(),
});

export const tournaments = {
  /** Torneios do usuário logado. */
  list: authed.handler(async ({ context }) => {
    const rows = await db
      .select()
      .from(schema.tournaments)
      .where(eq(schema.tournaments.ownerId, context.user.id))
      .orderBy(desc(schema.tournaments.updatedAt));

    return Promise.all(
      rows.map(async (row) => {
        const config = configOf(row);
        const teams = await db
          .select()
          .from(schema.teams)
          .where(eq(schema.teams.tournamentId, row.id));
        const matches = await db
          .select()
          .from(schema.matches)
          .where(eq(schema.matches.tournamentId, row.id));
        const resolved = resolveTournament(config, teams, matches);
        const championId = resolved.standings.champion;
        const played = matches.filter(hasScore).length;
        return {
          id: row.id,
          slug: row.slug,
          name: row.name,
          teamCount: row.teamCount,
          hasGroups: row.hasGroups,
          hasRepechage: row.hasRepechage,
          hasThirdPlace: row.hasThirdPlace,
          updatedAt: row.updatedAt,
          champion: championId ? (teams.find((t) => t.id === championId)?.name ?? null) : null,
          playedCount: played,
          totalCount: matches.length,
        };
      }),
    );
  }),

  /** Leitura pública (link compartilhável). `canEdit` indica se é o dono. */
  get: withUser
    .input(z.object({ slug: z.string().min(1) }))
    .handler(async ({ input, context }) => {
      const [row] = await db
        .select()
        .from(schema.tournaments)
        .where(eq(schema.tournaments.slug, input.slug));
      if (!row) throw new ORPCError("NOT_FOUND", { message: "Torneio não encontrado." });

      const config = configOf(row);
      const teams = await db
        .select()
        .from(schema.teams)
        .where(eq(schema.teams.tournamentId, row.id));
      const matches = await db
        .select()
        .from(schema.matches)
        .where(eq(schema.matches.tournamentId, row.id));

      return {
        tournament: {
          id: row.id,
          slug: row.slug,
          name: row.name,
          teamCount: row.teamCount,
          hasGroups: row.hasGroups,
          hasRepechage: row.hasRepechage,
          hasThirdPlace: row.hasThirdPlace,
          canUseRepechage: canUseRepechage(config),
          updatedAt: row.updatedAt,
        },
        canEdit: context.user?.id === row.ownerId,
        teams: teams.sort((a, b) => a.seed - b.seed),
        bracket: resolveTournament(config, teams, matches),
      };
    }),

  create: authed
    .input(configInput.extend({ teams: z.array(teamInput).min(8).max(64) }))
    .handler(async ({ input, context }) => {
      if (input.teams.length !== input.teamCount) {
        throw new ORPCError("BAD_REQUEST", {
          message: `Informe exatamente ${input.teamCount} times.`,
        });
      }
      const config: TournamentConfig = {
        teamCount: input.teamCount,
        hasGroups: input.hasGroups,
        hasRepechage: input.hasRepechage && canUseRepechage(input),
        hasThirdPlace: input.hasThirdPlace,
      };

      const id = crypto.randomUUID();
      const slug = `${slugify(input.name)}-${randomSuffix()}`;
      await db.insert(schema.tournaments).values({
        id,
        slug,
        ownerId: context.user.id,
        name: input.name,
        teamCount: config.teamCount,
        hasGroups: config.hasGroups,
        hasRepechage: config.hasRepechage,
        hasThirdPlace: config.hasThirdPlace,
      });

      await db.insert(schema.teams).values(
        input.teams.map((team, index) => ({
          id: crypto.randomUUID(),
          tournamentId: id,
          name: team.name,
          shortName: team.shortName?.toUpperCase() || null,
          color: team.color ?? PALETTE[index % PALETTE.length],
          logoKey: team.logoKey ?? null,
          seed: index,
        })),
      );

      await syncMatches(id, config);
      return { id, slug };
    }),

  /** Nome, repescagem e disputa de 3º lugar podem mudar depois da criação. */
  updateSettings: authed
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1).max(80).optional(),
        hasRepechage: z.boolean().optional(),
        hasThirdPlace: z.boolean().optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const row = await loadOwned({ id: input.id }, context.user.id);
      const config: TournamentConfig = {
        ...configOf(row),
        hasRepechage:
          input.hasRepechage === undefined
            ? row.hasRepechage
            : input.hasRepechage && canUseRepechage(configOf(row)),
        hasThirdPlace: input.hasThirdPlace ?? row.hasThirdPlace,
      };
      await db
        .update(schema.tournaments)
        .set({
          name: input.name ?? row.name,
          hasRepechage: config.hasRepechage,
          hasThirdPlace: config.hasThirdPlace,
          updatedAt: new Date(),
        })
        .where(eq(schema.tournaments.id, row.id));
      await syncMatches(row.id, config);
      return { ok: true };
    }),

  /** Salva placar, prorrogação, pênaltis, decisão manual, data e local. */
  updateMatch: authed
    .input(scorePatch.extend({ tournamentId: z.string() }))
    .handler(async ({ input, context }) => {
      const row = await loadOwned({ id: input.tournamentId }, context.user.id);
      const [match] = await db
        .select()
        .from(schema.matches)
        .where(and(eq(schema.matches.id, input.matchId), eq(schema.matches.tournamentId, row.id)));
      if (!match) throw new ORPCError("NOT_FOUND", { message: "Partida não encontrada." });

      await db
        .update(schema.matches)
        .set({
          homeScore: input.homeScore,
          awayScore: input.awayScore,
          homeExtraScore: input.homeExtraScore,
          awayExtraScore: input.awayExtraScore,
          homePenalties: input.homePenalties,
          awayPenalties: input.awayPenalties,
          overrideWinner: input.overrideWinner,
          overrideNote: input.overrideNote,
          playedAt: input.playedAt,
          venue: input.venue,
          updatedAt: new Date(),
        })
        .where(eq(schema.matches.id, match.id));
      await touch(row.id);
      return { ok: true };
    }),

  /** Limpa uma partida. */
  resetMatch: authed
    .input(z.object({ tournamentId: z.string(), matchId: z.string() }))
    .handler(async ({ input, context }) => {
      const row = await loadOwned({ id: input.tournamentId }, context.user.id);
      await db
        .update(schema.matches)
        .set({
          homeScore: null,
          awayScore: null,
          homeExtraScore: null,
          awayExtraScore: null,
          homePenalties: null,
          awayPenalties: null,
          overrideWinner: null,
          overrideNote: null,
          updatedAt: new Date(),
        })
        .where(and(eq(schema.matches.id, input.matchId), eq(schema.matches.tournamentId, row.id)));
      await touch(row.id);
      return { ok: true };
    }),

  /** Limpa todos os resultados (mantém times e configuração). */
  resetAll: authed
    .input(z.object({ tournamentId: z.string() }))
    .handler(async ({ input, context }) => {
      const row = await loadOwned({ id: input.tournamentId }, context.user.id);
      await db
        .update(schema.matches)
        .set({
          homeScore: null,
          awayScore: null,
          homeExtraScore: null,
          awayExtraScore: null,
          homePenalties: null,
          awayPenalties: null,
          overrideWinner: null,
          overrideNote: null,
          updatedAt: new Date(),
        })
        .where(eq(schema.matches.tournamentId, row.id));
      await touch(row.id);
      return { ok: true };
    }),

  /** Renomeia/recolore times e altera a ordem (seed) na chave. */
  updateTeams: authed
    .input(
      z.object({
        tournamentId: z.string(),
        teams: z.array(
          z.object({
            id: z.string(),
            name: z.string().trim().min(1).max(40),
            shortName: z.string().trim().max(5).nullable(),
            color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
            logoKey: z.string().max(300).nullable(),
            seed: z.number().int().min(0).max(63),
          }),
        ),
      }),
    )
    .handler(async ({ input, context }) => {
      const row = await loadOwned({ id: input.tournamentId }, context.user.id);
      for (const team of input.teams) {
        await db
          .update(schema.teams)
          .set({
            name: team.name,
            shortName: team.shortName?.toUpperCase() || null,
            color: team.color,
            logoKey: team.logoKey,
            seed: team.seed,
          })
          .where(and(eq(schema.teams.id, team.id), eq(schema.teams.tournamentId, row.id)));
      }
      await touch(row.id);
      return { ok: true };
    }),

  /** Sorteia a ordem dos times na chave. */
  shuffleTeams: authed
    .input(z.object({ tournamentId: z.string() }))
    .handler(async ({ input, context }) => {
      const row = await loadOwned({ id: input.tournamentId }, context.user.id);
      const teams = await db
        .select()
        .from(schema.teams)
        .where(eq(schema.teams.tournamentId, row.id));
      const seeds = teams.map((_, i) => i);
      for (let i = seeds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [seeds[i], seeds[j]] = [seeds[j], seeds[i]];
      }
      for (let i = 0; i < teams.length; i++) {
        await db
          .update(schema.teams)
          .set({ seed: seeds[i] })
          .where(eq(schema.teams.id, teams[i].id));
      }
      await touch(row.id);
      return { ok: true };
    }),

  remove: authed.input(z.object({ id: z.string() })).handler(async ({ input, context }) => {
    const row = await loadOwned({ id: input.id }, context.user.id);
    await db.delete(schema.matches).where(eq(schema.matches.tournamentId, row.id));
    await db.delete(schema.teams).where(eq(schema.teams.tournamentId, row.id));
    await db.delete(schema.tournaments).where(eq(schema.tournaments.id, row.id));
    return { ok: true };
  }),

  /** Prévia da estrutura antes de criar (usada no wizard). */
  preview: withUser.input(configInput.omit({ name: true })).handler(({ input }) => {
    const config: TournamentConfig = {
      teamCount: input.teamCount,
      hasGroups: input.hasGroups,
      hasRepechage: input.hasRepechage && canUseRepechage(input),
      hasThirdPlace: input.hasThirdPlace,
    };
    const structure = buildStructure(config);
    return {
      knockoutSize: structure.knockoutSize,
      groupCount: structure.groupCount,
      repechage: structure.repechage,
      canUseRepechage: canUseRepechage(config),
      rounds: structure.allRounds.map((r) => ({
        key: r.key,
        label: r.label,
        matches: r.matches.length,
      })),
      totalMatches: structure.allRounds.reduce((sum, r) => sum + r.matches.length, 0),
    };
  }),

  teamCounts: withUser.handler(() => TEAM_COUNTS),
};
