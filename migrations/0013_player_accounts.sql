ALTER TABLE players ADD COLUMN account TEXT;
CREATE UNIQUE INDEX players_account ON players(account) WHERE account IS NOT NULL;
