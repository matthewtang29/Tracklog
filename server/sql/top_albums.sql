SELECT seat, title, artist, plays FROM (
  SELECT l.seat, al.title, al.artist_name AS artist, sum(l.plays)::float8 AS plays,
         row_number() OVER (PARTITION BY l.seat ORDER BY sum(l.plays) DESC, al.id) AS place
  FROM library l JOIN albums al ON al.id = l.album_id
  WHERE l.blend_id = $1 AND l.plays > 0 GROUP BY l.seat, al.id
) ranked WHERE place <= 10 ORDER BY seat, place
