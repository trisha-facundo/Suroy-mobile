import { File } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';

import { supabase } from '@/data/supabase';

const bucket = 'profile-photos';
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxBytes = 5 * 1024 * 1024;
const profilePhotoUrlLifetime = 3600;

export async function saveProfilePhoto(userId: string, asset: ImagePickerAsset, signal: AbortSignal) {
  if (!supabase) throw new Error('Profile photo uploads are unavailable.');

  const file = Platform.OS === 'web' ? asset.file : new File(asset.uri);
  if (!file) throw new Error('Couldn’t open this image. Choose another photo.');
  const contentType = asset.mimeType || file.type;
  if (!imageTypes.includes(contentType)) throw new Error('Choose a JPEG, PNG, or WebP image.');
  if (!file.size) throw new Error('Couldn’t open this image. Choose another photo.');
  if (file.size > maxBytes) throw new Error('Choose an image up to 5 MB.');

  const buffer = await file.arrayBuffer();
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id !== userId) throw new Error('Sign in again to update your profile.');
  if (signal.aborted) throw new Error('Photo upload interrupted. Please try again.');
  const { error } = await supabase.storage.from(bucket).upload(`${userId}/avatar`, buffer, {
    contentType, upsert: true, cacheControl: '0',
  });
  if (error) throw new Error('Couldn’t upload your photo. Please try again.');
}

export async function getProfilePhotoUrl(userId: string) {
  const result = await supabase?.storage.from(bucket).createSignedUrl(`${userId}/avatar`, profilePhotoUrlLifetime, {
    cacheNonce: String(Date.now()),
  });
  return result?.data?.signedUrl ?? null;
}
