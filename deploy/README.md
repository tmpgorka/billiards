# 自架好友房

從儲存庫根目錄執行 `docker compose -f deploy/compose.yaml up -d --build`。
服務預設僅在主機的 `127.0.0.1:18088` 提供遊戲，入口是 `/room.html`。
HTTPS 反向代理須將整個網站連同 WebSocket 升級請求轉送到同一個埠。
若變更網域，請同步調整 `game-nginx.conf` 內的 WebSocket 來源限制。

`messaging/docker` 取自 [tailuge/messaging](https://github.com/tailuge/messaging/tree/006e736db2735413512fa2c0fb4394c01232a3bd/docker)（GPL-3.0，授權全文見儲存庫根目錄 LICENSE）。
此版本停用外部 IP 地理查詢。Nchan 僅在 Compose 網路提供服務，重建容器會清除記憶體中的對局紀錄。
