# 中央藝文公園（華山大草原遊戲場）

這個場景呈現臺北市中正區中央藝文公園的遊戲場。從沙坑旁的木棧道出發，面向草坡、煙囪雙塔和滑梯。可以自由走動，或從平面圖前往 11 個導覽站。

![遊戲場雙塔、管狀滑梯和大坡面滑道的模型畫面](../cover.jpg)

## 開啟與操作

在專案根目錄使用 Node.js 22，依序執行下列指令。網站所需的模型、材質和光照資料都已放在專案內。

```sh
npm install
npm test
npm run build
npm run serve
```

開啟[公園介紹](http://127.0.0.1:5173/parks/central-art-park/)或[直接逛 3D](http://127.0.0.1:5173/parks/central-art-park/3d/)。瀏覽器需要支援 WebGL 2。

| 模式 | 電腦 | 觸控 |
|---|---|---|
| 走走 | 拖曳轉頭，W、A、S、D 前後左右移動，方向鍵前後走或轉向，Shift 快走 | 左側拖得越遠走得越快，右側拖曳轉頭，兩手可同時操作 |
| 俯瞰 | 拖曳轉動，滾輪縮放 | 拖曳轉動，雙指縮放 |
| 看遊具 | 選站名或左右箭頭換站，拖曳轉頭 | 點站名或左右箭頭換站，橫放手機時可用「說明」展開文字 |
| 平面圖 | 選擇圖上編號或站名，Esc 關閉 | 點選編號或站名，點「關閉」返回 |

平面圖上的紅點和箭頭是目前的視點與朝向。小螢幕會略微拉開相鄰的編號，點在兩個編號之間時會選較近的一站。到站後點「走走」可從該處繼續逛。按 Home 鍵或點「回起點」回到木棧道。網站可用 `?at=tube-a`、`?at=tunnel` 等參數直達各站，或用 `?mode=orbit` 直接俯瞰。

直向和接近方形的螢幕從棧道較後方出發，方便同時看見兩座塔。旋轉手機時會重新取景，已手動轉頭的視線會保留。上下石階和木棧道時視點逐漸升降，穿過低矮的拱洞時會自動降低。俯瞰高度增加時，程式會把近裁切面往前推，減少遠處步道和鞦韆地墊的閃紋。

### 單檔離線版

執行過 `npm run build` 後，將目前建置結果連同貼圖、程式碼和授權文字封裝到同一個 HTML 檔。

```sh
node parks/central-art-park/scene/tools/offline.mjs .work/central-art-park.html
```

用瀏覽器直接開啟 `.work/central-art-park.html`，可離線遊覽。「公園介紹」會開啟檔案內的說明，只有主動點選外部資料來源、專案或授權連結時需要網路。

## 依據與估算

六段手機直式影片合計約 57 秒。每隔約十格取一張畫面，另保留片尾，共取 180 張。先透過鄰近畫面中的共通特徵和垂直線估計轉向、仰角與水平，接著用多個視角可認出的支架底端、塔身、滑道開口和步道轉折，調整相機位置、相對距離和地面高差。把模型放回相近視角，比對遮擋順序、投影輪廓和相對大小，再修整曲線與位置。

| 影片 | 主要能比對的部分 |
|---|---|
| 1、2 | 藍色雙道滑索架、鋼索和兩種座位、碎石與人工草皮、兩端高差 |
| 3 | 轉角矮牆、階石、波浪形沖洗區、沙坑外圈、樹木和座椅 |
| 4 | 坡頂步道與欄杆、黑色鑽籠、雙塔支腳、網橋 |
| 5 | 兩道銀色管狀滑梯、磨石滑道的斜率與分隔、出口的木屑鋪面 |
| 6 | 圓桌、石牆和低拱洞、彎曲的鐵軌圖案、鞦韆、遮陽帆、大小沙塔及環形木棧道 |

[臺北市政府的公園介紹](https://play4u.gov.taipei/News_Content.aspx?n=4773608F226124D4&s=6A692C83A2717DA3&sms=7B56BA5392EB632C)用於核對正式名稱、地址、設施與年齡資訊。[市府設施清單第 64 項](https://www-ws.gov.taipei/Download.ashx?icon=..pdf&n=6Ie65YyX5biC54m56Imy6YGK5oiy5aC05YiG5biD5Y%2BK6Kit5pa95riF5Zau5LiA6Ka96KGoLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvNTgxL3JlbGZpbGUvNDg3MjgvODM5MjcwNS84ZTkyZWM3Yi02MGFlLTQzOTMtOWViNS1iYmE3MDcyNDBiNmIucGRm#page=2)列出管狀滑梯 A、B 的 4.7 公尺和 3.5 公尺，作為估計整體比例的參考。[地圖標記](https://maps.app.goo.gl/4JoU9XmMFWnsJQ3aA)只供辨識地點。各項問答及查證日期在 [park.json](../park.json)。

**精度限制**　場內座標以公尺表示，沒有現場丈量或完整的鏡頭校正。只從同一位置轉動鏡頭，無法確定各物體到鏡頭的實際距離。兩座塔的高度、管道的內部、背向鏡頭的坡面、隧道後段和園區外圍都含推估。樹形及周邊建築簡化呈現，模型範圍以遊戲場為主。請勿用於施工、淨空或安全判定。

滑索的黃帶只反映影片拍攝時所見。遊具開放狀態、使用條件和動線以現場公告為準。模型可步行查看遊具，沒有乘坐或攀爬模擬。碰撞範圍和自動降低的視點只服務於虛擬遊覽。

影片與抽出的畫面只用於比對。網站、貼圖、匯出檔均未收錄原片、人物、現場音訊或告示板原稿。模型中的告示板使用本站的平面圖。樹葉、鋪面、金屬、網面、樓房窗格與天空由程式繪製。封面直接從 3D 場景轉出。

## 更新模型

- [model/park.js](model/park.js) 組合場景，各區域的生成程式放在 `model/`。瀏覽器分區產生場景，讓貼圖能同時解碼。[src/assets.js](src/assets.js) 優先使用 `ImageBitmap`，無法解碼時改用一般圖片載入。模型的 +Z 朝上，面向草坡時 +X 朝右、+Y 朝前。[mesh.js](model/mesh.js) 依部件與材質合併網格，同時記錄地面碰撞線段。
- [ground.js](model/ground.js)、[boardwalk.js](model/boardwalk.js) 和 [tunnel.js](model/tunnel.js) 提供步行高度。調整地形或遊具時也要檢查攝影機路線。
- [park.json](../park.json) 的 `equipment[].view` 是視點與目標。地圖用 `[y / 2, -x / 2]`，讓草坡在圖的右側。[plan.json](../plan.json) 同時供詳情頁、3D 定位圖和地面色圖使用。標為 `overlay` 的形狀只畫在平面圖，實景會另外生成相應網格。
- [assets/scene.json](assets/scene.json) 定義材質、貼圖與平鋪尺寸。[src/scene.js](src/scene.js) 載入貼圖與陰影，依表面光澤選用漫反射或反光材質。地面遮蔽圖在瀏覽器只上傳紅色通道。
- [src/batches.js](src/batches.js) 在瀏覽器合併同材質網格，以 16 位元整數儲存法線，每個頂點的色彩通道各佔一個位元組。大片地面、步道與樹叢按位置分區，略過視野外的部分。投影時仍使用完整網格，GLB 也保留原本的物件分組。
- [src/controls.js](src/controls.js) 管理鏡頭、移動和碰撞。[src/resolution.js](src/resolution.js) 在移動連續變慢時降低繪製解析度，停下後恢復該裝置的解析度上限，畫面靜止時暫停繪製。

### 重新產生材質與光照

修改模型時才需要 Python。可在獨立的 Python 環境安裝 `numpy`、`opencv-python` 和 `embreex`。從專案根目錄依序執行。這些指令會覆寫對應的生成資產，暫存資料寫入已忽略的 `.work/`。

```sh
python -B parks/central-art-park/scene/tools/textures.py 2048
python -B parks/central-art-park/scene/tools/detail.py
python -B parks/central-art-park/scene/tools/finishes.py
python -B parks/central-art-park/scene/tools/foliage.py
python -B parks/central-art-park/scene/tools/sky.py
python -B parks/central-art-park/scene/tools/bake.py .work/central-light 2304 128
python -B parks/central-art-park/scene/tools/probe.py .work/central-light
npm test
npm run build
```

只改幾何時，從 `bake.py` 開始即可。若連地面色塊或鋪面都改了，先更新平面圖和 `textures.py` 的輸出。光照工具沿模型表面計算頂點遮蔽、地面明暗和金屬反射所需的環境貼圖。即使頂點數目不變，移動物件後也需要重算。

### GLB 與 Blender

匯出 GLB 只需要 Node.js、Python、NumPy 和 OpenCV。輸出內含材質、頂點色與貼圖，使用 glTF 2.0 的 +Y 向上座標。最後一個參數是合成地面色圖的邊長，預設 4096，可依記憶體用量在 512 到 8192 之間調整。

```sh
node parks/central-art-park/scene/tools/export.mjs .work/central-art-park.glb .work/central-textures 8192
blender -b --factory-startup --python-exit-code 1 -P parks/central-art-park/scene/tools/blender.py -- .work/central-art-park.glb .work/central-art-park.blend
```

GLB 可直接匯入 Blender。第二行另以背景程序把 GLB 整理為九個集合，打包貼圖，加入與網頁共用的天空、日光、遠景薄霧、七部攝影機和一份「模型說明」。已用 Blender 5.3.1 測試。在 Blender 內可按數字鍵盤 0 查看主攝影機、按 F12 渲染。瀏覽器、GLB 檢視器和 Blender 使用不同的光照方式，反光、陰影及透光效果會有差異。網站的修改來源為 `model/`，在 Blender 裡編輯不會自動同步回網頁。

### 檢查與取景

`npm test` 會核對網頁和光照工具產生的模型是否一致，並檢查網格索引、三角形朝向、法線、材質、貼圖、陰影長度、地面內插、石塊與滑道的間距、石階、拱洞、草坡邊界和兩個起點到 11 站的步行連通性。另以多個視角檢查網格合併後是否漏畫，並在不同螢幕比例檢查雙塔與滑道取景、高空深度精度、平面圖編號間距、觸控搖桿和靜止時的解析度。地面內插的誤差只比較模型與程式內的地形函式，不能當作現地精度。

在 3D 網址後加 `?shot` 可隱藏操作介面，載入後用 `window.park.freeView(視點, 目標, 垂直視角)` 取景。封面採 16:9，以以下視角轉出。

```js
window.park.freeView([6.8, -9.94, 3.33], [4.22, 7.18, 2.91], 41.5)
```

## 授權

模型、資料和圖片依[內容授權](../../../LICENSE-CONTENT.md)使用，請標示「[放電去哪裡 / ammosu](https://github.com/ammosu/fangdian-taiwan)」。程式碼採 [MIT](../../../LICENSE)。
