# Enum Migration Guide: Department & HighestQualification

## Overview
This guide explains how the Department and HighestQualification enums affect the database and how the Flyway migration handles the transition.

## Database Impact

### Before (Existing Schema)
```sql
department VARCHAR(100)                -- Any string value allowed
highest_qualification VARCHAR(100)     -- Any string value allowed
```

### After (With Enums)
```sql
department VARCHAR(100)                -- Only enum constant names allowed
  CHECK (department IN ('SCIENCES_AND_STEM', 'HUMANITIES_AND_LANGUAGES', ...))

highest_qualification VARCHAR(100)     -- Only enum constant names allowed
  CHECK (highest_qualification IN ('NCE', 'B_ED', 'B_SC_PGDE', ...))
```

## Key Changes

### 1. Storage Format
Using `@Enumerated(EnumType.STRING)` in JPA means:
- Enum constant **NAMES** are stored as strings (e.g., `"SCIENCES_AND_STEM"`)
- NOT the ordinal position (which would break if enum order changes)
- NOT the display label (e.g., `"Sciences & STEM"`)

### 2. Data Mapping

#### Department Enum Mapping:
| Old Value (Form)              | New Value (Enum Constant) | Database Storage      |
|-------------------------------|---------------------------|-----------------------|
| "Sciences & STEM"             | SCIENCES_AND_STEM         | "SCIENCES_AND_STEM"   |
| "Humanities & Languages"      | HUMANITIES_AND_LANGUAGES  | "HUMANITIES_AND_LANGUAGES" |
| "Primary Homeroom"            | PRIMARY_HOMEROOM          | "PRIMARY_HOMEROOM"    |
| "EYFS & Crèche"              | EYFS_AND_CRECHE           | "EYFS_AND_CRECHE"     |
| "Administration & Operations" | ADMINISTRATION_AND_OPERATIONS | "ADMINISTRATION_AND_OPERATIONS" |

#### HighestQualification Enum Mapping:
| Old Value (Form)                      | New Value (Enum) | Database Storage |
|---------------------------------------|------------------|------------------|
| "NCE (National Certificate...)"       | NCE              | "NCE"            |
| "B.Ed (Bachelor of Education)"        | B_ED             | "B_ED"           |
| "B.Sc / B.A + PGDE"                   | B_SC_PGDE        | "B_SC_PGDE"      |
| "M.Ed / M.Sc"                         | M_ED_M_SC        | "M_ED_M_SC"      |
| "PGDE"                                | PGDE             | "PGDE"           |
| "Registered Nurse (RN / RM)"          | REGISTERED_NURSE | "REGISTERED_NURSE" |
| "OND / HND / General"                 | OND_HND_GENERAL  | "OND_HND_GENERAL" |

## Migration Strategy (V5)

The Flyway migration `V5__add_department_and_qualification_enums.sql` performs these steps:

### Step 1: Data Conversion
Converts any existing data from old format to new enum constant format:
```sql
UPDATE staff SET department = 'SCIENCES_AND_STEM' WHERE department = 'Sciences & STEM';
```

### Step 2: Add Constraints
Adds CHECK constraints to enforce only valid enum values:
```sql
ALTER TABLE staff ADD CONSTRAINT chk_staff_department
CHECK (department IN ('SCIENCES_AND_STEM', 'HUMANITIES_AND_LANGUAGES', ...));
```

### Step 3: Documentation
Adds column comments listing valid enum values for reference.

## Running the Migration

### Development Environment
```bash
# The migration runs automatically when you start the application
./mvnw spring-boot:run

# Or run Flyway manually
./mvnw flyway:migrate
```

### Production Environment
```bash
# Always backup first!
pg_dump your_database > backup_before_enum_migration.sql

# Then deploy and run
./mvnw flyway:migrate
```

## Rollback Strategy

If you need to rollback, create a new migration (V6) to:
1. Remove the CHECK constraints
2. Convert data back to original format (if needed)

```sql
-- V6__rollback_enum_constraints.sql
ALTER TABLE staff DROP CONSTRAINT IF EXISTS chk_staff_department;
ALTER TABLE staff DROP CONSTRAINT IF EXISTS chk_staff_highest_qualification;

-- Optionally convert data back
UPDATE staff SET department =
  CASE department
    WHEN 'SCIENCES_AND_STEM' THEN 'Sciences & STEM'
    -- ... etc
  END;
```

## Validation Checklist

After migration, verify:

- [ ] Existing staff records still load correctly
- [ ] New staff can be created with enum values
- [ ] API responses show correct enum values
- [ ] Frontend dropdowns populate correctly
- [ ] Invalid enum values are rejected with proper error messages
- [ ] No NULL values where enums are required

## Troubleshooting

### Error: "Value not in enum"
**Cause:** Database contains values not matching enum constants
**Solution:** Update the migration mapping to include the missing value

### Error: "CHECK constraint violation"
**Cause:** Trying to insert invalid enum value
**Solution:** Ensure frontend sends correct enum constant names

### Error: "Cannot convert String to Enum"
**Cause:** Database value doesn't match any enum constant
**Solution:** Add missing mapping in Step 1 of migration

## Best Practices

1. **Never use `EnumType.ORDINAL`** - Breaks if enum order changes
2. **Always use `EnumType.STRING`** - Human-readable and stable
3. **Add CHECK constraints** - Enforces data integrity at database level
4. **Test migration on copy first** - Never run untested migrations on production
5. **Keep enum constants immutable** - Renaming breaks existing data

## Adding New Enum Values

When adding new enum values in the future:

1. Add to Java enum:
```java
public enum Department {
    SCIENCES_AND_STEM,
    HUMANITIES_AND_LANGUAGES,
    NEW_DEPARTMENT,  // <-- Add here
    ...
}
```

2. Create migration to update constraint:
```sql
-- V7__add_new_department_value.sql
ALTER TABLE staff DROP CONSTRAINT chk_staff_department;
ALTER TABLE staff ADD CONSTRAINT chk_staff_department
CHECK (department IS NULL OR department IN (
    'SCIENCES_AND_STEM',
    'HUMANITIES_AND_LANGUAGES',
    'NEW_DEPARTMENT',  -- <-- Add here
    ...
));
```

3. Update TypeScript enum in frontend
4. Update label mappings in both frontend and backend

## References

- Flyway Documentation: https://flywaydb.org/documentation/
- JPA Enumerated Types: https://docs.oracle.com/javaee/7/api/javax/persistence/Enumerated.html
- PostgreSQL CHECK Constraints: https://www.postgresql.org/docs/current/ddl-constraints.html
