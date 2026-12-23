-- Save one person's songs in a single round trip.
-- $1 participant id, $2 JSON array of { artistKey, artist, titleKey, title, albumKey, album, genre, plays, skips, listenedMs, loved, lastPlayed }
WITH input AS (
  SELECT * FROM jsonb_to_recordset($2::jsonb) AS x(
    "artistKey" text, artist text, "titleKey" text, title text, "albumKey" text, album text,
    genre text, plays integer, skips integer, "listenedMs" bigint, loved boolean, "lastPlayed" date)
),
-- DO UPDATE (to the same value) rather than DO NOTHING, so RETURNING gives
-- existing rows too. ORDER BY keeps lock order the same for everyone: no deadlocks.
a AS (
  INSERT INTO artists (artist_key, name)
  SELECT DISTINCT ON ("artistKey") "artistKey", artist FROM input ORDER BY "artistKey", length(artist), artist
  -- "Gorillaz" and "Gorillaz & De La Soul" are one artist here: keep the shorter name.
  ON CONFLICT (artist_key) DO UPDATE SET name =
    CASE WHEN length(excluded.name) < length(artists.name) THEN excluded.name ELSE artists.name END
  RETURNING id, artist_key
),
al AS (
  INSERT INTO albums (artist_id, album_key, title, artist_name)
  SELECT DISTINCT ON (a.id, i."albumKey") a.id, i."albumKey", i.album, i.artist
  FROM input i JOIN a ON a.artist_key = i."artistKey"
  WHERE i.album IS NOT NULL ORDER BY a.id, i."albumKey"
  ON CONFLICT (artist_id, album_key) DO UPDATE SET album_key = excluded.album_key
  RETURNING id, artist_id, album_key
),
t AS (
  INSERT INTO tracks (artist_id, title_key, title)
  SELECT DISTINCT ON (a.id, i."titleKey") a.id, i."titleKey", i.title
  FROM input i JOIN a ON a.artist_key = i."artistKey" ORDER BY a.id, i."titleKey"
  ON CONFLICT (artist_id, title_key) DO UPDATE SET title_key = excluded.title_key
  RETURNING id, artist_id, title_key
)
INSERT INTO participant_tracks (participant_id, track_id, album_id, genre, plays, skips, listened_ms, loved, last_played)
SELECT $1::integer, t.id, al.id, i.genre, i.plays, i.skips, i."listenedMs", i.loved, i."lastPlayed"
FROM input i
JOIN a ON a.artist_key = i."artistKey"
JOIN t ON t.artist_id = a.id AND t.title_key = i."titleKey"
LEFT JOIN al ON al.artist_id = a.id AND al.album_key = i."albumKey"
