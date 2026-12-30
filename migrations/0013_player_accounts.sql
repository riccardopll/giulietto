ALTER TABLE players ADD COLUMN account TEXT;
ALTER TABLE players ADD COLUMN owner TEXT REFERENCES players(id);
CREATE UNIQUE INDEX players_account ON players(account) WHERE account IS NOT NULL;
CREATE INDEX players_owner ON players(owner) WHERE owner IS NOT NULL;

DROP TRIGGER count_second_places;
CREATE TRIGGER count_second_places AFTER UPDATE OF stats_counted ON matches
WHEN OLD.stats_counted=0 AND NEW.stats_counted=1 AND NEW.has_bots=0 AND NEW.winner_id IS NOT NULL
BEGIN
  UPDATE player_stats SET second_places=second_places+1
  WHERE player_id IN (
    SELECT COALESCE(p.owner,p.id) FROM players p JOIN (
      SELECT o.value AS player_id, MAX(e.round) AS round
      FROM match_events e, json_each(e.payload,'$.order') o
      WHERE e.match_id=NEW.id AND e.type='round_dealt' AND o.value<>NEW.winner_id
      GROUP BY o.value
    ) AS reached ON reached.player_id=p.id
    WHERE reached.round=(
      SELECT MAX(e.round) FROM match_events e, json_each(e.payload,'$.order') o
      WHERE e.match_id=NEW.id AND e.type='round_dealt' AND o.value<>NEW.winner_id
    )
  );
END;
