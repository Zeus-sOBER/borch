-- FC 27 league tables. Run once in the Supabase SQL Editor; safe to re-run.
-- Only creates fc_ tables. Nothing in the NCAA league is read or changed.

CREATE TABLE IF NOT EXISTS fc_seasons (
  id             bigint generated always as identity primary key,
  name           text not null,
  -- How many games each drafted team plays against each other player.
  -- To change it before any result: update this, then reshuffle the schedule.
  games_per_team int  not null default 1 CHECK (games_per_team BETWEEN 1 AND 10),
  is_current     boolean not null default false,
  created_at     timestamptz not null default now()
);
CREATE UNIQUE INDEX IF NOT EXISTS fc_seasons_one_current ON fc_seasons (is_current) WHERE is_current;

CREATE TABLE IF NOT EXISTS fc_players (
  id         bigint generated always as identity primary key,
  name       text not null CHECK (btrim(name) <> ''),
  key_hash   text not null unique,  -- SHA-256 of the player's personal key
  created_at timestamptz not null default now()
);
CREATE UNIQUE INDEX IF NOT EXISTS fc_players_name_unique ON fc_players (lower(name));

CREATE TABLE IF NOT EXISTS fc_teams (
  id         bigint generated always as identity primary key,
  season_id  bigint not null REFERENCES fc_seasons(id),
  player_id  bigint not null REFERENCES fc_players(id) ON DELETE CASCADE,
  slot       text   not null CHECK (slot IN ('premier_league','spanish','german','international','wildcard')),
  name       text   not null CHECK (btrim(name) <> ''),
  created_at timestamptz not null default now(),
  UNIQUE (season_id, player_id, slot),
  UNIQUE (id, player_id, season_id)
);
-- GUESS, to confirm: a team can be drafted only once per season.
-- To allow duplicates: DROP INDEX fc_teams_drafted_once;
CREATE UNIQUE INDEX IF NOT EXISTS fc_teams_drafted_once ON fc_teams (season_id, lower(name));

CREATE TABLE IF NOT EXISTS fc_games (
  id             bigint generated always as identity primary key,
  season_id      bigint not null REFERENCES fc_seasons(id),
  matchday       int    not null CHECK (matchday > 0),
  home_player_id bigint not null,
  away_player_id bigint not null,
  home_team_id   bigint not null,
  away_team_id   bigint not null,
  home_score     int CHECK (home_score BETWEEN 0 AND 99),
  away_score     int CHECK (away_score BETWEEN 0 AND 99),
  played_at      timestamptz,
  created_at     timestamptz not null default now(),
  CHECK (home_player_id <> away_player_id),
  -- Unplayed games have no scores at all, so 0-0 is always a real result.
  CHECK ((home_score IS NULL) = (away_score IS NULL)),
  CHECK ((home_score IS NULL) = (played_at IS NULL)),
  FOREIGN KEY (home_team_id, home_player_id, season_id) REFERENCES fc_teams (id, player_id, season_id),
  FOREIGN KEY (away_team_id, away_player_id, season_id) REFERENCES fc_teams (id, player_id, season_id)
);
-- A pair of players meets once per matchday. This also stops a double click
-- on "create schedule" from adding the same pair's games twice.
CREATE UNIQUE INDEX IF NOT EXISTS fc_games_pair_matchday ON fc_games
  (season_id, matchday, LEAST(home_player_id, away_player_id), GREATEST(home_player_id, away_player_id));

-- Row level security with no policies: the public anon key can neither read
-- nor write these tables. The site goes through /api/fc with the service role.
ALTER TABLE fc_seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE fc_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE fc_teams   ENABLE ROW LEVEL SECURITY;
ALTER TABLE fc_games   ENABLE ROW LEVEL SECURITY;

INSERT INTO fc_seasons (name, is_current)
SELECT 'Season 1', true WHERE NOT EXISTS (SELECT 1 FROM fc_seasons);
