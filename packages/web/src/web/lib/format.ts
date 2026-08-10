export interface TeamLike {
  id: string;
  name: string;
  shortName: string | null;
  color: string;
  logoKey: string | null;
  seed: number;
}

/** Escudos são servidos same-origin para o export em PNG/PDF funcionar. */
export function logoUrl(logoKey: string | null | undefined) {
  if (!logoKey) return null;
  return `/api/files/${logoKey.split("/").map(encodeURIComponent).join("/")}`;
}

export function initialsOf(team: TeamLike | undefined) {
  if (!team) return "?";
  if (team.shortName) return team.shortName.slice(0, 3).toUpperCase();
  const parts = team.name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  return parts
    .slice(0, 3)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

export function teamMapOf(teams: TeamLike[]) {
  return new Map(teams.map((t) => [t.id, t]));
}

const DATE_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatMatchDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return DATE_FORMAT.format(date);
}

const FULL_DATE = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export function formatDay(value: Date | string | number) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return FULL_DATE.format(date);
}

export function pluralize(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}
