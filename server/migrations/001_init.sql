CREATE TABLE artists (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  artist_key  text NOT NULL UNIQUE,
  name        text NOT NULL
);

CREATE TABLE albums (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  artist_id    integer NOT NULL REFERENCES artists(id),
  album_key    text NOT NULL,
  title        text NOT NULL,
  artist_name  text NOT NULL,
  artwork_url  text,
  url          text,
  -- Only albums found in Apple's catalogue are verified. The public pond shows
  -- nothing else, so nobody can put made-up text on the front page.
  verified     boolean NOT NULL DEFAULT false,
  UNIQUE (artist_id, album_key)
);

CREATE TABLE tracks (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  artist_id  integer NOT NULL REFERENCES artists(id),
  title_key  text NOT NULL,
  title      text NOT NULL,
  UNIQUE (artist_id, title_key)
);

CREATE TABLE blends (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code            text NOT NULL UNIQUE,
  status          text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'complete')),
  score           smallint CHECK (score BETWEEN 0 AND 100),
  match_kind      text CHECK (match_kind IN ('album', 'artist')),
  album_id        integer REFERENCES albums(id),
  art_checked_at  timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  completed_at    timestamptz,
  CHECK (status = 'waiting' OR (score IS NOT NULL AND match_kind IS NOT NULL AND completed_at IS NOT NULL))
);

CREATE TABLE participants (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  blend_id      integer NOT NULL REFERENCES blends(id) ON DELETE CASCADE,
  seat          smallint NOT NULL CHECK (seat IN (1, 2)),
  name          text NOT NULL,
  service       text NOT NULL CHECK (service IN ('apple', 'spotify')),
  duck          jsonb NOT NULL,
  show_in_pond  boolean NOT NULL,
  token_hash    text NOT NULL,
  UNIQUE (blend_id, seat)
);

CREATE TABLE participant_tracks (
  participant_id  integer NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  track_id        integer NOT NULL REFERENCES tracks(id),
  album_id        integer REFERENCES albums(id),  -- unknown in Spotify's one-year history
  plays           integer NOT NULL CHECK (plays > 0),
  PRIMARY KEY (participant_id, track_id)
);

-- The pond reads newest first, so it can walk this index instead of sorting.
CREATE INDEX blends_pond_idx ON blends (completed_at DESC, id DESC) WHERE status = 'complete';

-- Each track as a share of one person's listening, so 20,000 plays and 10
-- hand-picked songs can be compared fairly. When only one of the two files
-- names a song's album, both people get it.
CREATE VIEW listening AS
SELECT p.blend_id, p.seat, pt.track_id, t.artist_id,
       COALESCE(pt.album_id, max(pt.album_id) OVER (PARTITION BY p.blend_id, pt.track_id)) AS album_id,
       pt.plays::float8 / sum(pt.plays) OVER (PARTITION BY p.id) AS share
FROM participants p
JOIN participant_tracks pt ON pt.participant_id = p.id
JOIN tracks t ON t.id = pt.track_id;
