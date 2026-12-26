import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  RoundedRect,
  Skia,
  vec,
  type SkPath,
} from "@shopify/react-native-skia";
import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { clock } from "../clock";
import { colors, ink, seatColors } from "../theme";

const SHAPES = {
  G: "M5.6 -24.8Q5.6 -30.9 7.7 -38.4Q12.3 -54.4 22.1 -61Q32 -67.6 43.2 -67.6Q53.4 -67.6 61.6 -60.2L64.6 -63.1Q67.1 -65.2 68.9 -66Q70.7 -66.8 73.1 -66.8Q75.7 -66.8 77.3 -65.5Q78.9 -64.3 78.9 -62.2Q78.9 -61.4 78.6 -60.3L75 -47.7Q74 -44.5 72.7 -43.2Q71.3 -41.9 69 -41.9Q66.6 -41.9 64.8 -43.1Q62.9 -44.3 60.5 -47.4Q57.3 -51.6 54.9 -53.4Q52.4 -55.1 49.5 -55.1Q45 -55.1 41 -50.5Q36.9 -46 33.9 -35.4Q32 -28.5 32 -23.5Q32 -18.2 34 -15.4Q36.1 -12.7 39.8 -12.7Q43 -12.7 44.8 -14.2Q46.5 -15.7 47.5 -19.4L48.2 -21.9Q48.7 -23.9 48.7 -24.6Q48.7 -25.8 48.2 -26.3Q47.6 -26.8 46.3 -27.4L42.8 -28.7Q40.5 -29.6 40.5 -32Q40.5 -32.7 40.6 -33.1Q41 -34.4 42 -35Q43.1 -35.6 45.3 -35.6L75.5 -35.5Q78.8 -35.5 78.8 -33.4Q78.8 -33 78.6 -32.2Q78.2 -30.7 77.3 -29.8Q76.4 -28.9 74.7 -28L72.1 -26.5Q71.1 -25.9 70.6 -25.4Q70.1 -24.8 69.9 -24L64.6 -5.5Q63.6 -2.2 62.4 -1.1Q61.1 0 59.3 0H55.1Q52.7 0 51.2 -1Q49.6 -2 48.6 -4.9L47.6 -7.8Q40.4 0.6 29.6 0.6Q22.9 0.6 17.5 -2.4Q12 -5.3 8.8 -11.1Q5.6 -16.8 5.6 -24.8Z",
  i: "M37.2 -44.7Q37.2 -42.4 36.5 -40.3L27.3 -10.4Q27 -9.2 27 -8.3Q27 -7 27.5 -6.2Q28 -5.5 28.9 -4.8Q29.6 -4.1 29.9 -3.7Q30.2 -3.2 30 -2.5Q29.5 -1.2 28 -0.6Q26.5 0 23.4 0H0.6Q-2 0 -3.2 -0.9Q-4.4 -1.7 -4 -3.1Q-3.6 -4.3 -1.9 -5.2Q-0.4 -6 0.6 -7.1Q1.6 -8.2 2.3 -10.6L11 -39.5Q11.3 -40.4 11.3 -41Q11.3 -42.1 10.8 -42.8Q10.3 -43.4 9.3 -44.1Q8.3 -44.9 7.9 -45.5Q7.5 -46.1 7.8 -47.1Q8.4 -49.4 14.1 -51.2Q19.8 -52.9 26 -52.9Q31.8 -52.9 34.5 -50.7Q37.2 -48.5 37.2 -44.7Z",
  u: "M59.4 -13.8Q59.2 -13 59.2 -12.6Q59.2 -11.9 59.6 -11.5Q59.9 -11.1 60.5 -11.1Q61.7 -11.1 62.6 -12.2Q63.4 -13.2 63.7 -13.2Q64.2 -13.2 64.6 -12.6Q64.9 -11.9 64.9 -11Q65 -8.2 62.9 -5.5Q60.8 -2.7 57 -0.9Q53.2 0.9 48.5 0.9Q42.6 0.9 39.1 -1.5Q35.6 -3.9 34.6 -7.8Q31 -3.8 26.6 -1.8Q22.3 0.3 17.8 0.3Q10.8 0.3 6.1 -3.2Q1.3 -6.6 1.3 -12.8Q1.3 -15.6 2.3 -18.6L8.7 -39.5Q9 -40.4 9 -41Q9 -42.1 8.5 -42.8Q8 -43.4 7 -44.1Q6 -44.9 5.6 -45.5Q5.2 -46.1 5.5 -47.1Q6.1 -49.4 11.8 -51.2Q17.5 -52.9 23.7 -52.9Q29.5 -52.9 32.2 -50.7Q34.9 -48.5 34.9 -44.7Q34.9 -42.4 34.2 -40.3L27.9 -19.5Q27.5 -18.4 27.5 -17.4Q27.5 -16 28.3 -15.3Q29.1 -14.6 30.4 -14.6Q32.3 -14.6 33.5 -15.7Q34.7 -16.8 35.9 -19.4L42 -39.5Q42.3 -40.4 42.3 -41Q42.3 -42.1 41.8 -42.8Q41.3 -43.4 40.4 -44.1Q39.4 -44.9 39 -45.5Q38.6 -46.1 38.9 -47.1Q39.4 -49.4 45.1 -51.2Q50.8 -52.9 57 -52.9Q62.8 -52.9 65.5 -50.7Q68.3 -48.5 68.3 -44.8Q68.3 -42.9 67.5 -40.3Z",
  l: "M43.2 -65.7Q43.2 -63.5 42.5 -61.4L26.8 -10.4Q26.5 -9.2 26.5 -8.3Q26.5 -7 27 -6.2Q27.5 -5.5 28.4 -4.8Q29.1 -4.1 29.4 -3.7Q29.7 -3.2 29.5 -2.5Q29 -1.2 27.5 -0.6Q26 0 22.9 0H0.1Q-2.5 0 -3.7 -0.9Q-4.9 -1.7 -4.5 -3.1Q-4.1 -4.3 -2.4 -5.2Q-0.9 -6 0.1 -7.1Q1.1 -8.2 1.8 -10.6L17 -60.5Q17.3 -61.4 17.3 -62Q17.3 -63.1 16.8 -63.8Q16.2 -64.5 15.3 -65.2Q14.3 -66 13.9 -66.6Q13.4 -67.2 13.7 -68.2Q14.3 -70.5 20 -72.2Q25.7 -73.9 31.9 -73.9Q37.7 -73.9 40.5 -71.7Q43.2 -69.5 43.2 -65.7Z",
  e: "M58 -39Q58 -37.1 57.6 -35.5Q56.1 -28.9 49.2 -26.1Q42.4 -23.2 33.1 -23.2Q28.4 -23.2 24.3 -23.8Q24.2 -18.6 27.1 -16.5Q30 -14.4 35.2 -14.4Q37.6 -14.4 39.8 -14.9Q42 -15.5 45.4 -16.6Q48.2 -17.6 49.2 -17.6Q50.3 -17.6 50.3 -16.3Q50.4 -12.8 47.7 -9Q45 -5.1 39.7 -2.4Q34.4 0.3 26.9 0.3Q15.8 0.3 8.7 -5.3Q1.6 -10.9 1.6 -21.6Q1.6 -24.6 2.4 -28.6Q4.9 -40.9 13.4 -47.2Q21.8 -53.4 33.9 -53.4Q46.6 -53.4 52.3 -49.4Q58 -45.3 58 -39ZM26.1 -29.7Q30.3 -29.7 32.5 -33.6Q34.7 -37.5 34.6 -42.3Q34.5 -45.1 33 -45.1Q31.9 -45.1 30.4 -43.4Q28.9 -41.6 27.5 -38.1Q26 -34.6 25 -29.8Q25.4 -29.7 26.1 -29.7Z",
  t: "M48.7 -48.6Q48.7 -48.2 48.5 -47.2Q47.2 -42.8 42.5 -42.8H36.7L29.2 -18.1Q28.7 -16.6 28.7 -15Q28.7 -13.2 29.7 -12.5Q30.7 -11.8 32.5 -11.8Q34.1 -11.8 36.5 -12.2Q37.7 -12.5 38.6 -12.5Q39.3 -12.5 39.7 -12.1Q40 -11.6 40 -10.9Q40.1 -8.9 37 -6.1Q34 -3.2 28.8 -1.2Q23.6 0.9 17.3 0.9Q10.5 0.9 6.4 -2.2Q2.3 -5.3 2.3 -10.7Q2.3 -13.2 3.1 -15.5L9.5 -35.3Q10 -37 10 -38Q10 -40 9.1 -41.4Q8.1 -42.8 6.4 -44.3Q4.9 -45.7 4.3 -46.7Q3.7 -47.6 4 -48.9Q4.4 -50.2 5.7 -50.9Q7 -51.6 9.8 -51.6H15.4L21.7 -57.9Q25 -61.2 27.8 -62.5Q30.5 -63.8 34.9 -63.8Q41.2 -63.8 41.2 -59Q41.2 -57.5 40.8 -56.2L39.4 -51.6H44.7Q46.6 -51.6 47.7 -50.8Q48.7 -50 48.7 -48.6Z",
  o: "M65.2 -33Q65.2 -30 64.4 -26.3Q62.5 -18.1 57.3 -12Q52.1 -5.8 44.5 -2.5Q37 0.9 28.2 0.9Q14.3 0.9 7.7 -4.7Q1 -10.2 1 -19.4Q1 -22.5 1.8 -26.3Q3.7 -34.1 9.1 -40.2Q14.4 -46.2 22.2 -49.6Q29.9 -52.9 38.7 -52.9Q52.3 -52.9 58.8 -47.4Q65.2 -41.9 65.2 -33ZM28.4 -26.1Q25.2 -15.7 25.2 -11.5Q25.2 -9.3 25.9 -8.6Q26.6 -7.8 27.8 -7.8Q29.9 -7.6 32.1 -11.4Q34.4 -15.2 37.8 -26.2Q40.9 -35.9 40.9 -40.3Q40.9 -42.4 40.2 -43.2Q39.6 -44 38.4 -44Q36.3 -44 34 -40.2Q31.6 -36.5 28.4 -26.1Z",
};
const WORD = [
  { shape: SHAPES.G, x: 0, width: 75.7 },
  { shape: SHAPES.i, x: 75.7, width: 36.6 },
  { shape: SHAPES.u, x: 112.3, width: 68.6 },
  { shape: SHAPES.l, x: 180.9, width: 36.6 },
  { shape: SHAPES.i, x: 217.5, width: 36.6 },
  { shape: SHAPES.e, x: 254.1, width: 56 },
  { shape: SHAPES.t, x: 310.1, width: 43 },
  { shape: SHAPES.t, x: 353.1, width: 43 },
  { shape: SHAPES.o, x: 396.1, width: 65.6 },
];
const HEART =
  "M0 13 C-9 6 -15 0 -15 -6 C-15 -11 -11 -14 -7 -14 C-4 -14 -1 -12 0 -9 C1 -12 4 -14 7 -14 C11 -14 15 -11 15 -6 C15 0 9 6 0 13 Z";
const SPARK =
  "M0 -10.5 C1 -4 3.5 -1 9.5 0 C3.5 1 1 4 0 10.5 C-1 4 -3.5 1 -9.5 0 C-3.5 -1 -1 -4 0 -10.5 Z";

const SPAN = 461.7;
const BEND = 560;
const PAD = 22;
const WIDTH = SPAN + PAD * 2;
const HEIGHT = 178;
const BASE = 108;
const DOT = { x: 30.5, y: -73 };
const CARD = { x: 28, y: -72, lean: 0.105 };
const LETTER_GAP = 0.045;
const INTRO = 0.34 + WORD.length * LETTER_GAP;

type Letter = { path: SkPath; x: number; middle: number; lean: number; drop: number };

const LETTERS: Letter[] = WORD.map(({ shape, x, width }) => {
  const middle = width / 2;
  const lean = (x + middle - SPAN / 2) / BEND;
  return {
    path: Skia.Path.MakeFromSVGString(shape)!,
    x: PAD + SPAN / 2 + Math.sin(lean) * BEND,
    middle,
    lean,
    drop: BASE + BEND * (1 - Math.cos(lean)),
  };
});
const TRICK = 1;
const LOVE = 4;

function pop(time: number) {
  "worklet";
  const at = Math.max(0, Math.min(1, time / 0.34)) - 1;
  return 1 + 2.3 * at * at * at + 1.3 * at * at;
}

function useLetter(index: number, age: SharedValue<number>) {
  const { x, middle, lean, drop } = LETTERS[index];
  return useDerivedValue(() => {
    const grow = pop(age.value - index * LETTER_GAP);
    return [
      { translateX: x },
      { translateY: drop },
      { rotate: lean },
      { scale: grow },
      { translateX: -middle },
    ];
  });
}

function Under({ index, age }: { index: number; age: SharedValue<number> }) {
  const transform = useLetter(index, age);
  const { path } = LETTERS[index];
  return (
    <Group transform={transform}>
      {[14, 8, 0].map((y) => (
        <Group key={y} transform={[{ translateY: y }]}>
          <Path path={path} color={ink} />
          <Path path={path} style="stroke" strokeWidth={17} strokeJoin="round" color={ink} />
          {index === LOVE && <Circle cx={DOT.x} cy={DOT.y} r={23} color={ink} />}
        </Group>
      ))}
      {index === TRICK && (
        <Group transform={[{ translateX: CARD.x }, { translateY: CARD.y }, { rotate: CARD.lean }]}>
          <RoundedRect x={-20} y={-23.5} width={40} height={61} r={13.5} color={ink} />
        </Group>
      )}
    </Group>
  );
}

function Side({ index, age }: { index: number; age: SharedValue<number> }) {
  const transform = useLetter(index, age);
  return (
    <Group transform={transform}>
      {[8, 6, 4, 2].map((y) => (
        <Path
          key={y}
          path={LETTERS[index].path}
          color={colors.heart}
          transform={[{ translateY: y }]}
        />
      ))}
    </Group>
  );
}

function Trick() {
  const lean = useDerivedValue(() => {
    const at = Math.min(1, (clock.value % 5) / 0.8);
    return CARD.lean + Math.sin(at * Math.PI * 6) * (1 - at) * 0.45;
  });
  const shake = useDerivedValue(() => [
    { translateX: CARD.x },
    { translateY: CARD.y },
    { rotate: lean.value },
  ]);
  return (
    <Group transform={shake}>
      <RoundedRect x={-11.5} y={-15} width={23} height={30} r={5} color={seatColors[0]} />
      <Path path={SPARK} color={colors.white} />
    </Group>
  );
}

function Love() {
  const thump = useDerivedValue(() => {
    const at = clock.value % 1.6;
    return Math.max(0, 1 - Math.abs(at - 0.12) / 0.12, 0.7 - Math.abs(at - 0.42) / 0.16);
  });
  const beat = useDerivedValue(() => [
    { translateX: DOT.x },
    { translateY: DOT.y + 1 },
    { rotate: 0.12 },
    { scale: 1 + 0.12 * thump.value },
  ]);
  return (
    <Group transform={beat}>
      <Path path={HEART} color={colors.heart} />
      <Circle cx={-7} cy={-7} r={2.8} color={colors.white} />
    </Group>
  );
}

function Face({ index, age }: { index: number; age: SharedValue<number> }) {
  const transform = useLetter(index, age);
  return (
    <Group transform={transform}>
      <Path path={LETTERS[index].path}>
        <LinearGradient
          start={vec(0, -74)}
          end={vec(0, 0)}
          colors={[colors.shine, seatColors[0], seatColors[4]]}
          positions={[0, 0.45, 1]}
        />
      </Path>
    </Group>
  );
}

function Dot({ index, age }: { index: number; age: SharedValue<number> }) {
  const transform = useLetter(index, age);
  return <Group transform={transform}>{index === TRICK ? <Trick /> : <Love />}</Group>;
}

export const Logo = memo(function Logo({ width, intro }: { width: number; intro: boolean }) {
  const scale = width / WIDTH;
  const age = useSharedValue(intro ? 0 : INTRO);
  useEffect(() => {
    const land = { duration: INTRO * 1000, easing: Easing.linear };
    age.set(withDelay(250, withTiming(INTRO, land)));
  }, [age]);
  return (
    <View>
      <Canvas style={{ width, height: HEIGHT * scale }} pointerEvents="none">
        <Group transform={[{ scale }]}>
          {LETTERS.map((_, index) => (
            <Under key={index} index={index} age={age} />
          ))}
          {LETTERS.map((_, index) => (
            <Side key={index} index={index} age={age} />
          ))}
          {LETTERS.map((_, index) => (
            <Face key={index} index={index} age={age} />
          ))}
        </Group>
      </Canvas>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group transform={[{ scale }]}>
          <Dot index={TRICK} age={age} />
          <Dot index={LOVE} age={age} />
        </Group>
      </Canvas>
    </View>
  );
});
