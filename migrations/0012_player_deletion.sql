ALTER TABLE players ADD COLUMN deleting INTEGER NOT NULL DEFAULT 0 CHECK(deleting IN (0,1));
CREATE INDEX players_deleting ON players(id) WHERE deleting=1;
