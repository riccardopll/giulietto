import { defaultAvatar, isAvatar } from "../shared/avatars";
import { progression, type PlayerStats, type StatsResponse } from "../shared/player-stats";

type Row = Omit<PlayerStats, "xp" | "level"> & { id: string; name: string; avatar: string | null };

const columns = `p.id, p.display_name AS name, p.avatar,
  COALESCE(s.matches,0) AS matches, COALESCE(s.wins,0) AS wins,
  COALESCE(s.second_places,0) AS secondPlaces,
  CASE WHEN s.player_id IS NULL THEN 0 ELSE s.aces_of_coins_played END AS acesOfCoinsPlayed,
  1.0*s.prediction_total/NULLIF(s.prediction_count,0) AS averagePrediction,
  1.0*(s.play_time_ms+s.prediction_time_ms)
    /NULLIF(s.timed_plays+s.timed_predictions,0) AS averageDecisionMs`;

function stats(row?: Row): PlayerStats {
  const {
    matches = 0,
    wins = 0,
    secondPlaces = 0,
    acesOfCoinsPlayed = 0,
    averagePrediction = null,
    averageDecisionMs = null,
  } = row ?? {};
  return {
    matches,
    wins,
    secondPlaces,
    acesOfCoinsPlayed,
    averagePrediction,
    averageDecisionMs,
    ...progression(matches, wins),
  };
}

export async function playerStats(db: D1Database, id: string): Promise<StatsResponse> {
  const [own, ranking, ahead] = await db.batch<Row & { place: number; account: string | null }>([
    db
      .prepare(`SELECT ${columns}, p.account FROM players p
      LEFT JOIN player_stats s ON s.player_id=p.id WHERE p.id=? AND p.created_at>0`)
      .bind(id),
    db.prepare(`SELECT ${columns} FROM player_stats s
      JOIN players p ON p.id=s.player_id
      ORDER BY s.wins DESC, s.xp DESC, s.player_id ASC LIMIT 20`),
    db
      .prepare(`SELECT 1+(SELECT COUNT(*) FROM player_stats s
        WHERE s.wins>me.wins OR (s.wins=me.wins AND (s.xp>me.xp
          OR (s.xp=me.xp AND s.player_id<me.player_id)))) AS place
        FROM player_stats me WHERE me.player_id=?`)
      .bind(id),
  ]);
  const leaders = (rows: Row[]) =>
    rows.map((row) => ({
      ...stats(row),
      name: row.name,
      avatar: isAvatar(row.avatar) ? row.avatar : defaultAvatar(row.id),
      you: row.id === id,
    }));
  const row = own.results[0];
  return {
    player: stats(row),
    profile: {
      name: row?.name ?? "",
      avatar: isAvatar(row?.avatar) ? row.avatar : defaultAvatar(id),
    },
    loggedIn: !!row?.account,
    place: ahead.results[0]?.place ?? null,
    leaders: leaders(ranking.results),
  };
}
