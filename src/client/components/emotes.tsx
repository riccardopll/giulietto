import { useEffect, useState, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { Smile } from "lucide-react";
import {
  emoteMs,
  emoteWaitMs,
  isPhrase,
  PHRASES,
  PICTURES,
  type Emote,
  type EmoteId,
  type Phrase,
} from "../../shared/emotes";
import type { GameView } from "../../shared/game";
import { Button } from "@ui/button";
import { Bubble, MenuBubble, PhraseBubble, SideBubble, type Side } from "./bubble";
import { AnimatedWebp, preloadWebp } from "./animated-webp";
import { t } from "../i18n";
import { cn } from "../utils";

export function useRecent(emote: Emote | undefined, serverTime: number, length = emoteMs) {
  const [expired, setExpired] = useState<number>();
  const sentAt = emote?.sentAt;
  const remaining = emote ? length(emote.id) - (serverTime - emote.sentAt) : 0;
  useEffect(() => {
    if (sentAt === undefined || remaining <= 0) return;
    const timer = setTimeout(() => setExpired(sentAt), remaining);
    return () => clearTimeout(timer);
  }, [sentAt, remaining]);
  return sentAt !== undefined && expired !== sentAt && remaining > 0;
}

const ART: Record<Exclude<EmoteId, Phrase>, { size: string; bust?: boolean }> = {
  chicken: { size: "h-[78.5px] w-[51.5px]", bust: true },
  perso: { size: "h-[86px] w-[108px]" },
  goblin: { size: "h-[53.7px] w-[76px]", bust: true },
  princess: { size: "h-[58.4px] w-[45.9px]", bust: true },
  laughingGoblin: { size: "h-[54.2px] w-[48.5px]", bust: true },
};

function EmoteArt({ id, animated = false }: { id: EmoteId; animated?: boolean }) {
  if (isPhrase(id)) return t.emotes.names[id];
  const { size, bust } = ART[id];
  const still = `/emotes/${id}-still.webp`;
  return (
    <span className={cn("absolute inset-0", bust && "[clip-path:inset(-40px_-40px_2.5px)]")}>
      <span
        className={cn(
          "absolute left-1/2 -translate-x-1/2",
          bust ? "bottom-0" : "top-[21.5px] -translate-y-1/2",
          size,
        )}
      >
        {animated ? (
          <AnimatedWebp src={`/emotes/${id}.webp`} poster={still} />
        ) : (
          <img src={still} alt="" className="size-full object-contain" draggable={false} />
        )}
      </span>
    </span>
  );
}

export function EmoteBubble({
  emote,
  serverTime,
  name,
}: {
  emote?: Emote;
  serverTime: number;
  name: string;
}) {
  const visible = useRecent(emote, serverTime);
  if (!emote || !visible) return null;
  return (
    <Bubble
      key={emote.sentAt}
      label={t.emotes.sent(name, t.emotes.names[emote.id])}
      ms={emoteMs(emote.id)}
      phrase={isPhrase(emote.id)}
    >
      <EmoteArt id={emote.id} animated />
    </Bubble>
  );
}

function SideReaction({
  emote,
  serverTime,
  name,
}: {
  emote: Emote;
  serverTime: number;
  name: string;
}) {
  const visible = useRecent(emote, serverTime);
  if (!visible) return null;
  return (
    <SideBubble
      label={t.emotes.sent(name, t.emotes.names[emote.id])}
      ms={emoteMs(emote.id)}
      phrase={isPhrase(emote.id)}
      {...placement(emote)}
    >
      <EmoteArt id={emote.id} animated />
    </SideBubble>
  );
}

function placement(emote: Emote): { side: Side; top: number } {
  return {
    side: emote.sentAt % 2 ? "right" : "left",
    top: 4 + (Math.floor(emote.sentAt / 2) % 82),
  };
}

export function ReactionRail({ game }: { game: GameView }) {
  const reactions = [
    ...(game.spectators ?? []),
    ...game.players.filter((player) => player.lives <= 0),
  ]
    .flatMap((sender) =>
      sender.emote && game.serverTime - sender.emote.sentAt < emoteMs(sender.emote.id)
        ? [{ ...sender, emote: sender.emote }]
        : [],
    )
    .sort((a, b) => a.emote.sentAt - b.emote.sentAt);
  return (
    <div className="pointer-events-none relative z-50 col-span-full row-start-2 row-end-5 min-h-0">
      {reactions.map((sender) => (
        <SideReaction
          key={`${sender.id}-${sender.emote.sentAt}`}
          emote={sender.emote}
          serverTime={game.serverTime}
          name={sender.name}
        />
      ))}
    </div>
  );
}

export function EmotePicker({
  open,
  onOpenChange,
  disabled,
  emote,
  serverTime,
  onSend,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  disabled: boolean;
  emote?: Emote;
  serverTime: number;
  onSend: (emote: EmoteId) => void;
}) {
  useEffect(() => {
    for (const id of PICTURES) void preloadWebp(`/emotes/${id}.webp`).catch(() => {});
  }, []);
  const coolingDown = useRecent(emote, serverTime, emoteWaitMs);
  const option = (id: EmoteId, bubble: ReactNode) => (
    <button
      key={id}
      type="button"
      className="block"
      aria-label={t.emotes.send(t.emotes.names[id])}
      onClick={() => {
        if (disabled || coolingDown) return;
        onSend(id);
        onOpenChange(false);
      }}
    >
      {bubble}
    </button>
  );
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <Button
          variant="tab"
          size="icon"
          className="pointer-events-auto absolute right-[2%] top-1/2 -translate-y-1/2"
          disabled={disabled || coolingDown}
          aria-label={t.emotes.menu}
        >
          <span className="absolute inset-y-0 right-0 grid w-8 place-items-center drop-shadow-sm">
            <span className="table-edge absolute inset-y-0 left-0 -right-2 -z-1 rounded-l-2xl bg-background [mask-position:calc(32px_-_98cqw)_50%]" />
            <Smile className="size-6" aria-hidden="true" />
          </span>
        </Button>
      </Popover.Trigger>
      <Popover.Anchor className="pointer-events-none absolute left-1/2 -bottom-(--seat-row) size-px -translate-x-1/2" />
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="center"
          sideOffset={16}
          collisionPadding={12}
          aria-label={t.emotes.menu}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="z-50 grid w-auto gap-3 bg-transparent py-2"
        >
          <div className="grid grid-cols-5 gap-3">
            {PICTURES.map((id) =>
              option(
                id,
                <MenuBubble>
                  <EmoteArt id={id} />
                </MenuBubble>,
              ),
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 text-sm">
            {PHRASES.map((id) => option(id, <PhraseBubble>{t.emotes.names[id]}</PhraseBubble>))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
