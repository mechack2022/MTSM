package com.school.attendance.student.service;

import java.util.UUID;

/** Who is performing a learner-record action (from the JWT). */
public record Actor(UUID userId, String name, boolean schoolAdmin) {}
