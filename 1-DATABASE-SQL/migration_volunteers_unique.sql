-- Add volunteers_present to events for historical reporting
ALTER TABLE events ADD COLUMN volunteers_present INT DEFAULT 0;

-- Drop global uniqueness of volunteer_id
ALTER TABLE volunteers DROP INDEX volunteer_id;

-- Enforce uniqueness only within the same event
ALTER TABLE volunteers ADD CONSTRAINT unique_event_volunteer UNIQUE (event_id, volunteer_id);
