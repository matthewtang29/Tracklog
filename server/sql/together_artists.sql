-- Artists both play, with each person's plays. Ranked by the smaller share of listening.
SELECT artist AS name, jsonb_build_array(
         sum(plays) FILTER (WHERE seat = 1), sum(plays) FILTER (WHERE seat = 2)) AS plays
FROM listening WHERE blend_id = $1
GROUP BY artist_id, artist HAVING count(DISTINCT seat) = 2
ORDER BY least(sum(share) FILTER (WHERE seat = 1), sum(share) FILTER (WHERE seat = 2)) DESC, artist_id LIMIT 10
