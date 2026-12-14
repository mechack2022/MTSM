package com.school.attendance.student.dto;

import com.school.attendance.common.validation.NigerianPhone;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.UUID;

/** Small request bodies for learner record actions. */
public final class StudentActionRequests {

    private StudentActionRequests() {}

    @Data
    public static class ChangeClassArm {
        @NotNull(message = "New classroom arm is required")
        private UUID classArmId;
        @Size(max = 500)
        private String reason;
    }

    @Data
    public static class Archive {
        /** EXIT_REASON code, e.g. GRADUATED, TRANSFERRED, WITHDRAWN_BY_PARENT. */
        @NotBlank(message = "Archive reason is required")
        private String reason;
        @Size(max = 500)
        private String note;
    }

    @Data
    public static class Restore {
        /** Optional: a different arm when the original one is full or inactive. */
        private UUID classArmId;
        @Size(max = 500)
        private String note;
    }

    @Data
    public static class Delete {
        @NotBlank(message = "A reason is required to delete a learner record")
        @Size(max = 500)
        private String reason;
    }

    @Data
    public static class AddGuardian {
        @NotNull(message = "Guardian details are required")
        @Valid
        private EnrollStudentRequest.GuardianDetails guardian;
        private boolean primary;
        @Size(max = 500)
        private String reason;
    }

    @Data
    public static class ReplaceGuardian {
        @NotNull(message = "New guardian details are required")
        @Valid
        private EnrollStudentRequest.GuardianDetails guardian;
        @NotBlank(message = "A reason is required to replace a guardian")
        @Size(max = 500)
        private String reason;
        /** Email the outgoing guardian that they no longer have access. Off by default. */
        private boolean notifyRemovedGuardian;
    }

    @Data
    public static class UnlinkGuardian {
        @NotBlank(message = "A reason is required to remove a guardian")
        @Size(max = 500)
        private String reason;
        private boolean notifyRemovedGuardian;
    }

    @Data
    public static class UpdateGuardianLink {
        @NotBlank(message = "Relationship is required")
        private String relationship;
    }

    /** Corrects the guardian's own account (shared by all their linked learners). */
    @Data
    public static class UpdateGuardianContact {
        @NotBlank(message = "Guardian first name is required")
        @Size(max = 100)
        private String firstName;
        @NotBlank(message = "Guardian surname is required")
        @Size(max = 100)
        private String lastName;
        @NotBlank(message = "Guardian email is required")
        @jakarta.validation.constraints.Email(message = "Guardian email is invalid")
        private String email;
        @NotBlank(message = "Guardian phone is required")
        @NigerianPhone
        private String phone;
        @Size(max = 500)
        private String reason;
    }
}
