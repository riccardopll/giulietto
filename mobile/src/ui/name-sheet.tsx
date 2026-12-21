import { useState } from "react";
import { t } from "../strings";
import { colors } from "../theme";
import { Button } from "./button";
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
        height={56 * m.s}
        size={23 * m.s}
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
      <SheetActions m={m}>
        <Button
          flex={1}
          label={t.cancel}
          color={colors.lilac}
          height={54 * m.s}
          text={20 * m.s}
          onPress={onClose}
        />
        <Button
          flex={1.25}
          label={t.save}
          height={54 * m.s}
          text={20 * m.s}
          busy={busy}
          disabled={!next}
          onPress={submit}
        />
      </SheetActions>
    </Sheet>
  );
}
