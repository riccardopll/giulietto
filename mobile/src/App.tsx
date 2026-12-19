import { AbrilFatface_400Regular } from "@expo-google-fonts/abril-fatface";
import { Cinzel_700Bold } from "@expo-google-fonts/cinzel";
import { useTypeface } from "@shopify/react-native-skia";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ReducedMotionConfig, ReduceMotion } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createDemo } from "./demo";
import { createSceneQueue, type Scene } from "./match/scene";
import { makeSprites } from "./match/sprites";
import { Table } from "./match/table";
import { palette } from "./theme";

const options = {
  round: Number(process.env.EXPO_PUBLIC_DEMO_ROUND) || undefined,
  lives: Number(process.env.EXPO_PUBLIC_DEMO_LIVES) || undefined,
  auto: process.env.EXPO_PUBLIC_DEMO_AUTO === "1",
};

export function App() {
  const [scene, setScene] = useState<Scene | null>(null);
  const [fonts] = useFonts({ AbrilFatface_400Regular, Cinzel_700Bold });
  const numeral = useTypeface(AbrilFatface_400Regular);
  const sprites = useMemo(() => (numeral ? makeSprites(numeral) : null), [numeral]);
  const [{ queue, demo }] = useState(() => {
    const queue = createSceneQueue(setScene);
    return { queue, demo: createDemo(queue.push, options) };
  });
  const ready = fonts && sprites !== null;

  useEffect(() => {
    if (!ready) return;
    demo.start();
    return () => {
      demo.stop();
      queue.reset();
    };
  }, [demo, queue, ready]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ReducedMotionConfig mode={ReduceMotion.Never} />
        <StatusBar hidden />
        <View style={styles.root}>
          {scene && sprites && (
            <Table
              scene={scene}
              sprites={sprites}
              onBid={demo.bid}
              onPlay={demo.play}
              onAgain={() => {
                queue.reset();
                demo.start();
              }}
            />
          )}
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: palette.night } });
