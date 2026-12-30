import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from "expo-apple-authentication";
import { lazy, Suspense, useState } from "react";
import { Image, Platform, Text, View } from "react-native";
import { providers, type Provider } from "../../../src/shared/login";
import { logos } from "../match/sprites";
import { errorMessage, t } from "../strings";
import { buttonSize, colors } from "../theme";
import { box } from "./box";
import type { Metrics } from "./metrics";
import { Sheet } from "./sheet";
import { Tap } from "./tap";
import { toast } from "./toast";

const Login = lazy(() => import("../session/login"));
const PROVIDERS = providers[Platform.OS === "ios" ? "ios" : "android"];
export const canLogIn = PROVIDERS.length > 0;

export function LoginSheet({ m, onClose }: { m: Metrics; onClose: () => void }) {
  const [provider, setProvider] = useState<Provider | null>(null);
  const height = buttonSize.medium * m.s;
  const start = (next: Provider) => {
    toast.dismiss("login-error");
    setProvider(next);
  };
  return (
    <Sheet
      m={m}
      title={provider ? t.login.busy : t.login.with}
      onClose={() => {
        if (!provider) onClose();
      }}
    >
      {PROVIDERS.map((each) =>
        each === "apple" && Platform.OS === "ios" ? (
          <View key={each} pointerEvents={provider ? "none" : "auto"}>
            <AppleAuthenticationButton
              buttonType={AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={16 * m.s}
              style={{ height }}
              onPress={() => start(each)}
            />
          </View>
        ) : (
          <Tap
            key={each}
            disabled={provider !== null}
            onPress={() => start(each)}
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
            <Image source={{ uri: logos[each] }} style={{ width: 22 * m.s, height: 22 * m.s }} />
            <Text
              allowFontScaling={false}
              style={{ fontSize: height * 0.43, fontWeight: "500", color: colors.black }}
            >
              {t.login[each]}
            </Text>
          </Tap>
        ),
      )}
      {provider && (
        <Suspense>
          <Login
            provider={provider}
            onDone={onClose}
            onStop={(error) => {
              setProvider(null);
              if (error) toast.show(errorMessage(error), { id: "login-error" });
            }}
          />
        </Suspense>
      )}
    </Sheet>
  );
}
