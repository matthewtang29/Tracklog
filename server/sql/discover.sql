-- For each person: artists their friend plays most that they don't have at all,
-- with the friend's most played song by each. seat is the person being told.
WITH per_artist AS (
  SELECT artist_id, artist, min(seat) AS owner, sum(plays)::float8 AS plays,
         (array_agg(title ORDER BY plays DESC, track_id))[1] AS song
  FROM library WHERE blend_id = $1
  GROUP BY artist_id, artist HAVING count(DISTINCT seat) = 1 AND sum(plays) > 0
)
SELECT 3 - owner AS seat, artist, song, plays FROM (
  SELECT *, row_number() OVER (PARTITION BY owner ORDER BY plays DESC, artist_id) AS place FROM per_artist
) ranked WHERE place <= 5 ORDER BY seat, place
