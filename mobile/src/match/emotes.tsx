import { useEffect, useState } from "react";
import { Image } from "react-native";
import Animated, { Easing, Keyframe } from "react-native-reanimated";
import {
  emoteMs,
  emoteWaitMs,
  isPhrase,
  type Emote,
  type Phrase,
} from "../../../src/shared/emotes";
import { phrases } from "../assets";
import { useLocale } from "../strings";
import { box } from "../ui/box";
import type { Geometry, SeatSpot } from "./layout";

const WIDTH = 176;
const HEIGHT = 56;
const BESIDE = 27;
const ABOVE = 18;
const LIFT = 5;

function appear() {
  return new Keyframe({
    0: { transform: [{ scale: 0.3 }] },
    30: { transform: [{ scale: 1.05 }] },
    100: { transform: [{ scale: 1 }] },
  }).duration(230);
}

function leave() {
  return new Keyframe({
    0: { opacity: 1, transform: [{ scale: 1 }] },
    100: { opacity: 0, transform: [{ scale: 0.3 }], easing: Easing.in(Easing.quad) },
  }).duration(70);
}

export function useWaiting(emote: Emote | undefined, serverTime: number) {
  const [expired, setExpired] = useState<number>();
  const sentAt = emote?.sentAt;
  const left = emote ? emoteWaitMs(emote.id) - (serverTime - emote.sentAt) : 0;
  useEffect(() => {
    if (sentAt === undefined || left <= 0) return;
    const timer = setTimeout(() => setExpired(sentAt), left);
    return () => clearTimeout(timer);
  }, [sentAt, left]);
  return sentAt !== undefined && expired !== sentAt && left > 0;
}

function SeatPhrase({ g, spot, id }: { g: Geometry; spot: SeatSpot; id: Phrase }) {
  const { u } = g;
  const language = useLocale();
  const side =
    spot.kind === "me" ? "bottom" : spot.kind === "top" || spot.dx < 0 ? "left" : "right";
  const width = WIDTH * u;
  const height = HEIGHT * u;
  const place = {
    left: { left: spot.x + BESIDE * u, top: spot.y - LIFT * u - height / 2 },
    right: { left: spot.x - BESIDE * u - width, top: spot.y - LIFT * u - height / 2 },
    bottom: { left: spot.x - width / 2, top: spot.y - ABOVE * u - height },
  }[side];
  return (
    <Animated.View
      entering={appear()}
      exiting={leave()}
      pointerEvents="none"
      style={[box.abs, place, { transformOrigin: side }]}
    >
      <Image
        source={phrases(`./${language}/${id}-${side}.png`)}
        fadeDuration={0}
        style={{ width, height }}
      />
    </Animated.View>
  );
}

type Speaker = { g: Geometry; spot: SeatSpot; emote: Emote };

function Playing({ g, spot, emote, fresh }: Speaker & { fresh: boolean }) {
  const [playing, setPlaying] = useState(fresh);
  useEffect(() => {
    const timer = setTimeout(() => setPlaying(false), emoteMs(emote.id));
    return () => clearTimeout(timer);
  }, [emote.id]);
  if (!playing || !isPhrase(emote.id)) return null;
  return <SeatPhrase g={g} spot={spot} id={emote.id} />;
}

export function SeatEmote({ serverTime, ...speaker }: Speaker & { serverTime: number }) {
  const { id, sentAt } = speaker.emote;
  return <Playing key={sentAt} {...speaker} fresh={serverTime - sentAt < emoteMs(id)} />;
}
