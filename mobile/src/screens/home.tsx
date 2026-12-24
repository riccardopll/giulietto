import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { glyphs } from "../match/sprites";
import { recall, remember } from "../session/identity";
import { session } from "../session/store";
import { t } from "../strings";
import { buttonSize, ink, seatColors, textSize } from "../theme";
import { box } from "../ui/box";
import { Bubble } from "../ui/bubble";
import { Button, CornerButton } from "../ui/button";
import { pasteInvite, useCopiedLink } from "../ui/clipboard";
import { Logo } from "../ui/logo";
import type { Metrics } from "../ui/metrics";
import { popIn, popOut, riseIn } from "../ui/motion";
import { barSpace, RISE } from "../ui/tab-bar";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { toast } from "../ui/toast";
import { Wheel } from "../ui/wheel";

const HERO = 521;

export function Home({
  m,
  intro,
  onTutorial,
}: {
  m: Metrics;
  intro: boolean;
  onTutorial: () => void;
}) {
  const foot = barSpace(m) + RISE + 30 * m.s;
  const actions = 180 * m.s;
  const hero = m.height - m.top - foot - actions;
  const u = Math.min(m.width / 402, hero / HERO);
  const [copied, dismiss] = useCopiedLink();
  const [tip] = useState(() => !recall("tutorial"));
  useEffect(() => () => remember("tutorial", "seen"), []);
  const joinCopied = async () => {
    const code = await pasteInvite().catch(() => "");
    dismiss();
    if (code) void session.act({ action: "join" }, code);
    else toast.show(t.home.noInvite, { id: "game-error" });
  };

  return (
    <View style={box.grow}>
      <View style={[styles.hero, { top: m.top, height: hero }]}>
        <Wheel card={182 * u} radius={455 * u} sink={HERO * u - hero + 88 * u} intro={intro} />
      </View>
      <View pointerEvents="none" style={[styles.logo, { top: m.top + 315 * u }]}>
        <Logo width={392 * u} intro={intro} />
      </View>
      <View style={[box.abs, { left: m.left, right: m.left, bottom: foot, gap: 14 * m.s }]}>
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
              height={buttonSize.small * m.s}
              onPress={() => void joinCopied()}
            />
          </Animated.View>
        )}
        <Animated.View entering={intro ? riseIn(420) : undefined}>
          <Button
            label={t.home.playOnline}
            icon={glyphs.globe}
            slot={84 * m.s}
            height={buttonSize.hero * m.s}
            onPress={() => void session.act({ action: "match" })}
          />
        </Animated.View>
        <Animated.View entering={intro ? riseIn(490) : undefined}>
          <Button
            label={t.home.playFriends}
            icon={glyphs.people}
            slot={84 * m.s}
            color={seatColors[2]}
            height={buttonSize.large * m.s}
            onPress={() => void session.act({ action: "create" })}
          />
        </Animated.View>
      </View>
      <View style={[box.abs, { top: m.top + 6 * m.s, left: m.left }]}>
        <CornerButton s={m.s} icon={glyphs.help} label={t.tutorial.title} onPress={onTutorial} />
      </View>
      {tip && (
        <Animated.View
          entering={popIn(intro ? 900 : 0)}
          style={[box.abs, { top: m.top + 66 * m.s, left: m.left - 6 * m.s }]}
        >
          <Tap label={t.tutorial.tip} onPress={onTutorial}>
            <Bubble
              u={m.s}
              tail={28 * m.s}
              up
              inner={{ paddingHorizontal: 14 * m.s, paddingVertical: 10 * m.s }}
            >
              <Txt size={textSize.label * m.s} color={ink} style={{ width: 176 * m.s }}>
                {t.tutorial.tip}
              </Txt>
            </Bubble>
          </Tap>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { position: "absolute", left: 0, right: 0 },
  logo: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  copied: { position: "absolute", alignSelf: "center" },
});
