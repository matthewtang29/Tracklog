-- The blend: 50 songs, following the four rules Spotify's engineers published for theirs.
--   Relevant:   only songs that say something about a person. Songs played fewer than
--               3 times, or skipped more than played, are used only to fill gaps.
--   Democratic: songs both people play come first (up to 20).
--   Equal:      the rest take turns, so each person gets the same number.
--   Coherent:   at most 3 songs per artist (the server also keeps them apart).
-- It changes daily: each day draws from the top 60 of each group, and the more a
-- song is played the likelier it is. $2 is the date, so a day's draw never changes.
WITH plays AS (
  SELECT *, sum(plays) OVER person AS total, count(*) OVER person AS songs
  FROM library WHERE blend_id = $1 WINDOW person AS (PARTITION BY seat)
),
taste AS (
  SELECT seat, track_id, artist_id, title, artist, album_id,
         CASE WHEN total = 0 THEN 1.0::float8 / songs ELSE plays::float8 / total END
           * CASE WHEN loved THEN 1.5 ELSE 1 END
           * CASE WHEN total = 0 OR (plays >= 3 AND skips <= plays) THEN 1 ELSE 0.001 END AS weight
  FROM plays
),
songs AS (
  SELECT track_id, artist_id, title, artist, max(album_id) AS album_id,
         CASE WHEN count(*) = 2 THEN 0 ELSE min(seat) END AS owner, min(weight) AS weight  -- owner 0: both
  FROM taste WHERE weight > 0 GROUP BY track_id, artist_id, title, artist
),
capped AS (
  SELECT *, row_number() OVER (PARTITION BY artist_id ORDER BY owner = 0 DESC, weight DESC, track_id) AS nth_by_artist
  FROM songs
),
pool AS (
  SELECT *, row_number() OVER (PARTITION BY owner ORDER BY weight DESC, track_id) AS place
  FROM capped WHERE nth_by_artist <= 3
),
drawn AS (
  -- Weighted draw without replacement: highest ln(random) / weight wins.
  SELECT *, row_number() OVER (PARTITION BY owner ORDER BY
    ln((('x' || substr(md5(track_id || $2::text), 1, 8))::bit(32)::bigint + 1) / 4294967298.0) / weight DESC, track_id) AS turn
  FROM pool WHERE place <= 60
),
picked AS (
  SELECT *, owner = 0 AND turn <= 20 AS opener FROM drawn
  ORDER BY opener DESC, owner = 0, turn, owner LIMIT 50
)
SELECT p.title, p.artist, al.title AS album, NULLIF(p.owner, 0) AS "from"
FROM picked p LEFT JOIN albums al ON al.id = p.album_id
ORDER BY opener DESC, p.owner = 0, turn, p.owner
