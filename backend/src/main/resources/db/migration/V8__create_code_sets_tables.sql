-- ============================================================================
-- Migration: Application code sets
-- ============================================================================
-- Tenant-owned option lists (GENDER, BLOOD_GROUP, BUS_LINES, ...) used by form
-- fields instead of hard-coded <option> lists. See docs/APPLICATION_CODE_SETS.md.
--
-- 1. Multi-tenancy: every row carries tenant_id; codes are unique per tenant.
-- 2. Codes are UPPER_SNAKE_CASE, immutable and never reused (values are retired,
--    not deleted, once a set has been published).
-- 3. School-appended values: scope = 'SCHOOL' with school_id.
-- 4. revision: bumped on every change so campus replicas know when to re-sync.
-- 5. lock_version: optimistic locking.
-- ============================================================================

CREATE TABLE IF NOT EXISTS code_sets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL,
    code            VARCHAR(40)  NOT NULL,
    name            VARCHAR(120) NOT NULL,
    description     VARCHAR(500),
    category        VARCHAR(30)  NOT NULL,
    kind            VARCHAR(20)  NOT NULL,
    policy          VARCHAR(20)  NOT NULL,
    status          VARCHAR(20)  NOT NULL,
    revision        BIGINT       NOT NULL DEFAULT 1,
    published_at    TIMESTAMP,
    archived_at     TIMESTAMP,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at      TIMESTAMP,
    created_by      VARCHAR(64),
    updated_by      VARCHAR(64),
    lock_version    BIGINT       NOT NULL DEFAULT 0,

    CONSTRAINT chk_code_sets_code     CHECK (code ~ '^[A-Z][A-Z0-9_]{0,39}$'),
    CONSTRAINT chk_code_sets_category CHECK (category IN ('ACADEMIC', 'HEALTH', 'OPERATIONS', 'PASTORAL', 'STAFF', 'GENERAL')),
    CONSTRAINT chk_code_sets_kind     CHECK (kind IN ('SYSTEM', 'DEFAULT', 'CUSTOM')),
    CONSTRAINT chk_code_sets_policy   CHECK (policy IN ('ENFORCED', 'APPEND')),
    CONSTRAINT chk_code_sets_status   CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'))
);

-- One code per tenant (ignoring soft-deleted rows)
CREATE UNIQUE INDEX IF NOT EXISTS uk_code_sets_tenant_code
    ON code_sets (tenant_id, code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_code_sets_tenant        ON code_sets (tenant_id);
CREATE INDEX IF NOT EXISTS idx_code_sets_tenant_status ON code_sets (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_code_sets_deleted_at    ON code_sets (deleted_at);

CREATE TABLE IF NOT EXISTS code_values (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code_set_id     UUID         NOT NULL REFERENCES code_sets (id) ON DELETE CASCADE,
    tenant_id       UUID         NOT NULL,
    scope           VARCHAR(20)  NOT NULL DEFAULT 'TENANT',
    school_id       UUID,
    code            VARCHAR(40)  NOT NULL,
    label           VARCHAR(150) NOT NULL,
    description     VARCHAR(500),
    sort_order      INTEGER      NOT NULL DEFAULT 0,
    parent_code     VARCHAR(40),
    attributes      JSONB,
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    retired_at      TIMESTAMP,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by      VARCHAR(64),
    updated_by      VARCHAR(64),
    lock_version    BIGINT       NOT NULL DEFAULT 0,

    CONSTRAINT chk_code_values_code  CHECK (code ~ '^[A-Z][A-Z0-9_]{0,39}$'),
    CONSTRAINT chk_code_values_scope CHECK (scope IN ('TENANT', 'SCHOOL')),
    CONSTRAINT chk_code_values_school_scope CHECK (
        (scope = 'TENANT' AND school_id IS NULL) OR (scope = 'SCHOOL' AND school_id IS NOT NULL)
    )
);

-- A code is unique within its set across all scopes, retired values included (never reused)
CREATE UNIQUE INDEX IF NOT EXISTS uk_code_values_set_code ON code_values (code_set_id, code);
CREATE INDEX IF NOT EXISTS idx_code_values_code_set ON code_values (code_set_id);
CREATE INDEX IF NOT EXISTS idx_code_values_tenant   ON code_values (tenant_id);
CREATE INDEX IF NOT EXISTS idx_code_values_school   ON code_values (school_id);
