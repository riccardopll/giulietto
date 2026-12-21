import type { GameView } from "../../../src/shared/game";
import { session } from "../session/store";
import { t } from "../strings";
import { colors } from "../theme";
import { Button } from "../ui/button";
import type { Metrics } from "../ui/metrics";
import { Sheet, SheetActions } from "../ui/sheet";

export function LeaveSheet({
  m,
  game,
  busy,
  onClose,
}: {
  m: Metrics;
  game: GameView;
  busy: boolean;
  onClose: () => void;
}) {
  const forfeits =
    game.phase !== "lobby" &&
    game.phase !== "finished" &&
    game.players.some((player) => player.id === game.you && !player.forfeited);
  return (
    <Sheet
      m={m}
      title={t.table.leaveTitle}
      message={forfeits ? t.table.leaveForfeit : undefined}
      onClose={onClose}
    >
      <SheetActions m={m}>
        <Button
          flex={1}
          label={t.table.stay}
          color={colors.lilac}
          height={54 * m.s}
          text={20 * m.s}
          onPress={onClose}
        />
        <Button
          flex={1.25}
          label={t.table.leave}
          color={colors.heart}
          height={54 * m.s}
          text={20 * m.s}
          busy={busy}
          onPress={() => {
            void session.act({ action: "leave" }).then(onClose);
          }}
        />
      </SheetActions>
    </Sheet>
  );
}
