import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  type FrameInfo,
  runOnJS,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DEFAULT_STARTING_LIVES } from "../../src/shared/game";
import { DEFAULT_PLAYERS, type DemoOptions } from "./demo";
import { popIn, popOut } from "./match/pop";
import { useStable } from "./match/stable";
import { FEEL, type Feel } from "./match/tuning";
import { colors, font, ink, seatColors } from "./theme";

const SNAP = { duration: 420, dampingRatio: 0.7 };
const SAMPLE = 500;
const FEELS: [keyof Feel, string][] = [
  ["steadyDrag", "Drag"],
  ["earlyPlay", "Early"],
  ["flick", "Flick"],
  ["landing", "Landing"],
  ["stakes", "Stakes"],
];

function Row({
  label,
  values,
  value,
  u,
  onPick,
}: {
  label: string;
  values: number[];
  value: number;
  u: number;
  onPick: (value: number) => void;
}) {
  return (
    <View style={[styles.row, { gap: 5 * u }]}>
      <Text
        style={[styles.label, { fontSize: 17 * u, width: 74 * u }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        allowFontScaling={false}
      >
        {label}
      </Text>
      {values.map((option) => (
        <Pressable
          key={option}
          onPress={() => onPick(option)}
          style={[
            styles.chip,
            {
              width: 32 * u,
              height: 32 * u,
              borderRadius: 16 * u,
              backgroundColor: option === value ? seatColors[0] : colors.lilac,
            },
          ]}
        >
          <Text style={[styles.text, { fontSize: 18 * u }]} allowFontScaling={false}>
            {option}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Toggle({
  label,
  on,
  u,
  onFlip,
}: {
  label: string;
  on: boolean;
  u: number;
  onFlip: () => void;
}) {
  return (
    <View style={[styles.row, { gap: 5 * u }]}>
      <Text style={[styles.label, { fontSize: 17 * u, width: 74 * u }]} allowFontScaling={false}>
        {label}
      </Text>
      <Pressable
        onPress={onFlip}
        style={[
          styles.chip,
          {
            width: 62 * u,
            height: 32 * u,
            borderRadius: 16 * u,
            backgroundColor: on ? seatColors[0] : colors.lilac,
          },
        ]}
      >
        <Text style={[styles.text, { fontSize: 18 * u }]} allowFontScaling={false}>
          {on ? "ON" : "OFF"}
        </Text>
      </Pressable>
    </View>
  );
}

function Fps({ u, style }: { u: number; style: ViewStyle }) {
  const [ui, setUi] = useState(0);
  const [js, setJs] = useState(0);
  const frames = useSharedValue(0);
  const span = useSharedValue(0);

  useFrameCallback(
    useCallback(
      (frame: FrameInfo) => {
        "worklet";
        const step = frame.timeSincePreviousFrame;
        if (step === null) return;
        const count = frames.get() + 1;
        const time = span.get() + step;
        if (time < SAMPLE) {
          frames.set(count);
          span.set(time);
          return;
        }
        frames.set(0);
        span.set(0);
        runOnJS(setUi)(Math.round((count * 1000) / time));
      },
      [frames, span],
    ),
  );

  useEffect(() => {
    let count = 0;
    let from = performance.now();
    let frame = requestAnimationFrame(function tick() {
      const now = performance.now();
      count += 1;
      if (now - from >= SAMPLE) {
        setJs(Math.round((count * 1000) / (now - from)));
        count = 0;
        from = now;
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.abs,
        styles.fps,
        { borderRadius: 10 * u, paddingHorizontal: 8 * u, paddingVertical: 3 * u },
        style,
      ]}
    >
      <Text style={[styles.fpsText, { fontSize: 13 * u }]} allowFontScaling={false}>
        UI {ui} · JS {js}
      </Text>
    </View>
  );
}

type Dock = { right: boolean; y: number };
let resting: Dock | null = null;

function useFrame() {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const u = Math.min(width / 402, height / 874);
  const size = 46 * u;
  return {
    width,
    height,
    top,
    u,
    size,
    low: top + size / 2 + 4 * u,
    high: height - bottom - size / 2 - 4 * u,
  };
}

export function DevButton({
  open = false,
  onPress,
  onGrab,
  onDock,
}: {
  open?: boolean;
  onPress: () => void;
  onGrab?: () => void;
  onDock?: (dock: Dock) => void;
}) {
  const { width, u, size, low, high } = useFrame();
  const edge = 8 * u + size / 2;
  const [start] = useState<Dock>(() => resting ?? { right: true, y: low });
  const tapped = useStable(onPress);
  const grabbed = useStable(() => onGrab?.());
  const docked = useStable((dock: Dock) => {
    resting = dock;
    onDock?.(dock);
  });
  const x = useSharedValue(start.right ? width - edge : edge);
  const y = useSharedValue(start.y);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);
  const held = useSharedValue(0);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(6)
      .onStart(() => {
        fromX.set(x.get());
        fromY.set(y.get());
        held.set(withTiming(1, { duration: 120 }));
        runOnJS(grabbed)();
      })
      .onUpdate((event) => {
        x.set(fromX.get() + event.translationX);
        y.set(fromY.get() + event.translationY);
      })
      .onEnd(() => {
        const right = x.get() > width / 2;
        const rest = Math.max(low, Math.min(high, y.get()));
        x.set(withSpring(right ? width - edge : edge, SNAP));
        y.set(withSpring(rest, SNAP));
        held.set(withTiming(0, { duration: 160 }));
        runOnJS(docked)({ right, y: rest });
      });
    const tap = Gesture.Tap().onEnd(() => {
      runOnJS(tapped)();
    });
    return Gesture.Race(pan, tap);
  }, [width, edge, low, high, x, y, fromX, fromY, held, tapped, grabbed, docked]);

  const place = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: 1 + 0.12 * held.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[styles.abs, { left: -size / 2, top: -size / 2, width: size, height: size }, place]}
      >
        <View style={[styles.shade, { top: 5 * u, borderRadius: size / 2 }]} />
        <View
          style={[
            styles.face,
            { borderRadius: size / 2, backgroundColor: open ? seatColors[0] : colors.white },
          ]}
        >
          <Text style={[styles.text, { fontSize: 15 * u }]} allowFontScaling={false}>
            DEV
          </Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export function DevTools({
  options,
  onChange,
}: {
  options: DemoOptions;
  onChange: (options: DemoOptions) => void;
}) {
  const { width, height, top, u, size, low } = useFrame();
  const [open, setOpen] = useState(false);
  const [fps, setFps] = useState(false);
  const feel = options.feel ?? FEEL;
  const [dock, setDock] = useState<Dock>(() => resting ?? { right: true, y: low });
  const sheet = Math.min(332 * u, width - 16 * u);
  const reach = size / 2 + 12 * u;
  const side = dock.right ? { right: 8 * u } : { left: 8 * u };
  const level = dock.y < height / 2 ? { top: dock.y + reach } : { bottom: height - dock.y + reach };
  const far = dock.right ? { left: 8 * u } : { right: 8 * u };

  return (
    <>
      {fps && <Fps u={u} style={{ top: top + 4 * u, ...far }} />}
      {open && <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />}
      {open && (
        <Animated.View
          entering={popIn()}
          exiting={popOut()}
          style={[styles.abs, side, level, { width: sheet }]}
        >
          <View style={[styles.shade, { top: 6 * u, borderRadius: 20 * u }]} />
          <View style={[styles.sheet, { borderRadius: 20 * u, padding: 12 * u, gap: 9 * u }]}>
            <Row
              label="Players"
              values={[2, 3, 4, 5, 6]}
              value={options.players ?? DEFAULT_PLAYERS}
              u={u}
              onPick={(players) => onChange({ ...options, players })}
            />
            <Row
              label="Cards"
              values={[6, 5, 4, 3, 2, 1]}
              value={7 - (options.round ?? 1)}
              u={u}
              onPick={(cards) => onChange({ ...options, round: 7 - cards })}
            />
            <Row
              label="Lives"
              values={[1, 2, 3, 4, 5]}
              value={options.lives ?? DEFAULT_STARTING_LIVES}
              u={u}
              onPick={(lives) => onChange({ ...options, lives })}
            />
            <Row
              label="Spectators"
              values={[0, 1, 2, 3, 12]}
              value={options.spectators ?? 0}
              u={u}
              onPick={(spectators) => onChange({ ...options, spectators })}
            />
            <View style={styles.columns}>
              <View style={{ gap: 9 * u }}>
                <Toggle
                  label="Offline"
                  on={options.offline ?? false}
                  u={u}
                  onFlip={() => onChange({ ...options, offline: !options.offline })}
                />
                <Toggle
                  label="Tie"
                  on={options.tie ?? false}
                  u={u}
                  onFlip={() => onChange({ ...options, tie: !options.tie })}
                />
                <Toggle
                  label="Last life"
                  on={options.lastLife ?? false}
                  u={u}
                  onFlip={() => onChange({ ...options, lastLife: !options.lastLife })}
                />
                <Toggle label="FPS" on={fps} u={u} onFlip={() => setFps((before) => !before)} />
              </View>
              <View style={{ gap: 9 * u }}>
                {FEELS.map(([key, label]) => (
                  <Toggle
                    key={key}
                    label={label}
                    on={feel[key]}
                    u={u}
                    onFlip={() => onChange({ ...options, feel: { ...feel, [key]: !feel[key] } })}
                  />
                ))}
              </View>
            </View>
          </View>
        </Animated.View>
      )}
      <DevButton
        open={open}
        onPress={() => setOpen(!open)}
        onGrab={() => setOpen(false)}
        onDock={setDock}
      />
    </>
  );
}

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  shade: { position: "absolute", left: 0, right: 0, height: "100%", backgroundColor: ink },
  sheet: { backgroundColor: colors.paper, borderWidth: 4, borderColor: ink },
  row: { flexDirection: "row", alignItems: "center" },
  columns: { flexDirection: "row", justifyContent: "space-between" },
  label: { fontFamily: font, color: ink },
  chip: { alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: ink },
  face: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: ink,
  },
  text: { fontFamily: font, color: ink },
  fps: { backgroundColor: ink },
  fpsText: { fontFamily: font, color: colors.white, fontVariant: ["tabular-nums"] },
});
