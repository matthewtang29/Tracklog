SELECT seat, title, artist, skips FROM (
  SELECT seat, title, artist, skips, row_number() OVER (PARTITION BY seat ORDER BY skips DESC, track_id) AS place
  FROM library WHERE blend_id = $1 AND skips > 0
) ranked WHERE place <= 5 ORDER BY seat, place
