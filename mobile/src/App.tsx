import { Cinzel_700Bold } from "@expo-google-fonts/cinzel/700Bold";
import { PlayfairDisplay_700Bold_Italic } from "@expo-google-fonts/playfair-display/700Bold_Italic";
import { PlayfairDisplay_900Black } from "@expo-google-fonts/playfair-display/900Black";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ReducedMotionConfig, ReduceMotion } from "react-native-reanimated";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { createDemo } from "./demo";
import { geometry } from "./match/geometry";
import { createSceneQueue, type Scene } from "./match/scene";
import { useSprites } from "./match/sprites";
import { Table } from "./match/table";
import { colors } from "./theme";

function Match() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const g = useMemo(
    () => geometry(width, height, insets.top, insets.bottom),
    [width, height, insets.top, insets.bottom],
  );
  const sprites = useSprites({
    cardW: g.cardW,
    cardH: g.cardH,
    frameW: g.frameW,
    frameH: g.frameH,
    boardW: width - 28 * g.u,
  });
  const [fonts] = useFonts({
    PlayfairDisplay_900Black,
    PlayfairDisplay_700Bold_Italic,
    Cinzel_700Bold,
  });
  const [scene, setScene] = useState<Scene | null>(null);
  const [{ queue, demo }] = useState(() => {
    const queue = createSceneQueue(setScene);
    return { queue, demo: createDemo(queue.push) };
  });
  const ready = !!sprites && fonts;

  useEffect(() => {
    if (!ready) return;
    demo.start();
    return () => {
      demo.stop();
      queue.reset();
    };
  }, [ready, demo, queue]);

  const again = useCallback(() => {
    queue.reset();
    demo.start();
  }, [queue, demo]);

  if (!sprites || !scene) return <View style={styles.screen} />;
  return (
    <Table
      scene={scene}
      g={g}
      sprites={sprites}
      onBid={demo.bid}
      onPlay={demo.play}
      onAgain={again}
    />
  );
}

export function App() {
  return (
    <GestureHandlerRootView style={styles.screen}>
      <SafeAreaProvider>
        <ReducedMotionConfig mode={ReduceMotion.Never} />
        <StatusBar style="light" />
        <Match />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
});
