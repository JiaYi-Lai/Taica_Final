# GitHub Pages 部署
瀏覽器 → GitHub Pages 靜態介面 → HTTPS Worker /turn → Gemini。訪客不用提供金鑰。後端未設定時預設開放固定劇本，AI 按鈕顯示原因。AI 中斷不得偷偷切換模式。

1. 本機提供 .env.example（僅 VITE_API_BASE_URL）及 worker/.dev.vars.example（GEMINI_API_KEY、GEMINI_MODEL、ALLOWED_ORIGINS，僅佔位）。忽略本機 secrets、.env、.dev.vars、node_modules、dist 及 .wrangler。前端不可含供應商金鑰，包括建置注入。
2. 先跑 npm ci、npm run dev。無後端可完成試玩。測 AI 時另開 npm run dev:worker，前端指向本機 Worker，允許實際開發來源。
3. Worker 獨立部署。透過平台 secret 設定 GEMINI_API_KEY，設定可用模型 ID 及允許來源 https://帳號.github.io（不含專案路徑）。只允許 POST /turn 與必要 OPTIONS。CORS 不能代替身分驗證。公開前設定服務端限流、供應商用量上限及停用開關，限制輸出長度與請求大小，不記錄完整輸入。未設保護時只開試玩。
4. GitHub Settings → Pages 選 GitHub Actions。Repository variable 設 VITE_API_BASE_URL 為 Worker 根網址。建立 .github/workflows/pages.yml，主分支推送或手動觸發，安裝鎖定依賴、型別檢查、測試、建置、上傳 dist、部署 Pages。部署需 contents read、pages write、id-token write。PR 僅驗證。
5. Vite base 採 ./，單頁不依賴伺服器路由。無痕開啟實際 Pages 專案網址，檢查資源、跨域、首輪與結局。確認 dist 不含金鑰。README 填入已確認的網址。部署 Worker 與公開 AI 可能產生費用。

參考 https://docs.github.com/en/pages/ 、https://developers.cloudflare.com/workers/ 、https://ai.google.dev/gemini-api/docs/api-key
