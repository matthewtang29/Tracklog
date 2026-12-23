-- Songs both play, with each person's plays. Ranked by the smaller share of listening.
SELECT title, artist, jsonb_build_array(
         sum(plays) FILTER (WHERE seat = 1), sum(plays) FILTER (WHERE seat = 2)) AS plays
FROM listening WHERE blend_id = $1
GROUP BY track_id, title, artist HAVING count(DISTINCT seat) = 2
ORDER BY least(sum(share) FILTER (WHERE seat = 1), sum(share) FILTER (WHERE seat = 2)) DESC, track_id LIMIT 10
