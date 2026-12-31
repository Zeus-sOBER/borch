-- ============================================================
-- FC 27 league: articles and the article writer's story memory
-- Run after database/fc-league.sql. Safe to run again.
-- No public policies: the site reads these through /api/fc.
-- ============================================================

CREATE TABLE IF NOT EXISTS fc_articles (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  season_id     BIGINT      NOT NULL REFERENCES fc_seasons(id) ON DELETE CASCADE,
  article_type  TEXT        NOT NULL,
  matchday      INTEGER,
  title         TEXT        NOT NULL,
  content       TEXT        NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fc_narrative_log (
  id                  UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  season_id           BIGINT      NOT NULL REFERENCES fc_seasons(id) ON DELETE CASCADE,
  event_type          TEXT        NOT NULL,
  matchday            INTEGER,
  title               TEXT        NOT NULL,
  summary             TEXT        NOT NULL,
  include_in_context  BOOLEAN     NOT NULL DEFAULT TRUE,
  -- Deleting an article also makes the writer forget it.
  article_id          UUID        REFERENCES fc_articles(id) ON DELETE CASCADE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fc_articles_season  ON fc_articles (season_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fc_narrative_season ON fc_narrative_log (season_id, created_at DESC);

ALTER TABLE fc_articles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE fc_narrative_log ENABLE ROW LEVEL SECURITY;
