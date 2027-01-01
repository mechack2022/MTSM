package com.school.attendance.activity.service;

import com.school.attendance.common.exception.ErrorResponse;
import com.school.attendance.common.exception.ValidationErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.BeanUtils;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

import java.beans.PropertyDescriptor;
import java.lang.reflect.Method;
import java.util.List;

/** Takes the name of what was created, or the error message, from an answer. The answer itself is unchanged. */
@RestControllerAdvice
public class ActivityAnswerReader implements ResponseBodyAdvice<Object> {

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converter) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(Object body, MethodParameter returnType, MediaType type, Class<? extends HttpMessageConverter<?>> converter,
                                  ServerHttpRequest request, ServerHttpResponse response) {
        if (body == null || !(request instanceof ServletServerHttpRequest servlet)) return body;
        HttpServletRequest r = servlet.getServletRequest();
        try {
            if (body instanceof ErrorResponse e) r.setAttribute(ActivityRecorder.ANSWER_ERROR, e.message());
            else if (body instanceof ValidationErrorResponse e) r.setAttribute(ActivityRecorder.ANSWER_ERROR, e.message());
            else if (!"GET".equals(r.getMethod())) r.setAttribute(ActivityRecorder.ANSWER_NAME, name(body));
        } catch (Exception ignored) {
            // The name is a nicety; never disturb the answer for it
        }
        return body;
    }

    static String name(Object body) throws ReflectiveOperationException {
        String first = text(body, "firstName");
        String last = text(body, "lastName");
        if (first != null && last != null) return first + " " + last;
        for (String property : List.of("fullName", "name", "title")) {
            String value = text(body, property);
            if (value != null) return value;
        }
        return null;
    }

    private static String text(Object body, String property) throws ReflectiveOperationException {
        Class<?> type = body.getClass();
        if (!type.getName().startsWith("com.school.attendance")) return null;
        Method getter = null;
        if (type.isRecord()) {
            for (var part : type.getRecordComponents()) if (part.getName().equals(property)) getter = part.getAccessor();
        } else {
            PropertyDescriptor d = BeanUtils.getPropertyDescriptor(type, property);
            if (d != null) getter = d.getReadMethod();
        }
        if (getter == null) return null;
        return getter.invoke(body) instanceof String value && !value.isBlank() ? value : null;
    }
}
