package com.school.attendance.admission.service;

import com.school.attendance.admission.entity.AdmissionApplication;
import com.school.attendance.admission.entity.AdmissionApplication.Status;
import com.school.attendance.admission.entity.PipelineStage;
import com.school.attendance.admission.entity.PipelineStage.Type;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Pipeline shape rules and the "can this applicant move on?" check. Same rules as the UI. */
public final class PipelineRules {

    private PipelineRules() {}

    /** Problems that stop a pipeline from being published; empty when it is valid. */
    public static List<String> problems(List<PipelineStage> stages) {
        List<String> out = new ArrayList<>();
        if (stages == null || stages.isEmpty()) return List.of("Add at least one stage.");
        Set<String> ids = new HashSet<>();
        for (PipelineStage s : stages) {
            if (s.id() == null || s.id().isBlank() || !ids.add(s.id())) {
                out.add("Every stage needs its own id.");
                break;
            }
        }
        if (stages.stream().anyMatch(s -> s.type() == null)) {
            out.add("Every stage needs a type.");
            return out;
        }
        List<PipelineStage> active = stages.stream().filter(PipelineStage::active).toList();
        for (Type t : PipelineStage.LOCKED) {
            if (pos(active, t) < 0) out.add(label(t) + " must stay on.");
        }
        for (Type t : PipelineStage.LOCKED) {
            if (active.stream().filter(s -> s.type() == t).count() > 1) out.add("There can only be one " + label(t).toLowerCase() + " stage.");
        }
        if (pos(active, Type.ENTRANCE_TEST) > pos(active, Type.OFFER)) out.add("The entrance test must come before the admission offer.");
        if (active.isEmpty() || active.get(active.size() - 1).type() != Type.PLACEMENT) out.add("Placement & enrolment must be the last stage.");
        if (stages.stream().anyMatch(s -> s.name() == null || s.name().isBlank())) out.add("Every stage needs a name.");
        int offer = pos(active, Type.OFFER);
        for (int i = 0; i < active.size(); i++) {
            if (active.get(i).type() == Type.PAYMENT && i < offer) {
                out.add("Payment stages must come after the admission offer.");
                break;
            }
        }
        return out;
    }

    public static Optional<PipelineStage> stage(List<PipelineStage> stages, String id) {
        return stages.stream().filter(s -> s.id().equals(id)).findFirst();
    }

    /** The next switched-on stage after {@code currentId}, if any. */
    public static Optional<PipelineStage> next(List<PipelineStage> stages, String currentId) {
        List<PipelineStage> active = stages.stream().filter(PipelineStage::active).toList();
        for (int i = 0; i < active.size() - 1; i++) {
            if (active.get(i).id().equals(currentId)) return Optional.of(active.get(i + 1));
        }
        return Optional.empty();
    }

    /** Why the applicant cannot move past their current stage, or null when they can. */
    public static String advanceBlocker(AdmissionApplication a, PipelineStage stage) {
        if (a.isClosed()) return "This application is " + a.getStatus().name().toLowerCase().replace('_', ' ') + ".";
        if (stage == null) return "Unknown stage.";
        return switch (stage.type()) {
            case DOCUMENT_REVIEW -> a.documentsComplete() ? null : "Tick all required documents first.";
            case ENTRANCE_TEST -> a.isTestExempt() ? null : a.getResult() == null ? "The entrance test result has not been published yet."
                    : a.getResult().passed() ? null : "The applicant did not reach the pass mark.";
            case OFFER -> a.getStatus() == Status.ACCEPTED ? null
                    : a.getStatus() == Status.OFFERED ? "Waiting for the guardian to accept the offer." : "Issue the admission offer first.";
            case PAYMENT -> a.getPaymentStatus() == AdmissionApplication.PaymentStatus.PAID ? null : "Mark the payment as received first.";
            case PLACEMENT -> "This is the last step. Use Confirm Enrol.";
            default -> null;
        };
    }

    /** Fills {child} and {school} in a guardian message template. */
    public static String fill(String template, String child, String school) {
        if (template == null) return "";
        return template.replace("{child}", child).replace("{school}", school);
    }

    public static String label(Type t) {
        return switch (t) {
            case DOCUMENT_REVIEW -> "Document review";
            case ENTRANCE_TEST -> "Entrance test";
            case INTERVIEW -> "Interview";
            case OFFER -> "Admission offer";
            case PAYMENT -> "Payment";
            case PLACEMENT -> "Placement & enrolment";
            case CUSTOM -> "Custom step";
        };
    }

    private static int pos(List<PipelineStage> active, Type t) {
        for (int i = 0; i < active.size(); i++) if (active.get(i).type() == t) return i;
        return -1;
    }
}
