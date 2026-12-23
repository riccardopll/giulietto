import type { GameView } from "../../../src/shared/game";
import { session } from "../session/store";
import { t } from "../strings";
import { colors } from "../theme";
import type { Metrics } from "../ui/metrics";
import { Sheet, SheetActions } from "../ui/sheet";

export function LeaveSheet({
  m,
  game,
  onClose,
}: {
  m: Metrics;
  game: GameView;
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
      <SheetActions
        m={m}
        cancel={t.table.stay}
        confirm={t.table.leave}
        color={colors.heart}
        onCancel={onClose}
        onConfirm={() => {
          void session.act({ action: "leave" }).then((left) => !left && onClose());
        }}
      />
    </Sheet>
  );
}
