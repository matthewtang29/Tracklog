SELECT seat, count(*)::integer AS songs, count(DISTINCT artist_id)::integer AS artists,
       count(DISTINCT album_id)::integer AS albums, sum(plays)::float8 AS plays, sum(skips)::float8 AS skips,
       round(sum(listened_ms) / 3600000.0)::float8 AS hours,
       count(*) FILTER (WHERE loved)::integer AS loved, count(*) FILTER (WHERE plays = 0)::integer AS unplayed
FROM library WHERE blend_id = $1 GROUP BY seat
