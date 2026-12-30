import { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { avatars } from "../../../src/shared/avatars";
import { glyphs } from "../match/sprites";
import { stats, useSession, useStats } from "../session/store";
import { errorMessage, t } from "../strings";
import { surface } from "../theme";
import { box } from "../ui/box";
import { CornerButton } from "../ui/button";
import type { Metrics } from "../ui/metrics";
import { popIn, riseIn } from "../ui/motion";
import { canLogIn, LoginSheet } from "../ui/login-sheet";
import { NameSheet } from "../ui/name-sheet";
import { Page } from "../ui/page";
import { Panel } from "../ui/panel";
import { toast } from "../ui/toast";
import { GuestCard, PlayerCard } from "./profile-card";
import { Finishes, Highlights } from "./stats";
import { Failed, Loading } from "./status";

export function Profile({ m, onSettings }: { m: Metrics; onSettings: () => void }) {
  const { name } = useSession();
  const { data, loggedIn, error, saving } = useStats();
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

  const card = { m, name, data, onEdit: () => setEditing(true) };

  return (
    <View style={box.grow}>
      <Page
        m={m}
        title={t.tabs.profile}
        right={<CornerButton s={m.s} icon={glyphs.gear} onPress={onSettings} />}
      >
        <Animated.View entering={popIn(40)} style={{ marginTop: 14 * m.s }}>
          {loggedIn || !canLogIn ? (
            <PlayerCard {...card} />
          ) : (
            <GuestCard {...card} onLogIn={() => setLoggingIn(true)} />
          )}
        </Animated.View>
        {data ? (
          <>
            <Animated.View entering={riseIn(80)}>
              <Panel {...surface("card", m.s)} inner={{ padding: 16 * m.s }}>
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
      {loggingIn && <LoginSheet m={m} onClose={() => setLoggingIn(false)} />}
    </View>
  );
}
