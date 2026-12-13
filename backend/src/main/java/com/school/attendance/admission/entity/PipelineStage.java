package com.school.attendance.admission.entity;

import java.util.List;

/**
 * One step of an admission pipeline, stored as JSON inside {@link AdmissionPipeline}.
 * {@code message} is emailed to the guardian when an applicant enters the stage;
 * {child} and {school} are filled in.
 */
public record PipelineStage(String id, String name, Type type, boolean active, boolean notifyGuardian, String message) {

    public enum Type { DOCUMENT_REVIEW, ENTRANCE_TEST, INTERVIEW, OFFER, PAYMENT, PLACEMENT, CUSTOM }

    /** Stage types every pipeline must keep switched on. */
    public static final List<Type> LOCKED = List.of(Type.ENTRANCE_TEST, Type.OFFER, Type.PLACEMENT);

    /** The pipeline a tenant starts with (same as the UI's defaults). */
    public static List<PipelineStage> defaults() {
        return List.of(
                new PipelineStage("stg-docs", "Document review", Type.DOCUMENT_REVIEW, true, true,
                        "We have received {child}'s application to {school}. Our registrar is reviewing the documents and will contact you shortly."),
                new PipelineStage("stg-test", "Entrance test", Type.ENTRANCE_TEST, true, true,
                        "{child}'s documents are complete. The entrance test details and exam slip will be sent to you separately."),
                new PipelineStage("stg-interview", "Interview", Type.INTERVIEW, false, true,
                        "Congratulations, {child} passed the entrance test. Please come with {child} for a short interview at {school}."),
                new PipelineStage("stg-offer", "Admission offer", Type.OFFER, true, true,
                        "Congratulations! {school} is pleased to offer {child} admission. Please confirm whether you accept the offer."),
                new PipelineStage("stg-pay", "Acceptance fee", Type.PAYMENT, true, true,
                        "Thank you for accepting the offer for {child}. Please pay the acceptance fee to secure the place."),
                new PipelineStage("stg-place", "Placement & enrolment", Type.PLACEMENT, true, false,
                        "{child} has been placed in a class. Your guardian portal account details will follow by email."));
    }
}
