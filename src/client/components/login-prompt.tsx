import { useState } from "react";
import { LogIn } from "lucide-react";
import { Dialog } from "radix-ui";
import { logos, providers, type Provider } from "../../shared/login";
import { errorMessage, t } from "../i18n";
import { startLogin } from "../login";
import { toast } from "../toast";
import { contentClass, overlayClass } from "@ui/action-dialog";
import { Button } from "@ui/button";

export function LoginPrompt({ finishing }: { finishing: boolean }) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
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
    <Dialog.Root open={open} onOpenChange={(next) => !leaving && setOpen(next)}>
      <Dialog.Trigger asChild>
        <Button variant="outline" size="lg" className="mt-6 w-full" disabled={finishing}>
          <LogIn />
          {finishing ? t.login.busy : t.login.hint}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={overlayClass} />
        <Dialog.Content className={contentClass}>
          <div className="flex flex-col gap-2 text-center">
            <Dialog.Title className="text-lg font-semibold">{t.login.title}</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">
              {leaving ? t.login.busy : t.login.why}
            </Dialog.Description>
          </div>
          <div className="grid gap-3">
            {providers.map((provider) => (
              <Button
                key={provider}
                variant="outline"
                size="lg"
                disabled={leaving}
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
            <Dialog.Close asChild>
              <Button variant="muted" disabled={leaving}>
                {t.cancel}
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
