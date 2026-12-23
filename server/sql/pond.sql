-- One page of the pond, newest first. Keyset pagination: it continues after the
-- last pair seen ($1 time, $2 id), so page 100 costs the same as page 1.
SELECT b.id, b.score, b.match_kind AS "matchKind", b.completed_at::text AS "completedAt",
       jsonb_build_object('title', al.title, 'artist', al.artist_name,
                          'artworkUrl', al.artwork_url, 'url', al.url) AS album,
       jsonb_build_array(
         jsonb_build_object('name', p1.name, 'service', p1.service, 'duck', p1.duck),
         jsonb_build_object('name', p2.name, 'service', p2.service, 'duck', p2.duck)) AS people
FROM blends b
JOIN albums al ON al.id = b.album_id AND al.verified
JOIN participants p1 ON p1.blend_id = b.id AND p1.seat = 1 AND p1.show_in_pond
JOIN participants p2 ON p2.blend_id = b.id AND p2.seat = 2 AND p2.show_in_pond
WHERE b.status = 'complete'
  AND ($1::timestamptz IS NULL OR (b.completed_at, b.id) < ($1::timestamptz, $2::integer))
ORDER BY b.completed_at DESC, b.id DESC
LIMIT $3
