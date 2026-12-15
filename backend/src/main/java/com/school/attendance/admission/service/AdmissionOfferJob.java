package com.school.attendance.admission.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Every hour: reminds guardians whose offer is about to run out and marks unanswered offers
 * lapsed once their respond-by date has passed (see {@link AdmissionApplicationService#sweepOffer}).
 * Each offer is handled in its own transaction, so one failure does not stop the others.
 * Turn off with {@code app.admissions.offer-job.enabled=false}.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.admissions.offer-job.enabled", havingValue = "true", matchIfMissing = true)
public class AdmissionOfferJob {

    private final AdmissionApplicationService applications;

    @Scheduled(cron = "${app.admissions.offer-job.cron:0 5 * * * *}")
    public void run() {
        LocalDate today = LocalDate.now();
        int reminded = 0, lapsed = 0;
        for (UUID id : applications.openOfferIds()) {
            try {
                switch (applications.sweepOffer(id, today)) {
                    case REMINDED -> reminded++;
                    case LAPSED -> lapsed++;
                    default -> { }
                }
            } catch (Exception e) {
                log.warn("Admission offer {} could not be checked: {}", id, e.getMessage());
            }
        }
        if (reminded + lapsed > 0) log.info("Admission offers: {} reminder(s) emailed, {} offer(s) lapsed", reminded, lapsed);
    }
}
