import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { glyphs } from "../match/sprites";
import { session } from "../session/store";
import { t } from "../strings";
import { colors, seatColors } from "../theme";
import { Button } from "../ui/button";
import { pasteInvite, useCopiedLink } from "../ui/clipboard";
import { Logo } from "../ui/logo";
import type { Metrics } from "../ui/metrics";
import { popIn, popOut, riseIn } from "../ui/motion";
import { barSpace, RISE } from "../ui/tab-bar";
import { toast } from "../ui/toast";
import { Wheel } from "../ui/wheel";

const HERO = 521;

export function Home({
  m,
  busy,
  intro,
  onDemo,
}: {
  m: Metrics;
  busy: boolean;
  intro: boolean;
  onDemo?: () => void;
}) {
  const [pending, setPending] = useState<"match" | "create" | "join">("match");
  const foot = barSpace(m) + RISE + 14 * m.s;
  const actions = 180 * m.s;
  const hero = m.height - m.top - foot - actions;
  const u = Math.min(m.width / 402, hero / HERO);
  const [copied, dismiss] = useCopiedLink();
  const enter = (action: typeof pending, code = "") => {
    setPending(action);
    void session.act({ action }, code);
  };
  const joinCopied = async () => {
    const code = await pasteInvite().catch(() => "");
    dismiss();
    if (code) enter("join", code);
    else toast.show(t.home.noInvite, { id: "game-error" });
  };
  const spinning = (action: typeof pending) => busy && pending === action;

  return (
    <View style={styles.screen}>
      <View style={[styles.hero, { top: m.top, height: hero }]}>
        <Wheel card={182 * u} radius={455 * u} sink={HERO * u - hero + 88 * u} intro={intro} />
      </View>
      <View pointerEvents="none" style={[styles.logo, { top: m.top + 315 * u }]}>
        <Logo width={392 * u} intro={intro} />
      </View>
      <View style={[styles.actions, { left: m.left, right: m.left, bottom: foot, gap: 14 * m.s }]}>
        {copied && (
          <Animated.View
            entering={popIn(intro ? 560 : 0)}
            exiting={popOut()}
            style={[styles.copied, { bottom: actions + 14 * m.s }]}
          >
            <Button
              label={t.home.joinCopied}
              icon={glyphs.link}
              color={seatColors[3]}
              height={44 * m.s}
              text={18 * m.s}
              disabled={busy}
              onPress={() => void joinCopied()}
            />
          </Animated.View>
        )}
        <Animated.View entering={intro ? riseIn(420) : undefined}>
          <Button
            label={t.home.findGame}
            height={84 * m.s}
            text={34 * m.s}
            busy={spinning("match")}
            disabled={busy && !spinning("match")}
            onPress={() => enter("match")}
          />
        </Animated.View>
        <Animated.View entering={intro ? riseIn(490) : undefined}>
          <Button
            label={t.home.createLobby}
            color={seatColors[2]}
            height={66 * m.s}
            text={26 * m.s}
            busy={spinning("create")}
            disabled={busy && !spinning("create")}
            onPress={() => enter("create")}
          />
        </Animated.View>
      </View>
      {onDemo && (
        <View style={[styles.dev, { top: m.top, right: m.left }]}>
          <Button label="Dev" color={colors.lilac} height={40 * m.s} onPress={onDemo} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hero: { position: "absolute", left: 0, right: 0 },
  logo: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  actions: { position: "absolute" },
  copied: { position: "absolute", alignSelf: "center" },
  dev: { position: "absolute" },
});
