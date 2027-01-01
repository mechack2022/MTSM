package com.school.attendance.activity.service;

import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

import java.lang.reflect.Method;
import java.util.Set;
import java.util.TreeSet;

import static org.assertj.core.api.Assertions.assertThat;

/** Every endpoint that changes something has a name in the activity log. */
class ActivityCatalogTest {

    @Test
    void everyChangingEndpointIsNamedAndNoNameIsLeftOver() throws Exception {
        Set<String> changing = new TreeSet<>();
        Set<String> reading = new TreeSet<>();
        var scan = new ClassPathScanningCandidateComponentProvider(false);
        scan.addIncludeFilter(new AnnotationTypeFilter(RestController.class));
        for (var bean : scan.findCandidateComponents("com.school.attendance")) {
            Class<?> c = Class.forName(bean.getBeanClassName());
            RequestMapping base = AnnotatedElementUtils.findMergedAnnotation(c, RequestMapping.class);
            String root = base == null || base.path().length == 0 ? "" : base.path()[0];
            for (Method m : c.getDeclaredMethods()) {
                RequestMapping on = AnnotatedElementUtils.findMergedAnnotation(m, RequestMapping.class);
                if (on == null) continue;
                String path = (root + (on.path().length == 0 ? "" : on.path()[0])).replaceFirst("^/api/v1", "");
                for (RequestMethod v : on.method()) (v == RequestMethod.GET ? reading : changing).add(v + " " + path);
            }
        }
        Set<String> named = new TreeSet<>(ActivityCatalog.keys());
        named.addAll(ActivityCatalog.SKIPPED);
        assertThat(named).as("add the endpoint to ActivityCatalog").containsAll(changing);
        named.removeAll(changing);
        named.removeAll(reading);
        assertThat(named).as("names for endpoints that no longer exist").isEmpty();
    }

    @Test
    void anUnknownEndpointStillGetsAPlainName() {
        var e = ActivityCatalog.of("DELETE", "/students/{id}/pets/{petId}");
        assertThat(e.area()).isEqualTo(ActivityCatalog.Area.LEARNERS);
        assertThat(e.label()).isEqualTo("Deleted: students");
        assertThat(e.important()).isTrue();
    }
}
