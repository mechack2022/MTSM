-- ============================================================================
-- Migration: Academic calendar (sessions, terms, holidays)
-- ============================================================================
-- school_id NULL = tenant default calendar; non-NULL = school-specific calendar.
-- A session's id is what other modules store as "academic year"
-- (e.g. class_arms.academic_year_id).
-- ============================================================================

CREATE TABLE IF NOT EXISTS academic_sessions (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID         NOT NULL,
    school_id                   UUID,
    name                        VARCHAR(9)   NOT NULL,
    label                       VARCHAR(120) NOT NULL,
    start_date                  DATE         NOT NULL,
    end_date                    DATE         NOT NULL,
    status                      VARCHAR(20)  NOT NULL,
    inherit_statutory_holidays  BOOLEAN      NOT NULL DEFAULT TRUE,
    notes                       VARCHAR(500),
    activated_at                TIMESTAMP,
    archived_at                 TIMESTAMP,
    archived_by                 VARCHAR(64),
    revision                    BIGINT       NOT NULL DEFAULT 1,
    created_at                  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by                  VARCHAR(64),
    updated_by                  VARCHAR(64),
    lock_version                BIGINT       NOT NULL DEFAULT 0,

    CONSTRAINT chk_academic_sessions_name   CHECK (name ~ '^\d{4}/\d{4}$'),
    CONSTRAINT chk_academic_sessions_dates  CHECK (end_date >= start_date),
    CONSTRAINT chk_academic_sessions_status CHECK (status IN ('UPCOMING', 'CURRENT', 'ARCHIVED'))
);

-- Unique name per calendar scope (tenant default vs each school)
CREATE UNIQUE INDEX IF NOT EXISTS uk_academic_sessions_tenant_name
    ON academic_sessions (tenant_id, name) WHERE school_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_academic_sessions_school_name
    ON academic_sessions (tenant_id, school_id, name) WHERE school_id IS NOT NULL;
-- At most one CURRENT session per calendar scope
CREATE UNIQUE INDEX IF NOT EXISTS uk_academic_sessions_tenant_current
    ON academic_sessions (tenant_id) WHERE status = 'CURRENT' AND school_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_academic_sessions_school_current
    ON academic_sessions (tenant_id, school_id) WHERE status = 'CURRENT' AND school_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_academic_sessions_tenant_status ON academic_sessions (tenant_id, status);

CREATE TABLE IF NOT EXISTS academic_terms (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID        NOT NULL REFERENCES academic_sessions (id) ON DELETE CASCADE,
    tenant_id       UUID        NOT NULL,
    sequence        INTEGER     NOT NULL,
    name            VARCHAR(60) NOT NULL,
    start_date      DATE        NOT NULL,
    end_date        DATE        NOT NULL,
    mid_term_start  DATE,
    mid_term_end    DATE,
    created_at      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_academic_terms_session_sequence UNIQUE (session_id, sequence),
    CONSTRAINT chk_academic_terms_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_academic_terms_mid_term CHECK (
        (mid_term_start IS NULL AND mid_term_end IS NULL)
        OR (mid_term_start >= start_date AND mid_term_end <= end_date AND mid_term_end >= mid_term_start)
    )
);
CREATE INDEX IF NOT EXISTS idx_academic_terms_session ON academic_terms (session_id);

CREATE TABLE IF NOT EXISTS academic_calendar_holidays (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id  UUID         NOT NULL REFERENCES academic_sessions (id) ON DELETE CASCADE,
    tenant_id   UUID         NOT NULL,
    name        VARCHAR(120) NOT NULL,
    start_date  DATE         NOT NULL,
    end_date    DATE         NOT NULL,
    type        VARCHAR(30)  NOT NULL,
    statutory   BOOLEAN      NOT NULL DEFAULT FALSE,
    notes       VARCHAR(300),
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by  VARCHAR(64),

    CONSTRAINT chk_calendar_holidays_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_calendar_holidays_type CHECK (type IN
        ('PUBLIC_HOLIDAY', 'STATE_HOLIDAY', 'SCHOOL_BREAK', 'SCHOOL_EVENT', 'EXAM_PERIOD'))
);
CREATE INDEX IF NOT EXISTS idx_calendar_holidays_session ON academic_calendar_holidays (session_id);
