-- ============================================================================
-- Migration: Create Students Table
-- ============================================================================
-- Learners enrolled through the "Enroll New Student" form.
-- Code-set-backed columns (gender, blood_group, …) store the code value's code.
-- guardian_user_id points at users.id; the guardian account is created on
-- enrollment (GUARDIAN role + verification email) or reused for siblings.
-- ============================================================================

CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    school_id UUID NOT NULL,
    admission_number VARCHAR(40) NOT NULL,

    -- Academic placement
    school_section VARCHAR(50) NOT NULL,
    class_arm_id UUID NOT NULL REFERENCES class_arms(id),
    academic_session_id UUID NOT NULL REFERENCES academic_sessions(id),
    academic_term_id UUID NOT NULL REFERENCES academic_terms(id),
    residency_status VARCHAR(40),
    transport_mode VARCHAR(40),
    sss_department VARCHAR(40),
    meal_plan VARCHAR(40),
    nap_schedule VARCHAR(40),
    attendance_schedule VARCHAR(40),

    -- Bio-data
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    gender VARCHAR(40),
    date_of_birth DATE NOT NULL,
    nin VARCHAR(11),
    photo_key VARCHAR(300),          -- object-storage key (private bucket, presigned URLs)
    state_of_origin_id VARCHAR(40),
    lga_id VARCHAR(40),
    blood_group VARCHAR(40),
    genotype VARCHAR(40),
    religion VARCHAR(40),
    nationality VARCHAR(40),
    admission_type VARCHAR(40),

    -- Guardian & contacts
    guardian_user_id UUID NOT NULL REFERENCES users(id),
    guardian_relationship VARCHAR(40),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relationship VARCHAR(40),
    residential_address VARCHAR(500),

    -- Medical
    medical_conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
    allergies JSONB NOT NULL DEFAULT '[]'::jsonb,
    immunizations JSONB NOT NULL DEFAULT '[]'::jsonb,
    medical_notes VARCHAR(1000),

    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',

    -- Audit
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP,
    created_by UUID,
    updated_by UUID,

    CONSTRAINT uk_student_admission_number UNIQUE (school_id, admission_number)
);

CREATE INDEX IF NOT EXISTS idx_student_school_id ON students(school_id);
CREATE INDEX IF NOT EXISTS idx_student_tenant_id ON students(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_class_arm_id ON students(class_arm_id);
CREATE INDEX IF NOT EXISTS idx_student_guardian_user_id ON students(guardian_user_id);
CREATE INDEX IF NOT EXISTS idx_student_deleted_at ON students(deleted_at);
CREATE UNIQUE INDEX IF NOT EXISTS uk_student_school_nin
    ON students(school_id, nin) WHERE nin IS NOT NULL AND deleted_at IS NULL;
