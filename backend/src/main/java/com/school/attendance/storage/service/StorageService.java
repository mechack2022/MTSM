package com.school.attendance.storage.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.storage.config.StorageProperties;
import com.school.attendance.storage.dto.StoredFileResponse;
import io.minio.*;
import io.minio.errors.ErrorResponseException;
import io.minio.http.Method;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * Stores images in the S3-compatible bucket (SeaweedFS in development).
 *
 * <ul>
 *   <li>Keys are tenant/school scoped: {@code tenants/{tenantId}/schools/{schoolId}/{folder}/{uuid}.{ext}}.</li>
 *   <li>The bucket is private; clients only ever get short-lived presigned GET URLs.</li>
 *   <li>File type is detected from the bytes, never trusted from the client.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StorageService {

    private final MinioClient minio;
    private final StorageProperties props;

    private enum ImageType {
        JPEG("image/jpeg", "jpg"), PNG("image/png", "png"), WEBP("image/webp", "webp");
        final String mime;
        final String ext;
        ImageType(String mime, String ext) { this.mime = mime; this.ext = ext; }
    }

    /** Creates the bucket if missing. Never blocks startup: the app runs without storage, uploads just fail. */
    @EventListener(ApplicationReadyEvent.class)
    public void ensureBucket() {
        try {
            String bucket = props.getBucket();
            if (!minio.bucketExists(BucketExistsArgs.builder().bucket(bucket).build())) {
                minio.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
                log.info("Created storage bucket '{}' at {}", bucket, props.getEndpoint());
            } else {
                log.info("Storage bucket '{}' ready at {}", bucket, props.getEndpoint());
            }
        } catch (Exception e) {
            log.warn("Object storage not reachable at {} ({}). Image uploads will fail until it is running: docker compose up -d object-storage",
                    props.getEndpoint(), e.getMessage());
        }
    }

    public StoredFileResponse uploadImage(MultipartFile file, ImageCategory category, UUID tenantId, UUID schoolId) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("Choose an image to upload.");
        }
        if (file.getSize() > props.getMaxImageSizeBytes()) {
            throw new BusinessException("Image is too large. Maximum size is " + (props.getMaxImageSizeBytes() / (1024 * 1024)) + " MB.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new BusinessException("Could not read the uploaded file.");
        }
        ImageType type = detect(bytes);
        if (type == null) {
            throw new BusinessException("Only JPEG, PNG or WebP images are allowed.");
        }

        String scope = schoolId != null ? "tenants/" + tenantId + "/schools/" + schoolId : "tenants/" + tenantId;
        String key = scope + "/" + category.folder() + "/" + UUID.randomUUID() + "." + type.ext;

        try (InputStream in = new ByteArrayInputStream(bytes)) {
            minio.putObject(PutObjectArgs.builder()
                    .bucket(props.getBucket())
                    .object(key)
                    .stream(in, bytes.length, -1)
                    .contentType(type.mime)
                    .build());
        } catch (Exception e) {
            throw new StorageUnavailableException("Image storage is unavailable. Please try again shortly.", e);
        }
        log.info("Stored {} ({} bytes) as {}", category, bytes.length, key);
        return new StoredFileResponse(key, presignedUrl(key), type.mime, bytes.length);
    }

    /** The bytes of a stored object, or null if it is missing, too large or storage is down (never throws). */
    public byte[] readOrNull(String key, long maxBytes) {
        if (key == null || key.isBlank() || key.contains("..")) return null;
        try (var in = minio.getObject(io.minio.GetObjectArgs.builder().bucket(props.getBucket()).object(key).build())) {
            byte[] bytes = in.readNBytes((int) Math.min(Integer.MAX_VALUE, maxBytes + 1));
            return bytes.length > maxBytes ? null : bytes;
        } catch (Exception e) {
            log.warn("Could not read {}: {}", key, e.getMessage());
            return null;
        }
    }

    /** Short-lived GET link for displaying a stored object. */
    public String presignedUrl(String key) {
        if (key == null || key.isBlank()) return null;
        try {
            return minio.getPresignedObjectUrl(GetPresignedObjectUrlArgs.builder()
                    .method(Method.GET)
                    .bucket(props.getBucket())
                    .object(key)
                    .expiry(props.getPresignedUrlExpiryMinutes(), TimeUnit.MINUTES)
                    .build());
        } catch (Exception e) {
            log.warn("Could not sign URL for {}: {}", key, e.getMessage());
            return null;
        }
    }

    /**
     * Guards keys sent back by clients (e.g. a photo key on enroll): must belong to this
     * tenant (and school, when given) and the given category, and must exist.
     */
    public void requireOwnedObject(String key, UUID tenantId, UUID schoolId, ImageCategory category) {
        String scope = schoolId != null ? "tenants/" + tenantId + "/schools/" + schoolId : "tenants/" + tenantId;
        if (key == null || key.contains("..") || !key.startsWith(scope + "/" + category.folder() + "/")) {
            throw new BusinessException("Invalid image reference. Upload the image again.");
        }
        try {
            minio.statObject(StatObjectArgs.builder().bucket(props.getBucket()).object(key).build());
        } catch (ErrorResponseException e) {
            throw new ResourceNotFoundException("Uploaded image not found. Upload it again.");
        } catch (Exception e) {
            throw new StorageUnavailableException("Image storage is unavailable. Please try again shortly.", e);
        }
    }

    /** Checks a key belongs to the caller's tenant before signing it. */
    public String presignedUrlForTenant(String key, UUID tenantId) {
        if (key == null || key.contains("..") || !key.startsWith("tenants/" + tenantId + "/")) {
            throw new ResourceNotFoundException("File not found");
        }
        String url = presignedUrl(key);
        if (url == null) throw new ResourceNotFoundException("File not found");
        return url;
    }

    private static ImageType detect(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return ImageType.JPEG;
        if (b.length >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G'
                && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A) return ImageType.PNG;
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return ImageType.WEBP;
        return null;
    }
}
