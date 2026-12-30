import type { ReactNode } from "react";
import { Image, View } from "react-native";
import type { StatsResponse } from "../../../src/shared/player-stats";
import { glyphs } from "../match/sprites";
import { t } from "../strings";
import { colors, ink, seatColors, surface, textSize } from "../theme";
import { Badge } from "../ui/badge";
import { box } from "../ui/box";
import type { Metrics } from "../ui/metrics";
import { Panel } from "../ui/panel";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";

type CardProps = { m: Metrics; name: string; data: StatsResponse | null; onEdit: () => void };

export function PlayerCard({
  m,
  name,
  data,
  onEdit,
  children,
}: CardProps & { children?: ReactNode }) {
  return (
    <Tap onPress={onEdit}>
      <Panel color={colors.tile} {...surface("card", m.s)}>
        <View
          style={[
            box.row,
            { height: 84 * m.s, gap: 12 * m.s, paddingLeft: 110 * m.s, paddingRight: 16 * m.s },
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
            <View style={[box.row, { gap: 5 * m.s, opacity: data ? 1 : 0 }]}>
              <Image
                source={{ uri: glyphs.trophy }}
                style={{ width: 17 * m.s, height: 17 * m.s, tintColor: seatColors[0] }}
              />
              <Txt size={textSize.note * m.s} color={seatColors[0]}>
                {data?.place ? t.leaderboard.place(data.place) : t.leaderboard.unranked}
              </Txt>
            </View>
          </View>
          <Image
            source={{ uri: glyphs.pencil }}
            style={{ width: 22 * m.s, height: 22 * m.s, tintColor: colors.white }}
          />
        </View>
        {children}
      </Panel>
      <View style={[box.abs, { left: 14 * m.s, top: -12 * m.s }]}>
        <Badge size={84 * m.s} color={seatColors[0]} tilt={-5} />
      </View>
    </Tap>
  );
}

export function GuestCard({ onLogIn, ...card }: CardProps & { onLogIn: () => void }) {
  const { m } = card;
  const { radius, rim } = surface("card", m.s);
  return (
    <PlayerCard {...card}>
      <View style={{ height: rim, backgroundColor: ink }} />
      <Tap
        onPress={onLogIn}
        inner={[
          box.row,
          {
            height: 46 * m.s,
            paddingHorizontal: 14 * m.s,
            gap: 10 * m.s,
            backgroundColor: colors.violet,
            borderBottomLeftRadius: radius - rim,
            borderBottomRightRadius: radius - rim,
          },
        ]}
      >
        <Image
          source={{ uri: glyphs.enter }}
          style={{ width: 22 * m.s, height: 22 * m.s, tintColor: colors.lilac }}
        />
        <Txt size={textSize.label * m.s} color={colors.lilac} style={box.grow}>
          {t.login.hint}
        </Txt>
        <Image
          source={{ uri: glyphs.next }}
          style={{ width: 16 * m.s, height: 16 * m.s, tintColor: colors.lilac }}
        />
      </Tap>
    </PlayerCard>
  );
}
