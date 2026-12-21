import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { avatars, type AvatarId } from "../../../src/shared/avatars";
import type { Profile as Saved } from "../../../src/shared/player-stats";
import { glyphs } from "../match/sprites";
import { savedAvatar, stats, useSession, useStats } from "../session/store";
import { errorMessage, t } from "../strings";
import { colors, seatColors } from "../theme";
import { useBack } from "../ui/back";
import { Badge } from "../ui/badge";
import { Burst } from "../ui/burst";
import { Button, Spinner } from "../ui/button";
import { Header } from "../ui/header";
import type { Metrics } from "../ui/metrics";
import { popIn, riseIn } from "../ui/motion";
import { NameSheet } from "../ui/name-sheet";
import { Panel, Plate } from "../ui/panel";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { toast } from "../ui/toast";
import { Rows, Tiles } from "./stats";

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

export function Profile({ m, onBack }: { m: Metrics; onBack: () => void }) {
  const { name } = useSession();
  const { data, error, saving } = useStats();
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState<AvatarId | null>(null);
  useBack(onBack);
  const avatar = data?.profile.avatar ?? savedAvatar;
  const shown = name || t.guest;

  const save = async (next: Partial<Saved>) => {
    try {
      await stats.save({ name: shown, avatar: avatar ?? avatars[0], ...next });
      return true;
    } catch (failure) {
      toast.show(errorMessage(failure), { id: "profile-error" });
      return false;
    }
  };
  const cell = (m.column - 28 * m.s - 4 * 7 * m.s) / avatars.length;
  const progress = data ? data.player.xp % 100 : 0;

  return (
    <View style={[styles.screen, { paddingTop: m.top }]}>
      <View style={{ paddingHorizontal: m.left }}>
        <Header m={m} title={t.profile.title} onBack={onBack} />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: m.left,
          paddingTop: 8 * m.s,
          paddingBottom: m.bottom + 12 * m.s,
          gap: 12 * m.s,
        }}
      >
        <Animated.View entering={popIn(40)} style={[styles.centre, { height: 188 * m.s }]}>
          <View style={styles.behind}>
            <Burst size={200 * m.s} color={colors.glow} />
          </View>
          <Badge size={112 * m.s} color={seatColors[0]} avatar={avatar} tilt={-4} />
        </Animated.View>
        <Animated.View entering={riseIn(60)}>
          <Panel
            radius={24 * m.s}
            drop={7 * m.s}
            inner={{ padding: 14 * m.s, paddingTop: 10 * m.s, gap: 9 * m.s }}
          >
            <View style={[styles.row, { gap: 8 * m.s }]}>
              <Txt
                size={27 * m.s}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
                style={styles.grow}
              >
                {shown}
              </Txt>
              <Button
                round
                icon={glyphs.pencil}
                color={colors.white}
                height={40 * m.s}
                onPress={() => setEditing(true)}
                accessibilityLabel={t.editName}
              />
            </View>
            {data ? (
              <View style={[styles.row, { gap: 10 * m.s }]}>
                <Plate
                  color={seatColors[0]}
                  radius={11 * m.s}
                  inner={{ paddingHorizontal: 9 * m.s, paddingVertical: 1.5 * m.s }}
                >
                  <Txt size={15 * m.s} caps>
                    {t.level(data.player.level)}
                  </Txt>
                </Plate>
                <View
                  accessibilityRole="progressbar"
                  accessibilityLabel={t.profile.progress}
                  accessibilityValue={{ min: 0, max: 100, now: progress }}
                  style={[styles.track, { height: 14 * m.s, borderRadius: 7 * m.s }]}
                >
                  {progress > 0 && (
                    <View
                      style={[
                        styles.bar,
                        { width: `${Math.max(progress, 8)}%`, borderRadius: 7 * m.s },
                      ]}
                    />
                  )}
                </View>
                <Txt size={13.5 * m.s} color={colors.lilac}>
                  {t.profile.xp(progress)}
                </Txt>
              </View>
            ) : (
              <Txt size={14.5 * m.s} color={colors.lilac}>
                {error ? t.profile.failed : t.profile.loading}
              </Txt>
            )}
          </Panel>
        </Animated.View>
        <Animated.View entering={riseIn(120)}>
          <Panel
            radius={22 * m.s}
            drop={6 * m.s}
            inner={{ padding: 14 * m.s, paddingTop: 10 * m.s, gap: 9 * m.s }}
          >
            <Txt size={15 * m.s} color={colors.lilac} caps>
              {t.profile.chooseAvatar}
            </Txt>
            <View style={[styles.row, { gap: 7 * m.s }]}>
              {avatars.map((id) => {
                const mine = id === avatar;
                return (
                  <Tap
                    key={id}
                    label={t.avatars[id]}
                    selected={mine}
                    disabled={saving}
                    onPress={() => {
                      if (mine) return;
                      setChoice(id);
                      void save({ avatar: id });
                    }}
                  >
                    <Badge
                      size={cell}
                      color={mine ? seatColors[0] : colors.muted}
                      avatar={id}
                      dim={saving && choice === id}
                    />
                    {saving && choice === id && (
                      <View style={[StyleSheet.absoluteFill, styles.centre]}>
                        <Spinner size={cell * 0.5} />
                      </View>
                    )}
                  </Tap>
                );
              })}
            </View>
          </Panel>
        </Animated.View>
        {data ? (
          <Animated.View entering={riseIn(180)}>
            <Panel radius={22 * m.s} drop={6 * m.s} inner={{ padding: 14 * m.s, gap: 12 * m.s }}>
              <Tiles m={m} stats={data.player} />
              <Rows m={m} stats={data.player} />
            </Panel>
          </Animated.View>
        ) : error ? (
          <Failed m={m} message={t.profile.failed} />
        ) : (
          <Loading m={m} label={t.profile.loading} />
        )}
      </ScrollView>
      {editing && (
        <NameSheet
          m={m}
          name={name}
          busy={saving}
          onSave={(next) => save({ name: next })}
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
  centre: { alignItems: "center", justifyContent: "center" },
  behind: { position: "absolute" },
  track: { flex: 1, backgroundColor: colors.socket, overflow: "hidden" },
  bar: { height: "100%", backgroundColor: seatColors[3] },
});
