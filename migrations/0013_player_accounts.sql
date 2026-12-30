ALTER TABLE players ADD COLUMN account TEXT;
ALTER TABLE players ADD COLUMN owner TEXT REFERENCES players(id);
CREATE UNIQUE INDEX players_account ON players(account) WHERE account IS NOT NULL;
CREATE INDEX players_owner ON players(owner) WHERE owner IS NOT NULL;
