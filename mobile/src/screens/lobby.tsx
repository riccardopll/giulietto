import { useEffect, useState } from "react";
import { Image, ScrollView, Share, StyleSheet, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import {
  MAX_STARTING_LIVES,
  MAX_TURN_SECONDS,
  MIN_TURN_SECONDS,
  type GameView,
} from "../../../src/shared/game";
import { INVITE_URL } from "../config";
import { glyphs, sprites } from "../match/sprites";
import { session } from "../session/store";
import { t } from "../strings";
import { colors, ink, seatColors } from "../theme";
import { useBack } from "../ui/back";
import { Badge } from "../ui/badge";
import { Button, Spinner } from "../ui/button";
import { copyInvite } from "../ui/clipboard";
import { Header } from "../ui/header";
import type { Metrics } from "../ui/metrics";
import { fadeIn, popIn, popOut, riseIn } from "../ui/motion";
import { NameSheet } from "../ui/name-sheet";
import { Panel, Plate } from "../ui/panel";
import { Sheet, SheetActions } from "../ui/sheet";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { LeaveSheet } from "./leave";

const SEATS = 6;
const TIMES = Array.from(
  { length: (MAX_TURN_SECONDS - MIN_TURN_SECONDS) / 5 + 1 },
  (_, index) => MIN_TURN_SECONDS + index * 5,
);
type Player = GameView["players"][number];

function Tag({ m, label, color }: { m: Metrics; label: string; color: string }) {
  return (
    <View
      style={{
        borderRadius: 7 * m.s,
        paddingHorizontal: 6 * m.s,
        paddingVertical: 1 * m.s,
        backgroundColor: color,
      }}
    >
      <Txt size={11.5 * m.s} color={ink} caps>
        {label}
      </Txt>
    </View>
  );
}

function SeatRow({
  m,
  player,
  color,
  host,
  you,
  canKick,
  busy,
  onRename,
  onKick,
}: {
  m: Metrics;
  player: Player;
  color: string;
  host: boolean;
  you: boolean;
  canKick: boolean;
  busy: boolean;
  onRename: () => void;
  onKick: () => void;
}) {
  return (
    <Animated.View entering={popIn()} exiting={popOut()} layout={LinearTransition.duration(180)}>
      <Plate
        color={color}
        radius={17 * m.s}
        rim={3}
        inner={[
          styles.row,
          { height: 46 * m.s, paddingLeft: 8 * m.s, paddingRight: 6 * m.s, gap: 8 * m.s },
        ]}
      >
        <View style={{ marginTop: -3 * m.s }}>
          <Badge size={34 * m.s} color={color} bot={player.bot} tilt={-4} />
        </View>
        <View style={[styles.grow, styles.row, { gap: 6 * m.s }]}>
          <Txt
            size={18 * m.s}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={styles.shrink}
          >
            {player.name}
          </Txt>
          {you && <Tag m={m} label={t.you} color={seatColors[0]} />}
          {host && <Tag m={m} label={t.lobby.host} color={colors.lilac} />}
          {player.bot && <Tag m={m} label={t.lobby.bot} color={colors.lilac} />}
        </View>
        {!player.bot && !player.connected && (
          <Image source={{ uri: sprites.offline }} style={{ width: 26 * m.s, height: 26 * m.s }} />
        )}
        {you && (
          <Button
            round
            icon={glyphs.pencil}
            color={colors.white}
            height={32 * m.s}
            disabled={busy}
            onPress={onRename}
            accessibilityLabel={t.editName}
          />
        )}
        {canKick && (
          <Button
            round
            icon={glyphs.close}
            color={colors.heart}
            height={32 * m.s}
            disabled={busy}
            onPress={onKick}
            accessibilityLabel={t.lobby.remove(player.name)}
          />
        )}
      </Plate>
    </Animated.View>
  );
}

function OpenSeat({
  m,
  add,
  busy,
  onAdd,
}: {
  m: Metrics;
  add: boolean;
  busy: boolean;
  onAdd: () => void;
}) {
  const body = (
    <View
      style={[
        styles.row,
        styles.open,
        {
          height: 46 * m.s + 6,
          borderRadius: 17 * m.s,
          paddingLeft: 11 * m.s,
          gap: 10 * m.s,
          borderColor: add ? colors.lilac : colors.muted,
        },
      ]}
    >
      <View
        style={[
          styles.slot,
          { width: 30 * m.s, height: 30 * m.s, borderRadius: 10 * m.s },
          add && { backgroundColor: colors.lilac },
        ]}
      >
        {add &&
          (busy ? (
            <Spinner size={22 * m.s} />
          ) : (
            <Image source={{ uri: glyphs.plus }} style={{ width: 18 * m.s, height: 18 * m.s }} />
          ))}
      </View>
      <Txt size={17 * m.s} color={add ? colors.white : colors.faint} caps={add}>
        {add ? t.lobby.addBot : t.lobby.openSeat}
      </Txt>
    </View>
  );
  return (
    <Animated.View entering={fadeIn()} layout={LinearTransition.duration(180)}>
      {add ? (
        <Tap label={t.lobby.addBot} disabled={busy} onPress={onAdd}>
          {body}
        </Tap>
      ) : (
        body
      )}
    </Animated.View>
  );
}

export function Lobby({
  m,
  game,
  busy,
  connection,
}: {
  m: Metrics;
  game: GameView;
  busy: boolean;
  connection: string;
}) {
  const [renaming, setRenaming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState("");
  useBack(() => setLeaving(true));
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const host = game.host === game.you;
  const viewer = Math.max(
    0,
    game.players.findIndex((player) => player.id === game.you),
  );
  const count = game.players.length;
  const target = game.players.find((player) => player.id === removing);
  const link = `${INVITE_URL}${game.code}`;
  const run = (name: string, input: Parameters<typeof session.act>[0]) => {
    setPending(name);
    return session.act(input);
  };
  const spinning = (name: string) => busy && pending === name;
  const chip = (m.column - 8 - 28 * m.s - (TIMES.length - 1) * 6 * m.s) / TIMES.length;

  return (
    <View style={[styles.screen, { paddingTop: m.top, paddingBottom: m.bottom }]}>
      <View style={{ paddingHorizontal: m.left }}>
        <Header
          m={m}
          title={t.lobby.title}
          onBack={() => void run("leave", { action: "leave" })}
          backIcon={glyphs.exit}
          backLabel={t.table.leave}
        >
          <View style={[styles.access, { width: 48 * m.s }]}>
            <Image
              source={{ uri: game.public ? glyphs.globe : glyphs.lock }}
              style={{ width: 24 * m.s, height: 24 * m.s, tintColor: colors.lilac }}
            />
            <Txt size={11 * m.s} color={colors.lilac} caps center style={{ width: 64 * m.s }}>
              {game.public ? t.lobby.public : t.lobby.private}
            </Txt>
          </View>
        </Header>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: m.left,
          paddingTop: 8 * m.s,
          paddingBottom: 10 * m.s,
          gap: 10 * m.s,
        }}
      >
        <Animated.View entering={riseIn(40)}>
          <Panel
            radius={22 * m.s}
            drop={6 * m.s}
            inner={[styles.row, { padding: 12 * m.s, paddingLeft: 16 * m.s, gap: 10 * m.s }]}
          >
            <View style={styles.grow}>
              <Txt size={13.5 * m.s} color={colors.lilac} caps>
                {t.lobby.tableCode}
              </Txt>
              <Txt
                size={29 * m.s}
                color={seatColors[0]}
                numberOfLines={1}
                adjustsFontSizeToFit
                selectable
                style={{ letterSpacing: 2 * m.s }}
              >
                {game.code}
              </Txt>
            </View>
            <Button
              round
              icon={copied ? glyphs.check : glyphs.copy}
              color={copied ? seatColors[3] : colors.white}
              height={48 * m.s}
              onPress={() => {
                void copyInvite(game.code).then(() => setCopied(true));
              }}
              accessibilityLabel={copied ? t.lobby.copied : t.lobby.copyLink}
            />
            <Button
              label={t.lobby.invite}
              icon={glyphs.share}
              height={48 * m.s}
              text={19 * m.s}
              onPress={() => {
                void Share.share({ message: t.lobby.share(link) }).catch(() => {});
              }}
            />
          </Panel>
        </Animated.View>
        <Animated.View entering={riseIn(100)} style={{ gap: 6 * m.s }}>
          {game.players.map((player, index) => (
            <SeatRow
              key={player.id}
              m={m}
              player={player}
              color={seatColors[(index - viewer + count) % count]}
              host={player.id === game.host}
              you={player.id === game.you}
              canKick={host && player.id !== game.you}
              busy={busy}
              onRename={() => setRenaming(true)}
              onKick={() =>
                player.bot
                  ? void run("kick", { action: "kick", playerId: player.id })
                  : setRemoving(player.id)
              }
            />
          ))}
          {Array.from({ length: SEATS - count }, (_, index) => (
            <OpenSeat
              key={`open-${count + index}`}
              m={m}
              add={host && index === 0}
              busy={spinning("addBot")}
              onAdd={() => void run("addBot", { action: "addBot" })}
            />
          ))}
        </Animated.View>
        <Animated.View entering={riseIn(160)}>
          <Panel
            radius={22 * m.s}
            drop={6 * m.s}
            inner={{ padding: 14 * m.s, paddingTop: 6 * m.s, gap: 4 * m.s }}
          >
            <View style={styles.row}>
              <Txt size={15 * m.s} color={colors.lilac} caps style={styles.grow}>
                {t.lobby.startingLives}
              </Txt>
              <View style={styles.row} accessibilityLabel={t.lives(game.startingLives)}>
                {Array.from({ length: MAX_STARTING_LIVES }, (_, index) => {
                  const heart = (
                    <Image
                      source={{
                        uri: index < game.startingLives ? sprites.heart : sprites.socket,
                      }}
                      style={{ width: 34 * m.s, height: 34 * m.s }}
                    />
                  );
                  return host ? (
                    <Tap
                      key={index}
                      label={t.lobby.lifeCount(index + 1)}
                      selected={index + 1 === game.startingLives}
                      disabled={busy}
                      inner={{ paddingVertical: 5 * m.s, paddingHorizontal: 2 * m.s }}
                      onPress={() =>
                        void run("lives", {
                          action: "settings",
                          option: "startingLives",
                          value: index + 1,
                        })
                      }
                    >
                      {heart}
                    </Tap>
                  ) : (
                    <View key={index}>{heart}</View>
                  );
                })}
              </View>
            </View>
            <View style={{ gap: 6 * m.s }}>
              <View style={styles.row}>
                <Txt size={15 * m.s} color={colors.lilac} caps style={styles.grow}>
                  {t.lobby.moveTime}
                </Txt>
                <Txt size={15 * m.s}>{t.secondsShort(game.turnSeconds)}</Txt>
              </View>
              <View style={[styles.row, { gap: 6 * m.s }]}>
                {TIMES.map((seconds) => {
                  const on = seconds === game.turnSeconds;
                  const face = (
                    <View
                      style={{
                        width: chip,
                        height: 44 * m.s,
                        padding: 3,
                        borderRadius: 13 * m.s,
                        backgroundColor: on ? ink : colors.socket,
                      }}
                    >
                      <View
                        style={[
                          styles.chip,
                          {
                            borderRadius: 13 * m.s - 3,
                            backgroundColor: on ? seatColors[0] : colors.socket,
                          },
                        ]}
                      >
                        <Txt size={18 * m.s} color={on ? ink : host ? colors.lilac : colors.faint}>
                          {seconds}
                        </Txt>
                      </View>
                    </View>
                  );
                  return host ? (
                    <Tap
                      key={seconds}
                      label={t.seconds(seconds)}
                      selected={on}
                      disabled={busy}
                      onPress={() =>
                        void run("time", {
                          action: "settings",
                          option: "turnSeconds",
                          value: seconds,
                        })
                      }
                    >
                      {face}
                    </Tap>
                  ) : (
                    <View key={seconds} accessibilityLabel={on ? t.seconds(seconds) : undefined}>
                      {face}
                    </View>
                  );
                })}
              </View>
            </View>
          </Panel>
        </Animated.View>
      </ScrollView>
      <Animated.View
        entering={riseIn(220)}
        style={{ paddingHorizontal: m.left, paddingTop: 6 * m.s }}
      >
        {connection ? (
          <View style={[styles.row, styles.waiting, { height: 70 * m.s, gap: 10 * m.s }]}>
            <Spinner size={30 * m.s} />
            <Txt size={18 * m.s} color={colors.lilac}>
              {connection === "connecting" ? t.table.connecting : t.table.reconnecting}
            </Txt>
          </View>
        ) : host ? (
          <Button
            label={t.lobby.start}
            height={68 * m.s}
            text={29 * m.s}
            busy={spinning("start")}
            disabled={count < 2 || (busy && !spinning("start"))}
            onPress={() => void run("start", { action: "start" })}
          />
        ) : (
          <View style={[styles.row, styles.waiting, { height: 70 * m.s, gap: 10 * m.s }]}>
            <Spinner size={30 * m.s} />
            <Txt size={18 * m.s} color={colors.lilac}>
              {t.lobby.waiting}
            </Txt>
          </View>
        )}
      </Animated.View>
      {renaming && (
        <NameSheet
          m={m}
          name={game.viewerName}
          busy={busy}
          onSave={(name) => session.renameSeat(name)}
          onClose={() => setRenaming(false)}
        />
      )}
      {target && (
        <Sheet m={m} title={t.lobby.removeTitle(target.name)} onClose={() => setRemoving(null)}>
          <SheetActions m={m}>
            <Button
              flex={1}
              label={t.lobby.keep}
              color={colors.lilac}
              height={54 * m.s}
              text={20 * m.s}
              onPress={() => setRemoving(null)}
            />
            <Button
              flex={1.25}
              label={t.lobby.removeAction}
              color={colors.heart}
              height={54 * m.s}
              text={20 * m.s}
              busy={spinning("kick")}
              onPress={() => {
                void run("kick", { action: "kick", playerId: target.id }).then(() =>
                  setRemoving(null),
                );
              }}
            />
          </SheetActions>
        </Sheet>
      )}
      {leaving && <LeaveSheet m={m} game={game} busy={busy} onClose={() => setLeaving(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  access: { alignItems: "center" },
  open: { borderWidth: 3, borderStyle: "dashed" },
  slot: { alignItems: "center", justifyContent: "center", backgroundColor: colors.socket },
  chip: { flex: 1, alignItems: "center", justifyContent: "center" },
  waiting: { justifyContent: "center" },
});
