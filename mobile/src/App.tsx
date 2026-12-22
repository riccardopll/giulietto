import { makeImageFromView, type SkImage } from "@shopify/react-native-skia";
import { LilitaOne_400Regular, useFonts } from "@expo-google-fonts/lilita-one";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  Easing,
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
import { inviteCode } from "./session/invite";
import { savedRoom, session, stats, useSession } from "./session/store";
import { useLocale } from "./strings";
import { colors } from "./theme";
import { useBack } from "./ui/back";
import { MenuBackdrop } from "./ui/backdrop";
import { Spinner } from "./ui/button";
import { Curtain, OPEN_MS, PAINT_MS } from "./ui/curtain";
import { useMetrics } from "./ui/metrics";
import { afterPaint, fadeIn, fadeOut, pageIn } from "./ui/motion";
import { PAGES, TabBar, type Page } from "./ui/tab-bar";
import { Toaster } from "./ui/toaster";

const Demo: typeof import("./screens/demo").Demo | null =
  process.env.EXPO_PUBLIC_DEV_TOOLS === "1" ? require("./screens/demo").Demo : null;

const TOUCH_MS = 1500;
const WAIT_MS = 500;

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 200 });

function world(game: GameView | null, starting: boolean, demo: boolean) {
  if (starting) return "start";
  if (demo) return "demo";
  if (game) return `${game.phase === "lobby" ? "lobby" : "match"}:${game.code}`;
  return "menu";
}

function Shell() {
  useLocale();
  const m = useMetrics();
  const { game, busy, connection } = useSession();
  const [booting, setBooting] = useState(savedRoom !== "");
  const [demo, setDemo] = useState(false);
  const [page, setPage] = useState<Page>("home");
  const [came, setCame] = useState<Page | null>(null);
  const target = world(game, booting, demo);
  const [stage, setStage] = useState({ key: target, game });
  const [shot, setShot] = useState<SkImage | null>(null);
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  const holder = useRef<never>(null);
  const touch = useRef({ x: 0, y: 0, at: 0 });
  const open = useSharedValue(0);
  const latest = useRef({ key: target, game });
  const moving = target !== stage.key;
  const waiting = busy || (moving && !demo);
  const kind = stage.key.split(":")[0];

  if (game && !moving && game !== stage.game) setStage({ key: target, game });
  if (kind !== "menu" && (page !== "home" || came)) {
    setPage("home");
    setCame(null);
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
    void session.start().finally(() => setBooting(false));
    const join = (url?: string | null) => {
      const code = inviteCode(url);
      if (code && !session.getState().game) void session.act({ action: "join" }, code);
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

  const lift = useCallback(() => {
    open.set(
      withTiming(1, { duration: OPEN_MS, easing: Easing.out(Easing.quad) }, (done) => {
        if (done) runOnJS(setShot)(null);
      }),
    );
  }, [open]);

  useEffect(() => {
    if (kind === "menu" || kind === "lobby") return afterPaint(lift);
  }, [kind, stage.key, lift]);

  useEffect(() => {
    if (!moving) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void makeImageFromView(holder)
      .catch(() => null)
      .then((image) => {
        if (!live) return;
        const { x, y, at } = touch.current;
        const recent = Date.now() - at < TOUCH_MS;
        open.set(0);
        setFrom(recent ? { x, y } : null);
        setShot(image);
        timer = setTimeout(() => setStage(latest.current), PAINT_MS);
      });
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [moving, target, open]);

  return (
    <View
      style={styles.root}
      onTouchStart={({ nativeEvent: { pageX, pageY } }) => {
        touch.current = { x: pageX, y: pageY, at: Date.now() };
      }}
    >
      <View
        ref={holder}
        style={styles.fill}
        collapsable={false}
        pointerEvents={moving ? "none" : "auto"}
      >
        {(moving || (kind !== "match" && kind !== "demo")) && (
          <MenuBackdrop width={m.width} height={m.height} />
        )}
        <LayoutAnimationConfig key={stage.key} skipExiting>
          <View style={styles.fill} collapsable={false}>
            {kind === "start" && (
              <Animated.View entering={fadeIn(WAIT_MS)} style={styles.wait}>
                <Spinner size={64 * m.s} />
              </Animated.View>
            )}
            {kind === "menu" && (
              <>
                <Animated.View
                  key={page}
                  entering={came ? pageIn(PAGES.indexOf(page) > PAGES.indexOf(came)) : undefined}
                  exiting={fadeOut}
                  style={styles.fill}
                >
                  {page === "home" && (
                    <Home
                      m={m}
                      busy={waiting}
                      intro={!came}
                      onDemo={Demo ? () => setDemo(true) : undefined}
                    />
                  )}
                  {page === "leaderboard" && <Leaderboard m={m} />}
                  {page === "profile" && <Profile m={m} onSettings={() => go("settings")} />}
                  {page === "settings" && <Settings m={m} onBack={() => go("profile")} />}
                </Animated.View>
                <TabBar m={m} page={page} onChange={go} />
              </>
            )}
            {kind === "lobby" && stage.game && (
              <Lobby m={m} game={stage.game} busy={waiting} connection={connection} />
            )}
            {kind === "match" && stage.game && (
              <Match m={m} code={stage.game.code} onReady={lift} />
            )}
            {kind === "demo" && Demo && <Demo onExit={() => setDemo(false)} onReady={lift} />}
          </View>
        </LayoutAnimationConfig>
      </View>
      {shot && (
        <View style={styles.fill} collapsable={false} pointerEvents="none">
          <Curtain
            shot={shot}
            open={open}
            x={from?.x ?? m.width / 2}
            y={from?.y ?? m.height / 2}
            width={m.width}
            height={m.height}
          />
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
  wait: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
});
