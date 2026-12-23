-- How many songs, artists and albums are in both libraries.
WITH mine AS (SELECT * FROM library WHERE blend_id = $1)
SELECT
  (SELECT count(*) FROM (SELECT 1 FROM mine GROUP BY track_id HAVING count(DISTINCT seat) = 2) s)::integer AS songs,
  (SELECT count(*) FROM (SELECT 1 FROM mine GROUP BY artist_id HAVING count(DISTINCT seat) = 2) s)::integer AS artists,
  (SELECT count(*) FROM (SELECT 1 FROM mine WHERE album_id IS NOT NULL GROUP BY album_id HAVING count(DISTINCT seat) = 2) s)::integer AS albums
