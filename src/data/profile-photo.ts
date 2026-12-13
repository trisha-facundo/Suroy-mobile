import { File } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';

import { supabase } from '@/data/supabase';

const bucket = 'profile-photos';
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxBytes = 5 * 1024 * 1024;
export const profilePhotoUrlLifetime = 3600;

export async function saveProfilePhoto(userId: string, asset: ImagePickerAsset) {
  if (!supabase) throw new Error('Profile photo uploads are unavailable.');

  const file = Platform.OS === 'web' ? asset.file : new File(asset.uri);
  if (!file) throw new Error('Couldn’t open this image. Choose another photo.');
  const contentType = file.type || asset.mimeType || '';
  if (!imageTypes.includes(contentType)) throw new Error('Choose a JPEG, PNG, or WebP image.');
  if (!file.size || file.size > maxBytes) throw new Error('Choose an image up to 5 MB.');

  const buffer = await file.arrayBuffer();
  const { error } = await supabase.storage.from(bucket).upload(`${userId}/avatar`, buffer, {
    contentType, upsert: true, cacheControl: '0',
  });
  if (error) throw new Error('Couldn’t upload your photo. Please try again.');

  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id !== userId) throw new Error('Sign in again to update your profile.');
  const { error: updateError } = await supabase.auth.updateUser({
    data: { profile_photo_updated_at: String(Date.now()) },
  });
  if (updateError) throw new Error('Couldn’t save your profile photo. Please try again.');
}

export async function getProfilePhotoUrl(userId: string, version: string) {
  const result = await supabase?.storage.from(bucket).createSignedUrl(`${userId}/avatar`, profilePhotoUrlLifetime);
  if (!result?.data?.signedUrl) return null;
  const url = new URL(result.data.signedUrl);
  url.searchParams.set('v', version);
  return url.toString();
}
