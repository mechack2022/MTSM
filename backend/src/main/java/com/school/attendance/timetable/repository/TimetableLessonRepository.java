package com.school.attendance.timetable.repository;

import com.school.attendance.timetable.entity.TimetableLesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface TimetableLessonRepository extends JpaRepository<TimetableLesson, UUID> {
    List<TimetableLesson> findBySchoolIdAndTermId(UUID schoolId, UUID termId);

    List<TimetableLesson> findByTermIdAndClassArmIdAndSubjectId(UUID termId, UUID armId, UUID subjectId);

    List<TimetableLesson> findBySchoolIdAndDayOfWeekNotIn(UUID schoolId, Collection<Integer> days);

    List<TimetableLesson> findByPeriodIdIn(Collection<UUID> periodIds);

    @Modifying
    @Query("DELETE FROM TimetableLesson l WHERE l.schoolId = :schoolId AND l.termId = :termId AND (:all = true OR l.locked = false)")
    int clear(@Param("schoolId") UUID schoolId, @Param("termId") UUID termId, @Param("all") boolean all);
}
