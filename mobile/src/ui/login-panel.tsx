import { lazy, Suspense, useState } from "react";
import { Image, Platform, Text } from "react-native";
import { providers, type Provider } from "../../../src/shared/login";
import { logos } from "../match/sprites";
import { errorMessage, t } from "../strings";
import { buttonSize, colors, surface, textSize } from "../theme";
import { box } from "./box";
import type { Metrics } from "./metrics";
import { Panel } from "./panel";
import { Tap } from "./tap";
import { Txt } from "./text";
import { toast } from "./toast";

const Login = lazy(() => import("../session/login"));
const ORDER = Platform.OS === "ios" ? providers : providers.toReversed();

export function LoginPanel({ m }: { m: Metrics }) {
  const [provider, setProvider] = useState<Provider | null>(null);
  const height = buttonSize.small * m.s;
  return (
    <>
      <Panel {...surface("card", m.s)} inner={{ padding: 16 * m.s, gap: 10 * m.s }}>
        <Txt size={textSize.note * m.s} color={colors.lilac} center>
          {provider ? t.login.busy : t.login.why}
        </Txt>
        {ORDER.map((each) => (
          <Tap
            key={each}
            disabled={provider !== null}
            onPress={() => {
              toast.dismiss("login-error");
              setProvider(each);
            }}
            inner={[
              box.row,
              {
                height,
                gap: 10 * m.s,
                justifyContent: "center",
                borderRadius: 14 * m.s,
                backgroundColor: colors.white,
              },
            ]}
          >
            <Image source={{ uri: logos[each] }} style={{ width: 20 * m.s, height: 20 * m.s }} />
            <Text
              allowFontScaling={false}
              style={{ fontSize: height * 0.41, fontWeight: "600", color: colors.black }}
            >
              {t.login[each]}
            </Text>
          </Tap>
        ))}
      </Panel>
      {provider && (
        <Suspense>
          <Login
            provider={provider}
            onEnd={(error) => {
              setProvider(null);
              if (error) toast.show(errorMessage(error), { id: "login-error" });
            }}
          />
        </Suspense>
      )}
    </>
  );
}
