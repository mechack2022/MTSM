package com.school.attendance.subject.repository;

import com.school.attendance.subject.entity.ClassSubject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface ClassSubjectRepository extends JpaRepository<ClassSubject, UUID> {

    List<ClassSubject> findBySchoolIdAndSessionId(UUID schoolId, UUID sessionId);

    List<ClassSubject> findBySchoolIdAndSessionIdAndClassName(UUID schoolId, UUID sessionId, String className);

    /** Sessions (other than this one) where this level had a list, for carrying it forward. */
    @Query("select distinct c.sessionId from ClassSubject c where c.schoolId = :schoolId and c.className = :className and c.sessionId <> :sessionId")
    List<UUID> otherSessionsWith(UUID schoolId, String className, UUID sessionId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from ClassSubject c where c.schoolId = :schoolId and c.sessionId = :sessionId and c.className = :className")
    void deleteLevel(UUID schoolId, UUID sessionId, String className);
}
