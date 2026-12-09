import { env } from "cloudflare:workers";

type CloudinaryUploadResult = {
  publicId: string;
  secureUrl: string;
  contentType: string;
  bytes: number;
};

function config() {
  const values = env as unknown as Record<string, unknown>;
  return {
    cloudName: String(values.CLOUDINARY_CLOUD_NAME ?? "").trim(),
    apiKey: String(values.CLOUDINARY_API_KEY ?? "").trim(),
    apiSecret: String(values.CLOUDINARY_API_SECRET ?? "").trim(),
  };
}

export function cloudinaryConfigured() {
  const value = config();
  return Boolean(value.cloudName && value.apiKey && value.apiSecret);
}

async function sha1(value: string) {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function uploadToCloudinary(file: File, folder: string): Promise<CloudinaryUploadResult> {
  const { cloudName, apiKey, apiSecret } = config();
  if (!cloudName || !apiKey || !apiSecret) throw new Error("Cloudinary is not configured");
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = await sha1(`folder=${folder}&timestamp=${timestamp}${apiSecret}`);
  const form = new FormData();
  form.set("file", file);
  form.set("api_key", apiKey);
  form.set("timestamp", String(timestamp));
  form.set("folder", folder);
  form.set("signature", signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, { method: "POST", body: form });
  const body = await response.text();
  let result: { secure_url?: string; public_id?: string; bytes?: number; error?: { message?: string } } = {};
  try { result = body ? JSON.parse(body) : {}; } catch { throw new Error(`Cloudinary returned an invalid response (${response.status})`); }
  if (!response.ok || !result.secure_url || !result.public_id) throw new Error(result.error?.message || "Cloudinary upload failed");
  return { publicId: result.public_id, secureUrl: result.secure_url, contentType: file.type, bytes: result.bytes ?? file.size };
}
