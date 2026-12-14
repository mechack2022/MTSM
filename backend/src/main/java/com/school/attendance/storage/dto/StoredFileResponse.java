package com.school.attendance.storage.dto;

/**
 * An uploaded object. Persist {@code key} on the owning record (e.g. students.photo_key);
 * {@code url} is a short-lived presigned link for display only.
 */
public record StoredFileResponse(String key, String url, String contentType, long size) {}
