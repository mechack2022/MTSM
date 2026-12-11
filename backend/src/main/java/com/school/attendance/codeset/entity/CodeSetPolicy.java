package com.school.attendance.codeset.entity;

/**
 * School-level override policy for a code set.
 * <ul>
 *   <li>ENFORCED – schools use the tenant's values only.</li>
 *   <li>APPEND   – schools inherit the tenant's values and may add their own.</li>
 * </ul>
 */
public enum CodeSetPolicy {
    ENFORCED,
    APPEND
}
