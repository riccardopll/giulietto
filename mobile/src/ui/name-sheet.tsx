import { useState } from "react";
import { t } from "../strings";
import { buttonSize, textSize } from "../theme";
import { Field } from "./field";
import type { Metrics } from "./metrics";
import { Sheet, SheetActions } from "./sheet";

export function NameSheet({
  m,
  name,
  busy,
  onSave,
  onClose,
}: {
  m: Metrics;
  name: string;
  busy: boolean;
  onSave: (name: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(name);
  const next = draft.trim();
  const submit = () => {
    if (!next || busy) return;
    if (next === name) onClose();
    else void onSave(next).then((saved) => saved && onClose());
  };
  return (
    <Sheet m={m} title={t.editName} onClose={onClose}>
      <Field
        height={buttonSize.medium * m.s}
        size={textSize.number * m.s}
        value={draft}
        onChangeText={setDraft}
        placeholder={t.namePlaceholder}
        accessibilityLabel={t.editName}
        maxLength={20}
        autoFocus
        selectTextOnFocus
        clearButtonMode="while-editing"
        autoCapitalize="words"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <SheetActions
        m={m}
        cancel={t.cancel}
        confirm={t.save}
        busy={busy}
        disabled={!next}
        onCancel={onClose}
        onConfirm={submit}
      />
    </Sheet>
  );
}
