-- Share of plays per genre. Only Apple Music exports include genres.
SELECT seat, name, percent FROM (
  SELECT seat, genre AS name, round(100 * sum(plays) / sum(sum(plays)) OVER (PARTITION BY seat))::integer AS percent,
         row_number() OVER (PARTITION BY seat ORDER BY sum(plays) DESC, genre) AS place
  FROM library WHERE blend_id = $1 AND plays > 0 AND genre IS NOT NULL GROUP BY seat, genre
) ranked WHERE place <= 5 AND percent > 0 ORDER BY seat, place
