package com.school.attendance.teaching.repository;

import com.school.attendance.teaching.entity.TeacherSubject;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TeacherSubjectRepository extends JpaRepository<TeacherSubject, UUID> {

    List<TeacherSubject> findBySchoolIdAndStatusAndDeletedAtIsNull(UUID schoolId, String status);

    List<TeacherSubject> findByStaffIdAndDeletedAtIsNull(UUID staffId);

    Optional<TeacherSubject> findByIdAndDeletedAtIsNull(UUID id);

    /** Any row ever, removed ones included: the start-up fill leaves staff who have had a list alone. */
    boolean existsByStaffId(UUID staffId);

    List<TeacherSubject> findByStaffIdInAndDeletedAtIsNull(Collection<UUID> staffIds);
}
