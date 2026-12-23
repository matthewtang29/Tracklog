SELECT b.id, b.code, b.status, b.score, b.match_kind AS "matchKind", b.album_id AS "albumId", b.results,
       (b.art_checked_at IS NULL OR b.art_checked_at < now() - interval '1 minute') AS "artDue",
       COALESCE(al.verified, false) AS verified,
       CASE WHEN al.id IS NOT NULL THEN jsonb_build_object(
         'title', al.title, 'artist', al.artist_name, 'artworkUrl', al.artwork_url, 'url', al.url) END AS album,
       (SELECT jsonb_agg(jsonb_build_object('name', p.name, 'service', p.service, 'duck', p.duck) ORDER BY p.seat)
        FROM participants p WHERE p.blend_id = b.id) AS people,
       (SELECT bool_and(p.show_in_pond) FROM participants p WHERE p.blend_id = b.id) AS public
FROM blends b LEFT JOIN albums al ON al.id = b.album_id
WHERE b.code = $1
