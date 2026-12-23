SELECT seat, name, plays FROM (
  SELECT seat, artist AS name, sum(plays)::float8 AS plays,
         row_number() OVER (PARTITION BY seat ORDER BY sum(plays) DESC, artist_id) AS place
  FROM library WHERE blend_id = $1 AND plays > 0 GROUP BY seat, artist_id, artist
) ranked WHERE place <= 10 ORDER BY seat, place
