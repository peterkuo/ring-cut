# ring-cut 專案規則

此為獨立的 GitHub Pages 靜態 Web App（**鈴聲與音訊剪輯 Ring Cut**，Top 100 #036）。先讀全域指示指定的共用庫，或相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文（台灣）溝通。

- 每次施工先依共用開工流程檢查規範更新，並按固定順序查本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。
- 版號使用小寫 `v` 加至少三位數（`version.js` 嚴格保持 `const RELEASE = 'v001';` 格式）；Beta 試作期於頁首低調顯示 **`v001 · Beta`** 並與純文字 `by TaiOne` 同列不可點擊（R042）。
- 音訊解碼、波形繪製、淡入淡出與 WAV／MP3／M4R 匯出 **100% 本機純前端處理**，嚴禁加入任何上傳、帳號、廣告、外部 CDN、40MB+ AI 模型或需 COOP/COEP 的 FFmpeg.wasm。
- `vendor/lame.min.js` 為未修改之第三方 `lamejs`（LGPL），嚴禁私自修改其內容或移除 `vendor/lame.LICENSE.txt` 與 `offline.html` 內的 LGPL 署名聲明。
- 本專案為純個人即時工具（R053），分享按鈕置於「？」說明頁頂端，維持主頁極簡 80/20。
- `localStorage` 僅可呼叫 `getItem` / `setItem` / `removeItem`（包 `try/catch`），以相容 `tools/history.mjs` 舊版儲存鍵隔離檢查；絕不將音訊資料存進 `localStorage`。
- 裝置分類：全裝置通用工具（行動優先，桌機滑鼠與鍵盤完整可用）。
- 語系分類：(C) 可泛化工具（不標記硬地區限定 `data-region`），`tools/directory-names.json` 須維持 18 語系當地名稱完整。
- 改動後依序執行：`node tools/prepare-preview.mjs` → `node --test tools/verify.mjs` → 無頭瀏覽器煙霧與音訊匯出驗收。
- 新 App 首發採 **GH 單線發布解耦模式**：完成本機驗收與乾淨提交後釋放鎖，統一由「GH 發布員」單線建倉、啟用 Pages 與投遞 `directory-queue`。
