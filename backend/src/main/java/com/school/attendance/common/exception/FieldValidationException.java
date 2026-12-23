package com.school.attendance.common.exception;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * A business rule broken by one or more named fields. Answers 400 with the same body as bean
 * validation ({@code errors: {field: message}}), so a form can show each message beside its field.
 * Field names follow the request's JSON paths, e.g. {@code endDate} or {@code terms[1].startDate}.
 */
public class FieldValidationException extends BusinessException {

    private final Map<String, String> errors;

    public FieldValidationException(Map<String, String> errors) {
        super(errors.values().iterator().next());
        this.errors = Collections.unmodifiableMap(new LinkedHashMap<>(errors));
    }

    public Map<String, String> getErrors() {
        return errors;
    }
}
