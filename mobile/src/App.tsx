import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import Animated, { ReducedMotionConfig, ReduceMotion, ZoomIn } from "react-native-reanimated";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { createDemo } from "./demo";
import { createSceneQueue, type Scene } from "./match/scene";
import { Table } from "./match/table";
import { colors } from "./theme";

function Replay({ ended, onPress }: { ended: boolean; onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <>
      <Pressable
        style={[styles.replay, { top: insets.top + 2 }]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Replay hand"
      >
        <Text style={styles.replayIcon}>↻</Text>
      </Pressable>
      {ended && (
        <Animated.View style={styles.again} entering={ZoomIn.springify().delay(300)}>
          <Pressable style={styles.againButton} onPress={onPress} accessibilityRole="button">
            <Text style={styles.againText}>Play again</Text>
          </Pressable>
        </Animated.View>
      )}
    </>
  );
}

export function App() {
  const [scene, setScene] = useState<Scene | null>(null);
  const [{ queue, demo }] = useState(() => {
    const queue = createSceneQueue(setScene);
    return { queue, demo: createDemo(queue.push) };
  });

  useEffect(() => {
    demo.start();
    return () => {
      demo.stop();
      queue.reset();
    };
  }, [demo, queue]);

  const phase = scene?.game.phase;
  return (
    <SafeAreaProvider>
      <ReducedMotionConfig mode={ReduceMotion.Never} />
      <StatusBar style="dark" />
      {scene && <Table scene={scene} onPlay={demo.play} />}
      <Replay
        ended={phase === "results" || phase === "finished"}
        onPress={() => {
          queue.reset();
          demo.start();
        }}
      />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  replay: {
    position: "absolute",
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  replayIcon: { fontSize: 22, fontWeight: "700", color: colors.primary, marginTop: -2 },
  again: { position: "absolute", left: 0, right: 0, top: "46%", alignItems: "center" },
  againButton: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  againText: { fontSize: 17, fontWeight: "700", color: colors.card },
});
