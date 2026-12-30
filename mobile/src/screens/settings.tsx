import { useMemo, useState, type ReactNode } from "react";
import { Image, Linking, ScrollView, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS } from "react-native-reanimated";
import { SITE_URL, VERSION } from "../config";
import { glyphs } from "../match/sprites";
import { openNotificationSettings, useNotificationsAllowed } from "../session/notifications";
import { deleteData, logOut, useStats } from "../session/store";
import { errorMessage, LANGUAGES, setLocale, t, useLocale } from "../strings";
import { colors, ink, seatColors, surface, textSize } from "../theme";
import { box } from "../ui/box";
import { CornerButton } from "../ui/button";
import { canLogIn, LoginSheet } from "../ui/login-sheet";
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
  const width = Math.floor((m.column - 10 - 40 * m.s - gap * (COLUMNS - 1)) / COLUMNS);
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
              onPress={() => {
                setLocale(language.locale);
                onClose();
              }}
              inner={[
                box.row,
                {
                  width,
                  height: cell,
                  gap: 9 * m.s,
                  paddingHorizontal: 10 * m.s,
                  borderRadius: 14 * m.s,
                  backgroundColor: selected ? seatColors[0] : colors.socket,
                },
              ]}
            >
              <Txt size={textSize.number * m.s}>{language.flag}</Txt>
              <Txt
                size={textSize.body * m.s}
                style={box.grow}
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
        <Txt key={text} size={textSize.body * m.s} center>
          {text}
        </Txt>
      ))}
      <View style={box.column}>
        {LINKS.map(({ text, url }) => (
          <Tap
            key={text}
            onPress={() => openPage(url)}
            inner={{ paddingVertical: 6 * m.s, paddingHorizontal: 12 * m.s }}
          >
            <Txt size={textSize.body * m.s} style={styles.link}>
              {t.credits[text]}
            </Txt>
          </Tap>
        ))}
      </View>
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
      title={t.settings.deleteTitle}
      message={t.settings.deleteText}
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <SheetActions
        m={m}
        cancel={t.cancel}
        confirm={t.settings.deleteAction}
        color={colors.heart}
        busy={saving}
        onCancel={onClose}
        onConfirm={() => void remove()}
      />
    </Sheet>
  );
}

function Row({
  m,
  icon,
  label,
  value = "",
  flag,
  color = colors.tile,
  tone = seatColors[0],
  onPress,
}: {
  m: Metrics;
  icon: string;
  label: string;
  value?: string;
  flag?: string;
  color?: string;
  tone?: string;
  onPress: () => void;
}) {
  return (
    <Tap onPress={onPress}>
      <Panel
        color={color}
        {...surface("row", m.s)}
        inner={[box.row, { minHeight: 48 * m.s, paddingHorizontal: 14 * m.s, gap: 10 * m.s }]}
      >
        <Image
          source={{ uri: icon }}
          style={{ width: 26 * m.s, height: 26 * m.s, tintColor: colors.white }}
        />
        <Txt size={textSize.label * m.s} style={box.grow}>
          {label}
        </Txt>
        {flag && <Txt size={textSize.number * m.s}>{flag}</Txt>}
        {value !== "" && (
          <Txt size={textSize.body * m.s} color={seatColors[0]}>
            {value}
          </Txt>
        )}
        <Image
          source={{ uri: glyphs.next }}
          style={{ width: 16 * m.s, height: 16 * m.s, tintColor: tone }}
        />
      </Panel>
    </Tap>
  );
}

function Group({ m, title, children }: { m: Metrics; title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 7 * m.s }}>
      <Txt size={textSize.note * m.s} color={colors.lilac} style={{ paddingHorizontal: 6 * m.s }}>
        {title}
      </Txt>
      {children}
    </View>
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
  const allowed = useNotificationsAllowed();
  const { loggedIn } = useStats();
  const [open, setOpen] = useState<"language" | "credits" | "login" | "delete" | null>(null);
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
      <View style={box.grow}>
        <Page
          m={m}
          title={t.settings.title}
          left={<CornerButton s={m.s} icon={glyphs.back} onPress={onBack} />}
        >
          <Animated.View entering={riseIn(40)} style={{ gap: 16 * m.s }}>
            <Group m={m} title={t.settings.game}>
              <Row
                m={m}
                icon={glyphs.globe}
                label={t.settings.language}
                value={current.name}
                flag={current.flag}
                onPress={() => setOpen("language")}
              />
              <Row
                m={m}
                icon={glyphs.bell}
                label={t.settings.notifications}
                value={allowed ? t.settings.on : t.settings.off}
                onPress={openNotificationSettings}
              />
              <Row m={m} icon={glyphs.help} label={t.tutorial.title} onPress={onTutorial} />
            </Group>
            <Group m={m} title={t.settings.about}>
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
                icon={glyphs.cards}
                label={t.settings.credits}
                onPress={() => setOpen("credits")}
              />
            </Group>
            <Group m={m} title={t.settings.account}>
              {loggedIn && (
                <Row
                  m={m}
                  icon={glyphs.exit}
                  label={t.login.logOut}
                  onPress={() => {
                    logOut();
                    onBack();
                  }}
                />
              )}
              {!loggedIn && canLogIn && (
                <Row
                  m={m}
                  icon={glyphs.enter}
                  label={t.login.title}
                  onPress={() => setOpen("login")}
                />
              )}
              <Row
                m={m}
                icon={glyphs.bin}
                color={colors.heart}
                tone={colors.white}
                label={t.settings.delete}
                onPress={() => setOpen("delete")}
              />
            </Group>
            <Txt size={textSize.caption * m.s} color={colors.lilac} center>
              {`${t.settings.version} ${VERSION}`}
            </Txt>
          </Animated.View>
        </Page>
        {open === "language" && <Languages m={m} onClose={close} />}
        {open === "credits" && <Credits m={m} onClose={close} />}
        {open === "login" && <LoginSheet m={m} onClose={close} />}
        {open === "delete" && <DeleteData m={m} onClose={close} onDeleted={onBack} />}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: "underline" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  flipped: { transform: [{ scaleY: -1 }] },
});
