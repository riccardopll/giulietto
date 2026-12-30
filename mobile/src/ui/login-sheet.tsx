import { lazy, Suspense, useState } from "react";
import { Image, Platform, Text } from "react-native";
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
const ORDER = Platform.OS === "ios" ? providers : providers.toReversed();

export function LoginSheet({ m, onClose }: { m: Metrics; onClose: () => void }) {
  const [provider, setProvider] = useState<Provider | null>(null);
  const height = buttonSize.medium * m.s;
  return (
    <Sheet
      m={m}
      title={t.login.title}
      message={provider ? t.login.busy : t.login.why}
      onClose={() => {
        if (!provider) onClose();
      }}
    >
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
              borderRadius: 16 * m.s,
              backgroundColor: colors.white,
            },
          ]}
        >
          <Image source={{ uri: logos[each] }} style={{ width: 22 * m.s, height: 22 * m.s }} />
          <Text
            allowFontScaling={false}
            style={{ fontSize: height * 0.37, fontWeight: "600", color: colors.black }}
          >
            {t.login[each]}
          </Text>
        </Tap>
      ))}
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
