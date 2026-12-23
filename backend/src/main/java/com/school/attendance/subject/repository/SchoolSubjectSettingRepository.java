package com.school.attendance.subject.repository;

import com.school.attendance.subject.entity.SchoolSubjectSetting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SchoolSubjectSettingRepository extends JpaRepository<SchoolSubjectSetting, UUID> {
    List<SchoolSubjectSetting> findBySchoolId(UUID schoolId);
    Optional<SchoolSubjectSetting> findBySchoolIdAndSubjectId(UUID schoolId, UUID subjectId);
    long countBySubjectIdAndOfferedFalse(UUID subjectId);

    /** Rows of [subjectId, schools not offering it, schools that changed its periods]. */
    @Query("select s.subjectId, sum(case when s.offered = false then 1 else 0 end), "
            + "sum(case when s.offered = true and s.periodsPerWeek is not null then 1 else 0 end) "
            + "from SchoolSubjectSetting s where s.tenantId = :tenantId group by s.subjectId")
    List<Object[]> usageByTenant(UUID tenantId);
}
