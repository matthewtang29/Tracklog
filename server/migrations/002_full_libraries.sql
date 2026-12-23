-- Keep everything the music apps record about each song, not only its plays.
DROP VIEW listening;

ALTER TABLE participant_tracks
  DROP CONSTRAINT participant_tracks_plays_check,
  ADD CHECK (plays >= 0),
  ADD COLUMN skips        integer NOT NULL DEFAULT 0 CHECK (skips >= 0),
  ADD COLUMN listened_ms  bigint  NOT NULL DEFAULT 0 CHECK (listened_ms >= 0),
  ADD COLUMN loved        boolean NOT NULL DEFAULT false,
  ADD COLUMN last_played  date,
  ADD COLUMN genre        text;

-- A finished blend never changes, so its analysis is worked out once and kept.
ALTER TABLE blends ADD COLUMN results jsonb;

-- One row per song in each person's library.
CREATE VIEW library AS
SELECT p.blend_id, p.seat, pt.track_id, t.artist_id, pt.album_id, t.title, a.name AS artist,
       pt.plays, pt.skips, pt.listened_ms, pt.loved, pt.last_played, pt.genre
FROM participants p
JOIN participant_tracks pt ON pt.participant_id = p.id
JOIN tracks t ON t.id = pt.track_id
JOIN artists a ON a.id = t.artist_id;

-- Each played song as a share of one person's listening, so someone with 20,000
-- plays and someone with 2,000 compare fairly. If a file has no play counts at
-- all, every song counts the same. When only one file names a song's album, both
-- people get it. blend_id is in every PARTITION BY on purpose: only then can
-- Postgres filter to one blend first instead of reading everybody's library.
CREATE VIEW listening AS
SELECT * FROM (
  SELECT p.blend_id, p.seat, pt.track_id, t.artist_id, t.title, a.name AS artist, pt.plays,
         COALESCE(pt.album_id, max(pt.album_id) OVER (PARTITION BY p.blend_id, pt.track_id)) AS album_id,
         CASE WHEN sum(pt.plays) OVER person = 0 THEN 1.0::float8 / count(*) OVER person
              ELSE pt.plays::float8 / sum(pt.plays) OVER person END AS share
  FROM participants p
  JOIN participant_tracks pt ON pt.participant_id = p.id
  JOIN tracks t ON t.id = pt.track_id
  JOIN artists a ON a.id = t.artist_id
  WINDOW person AS (PARTITION BY p.blend_id, p.seat)
) s WHERE share > 0;
