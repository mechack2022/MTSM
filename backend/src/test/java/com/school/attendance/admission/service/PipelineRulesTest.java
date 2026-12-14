package com.school.attendance.admission.service;

import com.school.attendance.admission.entity.AdmissionApplication;
import com.school.attendance.admission.entity.PipelineStage;
import com.school.attendance.admission.entity.PipelineStage.Type;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PipelineRulesTest {

    private static PipelineStage stage(String id, Type type, boolean active) {
        return new PipelineStage(id, id, type, active, true, "Hello {child} from {school}");
    }

    @Test
    void defaultPipelineIsValid() {
        assertThat(PipelineRules.problems(PipelineStage.defaults())).isEmpty();
    }

    @Test
    void lockedStagesMustStayOn() {
        List<PipelineStage> stages = new ArrayList<>(PipelineStage.defaults());
        stages.set(1, stage("stg-test", Type.ENTRANCE_TEST, false));
        assertThat(PipelineRules.problems(stages)).contains("Entrance test must stay on.");
    }

    @Test
    void orderRules() {
        List<PipelineStage> stages = List.of(
                stage("a", Type.OFFER, true),
                stage("b", Type.PAYMENT, true),
                stage("c", Type.ENTRANCE_TEST, true),
                stage("d", Type.PLACEMENT, true));
        assertThat(PipelineRules.problems(stages)).contains("The entrance test must come before the admission offer.");

        List<PipelineStage> payFirst = List.of(
                stage("a", Type.ENTRANCE_TEST, true),
                stage("b", Type.PAYMENT, true),
                stage("c", Type.OFFER, true),
                stage("d", Type.PLACEMENT, true));
        assertThat(PipelineRules.problems(payFirst)).contains("Payment stages must come after the admission offer.");

        List<PipelineStage> placementNotLast = List.of(
                stage("a", Type.ENTRANCE_TEST, true),
                stage("b", Type.OFFER, true),
                stage("c", Type.PLACEMENT, true),
                stage("d", Type.CUSTOM, true));
        assertThat(PipelineRules.problems(placementNotLast)).contains("Placement & enrolment must be the last stage.");
    }

    @Test
    void duplicateIdsAndBlankNamesAreRefused() {
        List<PipelineStage> stages = List.of(
                stage("a", Type.ENTRANCE_TEST, true),
                new PipelineStage("a", " ", Type.OFFER, true, false, ""),
                stage("c", Type.PLACEMENT, true));
        assertThat(PipelineRules.problems(stages)).contains("Every stage needs its own id.", "Every stage needs a name.");
    }

    @Test
    void nextSkipsSwitchedOffStages() {
        List<PipelineStage> stages = PipelineStage.defaults(); // interview is off
        assertThat(PipelineRules.next(stages, "stg-test")).map(PipelineStage::id).contains("stg-offer");
        assertThat(PipelineRules.next(stages, "stg-place")).isEmpty();
    }

    @Test
    void blockers() {
        AdmissionApplication a = AdmissionApplication.builder()
                .status(AdmissionApplication.Status.IN_PROGRESS)
                .paymentStatus(AdmissionApplication.PaymentStatus.NOT_PAID)
                .build();
        assertThat(PipelineRules.advanceBlocker(a, stage("d", Type.DOCUMENT_REVIEW, true))).isEqualTo("Tick all required documents first.");
        a.setDocBirthCertificate(true);
        a.setDocReportCard(true);
        a.setDocPassportPhoto(true);
        assertThat(PipelineRules.advanceBlocker(a, stage("d", Type.DOCUMENT_REVIEW, true))).isNull();
        assertThat(PipelineRules.advanceBlocker(a, stage("t", Type.ENTRANCE_TEST, true))).contains("not been published");
        assertThat(PipelineRules.advanceBlocker(a, stage("o", Type.OFFER, true))).isEqualTo("Issue the admission offer first.");
        assertThat(PipelineRules.advanceBlocker(a, stage("p", Type.PAYMENT, true))).isEqualTo("Mark the payment as received first.");
        assertThat(PipelineRules.advanceBlocker(a, stage("x", Type.INTERVIEW, true))).isNull();
        a.setStatus(AdmissionApplication.Status.WITHDRAWN);
        assertThat(PipelineRules.advanceBlocker(a, stage("x", Type.INTERVIEW, true))).isEqualTo("This application is withdrawn.");
    }

    @Test
    void fillsTemplate() {
        assertThat(PipelineRules.fill("{child} at {school}, {child}!", "Ada", "Covenant")).isEqualTo("Ada at Covenant, Ada!");
    }
}
