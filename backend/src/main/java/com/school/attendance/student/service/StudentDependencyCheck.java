package com.school.attendance.student.service;

import com.school.attendance.student.entity.Student;

import java.util.Optional;

/**
 * Implemented by modules that keep records about a learner (attendance, assessments,
 * fees, discipline, ...). A learner can only be deleted while no check reports records;
 * after that the record must be archived instead, so nothing is orphaned.
 */
public interface StudentDependencyCheck {

    /** A short description such as "42 attendance records", or empty when there are none. */
    Optional<String> existingRecords(Student student);
}
