# Image → Video AI (Your Own Website)

這是一個你可以自己部署的網站：
- 上傳圖片（存到 Cloudflare R2 / AWS S3）
- 輸入 Prompt
- 呼叫 Replicate 的 image-to-video 模型生成短影片
- 顯示進度 & 下載影片

## 1) 需求
- Node.js 18+ (建議 20+)
- 一個 Replicate API Token
- 一個 S3 相容儲存（建議 Cloudflare R2）用來放上傳圖片（產生公開 URL）

---

## 2) 取得 Replicate Token
到 Replicate 取得 API Token：
https://replicate.com/account/api-tokens

---

## 3) 選一個「Image → Video」模型版本
你需要把模型版本 ID 放進環境變數 `REPLICATE_MODEL_VERSION`

你可以到 Replicate 找 image-to-video models，點進去後會看到 version id。
（注意：每個模型 input 參數名稱可能不同，但多數都支援 image + prompt。）

---

## 4) 建立 Cloudflare R2（推薦）
建立：
- Bucket
- Access Key / Secret
- Public bucket 或使用自訂網域（拿到可公開讀取的 base url）

環境變數例子（.env.local）：

```bash
# Replicate
REPLICATE_API_TOKEN=xxxx
REPLICATE_MODEL_VERSION=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# R2 / S3
S3_ENDPOINT=https://<accountid>.r2.cloudflarestorage.com
S3_REGION=auto
S3_ACCESS_KEY_ID=xxxx
S3_SECRET_ACCESS_KEY=xxxx
S3_BUCKET=your-bucket
S3_PUBLIC_BASE_URL=https://pub-xxxx.r2.dev
S3_PREFIX=uploads
```

> 如果你用 AWS S3：
> - S3_ENDPOINT 可以是 https://s3.us-east-1.amazonaws.com
> - S3_REGION 填你 bucket 所在 region
> - S3_PUBLIC_BASE_URL 填你的公開讀取網域（或 CloudFront）

---

## 5) 本機啟動
```bash
npm install
npm run dev
```
打開 http://localhost:3000

---

## 6) 部署到 Vercel（最快）
1. 把這個專案放到 GitHub
2. Vercel import repo
3. 把上面的 env vars 全部貼到 Vercel Project Settings → Environment Variables
4. Deploy

---

## 常見問題
### Q1: 為什麼不用本地存檔？
Vercel/Serverless 的檔案系統不是永久的，上傳後需要放到 R2/S3 這種物件儲存才穩。

### Q2: 模型 input 不一樣怎麼辦？
在 `app/api/generate/route.ts` 裡，把 input 改成你選模型需要的欄位即可。

