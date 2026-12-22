import { Canvas, LinearGradient, Rect, vec } from "@shopify/react-native-skia";
import { useState } from "react";
import { Image, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import type { Leader } from "../../../src/shared/player-stats";
import { cardFaces } from "../assets";
import { sprites } from "../match/sprites";
import { useSession, useStats } from "../session/store";
import { t } from "../strings";
import { colors, ink, seatColors } from "../theme";
import { Button } from "../ui/button";
import { CardFace } from "../ui/card-face";
import type { Metrics } from "../ui/metrics";
import { popIn, riseIn } from "../ui/motion";
import { Page, pinLine } from "../ui/page";
import { Panel } from "../ui/panel";
import { Sheet } from "../ui/sheet";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { Failed, Loading } from "./profile";
import { Finishes, Highlights } from "./stats";

const COURT = [
  {
    place: 2,
    card: 39,
    color: seatColors[2],
    width: 104,
    x: 0,
    y: 50,
    tilt: -7,
    name: 242,
    delay: 140,
  },
  {
    place: 3,
    card: 38,
    color: seatColors[4],
    width: 104,
    x: 258,
    y: 50,
    tilt: 7,
    name: 242,
    delay: 220,
  },
  {
    place: 1,
    card: 40,
    color: seatColors[0],
    width: 142,
    x: 110,
    y: 4,
    tilt: 0,
    name: 258,
    delay: 60,
  },
];
const COURT_HEIGHT = 306;
const SHOWN = 10;
const FADE = 36;
const PALE = "#d8ccff";

function Seal({ size, place, color }: { size: number; place: number | string; color: string }) {
  return (
    <View style={[styles.middle, { width: size, height: size }]}>
      <Image source={{ uri: sprites.suns[color] }} style={StyleSheet.absoluteFill} />
      <Txt size={size * 0.44} color={color === colors.tile ? colors.white : ink}>
        {place}
      </Txt>
    </View>
  );
}

function Royal({
  m,
  leader,
  spot,
  onOpen,
}: {
  m: Metrics;
  leader: Leader;
  spot: (typeof COURT)[number];
  onOpen: () => void;
}) {
  const width = spot.width * m.s;
  const first = spot.place === 1;
  const room = (first ? 142 : 108) * m.s;
  const seal = (first ? 58 : 46) * m.s;
  const top = (spot.name - spot.y) * m.s;
  return (
    <Animated.View
      entering={popIn(spot.delay)}
      style={[
        styles.abs,
        { left: spot.x * m.s - (room - width) / 2, top: spot.y * m.s, width: room },
      ]}
    >
      <Tap
        label={`${t.leaderboard.place(spot.place)}, ${t.leaderboard.stats(leader.name)}`}
        onPress={onOpen}
        inner={styles.column}
      >
        <View style={{ height: top }}>
          <View style={{ transform: [{ rotate: `${spot.tilt}deg` }] }}>
            <CardFace face={cardFaces[spot.card]} width={width} />
          </View>
          <View
            style={[styles.abs, { left: width / 2 - seal / 2, top: width * 1.6 - seal * 0.62 }]}
          >
            <Seal size={seal} place={spot.place} color={spot.color} />
          </View>
        </View>
        <Txt size={(first ? 19 : 16) * m.s} center numberOfLines={1} style={{ maxWidth: room }}>
          {leader.name}
        </Txt>
        <Txt size={14.5 * m.s} color={spot.color}>
          {t.leaderboard.wins(leader.wins)}
        </Txt>
        {leader.you && (
          <View
            style={[
              styles.you,
              { borderRadius: 7 * m.s, paddingHorizontal: 6 * m.s, paddingVertical: 1 * m.s },
            ]}
          >
            <Txt size={12 * m.s} color={ink}>
              {t.you}
            </Txt>
          </View>
        )}
      </Tap>
    </Animated.View>
  );
}

function Row({
  m,
  leader,
  place,
  onOpen,
}: {
  m: Metrics;
  leader: Leader;
  place: number | null;
  onOpen: () => void;
}) {
  const [count, unit] = t.leaderboard.wins(leader.wins).split(" ");
  return (
    <Animated.View entering={riseIn(Math.min(520, 160 + (place ?? SHOWN + 1) * 35))}>
      <Tap
        label={`${place ? t.leaderboard.place(place) : t.leaderboard.unranked}, ${t.leaderboard.stats(leader.name)}`}
        onPress={onOpen}
      >
        <Panel
          color={leader.you ? seatColors[0] : colors.tile}
          radius={18 * m.s}
          drop={5 * m.s}
          rim={3}
          inner={[
            styles.row,
            {
              minHeight: 46 * m.s,
              paddingLeft: 9 * m.s,
              paddingRight: 14 * m.s,
              gap: 10 * m.s,
            },
          ]}
        >
          <Txt
            size={20 * m.s}
            color={leader.you ? ink : colors.white}
            center
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ width: 30 * m.s }}
          >
            {place ?? "–"}
          </Txt>
          <Txt
            size={19 * m.s}
            color={leader.you ? ink : colors.white}
            numberOfLines={1}
            style={styles.grow}
          >
            {leader.name}
          </Txt>
          <View style={[styles.wins, { gap: 4 * m.s }]}>
            <Txt size={23 * m.s} color={leader.you ? ink : seatColors[0]}>
              {count}
            </Txt>
            <Txt size={13 * m.s} color={leader.you ? ink : PALE}>
              {unit}
            </Txt>
          </View>
        </Panel>
      </Tap>
    </Animated.View>
  );
}

function Gap({ m }: { m: Metrics }) {
  return (
    <View style={[styles.column, { gap: 5 * m.s, paddingVertical: 6 * m.s }]}>
      {[0, 1, 2].map((dot) => (
        <View
          key={dot}
          style={[styles.dot, { width: 6 * m.s, height: 6 * m.s, borderRadius: 3 * m.s }]}
        />
      ))}
    </View>
  );
}

function Empty({ m }: { m: Metrics }) {
  return (
    <Animated.View
      entering={popIn(80)}
      style={[styles.column, { paddingTop: 60 * m.s, gap: 10 * m.s }]}
    >
      <CardFace face={cardFaces[40]} width={142 * m.s} />
      <Txt size={25 * m.s} center style={{ marginTop: 12 * m.s }}>
        {t.leaderboard.empty}
      </Txt>
      <Txt
        size={16.5 * m.s}
        color={colors.lilac}
        center
        style={{ lineHeight: 22 * m.s, maxWidth: 270 * m.s }}
      >
        {t.leaderboard.emptyHint}
      </Txt>
    </Animated.View>
  );
}

export function Leaderboard({ m }: { m: Metrics }) {
  const { data, error } = useStats();
  const { name } = useSession();
  const [open, setOpen] = useState<{ leader: Leader; place: number | null } | null>(null);
  const leaders = data?.leaders.slice(0, SHOWN) ?? [];
  const tint = COURT.find((spot) => spot.place === open?.place)?.color;
  const own = data && {
    leader: { ...data.player, ...data.profile, name: name || t.guest, you: true },
    place: data.place ?? null,
  };
  const listed = leaders.some((leader) => leader.you);
  const scroll = useSharedValue(0);
  const list = useSharedValue(0);
  const foot = useSharedValue(0);
  const line = pinLine(m);
  const lift = useDerivedValue(() => Math.min(0, scroll.value + line - list.value - foot.value));
  const pin = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  const cover = useAnimatedStyle(() => ({ opacity: Math.min(1, -lift.value / FADE) }));
  const backing = (
    <Animated.View
      style={[
        styles.backing,
        { top: -FADE, left: -m.left, width: m.width, bottom: line - m.height },
        cover,
      ]}
      pointerEvents="none"
    >
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={m.width} height={m.height}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, FADE * 1.5)}
            colors={["rgba(21,10,61,0)", colors.night]}
          />
        </Rect>
      </Canvas>
    </Animated.View>
  );
  const locate = (event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    foot.set(y + height);
  };

  return (
    <View style={styles.screen}>
      <Page m={m} title={t.leaderboard.title} scroll={scroll}>
        {!data ? (
          error ? (
            <Failed m={m} message={t.leaderboard.failed} />
          ) : (
            <Loading m={m} label={t.leaderboard.loading} />
          )
        ) : leaders.length === 0 ? (
          <Empty m={m} />
        ) : (
          <>
            <View style={{ height: COURT_HEIGHT * m.s, width: 362 * m.s }}>
              {COURT.map(
                (spot) =>
                  leaders[spot.place - 1] && (
                    <Royal
                      key={spot.place}
                      m={m}
                      spot={spot}
                      leader={leaders[spot.place - 1]}
                      onOpen={() => setOpen({ leader: leaders[spot.place - 1], place: spot.place })}
                    />
                  ),
              )}
            </View>
            <View
              style={{ gap: 7 * m.s }}
              onLayout={(event) => list.set(event.nativeEvent.layout.y)}
            >
              {leaders.slice(3).map((leader, index) => (
                <Animated.View
                  key={`${index}:${leader.name}`}
                  onLayout={leader.you ? locate : undefined}
                  style={leader.you && [styles.pinned, pin]}
                >
                  {leader.you && backing}
                  <Row
                    m={m}
                    leader={leader}
                    place={index + 4}
                    onOpen={() => setOpen({ leader, place: index + 4 })}
                  />
                </Animated.View>
              ))}
              {own && !listed && (
                <>
                  {own.place !== leaders.length + 1 && <Gap m={m} />}
                  <Animated.View onLayout={locate} style={[styles.pinned, pin]}>
                    {backing}
                    <Row m={m} {...own} onOpen={() => setOpen(own)} />
                  </Animated.View>
                </>
              )}
            </View>
          </>
        )}
      </Page>
      {open && (
        <Sheet
          m={m}
          title={open.leader.name}
          crest={<Seal size={82 * m.s} place={open.place ?? "–"} color={tint ?? colors.tile} />}
          onClose={() => setOpen(null)}
        >
          <Finishes m={m} stats={open.leader} />
          <Highlights m={m} stats={open.leader} tight />
          <Button
            label={t.close}
            color={colors.lilac}
            height={52 * m.s}
            text={20 * m.s}
            onPress={() => setOpen(null)}
          />
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  abs: { position: "absolute" },
  row: { flexDirection: "row", alignItems: "center" },
  middle: { alignItems: "center", justifyContent: "center" },
  column: { alignItems: "center" },
  grow: { flex: 1 },
  pinned: { zIndex: 1 },
  backing: { position: "absolute" },
  you: { backgroundColor: seatColors[0] },
  wins: { flexDirection: "row", alignItems: "baseline" },
  dot: { backgroundColor: colors.muted },
});
