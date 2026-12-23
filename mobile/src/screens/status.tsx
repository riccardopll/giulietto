import { View } from "react-native";
import Animated from "react-native-reanimated";
import { stats, useStats } from "../session/store";
import { t } from "../strings";
import { buttonSize, colors, surface, textSize } from "../theme";
import { box } from "../ui/box";
import { Button, Spinner } from "../ui/button";
import type { Metrics } from "../ui/metrics";
import { popIn } from "../ui/motion";
import { Panel } from "../ui/panel";
import { Txt } from "../ui/text";

export function Failed({ m, message }: { m: Metrics; message: string }) {
  const { loading } = useStats();
  return (
    <Animated.View entering={popIn()}>
      <Panel {...surface("card", m.s)} inner={[box.middle, { padding: 18 * m.s, gap: 12 * m.s }]}>
        <Txt size={textSize.body * m.s} center>
          {message}
        </Txt>
        <Button
          label={t.retry}
          width={150 * m.s}
          height={buttonSize.small * m.s}
          busy={loading}
          onPress={() => void stats.load()}
        />
      </Panel>
    </Animated.View>
  );
}

export function Loading({ m, label }: { m: Metrics; label: string }) {
  return (
    <View style={[box.middle, { paddingVertical: 28 * m.s, gap: 10 * m.s }]}>
      <Spinner size={42 * m.s} />
      <Txt size={textSize.body * m.s} color={colors.lilac}>
        {label}
      </Txt>
    </View>
  );
}
