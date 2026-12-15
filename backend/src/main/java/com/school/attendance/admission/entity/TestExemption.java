package com.school.attendance.admission.entity;

import java.util.Arrays;

/** Why an applicant may skip the entrance test. Stored by code, so new kinds need no database change. */
public enum TestExemption {
    TRANSFER("Transfer with previous school results"),
    SIBLING("Sibling of a current learner"),
    STAFF_CHILD("Child of a staff member"),
    OTHER("Other reason");

    private final String label;

    TestExemption(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }

    public static TestExemption of(String code) {
        return Arrays.stream(values()).filter(v -> v.name().equalsIgnoreCase(code == null ? "" : code.trim())).findFirst()
                .orElseThrow(() -> new com.school.attendance.common.exception.BusinessException(
                        "Pick why the applicant is exempt: transfer, sibling, staff child or other."));
    }
}
