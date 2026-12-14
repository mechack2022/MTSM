package com.school.attendance.codeset.entity;

/**
 * Who controls a code set's structure.
 * <ul>
 *   <li>SYSTEM  – seeded by the platform; application logic depends on its codes.
 *                 Tenants may relabel and reorder values but not add, retire or delete them.</li>
 *   <li>DEFAULT – seeded from a platform template, then fully owned by the tenant.</li>
 *   <li>CUSTOM  – created by the tenant in the Code Sets Hub.</li>
 * </ul>
 */
public enum CodeSetKind {
    SYSTEM,
    DEFAULT,
    CUSTOM
}
