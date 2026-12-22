import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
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
import { Page } from "../ui/page";
import { Plate } from "../ui/panel";
import { Sheet } from "../ui/sheet";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { Failed, Loading } from "./profile";
import { Finishes, Rows, Tiles } from "./stats";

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

function Seal({ size, place, color }: { size: number; place: number | string; color: string }) {
  return (
    <View style={[styles.middle, { width: size, height: size }]}>
      <Image source={{ uri: sprites.suns[color] }} style={StyleSheet.absoluteFill} />
      <Txt size={size * 0.44} color={ink}>
        {place}
      </Txt>
    </View>
  );
}

function You({ m }: { m: Metrics }) {
  return (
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
        {leader.you && <You m={m} />}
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
  return (
    <Animated.View entering={riseIn(Math.min(520, 160 + (place ?? 20) * 35))}>
      <Tap
        label={`${place ? t.leaderboard.place(place) : t.leaderboard.unranked}, ${t.leaderboard.stats(leader.name)}`}
        onPress={onOpen}
      >
        <Plate
          color={leader.you ? seatColors[0] : colors.violet}
          radius={18 * m.s}
          rim={3}
          inner={[
            styles.row,
            {
              minHeight: 54 * m.s,
              paddingLeft: 8 * m.s,
              paddingRight: 15 * m.s,
              gap: 10 * m.s,
              backgroundColor: leader.you ? ink : colors.dusk,
            },
          ]}
        >
          <Txt
            size={21 * m.s}
            color={leader.you ? seatColors[0] : colors.lilac}
            center
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ width: 38 * m.s }}
          >
            {place ?? "–"}
          </Txt>
          <View style={styles.grow}>
            <View style={[styles.row, { gap: 6 * m.s }]}>
              <Txt size={18 * m.s} numberOfLines={1} style={styles.shrink}>
                {leader.name}
              </Txt>
              {leader.you && <You m={m} />}
            </View>
            <Txt size={13 * m.s} color={colors.lilac}>
              {`${t.level(leader.level)}, ${t.leaderboard.matches(leader.matches)}`}
            </Txt>
          </View>
          <Txt size={18 * m.s} color={seatColors[0]}>
            {t.leaderboard.wins(leader.wins)}
          </Txt>
        </Plate>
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
  const leaders = data?.leaders ?? [];
  const tint = COURT.find((spot) => spot.place === open?.place)?.color;
  const own = data && {
    leader: { ...data.player, ...data.profile, name: name || t.guest, you: true },
    place: data.place ?? null,
  };
  const listed = leaders.some((leader) => leader.you);

  return (
    <View style={styles.screen}>
      <Page m={m} title={t.leaderboard.title}>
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
            <View style={{ gap: 8 * m.s }}>
              {leaders.slice(3).map((leader, index) => (
                <Row
                  key={`${index}:${leader.name}`}
                  m={m}
                  leader={leader}
                  place={index + 4}
                  onOpen={() => setOpen({ leader, place: index + 4 })}
                />
              ))}
              {own && !listed && (
                <>
                  {own.place !== leaders.length + 1 && <Gap m={m} />}
                  <Row m={m} {...own} onOpen={() => setOpen(own)} />
                </>
              )}
            </View>
          </>
        )}
      </Page>
      {open && (
        <Sheet m={m} title={open.leader.name} onClose={() => setOpen(null)}>
          <View style={[styles.row, styles.middle, { gap: 12 * m.s }]}>
            <Seal size={58 * m.s} place={open.place ?? "–"} color={tint ?? seatColors[5]} />
            <Txt size={21 * m.s} color={ink}>
              {t.level(open.leader.level)}
            </Txt>
          </View>
          <Tiles m={m} stats={open.leader} light />
          <Finishes m={m} stats={open.leader} light />
          <Rows m={m} stats={open.leader} light />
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
  shrink: { flexShrink: 1 },
  you: { backgroundColor: seatColors[0] },
  dot: { backgroundColor: colors.muted },
});
