import { useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { clock } from "../clock";
import { sprites } from "../match/sprites";
import { savedAvatar, session, useSession, useStats } from "../session/store";
import { t } from "../strings";
import { colors, seatColors } from "../theme";
import { Badge } from "../ui/badge";
import { Burst } from "../ui/burst";
import { Button } from "../ui/button";
import { CardFace } from "../ui/card-face";
import { Field } from "../ui/field";
import { useKeyboard } from "../ui/keyboard";
import type { Metrics } from "../ui/metrics";
import { dropIn, popIn, riseIn } from "../ui/motion";
import { Panel, Plate } from "../ui/panel";
import { Tap } from "../ui/tap";
import { Outlined, Txt } from "../ui/text";

const FAN = [
  { card: 30, turn: -15, x: -0.74, y: 0.1 },
  { card: 40, turn: 15, x: 0.74, y: 0.1 },
  { card: 31, turn: -2, x: 0, y: 0 },
];
const CODE = 8;

function Hero({ m }: { m: Metrics }) {
  const card = 104 * m.s;
  const burst = card * 3.5;
  const bob = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.sin(clock.value * 1.3) * 5 * m.s }],
  }));
  return (
    <View style={styles.hero} pointerEvents="none">
      <Animated.View entering={popIn(80)} style={{ width: card * 2.6, height: card * 1.9 }}>
        <View style={[styles.abs, { left: card * 1.3 - burst / 2, top: card * 0.95 - burst / 2 }]}>
          <Burst size={burst} color={colors.glow} />
        </View>
        <Animated.View style={[StyleSheet.absoluteFill, bob]}>
          {FAN.map((item) => (
            <View
              key={item.card}
              style={[
                styles.abs,
                {
                  left: card * (0.8 + item.x),
                  top: card * item.y,
                  transform: [{ rotate: `${item.turn}deg` }],
                },
              ]}
            >
              <CardFace card={item.card} width={card} />
            </View>
          ))}
        </Animated.View>
      </Animated.View>
      <Animated.View entering={popIn(220)} style={{ marginTop: -card * 0.42 }}>
        <View style={styles.tilt}>
          <Outlined size={68 * m.s} color={seatColors[0]} rim={5 * m.s} drop={6 * m.s}>
            {t.name}
          </Outlined>
        </View>
      </Animated.View>
    </View>
  );
}

export function Home({
  m,
  onProfile,
  onLeaderboard,
  onDemo,
}: {
  m: Metrics;
  onProfile: () => void;
  onLeaderboard: () => void;
  onDemo?: () => void;
}) {
  const { name, busy } = useSession();
  const { data } = useStats();
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<"match" | "create" | "join">("match");
  const keyboard = useKeyboard();
  const below = useSharedValue(0);
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(0, keyboard.value - below.value) }],
  }));
  const enter = (action: "match" | "create" | "join") => {
    Keyboard.dismiss();
    setPending(action);
    void session.act({ action }, action === "join" ? code : "");
  };
  const spinning = (action: typeof pending) => busy && pending === action;
  const row = 54 * m.s;

  return (
    <Animated.View
      style={[
        styles.screen,
        { paddingTop: m.top, paddingBottom: m.bottom, paddingHorizontal: m.left },
        lift,
      ]}
    >
      <Animated.View entering={dropIn()} style={[styles.top, { height: 66 * m.s, zIndex: 1 }]}>
        <Tap
          label={t.home.profile}
          onPress={onProfile}
          style={styles.chip}
          inner={[styles.row, { gap: 10 * m.s }]}
        >
          <Badge
            size={56 * m.s}
            color={seatColors[0]}
            avatar={data?.profile.avatar ?? savedAvatar}
            tilt={-4}
          />
          <View style={[styles.who, { gap: 3 * m.s }]}>
            <Plate
              color={seatColors[0]}
              radius={12 * m.s}
              style={styles.tilt}
              inner={{ paddingHorizontal: 10 * m.s, paddingVertical: 2 * m.s }}
            >
              <Txt size={19 * m.s} numberOfLines={1}>
                {name || t.guest}
              </Txt>
            </Plate>
            {data && (
              <Txt size={14.5 * m.s} color={colors.lilac} caps style={{ marginLeft: 6 * m.s }}>
                {t.level(data.player.level)}
              </Txt>
            )}
          </View>
        </Tap>
        {onDemo && <Button label="Dev" color={colors.lilac} height={40 * m.s} onPress={onDemo} />}
      </Animated.View>
      <Hero m={m} />
      <View style={{ gap: 12 * m.s }}>
        <Animated.View entering={riseIn(120)}>
          <Button
            label={t.home.findGame}
            height={74 * m.s}
            text={31 * m.s}
            busy={spinning("match")}
            disabled={busy && !spinning("match")}
            onPress={() => enter("match")}
          />
        </Animated.View>
        <Animated.View entering={riseIn(180)}>
          <Button
            label={t.home.createLobby}
            color={seatColors[2]}
            height={60 * m.s}
            text={24 * m.s}
            busy={spinning("create")}
            disabled={busy && !spinning("create")}
            onPress={() => enter("create")}
          />
        </Animated.View>
        <Animated.View
          entering={riseIn(240)}
          onLayout={(event) => {
            const { y, height } = event.nativeEvent.layout;
            below.set(m.height - m.top - y - height - 80 * m.s);
          }}
        >
          <Panel
            radius={22 * m.s}
            drop={6 * m.s}
            inner={{ padding: 12 * m.s, paddingTop: 9 * m.s, gap: 7 * m.s }}
          >
            <Txt size={15 * m.s} color={colors.lilac} caps style={{ marginLeft: 4 * m.s }}>
              {t.home.haveCode}
            </Txt>
            <View style={[styles.row, { gap: 10 * m.s }]}>
              <Field
                height={row}
                size={22 * m.s}
                spacing={2.5 * m.s}
                style={styles.grow}
                value={code}
                onChangeText={(value) =>
                  setCode(
                    value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, "")
                      .slice(0, CODE),
                  )
                }
                placeholder={t.home.codePlaceholder}
                accessibilityLabel={t.home.code}
                autoCapitalize="characters"
                maxLength={CODE}
                returnKeyType="join"
                onSubmitEditing={() => code.length === CODE && !busy && enter("join")}
              />
              <Button
                label={t.join}
                width={104 * m.s}
                height={row - 5 * m.s}
                text={21 * m.s}
                busy={spinning("join")}
                disabled={code.length < CODE || (busy && !spinning("join"))}
                onPress={() => enter("join")}
              />
            </View>
          </Panel>
        </Animated.View>
        <Animated.View entering={riseIn(300)}>
          <Button
            label={t.home.leaderboard}
            icon={sprites.crown}
            color={colors.white}
            height={52 * m.s}
            text={20 * m.s}
            onPress={onLeaderboard}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  abs: { position: "absolute" },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  row: { flexDirection: "row", alignItems: "center" },
  chip: { flexShrink: 1 },
  who: { flexShrink: 1, alignItems: "flex-start" },
  tilt: { transform: [{ rotate: "-3deg" }] },
  grow: { flex: 1 },
  hero: { flex: 1, alignItems: "center", justifyContent: "center" },
});
