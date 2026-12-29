package com.school.attendance.activity.service;

import com.school.attendance.activity.entity.Activity;
import org.springframework.data.repository.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Adds and reads rows only: no update or delete is offered on purpose. */
public interface ActivityRepository extends Repository<Activity, UUID> {

    <S extends Activity> S save(S activity);

    <S extends Activity> List<S> saveAll(Iterable<S> activities);

    boolean existsBySource(String source);

    Optional<Activity> findFirstByOrderByHappenedAtAsc();
}
