package com.school.attendance.storage.service;

/** The object store could not be reached or rejected the request (mapped to 503). */
public class StorageUnavailableException extends RuntimeException {
    public StorageUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
