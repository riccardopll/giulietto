import { useTypeface } from "@shopify/react-native-skia";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ReducedMotionConfig, ReduceMotion } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createDemo } from "./demo";
import { drawBack } from "./match/back";
import { FacesContext } from "./match/page";
import { createSceneQueue, type Scene } from "./match/scene";
import { Table } from "./match/table";
import { fontFiles, ink, type } from "./theme";

export function App() {
  const [scene, setScene] = useState<Scene | null>(null);
  const [back, setBack] = useState<string | null>(null);
  const [{ queue, demo }] = useState(() => {
    const queue = createSceneQueue(setScene);
    return { queue, demo: createDemo(queue.push) };
  });
  const [loaded] = useFonts(fontFiles);
  const roman = useTypeface(fontFiles[type.roman]);
  const italic = useTypeface(fontFiles[type.italic]);
  const slab = useTypeface(fontFiles[type.slab]);
  const faces = useMemo(
    () => (roman && italic && slab ? { roman, italic, slab } : null),
    [roman, italic, slab],
  );
  const ready = loaded && faces !== null && back !== null;

  useEffect(() => {
    void drawBack().then(setBack);
  }, []);

  useEffect(() => {
    if (!ready) return;
    demo.start();
    return () => {
      demo.stop();
      queue.reset();
    };
  }, [ready, demo, queue]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ReducedMotionConfig mode={ReduceMotion.Never} />
        <StatusBar style="dark" />
        {ready && scene && (
          <FacesContext.Provider value={faces}>
            <Table
              scene={scene}
              back={back}
              onBid={demo.bid}
              onPlay={demo.play}
              onAgain={demo.start}
            />
          </FacesContext.Provider>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ink.paper },
});
