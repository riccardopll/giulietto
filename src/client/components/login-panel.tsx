import { useState } from "react";
import { logos, providers, type Provider } from "../../shared/login";
import { errorMessage, t } from "../i18n";
import { startLogin } from "../login";
import { toast } from "../toast";
import { Button } from "@ui/button";

export function LoginPanel({ finishing }: { finishing: boolean }) {
  const [leaving, setLeaving] = useState(false);
  const busy = finishing || leaving;
  async function go(provider: Provider) {
    toast.dismiss("login-error");
    setLeaving(true);
    try {
      await startLogin(provider);
    } catch (error) {
      setLeaving(false);
      toast.show(errorMessage(error), { id: "login-error" });
    }
  }
  return (
    <section className="mt-6 grid gap-3 border-t pt-6">
      <p className="text-center text-sm text-muted-foreground">
        {busy ? t.login.busy : t.login.why}
      </p>
      {providers.map((provider) => (
        <Button
          key={provider}
          variant="outline"
          size="lg"
          disabled={busy}
          onClick={() => void go(provider)}
        >
          <svg
            className="size-5"
            viewBox={`0 0 ${logos[provider].size} ${logos[provider].size}`}
            aria-hidden="true"
          >
            {logos[provider].shapes.map(({ d, color }) => (
              <path key={color} d={d} fill={color} />
            ))}
          </svg>
          {t.login[provider]}
        </Button>
      ))}
    </section>
  );
}
