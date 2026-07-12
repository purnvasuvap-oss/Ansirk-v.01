import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage'
import { firebaseStorage } from '../lib/firebase'

function safeFileName(fileName = 'file') {
  return fileName
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    || 'video'
}

function uploadContentFile({ file, contentId, folder, defaultContentType, onProgress }) {
  const storagePath = `enrichmentContent/${folder}/${contentId}/${Date.now()}-${safeFileName(file.name)}`
  const storageRef = ref(firebaseStorage, storagePath)

  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type || defaultContentType,
    customMetadata: {
      contentId,
      originalName: file.name,
    },
  })

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const progress = snapshot.totalBytes
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0

        onProgress?.({
          progress,
          bytesTransferred: snapshot.bytesTransferred,
          totalBytes: snapshot.totalBytes,
          state: snapshot.state,
        })
      },
      reject,
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref)

          resolve({
            downloadUrl,
            storagePath,
            storageProvider: 'firebase-storage',
            fileName: file.name,
            contentType: file.type || defaultContentType,
            size: file.size,
          })
        } catch (error) {
          reject(error)
        }
      },
    )
  })
}

export async function uploadContentVideo({ file, contentId, onProgress }) {
  const result = await uploadContentFile({
    file,
    contentId,
    folder: 'videos',
    defaultContentType: 'video/mp4',
    onProgress,
  })

  return {
    videoUrl: result.downloadUrl,
    downloadUrl: result.downloadUrl,
    storagePath: result.storagePath,
    storageProvider: result.storageProvider,
    uploadStatus: 'uploaded',
    videoFileName: result.fileName,
    videoContentType: result.contentType,
    videoSize: result.size,
  }
}

export async function uploadContentPdf({ file, contentId, onProgress }) {
  const result = await uploadContentFile({
    file,
    contentId,
    folder: 'pdfs',
    defaultContentType: 'application/pdf',
    onProgress,
  })

  return {
    supportPdfUrl: result.downloadUrl,
    supportPdfStoragePath: result.storagePath,
    supportPdfStorageProvider: result.storageProvider,
    supportPdfStatus: 'uploaded',
    supportPdfName: result.fileName,
    supportPdfContentType: result.contentType,
    supportPdfSize: result.size,
  }
}

export async function deleteContentVideo(storagePath) {
  if (!storagePath) return
  await deleteObject(ref(firebaseStorage, storagePath))
}

export async function deleteContentFile(storagePath) {
  if (!storagePath) return
  await deleteObject(ref(firebaseStorage, storagePath))
}
