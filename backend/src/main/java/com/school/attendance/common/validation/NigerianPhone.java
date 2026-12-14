package com.school.attendance.common.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;

/**
 * A Nigerian mobile number: +234 followed by 10 digits (e.g. +2348031234567), also
 * accepted as 08031234567 or 2348031234567. Empty values pass; add {@code @NotBlank}
 * for required fields. Services store the number as +234XXXXXXXXXX via
 * {@link com.school.attendance.common.util.PhoneNumberValidator#formatNigerianPhoneNumber}.
 */
@Documented
@Constraint(validatedBy = NigerianPhoneValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE_USE})
@Retention(RetentionPolicy.RUNTIME)
public @interface NigerianPhone {

    String message() default "must be a valid Nigerian mobile number: +234 followed by 10 digits, e.g. +2348031234567";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
