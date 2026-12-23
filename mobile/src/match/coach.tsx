import { Image, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useNudge } from "../clock";
import { t } from "../strings";
import { colors, ink, seatColors, smooth } from "../theme";
import { Bubble } from "../ui/bubble";
import { popIn, popOut } from "../ui/motion";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { Deck } from "./deck";
import type { Fx } from "./fx";
import type { Geometry } from "./layout";
import { Legend } from "./legend";
import type { Lesson } from "./lesson";
import { glyphs } from "./sprites";

const ABOVE = 30;
const BELOW = 47;
const WAIT = 1.2;
const WIDE = 272;
const EXTRA = "◆";
const EXIT = "⎋";
const SYMBOL = /(◆|⎋)/;

function Extra({ size }: { size: number }) {
  const rim = size * 0.17;
  return (
    <View style={{ width: size * 1.3, height: size }}>
      <View
        style={[
          styles.extra,
          {
            left: size * 0.15,
            top: size * 0.12,
            width: size,
            height: size,
            borderRadius: size * 0.22,
            padding: rim,
          },
        ]}
      >
        <View style={[styles.extraFill, { borderRadius: size * 0.22 - rim }]} />
      </View>
    </View>
  );
}

function Exit({ size }: { size: number }) {
  const rim = size * 0.11;
  return (
    <View style={{ width: size, height: size * 0.72 }}>
      <View
        style={[
          styles.exit,
          { top: size * -0.12, height: size, borderRadius: size / 2, padding: rim },
        ]}
      >
        <View style={[styles.exitFill, { borderRadius: size / 2 - rim }]}>
          <Image source={{ uri: glyphs.exit }} style={{ width: size * 0.5, height: size * 0.5 }} />
        </View>
      </View>
    </View>
  );
}

function More({ u }: { u: number }) {
  const size = 28 * u;
  const sway = useNudge(WAIT);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: 5 * u * sway.value }],
  }));
  return (
    <Animated.View
      style={[
        styles.abs,
        { right: -7 * u, bottom: -9 * u, width: size, height: size + 3 * u },
        move,
      ]}
    >
      <View style={[styles.shade, { top: 3 * u, borderRadius: size }]} />
      <View style={[styles.rim, { height: size, borderRadius: size / 2, padding: 3 * u }]}>
        <View style={[styles.face, { borderRadius: size / 2 - 3 * u }]}>
          <Image
            source={{ uri: glyphs.back }}
            style={[styles.forward, { width: 13 * u, height: 13 * u, tintColor: ink }]}
          />
        </View>
      </View>
    </Animated.View>
  );
}

function placeBubble(g: Geometry, waits: Lesson["waits"]) {
  const { u, cx, height } = g;
  const { y } = g.seats[1];
  const width = WIDE * u;
  if (waits) return { left: cx - width / 2, width, top: y + BELOW * u, tail: width / 2, up: true };
  const left = 68 * u;
  return { left, right: 14 * u, bottom: height - y + ABOVE * u, tail: cx - left, up: false };
}

export function Coach({
  g,
  fx,
  lesson,
  onNext,
}: {
  g: Geometry;
  fx: Fx;
  lesson: Lesson;
  onNext: () => void;
}) {
  const { u } = g;
  const { step, waits } = lesson;
  if (step === "legend") return <Legend g={g} onNext={onNext} />;
  const text = t.tutorial.steps[step];
  const spoken = text.replace(` ${EXTRA}`, "").replace(EXIT, t.table.leave);
  const { up, tail, ...place } = placeBubble(g, waits);
  const bubble = (
    <Bubble u={u} tail={tail} up={up} inner={{ paddingVertical: 7 * u }}>
      <Txt size={16 * u} color={ink} center style={{ marginHorizontal: 11 * u }}>
        {text.split(SYMBOL).map((part, index) => {
          if (part === EXTRA) return <Extra key={index} size={13 * u} />;
          if (part === EXIT) return <Exit key={index} size={18 * u} />;
          return part;
        })}
      </Txt>
    </Bubble>
  );
  return (
    <>
      <Animated.View
        key={step}
        entering={popIn(120)}
        exiting={popOut()}
        pointerEvents={waits ? "box-none" : "none"}
        style={[styles.abs, place]}
      >
        {waits ? (
          <Tap label={spoken} onPress={onNext}>
            {bubble}
            <More u={u} />
          </Tap>
        ) : (
          <View accessible accessibilityRole="alert">
            {bubble}
          </View>
        )}
      </Animated.View>
      {(step === "deck" || step === "suits") && <Deck g={g} fx={fx} ranked={step === "suits"} />}
    </>
  );
}

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: ink },
  rim: { backgroundColor: ink },
  face: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: seatColors[0],
  },
  exit: { backgroundColor: ink },
  exitFill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  extra: { backgroundColor: ink, transform: [{ rotate: "45deg" }] },
  extraFill: { flex: 1, backgroundColor: colors.warn, ...smooth },
  forward: { transform: [{ scaleX: -1 }] },
});
