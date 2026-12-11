-- ============================================================================
-- Migration: staff.department / staff.highest_qualification hold code set codes
-- ============================================================================
-- These columns were Java enums; they now store codes from the tenant's
-- STAFF_DEPARTMENT and QUALIFICATION application code sets. Drop any CHECK
-- constraints that listed the old enum values. (StaffCodeSetSchemaFix does the
-- same at startup while Flyway is disabled.)
-- ============================================================================

DO $$
DECLARE r record;
BEGIN
    FOR r IN
        SELECT con.conname
        FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        WHERE rel.relname = 'staff' AND con.contype = 'c'
          AND (pg_get_constraintdef(con.oid) ILIKE '%department%'
               OR pg_get_constraintdef(con.oid) ILIKE '%highest_qualification%')
    LOOP
        EXECUTE format('ALTER TABLE staff DROP CONSTRAINT %I', r.conname);
    END LOOP;
END $$;
