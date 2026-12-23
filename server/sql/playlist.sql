-- 30 songs: ones both play, then songs by artists both play, then each
-- person's favourites, taking turns. At most 3 songs per artist.
WITH songs AS (
  SELECT track_id, artist_id, count(*) AS people, min(seat) AS seat, sum(share) AS share
  FROM listening WHERE blend_id = $1 GROUP BY track_id, artist_id
),
shared_artists AS (
  SELECT artist_id FROM listening WHERE blend_id = $1 GROUP BY artist_id HAVING count(DISTINCT seat) = 2
),
tiered AS (
  SELECT s.*, CASE WHEN people = 2 THEN 1 WHEN sa.artist_id IS NOT NULL THEN 2 ELSE 3 END AS tier
  FROM songs s LEFT JOIN shared_artists sa USING (artist_id)
),
capped AS (
  SELECT *, row_number() OVER (PARTITION BY artist_id ORDER BY tier, share DESC, track_id) AS nth_by_artist
  FROM tiered
),
turns AS (
  SELECT *, row_number() OVER (
    PARTITION BY tier, CASE WHEN people = 1 THEN seat END ORDER BY share DESC, track_id) AS turn
  FROM capped WHERE nth_by_artist <= 3
)
SELECT t.title, a.name AS artist, tier, CASE WHEN people = 1 THEN seat END AS "from"
FROM turns JOIN tracks t ON t.id = turns.track_id JOIN artists a ON a.id = turns.artist_id
ORDER BY tier, turn, seat LIMIT 30
