import * as FileSystem from 'expo-file-system/legacy';
import type { ImagePickerAsset } from 'expo-image-picker';

const RECEIPTS_DIR = FileSystem.documentDirectory + 'receipts/';

// Gallery URIs on Android are often `content://...` with no usable extension,
// so take it from the mime type or file name, falling back to jpg.
function extFor(asset: ImagePickerAsset): string {
  const fromMime = asset.mimeType?.split('/')[1];
  const fromName = asset.fileName?.includes('.') ? asset.fileName.split('.').pop() : undefined;
  const clean = (fromMime || fromName || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  return clean === 'jpeg' ? 'jpg' : clean || 'jpg';
}

/** Copy a picked image into app storage and return its new path. */
export async function saveReceipt(asset: ImagePickerAsset): Promise<string> {
  const info = await FileSystem.getInfoAsync(RECEIPTS_DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(RECEIPTS_DIR, { intermediates: true });
  const dest = `${RECEIPTS_DIR}receipt-${Date.now()}.${extFor(asset)}`;
  await FileSystem.copyAsync({ from: asset.uri, to: dest });
  return dest;
}

/** Delete a receipt file, ignoring files that are already gone. */
export async function deleteReceipt(path: string): Promise<void> {
  await FileSystem.deleteAsync(path, { idempotent: true }).catch(() => undefined);
}
