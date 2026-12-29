import type { Game, Push } from "../shared/game";

const TEXT = {
  en: {
    title: "Quick, back to the table",
    body: "You're back with one life. Next round starts in seconds.",
  },
  it: {
    title: "Torna subito al tavolo",
    body: "Hai di nuovo una vita, il round parte tra pochi secondi.",
  },
};
const TTL_SECONDS = 60;

export function parsePush(value: unknown): Push | undefined {
  if (!value || typeof value !== "object") return;
  const { token, locale } = value as Record<string, unknown>;
  if (typeof token !== "string" || !/^ExponentPushToken\[[\w-]{1,100}\]$/.test(token)) return;
  if (locale !== "en" && locale !== "it") return;
  return { token, locale };
}

export async function announceComeback(game: Game) {
  const messages = game.players.flatMap(({ push, lives }) =>
    push && lives
      ? {
          to: push.token,
          ...TEXT[push.locale],
          data: { table: game.code },
          sound: "default",
          priority: "high",
          channelId: "table",
          ttl: TTL_SECONDS,
        }
      : [],
  );
  if (!messages.length) return;
  try {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    const { data } = await response.json<{
      data?: { status: string; details?: { error?: string } }[];
    }>();
    const failed = data?.filter((ticket) => ticket.status !== "ok");
    if (!data || failed?.length)
      console.error("Comeback notification rejected", response.status, failed);
  } catch (error) {
    console.error("Comeback notification failed", error);
  }
}
