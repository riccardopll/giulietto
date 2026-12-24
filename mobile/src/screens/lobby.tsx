import { Canvas, Circle, Path } from "@shopify/react-native-skia";
import { useEffect, useMemo, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, { LinearTransition, useAnimatedStyle } from "react-native-reanimated";
import type { LobbyOption } from "../../../src/shared/commands";
import {
  findPlayer,
  inCharge,
  MAX_STARTING_LIVES,
  MAX_TURN_SECONDS,
  MIN_STARTING_LIVES,
  MIN_TURN_SECONDS,
  SEATS,
  type GameView,
} from "../../../src/shared/game";
import { calm, drift } from "../clock";
import { glyphs, sprites } from "../match/sprites";
import { secondsUntil } from "../match/timer";
import { session } from "../session/store";
import { t } from "../strings";
import { buttonSize, colors, seatColors, surface, textSize } from "../theme";
import { useBack } from "../ui/back";
import { Badge } from "../ui/badge";
import { box } from "../ui/box";
import { Button, CornerButton, Spinner } from "../ui/button";
import { shareInvite } from "../ui/clipboard";
import { Header } from "../ui/header";
import type { Metrics } from "../ui/metrics";
import { dropIn, fadeIn, popIn, popOut, riseIn } from "../ui/motion";
import { NameSheet } from "../ui/name-sheet";
import { Panel } from "../ui/panel";
import { Sheet, SheetActions } from "../ui/sheet";
import { NameTag, Tag } from "../ui/tag";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { LeaveSheet } from "./leave";

const TILT = [3, -4, 3, -3, 4, -3];
const ARC = 0.42;
const HEADER = 58;
const FOOTER = 224;
const BADGE = 66;
const LABEL = 116;
const SWEEP = 2.4;
const LIMITS = {
  startingLives: { min: MIN_STARTING_LIVES, max: MAX_STARTING_LIVES, step: 1 },
  turnSeconds: { min: MIN_TURN_SECONDS, max: MAX_TURN_SECONDS, step: 5 },
};
type Player = GameView["players"][number];
type Rules = Record<LobbyOption, number>;
type Change = (option: LobbyOption, value: number) => void;
type Spot = { x: number; y: number; angle: number };

function ring(m: Metrics) {
  const height = m.height - m.top - m.bottom - (HEADER + FOOTER) * m.s;
  const radius = Math.min(
    156 * m.s,
    (m.width / 2 - (LABEL / 2 + 6) * m.s) / Math.cos(Math.PI / 6),
    (height - 116 * m.s) / 2,
  );
  const x = m.width / 2;
  const y = height / 2 - 12 * m.s;
  const spots = Array.from({ length: SEATS }, (_, index): Spot => {
    const angle = Math.PI / 2 + (index * 2 * Math.PI) / SEATS;
    return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius, angle };
  });
  return { height, radius, x, y, spots };
}

function Ring({
  m,
  at,
  tints,
}: {
  m: Metrics;
  at: ReturnType<typeof ring>;
  tints: (string | null)[];
}) {
  const arcs = useMemo(
    () =>
      at.spots.map(({ angle }) => {
        const end = (turn: number) =>
          `${at.x + Math.cos(angle + turn) * at.radius} ${at.y + Math.sin(angle + turn) * at.radius}`;
        return `M${end(-ARC)} A${at.radius} ${at.radius} 0 0 1 ${end(ARC)}`;
      }),
    [at],
  );
  return (
    <Animated.View entering={fadeIn()} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Circle cx={at.x} cy={at.y} r={at.radius - 14 * m.s} color={colors.floor} opacity={0.55} />
        {arcs.map((path, index) => (
          <Path
            key={index}
            path={path}
            style="stroke"
            strokeWidth={8 * m.s}
            strokeCap="round"
            color={tints[index] ?? colors.muted}
            opacity={tints[index] ? 0.9 : 0.45}
          />
        ))}
      </Canvas>
    </Animated.View>
  );
}

function Seat({
  m,
  spot,
  player,
  color,
  tilt,
  host,
  you,
  canKick,
  onRename,
  onKick,
}: {
  m: Metrics;
  spot: Spot;
  player: Player;
  color: string;
  tilt: number;
  host: boolean;
  you: boolean;
  canKick: boolean;
  onRename: () => void;
  onKick: () => void;
}) {
  const size = BADGE * m.s;
  const badge = <Badge size={size} color={color} bot={player.bot} tilt={tilt} />;
  const corner = [box.abs, { right: -11 * m.s, top: -11 * m.s }];
  return (
    <Animated.View
      entering={popIn()}
      exiting={popOut()}
      layout={LinearTransition.duration(180)}
      style={[
        box.abs,
        box.column,
        { left: spot.x - (LABEL / 2) * m.s, top: spot.y - size / 2, width: LABEL * m.s },
      ]}
    >
      <View>
        {you ? (
          <Tap label={t.editName} onPress={onRename}>
            {badge}
            <View style={corner} pointerEvents="none" accessibilityElementsHidden>
              <Button
                round
                icon={glyphs.pencil}
                color={colors.white}
                height={buttonSize.corner * m.s}
                onPress={onRename}
              />
            </View>
          </Tap>
        ) : (
          badge
        )}
        {canKick && (
          <View style={corner}>
            <Button
              round
              icon={glyphs.close}
              color={colors.heart}
              height={buttonSize.corner * m.s}
              onPress={onKick}
              accessibilityLabel={t.lobby.remove(player.name)}
            />
          </View>
        )}
        {host && !you && (
          <Tag s={m.s} caps style={[box.abs, { left: -10 * m.s, top: -9 * m.s }]}>
            {t.lobby.host}
          </Tag>
        )}
        {!player.bot && !player.connected && (
          <Image
            source={{ uri: sprites.offline }}
            style={[
              box.abs,
              { right: -10 * m.s, bottom: -4 * m.s, width: 28 * m.s, height: 28 * m.s },
            ]}
          />
        )}
      </View>
      <NameTag
        name={player.name}
        color={color}
        size={textSize.note * m.s}
        avatar={size}
        style={styles.name}
      />
    </Animated.View>
  );
}

function Searching({ index, radius }: { index: number; radius: number }) {
  const glow = useAnimatedStyle(() => {
    const at = (((drift.value / SWEEP) * SEATS - index) % SEATS) / 2;
    return { opacity: calm.value || at < 0 || at > 1 ? 0 : 0.8 * Math.sin(at * Math.PI) ** 2 };
  });
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { borderRadius: radius, backgroundColor: colors.glow },
        glow,
      ]}
    />
  );
}

function OpenSeat({
  m,
  spot,
  index,
  searching,
  busy,
  onAdd,
}: {
  m: Metrics;
  spot: Spot;
  index: number;
  searching: boolean;
  busy: boolean;
  onAdd?: () => void;
}) {
  const size = 58 * m.s;
  const icon = 28 * m.s;
  const body = (
    <Panel
      color={onAdd ? colors.muted : colors.socket}
      radius={size * 0.32}
      drop={5 * m.s}
      style={{ width: size }}
      inner={[box.middle, { height: size - 8 }]}
    >
      {searching && <Searching index={index} radius={size * 0.32 - 4} />}
      {onAdd && (
        <Image
          source={{ uri: glyphs.plus }}
          style={{ width: icon, height: icon, opacity: busy ? 0.35 : 1 }}
        />
      )}
    </Panel>
  );
  return (
    <Animated.View
      entering={fadeIn()}
      style={[box.abs, { left: spot.x - size / 2, top: spot.y - size / 2 }]}
    >
      {onAdd ? (
        <Tap label={t.lobby.addBot} disabled={busy} onPress={onAdd}>
          {body}
        </Tap>
      ) : (
        body
      )}
    </Animated.View>
  );
}

function RulesBar({
  m,
  rules,
  locked,
  onOpen,
}: {
  m: Metrics;
  rules: Rules;
  locked: boolean;
  onOpen: () => void;
}) {
  const icon = { width: 30 * m.s, height: 30 * m.s };
  const label = `${t.lobby.rules}: ${t.lives(rules.startingLives)}, ${t.seconds(rules.turnSeconds)}`;
  return (
    <Tap label={label} onPress={onOpen}>
      <Panel
        {...surface("row", m.s)}
        color={locked ? colors.socket : colors.violet}
        inner={[
          box.row,
          { height: 44 * m.s, paddingLeft: 10 * m.s, paddingRight: 13 * m.s, gap: 5 * m.s },
          locked && styles.locked,
        ]}
      >
        <Image source={{ uri: sprites.heart }} style={icon} />
        <Txt size={textSize.label * m.s}>{rules.startingLives}</Txt>
        <Image source={{ uri: sprites.dial }} style={[icon, { marginLeft: 10 * m.s }]} />
        <Txt size={textSize.label * m.s} style={box.grow}>
          {t.secondsShort(rules.turnSeconds)}
        </Txt>
        <Txt size={textSize.body * m.s} color={colors.lilac}>
          {t.lobby.rules}
        </Txt>
        <Image
          source={{ uri: glyphs.pencil }}
          style={{ width: 20 * m.s, height: 20 * m.s, tintColor: colors.lilac }}
        />
      </Panel>
    </Tap>
  );
}

function Stepper({
  m,
  option,
  label,
  icon,
  text,
  unit,
  value,
  locked,
  onChange,
}: {
  m: Metrics;
  option: LobbyOption;
  label: string;
  icon: string;
  text: string;
  unit?: string;
  value: number;
  locked: boolean;
  onChange: Change;
}) {
  const { min, max, step } = LIMITS[option];
  const height = buttonSize.small * m.s;
  return (
    <View style={[box.row, { gap: 6 * m.s }]}>
      <Image source={{ uri: icon }} style={{ width: 30 * m.s, height: 30 * m.s }} />
      <Txt size={textSize.body * m.s} numberOfLines={2} style={box.grow}>
        {label}
      </Txt>
      <Button
        round
        icon={glyphs.minus}
        color={colors.lilac}
        height={height}
        disabled={locked || value <= min}
        onPress={() => onChange(option, (Math.ceil(value / step) - 1) * step)}
        accessibilityLabel={t.lobby.less(label)}
      />
      <Txt
        size={textSize.heading * m.s}
        center
        style={{ width: 48 * m.s }}
        accessibilityLabel={text}
      >
        {value}
        {unit && <Txt size={textSize.label * m.s}>{unit}</Txt>}
      </Txt>
      <Button
        round
        icon={glyphs.plus}
        color={colors.lilac}
        height={height}
        disabled={locked || value >= max}
        onPress={() => onChange(option, (Math.floor(value / step) + 1) * step)}
        accessibilityLabel={t.lobby.more(label)}
      />
    </View>
  );
}

function RulesSheet({
  m,
  rules,
  locked,
  onChange,
  onClose,
}: {
  m: Metrics;
  rules: Rules;
  locked: boolean;
  onChange: Change;
  onClose: () => void;
}) {
  return (
    <Sheet m={m} title={t.lobby.rules} onClose={onClose}>
      <Stepper
        m={m}
        option="startingLives"
        label={t.lobby.startingLives}
        icon={sprites.heart}
        text={t.lives(rules.startingLives)}
        value={rules.startingLives}
        locked={locked}
        onChange={onChange}
      />
      <Stepper
        m={m}
        option="turnSeconds"
        label={t.lobby.moveTime}
        icon={sprites.dial}
        text={t.seconds(rules.turnSeconds)}
        unit="s"
        value={rules.turnSeconds}
        locked={locked}
        onChange={onChange}
      />
      <Button
        label={t.lobby.done}
        height={buttonSize.medium * m.s}
        onPress={onClose}
        style={{ marginTop: 4 * m.s }}
      />
    </Sheet>
  );
}

function useStart({ deadline, serverTime }: GameView) {
  const [left, setLeft] = useState(Math.ceil((deadline - serverTime) / 1000));
  useEffect(() => {
    if (!deadline) return;
    const end = Date.now() + deadline - serverTime;
    const show = () => setLeft(secondsUntil(end));
    show();
    const timer = setInterval(show, 200);
    return () => clearInterval(timer);
  }, [deadline, serverTime]);
  return deadline ? Math.max(1, left) : 0;
}

function useRules(game: GameView, busy: boolean) {
  const [draft, setDraft] = useState<Partial<Rules>>({});
  useEffect(() => {
    if (busy) return;
    const option = (Object.keys(draft) as LobbyOption[])[0];
    const value = option && draft[option];
    if (value === undefined) return;
    const settle = (saved: boolean) =>
      setDraft((now) => {
        if (!saved) return {};
        if (now[option] !== value) return now;
        const { [option]: _, ...rest } = now;
        return rest;
      });
    if (value === game[option]) settle(true);
    else void session.act({ action: "settings", option, value }).then(settle);
  }, [busy, draft, game]);
  const rules: Rules = {
    startingLives: draft.startingLives ?? game.startingLives,
    turnSeconds: draft.turnSeconds ?? game.turnSeconds,
  };
  const change: Change = (option, value) => setDraft((now) => ({ ...now, [option]: value }));
  return [rules, change] as const;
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
  const [ruling, setRuling] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, setPending] = useState("");
  const [rules, change] = useRules(game, busy);
  const start = useStart(game);
  useBack(() => setLeaving(true));

  const online = game.public;
  const host = game.host === game.you;
  const locked = !inCharge(game, game.you);
  const count = game.players.length;
  const home = findPlayer(game, game.you)?.seat ?? 0;
  const chairs = Array.from({ length: SEATS }, (_, index) => {
    const seat = (home + index) % SEATS;
    return { seat, player: game.players.find((player) => player.seat === seat) };
  });
  const tints = chairs.map(({ player }, index) => (player ? seatColors[index] : null));
  const at = useMemo(() => ring(m), [m]);
  const target = game.players.find((player) => player.id === removing);
  const run = (name: string, input: Parameters<typeof session.act>[0]) => {
    setPending(name);
    return session.act(input);
  };
  const spinning = (name: string) => busy && pending === name;

  return (
    <View style={[box.grow, { paddingTop: m.top, paddingBottom: m.bottom }]}>
      <Animated.View
        entering={dropIn()}
        style={[styles.header, { height: HEADER * m.s, paddingHorizontal: m.left }]}
      >
        <Header
          m={m}
          title={online ? t.lobby.finding : t.lobby.title}
          left={
            <CornerButton
              s={m.s}
              icon={glyphs.exit}
              label={t.table.leave}
              onPress={() => void session.act({ action: "leave" })}
            />
          }
          right={
            !online && (
              <View style={box.column}>
                <Image
                  source={{ uri: glyphs.lock }}
                  style={{ width: 24 * m.s, height: 24 * m.s, tintColor: colors.lilac }}
                />
                <Txt size={textSize.tag * m.s} color={colors.lilac} caps>
                  {t.lobby.private}
                </Txt>
              </View>
            )
          }
        />
      </Animated.View>
      <View style={{ height: at.height }}>
        <Ring m={m} at={at} tints={tints} />
        <View
          style={[box.abs, styles.centre, { top: at.y - 60 * m.s, height: 120 * m.s }]}
          pointerEvents="none"
          accessible
          accessibilityLabel={t.lobby.count(count, SEATS)}
        >
          <Txt size={textSize.display * m.s} center>
            {count}
            <Txt size={textSize.display * m.s} color={colors.muted}>
              /{SEATS}
            </Txt>
          </Txt>
          {start > 0 && (
            <Txt size={textSize.label * m.s} color={seatColors[0]} center>
              {`${t.lobby.startsIn} ${start}s`}
            </Txt>
          )}
          {host && count < SEATS && (
            <Txt
              size={textSize.note * m.s}
              color={colors.lilac}
              center
              style={{ lineHeight: 19 * m.s, maxWidth: at.radius * 1.2 }}
            >
              {t.lobby.addHint}
            </Txt>
          )}
        </View>
        {chairs.map(({ seat, player }, index) => {
          if (player) return null;
          return (
            <OpenSeat
              key={`open-${index}`}
              m={m}
              spot={at.spots[index]}
              index={index}
              searching={online}
              busy={spinning(`addBot-${seat}`)}
              onAdd={
                host
                  ? () => {
                      if (!busy) void run(`addBot-${seat}`, { action: "addBot", seat });
                    }
                  : undefined
              }
            />
          );
        })}
        {chairs.map(({ player }, index) => {
          if (!player) return null;
          return (
            <Seat
              key={player.id}
              m={m}
              spot={at.spots[index]}
              player={player}
              color={seatColors[index]}
              tilt={TILT[index]}
              host={player.id === game.host}
              you={player.id === game.you}
              canKick={host && player.id !== game.you}
              onRename={() => setRenaming(true)}
              onKick={() =>
                player.bot
                  ? void run("kick", { action: "kick", playerId: player.id })
                  : setRemoving(player.id)
              }
            />
          );
        })}
      </View>
      <Animated.View
        entering={riseIn(120)}
        style={[styles.footer, { paddingHorizontal: m.left, gap: 12 * m.s }]}
      >
        <RulesBar m={m} rules={rules} locked={locked} onOpen={() => setRuling(true)} />
        {!online && (
          <Button
            label={t.lobby.invite}
            icon={glyphs.share}
            color={seatColors[2]}
            height={buttonSize.medium * m.s}
            onPress={() => void shareInvite(game.code)}
          />
        )}
        {online && !connection ? (
          <Button
            label={locked ? t.lobby.start : t.lobby.fillBots}
            height={buttonSize.large * m.s}
            onPress={() => void session.act({ action: "start" })}
          />
        ) : !connection && host ? (
          <Button
            label={t.lobby.start}
            height={buttonSize.large * m.s}
            disabled={count < 2}
            onPress={() => void session.act({ action: "start" })}
          />
        ) : (
          <View style={[box.row, box.middle, { height: 73 * m.s, gap: 10 * m.s }]}>
            <Spinner size={30 * m.s} speed={connection ? undefined : 3.2} />
            <Txt size={textSize.label * m.s} color={colors.lilac}>
              {!connection
                ? t.lobby.waiting
                : connection === "connecting"
                  ? t.table.connecting
                  : t.table.reconnecting}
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
      {ruling && (
        <RulesSheet
          m={m}
          rules={rules}
          locked={locked}
          onChange={change}
          onClose={() => setRuling(false)}
        />
      )}
      {target && (
        <Sheet m={m} title={t.lobby.removeTitle(target.name)} onClose={() => setRemoving(null)}>
          <SheetActions
            m={m}
            cancel={t.lobby.keep}
            confirm={t.lobby.removeAction}
            color={colors.heart}
            busy={spinning("kick")}
            onCancel={() => setRemoving(null)}
            onConfirm={() => {
              void run("kick", { action: "kick", playerId: target.id }).then(() =>
                setRemoving(null),
              );
            }}
          />
        </Sheet>
      )}
      {leaving && <LeaveSheet m={m} game={game} onClose={() => setLeaving(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { left: 0, right: 0, alignItems: "center", justifyContent: "center" },
  footer: { flex: 1, justifyContent: "flex-end" },
  header: { justifyContent: "center" },
  locked: { opacity: 0.55 },
  name: { maxWidth: "100%" },
});
