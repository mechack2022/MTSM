package com.school.attendance.common.validation;

import com.school.attendance.common.util.PhoneNumberValidator;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class NigerianPhoneValidator implements ConstraintValidator<NigerianPhone, String> {

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        return value == null || value.isBlank() || PhoneNumberValidator.isValidNigerianPhoneNumber(value);
    }
}
