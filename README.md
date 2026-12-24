# 分分 FenFen

朋友出遊與聚餐用的繁體中文分帳網站。建立多個主題，透過 10 碼主題 ID 或邀請連結加入。每筆支出由付款人填寫，可勾選均分或自訂各人的分攤金額。每個主題最多 50 人，使用新台幣整數。

## 本機啟動

使用 Node.js 22.13 以上版本，建議 24 LTS。主程式使用內建 SQLite，不必安裝第三方套件。請先解壓縮，Windows 可雙擊 start.cmd，或在專案根目錄執行以下指令。

```sh
node server.mjs
```

開啟 http://127.0.0.1:8787/ 。終端機保持開啟。一般視窗建立主題，另開無痕視窗輸入同一個 ID，即可試用第二人的操作。帳目存在 fenfen.sqlite，請妥善備份。此資料庫不應加入 Git。可用 PORT、HOST 和 FENFEN_DB 指定埠號、監聽位址和資料庫路徑。公開使用請搭配 HTTPS。

## 單機試用

執行以下指令可產生 dist/FenFen-demo.html。用瀏覽器直接開啟，切換頁首的成員 A、B、C，透過同一個 ID 加入。這份離線檔案重整後即清空，不會同步給其他裝置。

```sh
node scripts/build.mjs
node scripts/offline.mjs
```

## 多人操作

1. 建立者輸入主題、自己的暱稱，將邀請連結或主題 ID 私下傳給同行朋友。每位朋友使用自己的常用瀏覽器加入。
2. 先付款的人點「新增支出」。均分時，餘數按勾選成員的加入順序每人多分一元。自訂時所有分攤金額必須加總等於實付總額。若自己也有消費，記得填入本人的份額。只替別人代付時，自己的份額為零。
3. 展開支出可看逐人明細。若金額有誤，可在結算之前刪除自己填寫的該筆再新增。
4. 進入「成員」查看每人已付款、應分攤、淨額。淨額等於實付減去應分攤。從應付者與應收者中依金額排序，逐筆抵銷。這個演算法能清償每個人的差額，不保證達到理論最少筆數。
5. 只有建立者可以確認結算。結算前會檢查目前成員數及完整支出 ID 序列，若有變動則須重新確認。鎖定後禁止加入、增刪及重複結算。轉帳清單只提供計算結果，實際付款由成員自行處理。

## GitHub 與公開部署

GitHub 儲存原始碼。多人版需要執行 API 和共用資料庫，無法只靠 GitHub Pages 執行。可將同一份專案部署到 Cloudflare Workers 和 D1。使用自己的帳號及全新資料庫，請勿上傳權杖或本機 SQLite 檔。

### 使用 GitHub CLI 建立新的公開儲存庫

僅供尚未建立遠端儲存庫的副本。確認登入的 GitHub 帳號後，在新解壓的專案根目錄執行。若已經有遠端專案，略過此節。

```sh
gh auth login
git init -b main
git add .gitignore README.md drizzle local.mjs package.json public scripts server.mjs start.cmd test.mjs worker wrangler.jsonc
git commit -m "Build FenFen shared expense tracker"
gh repo create fenfen-split --public --source=. --remote=origin --push
```

### 部署至 Cloudflare

需要 Node.js、npm 與 Cloudflare 帳號。在專案根目錄執行下列指令。若工具詢問是否將新資料庫自動寫入設定檔，可選擇手動設定，避免產生重複綁定。

```sh
node --test test.mjs
npx wrangler login
npx wrangler d1 create fenfen-db
```

用建立結果的資料庫 UUID 替換 wrangler.jsonc 中的 REPLACE_WITH_D1_DATABASE_ID，保留 DB 綁定及 drizzle 目錄。執行以下命令套用資料表並部署。

```sh
npx wrangler d1 migrations apply fenfen-db --remote
npx wrangler deploy
```

開啟發布輸出的 HTTPS 網址，用兩台裝置驗證加入和結算，再把網址放到 GitHub 儲存庫的 About 區。若設定了自訂網域，建議固定同一網域，因瀏覽器身分按網站來源分開。參考 [D1 入門](https://developers.cloudflare.com/d1/get-started/) 和 [D1 遷移](https://developers.cloudflare.com/d1/reference/migrations/)。

## 身分與資料

- 免註冊。瀏覽器產生隨機身分，後端只在成員資料列存放其 SHA-256 摘要。瀏覽器內的「我的身分」可複製備份碼，換手機或清除網站資料之前請務必保存。備份碼等同密碼，若遺失且原裝置不可用，無法藉暱稱取回原權限。
- 主題 ID 是加入憑證。請只分享給同行者。查找會顯示主題名稱與人數，成員能看到彼此的暱稱及付款明細。請勿填入金融帳號或敏感個資。結算不會自動刪除資料。
- 已開啟的進行中主題每 7 秒更新，輸入表單時暫停自動更新。正式開放大量公眾使用前，建議設定流量限制、用量通知、資料備份及資料清除流程。

## 驗證

```sh
node --test test.mjs
node scripts/build.mjs
node scripts/validate-artifact.mjs
```

測試使用記憶體 SQLite 和實際 Worker 請求處理器。資料表由 drizzle/0000_fenfen.sql 定義。前端在 public/，後端在 worker/index.js；scripts/build.mjs 會把前端檔案封裝到同一份 Worker。
