# 環河公園（招潮蟹與河龜遊戲場）

這個場景重建新北市板橋區環河公園的共融式遊戲場，時間是影片拍攝當時的晚上。小石子坑裡有一隻招潮蟹，對面是河龜土丘，旁邊有旋轉盤和鴨鴨吊橋。可以自由走動，也可以從平面圖前往 11 個導覽站。

![晚上的招潮蟹遊具、兩條紅色管狀滑梯和粉紅色大螯的模型畫面](../cover.jpg)

## 開啟與操作

在專案根目錄使用 Node.js 22，依序執行下列指令。

```sh
npm install
npm run build
npm run serve
```

開啟[直接逛 3D](http://127.0.0.1:5173/parks/huanhe-crab/3d/)。瀏覽器需要支援 WebGL 2。操作方式和其他公園相同，有「走走」、「俯瞰」和「看遊具」三種模式。網址加上 `?at=claw`、`?at=turtle` 等參數可以直達各站，加上 `?mode=orbit` 會直接俯瞰。各站代號列在 [stops.js](stops.js)。

俯瞰時會略過鏡頭和遊戲場之間的樹冠，免得擋住遊具。河龜土丘可以直接走上去，招潮蟹內部不能進去，也沒有攀爬或溜滑梯的模擬。

## 怎麼做的

依據是九段手機直式影片。從中取 95 張畫面，一起解出每張的相機位置、方向和焦距，九段影片因此接在同一張平面圖上。尺度以手持高度約 1.45 公尺推定。量到的柱腳、滑梯走向、攀爬牆和地面色塊直接寫進模型，再用同樣的相機位置轉出畫面，和原畫面並排比對後修正。

遊具數量也以畫面為準。招潮蟹有八根彎柱、兩條管狀滑梯、兩面攀爬牆和一條大螯通道，下層平台旁還斜靠著一塊攀岩板。河龜有細長和寬的磨石子滑梯各一條、兩個隧道口、四圈黃色鋼環。燈光來自五盞高燈和步道旁的矮燈，亮度比例依畫面中的地面亮度估算，估算後的中位誤差約 13%。

影片和抽出的畫面只用於比對，沒有放進這個專案。貼圖全部由程式產生，地面圖案和告示牌在瀏覽器載入時才畫出來。場景裡沒有人物。

## 哪些是推估

- 所有尺寸都沒有現場丈量。離鏡頭越遠，誤差越大。
- 招潮蟹頂殼正中央沒有拍到。上層繩網和平台內部只從外側看得到一部分。
- 隧道中段沒有拍到，兩個洞口互相接通是推估。
- 鴨鴨吊橋只有遠景，繩網的編法和繩索數量是推估。
- 遊戲場東側和南側邊緣的地面圖案只拍到一部分。
- 東南側高燈的距離、樹木的枝葉，以及周圍的樓房和步道，都只取大致的位置和高度。
- 告示牌上的小字無法辨識，用色塊和線條代替。

請勿用於施工、淨空或安全判定。遊具狀況和使用規則以現場公告為準。

## 更新模型

- [model/](model/) 用程式產生幾何，單位為公尺，+Z 朝上。[terrain.js](model/terrain.js) 是地面高度，[crab.js](model/crab.js)、[turtle.js](model/turtle.js) 和 [climber.js](model/climber.js) 是遊具，[paint.js](model/paint.js) 是地面圖案，[trees.js](model/trees.js) 和 [surroundings.js](model/surroundings.js) 是周圍環境。
- [assets/scene.json](assets/scene.json) 是材質顏色。[tools/lamps.json](tools/lamps.json) 是各組燈的亮度。
- [src/finish.js](src/finish.js) 把烘好的燈光套到材質上，執行時沒有即時陰影。
- [stops.js](stops.js) 是導覽站。`park.json` 有 `equipment` 時，網站會用那一份，測試會檢查兩邊相同。

改了幾何之後，需要重烘燈光。除了 Node.js，還需要 Python、NumPy、OpenCV 和 Blender 5。從專案根目錄執行，暫存資料寫在已忽略的 `.work/`。

```sh
python -B parks/huanhe-crab/scene/tools/textures.py
node parks/huanhe-crab/scene/tools/plan.mjs
python -B parks/huanhe-crab/scene/tools/light.py .work/huanhe-light --blender blender --samples 256
node parks/huanhe-crab/scene/tests/run.mjs
```

只調整 `lamps.json` 時，拿掉 `--blender` 就會用上次的結果重新混合。`textures.py` 產生樹葉、孔板、地面顆粒和踩痕。樹皮、灌木、木紋、水泥和石粒沿用中央藝文公園場景的程式產生貼圖。

測試會檢查網格方向和三角形數量、燈光資料長度、貼圖、檔案裡有沒有本機路徑、遊具數量、各站能不能從起點走到、碰撞，以及各種螢幕比例的取景。

在 3D 網址後加 `?shot` 可隱藏介面，載入後用 `window.park.freeView(視點, 目標, 垂直視角)` 取景。

## 授權

模型、資料和圖片依[內容授權](../../../LICENSE-CONTENT.md)使用，請標示「[放電去哪裡 / ammosu](https://github.com/ammosu/fangdian-taiwan)」。程式碼採 [MIT](../../../LICENSE)。
