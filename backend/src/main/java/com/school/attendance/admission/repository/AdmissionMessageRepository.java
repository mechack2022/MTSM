package com.school.attendance.admission.repository;

import com.school.attendance.admission.entity.AdmissionMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AdmissionMessageRepository extends JpaRepository<AdmissionMessage, UUID> {

    List<AdmissionMessage> findByApplicationIdOrderByCreatedAtAsc(UUID applicationId);
}
