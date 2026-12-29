import { LilitaOne_400Regular, useFonts } from "@expo-google-fonts/lilita-one";
import { useKeepAwake } from "expo-keep-awake";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  LayoutAnimationConfig,
  ReducedMotionConfig,
  ReduceMotion,
  runOnJS,
  useSharedValue,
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
import { Settings } from "./screens/settings";
import { Tutorial } from "./screens/tutorial";
import { inviteCode } from "./session/invite";
import { startNotifications, tappedTable } from "./session/notifications";
import { savedRoom, session, stats, useSession } from "./session/store";
import { useLocale } from "./strings";
import { colors } from "./theme";
import { useBack } from "./ui/back";
import { MenuBackdrop } from "./ui/backdrop";
import { Spinner } from "./ui/button";
import { CLOSE, Curtain, OPEN } from "./ui/curtain";
import { useMetrics } from "./ui/metrics";
import { afterPaint, fadeIn, fadeOut, pageIn } from "./ui/motion";
import { PAGES, TabBar, type Page } from "./ui/tab-bar";
import { Toaster } from "./ui/toaster";

const dev: typeof import("./screens/demo") | null =
  (process.env.EXPO_PUBLIC_VARIANT || "dev") === "dev" ? require("./screens/demo") : null;

const PAINT_MS = 50;
const WAIT_MS = 400;

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 200 });

type Offline = "demo" | "tutorial" | null;

function world(game: GameView | null, starting: boolean, offline: Offline) {
  if (starting) return "start";
  if (game) return `${game.phase === "lobby" ? "lobby" : "match"}:${game.code}`;
  return offline ?? "menu";
}

function ScreenOn() {
  useKeepAwake("table", { suppressDeactivateWarnings: true });
  return null;
}

function Shell({ invite }: { invite: string }) {
  useLocale();
  const m = useMetrics();
  const { game, busy, travelling, connection } = useSession();
  const [booting, setBooting] = useState(savedRoom !== "" || invite !== "");
  const [offline, setOffline] = useState<Offline>(null);
  const [page, setPage] = useState<Page>("home");
  const [came, setCame] = useState<Page | null>(null);
  const target = world(game, booting, offline);
  const [stage, setStage] = useState({ key: target, game });
  const [covered, setCovered] = useState(booting);
  const [ready, setReady] = useState("");
  const phase = useSharedValue(booting ? 1 : 0);
  const latest = useRef({ key: target, game });
  const moving = target !== stage.key;
  const away = travelling || moving;
  const kind = stage.key.split(":")[0];
  const playing = game ? game.phase !== "finished" : offline !== null;

  if (game && offline) setOffline(null);
  if (game && !moving && game !== stage.game) setStage({ key: target, game });
  if (kind !== "menu" && (page !== "home" || came !== "home")) {
    setPage("home");
    setCame("home");
  }
  const go = useCallback(
    (next: Page) => {
      setCame(page);
      setPage(next);
    },
    [page],
  );
  useBack(() => go(page === "settings" ? "profile" : "home"), kind === "menu" && page !== "home");

  useEffect(() => {
    latest.current = { key: target, game };
  });

  useEffect(() => afterPaint(() => setTimeout(SplashScreen.hide, PAINT_MS)), []);

  useEffect(() => {
    void session
      .start()
      .then(() => session.open(invite))
      .finally(() => setBooting(false));
    const listener = Linking.addEventListener("url", ({ url }) => {
      void session.open(inviteCode(url));
    });
    return () => {
      listener.remove();
      session.stop();
    };
  }, [invite]);

  useEffect(startNotifications, []);

  useEffect(() => {
    if (kind === "menu") void stats.load();
  }, [kind]);

  const onReady = useCallback(() => setReady(stage.key), [stage.key]);
  useEffect(() => {
    if (kind === "menu" || kind === "lobby") return afterPaint(onReady);
  }, [kind, onReady]);

  useEffect(() => {
    if (!away) return;
    if (phase.get() > 1) phase.set(2 - phase.get());
    phase.set(
      withTiming(1, CLOSE, (done) => {
        if (done) runOnJS(setCovered)(true);
      }),
    );
  }, [away, phase]);

  useEffect(() => {
    if (!covered || travelling) return;
    if (moving) setStage(latest.current);
    else if (ready === stage.key) {
      setCovered(false);
      phase.set(withTiming(2, OPEN));
    }
  }, [covered, travelling, moving, ready, stage.key, phase]);

  return (
    <View style={styles.root}>
      <View
        style={styles.fill}
        collapsable={false}
        pointerEvents={away || covered ? "none" : "auto"}
      >
        {(moving || ["menu", "lobby", "start"].includes(kind)) && (
          <MenuBackdrop width={m.width} height={m.height} />
        )}
        <LayoutAnimationConfig key={stage.key} skipExiting>
          <View style={styles.fill} collapsable={false}>
            {kind === "menu" && (
              <>
                <Animated.View
                  key={page}
                  entering={
                    came && came !== page
                      ? pageIn(PAGES.indexOf(page) > PAGES.indexOf(came))
                      : undefined
                  }
                  exiting={fadeOut}
                  style={styles.fill}
                >
                  {page === "home" && (
                    <>
                      <Home m={m} intro={!came} onTutorial={() => setOffline("tutorial")} />
                      {dev && <dev.DevButton onPress={() => setOffline("demo")} />}
                    </>
                  )}
                  {page === "leaderboard" && <Leaderboard m={m} />}
                  {page === "profile" && <Profile m={m} onSettings={() => go("settings")} />}
                  {page === "settings" && (
                    <Settings
                      m={m}
                      onBack={() => go("profile")}
                      onTutorial={() => setOffline("tutorial")}
                    />
                  )}
                </Animated.View>
                <TabBar m={m} page={page} onChange={go} />
              </>
            )}
            {kind === "lobby" && stage.game && (
              <Lobby m={m} game={stage.game} busy={busy || away} connection={connection} />
            )}
            {kind === "match" && stage.game && (
              <Match m={m} code={stage.game.code} onReady={onReady} />
            )}
            {kind === "tutorial" && <Tutorial onExit={() => setOffline(null)} onReady={onReady} />}
            {kind === "demo" && dev && (
              <dev.Demo onExit={() => setOffline(null)} onReady={onReady} />
            )}
          </View>
        </LayoutAnimationConfig>
      </View>
      <Curtain phase={phase} width={m.width} height={m.height} />
      {covered && (
        <Animated.View entering={fadeIn(WAIT_MS)} style={styles.wait} pointerEvents="none">
          <Spinner size={64 * m.s} />
        </Animated.View>
      )}
      <Toaster />
      {playing && <ScreenOn />}
    </View>
  );
}

export function App() {
  const [fonts] = useFonts({ LilitaOne_400Regular });
  const [invite, setInvite] = useState<string>();
  useEffect(() => {
    Linking.getInitialURL().then(
      (url) => setInvite(inviteCode(url) || tappedTable()),
      () => setInvite(tappedTable()),
    );
  }, []);
  useClock();
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ReducedMotionConfig mode={ReduceMotion.Never} />
        <StatusBar style="light" />
        <View style={styles.root}>
          {fonts && invite !== undefined && <Shell invite={invite} />}
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  fill: { ...StyleSheet.absoluteFill },
  wait: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
});
