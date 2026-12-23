SELECT seat, title, artist, plays FROM (
  SELECT seat, title, artist, plays, row_number() OVER (PARTITION BY seat ORDER BY plays DESC, track_id) AS place
  FROM library WHERE blend_id = $1 AND plays > 0
) ranked WHERE place <= 10 ORDER BY seat, place
