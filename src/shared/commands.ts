import type { AvatarId } from "./avatars";
import type { EmoteId } from "./emotes";
import type { Push } from "./game";

export type EntryCommand =
  | { action: "create" | "match"; name?: string; avatar?: AvatarId; web?: boolean }
  | {
      action: "join";
      name?: string;
      avatar?: AvatarId;
      web?: boolean;
      matchmaking?: boolean;
      resume?: boolean;
    };
export type LobbyOption = "startingLives" | "turnSeconds";
export type TableCommand =
  | { action: "rename"; name: string }
  | { action: "settings"; option: LobbyOption; value: number }
  | { action: "start" }
  | { action: "addBot"; seat?: number }
  | { action: "kick"; playerId: string }
  | { action: "bid"; bid: number }
  | { action: "play"; card: number; mode?: "high" | "low" }
  | { action: "emote"; emote: EmoteId }
  | { action: "chat"; text: string }
  | { action: "rematch" }
  | { action: "notify"; push: Push }
  | { action: "leave" };
export type Command = (EntryCommand | TableCommand) & { commandId: string; code?: string };

export function isEntryCommand(input: EntryCommand | TableCommand): input is EntryCommand {
  return input.action === "create" || input.action === "match" || input.action === "join";
}
export function isTableCommand(input: EntryCommand | TableCommand): input is TableCommand {
  return !isEntryCommand(input);
}
