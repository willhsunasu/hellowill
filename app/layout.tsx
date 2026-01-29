import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Image → Video AI",
  description: "Upload an image and generate a short video with AI (via Replicate).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>
        <div className="container">
          <header className="header">
            <div>
              <div className="title">Image → Video AI</div>
              <div className="subtitle">上傳圖片 + 輸入描述 → 生成短影片（你自己的網站）</div>
            </div>
            <a className="badge" href="https://replicate.com" target="_blank" rel="noreferrer">
              Powered by Replicate
            </a>
          </header>
          {children}
          <footer className="footer">
            <span>Tip: 想要更穩定上線，請部署到 Vercel + 用 Cloudflare R2 存圖。</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
