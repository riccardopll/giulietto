import {
  Canvas,
  Circle,
  Group,
  Image,
  Paint,
  Path,
  Rect,
  RoundedRect,
  Shader,
  Skia,
  Text,
  useImage,
  vec,
} from "@shopify/react-native-skia";
import { useEffect, useMemo } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { AvatarId } from "../../../src/shared/avatars";
import { avatarImages } from "../assets";
import { ink } from "../theme";
import { centred, circle, laurel, loop, path, splatter, wearShader } from "./art";
import type { Geometry } from "./layout";
import { useFaces } from "./page";

export function Flourish({
  x,
  y,
  rx,
  ry,
  seed,
  fading,
}: {
  x: number;
  y: number;
  rx: number;
  ry: number;
  seed: number;
  fading: boolean;
}) {
  const end = useSharedValue(0);
  const shown = useSharedValue(1);
  const burst = useSharedValue(0);
  const shape = useMemo(() => path(loop(x, y, rx, ry, seed)), [x, y, rx, ry, seed]);
  const dots = useMemo(
    () => splatter(x + rx * 0.9, y - ry * 0.75, 26, seed, 9),
    [x, y, rx, ry, seed],
  );
  useEffect(() => {
    end.set(withDelay(60, withTiming(1, { duration: 400, easing: Easing.bezier(0.3, 0, 0.3, 1) })));
    burst.set(withDelay(380, withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) })));
  }, [end, burst]);
  useEffect(() => {
    if (fading) shown.set(withTiming(0, { duration: 300 }));
  }, [shown, fading]);
  const spread = useDerivedValue(() => [{ scale: 0.3 + 0.7 * burst.value }]);
  const pop = useDerivedValue(() => Math.min(1, burst.value * 3));
  return (
    <Canvas style={styles.fill} pointerEvents="none">
      <Group opacity={shown}>
        <Path
          path={shape}
          style="stroke"
          strokeWidth={4.2}
          strokeCap="round"
          strokeJoin="round"
          color={ink.vermilion}
          end={end}
          opacity={0.93}
        />
        <Group transform={spread} origin={vec(x + rx * 0.9, y - ry * 0.75)} opacity={pop}>
          {dots.map((dot, index) => (
            <Circle key={index} cx={dot.x} cy={dot.y} r={dot.r * 1.3} color={ink.vermilion} />
          ))}
        </Group>
      </Group>
    </Canvas>
  );
}

export function Finale({
  g,
  name,
  avatar,
  onAgain,
  onHit,
}: {
  g: Geometry;
  name: string;
  avatar: AvatarId | null;
  onAgain: () => void;
  onHit: () => void;
}) {
  const faces = useFaces();
  const image = useImage(avatar ? (avatarImages[avatar] as number) : null);
  const wash = useSharedValue(0);
  const grow = useSharedValue(0);
  const leaves = useSharedValue(0);
  const words = useSharedValue(0);
  const slam = useSharedValue(0);
  const press = useSharedValue(0);
  const R = g.radius;
  const px = g.cx;
  const py = g.cy - 30;
  const art = useMemo(
    () => ({
      disc: path(circle(g.cx, g.cy, R - 22.5)),
      window: path(circle(px, py, 49)),
      wreath: laurel(px, py, 67),
      dots: splatter(px, py, 120, 9, 26).filter((dot) => dot.y < py + 52),
    }),
    [g, R, px, py],
  );
  const big = useMemo(() => Skia.Font(faces.italic, 34), [faces]);
  const small = useMemo(() => Skia.Font(faces.roman, 13.5), [faces]);
  const slab = useMemo(() => Skia.Font(faces.slab, 23), [faces]);
  useEffect(() => {
    wash.set(withTiming(1, { duration: 420 }));
    grow.set(withDelay(250, withSpring(1, { duration: 700, dampingRatio: 0.55 })));
    leaves.set(withDelay(520, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })));
    words.set(withDelay(900, withTiming(1, { duration: 420 })));
    slam.set(
      withDelay(
        1500,
        withSequence(
          withTiming(1, { duration: 170, easing: Easing.in(Easing.cubic) }),
          withSpring(1, { duration: 300 }),
        ),
      ),
    );
    const timer = setTimeout(onHit, 1670);
    return () => clearTimeout(timer);
  }, [wash, grow, leaves, words, slam, onHit]);
  const portrait = useDerivedValue(() => [{ scale: 0.6 + 0.4 * grow.value }]);
  const veil = useDerivedValue(() => wash.value * 0.94);
  const caption = "takes the match";
  const title = centred(big, name, g.cx, g.cy + 70);
  const sub = centred(small, caption, g.cx, g.cy + 97);
  const bw = 214;
  const bh = 70;
  const label = centred(slab, "PLAY AGAIN", bw / 2, bh / 2);
  const button = useAnimatedStyle(() => ({
    opacity: Math.min(1, slam.value * 4),
    transform: [
      { rotate: "-4deg" },
      { scale: (1.7 - 0.7 * slam.value) * (1 - 0.06 * press.value) },
    ],
  }));
  return (
    <>
      <Canvas style={styles.fill} pointerEvents="none">
        <Path path={art.disc} color={ink.paper} opacity={veil} />
        <Group opacity={grow}>
          <Group transform={portrait} origin={vec(px, py)}>
            <Group clip={art.window} layer={<Paint blendMode="multiply" />}>
              {image && (
                <Image image={image} x={px - 52} y={py - 50} width={104} height={104} fit="cover" />
              )}
            </Group>
            <Path path={art.window} style="stroke" strokeWidth={2.4} color={ink.black} />
            <Circle cx={px} cy={py} r={53.5} style="stroke" strokeWidth={0.8} color={ink.black} />
          </Group>
        </Group>
        <Path
          path={art.wreath.stem}
          style="stroke"
          strokeWidth={1.6}
          color={ink.green}
          end={leaves}
        />
        <Group opacity={leaves}>
          <Path path={art.wreath.leaves} color={ink.green} opacity={0.9} />
        </Group>
        <Group opacity={words}>
          <Text text={name} font={big} x={title.x} y={title.y} color={ink.black} />
          <Text text={caption} font={small} x={sub.x} y={sub.y} color={ink.sepia} />
          {art.dots.map((dot, index) => (
            <Circle
              key={index}
              cx={dot.x}
              cy={dot.y}
              r={dot.r * 0.5}
              color={index % 3 ? ink.vermilion : ink.ochre}
              opacity={0.8}
            />
          ))}
        </Group>
      </Canvas>
      <Animated.View
        style={[
          styles.again,
          { left: g.cx - bw / 2, top: g.handBase - 96 - bh / 2, width: bw, height: bh },
          button,
        ]}
      >
        <Pressable
          style={styles.fill}
          onPress={onAgain}
          onPressIn={() => press.set(withTiming(1, { duration: 70 }))}
          onPressOut={() => press.set(withSpring(0, { duration: 300 }))}
          accessibilityRole="button"
          accessibilityLabel="Play again"
        >
          <Canvas style={styles.fill} pointerEvents="none">
            <Group layer>
              <RoundedRect
                x={4}
                y={4}
                width={bw - 8}
                height={bh - 8}
                r={9}
                style="stroke"
                strokeWidth={4.6}
                color={ink.vermilion}
              />
              <RoundedRect
                x={11}
                y={11}
                width={bw - 22}
                height={bh - 22}
                r={5}
                style="stroke"
                strokeWidth={1.4}
                color={ink.vermilion}
              />
              <Text text="PLAY AGAIN" font={slab} x={label.x} y={label.y} color={ink.vermilion} />
              <Rect x={0} y={0} width={bw} height={bh} blendMode="dstIn">
                <Shader source={wearShader} uniforms={{ strength: 0.7 }} />
              </Rect>
            </Group>
          </Canvas>
        </Pressable>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0 },
  again: { position: "absolute" },
});
