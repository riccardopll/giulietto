import type { CSSProperties, ReactNode } from "react";
import { cn } from "../utils";

export type Side = "left" | "right";
type Tail = "bottom" | Side;

const PHRASE_TAIL = {
  bottom: "-bottom-1.75 left-1/2 -translate-x-1/2 border-r-2 border-b-2",
  left: "top-1/2 -left-1.75 -translate-y-1/2 border-b-2 border-l-2",
  right: "top-1/2 -right-1.75 -translate-y-1/2 border-t-2 border-r-2",
};
const BODY =
  "M12.5 5.25H47.5Q58.75 5.25 58.75 16.5V32.5Q58.75 43.75 47.5 43.75H12.5Q1.25 43.75 1.25 32.5V16.5Q1.25 5.25 12.5 5.25Z";
const BOTTOM_TAIL = "M13.6 40L10 52L28.9 40Z";
const SIDE_TAIL = "M1.25 32.5C1.25 39 -3 45 -11 49C0 46.5 10 44.5 26 43.75L26 36L8 32.5Z";

function bubbleArtwork(children: ReactNode, tail: Tail | undefined, className: string) {
  const shapes = tail ? [tail === "bottom" ? BOTTOM_TAIL : SIDE_TAIL, BODY] : [BODY];
  return (
    <span className={cn("relative block h-[45px] w-[60px] shrink-0", className)}>
      <svg
        className={cn(
          "absolute inset-0 size-full overflow-visible stroke-foreground",
          tail === "right" && "-scale-x-100",
        )}
        viewBox="0 0 60 45"
        strokeWidth="2.5"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <g className="fill-foreground" transform="translate(0 2.5)">
          {shapes.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <g className="fill-card">
          {shapes.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      </svg>
      {children}
    </span>
  );
}

export function MenuBubble({ children }: { children: ReactNode }) {
  return bubbleArtwork(children, undefined, "origin-bottom scale-90");
}

export function PhraseBubble({ children, tail }: { children: ReactNode; tail?: Tail }) {
  return (
    <span className="relative grid min-h-7 place-items-center rounded-xl border-2 border-foreground bg-card px-2 text-xs leading-4 font-bold whitespace-nowrap shadow-[0_2.5px_0] shadow-foreground">
      {tail && (
        <span
          className={cn("absolute size-3 rotate-45 border-foreground bg-card", PHRASE_TAIL[tail])}
          aria-hidden="true"
        />
      )}
      <span className="relative">{children}</span>
    </span>
  );
}

export function Bubble({
  children,
  label,
  ms,
  phrase = false,
}: {
  children: ReactNode;
  label: string;
  ms: number;
  phrase?: boolean;
}) {
  return (
    <span
      role="status"
      aria-label={label}
      className="pointer-events-none block origin-bottom shrink-0 overflow-visible pb-2.5 animate-[emote-bubble_var(--emote-duration)_ease-out_both]"
      style={{ "--emote-duration": `${ms}ms` } as CSSProperties}
    >
      {phrase ? (
        <PhraseBubble tail="bottom">{children}</PhraseBubble>
      ) : (
        bubbleArtwork(children, "bottom", "origin-bottom scale-90")
      )}
    </span>
  );
}

export function SideBubble({
  children,
  label,
  ms,
  side,
  top,
  phrase = false,
}: {
  children: ReactNode;
  label: string;
  ms: number;
  phrase?: boolean;
  side: Side;
  top: number;
}) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        "pointer-events-none absolute top-(--bubble-top) block animate-[reaction-slide_var(--emote-duration)_ease-out_both]",
        !phrase && "h-[27px] w-[36px]",
        side === "left"
          ? "left-2 origin-left [--slide-from:-1]"
          : "right-2 origin-right [--slide-from:1]",
      )}
      style={{ "--bubble-top": `${top}%`, "--emote-duration": `${ms}ms` } as CSSProperties}
    >
      {phrase ? (
        <PhraseBubble tail={side}>{children}</PhraseBubble>
      ) : (
        bubbleArtwork(children, side, "absolute bottom-0 left-0 origin-bottom-left scale-[.6]")
      )}
    </span>
  );
}
