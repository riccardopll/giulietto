import { useEffect, useState } from "react";
import { LogIn } from "lucide-react";
import { Dialog } from "radix-ui";
import { appleLogo } from "../../shared/login";
import { errorMessage, t } from "../i18n";
import { startLogin } from "../login";
import { toast } from "../toast";
import { contentClass, overlayClass } from "@ui/action-dialog";
import { Button } from "@ui/button";

export function LoginPrompt({ finishing }: { finishing: boolean }) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const onShow = () => setLeaving(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  async function go() {
    toast.dismiss("login-error");
    setLeaving(true);
    try {
      await startLogin();
    } catch (error) {
      setLeaving(false);
      toast.show(errorMessage(error), { id: "login-error" });
    }
  }
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !leaving && setOpen(next)}>
      <Dialog.Trigger asChild>
        <Button variant="outline" size="lg" className="mb-6 w-full" disabled={finishing}>
          <LogIn />
          {finishing ? t.login.busy : t.login.hint}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={overlayClass} />
        <Dialog.Content className={contentClass} aria-describedby={undefined}>
          <Dialog.Title className="text-center text-lg font-semibold">
            {leaving ? t.login.busy : t.login.with}
          </Dialog.Title>
          <div className="grid gap-3">
            <Button variant="brand" size="brand" disabled={leaving} onClick={() => void go()}>
              <svg
                className="size-5"
                viewBox={`0 0 ${appleLogo.size} ${appleLogo.size}`}
                aria-hidden="true"
              >
                <path d={appleLogo.path} />
              </svg>
              {t.login.apple}
            </Button>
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
