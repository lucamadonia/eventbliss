import type { ControllerPartyData } from "@/games/party/controller-api";
import {
  controllerAvailabilityContext,
  controllerGameAvailability,
} from "@/games/party/party-availability";
import { MAX_PARTY_PLAYERS } from "@/games/party/session-schema";
import { visibleGames } from "@/lib/app-switches";
import { buildSetlistCatalog, FREE_SETLIST_LIMIT } from "./setlist";

export const partyMoods = [
  "laugh",
  "quiz",
  "social",
  "compete",
  "family",
  "surprise",
] as const;
export type PartyMood = (typeof partyMoods)[number];

// Order is editorial. Never fill unused time with a game outside the requested mood.
const picks: Record<PartyMood, string[]> = {
  laugh: [
    "headup",
    "pantomime",
    "bomb",
    "schnellzeichner",
    "category",
    "taboo",
    "story-builder",
    "wer-bin-ich",
    "emoji-raten",
    "this-or-that",
  ],
  quiz: [
    "fake-or-fact",
    "emoji-raten",
    "closeenough",
    "wo-ist-was",
    "ohrwurm",
    "split-quiz",
    "geteilt-gequizzt",
    "hitbuzzer",
    "pixeljagd",
    "category",
  ],
  social: [
    "this-or-that",
    "wer-bin-ich",
    "story-builder",
    "geteilt-gequizzt",
    "hochstapler",
    "pantomime",
    "split-quiz",
    "category",
    "headup",
  ],
  compete: [
    "bomb",
    "pixeljagd",
    "category",
    "drueck-das-wort",
    "closeenough",
    "taboo",
    "hitbuzzer",
    "schnellzeichner",
    "fake-or-fact",
    "wo-ist-was",
  ],
  family: [
    "pantomime",
    "emoji-raten",
    "schnellzeichner",
    "wo-ist-was",
    "category",
    "pixeljagd",
    "story-builder",
    "headup",
    "wer-bin-ich",
  ],
  surprise: [
    "this-or-that",
    "bomb",
    "pantomime",
    "emoji-raten",
    "headup",
    "category",
    "wo-ist-was",
    "closeenough",
    "fake-or-fact",
    "schnellzeichner",
    "ohrwurm",
    "pixeljagd",
    "story-builder",
    "taboo",
  ],
};
// A team takes a turn together. No secret roles, individual dares or device races.
const teamGames = new Set([
  "this-or-that",
  "category",
  "emoji-raten",
  "fake-or-fact",
  "wo-ist-was",
  "closeenough",
  "story-builder",
  "schnellzeichner",
  "pantomime",
]);

export function livePartySize(data: ControllerPartyData) {
  const ctx = controllerAvailabilityContext(data);
  return ctx.phonePlayers + ctx.guestPlayers + Number(ctx.hostPlays);
}

export interface PlanRequest {
  people: number;
  mood: PartyMood;
  minutes: number;
  premium: boolean;
  hidden: ReadonlySet<string>;
  room?: ControllerPartyData;
  offset?: number;
}

export function smartPlan({
  people,
  mood,
  minutes,
  premium,
  hidden,
  room,
  offset = 0,
}: PlanRequest) {
  // A connected roster is authoritative, including guests who share a phone.
  const count = room ? livePartySize(room) : people;
  const teams = !room && count > MAX_PARTY_PLAYERS;
  const seats = teams
    ? Math.min(MAX_PARTY_PLAYERS, Math.ceil(count / 3))
    : count;
  const isPremium = room ? room.party.premium : premium;
  const limit = isPremium ? 30 : FREE_SETLIST_LIMIT;
  const catalog = buildSetlistCatalog({
    isPremium,
    premiumUnknown: false,
    playerCount: seats,
  });
  const eligible = visibleGames(catalog, hidden).filter((game) => {
    if (
      !Number.isInteger(count) ||
      count < 2 ||
      !Number.isFinite(minutes) ||
      (teams && !teamGames.has(game.id))
    )
      return false;
    if (room) {
      const fit = controllerGameAvailability(game.id, room);
      return fit.startable && fit.sittingOut === 0;
    }
    return !game.locked && game.availability.startable;
  });
  const ordered = picks[mood].flatMap((id) =>
    eligible.filter((game) => game.id === id && game.minutes <= minutes)
  );
  const start = offset % (ordered.length || 1);
  const games: typeof catalog = [];
  let duration = 0;
  // Sum exact half minutes before rounding for display. A long first choice
  // must not hide a shorter game which still fits at the end.
  for (const game of [...ordered.slice(start), ...ordered.slice(0, start)]) {
    if (games.length === limit) break;
    if (duration + game.minutes > minutes) continue;
    games.push(game);
    duration += game.minutes;
  }
  return {
    count,
    teams,
    seats,
    games,
    duration: Math.ceil(duration),
    alternatives: ordered.length > 1,
    limit,
  };
}
