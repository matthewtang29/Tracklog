-- The record two people share, best first. Returns no row if they have nothing in common.
--   1. an album they both play, ranked by the smaller of their two shares, so
--      one person's obsession can't win alone
--   2. otherwise, an album by an artist they both play
-- album_id can be null when neither file named the album; the server then looks
-- it up from the song.
--
-- Reads both libraries once and never joins them to themselves. Right after an
-- upload Postgres has no statistics on the new rows, and guesses badly at such joins.
WITH albums_played AS (
  SELECT artist_id, album_id,
         COALESCE(sum(share) FILTER (WHERE seat = 1), 0) AS s1,
         COALESCE(sum(share) FILTER (WHERE seat = 2), 0) AS s2
  FROM listening WHERE blend_id = $1 GROUP BY artist_id, album_id
),
with_artist AS (
  SELECT *, album_id IS NOT NULL AND least(s1, s2) > 0 AS both_play_album,
         least(sum(s1) OVER artist, sum(s2) OVER artist) AS artist_both,
         row_number() OVER artist AS nth
  FROM albums_played WINDOW artist AS (PARTITION BY artist_id)
),
-- How much of the two people's listening overlaps, by artist. The square root
-- spreads out the low end: real overlaps are mostly under 25%.
score AS (
  SELECT greatest(1, round(100 * sqrt(least(1, sum(artist_both))))::integer) AS score FROM with_artist WHERE nth = 1
)
SELECT CASE WHEN both_play_album THEN 'album' ELSE 'artist' END AS kind, album_id AS "albumId", score.score
FROM with_artist, score
WHERE artist_both > 0
ORDER BY both_play_album DESC, CASE WHEN both_play_album THEN least(s1, s2) ELSE artist_both END DESC,
         (album_id IS NULL), s1 + s2 DESC, album_id
LIMIT 1
