# Carcassonne Online（卡卡頌線上版）

零外部套件依賴嘅多人線上卡卡頌桌遊，支援模組化擴充系統、AI 對手、以及遊戲內 WebRTC Webcam 視訊＋語音通話。

## 已內置模組
- **基礎版（72 塊）**：完整城堡、道路、修道院與終局農田計分。
- **河流擴充（12 塊）**：源頭起手、湖泊收尾、防即時 U-turn 規則。
- **旅館與大教堂（18 塊）**：大米寶（1 當 2 計）、旅館道路 2 分/爛尾 0 分、大教堂城堡 3 分/爛尾 0 分，支援最多 6 人。
- **修道院長**：10 塊板塊啟用花園地形、修道院長米寶、隨時主動收回提前計分。
- **視訊與語音**：WebRTC P2P 鏡頭與咪高峰通話（需透過 `localhost` 或 HTTPS 網址使用）。

## 本地運行與測試
```bash
npm test
npm start
# 預設運行於 http://localhost:3000（亦可用 PORT=3080 npm start）
```

## 免費部署上線（Render 步驟）
1. 喺 GitHub 建立一個新 Repository（例如 `carcassonne-online`），再推上程式碼：
   ```bash
   git remote add origin https://github.com/<你的用戶名>/carcassonne-online.git
   git push -u origin main
   ```
2. 登入 [Render](https://render.com) → 點擊 **New +** → **Blueprint**（或 **Web Service**）。
3. 連結你嘅 `carcassonne-online` GitHub repo，Render 會自動讀取 `render.yaml` 設定（Free Plan、自動 HTTPS + WebSocket）。
4. 等大約 1 分鐘部署完成，就會得到永久 HTTPS 網址（例如 `https://carcassonne-online.onrender.com`），可直接 share 俾朋友手機／電腦開 Cam 語音一齊玩！
