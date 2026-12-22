import * as SplashScreen from "expo-splash-screen";
import { Image, StyleSheet, View } from "react-native";
import { ink } from "../theme";

const SIZE = 112;

void SplashScreen.preventAutoHideAsync();

export function Splash({ onReady }: { onReady: () => void }) {
  return (
    <View style={styles.screen}>
      <Image
        source={require("../../assets/launch.png")}
        fadeDuration={0}
        style={styles.logo}
        onLoadEnd={() => {
          SplashScreen.hide();
          onReady();
        }}
      />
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
  logo: { width: SIZE, height: SIZE },
});
