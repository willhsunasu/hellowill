"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type StatusResp = {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled" | string;
  output?: any;
  error?: string | null;
};

function statusText(s: string) {
  if (s === "starting") return "已建立任務（starting）";
  if (s === "processing") return "AI 生成中（processing）";
  if (s === "succeeded") return "完成 ✅（succeeded）";
  if (s === "failed") return "失敗 ❌（failed）";
  if (s === "canceled") return "取消（canceled）";
  return s;
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string>("");
  const [prompt, setPrompt] = useState<string>("讓畫面有電影感，鏡頭慢慢拉近，光影自然，動作流暢。");
  const [taskId, setTaskId] = useState<string>("");
  const [status, setStatus] = useState<StatusResp | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const pollRef = useRef<number | null>(null);

  const canGenerate = useMemo(() => !!imageUrl && !!prompt && !busy, [imageUrl, prompt, busy]);

  useEffect(() => {
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  async function handleUpload() {
    setError("");
    if (!file) { setError("請先選一張圖片"); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || "Upload failed");
      setImageUrl(data.url);
    } catch (e: any) {
      setError(e.message || "Upload error");
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerate() {
    setError("");
    if (!imageUrl) { setError("你還沒有上傳圖片 / 或沒有圖片 URL"); return; }
    setBusy(true);
    setStatus(null);
    setTaskId("");
    try {
      const r = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl, prompt }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || "Generate failed");
      setTaskId(data.id);
      setStatus({ id: data.id, status: data.status });

      // start polling
      if (pollRef.current) window.clearInterval(pollRef.current);
      pollRef.current = window.setInterval(async () => {
        const rr = await fetch(`/api/status/${data.id}`);
        const ss = await rr.json();
        setStatus(ss);
        if (ss.status === "succeeded" || ss.status === "failed" || ss.status === "canceled") {
          if (pollRef.current) window.clearInterval(pollRef.current);
          pollRef.current = null;
          setBusy(false);
        }
      }, 2000);
    } catch (e: any) {
      setError(e.message || "Generate error");
      setBusy(false);
    }
  }

  function resetAll() {
    setFile(null);
    setImageUrl("");
    setPrompt("讓畫面有電影感，鏡頭慢慢拉近，光影自然，動作流暢。");
    setTaskId("");
    setStatus(null);
    setBusy(false);
    setError("");
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = null;
  }

  const videoUrl = useMemo(() => {
    // Replicate models sometimes return a string URL or an array of URLs
    const out = status?.output;
    if (!out) return "";
    if (typeof out === "string") return out;
    if (Array.isArray(out)) {
      const first = out.find((x) => typeof x === "string");
      return first || "";
    }
    // sometimes {video: "..."}
    if (typeof out === "object" && out.video && typeof out.video === "string") return out.video;
    return "";
  }, [status]);

  return (
    <main className="card">
      <div className="grid">
        <section>
          <div className="label">1) 上傳圖片（會存到你自己的 R2/S3）</div>
          <input
            className="input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" onClick={handleUpload} disabled={busy || !file}>
              上傳圖片
            </button>
            <button className="btn secondary" onClick={resetAll} disabled={busy}>
              重置
            </button>
          </div>

          <div className="hint">
            上傳後會取得一個圖片 URL（後面拿去喂 AI 生成影片）。
          </div>

          <div style={{ marginTop: 14 }}>
            <div className="label">圖片 URL（也可手動貼外部 URL）</div>
            <input
              className="input"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div style={{ marginTop: 14 }}>
            <div className="label">2) 你希望影片怎麼動（Prompt）</div>
            <textarea
              className="textarea"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <div className="hint">
              範例：鏡頭慢慢拉近、光影自然、人物微笑、風吹動頭髮、背景有景深…（越具體越穩）
            </div>
          </div>

          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" onClick={handleGenerate} disabled={!canGenerate}>
              生成影片
            </button>
          </div>

          {error ? <div className="error">{error}</div> : null}

          {taskId ? (
            <div className="kv">
              任務 ID：<code>{taskId}</code>
            </div>
          ) : null}

          {status ? (
            <div className="status">
              狀態：<b>{statusText(status.status)}</b>
              {status.error ? <div className="error">{String(status.error)}</div> : null}
            </div>
          ) : null}
        </section>

        <section>
          <div className="label">預覽</div>
          <div className="preview">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="preview" />
            ) : (
              <div className="hint">上傳圖片後會顯示在這裡</div>
            )}
          </div>

          <div style={{ marginTop: 14 }}>
            <div className="label">生成結果（影片）</div>
            {videoUrl ? (
              <>
                <video className="video" controls src={videoUrl} />
                <div className="row" style={{ marginTop: 10 }}>
                  <a className="btn" href={videoUrl} download>
                    下載影片
                  </a>
                  <a className="btn secondary" href={videoUrl} target="_blank" rel="noreferrer">
                    開新分頁
                  </a>
                </div>
                <div className="hint">如果瀏覽器不允許 download，請用「開新分頁」再另存。</div>
              </>
            ) : (
              <div className="hint">生成完成後會自動出現在這裡</div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
