package com.school.attendance.classmanagement.dto;

import com.school.attendance.classmanagement.entity.ArmName;
import com.school.attendance.classmanagement.entity.ClassName;
import jakarta.validation.constraints.*;
import lombok.*;

import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateClassArmRequest {

    private ClassName className;

    private ArmName armName;

    @Min(value = 1, message = "Capacity must be at least 1")
    @Max(value = 60, message = "Capacity cannot exceed 60 learners")
    private Integer capacity;

    /** null keeps the current lead teacher; use {@code removeLeadCaregiver} to take them off. */
    private UUID leadCaregiverId;

    /** True: the class has no lead teacher any more ("assign later"). */
    private Boolean removeLeadCaregiver;

    /** The room or venue, e.g. "Room J-204". null keeps it; blank clears it. */
    @jakarta.validation.constraints.Size(max = 120, message = "Keep the room under 120 characters")
    private String room;

    private Boolean isActive;
}
