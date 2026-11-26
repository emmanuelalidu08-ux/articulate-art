import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../lib/firebase';

export async function uploadImageFile(file: File, folder = 'uploads'): Promise<string> {
  // Validate file type and size
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WEBP image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Each image must be 5MB or smaller.');
  }

  // Try Firebase Storage first, then gracefully fall back to Express /api/upload
  try {
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageRef = ref(storage, `${folder}/${Date.now()}_${cleanName}`);
    const snapshot = await Promise.race([
      uploadBytes(storageRef, file),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Storage upload timeout')), 6000)
      ),
    ]);
    return await getDownloadURL(snapshot.ref);
  } catch {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Failed to upload image.');
    }
    return data.url;
  }
}
