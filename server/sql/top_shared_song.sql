-- A song by the pair's top shared artist, used to look up an album when no file named one.
SELECT t.title, a.name AS artist
FROM listening l JOIN tracks t ON t.id = l.track_id JOIN artists a ON a.id = l.artist_id
WHERE l.blend_id = $1
GROUP BY l.artist_id, l.track_id, t.title, a.name
ORDER BY (SELECT CASE WHEN count(DISTINCT s.seat) = 2 THEN least(
            sum(s.share) FILTER (WHERE s.seat = 1), sum(s.share) FILTER (WHERE s.seat = 2)) ELSE 0 END
          FROM listening s WHERE s.blend_id = $1 AND s.artist_id = l.artist_id) DESC,
         count(*) DESC, sum(l.share) DESC, l.track_id
LIMIT 1
