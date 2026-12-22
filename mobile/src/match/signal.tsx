import { Canvas, Circle, Group, Path, RadialGradient, vec } from "@shopify/react-native-skia";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useDerivedValue,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { calm, clock } from "../clock";
import { colors, ink } from "../theme";
import { popIn, popOut } from "../ui/motion";
import type { Geometry } from "./layout";

const WAIT_MS = 600;
const SIZE = 180;
const SCALE = 0.6;
const LOOP = 1.3;
const STEP = 0.17;
const HOLD = 1.07;
const LINE = 17;
const RIM = 7;
const DROP = 7;
const WAVES = [0, 32, 60, 88].map((radius) => {
  const reach = radius * Math.SQRT1_2;
  return {
    path: radius
      ? `M${-reach} ${-reach}A${radius} ${radius} 0 0 1 ${reach} ${-reach}`
      : "M0 0L0 0.01",
    width: radius ? LINE : LINE * 1.5,
  };
});

function light(time: number, index: number) {
  "worklet";
  const at = time % LOOP;
  return Math.max(0, Math.min(1, (at - index * STEP) / 0.1, (HOLD - at) / 0.13));
}

function hop(time: number, index: number) {
  "worklet";
  const at = ((time % LOOP) - index * STEP) / 0.32;
  const up = at > 0 && at < 1 && !calm.value ? Math.sin(at * Math.PI) : 0;
  return [{ translateY: -3 * up }, { scale: 1 + 0.02 * up }];
}

function Wave({
  index,
  born,
  under = false,
}: {
  index: number;
  born: SharedValue<number>;
  under?: boolean;
}) {
  const { path, width } = WAVES[index];
  const transform = useDerivedValue(() => hop(clock.value - born.value, index));
  const glow = useDerivedValue(() => light(clock.value - born.value, index));
  const line = { path, style: "stroke", strokeCap: "round" } as const;
  return (
    <Group transform={transform}>
      {under ? (
        <>
          <Path
            {...line}
            strokeWidth={width + RIM * 2}
            color={ink}
            transform={[{ translateY: DROP }]}
          />
          <Path {...line} strokeWidth={width + RIM * 2} color={ink} />
        </>
      ) : (
        <>
          <Path {...line} strokeWidth={width} color="#7d2350" />
          <Path {...line} strokeWidth={width} color={colors.warn} opacity={glow} />
        </>
      )}
    </Group>
  );
}

export function Signal({ g, label }: { g: Geometry; label: string }) {
  const [shown, setShown] = useState(false);
  const born = useSharedValue(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      born.set(clock.get());
      setShown(true);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [born]);

  if (!shown) return null;
  const size = SIZE * g.u;
  return (
    <Animated.View
      entering={popIn()}
      exiting={popOut()}
      pointerEvents="none"
      accessible
      accessibilityLabel={label}
      style={[
        styles.signal,
        { left: g.cx - size / 2, top: g.cy - size / 2, width: size, height: size },
      ]}
    >
      <Canvas style={styles.canvas}>
        <Group transform={[{ scale: g.u }, { translateX: SIZE / 2 }, { translateY: SIZE / 2 }]}>
          <Circle cx={0} cy={0} r={SIZE / 2}>
            <RadialGradient
              c={vec(0, 0)}
              r={SIZE / 2}
              colors={["rgba(18,8,51,0.86)", "rgba(18,8,51,0.72)", "rgba(18,8,51,0)"]}
              positions={[0, 0.55, 1]}
            />
          </Circle>
          <Group transform={[{ scale: SCALE }, { translateY: 42 }]}>
            {WAVES.map((_, index) => (
              <Wave key={index} index={index} born={born} under />
            ))}
            {WAVES.map((_, index) => (
              <Wave key={index} index={index} born={born} />
            ))}
          </Group>
        </Group>
      </Canvas>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  signal: { position: "absolute" },
  canvas: { flex: 1 },
});
