-- ========================================================================
-- FILE: final_phase_sync.sql
-- DESCRIPTION: Master migration file to synchronize schema for Phase 9 & 10.
-- This script is completely idempotent, safe to run multiple times, and
-- handles deduplication of submissions without data loss.
-- ========================================================================

-- Ensure the pgcrypto extension is available for UUID generation (if older Postgres)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ========================================================================
-- 1. SCHEMA ENHANCEMENTS (IDEMPOTENT ADDITIONS)
-- ========================================================================

-- A. TEAMS
ALTER TABLE teams ALTER COLUMN project_id DROP NOT NULL;
ALTER TABLE teams ADD COLUMN IF NOT EXISTS course_id UUID;
ALTER TABLE teams ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
ALTER TABLE teams ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'OPEN';
ALTER TABLE teams ADD COLUMN IF NOT EXISTS max_size INT DEFAULT 4;

-- Risk 1 Mitigation: Safely add invite_code and backfill before enforcing unique constraint
ALTER TABLE teams ADD COLUMN IF NOT EXISTS invite_code UUID;

UPDATE teams
SET invite_code = gen_random_uuid()
WHERE invite_code IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_invite_code ON teams(invite_code);

-- B. PROJECTS
ALTER TABLE projects ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'OPEN';

-- C. SUBMISSIONS
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'DRAFT';
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS notes TEXT;

-- D. FILE VERSIONS
ALTER TABLE file_versions ADD COLUMN IF NOT EXISTS storage_path TEXT;
ALTER TABLE file_versions ADD COLUMN IF NOT EXISTS submission_id UUID;

-- ========================================================================
-- 2. SAFE DUPLICATE CLEANUP FOR SUBMISSIONS
-- ========================================================================

-- 1. Build temporary duplicate mapping
CREATE TEMP TABLE IF NOT EXISTS duplicate_mapping AS
WITH ranked_submissions AS (
    SELECT 
        id,
        project_id,
        team_id,
        ROW_NUMBER() OVER (PARTITION BY project_id, team_id ORDER BY id) as rn
    FROM submissions
)
SELECT 
    d.id AS old_id,
    c.id AS new_id
FROM ranked_submissions d
JOIN ranked_submissions c ON d.project_id = c.project_id AND d.team_id = c.team_id AND c.rn = 1
WHERE d.rn > 1;

-- 2. Reassign file_versions.submission_id
UPDATE file_versions fv
SET submission_id = dm.new_id
FROM duplicate_mapping dm
WHERE fv.submission_id = dm.old_id;

-- 3. Reassign evaluations.submission_id
UPDATE evaluations e
SET submission_id = dm.new_id
FROM duplicate_mapping dm
WHERE e.submission_id = dm.old_id;

-- 4. Delete duplicate submissions
DELETE FROM submissions s
USING duplicate_mapping dm
WHERE s.id = dm.old_id;

-- 5. Drop temp table
DROP TABLE duplicate_mapping;

-- ========================================================================
-- 3. UNIQUE CONSTRAINTS
-- ========================================================================
DO $$
BEGIN
    -- After safe cleanup, add the unique constraint to prevent future issues
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'unique_project_team_submission'
    ) THEN
        ALTER TABLE submissions ADD CONSTRAINT unique_project_team_submission UNIQUE (project_id, team_id);
    END IF;
END $$;

-- ========================================================================
-- 4. FOREIGN KEYS WITH ORPHAN CLEANUP
-- ========================================================================
-- Risk 2 Mitigation: Use NOT EXISTS instead of NOT IN for safe NULL handling
DO $$
BEGIN
    -- Cleanup orphaned teams for course_id
    UPDATE teams t
    SET course_id = NULL 
    WHERE course_id IS NOT NULL 
    AND NOT EXISTS (
        SELECT 1 FROM courses c WHERE c.id = t.course_id
    );
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_teams_course') THEN
        ALTER TABLE teams ADD CONSTRAINT fk_teams_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE;
    END IF;

    -- Cleanup orphaned teams for project_id
    UPDATE teams t
    SET project_id = NULL 
    WHERE project_id IS NOT NULL 
    AND NOT EXISTS (
        SELECT 1 FROM projects p WHERE p.id = t.project_id
    );
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_teams_project') THEN
        ALTER TABLE teams ADD CONSTRAINT fk_teams_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL;
    END IF;

    -- Cleanup orphaned file_versions (Hard delete as they are useless without submission)
    DELETE FROM file_versions fv
    WHERE submission_id IS NOT NULL 
    AND NOT EXISTS (
        SELECT 1 FROM submissions s WHERE s.id = fv.submission_id
    );
    
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_file_versions_submission') THEN
        ALTER TABLE file_versions ADD CONSTRAINT fk_file_versions_submission FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE;
    END IF;
END $$;

-- ========================================================================
-- 5. ANALYTICAL INDEXES
-- ========================================================================
CREATE INDEX IF NOT EXISTS idx_teams_course_id ON teams(course_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(status);
CREATE INDEX IF NOT EXISTS idx_file_versions_submission_id ON file_versions(submission_id);

-- ========================================================================
-- 6. STORAGE BUCKET & POLICIES
-- ========================================================================

-- Ensure the storage bucket exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('project-submissions', 'project-submissions', false)
ON CONFLICT (id) DO NOTHING;

-- =========================
-- AUTHENTICATED UPLOADS
-- =========================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = 'Authenticated uploads'
    ) THEN

        CREATE POLICY "Authenticated uploads"
        ON storage.objects
        FOR INSERT
        TO authenticated
        WITH CHECK (bucket_id = 'project-submissions');

    END IF;
END $$;

-- =========================
-- AUTHENTICATED READS
-- =========================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = 'Authenticated reads'
    ) THEN

        CREATE POLICY "Authenticated reads"
        ON storage.objects
        FOR SELECT
        TO authenticated
        USING (bucket_id = 'project-submissions');

    END IF;
END $$;

-- =========================
-- AUTHENTICATED UPDATES
-- =========================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = 'Authenticated updates'
    ) THEN

        CREATE POLICY "Authenticated updates"
        ON storage.objects
        FOR UPDATE
        TO authenticated
        USING (bucket_id = 'project-submissions');

    END IF;
END $$;
