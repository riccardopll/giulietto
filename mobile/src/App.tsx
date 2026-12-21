import { LilitaOne_400Regular, useFonts } from "@expo-google-fonts/lilita-one";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  Easing,
  LayoutAnimationConfig,
  ReducedMotionConfig,
  ReduceMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { GameView } from "../../src/shared/game";
import { useClock } from "./clock";
import { Home } from "./screens/home";
import { Leaderboard } from "./screens/leaderboard";
import { Lobby } from "./screens/lobby";
import { Match } from "./screens/match";
import { Profile } from "./screens/profile";
import { savedRoom, session, stats, useSession } from "./session/store";
import { t } from "./strings";
import { colors } from "./theme";
import { MenuBackdrop } from "./ui/backdrop";
import { Spinner } from "./ui/button";
import { CLOSE_MS, Curtain, MOUNT_MS, OPEN_MS } from "./ui/curtain";
import { useMetrics } from "./ui/metrics";
import { fadeIn, fadeOut } from "./ui/motion";
import { Txt } from "./ui/text";
import { Toaster } from "./ui/toaster";

type Page = "home" | "profile" | "leaderboard";

const Demo: typeof import("./screens/demo").Demo | null =
  process.env.EXPO_PUBLIC_DEV_TOOLS === "1" ? require("./screens/demo").Demo : null;

function world(game: GameView | null, booting: boolean, demo: boolean) {
  if (demo) return "demo";
  if (game) return `${game.phase === "lobby" ? "lobby" : "match"}:${game.code}`;
  return booting ? "boot" : "menu";
}

function Shell() {
  const m = useMetrics();
  const { game, busy, connection } = useSession();
  const [booting, setBooting] = useState(savedRoom !== "");
  const [demo, setDemo] = useState(false);
  const [page, setPage] = useState<Page>("home");
  const target = world(game, booting, demo);
  const [stage, setStage] = useState({ key: target, game });
  const [settled, setSettled] = useState("");
  const open = useSharedValue(0);
  const latest = useRef({ key: target, game });
  const moving = target !== stage.key;
  const kind = stage.key.split(":")[0];
  const veiled = moving || settled !== stage.key;

  if (game && !moving && game !== stage.game) setStage({ key: target, game });
  if (kind !== "menu" && page !== "home") setPage("home");

  useEffect(() => {
    latest.current = { key: target, game };
  });

  useEffect(() => {
    void session.start().finally(() => setBooting(false));
    const join = (url?: string | null) => {
      const code = url?.match(/[?&]table=([A-Za-z0-9]{8})(?![A-Za-z0-9])/)?.[1];
      if (code && !session.getState().game)
        void session.act({ action: "join" }, code.toUpperCase());
    };
    Linking.getInitialURL()
      .then(join)
      .catch(() => {});
    const listener = Linking.addEventListener("url", ({ url }) => join(url));
    return () => {
      listener.remove();
      session.stop();
    };
  }, []);

  useEffect(() => {
    if (kind === "menu") void stats.load();
  }, [kind]);

  useEffect(() => {
    if (!moving) {
      open.set(
        withDelay(MOUNT_MS, withTiming(1, { duration: OPEN_MS, easing: Easing.out(Easing.cubic) })),
      );
      const timer = setTimeout(() => setSettled(stage.key), MOUNT_MS + OPEN_MS + 60);
      return () => clearTimeout(timer);
    }
    open.set(withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) }));
    const timer = setTimeout(() => setStage(latest.current), CLOSE_MS + 60);
    return () => clearTimeout(timer);
  }, [moving, target, stage.key, open]);

  return (
    <View style={styles.root}>
      <View style={styles.fill} collapsable={false} pointerEvents={moving ? "none" : "auto"}>
        {kind !== "match" && kind !== "demo" && <MenuBackdrop width={m.width} height={m.height} />}
        <LayoutAnimationConfig key={stage.key} skipExiting>
          <View style={styles.fill} collapsable={false}>
            {kind === "boot" && (
              <View style={[styles.fill, styles.centre, { gap: 14 * m.s }]}>
                <Spinner size={64 * m.s} />
                <Txt size={19 * m.s} color={colors.lilac}>
                  {t.home.returning}
                </Txt>
              </View>
            )}
            {kind === "menu" && (
              <Animated.View key={page} entering={fadeIn()} exiting={fadeOut} style={styles.fill}>
                {page === "home" && (
                  <Home
                    m={m}
                    onProfile={() => setPage("profile")}
                    onLeaderboard={() => setPage("leaderboard")}
                    onDemo={Demo ? () => setDemo(true) : undefined}
                  />
                )}
                {page === "profile" && <Profile m={m} onBack={() => setPage("home")} />}
                {page === "leaderboard" && <Leaderboard m={m} onBack={() => setPage("home")} />}
              </Animated.View>
            )}
            {kind === "lobby" && stage.game && (
              <Lobby m={m} game={stage.game} busy={busy} connection={connection} />
            )}
            {kind === "match" && stage.game && <Match m={m} code={stage.game.code} />}
            {kind === "demo" && Demo && <Demo onExit={() => setDemo(false)} />}
          </View>
        </LayoutAnimationConfig>
      </View>
      {veiled && (
        <View style={styles.fill} collapsable={false} pointerEvents="none">
          <Curtain open={open} width={m.width} height={m.height} />
        </View>
      )}
      <Toaster />
    </View>
  );
}

export function App() {
  const [fonts] = useFonts({ LilitaOne_400Regular });
  useClock();
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ReducedMotionConfig mode={ReduceMotion.Never} />
        <StatusBar style="light" />
        <View style={styles.root}>{fonts && <Shell />}</View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  fill: { ...StyleSheet.absoluteFill },
  centre: { alignItems: "center", justifyContent: "center" },
});
