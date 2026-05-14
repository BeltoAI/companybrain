import { put } from "@vercel/blob";

export async function uploadFile(file: File, pathname: string): Promise<string> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    // MVP fallback: skip actual upload, return a stub URL so flow still works
    return `local://uploaded/${encodeURIComponent(pathname)}`;
  }
  const blob = await put(pathname, file, { access: "public", token });
  return blob.url;
}
