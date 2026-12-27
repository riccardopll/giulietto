import { Canvas, Path, usePathValue } from "@shopify/react-native-skia";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from "react-native-reanimated";
import { colors, seatColors } from "../theme";

type Props = { phase: SharedValue<number>; width: number; height: number };

const SLANT = 0.16;
const LINE = 5;
export const CLOSE = { duration: 220, easing: Easing.out(Easing.quad) };
export const OPEN = { duration: 260, easing: Easing.inOut(Easing.quad) };

function Sheet({ phase, width, height, grow }: Props & { grow: number }) {
  const lean = height * SLANT;
  const travel = width + lean + LINE;
  const path = usePathValue((shape) => {
    "worklet";
    const leaving = phase.value > 1;
    const front = (leaving ? phase.value - 1 : phase.value) * travel;
    const left = leaving ? front - grow : -lean - LINE;
    const right = leaving ? travel + lean : front - LINE + grow;
    shape.moveTo(left, 0);
    shape.lineTo(right, 0);
    shape.lineTo(right - lean, height);
    shape.lineTo(left - lean, height);
    shape.close();
  });
  return <Path path={path} color={grow ? seatColors[0] : colors.dusk} />;
}

export function Curtain(props: Props) {
  const { phase } = props;
  const shown = useDerivedValue(() => (phase.value > 0 && phase.value < 2 ? 1 : 0));
  const show = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, show]} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Sheet {...props} grow={LINE} />
        <Sheet {...props} grow={0} />
      </Canvas>
    </Animated.View>
  );
}
