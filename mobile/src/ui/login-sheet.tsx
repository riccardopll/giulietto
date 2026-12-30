import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from "expo-apple-authentication";
import { lazy, Suspense, useState } from "react";
import { Image, Platform, Text, View } from "react-native";
import { glyphs } from "../match/sprites";
import { errorMessage, t } from "../strings";
import { buttonSize, colors } from "../theme";
import { box } from "./box";
import type { Metrics } from "./metrics";
import { Sheet } from "./sheet";
import { Tap } from "./tap";
import { toast } from "./toast";

const Login = lazy(() => import("../session/login"));

export function LoginSheet({ m, onClose }: { m: Metrics; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const height = buttonSize.medium * m.s;
  const start = () => {
    toast.dismiss("login-error");
    setBusy(true);
  };
  return (
    <Sheet
      m={m}
      title={busy ? t.login.busy : t.login.with}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {Platform.OS === "ios" ? (
        <View pointerEvents={busy ? "none" : "auto"}>
          <AppleAuthenticationButton
            buttonType={AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={16 * m.s}
            style={{ height }}
            onPress={start}
          />
        </View>
      ) : (
        <Tap
          disabled={busy}
          onPress={start}
          inner={[
            box.row,
            {
              height,
              gap: 10 * m.s,
              justifyContent: "center",
              borderRadius: 16 * m.s,
              backgroundColor: colors.white,
            },
          ]}
        >
          <Image source={{ uri: glyphs.apple }} style={{ width: 22 * m.s, height: 22 * m.s }} />
          <Text
            allowFontScaling={false}
            style={{ fontSize: height * 0.43, fontWeight: "500", color: colors.black }}
          >
            {t.login.apple}
          </Text>
        </Tap>
      )}
      {busy && (
        <Suspense>
          <Login
            onDone={onClose}
            onStop={(error) => {
              setBusy(false);
              if (error) toast.show(errorMessage(error), { id: "login-error" });
            }}
          />
        </Suspense>
      )}
    </Sheet>
  );
}
