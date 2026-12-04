-- samkushell.com event log (Cloudflare D1 database "samkushell-events", bound to the Pages project as DB).
-- Already applied (2026-12-04, database id 5778fb47-fac7-487f-942e-1b9b4229ce6d); kept here as the record.
-- One row per event (see server/events.js). Fields most rows have get columns; the rest of the event's
-- whitelisted fields sit in props as JSON (read them with json_extract(props, '$.trick')).
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  ts INTEGER NOT NULL,       -- server time, ms
  day INTEGER NOT NULL,      -- server UTC day number (days since 1970-01-01)
  name TEXT NOT NULL,        -- visit, view, outbound, spin, tap
  path TEXT,                 -- page path on visit and view
  country TEXT,              -- from Cloudflare, two letters
  device TEXT,               -- phone / tablet / desktop
  ref TEXT,                  -- referrer host on visit, else null
  props TEXT NOT NULL        -- JSON of the event's other whitelisted fields
);
CREATE INDEX IF NOT EXISTS events_name_day ON events(name, day);
