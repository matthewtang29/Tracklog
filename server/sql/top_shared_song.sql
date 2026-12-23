-- A song by the pair's top shared artist, used to look up an album when no file named one.
WITH songs AS (
  SELECT artist_id, track_id, title, artist,
         COALESCE(sum(share) FILTER (WHERE seat = 1), 0) AS s1,
         COALESCE(sum(share) FILTER (WHERE seat = 2), 0) AS s2
  FROM listening WHERE blend_id = $1 GROUP BY artist_id, track_id, title, artist
)
SELECT title, artist FROM (
  SELECT *, least(sum(s1) OVER artist, sum(s2) OVER artist) AS artist_both
  FROM songs WINDOW artist AS (PARTITION BY artist_id)
) s
ORDER BY artist_both DESC, least(s1, s2) DESC, s1 + s2 DESC, track_id LIMIT 1
