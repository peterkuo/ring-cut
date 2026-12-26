# 專案交接 — ring-cut（鈴聲與音訊剪輯 Ring Cut）

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境
- 9 人陪審團公投榜 #036（音樂音訊與樂器學習），對標 Ringtone Maker / MP3 Cutter。
- 80/20 純淨核心：純前端波形精準裁切＋平滑餘弦淡入淡出＋零交叉對齊＋秒匯出 MP3 / M4R / WAV；零後端、免登入、零廣告、3 秒即開。
- 裝置定位：全裝置通用工具（行動優先，桌機滑鼠與鍵盤完整可用）。
- 語系定位：(C) 可泛化工具（不標記 `data-region`），介面與公開目錄均已完成 18 語系。

## 使用者已確認的偏好、專案例外及原因
- 使用者明確授權直接完成實作、自動化驗收、本機 Git 首次提交、填妥多語目錄名稱、登記 Local 清單並釋放鎖。
- **嚴守 GH 單線發布解耦**：本對話未執行 `gh repo create`、`gh-throttle.mjs`、推送 GitHub 或修改 `webApps` 公開清單，統一待常駐窗口「**GH 發布員**」接手。
- 版號採用 `v001 · Beta`（`version.js` 為 `const RELEASE = 'v001';`，頁首低調顯示 `v001 · Beta` 與純文字 `by TaiOne`）。
- R053 分享按鈕歸類：純個人即時工具，置於「？」說明頁頂端。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：主介面、無印風 RWD 樣式、互動與狀態管理。
- `encoder.js`：原創 MIT 純 JS 音訊引擎（18s 立體聲範例鐘聲合成、峰值降採樣、零交叉對齊、餘弦淡入淡出、線性重採樣、WAV 16-bit PCM、`lamejs` 分段 MP3 編碼包裝、ISO BMFF MP4/M4R/AAC Muxer、WebCodecs＋MediaRecorder 雙路徑）。
- `vendor/lame.min.js` + `vendor/lame.LICENSE.txt`：未修改 `lamejs` 1.2.0（LGPL）。
- `locales.js`：18 語系完整翻譯（復用 `webapp-kit` 已驗證通用字串）。
- `site.js` / `download.js` / `versions.js` / `sw.js`：瀏覽器自動查版與主畫面手動更新快取隔離、GoatCounter（僅正式站 `/ring-cut/`）、離線單檔下載、按需載入歷史版本（首版空陣列）。
- `localStorage`（`try/catch`）：僅保存 `ring-cut.language` 與 `ring-cut.prefs`（`schemaVersion: 1`，含格式、位元率、循環、標準化、零交叉與淡入淡出秒數），絕不存音訊緩衝區。

## 單檔離線版產生與驗收、授權和素材來源
- 以 `node tools/prepare-preview.mjs` 產生 `offline.html`（內嵌 CSS、18 語系、`encoder.js`、`vendor/lame.min.js`、`app.js`、MIT 全文與 LGPL 聲明，並保留白名單內的 `#feedback` 與 R042 `#moreApps` 連結）。
- 授權詳見 `docs/RIGHTS.md`：原創程式 MIT（TaiOne）；`vendor/lame.min.js` 第三方未修改 LGPL（`lame.sourceforge.net`）。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-26 開工前已完整閱讀 `webApp/AGENTS.md`、`webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`design.md`、`languages.md`、`legal.md`、`docs/TASTE.md`。
- 專案保留 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md` 規則快照。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- `tools/directory-names.json`：已填妥 18 語系當地名稱（繁中「鈴聲剪輯」、英文「Ring Cut」等）。
- Local 測試清單（`webApps.html`）：將於本次提交前透過 `node tools/catalog.mjs --add ring-cut` 與 `--refresh` 登記。
- GitHub 公開 `webApps` 目錄：**待 GH 發布員單線建倉、啟用 Pages 與投遞 `directory-queue` 後補登**。

## 本機預覽、測試、建置及發布指令
```sh
node tools/prepare-preview.mjs
node tools/preview.mjs
node --test tools/verify.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 預期儲存庫：`peterkuo/ring-cut`（公開，分支 `main`，Pages 來源為 `main` 根目錄）
- 預期正式網址：`https://peterkuo.github.io/ring-cut/`
- **目前狀態：尚無遠端儲存庫（待 GH 發布員建立並推送）。**

## 如何查核線上版本與本機待發布內容
- 正式上線後比對 `version.js`（`v001`）、頁首顯示（`v001 · Beta by TaiOne`）、`offline.html` 與 `history/index.json`（`[]`）。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count`，限定正式站 `/ring-cut/` 與 `/ring-cut/index.html`（已由 `verify.mjs` 模擬驗證隔離規則；正式入帳待上線後核對）。
- Google Search Console：待上線後另案確認。

## 已測項目與結果、實機待測項目
- `node tools/prepare-preview.mjs`：`Preview v001`，同步重建 `offline.html`。
- `node --check`（`app.js` / `encoder.js` / `locales.js` / `site.js` / `download.js` / `versions.js` / `sw.js`）：全過，零語法錯誤。
- `node --test tools/verify.mjs`：**20 / 20 PASS**（含 18 語系完整度、`offline.html` 單檔離線與 MIT／LGPL 署名、白名單 `#feedback` 與 `#moreApps`、Service Worker 快取隔離、GoatCounter 隱私隔離、WAV／MP3／ISO BMFF M4R 容器編碼、零孤兒互動控件）。
- `node tools/stability-lint.mjs ring-cut`：**PASS — 0 error(s), 0 warn(s)**。
- 無頭 Microsoft Edge（Playwright）綜合驗收：**ALL PASS — 0 `console.error` / 0 `pageerror` / 0 HTTP ≥ 400**
  - 靜態檢查：68 unique IDs，0 hardcoded root paths。
  - 版面與 Hit-Test：桌面 `1280×800`（`export` bottom `709/800`，`waveH=244`）與手機 `390×844`（`export` bottom `747/844`，`waveH=176`）均 0 水平溢位、0 遮擋、左右裁切把手完整未裁切（視覺截圖複核通過）。
  - 真實音訊編解碼往返（剪裁 `00:02.00`–`00:08.00` → `AudioContext.decodeAudioData`）：
    - WAV：`1,058,444 B`｜解碼長度 `6.000 s`（立體聲）
    - MP3（`lamejs` 128 kbps）：`96,548 B`｜解碼長度 `6.034 s`（立體聲）
    - M4R（WebCodecs `mp4a.40.2`＋自寫 ISO BMFF Muxer）：`97,862 B`｜解碼長度 `6.000 s`（立體聲）
  - 核心流程：開啟預設範例 → 雙語切換（`zh-TW` / `en`）→ 裁切範圍 → 重設＋Top Layer Undo 復原 → 點擊匯出真實下載（`ring-cut-sample-ringcut.wav`）→ 上傳自訂 WAV 與還原範例 → 播放／暫停切換 → 損毀 `localStorage` 容錯重載 → 極端語系（`de` 長字與 `ar` RTL 無溢位）→ `file://` 開啟 `offline.html`（含 `#feedback` 與 `#moreApps`）全過。
- 實機待測（Beta 轉正前建議執行）：iPhone / iPad Safari 靜音鍵與檔案下載面板、GarageBand / Finder `.m4r` 匯入實測、舊版 Safari（14.5–25）`MediaRecorder` `audio/mp4` 即時錄製實測、Android Chrome PWA 安裝與 MP3 設為鈴聲實測。

## 已知限制與下一步
- Firefox 無內建 WebCodecs AAC 編碼器，M4R 選項會明確提示改用 MP3 或 WAV。
- 轉正（移除 `Beta`）前須依 `webapp-kit/docs/PERSONA-QA.md` 執行 5 角色黑盒假人驗貨並補齊實機測試。
- **下一步：交由常駐窗口「GH 發布員」單線執行 `gh repo create peterkuo/ring-cut --public`、推送 `main`、啟用 Pages、線上驗收並投遞 `directory-queue`。**

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T13:45:59.239Z
- **GitHub 儲存庫**：https://github.com/peterkuo/ring-cut（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/ring-cut/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs ring-cut --sync --queue` 投遞至 `webApps` 待合批收錄。
