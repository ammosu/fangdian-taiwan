# 新增或更正一座公園

最簡單的方式是[填表](https://github.com/ammosu/fangdian-taiwan/issues/new/choose)。想直接改檔案的話：

1. 在 `parks/` 新增一個資料夾，名稱用小寫英文和 `-`，例如 `parks/dahan-bridge/`。
2. 照 [parks/dahan-bridge/park.json](parks/dahan-bridge/park.json) 寫一份 `park.json`。
3. 放一張橫式封面 `cover.jpg`（16:9），想要分享縮圖就再加 `og.jpg`（1200×630）。
4. 執行 `npm test` 和 `npm run build`，確認沒有錯誤後送 PR。

## park.json 重點

- `facts` 是問答：`q` 問題、`a` 一句話的答案、`d` 補充、`s` 來源的 id。至少要回答下雨、年齡、廁所這三題，查不到就寫「還沒查到」。
- `sources` 每一項都要有 `checked`（查證日期）。
- 年齡以遊具告示牌或主管機關的標示為準。
- 引用網友評論請用自己的話寫，不要整段複製。

`equipment`、`plan.json` 和 `scene` 都是選填，沒有 3D 也可以收錄。`equipment` 目前會連到 3D 場景，所以沒有場景時請先不要填，遊具寫在 `summary` 裡。

## 照片

- 只能放自己拍的，或授權允許的照片，並同意以 CC BY 4.0 釋出。
- 不能拍到可辨識的人臉、小孩或車牌。
