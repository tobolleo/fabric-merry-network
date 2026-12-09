-- Recreate the NorthPole demo seed in Postgres.
-- Safe to run again: tables are created if missing, then devices,
-- dependencies, observations, and incidents are replaced.
--
--   psql "$DATABASE_URL" -f db/seed.sql
--   docker compose exec -T db psql -U northpole -d northpole -f /docker-entrypoint-initdb.d/01-seed.sql
--
-- Topology, the last observed state, and the current effective state
-- are stored here. A worker advances effective one hop at a time.
-- The kickoff seed table gives one label
-- per device, so name and nickname are that same label.
-- Each device has one row in device_buildings. The first 13 devices sit on
-- bld-<device id>. The 10 devices in Předměstí and Sklady sit on the free
-- lots of the static map (web/map.json): bld-predmesti-1..6, bld-sklady-1..4.
-- A fresh seed is case A: 23 devices up, 27 dependencies, 0 incidents.

BEGIN;

CREATE TABLE IF NOT EXISTS devices (
  id text PRIMARY KEY,
  name text NOT NULL,
  nickname text NOT NULL,
  type text NOT NULL,
  segment text NOT NULL,
  CONSTRAINT devices_id_format CHECK (
    id ~ '^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$'
  ),
  CONSTRAINT devices_name_len CHECK (char_length(name) BETWEEN 1 AND 64),
  CONSTRAINT devices_nickname_len CHECK (char_length(nickname) BETWEEN 1 AND 64),
  CONSTRAINT devices_segment_len CHECK (char_length(segment) BETWEEN 1 AND 64),
  CONSTRAINT devices_type_known CHECK (type IN (
    'gateway', 'firewall', 'router', 'switch', 'ap',
    'server', 'database', 'service', 'endpoint'
  ))
);

CREATE TABLE IF NOT EXISTS dependencies (
  id text PRIMARY KEY,
  child_id text NOT NULL REFERENCES devices (id) ON DELETE CASCADE,
  parent_id text NOT NULL REFERENCES devices (id) ON DELETE CASCADE,
  redundancy_group text,
  CONSTRAINT dependencies_id_format CHECK (
    id ~ '^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$'
  ),
  CONSTRAINT dependencies_no_self CHECK (child_id <> parent_id),
  CONSTRAINT dependencies_unique_edge UNIQUE (child_id, parent_id),
  CONSTRAINT dependencies_group_len CHECK (
    redundancy_group IS NULL OR char_length(redundancy_group) BETWEEN 1 AND 64
  )
);

CREATE INDEX IF NOT EXISTS dependencies_child_id_idx ON dependencies (child_id);
CREATE INDEX IF NOT EXISTS dependencies_parent_id_idx ON dependencies (parent_id);

CREATE TABLE IF NOT EXISTS observations (
  device_id text PRIMARY KEY REFERENCES devices (id) ON DELETE CASCADE,
  observed text NOT NULL DEFAULT 'up',
  observed_at timestamptz NOT NULL DEFAULT now(),
  source text,
  message text,
  CONSTRAINT observations_state CHECK (
    observed IN ('up', 'degraded', 'down', 'unknown')
  ),
  CONSTRAINT observations_source_len CHECK (
    source IS NULL OR char_length(source) <= 64
  ),
  CONSTRAINT observations_message_len CHECK (
    message IS NULL OR char_length(message) <= 64
  )
);

ALTER TABLE observations ADD COLUMN IF NOT EXISTS effective text NOT NULL DEFAULT 'up';
ALTER TABLE observations DROP CONSTRAINT IF EXISTS observations_effective;
ALTER TABLE observations ADD CONSTRAINT observations_effective CHECK (
  effective IN ('up', 'down', 'impacted')
);

CREATE TABLE IF NOT EXISTS device_buildings (
  device_id text PRIMARY KEY REFERENCES devices (id) ON DELETE CASCADE,
  building_id text NOT NULL,
  CONSTRAINT device_buildings_building_unique UNIQUE (building_id),
  CONSTRAINT device_buildings_building_id_format CHECK (
    building_id ~ '^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$'
  )
);

-- opened_at stays for as long as that root cause is active.
CREATE TABLE IF NOT EXISTS incidents (
  id text PRIMARY KEY,
  root_cause text NOT NULL UNIQUE REFERENCES devices (id) ON DELETE CASCADE,
  opened_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active',
  CONSTRAINT incidents_status CHECK (status = 'active'),
  CONSTRAINT incidents_id_format CHECK (
    id ~ '^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$'
  )
);

TRUNCATE TABLE
  incidents,
  observations,
  dependencies,
  device_buildings,
  devices
RESTART IDENTITY CASCADE;

INSERT INTO devices (id, name, nickname, type, segment) VALUES
  ('gw-internet', 'Polární hvězda', 'Polární hvězda', 'gateway', 'edge'),
  ('fw-01', 'Městská brána', 'Městská brána', 'firewall', 'edge'),
  ('core-r1', 'Nová radnice', 'Nová radnice', 'router', 'core'),
  ('core-r2', 'Pošta', 'Pošta', 'router', 'core'),
  ('sw-web', 'Rozvodna Dílna', 'Rozvodna Dílna', 'switch', 'dilna'),
  ('web-01', 'Dílna elfů 1', 'Dílna elfů 1', 'server', 'dilna'),
  ('web-02', 'Dílna elfů 2', 'Dílna elfů 2', 'server', 'dilna'),
  ('db-01', 'Sklad dárků', 'Sklad dárků', 'database', 'dilna'),
  ('eshop', 'Santova dílna', 'Santova dílna', 'service', 'dilna'),
  ('sw-office', 'Rozvodna Kancelář', 'Rozvodna Kancelář', 'switch', 'kancelar'),
  ('ap-office', 'Lampa na náměstí', 'Lampa na náměstí', 'ap', 'kancelar'),
  ('pc-support', 'Domek podpory', 'Domek podpory', 'endpoint', 'kancelar'),
  ('nas-backup', 'Archiv přání', 'Archiv přání', 'server', 'kancelar'),
  ('sw-branch', 'Rozvodna Předměstí', 'Rozvodna Předměstí', 'switch', 'predmesti'),
  ('srv-print', 'Tiskárna přání', 'Tiskárna přání', 'server', 'predmesti'),
  ('svc-letters', 'Dopisová služba', 'Dopisová služba', 'service', 'predmesti'),
  ('ap-branch', 'Lampa u rybníka', 'Lampa u rybníka', 'ap', 'predmesti'),
  ('pc-elf', 'Chaloupka skřítků', 'Chaloupka skřítků', 'endpoint', 'predmesti'),
  ('pc-baker', 'Perníková chaloupka', 'Perníková chaloupka', 'endpoint', 'predmesti'),
  ('sw-store', 'Rozvodna Sklady', 'Rozvodna Sklady', 'switch', 'sklady'),
  ('db-stock', 'Sklad hraček', 'Sklad hraček', 'database', 'sklady'),
  ('srv-sleigh', 'Garáž saní', 'Garáž saní', 'server', 'sklady'),
  ('svc-delivery', 'Rozvoz dárků', 'Rozvoz dárků', 'service', 'sklady');

INSERT INTO dependencies (id, child_id, parent_id, redundancy_group) VALUES
  ('fw-01-on-gw-internet', 'fw-01', 'gw-internet', NULL),
  ('core-r1-on-fw-01', 'core-r1', 'fw-01', NULL),
  ('core-r2-on-fw-01', 'core-r2', 'fw-01', NULL),
  ('sw-web-on-core-r1', 'sw-web', 'core-r1', 'core'),
  ('sw-web-on-core-r2', 'sw-web', 'core-r2', 'core'),
  ('web-01-on-sw-web', 'web-01', 'sw-web', NULL),
  ('web-02-on-sw-web', 'web-02', 'sw-web', NULL),
  ('db-01-on-sw-web', 'db-01', 'sw-web', NULL),
  ('eshop-on-db-01', 'eshop', 'db-01', NULL),
  ('eshop-on-web-01', 'eshop', 'web-01', 'web'),
  ('eshop-on-web-02', 'eshop', 'web-02', 'web'),
  ('sw-office-on-core-r1', 'sw-office', 'core-r1', NULL),
  ('ap-office-on-sw-office', 'ap-office', 'sw-office', NULL),
  ('pc-support-on-sw-office', 'pc-support', 'sw-office', NULL),
  ('nas-backup-on-sw-office', 'nas-backup', 'sw-office', NULL),
  ('sw-branch-on-sw-office', 'sw-branch', 'sw-office', NULL),
  ('srv-print-on-sw-branch', 'srv-print', 'sw-branch', NULL),
  ('svc-letters-on-srv-print', 'svc-letters', 'srv-print', NULL),
  ('svc-letters-on-db-01', 'svc-letters', 'db-01', NULL),
  ('ap-branch-on-sw-branch', 'ap-branch', 'sw-branch', NULL),
  ('pc-elf-on-ap-branch', 'pc-elf', 'ap-branch', NULL),
  ('pc-baker-on-ap-branch', 'pc-baker', 'ap-branch', NULL),
  ('sw-store-on-sw-web', 'sw-store', 'sw-web', NULL),
  ('db-stock-on-sw-store', 'db-stock', 'sw-store', NULL),
  ('srv-sleigh-on-sw-store', 'srv-sleigh', 'sw-store', NULL),
  ('svc-delivery-on-db-stock', 'svc-delivery', 'db-stock', NULL),
  ('svc-delivery-on-srv-sleigh', 'svc-delivery', 'srv-sleigh', NULL);

INSERT INTO device_buildings (device_id, building_id) VALUES
  ('sw-branch', 'bld-predmesti-1'),
  ('srv-print', 'bld-predmesti-2'),
  ('svc-letters', 'bld-predmesti-3'),
  ('ap-branch', 'bld-predmesti-4'),
  ('pc-elf', 'bld-predmesti-5'),
  ('pc-baker', 'bld-predmesti-6'),
  ('db-stock', 'bld-sklady-1'),
  ('svc-delivery', 'bld-sklady-2'),
  ('sw-store', 'bld-sklady-3'),
  ('srv-sleigh', 'bld-sklady-4');

INSERT INTO device_buildings (device_id, building_id)
SELECT id, 'bld-' || id FROM devices
WHERE id NOT IN (SELECT device_id FROM device_buildings);

INSERT INTO observations (device_id, observed, effective, observed_at, source)
SELECT id, 'up', 'up', timestamptz '2026-12-09 00:00:00+00', 'seed'
FROM devices;

DO $$
DECLARE
  device_count integer;
  dependency_count integer;
  observation_count integer;
  effective_count integer;
  incident_count integer;
  building_count integer;
BEGIN
  SELECT count(*) INTO device_count FROM devices;
  SELECT count(*) INTO dependency_count FROM dependencies;
  SELECT count(*) INTO observation_count FROM observations WHERE observed = 'up';
  SELECT count(*) INTO effective_count FROM observations WHERE effective = 'up';
  SELECT count(*) INTO incident_count FROM incidents;
  SELECT count(*) INTO building_count FROM device_buildings;
  IF device_count <> 23
    OR dependency_count <> 27
    OR observation_count <> 23
    OR effective_count <> 23
    OR incident_count <> 0
    OR building_count <> 23
  THEN
    RAISE EXCEPTION
      'seed counts devices=% dependencies=% up=% effective=% incidents=% buildings=%',
      device_count, dependency_count, observation_count, effective_count, incident_count, building_count;
  END IF;
END $$;

COMMIT;
