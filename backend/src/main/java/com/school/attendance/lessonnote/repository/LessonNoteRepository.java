package com.school.attendance.lessonnote.repository;

import com.school.attendance.lessonnote.entity.LessonNote;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LessonNoteRepository extends JpaRepository<LessonNote, UUID> {
    Optional<LessonNote> findByTermIdAndClassNameAndSubjectIdAndWeekAndStaffId(UUID termId, String className, UUID subjectId, Integer week, UUID staffId);

    List<LessonNote> findBySchoolIdAndTermId(UUID schoolId, UUID termId);

    List<LessonNote> findByTermIdAndStaffId(UUID termId, UUID staffId);

    Optional<LessonNote> findByIdAndSchoolId(UUID id, UUID schoolId);

    /** A teacher's notes for a subject, newest first: to start a new note from. */
    List<LessonNote> findByStaffIdAndSubjectIdOrderByWeekStartDesc(UUID staffId, UUID subjectId, Pageable page);
}
