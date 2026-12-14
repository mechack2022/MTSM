package com.school.attendance.storage.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** Settings for the S3-compatible object store (SeaweedFS in development). */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "storage")
public class StorageProperties {
    /** e.g. http://localhost:9000. Presigned URLs use this host, so browsers must be able to reach it. */
    private String endpoint;
    private String accessKey;
    private String secretKey;
    private String bucket = "mtsms-media";
    private long maxImageSizeBytes = 5 * 1024 * 1024;
    private int presignedUrlExpiryMinutes = 60;
}
