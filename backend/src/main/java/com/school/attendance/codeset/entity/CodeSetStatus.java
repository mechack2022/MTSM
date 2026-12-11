package com.school.attendance.codeset.entity;

/**
 * Lifecycle of a code set.
 * <ul>
 *   <li>DRAFT     – being prepared; not returned by form lookups; may be deleted.</li>
 *   <li>PUBLISHED – live; returned by form lookups and synced to campus replicas.</li>
 *   <li>ARCHIVED  – withdrawn; hidden from lookups and read-only. Records that already
 *                   reference its values keep them. Can be restored.</li>
 * </ul>
 */
public enum CodeSetStatus {
    DRAFT,
    PUBLISHED,
    ARCHIVED
}
