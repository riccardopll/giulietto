import { useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import type { Leader } from "../../../src/shared/player-stats";
import { sprites } from "../match/sprites";
import { useStats } from "../session/store";
import { t } from "../strings";
import { colors, ink, seatColors } from "../theme";
import { useBack } from "../ui/back";
import { Badge } from "../ui/badge";
import { Burst } from "../ui/burst";
import { Button } from "../ui/button";
import { Header } from "../ui/header";
import type { Metrics } from "../ui/metrics";
import { popIn, riseIn } from "../ui/motion";
import { Panel, Plate } from "../ui/panel";
import { Sheet } from "../ui/sheet";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { Failed, Loading } from "./profile";
import { Rows, Tiles } from "./stats";

const STEPS = [
  { place: 2, color: seatColors[2], rise: 72, badge: 62, delay: 160 },
  { place: 1, color: seatColors[0], rise: 98, badge: 76, delay: 60 },
  { place: 3, color: seatColors[4], rise: 56, badge: 62, delay: 260 },
];

function You({ m }: { m: Metrics }) {
  return (
    <View
      style={[
        styles.you,
        { borderRadius: 7 * m.s, paddingHorizontal: 6 * m.s, paddingVertical: 1 * m.s },
      ]}
    >
      <Txt size={11.5 * m.s} color={ink} caps>
        {t.you}
      </Txt>
    </View>
  );
}

function Step({
  m,
  leader,
  step,
  onOpen,
}: {
  m: Metrics;
  leader?: Leader;
  step: (typeof STEPS)[number];
  onOpen: (leader: Leader) => void;
}) {
  if (!leader) return <View style={styles.grow} />;
  const first = step.place === 1;
  return (
    <Animated.View entering={riseIn(step.delay)} style={styles.grow}>
      <Tap
        label={`${t.leaderboard.place(step.place)}, ${t.leaderboard.stats(leader.name)}`}
        onPress={() => onOpen(leader)}
        inner={[styles.column, { gap: 4 * m.s }]}
      >
        {first && (
          <Image
            source={{ uri: sprites.crown }}
            style={{ width: 44 * m.s, height: 44 * m.s, marginBottom: -12 * m.s, zIndex: 1 }}
          />
        )}
        <Badge
          size={step.badge * m.s}
          color={step.color}
          avatar={leader.avatar}
          tilt={first ? -3 : step.place === 2 ? 4 : -5}
        />
        <View style={[styles.column, { minHeight: 38 * m.s, gap: 2 * m.s }]}>
          <Txt
            size={14.5 * m.s}
            center
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={{ lineHeight: 17 * m.s }}
          >
            {leader.name}
          </Txt>
          {leader.you && <You m={m} />}
        </View>
        <Panel
          color={step.color}
          radius={16 * m.s}
          drop={6 * m.s}
          style={styles.stretch}
          inner={[
            styles.column,
            { height: step.rise * m.s, justifyContent: "center", gap: 1 * m.s },
          ]}
        >
          <Txt size={(first ? 36 : step.place === 2 ? 28 : 23) * m.s} color={ink}>
            {step.place}
          </Txt>
          <Txt size={12.5 * m.s} color={ink} caps>
            {t.leaderboard.wins(leader.wins)}
          </Txt>
        </Panel>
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
  place: number;
  onOpen: (leader: Leader) => void;
}) {
  return (
    <Animated.View entering={riseIn(Math.min(600, 240 + place * 40))}>
      <Tap
        label={`${t.leaderboard.place(place)}, ${t.leaderboard.stats(leader.name)}`}
        onPress={() => onOpen(leader)}
      >
        <Plate
          color={leader.you ? seatColors[0] : colors.violet}
          radius={17 * m.s}
          rim={3}
          inner={[
            styles.row,
            {
              minHeight: 50 * m.s,
              paddingHorizontal: 10 * m.s,
              gap: 9 * m.s,
              backgroundColor: leader.you ? ink : colors.dusk,
            },
          ]}
        >
          <Txt size={19 * m.s} color={colors.lilac} center style={{ width: 26 * m.s }}>
            {place}
          </Txt>
          <View style={{ marginTop: -2 * m.s }}>
            <Badge
              size={34 * m.s}
              color={seatColors[(place - 1) % seatColors.length]}
              avatar={leader.avatar}
            />
          </View>
          <View style={[styles.grow, styles.row, { gap: 6 * m.s }]}>
            <Txt
              size={17 * m.s}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={styles.shrink}
            >
              {leader.name}
            </Txt>
            {leader.you && <You m={m} />}
          </View>
          <View style={styles.tally}>
            <Txt size={15.5 * m.s}>{t.leaderboard.wins(leader.wins)}</Txt>
            <Txt size={12.5 * m.s} color={colors.lilac} caps>
              {t.levelShort(leader.level)}
            </Txt>
          </View>
        </Plate>
      </Tap>
    </Animated.View>
  );
}

export function Leaderboard({ m, onBack }: { m: Metrics; onBack: () => void }) {
  const { data, error } = useStats();
  const [open, setOpen] = useState<Leader | null>(null);
  useBack(onBack);
  const leaders = data?.leaders ?? [];
  const place = open ? leaders.indexOf(open) + 1 : 0;

  return (
    <View style={[styles.screen, { paddingTop: m.top }]}>
      <View style={{ paddingHorizontal: m.left }}>
        <Header m={m} title={t.leaderboard.title} onBack={onBack} />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: m.left,
          paddingTop: 10 * m.s,
          paddingBottom: m.bottom + 12 * m.s,
          gap: 8 * m.s,
        }}
      >
        {!data ? (
          error ? (
            <Failed m={m} message={t.leaderboard.failed} />
          ) : (
            <Loading m={m} label={t.leaderboard.loading} />
          )
        ) : leaders.length === 0 ? (
          <Animated.View
            entering={popIn(80)}
            style={[styles.column, { paddingTop: 70 * m.s, gap: 8 * m.s }]}
          >
            <View style={[styles.column, styles.middle, { height: 190 * m.s }]}>
              <View style={styles.behind}>
                <Burst size={200 * m.s} color={colors.glow} />
              </View>
              <Image
                source={{ uri: sprites.crown }}
                style={{ width: 104 * m.s, height: 104 * m.s }}
              />
            </View>
            <Txt size={25 * m.s} caps center>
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
        ) : (
          <>
            <View style={[styles.podium, { gap: 8 * m.s, marginBottom: 8 * m.s }]}>
              {STEPS.map((step) => (
                <Step
                  key={step.place}
                  m={m}
                  step={step}
                  leader={leaders[step.place - 1]}
                  onOpen={setOpen}
                />
              ))}
            </View>
            {leaders.slice(3).map((leader, index) => (
              <Row
                key={`${index}:${leader.name}`}
                m={m}
                leader={leader}
                place={index + 4}
                onOpen={setOpen}
              />
            ))}
          </>
        )}
      </ScrollView>
      {open && (
        <Sheet m={m} title={open.name} onClose={() => setOpen(null)}>
          <View style={[styles.row, styles.middle, { gap: 12 * m.s }]}>
            <Badge size={58 * m.s} color={seatColors[0]} avatar={open.avatar} tilt={-4} />
            <View style={{ gap: 2 * m.s }}>
              <Txt size={21 * m.s} color={ink} caps>
                {t.leaderboard.place(place)}
              </Txt>
              <Txt size={16 * m.s} color={colors.muted} caps>
                {t.level(open.level)}
              </Txt>
            </View>
          </View>
          <Tiles m={m} stats={open} light />
          <Rows m={m} stats={open} light />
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
  row: { flexDirection: "row", alignItems: "center" },
  middle: { justifyContent: "center" },
  column: { alignItems: "center" },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  stretch: { alignSelf: "stretch" },
  podium: { flexDirection: "row", alignItems: "flex-end" },
  you: { backgroundColor: seatColors[0] },
  behind: { position: "absolute" },
  tally: { alignItems: "flex-end" },
});
