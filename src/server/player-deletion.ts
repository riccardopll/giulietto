const NAME = "'Deleted player'";
const DUE = `(SELECT p.id FROM players p WHERE p.deleting=1 AND NOT EXISTS (
  SELECT 1 FROM match_results r JOIN matches m ON m.id=r.match_id
  WHERE r.player_id=p.id AND m.status='active' AND m.started_at>(unixepoch()-86400)*1000))`;

function renameInEvents(type: string, list: string) {
  return `UPDATE match_events SET payload=json_set(payload,'${list}',(
      SELECT json_group_array(json(CASE WHEN json_extract(entry.value,'$.id') IN ${DUE}
        THEN json_set(entry.value,'$.name',${NAME}) ELSE entry.value END))
      FROM json_each(match_events.payload,'${list}') entry))
    WHERE type='${type}'
      AND match_id IN (SELECT match_id FROM match_results WHERE player_id IN ${DUE})`;
}

export function deletionStatements(db: D1Database) {
  return [
    renameInEvents("round_dealt", "$.players"),
    renameInEvents("round_scored", "$.results"),
    `UPDATE match_results SET display_name=${NAME} WHERE player_id IN ${DUE}`,
    `DELETE FROM player_stats WHERE player_id IN ${DUE}`,
    `UPDATE players SET display_name=${NAME},avatar=NULL,created_at=0,last_seen_at=0,deleting=0
      WHERE id IN ${DUE}`,
  ].map((sql) => db.prepare(sql));
}

export async function deletePlayer(db: D1Database, id: string) {
  await db.batch([
    db
      .prepare("UPDATE players SET deleting=1,account=NULL,owner=NULL WHERE id=? OR owner=?")
      .bind(id, id),
    ...deletionStatements(db),
  ]);
}
