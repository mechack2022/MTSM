package com.school.attendance.user.entity;

import com.school.attendance.common.validation.NigerianPhone;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class NextOfKin {
    private String name;
    @NigerianPhone
    private String phone;
    private String relationship;
}
