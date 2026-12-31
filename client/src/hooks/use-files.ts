// ============================================================================
// FILE / IMAGE UPLOADS - backend /api/v1/files (S3-compatible object storage)
// ============================================================================
// Upload returns a `key` to save on the owning record (e.g. student.photoKey)
// and a short-lived `url` for previewing. The bucket is private, so stored
// images are always displayed through presigned URLs from the API.
// ============================================================================

import { useMutation } from '@tanstack/react-query'
import api from '@/lib/api-client'

export type ImageCategory = 'STUDENT_PHOTO' | 'STAFF_PHOTO' | 'GUARDIAN_PHOTO' | 'SCHOOL_LOGO' | 'RESULT_SCAN' | 'SUPPORT' | 'FAMILY_REQUEST'

export interface StoredFile {
  key: string
  url: string | null
  contentType: string
  size: number
}

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp'

/** Client-side pre-check (the server re-checks the actual bytes). Returns an error message or null. */
export function validateImageFile(file: File): string | null {
  if (!IMAGE_ACCEPT.split(',').includes(file.type)) return 'Only JPEG, PNG or WebP images are allowed.'
  if (file.size > IMAGE_MAX_BYTES) return 'Image is too large. Maximum size is 5 MB.'
  return null
}

export async function uploadImage(file: File, category: ImageCategory): Promise<StoredFile> {
  const form = new FormData()
  form.append('file', file)
  const res = await api.post<StoredFile>(`/files/images?category=${category}`, form, {
    // Overrides the client's JSON default; the browser adds the multipart boundary
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data!
}

export function useUploadImage() {
  return useMutation({
    mutationFn: ({ file, category }: { file: File; category: ImageCategory }) => uploadImage(file, category),
  })
}
