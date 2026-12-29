-- ============================================================================
--  SafeEvent AI — Migration v2
--  1. Account approval workflow  (users.status)
--  2. Volunteer supervising staff (volunteers.assigned_staff_id)
--
--  Run ONCE, after schema.sql and data.sql, before restarting the services.
--    MySQL Workbench:  File -> Open SQL Script -> this file -> Execute
--    Terminal:         mysql -u root -p < migration_v2_account_approval.sql
--
--  Safe to re-run: every statement is idempotent or guarded.
-- ============================================================================

USE safeevent_db;

-- MySQL Workbench enables SQL_SAFE_UPDATES by default, which refuses any
-- UPDATE whose WHERE clause does not reference a key column. The status
-- migration below filters on `status`, which is not a key, so it is turned off
-- for this session and restored at the end. The UPDATE also carries `id > 0`
-- so it satisfies safe-update mode even if this line is skipped.
SET @old_safe_updates := @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

-- ---------------------------------------------------------------------------
-- 1. ACCOUNT APPROVAL STATUS
-- ---------------------------------------------------------------------------
-- The `status` column already exists as VARCHAR(50) DEFAULT 'Active'. No new
-- column is needed — only its vocabulary changes:
--
--     PENDING    self-registered, awaiting administrator review
--     APPROVED   may log in and reach their dashboard
--     REJECTED   registration refused; login permanently denied
--
-- Every user seeded by data.sql carries 'Active'. They are existing, trusted
-- accounts, so they migrate straight to APPROVED — nobody gets locked out.
UPDATE users
   SET status = 'APPROVED'
 WHERE id > 0
   AND (status IS NULL
     OR status = ''
     OR status = 'Active');

-- Default for rows inserted outside the application (a direct INSERT that
-- omits status) is deliberately PENDING: unknown provenance means unapproved.
ALTER TABLE users
  MODIFY COLUMN status VARCHAR(20) NOT NULL DEFAULT 'PENDING';

-- Email uniqueness is already enforced by the UNIQUE index created in
-- schema.sql (`email VARCHAR(255) NOT NULL UNIQUE`). Nothing to add — the
-- backend's existsByEmail check and this constraint are the two layers.

-- Finding the pending queue is the admin dashboard's hottest query.
-- MySQL has no "CREATE INDEX IF NOT EXISTS", so this is guarded.
SET @idx := (SELECT COUNT(*) FROM information_schema.statistics
              WHERE table_schema = 'safeevent_db'
                AND table_name   = 'users'
                AND index_name   = 'idx_users_status');
SET @sql := IF(@idx = 0,
               'CREATE INDEX idx_users_status ON users(status)',
               'SELECT ''idx_users_status already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- 2. VOLUNTEER -> SUPERVISING STAFF
-- ---------------------------------------------------------------------------
-- The volunteer assignment form lets an organiser pick the staff member a
-- volunteer reports to. volunteers already links to events (event_id) and
-- carries a zone, so the event and zone halves of an assignment need no schema
-- change at all — only the supervisor was missing.
SET @col := (SELECT COUNT(*) FROM information_schema.columns
              WHERE table_schema = 'safeevent_db'
                AND table_name   = 'volunteers'
                AND column_name  = 'assigned_staff_id');
SET @sql := IF(@col = 0,
               'ALTER TABLE volunteers ADD COLUMN assigned_staff_id BIGINT NULL AFTER zone',
               'SELECT ''volunteers.assigned_staff_id already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ON DELETE SET NULL, not CASCADE: removing a staff member must not delete the
-- volunteers who reported to them — it just leaves them unsupervised.
SET @fk := (SELECT COUNT(*) FROM information_schema.table_constraints
             WHERE table_schema   = 'safeevent_db'
               AND table_name     = 'volunteers'
               AND constraint_name = 'fk_volunteers_assigned_staff');
SET @sql := IF(@fk = 0,
               'ALTER TABLE volunteers
                  ADD CONSTRAINT fk_volunteers_assigned_staff
                  FOREIGN KEY (assigned_staff_id) REFERENCES staff(id)
                  ON DELETE SET NULL',
               'SELECT ''fk_volunteers_assigned_staff already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- 3. VERIFY
-- ---------------------------------------------------------------------------
SELECT id, name, email, role, status FROM users ORDER BY id;

SELECT status, COUNT(*) AS accounts
  FROM users
 GROUP BY status;

SHOW COLUMNS FROM volunteers LIKE 'assigned_staff_id';

-- Restore the session's original safe-update setting.
SET SQL_SAFE_UPDATES = @old_safe_updates;
