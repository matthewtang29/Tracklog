SELECT a.name
FROM (SELECT seat, artist_id, sum(share) AS share FROM listening WHERE blend_id = $1 GROUP BY seat, artist_id) s
JOIN artists a ON a.id = s.artist_id
GROUP BY a.id, a.name HAVING count(*) = 2
ORDER BY min(s.share) DESC, a.name LIMIT 8
