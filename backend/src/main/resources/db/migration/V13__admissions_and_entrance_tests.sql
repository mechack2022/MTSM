-- Admissions and entrance tests: the tenant's admission pipeline (versioned), school
-- intakes, applicants, the tenant-shared objective question bank, entrance test papers,
-- candidate sittings (CBT answers / paper-test scores), and each application's timeline
-- and guardian messages. Published results are final (admission_applications.result).
-- (Flyway is disabled in dev; Hibernate creates these tables. This file documents the
--  schema for other environments and was taken from Hibernate's generated DDL.)

CREATE TABLE IF NOT EXISTS admission_pipelines (
    id uuid primary key,
    version integer not null,
    published_at timestamp(6) not null,
    published_by uuid,
    tenant_id uuid not null,
    published_by_name varchar(200),
    note varchar(500),
    stages jsonb not null,
    constraint uk_admission_pipeline_version unique (tenant_id, version)
);

CREATE TABLE IF NOT EXISTS admission_intakes (
    id uuid primary key,
    closes_on date not null,
    opens_on date not null,
    created_at timestamp(6) not null,
    updated_at timestamp(6),
    school_id uuid not null,
    tenant_id uuid not null,
    session_label varchar(20) not null,
    status varchar(20) not null check (status in ('DRAFT','OPEN','CLOSED')),
    name varchar(150) not null,
    sections jsonb not null
);
CREATE INDEX IF NOT EXISTS idx_admission_intake_school ON admission_intakes (school_id);

CREATE TABLE IF NOT EXISTS admission_questions (
    id uuid primary key,
    marks integer not null,
    created_at timestamp(6) not null,
    updated_at timestamp(6),
    difficulty varchar(10) not null check (difficulty in ('EASY','MEDIUM','HARD')),
    subject varchar(10) not null,
    author_id uuid,
    author_school_id uuid,
    tenant_id uuid not null,
    status varchar(20) not null check (status in ('DRAFT','PENDING','APPROVED','RETIRED')),
    type varchar(20) not null check (type in ('SINGLE','MULTIPLE','TRUE_FALSE')),
    section varchar(30) not null check (section in ('EARLY_YEARS','PRIMARY','JUNIOR_SECONDARY','SENIOR_SECONDARY')),
    author_name varchar(200),
    author_school_name varchar(200),
    review_note varchar(500),
    text varchar(2000) not null,
    correct jsonb not null,
    options jsonb not null
);
CREATE INDEX IF NOT EXISTS idx_admission_question_bank ON admission_questions (tenant_id, section, subject, status);
CREATE INDEX IF NOT EXISTS idx_admission_question_school ON admission_questions (author_school_id);

CREATE TABLE IF NOT EXISTS entrance_test_papers (
    id uuid primary key,
    duration_minutes integer not null,
    pass_mark integer not null,
    shuffle boolean not null,
    start_time time(6) not null,
    test_date date not null,
    invigilator_pin varchar(6) not null,
    created_at timestamp(6) not null,
    results_published_at timestamp(6),
    row_version bigint,
    updated_at timestamp(6),
    mode varchar(10) not null check (mode in ('CBT','PAPER')),
    venue varchar(10) not null check (venue in ('SCHOOL','REMOTE')),
    intake_id uuid not null,
    school_id uuid not null,
    tenant_id uuid not null,
    status varchar(20) not null check (status in ('DRAFT','PUBLISHED','IN_PROGRESS','CLOSED','RESULTS_PUBLISHED')),
    section varchar(30) not null check (section in ('EARLY_YEARS','PRIMARY','JUNIOR_SECONDARY','SENIOR_SECONDARY')),
    level varchar(40) not null,
    name varchar(150) not null,
    results_published_by varchar(200),
    instructions varchar(2000),
    sections jsonb not null
);
CREATE INDEX IF NOT EXISTS idx_entrance_paper_school ON entrance_test_papers (school_id, intake_id);

CREATE TABLE IF NOT EXISTS admission_applications (
    id uuid primary key,
    date_of_birth date not null,
    doc_birth_certificate boolean not null,
    doc_passport_photo boolean not null,
    doc_report_card boolean not null,
    created_at timestamp(6) not null,
    payment_at timestamp(6),
    row_version bigint,
    updated_at timestamp(6),
    payment_status varchar(10) not null check (payment_status in ('PAID','NOT_PAID')),
    created_by uuid,
    intake_id uuid not null,
    pipeline_id uuid not null,
    school_id uuid not null,
    student_id uuid,
    tenant_id uuid not null,
    guardian_phone varchar(20) not null,
    status varchar(20) not null check (status in ('IN_PROGRESS','NOT_ADMITTED','OFFERED','ACCEPTED','DECLINED','WITHDRAWN','ENROLLED')),
    ref varchar(30) not null,
    section varchar(30) not null check (section in ('EARLY_YEARS','PRIMARY','JUNIOR_SECONDARY','SENIOR_SECONDARY')),
    admission_type varchar(40) not null,
    gender varchar(40) not null,
    guardian_relationship varchar(40) not null,
    level varchar(40) not null,
    stage_id varchar(60) not null,
    first_name varchar(100) not null,
    guardian_first_name varchar(100) not null,
    guardian_last_name varchar(100) not null,
    last_name varchar(100) not null,
    guardian_email varchar(200) not null,
    payment_by varchar(200),
    prior_school varchar(200),
    payment_note varchar(300),
    closed_reason varchar(500),
    result jsonb,
    constraint uk_admission_application_ref unique (school_id, ref)
);
CREATE INDEX IF NOT EXISTS idx_admission_application_school ON admission_applications (school_id, status);
CREATE INDEX IF NOT EXISTS idx_admission_application_intake ON admission_applications (intake_id);

CREATE TABLE IF NOT EXISTS admission_events (
    id uuid primary key,
    created_at timestamp(6) not null,
    actor_id uuid,
    application_id uuid not null,
    school_id uuid not null,
    icon varchar(40) not null,
    actor_name varchar(200),
    text varchar(500) not null
);
CREATE INDEX IF NOT EXISTS idx_admission_event_app ON admission_events (application_id, created_at);

CREATE TABLE IF NOT EXISTS admission_messages (
    id uuid primary key,
    created_at timestamp(6) not null,
    channel varchar(10) not null check (channel in ('EMAIL','SMS')),
    status varchar(10) not null check (status in ('SENT','QUEUED','FAILED')),
    application_id uuid not null,
    school_id uuid not null,
    sent_by_name varchar(200),
    subject varchar(200) not null,
    to_address varchar(200) not null,
    body varchar(4000) not null
);
CREATE INDEX IF NOT EXISTS idx_admission_message_app ON admission_messages (application_id, created_at);

CREATE TABLE IF NOT EXISTS candidate_sittings (
    id uuid primary key,
    auto_submitted boolean not null,
    failed_logins integer not null,
    tab_switches integer not null,
    created_at timestamp(6) not null,
    deadline_at timestamp(6),
    row_version bigint,
    started_at timestamp(6),
    submitted_at timestamp(6),
    access_code varchar(12) not null,
    application_id uuid not null,
    paper_id uuid not null,
    school_id uuid not null,
    tenant_id uuid not null,
    status varchar(20) not null check (status in ('SCHEDULED','IN_PROGRESS','SUBMITTED','ABSENT')),
    candidate_no varchar(30) not null,
    session_token_hash varchar(64),
    answers jsonb not null,
    paper_scores jsonb not null,
    questions jsonb not null,
    constraint uk_candidate_sitting_application unique (application_id),
    constraint uk_candidate_sitting_access_code unique (access_code)
);
CREATE INDEX IF NOT EXISTS idx_candidate_sitting_paper ON candidate_sittings (paper_id);
CREATE INDEX IF NOT EXISTS idx_candidate_sitting_candidate_no ON candidate_sittings (candidate_no);
