# ring-cut 專案知識庫

> 最後壓縮日期：2026-12-26（首版建置）
> 本檔為 `ring-cut` 專案專屬知識（純標準 Markdown、隨專案 Git 保存；壓縮後建議 ≤ 150 行）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 解決市售鈴聲剪輯 App「上傳雲端慢又洩漏隱私、剪完強看 30 秒廣告」的痛點，提供 3 秒即開、零上傳、零廣告、純前端波形精準裁切＋淡入淡出＋秒匯出 MP3 / M4R / WAV 的安靜工具。

### 🏛️ 不可動憲法原則
- 100% 純前端本機運算：零後端、免登入、零廣告、無執行期 CDN、無 40MB+ AI 模型、無需 COOP/COEP 的 FFmpeg.wasm。
- 開箱即有內建可播放與可匯出的範例音訊，使用者 1 秒即可體驗完整流程。
- 誠實面對瀏覽器編碼能力：絕不將 WAV 假改副檔名充當 MP3 或 M4R。

### 🗣️ 真人關鍵原話摘錄
- `2026-12-26`：「直接依專業判斷完成實作、自動化測試驗收、本機 Git 首次提交、填妥多語目錄名稱與交接文件（標註待 GH 發布）、登記 Local 清單並釋放鎖。」

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- `2026-12-26`｜**MP3 編碼採用未修改 `lamejs` 1.2.0（LGPL）而非純自寫或 FFmpeg.wasm**｜`lamejs` 1.2.0 為 156 KB 純 JS（無 WASM、無 COOP/COEP、支援離線 `file://`），且無 `MPEGMode is not defined` 缺陷；代價是須保留 LGPL 署名並將該檔維持未修改｜若未來需要更小體積或全 MIT，可評估 WebCodecs 原生 MP3 支援普及後切換。
- `2026-12-26`｜**M4R（iPhone 鈴聲 AAC-LC）採用 WebCodecs `AudioEncoder`＋自寫 ISO BMFF Muxer，並以 `MediaRecorder` 為舊版 Safari 備援**｜Chrome／Edge 與 Safari 26+ 原生支援 `mp4a.40.2` 極速匯出且免依賴；舊版 Safari（14.5–25）無 WebCodecs 音訊編碼，改走 `MediaRecorder`（`audio/mp4`）即時錄製並顯示進度與取消鈕；Firefox 不支援 AAC 編碼時會明確提示改用 MP3 或 WAV。
- `2026-12-26`｜**iOS Safari 音訊與記憶體限制**｜Web Audio 必須在使用者手勢內 `resume()`，靜音鍵與背景鎖屏會中斷播放；大檔（> 50 MB）會在介面提醒，波形以峰值降採樣陣列繪製以防卡頓，單一時刻只保留一份 `AudioBuffer`。

## ⭐ 第三層：核心決策與踩坑解法

### 關鍵決策
- `2026-12-26`｜頁首顯示 `v001 · Beta`＋`by TaiOne`，語系與位元率／標準化／零交叉選項收進「？」面板｜對齊 R042、R100、80/20 與 `TASTE.md`，保護手機 `390×844` 首屏完整容納波形、讀數、播放控制、淡入淡出、格式切換與匯出主鈕。
- `2026-12-26`｜`offline.html` 白名單放行 `#feedback` 與 R042 `#moreApps` 兩個精確網址｜兼顧 R042 單檔離線仍可開啟 TaiOne 其他 App 與 `verify.mjs` 嚴格禁止未授權外部資源。
- `2026-12-26`｜R053 分享歸類｜屬純個人即時工具，分享按鈕置於「？」說明頁頂端。

### 踩坑與解法
- `2026-12-26`｜`tools/history.mjs` 只對 `localStorage.getItem/setItem/removeItem` 做舊版儲存鍵隔離｜`app.js` 嚴禁呼叫 `localStorage.clear()` 或 `Object.keys(localStorage)`。
- `2026-12-26`｜Windows PowerShell 傳遞長字串給 `node -e` 會觸發檔名或副檔名太長｜超過數 KB 的一次性產生腳本寫入 scratch 檔執行。

### 🚫 故意不做／已否決方案
- `2026-12-26`｜不引入 FFmpeg.wasm｜體積龐大且需要 COOP/COEP 標頭，與 GitHub Pages 純靜態及 `offline.html` 衝突。
- `2026-12-26`｜不在主頁常駐語系下拉與低頻進階開關｜守住 80/20 與手機首屏可操作性。

## 📥 第四層：近期討論收件區（待壓縮）

（目前無）
