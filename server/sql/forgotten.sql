-- Songs someone played a lot but hasn't touched in six months. Counted back from
-- their own latest play, because an export can be months old.
SELECT seat, title, artist, plays, last_played::text AS "lastPlayed" FROM (
  SELECT *, row_number() OVER (PARTITION BY seat ORDER BY plays DESC, track_id) AS place
  FROM (SELECT *, max(last_played) OVER (PARTITION BY seat) AS latest FROM library WHERE blend_id = $1) l
  WHERE plays >= 5 AND last_played < latest - interval '6 months'
) ranked WHERE place <= 5 ORDER BY seat, place
