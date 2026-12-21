import { LilitaOne_400Regular, useFonts } from "@expo-google-fonts/lilita-one";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ReducedMotionConfig, ReduceMotion } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createDemo, type DemoOptions } from "./demo";
import { DevTools } from "./devtools";
import { createSceneQueue, type Scene } from "./match/scene";
import { Table } from "./match/table";
import { colors } from "./theme";

function parse(url?: string | null): DemoOptions {
  const pick = (name: string) => {
    const found = url?.match(new RegExp(`[?&]${name}=(\\d+)`));
    return found ? Number(found[1]) : undefined;
  };
  return {
    round: pick("round"),
    lives: pick("lives"),
    players: pick("players"),
  };
}

function Match({ options }: { options: DemoOptions }) {
  const [scene, setScene] = useState<Scene | null>(null);
  const [{ queue, demo }] = useState(() => {
    const queue = createSceneQueue(setScene);
    return { queue, demo: createDemo(queue.push, options) };
  });

  useEffect(() => {
    demo.start();
    return () => {
      demo.stop();
      queue.reset();
    };
  }, [demo, queue]);

  if (!scene) return null;
  return (
    <Table
      scene={scene}
      onBid={demo.bid}
      onPlay={demo.play}
      onAgain={() => {
        queue.reset();
        demo.start();
      }}
    />
  );
}

export function App() {
  const [fonts] = useFonts({ LilitaOne_400Regular });
  const [options, setOptions] = useState<DemoOptions | null>(null);

  useEffect(() => {
    Linking.getInitialURL()
      .catch(() => null)
      .then((url) => setOptions(parse(url)));
    const listener = Linking.addEventListener("url", ({ url }) => setOptions(parse(url)));
    return () => listener.remove();
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ReducedMotionConfig mode={ReduceMotion.Never} />
        <StatusBar style="light" />
        <View style={styles.root}>
          {fonts && options && <Match key={JSON.stringify(options)} options={options} />}
          {fonts && options && <DevTools options={options} onChange={setOptions} />}
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
});
