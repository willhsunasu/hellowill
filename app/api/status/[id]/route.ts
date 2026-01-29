import { NextResponse } from "next/server";

export const runtime = "nodejs";

function must(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

export async function GET(_: Request, { params }: { params: { id: string } }) {
  try {
    const token = must("REPLICATE_API_TOKEN");

    const r = await fetch(`https://api.replicate.com/v1/predictions/${params.id}`, {
      headers: { Authorization: `Token ${token}` },
      cache: "no-store"
    });

    const data = await r.json();
    if (!r.ok) {
      return NextResponse.json(
        { error: data?.detail || data?.error || "Replicate API error", raw: data },
        { status: 500 }
      );
    }

    return NextResponse.json({
      id: data.id,
      status: data.status,
      output: data.output,
      error: data.error
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 });
  }
}
