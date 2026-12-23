import { useMemo, useState } from "react";
import { Image, Linking, ScrollView, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS } from "react-native-reanimated";
import { SITE_URL } from "../config";
import { glyphs } from "../match/sprites";
import { deleteData, useStats } from "../session/store";
import { errorMessage, LANGUAGES, setLocale, t, useLocale } from "../strings";
import { colors, ink, seatColors } from "../theme";
import { Button } from "../ui/button";
import type { Metrics } from "../ui/metrics";
import { riseIn } from "../ui/motion";
import { Page } from "../ui/page";
import { Panel } from "../ui/panel";
import { Sheet, SheetActions } from "../ui/sheet";
import { Tap } from "../ui/tap";
import { Txt } from "../ui/text";
import { toast } from "../ui/toast";

const COLUMNS = 2;
const EDGE = 28;

function Languages({ m, onClose }: { m: Metrics; onClose: () => void }) {
  const locale = useLocale();
  const gap = 6 * m.s;
  const cell = 46 * m.s;
  const width = (m.column - 10 - 40 * m.s - gap * (COLUMNS - 1)) / COLUMNS;
  const room = m.height * 0.55;
  const rows = Math.ceil(LANGUAGES.length / COLUMNS);
  const row = Math.floor(LANGUAGES.findIndex((each) => each.locale === locale) / COLUMNS);
  const last = Math.max(0, rows * (cell + gap) - gap - room);
  const start = Math.min(last, Math.max(0, row * (cell + gap) - (room - cell) / 2));
  return (
    <Sheet m={m} title={t.settings.language} onClose={onClose}>
      <ScrollView
        style={[styles.flipped, { maxHeight: room }]}
        contentContainerStyle={[styles.flipped, styles.grid, { gap }]}
        contentOffset={{ x: 0, y: last - start }}
        alwaysBounceVertical={false}
        indicatorStyle="white"
      >
        {LANGUAGES.map((language) => {
          const selected = language.locale === locale;
          return (
            <Tap
              key={language.locale}
              label={language.name}
              selected={selected}
              onPress={() => {
                setLocale(language.locale);
                onClose();
              }}
              inner={[
                styles.row,
                {
                  width,
                  height: cell,
                  gap: 9 * m.s,
                  paddingHorizontal: 10 * m.s,
                  borderRadius: 14 * m.s,
                  backgroundColor: selected ? seatColors[0] : colors.tile,
                },
              ]}
            >
              <Txt size={24 * m.s}>{language.flag}</Txt>
              <Txt
                size={17 * m.s}
                style={styles.grow}
                color={selected ? ink : colors.white}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {language.name}
              </Txt>
            </Tap>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

function openPage(url: string) {
  void Linking.openURL(url).catch(() => {});
}

const LINKS = [
  { text: "scans", url: "https://commons.wikimedia.org/wiki/Category:Naples_deck" },
  { text: "licence", url: "https://creativecommons.org/licenses/by-sa/3.0/" },
  { text: "fontLicence", url: "https://openfontlicense.org/open-font-license-official-text/" },
] as const;

function Credits({ m, onClose }: { m: Metrics; onClose: () => void }) {
  return (
    <Sheet m={m} title={t.settings.credits} onClose={onClose}>
      {[t.credits.cards, t.credits.fonts].map((text) => (
        <Txt key={text} size={16 * m.s} center>
          {text}
        </Txt>
      ))}
      {LINKS.map(({ text, url }) => (
        <Button
          key={text}
          label={t.credits[text]}
          icon={glyphs.link}
          color={colors.lilac}
          height={44 * m.s}
          text={17 * m.s}
          onPress={() => openPage(url)}
        />
      ))}
    </Sheet>
  );
}

function DeleteData({
  m,
  onClose,
  onDeleted,
}: {
  m: Metrics;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { saving } = useStats();
  const remove = async () => {
    try {
      await deleteData();
      onDeleted();
    } catch (failure) {
      toast.show(errorMessage(failure), { id: "profile-error" });
    }
  };
  return (
    <Sheet
      m={m}
      title={t.profile.deleteTitle}
      message={t.profile.deleteText}
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <SheetActions m={m}>
        <Button
          flex={1}
          label={t.cancel}
          color={colors.lilac}
          height={54 * m.s}
          text={20 * m.s}
          disabled={saving}
          onPress={onClose}
        />
        <Button
          flex={1.25}
          label={t.profile.deleteAction}
          color={colors.heart}
          height={54 * m.s}
          text={20 * m.s}
          busy={saving}
          onPress={() => void remove()}
        />
      </SheetActions>
    </Sheet>
  );
}

function Row({
  m,
  icon,
  label,
  value = "",
  flag,
  onPress,
}: {
  m: Metrics;
  icon: string;
  label: string;
  value?: string;
  flag?: string;
  onPress: () => void;
}) {
  return (
    <Tap label={value ? `${label}, ${value}` : label} onPress={onPress}>
      <Panel
        color={colors.tile}
        radius={18 * m.s}
        drop={5 * m.s}
        rim={3}
        inner={[styles.row, { minHeight: 54 * m.s, paddingHorizontal: 14 * m.s, gap: 10 * m.s }]}
      >
        <Image
          source={{ uri: icon }}
          style={{ width: 26 * m.s, height: 26 * m.s, tintColor: colors.white }}
        />
        <Txt size={19 * m.s} style={styles.grow}>
          {label}
        </Txt>
        {flag && <Txt size={22 * m.s}>{flag}</Txt>}
        {value !== "" && (
          <Txt size={17 * m.s} color={seatColors[0]}>
            {value}
          </Txt>
        )}
        <Image
          source={{ uri: glyphs.back }}
          style={[styles.forward, { width: 16 * m.s, height: 16 * m.s, tintColor: seatColors[0] }]}
        />
      </Panel>
    </Tap>
  );
}

const PAGES = [
  { page: "support", icon: glyphs.mail },
  { page: "privacy", icon: glyphs.shield },
] as const;

export function Settings({
  m,
  onBack,
  onTutorial,
}: {
  m: Metrics;
  onBack: () => void;
  onTutorial: () => void;
}) {
  const locale = useLocale();
  const [open, setOpen] = useState<"language" | "credits" | "delete" | null>(null);
  const close = () => setOpen(null);
  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .hitSlop({ left: 0, width: EDGE })
        .activeOffsetX(12)
        .failOffsetY([-16, 16])
        .onEnd((event) => {
          if (event.translationX > 70 || event.velocityX > 600) runOnJS(onBack)();
        }),
    [onBack],
  );
  const current = LANGUAGES.find((language) => language.locale === locale) ?? LANGUAGES[0];
  return (
    <GestureDetector gesture={swipe}>
      <View style={styles.screen}>
        <Page
          m={m}
          title={t.settings.title}
          left={
            <Button
              round
              icon={glyphs.back}
              color={colors.white}
              height={44 * m.s}
              onPress={onBack}
              accessibilityLabel={t.back}
            />
          }
        >
          <Animated.View entering={riseIn(40)} style={{ marginTop: 8 * m.s, gap: 10 * m.s }}>
            <Row
              m={m}
              icon={glyphs.globe}
              label={t.settings.language}
              value={current.name}
              flag={current.flag}
              onPress={() => setOpen("language")}
            />
            <Row m={m} icon={glyphs.help} label={t.tutorial.title} onPress={onTutorial} />
            <Row
              m={m}
              icon={glyphs.cards}
              label={t.settings.credits}
              onPress={() => setOpen("credits")}
            />
            {PAGES.map(({ page, icon }) => (
              <Row
                key={page}
                m={m}
                icon={icon}
                label={t.settings[page]}
                onPress={() => openPage(`${SITE_URL}/${page}${locale === "it" ? "#it" : ""}`)}
              />
            ))}
            <Row
              m={m}
              icon={glyphs.bin}
              label={t.profile.delete}
              onPress={() => setOpen("delete")}
            />
          </Animated.View>
        </Page>
        {open === "language" && <Languages m={m} onClose={close} />}
        {open === "credits" && <Credits m={m} onClose={close} />}
        {open === "delete" && <DeleteData m={m} onClose={close} onDeleted={onBack} />}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  grow: { flex: 1 },
  forward: { transform: [{ scaleX: -1 }] },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  flipped: { transform: [{ scaleY: -1 }] },
});
