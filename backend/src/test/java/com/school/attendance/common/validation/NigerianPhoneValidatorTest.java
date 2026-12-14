package com.school.attendance.common.validation;

import com.school.attendance.common.util.PhoneNumberValidator;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class NigerianPhoneValidatorTest {

    private final NigerianPhoneValidator validator = new NigerianPhoneValidator();

    @Test
    void acceptsTheSpellingsTheFormsSend() {
        assertThat(validator.isValid("+2348031234567", null)).isTrue();
        assertThat(validator.isValid("08031234567", null)).isTrue();
        assertThat(validator.isValid("2348031234567", null)).isTrue();
        assertThat(validator.isValid("+234 803 123 4567", null)).isTrue();
        assertThat(validator.isValid("", null)).isTrue();
        assertThat(validator.isValid(null, null)).isTrue();
    }

    @Test
    void rejectsNonNigerianOrIncompleteNumbers() {
        assertThat(validator.isValid("+23480312345", null)).isFalse();
        assertThat(validator.isValid("+2346031234567", null)).isFalse();
        assertThat(validator.isValid("+447911123456", null)).isFalse();
        assertThat(validator.isValid("803-ABC-4567", null)).isFalse();
    }

    @Test
    void normalisesToE164() {
        assertThat(PhoneNumberValidator.formatOptional("0803 123 4567")).isEqualTo("+2348031234567");
        assertThat(PhoneNumberValidator.formatOptional(" ")).isNull();
    }
}
