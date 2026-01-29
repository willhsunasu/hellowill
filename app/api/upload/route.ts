import { NextResponse } from "next/server";
import crypto from "crypto";

export const runtime = "nodejs";

function must(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

// Minimal S3 PUT presign (manual signature v4) to avoid adding heavy deps.
// Works for Cloudflare R2 (S3-compatible) and AWS S3.
// Env needed:
//  - S3_ENDPOINT (e.g. https://<accountid>.r2.cloudflarestorage.com OR https://s3.us-east-1.amazonaws.com)
//  - S3_REGION (R2 can be "auto" or "us-east-1"; we recommend "auto" for R2 in examples below)
//  - S3_ACCESS_KEY_ID
//  - S3_SECRET_ACCESS_KEY
//  - S3_BUCKET
//  - S3_PUBLIC_BASE_URL (public base URL for reading objects, e.g. https://pub-xxxx.r2.dev or https://<your-domain>)
// Optional:
//  - S3_PREFIX (e.g. uploads)

function hmac(key: Buffer | string, data: string) {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}
function sha256Hex(data: string) {
  return crypto.createHash("sha256").update(data, "utf8").digest("hex");
}

function toAmzDate(d: Date) {
  const yyyy = d.getUTCFullYear().toString();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return `${yyyy}${mm}${dd}T${hh}${mi}${ss}Z`;
}

function shortDate(amzDate: string) {
  return amzDate.slice(0, 8);
}

export async function POST(req: Request) {
  try {
    const endpoint = must("S3_ENDPOINT");
    const region = must("S3_REGION");
    const accessKeyId = must("S3_ACCESS_KEY_ID");
    const secret = must("S3_SECRET_ACCESS_KEY");
    const bucket = must("S3_BUCKET");
    const publicBase = must("S3_PUBLIC_BASE_URL").replace(/\/$/, "");
    const prefix = (process.env.S3_PREFIX || "uploads").replace(/^\//, "").replace(/\/$/, "");

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = Buffer.from(arrayBuffer);

    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
    const key = `${prefix}/${crypto.randomUUID()}.${ext}`;

    const url = new URL(endpoint);
    // Path-style: /bucket/key
    const path = `/${bucket}/${key}`;

    const now = new Date();
    const amzDate = toAmzDate(now);
    const date = shortDate(amzDate);

    const service = "s3";
    const host = url.host;

    const contentType = file.type || "application/octet-stream";
    const payloadHash = crypto.createHash("sha256").update(bytes).digest("hex");

    const canonicalHeaders =
      `content-type:${contentType}\n` +
      `host:${host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;

    const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

    const canonicalRequest =
      `PUT\n${path}\n\n` +
      canonicalHeaders +
      `\n${signedHeaders}\n${payloadHash}`;

    const algorithm = "AWS4-HMAC-SHA256";
    const credentialScope = `${date}/${region}/${service}/aws4_request`;
    const stringToSign =
      `${algorithm}\n${amzDate}\n${credentialScope}\n${sha256Hex(canonicalRequest)}`;

    const kDate = hmac("AWS4" + secret, date);
    const kRegion = hmac(kDate, region);
    const kService = hmac(kRegion, service);
    const kSigning = hmac(kService, "aws4_request");
    const signature = crypto.createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

    const authorization =
      `${algorithm} Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const putUrl = new URL(endpoint);
    putUrl.pathname = path;

    const putResp = await fetch(putUrl.toString(), {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
        "X-Amz-Date": amzDate,
        "X-Amz-Content-Sha256": payloadHash,
        Authorization: authorization
      },
      body: bytes
    });

    if (!putResp.ok) {
      const t = await putResp.text();
      return NextResponse.json({ error: "Upload to S3/R2 failed", detail: t }, { status: 500 });
    }

    const publicUrl = `${publicBase}/${key}`;
    return NextResponse.json({ url: publicUrl, key });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 });
  }
}
