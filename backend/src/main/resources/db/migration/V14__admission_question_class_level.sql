-- Admission questions are set per class (the class the child applies for), e.g. 'JSS 2'.
-- A test paper for a class only uses questions for that class. Older questions have no
-- class until someone edits them.
ALTER TABLE admission_questions ADD COLUMN IF NOT EXISTS class_level VARCHAR(40);

CREATE INDEX IF NOT EXISTS idx_admission_questions_pool
    ON admission_questions (tenant_id, section, class_level, subject, status);
