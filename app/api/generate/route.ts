import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Body = { imageUrl: string; prompt: string };

function must(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

export async function POST(req: Request) {
  try {
    const token = must("REPLICATE_API_TOKEN");
    const { imageUrl, prompt } = (await req.json()) as Body;

    if (!imageUrl || !prompt) {
      return NextResponse.json({ error: "imageUrl and prompt are required" }, { status: 400 });
    }

    // IMPORTANT:
    // Replace REPLICATE_MODEL_VERSION with an image-to-video model version id from Replicate.
    // Example value format: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
    const version = must("REPLICATE_MODEL_VERSION");

    const body = {
      version,
      input: {
        image: imageUrl,
        prompt
      }
    };

    const r = await fetch("https://api.replicate.com/v1/predictions", {
      method: "POST",
      headers: {
        Authorization: `Token ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const data = await r.json();
    if (!r.ok) {
      return NextResponse.json(
        { error: data?.detail || data?.error || "Replicate API error", raw: data },
        { status: 500 }
      );
    }

    return NextResponse.json({ id: data.id, status: data.status });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 });
  }
}
