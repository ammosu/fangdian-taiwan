# 放電去哪裡

**[打開網站](https://ammosu.github.io/fangdian-taiwan/)**

給台灣幼兒家長的公園筆記。每座公園先回答出門前最想知道的事：下雨能不能玩、幾歲適合、有沒有廁所。有 3D 場景的公園，還能先進去逛一圈，看清楚每件遊具。

![大漢橋下遊戲場的 3D 重建畫面](parks/dahan-bridge/cover.jpg)

## 目前收錄

| 公園 | 地點 | 下雨能玩 | 3D |
|---|---|---|---|
| [中央藝文公園（華山大草原遊戲場）](https://ammosu.github.io/fangdian-taiwan/parks/central-art-park/) | 臺北市中正區 | 主要遊具在露天 | [進去逛](https://ammosu.github.io/fangdian-taiwan/parks/central-art-park/3d/) · [遊覽與匯出](parks/central-art-park/scene/README.md) |
| [大漢橋下遊戲場](https://ammosu.github.io/fangdian-taiwan/parks/dahan-bridge/) | 新北市板橋區 | 可以，在橋下 | [進去逛](https://ammosu.github.io/fangdian-taiwan/parks/dahan-bridge/3d/) |
| [環河公園（招潮蟹遊戲場）](https://ammosu.github.io/fangdian-taiwan/parks/huanhe-crab/) | 新北市板橋區 | 主要遊具在露天 | [進去逛](https://ammosu.github.io/fangdian-taiwan/parks/huanhe-crab/3d/) · [重建說明](parks/huanhe-crab/scene/README.md) |

## 推薦或更正公園

不用會寫程式，[填一張表](https://github.com/ammosu/fangdian-taiwan/issues/new/choose)就好。想直接送 PR，請看 [CONTRIBUTING.md](CONTRIBUTING.md)。

資料的原則：

- 每個答案都要有來源和查證日期。
- 查不到就寫「還沒查到」，不用猜的。
- 訪客評論只當參考，會標明是評論。
- 不放拍得到小孩或路人的照片。

## 自己跑

需要 Node.js 22。

```
npm install
npm run build     # 產生 dist/
npm run serve     # http://127.0.0.1:5173/
npm test
```

## 部署

每次推送到 `main`，GitHub Actions 都會執行 `npm ci`、`npm test` 和 `npm run build`。全部成功後，GitHub Pages 會發布 `dist/`。可在[部署紀錄](https://github.com/ammosu/fangdian-taiwan/actions/workflows/pages.yml)查看進度或手動重跑。已登入 GitHub CLI 時，也可以執行 `bash tools/deploy.sh` 重新發布遠端 `main`，不包含本機未推送的變更。

## 檔案

```
parks/<公園>/park.json    這座公園的資料
parks/<公園>/plan.json    平面圖（選填）
parks/<公園>/scene/       3D 場景（選填）
site/                     網頁模板與樣式
tools/                    建置、檢查、部署
```

三座公園各自說明影片重建方法和估計誤差，詳見[中央藝文公園](parks/central-art-park/scene/README.md)、[大漢橋下遊戲場](parks/dahan-bridge/scene/README.md)和[環河公園](parks/huanhe-crab/scene/README.md)。

## 製作與授權

原版網站、大漢橋下遊戲場 3D 場景和文件由 Claude Opus 5.6 在 Claude Code 裡製作。中央藝文公園場景與相關工具由 Codex 製作。題目、公園和現場影片由 [ammosu](https://github.com/ammosu) 提供。

程式碼採 [MIT](LICENSE)，資料、圖片與 3D 模型採 [CC BY 4.0](LICENSE-CONTENT.md)（有少數例外）。本專案與臺北市政府、新北市政府無關。

---

**English:** *Where to burn off the kids' energy* is an open directory of playgrounds in Taiwan for parents of small children: is it usable in the rain, for what ages, is there a toilet. Every answer carries a source and a date. The first entry, a playground under the Dahan Bridge in Banqiao, includes a walkable three.js scene reconstructed from four phone clips. A second walkable scene covers the Huashan playground at Central Art Park in Taipei, based on six clips.
