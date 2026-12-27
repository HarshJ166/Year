/** Sends a picture shared from another app to the screen that reads it. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  // The way back from Google is handled by sync.ts. Following it too would close the screen you signed in from.
  if (!initial && /^year365:\/+profile\b/.test(path)) return null;
  try {
    return new URL(path).hostname === 'expo-sharing' ? '/shared' : path;
  } catch {
    return path;
  }
}
