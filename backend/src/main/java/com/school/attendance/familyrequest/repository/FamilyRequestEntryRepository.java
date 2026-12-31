package com.school.attendance.familyrequest.repository;

import com.school.attendance.familyrequest.entity.FamilyRequestEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface FamilyRequestEntryRepository extends JpaRepository<FamilyRequestEntry, UUID> {

    /** What the parent may read. */
    List<FamilyRequestEntry> findByRequestIdInAndNoteFalseOrderByHappenedAtAsc(Collection<Long> requestIds);

    /** Everything, for the school. */
    List<FamilyRequestEntry> findByRequestIdOrderByHappenedAtAsc(Long requestId);
}
