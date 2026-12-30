import { useState } from "react";
import { Image, View } from "react-native";
import Animated from "react-native-reanimated";
import { avatars } from "../../../src/shared/avatars";
import { glyphs } from "../match/sprites";
import { stats, useSession, useStats } from "../session/store";
import { errorMessage, t } from "../strings";
import { colors, seatColors, surface, textSize } from "../theme";
import { Badge } from "../ui/badge";
import { box } from "../ui/box";
import { CornerButton } from "../ui/button";
import type { Metrics } from "../ui/metrics";
import { popIn, riseIn } from "../ui/motion";
import { LoginSheet } from "../ui/login-sheet";
import { NameSheet } from "../ui/name-sheet";
import { Page } from "../ui/page";
import { Panel } from "../ui/panel";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { toast } from "../ui/toast";
import { Finishes, Highlights } from "./stats";
import { Failed, Loading } from "./status";

export function Profile({ m, onSettings }: { m: Metrics; onSettings: () => void }) {
  const { name } = useSession();
  const { data, error, saving } = useStats();
  const [editing, setEditing] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);

  const save = async (next: string) => {
    try {
      await stats.save({ name: next, avatar: data?.profile.avatar ?? avatars[0] });
      return true;
    } catch (failure) {
      toast.show(errorMessage(failure), { id: "profile-error" });
      return false;
    }
  };

  return (
    <View style={box.grow}>
      <Page
        m={m}
        title={t.tabs.profile}
        right={<CornerButton s={m.s} icon={glyphs.gear} onPress={onSettings} />}
      >
        <Animated.View entering={popIn(40)} style={{ marginTop: 14 * m.s }}>
          <Tap onPress={() => setEditing(true)}>
            <Panel
              color={colors.tile}
              {...surface("card", m.s)}
              inner={[
                box.row,
                {
                  height: 84 * m.s,
                  gap: 12 * m.s,
                  paddingLeft: 118 * m.s,
                  paddingRight: 16 * m.s,
                },
              ]}
            >
              <View style={box.grow}>
                <Txt
                  size={textSize.heading * m.s}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}
                >
                  {name || t.guest}
                </Txt>
                {data && (
                  <View style={[box.row, { gap: 5 * m.s }]}>
                    <Image
                      source={{ uri: glyphs.trophy }}
                      style={{ width: 17 * m.s, height: 17 * m.s, tintColor: seatColors[0] }}
                    />
                    <Txt size={textSize.note * m.s} color={seatColors[0]}>
                      {data.place ? t.leaderboard.place(data.place) : t.leaderboard.unranked}
                    </Txt>
                  </View>
                )}
              </View>
              <Image
                source={{ uri: glyphs.pencil }}
                style={{ width: 22 * m.s, height: 22 * m.s, tintColor: colors.white }}
              />
            </Panel>
            <View style={[box.abs, { left: 14 * m.s, top: -12 * m.s }]}>
              <Badge size={92 * m.s} color={seatColors[0]} tilt={-5} />
            </View>
          </Tap>
        </Animated.View>
        {data ? (
          <>
            {!data.loggedIn && (
              <Animated.View entering={riseIn(80)}>
                <Tap onPress={() => setLoggingIn(true)}>
                  <Panel
                    color={colors.tile}
                    {...surface("row", m.s)}
                    inner={[
                      box.row,
                      { minHeight: 48 * m.s, paddingHorizontal: 14 * m.s, gap: 10 * m.s },
                    ]}
                  >
                    <Image
                      source={{ uri: glyphs.enter }}
                      style={{ width: 22 * m.s, height: 22 * m.s, tintColor: colors.white }}
                    />
                    <Txt size={textSize.label * m.s} style={box.grow}>
                      {t.login.hint}
                    </Txt>
                    <Image
                      source={{ uri: glyphs.next }}
                      style={{ width: 16 * m.s, height: 16 * m.s, tintColor: seatColors[0] }}
                    />
                  </Panel>
                </Tap>
              </Animated.View>
            )}
            <Animated.View entering={riseIn(140)}>
              <Panel {...surface("card", m.s)} inner={{ padding: 16 * m.s }}>
                <Finishes m={m} stats={data.player} />
              </Panel>
            </Animated.View>
            <Animated.View entering={riseIn(200)}>
              <Highlights m={m} stats={data.player} />
            </Animated.View>
          </>
        ) : error ? (
          <Failed m={m} message={t.profile.failed} />
        ) : (
          <Loading m={m} label={t.profile.loading} />
        )}
      </Page>
      {editing && (
        <NameSheet
          m={m}
          name={name}
          busy={saving}
          onSave={save}
          onClose={() => setEditing(false)}
        />
      )}
      {loggingIn && <LoginSheet m={m} onClose={() => setLoggingIn(false)} />}
    </View>
  );
}
