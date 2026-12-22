import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { avatars } from "../../../src/shared/avatars";
import { glyphs } from "../match/sprites";
import { stats, useSession, useStats } from "../session/store";
import { errorMessage, t } from "../strings";
import { colors, seatColors } from "../theme";
import { Badge } from "../ui/badge";
import { Button, Spinner } from "../ui/button";
import type { Metrics } from "../ui/metrics";
import { popIn, riseIn } from "../ui/motion";
import { NameSheet } from "../ui/name-sheet";
import { Page } from "../ui/page";
import { Panel } from "../ui/panel";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { toast } from "../ui/toast";
import { Finishes, Highlights } from "./stats";

export function Failed({ m, message }: { m: Metrics; message: string }) {
  const { loading } = useStats();
  return (
    <Animated.View entering={popIn()}>
      <Panel
        radius={22 * m.s}
        drop={6 * m.s}
        inner={[styles.centre, { padding: 18 * m.s, gap: 12 * m.s }]}
      >
        <Txt size={17 * m.s} center style={{ lineHeight: 23 * m.s }}>
          {message}
        </Txt>
        <Button
          label={t.retry}
          width={150 * m.s}
          height={48 * m.s}
          busy={loading}
          onPress={() => void stats.load()}
        />
      </Panel>
    </Animated.View>
  );
}

export function Loading({ m, label }: { m: Metrics; label: string }) {
  return (
    <View style={[styles.centre, { paddingVertical: 28 * m.s, gap: 10 * m.s }]}>
      <Spinner size={42 * m.s} />
      <Txt size={16 * m.s} color={colors.lilac}>
        {label}
      </Txt>
    </View>
  );
}

export function Profile({ m, onSettings }: { m: Metrics; onSettings: () => void }) {
  const { name } = useSession();
  const { data, error, saving } = useStats();
  const [editing, setEditing] = useState(false);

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
    <View style={styles.screen}>
      <Page
        m={m}
        title={t.tabs.profile}
        right={
          <Button
            round
            icon={glyphs.gear}
            color={colors.white}
            height={44 * m.s}
            onPress={onSettings}
            accessibilityLabel={t.settings.title}
          />
        }
      >
        <Animated.View entering={popIn(40)} style={{ marginTop: 14 * m.s }}>
          <Tap label={t.editName} onPress={() => setEditing(true)}>
            <Panel
              color={colors.tile}
              radius={22 * m.s}
              drop={6 * m.s}
              inner={[
                styles.row,
                {
                  height: 84 * m.s,
                  gap: 12 * m.s,
                  paddingLeft: 118 * m.s,
                  paddingRight: 16 * m.s,
                },
              ]}
            >
              <View style={styles.grow}>
                <Txt size={26 * m.s} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                  {name || t.guest}
                </Txt>
                {data && (
                  <View style={[styles.row, { gap: 5 * m.s }]}>
                    <Image
                      source={{ uri: glyphs.trophy }}
                      style={{ width: 17 * m.s, height: 17 * m.s, tintColor: seatColors[0] }}
                    />
                    <Txt size={15 * m.s} color={seatColors[0]}>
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
            <View style={[styles.avatar, { left: 14 * m.s, top: -12 * m.s }]}>
              <Badge size={92 * m.s} color={seatColors[0]} tilt={-5} />
            </View>
          </Tap>
        </Animated.View>
        {data ? (
          <>
            <Animated.View entering={riseIn(80)}>
              <Panel radius={22 * m.s} drop={6 * m.s} inner={{ padding: 16 * m.s }}>
                <Finishes m={m} stats={data.player} />
              </Panel>
            </Animated.View>
            <Animated.View entering={riseIn(140)}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  grow: { flex: 1 },
  avatar: { position: "absolute" },
  centre: { alignItems: "center", justifyContent: "center" },
});
