# Cloudflare Pages + TypeScript 八字四柱排盤系統（手機滾輪體驗優化版）

全 MIT 開源架構（`lunar-javascript` + Cloudflare Pages Functions），無需任何 AI API Key，24 小時免費常駐運行。

## 手機操作體驗設計
- **五欄獨立慣性滾輪（年 / 月 / 日 / 時 / 分）：** 採用原生 CSS `scroll-snap` 慣性吸附滾輪，單手大拇指上下滑動即可快速選定出生年月日與時分，無需彈出系統鍵盤手動打字。
- **智慧大小月與閏年防呆：** 切換年份或月份時，日數滾輪會自動依該月實際天數（28/29/30/31 天）動態調整。
- **常用時辰一鍵跳轉膠囊：** 支援快速跳轉早子、卯、午、酉、晚子時。

## 部署至 Cloudflare Pages
1. 執行 `npm install` 安裝依賴。
2. 執行 `npm run deploy`（或連接 GitHub Repository，Build output directory 填 `public`）。
