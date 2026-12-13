# Hexo 刷題與學習紀錄維護手冊

## 第一次預覽

在 PowerShell 執行下列指令。若 PowerShell 阻擋 npm.ps1 或 hexo.ps1，直接使用這裡的 .cmd 寫法。

```powershell
Set-Location -LiteralPath "$HOME\ahbiee.github_with_Hexo_NexT"
npm.cmd run cp:check
npm.cmd run cp:preview
```

目前電腦的相依套件已安裝。換電腦且缺少 node_modules 時，先在網站根目錄執行 `npm.cmd ci`。預覽只監聽本機，請用瀏覽器開啟以下連結。結束預覽按 Ctrl+C。

- [首頁](http://127.0.0.1:4000/)
- [競賽程式設計刷題 List](http://127.0.0.1:4000/posts/CP-repo/)
- [新題示例 · CSES Book Shop](http://127.0.0.1:4000/posts/CSES/1158/)
- [多解示例 · UVa 1586](http://127.0.0.1:4000/posts/UVa/UVa1586/)
- [PUPC 2026](http://127.0.0.1:4000/posts/Contest/PUPC2026/)
- [競程實作筆記](http://127.0.0.1:4000/posts/Algorithm/CP-Toolkit/)
- [Deep Learning 實驗](http://127.0.0.1:4000/posts/DeepLearning/Labs/)

## 日常同步

1. 在 CP code 寫完並測試解法。工具會在本機與 OneDrive 的桌面及其第一層子資料夾尋找 `C++\CP code`，並從三個來源分類核對內容。若找到多份、找不到或無法核實，可在同一個 PowerShell 視窗用 `$env:CP_ROOT = 'D:\CP code'` 指定實際位置。此設定優先於自動搜尋，執行 `Remove-Item Env:CP_ROOT` 可恢復自動搜尋。
2. 在網站根目錄跑 `npm.cmd run cp:scan`。它只讀取檔案，列出未登錄、待確認、來源異動及完全相同的內容。完全相同有時是題單和原平台的兩份副本。
3. 已登錄的題目若只有程式碼變動，核對解法、時間和空間是否仍適用。新題則依下一節確認資料。工具不會替你在評測站提交，也不會自動判 AC。
4. 執行以下指令。sync 會一起更新目錄，只有調整分類或清單時才需單獨跑 `npm.cmd run cp:index`。

```powershell
npm.cmd run cp:sync
npm.cmd run cp:check
git status --short
git diff --stat
npm.cmd run cp:preview
```

指令會印出實際來源路徑。若已登錄的檔案遺失，工具會列出缺檔並繼續檢查其餘題目，sync 不會寫入文章或狀態檔。請先核對來源位置和對照表再重跑。待確認的檔案不會自動加入文章。未登錄檔案是提示，不阻擋其他已核對題目。check 檢查本機對照與文章連結，不會連到外站判斷網址是否有效。

只修改自我介紹或一般文章時，不需要執行競程工具。直接執行 `npm.cmd run server` 即可預覽，與原始碼資料夾無關。

## 新題如何加入

掃描時會盡量從檔名產生候選 JSON。UVa 純題號可推算 PDF，洛谷及 AtCoder 可推算網址，LeetCode 的英文 slug 要再核對。CSES 請在 [題庫](https://cses.fi/problemset/) 用題名找 task 編號。Codeforces 的 Round 號和 contest ID 通常不同，可對照 [場次索引](https://codeforces.com/api/contest.list) 與 [題目索引](https://codeforces.com/api/problemset.problems)。候選資料沒有直接寫入網站。

確認完成後，把一筆資料加入 `data/cp-problems.json` 最外層物件，和前一筆用逗號分隔。也可以把掃描結果交給 Codex 一起核對。下面是已存在的格式範例，不需要再加入一次。

```json
{
  "CSES/1158": {
    "title": "CSES 1158 - Book Shop",
    "url": "https://cses.fi/problemset/task/1158/",
    "group": "Dynamic Programming",
    "tag": "背包DP",
    "time": "nB",
    "space": "n+B",
    "idea": "以預算 B 為上限，逐本書倒序更新可讀的最多頁數。",
    "sources": ["CSES/Dynamic Programming/Book Shop.cpp"]
  }
}
```

- 鍵值決定永久網址。範例會建立 `source/_posts/CSES/1158.md`。改標題請保留原鍵。既有文章原日期已存入 date。新題不填 date 時會查來源 Git 歷史，追蹤更名並取首次提交時間。沒進 Git 的檔案需明填台北時間，格式為 YYYY-MM-DD HH:mm:ss。
- sources 使用相對於 CP code 的路徑和斜線。同題多解列入同一個陣列，保留原文已存在的程式碼。若是題單的重複副本，先確認哪份是要保存的解法。程式碼中獨立成行的 freopen 會從網頁版略去。
- time 與 space 填 O 的括號內內容。可選填 difficulty、notice。首頁摘要和現有文章的標籤可直接改 Markdown 開頭的 description 與 tags。修改解法後也請核對這兩處。舊文的標題、日期、原題及自動區塊由資料檔控制。
- 有人工補充時放在 `<!-- /cp:auto -->` 之後。同步會覆寫兩個 cp:auto 註解之間的內容。原始文章的舊解法保留在區塊外。若要換掉舊版，先確認新版本已在來源登錄，手動移除舊區塊後再同步並預覽。
- 解除待確認時，從 `data/cp-pending.json` 移除該路徑並登錄題目。暫不收錄的檔案可以留在 pending。若移動已登錄的來源，請同步修改 sources，核對後從 `data/cp-state.json` 移除舊路徑那筆雜湊，再執行同步。不要整份刪除狀態檔。
- CPE 必考、選考由 group 決定，待補題名放在 `data/cp-cpe.json`。同題多解只算一道，競賽合輯另計。Top Interview 150 保留原本手動題單。
- 大型競賽登錄在 `data/cp-events.json`。新增比賽請複製 TOPC2025 的資料結構，另建同名 Contest 文章，保留開頭、題本和空白的自動區塊。PUPC2026 保留原文，來源有變時要手動對照。線上比賽逐題放在 cp-problems。
- 競程筆記會從原始 Markdown 同步。Deep Learning 是一次性整理的作品頁，加入新實驗時自行更新 `source/_posts/DeepLearning/Labs.md` 和 `source/images/dl-labs/`。不要把原始作業資料夾整包搬進網站。

## 只產生靜態檔

```powershell
npm.cmd run cp:check
hexo.cmd clean
hexo.cmd generate
```

clean 清除本機 public 和快取。只有檢查通過時才繼續下一步。生成完成後可檢查 public/posts/CP-repo/index.html。若想看完整樣式，請使用上方預覽伺服器。

## 日後決定公開時

下面的部署操作會更新遠端網站。這次整理沒有執行。

```powershell
Set-Location -LiteralPath "$HOME\ahbiee.github_with_Hexo_NexT"
npm.cmd run cp:check
hexo.cmd clean
hexo.cmd deploy -g
```

使用專案的 Git 部署設定，最後一步會重新生成並發布靜態網站到 main。這不會備份 source 分支的 Markdown、工具和資料檔。要備份原始碼時，應另行檢查 source 的變更後再處理。請不要使用 hexo push。


