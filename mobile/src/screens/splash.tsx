import * as SplashScreen from "expo-splash-screen";
import { Image, StyleSheet, View } from "react-native";
import { t } from "../strings";
import { colors, ink } from "../theme";
import { Spinner } from "../ui/button";
import type { Metrics } from "../ui/metrics";
import { Txt } from "../ui/text";

const WIDTH = 300;
const HEIGHT = (WIDTH * 317) / 900;

void SplashScreen.preventAutoHideAsync();

export function Splash({
  m,
  returning,
  onReady,
}: {
  m: Metrics;
  returning: boolean;
  onReady: () => void;
}) {
  return (
    <View style={styles.screen}>
      <Image
        source={require("../../assets/logo.png")}
        fadeDuration={0}
        style={styles.logo}
        onLoadEnd={() => {
          SplashScreen.hide();
          onReady();
        }}
      />
      {returning && (
        <View style={[styles.note, { gap: 14 * m.s }]}>
          <Spinner size={48 * m.s} />
          <Txt size={19 * m.s} color={colors.lilac}>
            {t.home.returning}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ink,
  },
  logo: { width: WIDTH, height: HEIGHT },
  note: { position: "absolute", top: "62%", alignItems: "center" },
});
