import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { avatars } from "../../../src/shared/avatars";
import { glyphs } from "../match/sprites";
import { stats, useSession, useStats } from "../session/store";
import { errorMessage, t } from "../strings";
import { colors, ink, seatColors } from "../theme";
import { Button, Spinner } from "../ui/button";
import type { Metrics } from "../ui/metrics";
import { popIn, riseIn } from "../ui/motion";
import { NameSheet } from "../ui/name-sheet";
import { Page } from "../ui/page";
import { Panel } from "../ui/panel";
import { PlayerCard } from "../ui/player-card";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { toast } from "../ui/toast";
import { Finishes, Rows, Tiles } from "./stats";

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

export function Profile({ m }: { m: Metrics }) {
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
  const progress = data ? data.player.xp % 100 : 0;

  return (
    <View style={styles.screen}>
      <Page m={m} title={t.tabs.profile}>
        <Animated.View entering={popIn(40)} style={[styles.hero, { height: 326 * m.s }]}>
          <PlayerCard width={208 * m.s} level={data?.player.level} />
          <Tap
            label={t.editName}
            onPress={() => setEditing(true)}
            style={[styles.name, { maxWidth: m.column }]}
          >
            <Panel
              radius={20 * m.s}
              drop={6 * m.s}
              tilt={1.5}
              inner={[
                styles.row,
                { gap: 10 * m.s, paddingHorizontal: 18 * m.s, paddingVertical: 8 * m.s },
              ]}
            >
              <Txt size={27 * m.s} numberOfLines={1} style={styles.shrink}>
                {name || t.guest}
              </Txt>
              <Image
                source={{ uri: glyphs.pencil }}
                style={{ width: 22 * m.s, height: 22 * m.s, tintColor: seatColors[0] }}
              />
            </Panel>
          </Tap>
        </Animated.View>
        {data ? (
          <>
            <Animated.View
              entering={riseIn(80)}
              style={[styles.row, { gap: 10 * m.s, paddingHorizontal: 4 * m.s }]}
            >
              <Txt size={17 * m.s}>{t.level(data.player.level)}</Txt>
              <View
                accessibilityRole="progressbar"
                accessibilityLabel={t.profile.progress}
                accessibilityValue={{ min: 0, max: 100, now: progress }}
                style={[
                  styles.track,
                  { height: 16 * m.s, borderRadius: 8 * m.s, padding: 3 * m.s },
                ]}
              >
                {progress > 0 && (
                  <View
                    style={[
                      styles.bar,
                      { width: `${Math.max(progress, 6)}%`, borderRadius: 5 * m.s },
                    ]}
                  />
                )}
              </View>
              <Txt size={14 * m.s} color={colors.lilac}>
                {t.profile.xp(progress)}
              </Txt>
            </Animated.View>
            <Animated.View entering={riseIn(140)}>
              <Panel radius={22 * m.s} drop={6 * m.s} inner={{ padding: 14 * m.s, gap: 14 * m.s }}>
                <Tiles m={m} stats={data.player} />
                <Finishes m={m} stats={data.player} />
                <Rows m={m} stats={data.player} />
              </Panel>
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
  shrink: { flexShrink: 1 },
  hero: { alignItems: "center" },
  name: { position: "absolute", bottom: 0 },
  centre: { alignItems: "center", justifyContent: "center" },
  track: { flex: 1, backgroundColor: ink },
  bar: { height: "100%", backgroundColor: seatColors[3] },
});
