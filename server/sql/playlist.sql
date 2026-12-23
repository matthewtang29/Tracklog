-- 50 songs: ones both play, then songs by artists both play, then each
-- person's favourites, taking turns. At most 3 songs per artist.
WITH songs AS (
  SELECT track_id, artist_id, title, artist, count(*) AS people, min(seat) AS seat, max(seat) AS last_seat, sum(share) AS share
  FROM listening WHERE blend_id = $1 GROUP BY track_id, artist_id, title, artist
),
tiered AS (
  SELECT *, CASE WHEN people = 2 THEN 1
                 WHEN min(seat) OVER artist <> max(last_seat) OVER artist THEN 2 ELSE 3 END AS tier
  FROM songs WINDOW artist AS (PARTITION BY artist_id)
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
SELECT title, artist, tier, CASE WHEN people = 1 THEN seat END AS "from"
FROM turns ORDER BY tier, turn, seat LIMIT 50
