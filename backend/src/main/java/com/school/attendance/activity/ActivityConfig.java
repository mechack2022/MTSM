package com.school.attendance.activity;

import com.school.attendance.activity.service.ActivityRecorder;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Puts the recorder behind every API request, so new endpoints are recorded without extra work. */
@Configuration
@RequiredArgsConstructor
public class ActivityConfig implements WebMvcConfigurer {

    private final ActivityRecorder recorder;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(recorder).addPathPatterns("/api/v1/**");
    }
}
