-- The record two people share, best first. Returns no row if they have nothing in common.
--   1. an album they both play, ranked by the smaller of their two shares, so
--      one person's obsession can't win alone
--   2. otherwise, an album by an artist they both play
-- album_id can be null when neither file named the album; the server then looks
-- it up from the song.
WITH album_overlap AS (
  SELECT album_id, min(share) AS both_share, sum(share) AS total_share
  FROM (SELECT seat, album_id, sum(share) AS share FROM listening
        WHERE blend_id = $1 AND album_id IS NOT NULL GROUP BY seat, album_id) s
  GROUP BY album_id HAVING count(*) = 2
),
artist_overlap AS (
  SELECT artist_id, min(share) AS both_share
  FROM (SELECT seat, artist_id, sum(share) AS share FROM listening
        WHERE blend_id = $1 GROUP BY seat, artist_id) s
  GROUP BY artist_id HAVING count(*) = 2
),
candidates AS (
  SELECT 1 AS tier, 'album' AS kind, album_id, both_share, total_share FROM album_overlap
  UNION ALL
  SELECT 2, 'artist', l.album_id, o.both_share, sum(l.share)
  FROM artist_overlap o JOIN listening l ON l.artist_id = o.artist_id AND l.blend_id = $1
  GROUP BY l.artist_id, l.album_id, o.both_share
),
best AS (
  SELECT * FROM candidates
  ORDER BY tier, both_share DESC, (album_id IS NULL), total_share DESC, album_id LIMIT 1
),
-- How much of the two people's listening overlaps, by artist. The square root
-- spreads out the low end: real overlaps are mostly under 25%.
score AS (SELECT round(100 * sqrt(least(1, sum(both_share))))::integer AS score FROM artist_overlap)
SELECT best.kind, best.album_id AS "albumId", greatest(1, score.score) AS score FROM best, score
