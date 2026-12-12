-- Learner record management: multiple guardians with history, an audit trail of
-- record changes, and archive / soft-delete metadata.
-- (Flyway is disabled in dev; Hibernate creates these and StudentGuardianBackfill
--  copies existing guardians. This file documents the schema for other environments.)

ALTER TABLE students
    ADD COLUMN IF NOT EXISTS archive_reason VARCHAR(40),
    ADD COLUMN IF NOT EXISTS archive_note   VARCHAR(500),
    ADD COLUMN IF NOT EXISTS archived_at    TIMESTAMP,
    ADD COLUMN IF NOT EXISTS archived_by    UUID,
    ADD COLUMN IF NOT EXISTS deleted_by     UUID,
    ADD COLUMN IF NOT EXISTS delete_reason  VARCHAR(500);

-- students.guardian_user_id stays as the PRIMARY guardian (kept in step by the service).
CREATE TABLE IF NOT EXISTS student_guardians (
    id               UUID PRIMARY KEY,
    tenant_id        UUID         NOT NULL,
    school_id        UUID         NOT NULL,
    student_id       UUID         NOT NULL REFERENCES students (id),
    guardian_user_id UUID         NOT NULL REFERENCES users (id),
    relationship     VARCHAR(40),
    is_primary       BOOLEAN      NOT NULL DEFAULT FALSE,
    linked_at        TIMESTAMP    NOT NULL,
    linked_by        UUID,
    unlinked_at      TIMESTAMP,
    unlinked_by      UUID,
    unlink_reason    VARCHAR(500)
);
CREATE INDEX IF NOT EXISTS idx_student_guardian_student ON student_guardians (student_id);
CREATE INDEX IF NOT EXISTS idx_student_guardian_user ON student_guardians (guardian_user_id);
CREATE INDEX IF NOT EXISTS idx_student_guardian_school ON student_guardians (school_id);
-- One current link per learner/guardian pair, and one current primary per learner
CREATE UNIQUE INDEX IF NOT EXISTS uk_student_guardian_active
    ON student_guardians (student_id, guardian_user_id) WHERE unlinked_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_student_guardian_primary
    ON student_guardians (student_id) WHERE unlinked_at IS NULL AND is_primary;

CREATE TABLE IF NOT EXISTS student_history (
    id         UUID PRIMARY KEY,
    tenant_id  UUID         NOT NULL,
    school_id  UUID         NOT NULL,
    student_id UUID         NOT NULL REFERENCES students (id),
    action     VARCHAR(40)  NOT NULL,
    summary    VARCHAR(500) NOT NULL,
    changes    JSONB,
    reason     VARCHAR(500),
    actor_id   UUID,
    actor_name VARCHAR(200),
    created_at TIMESTAMP    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_student_history_student ON student_history (student_id, created_at);

INSERT INTO student_guardians (id, tenant_id, school_id, student_id, guardian_user_id, relationship, is_primary, linked_at, linked_by)
SELECT gen_random_uuid(), s.tenant_id, s.school_id, s.id, s.guardian_user_id, s.guardian_relationship, TRUE, s.created_at, s.created_by
FROM students s
WHERE s.guardian_user_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM student_guardians g WHERE g.student_id = s.id);
