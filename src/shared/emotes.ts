import { findPlayer } from "./game";
import { GameError } from "./game-error";
import type { Game } from "./game";

export const PHRASES = ["wellPlayed", "goodGame", "goodLuck", "thanks", "oops", "wow"] as const;
export const PICTURES = ["chicken", "perso", "goblin", "princess", "laughingGoblin"] as const;
export const EMOTES = [...PHRASES, ...PICTURES];
export type Phrase = (typeof PHRASES)[number];
export type EmoteId = (typeof EMOTES)[number];
export type Emote = { id: EmoteId; sentAt: number };

export function isPhrase(id: EmoteId): id is Phrase {
  return PHRASES.some((phrase) => phrase === id);
}

export function emoteMs(id: EmoteId): number {
  return isPhrase(id) ? 2200 : 1560;
}

export function emoteWaitMs(id: EmoteId): number {
  return isPhrase(id) ? 1000 : emoteMs(id);
}

export function sendEmote(game: Game, id: string, emote: EmoteId, now: number) {
  const sender = findPlayer(game, id) ?? game.spectators?.find((spectator) => spectator.id === id);
  if (!sender) throw new GameError("joinFirst");
  if (game.phase === "lobby" || game.phase === "finished") throw new GameError("emotesPlayOnly");
  if (sender.emote && now - sender.emote.sentAt < emoteWaitMs(sender.emote.id))
    throw new GameError("emoteCooldown");
  sender.emote = { id: emote, sentAt: now };
}
