import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";

export type TournamentDetail = Awaited<
  ReturnType<typeof import("../lib/api").client.tournaments.get>
>;
export type ResolvedBracket = TournamentDetail["bracket"];
export type ResolvedRound = ResolvedBracket["mainRounds"][number];
export type ResolvedMatch = ResolvedRound["matches"][number];
export type GroupTable = ResolvedBracket["groupTables"][number];

export function useMyTournaments(enabled: boolean) {
  return useQuery(orpc.tournaments.list.queryOptions({ enabled }));
}

export function useTournament(slug: string) {
  return useQuery(
    orpc.tournaments.get.queryOptions({ input: { slug }, staleTime: 5_000, retry: false }),
  );
}

function useDetailKey(slug: string) {
  return orpc.tournaments.get.queryOptions({ input: { slug } }).queryKey;
}

export function useCreateTournament() {
  const queryClient = useQueryClient();
  return useMutation(
    orpc.tournaments.create.mutationOptions({
      onSuccess: () => queryClient.invalidateQueries({ queryKey: orpc.tournaments.key() }),
    }),
  );
}

export function usePreview(input: {
  teamCount: 8 | 16 | 32 | 64;
  hasGroups: boolean;
  hasRepechage: boolean;
  hasThirdPlace: boolean;
}) {
  return useQuery(orpc.tournaments.preview.queryOptions({ input, staleTime: Infinity }));
}

/** Salvar placar com atualização otimista da própria partida. */
export function useUpdateMatch(slug: string) {
  const queryClient = useQueryClient();
  const key = useDetailKey(slug);
  return useMutation(
    orpc.tournaments.updateMatch.mutationOptions({
      onMutate: async (input) => {
        await queryClient.cancelQueries({ queryKey: key });
        const prev = queryClient.getQueryData(key);
        queryClient.setQueryData(key, (old: unknown) => patchMatch(old, input));
        return { prev };
      },
      onError: (_e, _v, ctx) =>
        queryClient.setQueryData(key, (ctx as { prev?: unknown } | undefined)?.prev),
      onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    }),
  );
}

export function useResetMatch(slug: string) {
  const queryClient = useQueryClient();
  const key = useDetailKey(slug);
  return useMutation(
    orpc.tournaments.resetMatch.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    }),
  );
}

export function useResetAll(slug: string) {
  const queryClient = useQueryClient();
  const key = useDetailKey(slug);
  return useMutation(
    orpc.tournaments.resetAll.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    }),
  );
}

export function useUpdateTeams(slug: string) {
  const queryClient = useQueryClient();
  const key = useDetailKey(slug);
  return useMutation(
    orpc.tournaments.updateTeams.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    }),
  );
}

export function useShuffleTeams(slug: string) {
  const queryClient = useQueryClient();
  const key = useDetailKey(slug);
  return useMutation(
    orpc.tournaments.shuffleTeams.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    }),
  );
}

export function useUpdateSettings(slug: string) {
  const queryClient = useQueryClient();
  const key = useDetailKey(slug);
  return useMutation(
    orpc.tournaments.updateSettings.mutationOptions({
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: key });
        queryClient.invalidateQueries({ queryKey: orpc.tournaments.list.key() });
      },
    }),
  );
}

export function useRemoveTournament() {
  const queryClient = useQueryClient();
  return useMutation(
    orpc.tournaments.remove.mutationOptions({
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: orpc.tournaments.list.key() }),
    }),
  );
}

/** Aplica o placar recém-salvo no cache para o card reagir na hora. */
function patchMatch(old: unknown, input: Record<string, unknown>) {
  const data = old as TournamentDetail | undefined;
  if (!data) return old;
  const apply = (round: ResolvedRound | null) =>
    round
      ? {
          ...round,
          matches: round.matches.map((m) =>
            m.id === input.matchId ? { ...m, ...(input as Partial<ResolvedMatch>) } : m,
          ),
        }
      : round;
  return {
    ...data,
    bracket: {
      ...data.bracket,
      groupRounds: data.bracket.groupRounds.map((r) => apply(r)!),
      mainRounds: data.bracket.mainRounds.map((r) => apply(r)!),
      repRounds: data.bracket.repRounds.map((r) => apply(r)!),
      playoffRound: apply(data.bracket.playoffRound),
      thirdRound: apply(data.bracket.thirdRound),
    },
  };
}
