import * as THREE from 'three'; // 匯入 Three.js 核心模組

const sceneRoot = document.getElementById('scene'); // 取得 3D 場景掛載容器
const characterMenu = document.getElementById('character-menu'); // 取得新增角色選單
const characterForm = document.getElementById('character-form'); // 取得角色外觀設定表單
const characterNameInput = document.getElementById('character-name'); // 取得角色名稱輸入欄
const characterList = document.getElementById('character-list'); // 取得已加入角色名單
const closeCharacterMenuButton = document.getElementById('close-character-menu'); // 取得關閉角色選單按鈕
const islandSize = 14; // 設定擴大後方形浮島的邊長
const islandTop = 0.71; // 設定浮島草地表面的高度
const cameraTarget = new THREE.Vector3(0, 0, 0); // 設定攝影機注視點
const islandCenters = [ // 定義中央與四周浮島的位置
  new THREE.Vector3(0, 0, 0), // 設定中央浮島座標
  new THREE.Vector3(-18.2, 0, 0), // 設定左側浮島座標
  new THREE.Vector3(18.2, 0, 0), // 設定右側浮島座標
  new THREE.Vector3(0, 0, -18.2), // 設定上方浮島座標
  new THREE.Vector3(0, 0, 18.2) // 設定下方浮島座標
]; // 結束浮島座標設定
const stampPoints = [ // 定義五座浮島各自的集章地點
  { code: '01', islandIndex: 0, name: '公園步道', description: '沿著綠蔭步道散步，看看中央噴泉。', position: new THREE.Vector3(3.5, islandTop - 0.02, 0), radius: 0.82, collected: false, labelBounds: null, screenPosition: new THREE.Vector3(), fillMesh: null, ringMesh: null }, // 設定中央公園集章點
  { code: '02', islandIndex: 1, name: '西城街區', description: '穿過住宅街道，感受西城的日常風景。', position: new THREE.Vector3(islandCenters[1].x, islandTop - 0.02, islandCenters[1].z), radius: 0.82, collected: false, labelBounds: null, screenPosition: new THREE.Vector3(), fillMesh: null, ringMesh: null }, // 設定西側住宅城市集章點
  { code: '03', islandIndex: 2, name: '東城街區', description: '漫步現代街廓，欣賞沿街的住宅與行人。', position: new THREE.Vector3(islandCenters[2].x, islandTop - 0.02, islandCenters[2].z), radius: 0.82, collected: false, labelBounds: null, screenPosition: new THREE.Vector3(), fillMesh: null, ringMesh: null }, // 設定東側住宅城市集章點
  { code: '04', islandIndex: 3, name: '科技城', description: '探索青色光帶與摩天大樓環繞的街區。', position: new THREE.Vector3(islandCenters[3].x + 6, islandTop - 0.02, islandCenters[3].z + 6), radius: 0.65, collected: false, labelBounds: null, screenPosition: new THREE.Vector3(), fillMesh: null, ringMesh: null }, // 將科技城集章點設於南側空曠平台，確保避開建築並可見
  { code: '05', islandIndex: 4, name: '鄉村田園', description: '沿著田間小路拜訪農田與鄉間小屋。', position: new THREE.Vector3(islandCenters[4].x, islandTop - 0.02, islandCenters[4].z), radius: 0.82, collected: false, labelBounds: null, screenPosition: new THREE.Vector3(), fillMesh: null, ringMesh: null } // 設定鄉村田園集章點
]; // 結束集章地點設定
const scene = new THREE.Scene(); // 建立 Three.js 場景
scene.background = new THREE.Color('#8ccbd0'); // 設定接近參考圖的清爽藍綠色背景
scene.fog = new THREE.Fog('#8ccbd0', 52, 110); // 以較遠的薄霧保留浮島間的空氣感
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); // 建立抗鋸齒 WebGL 渲染器
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 限制像素倍率以平衡畫質與效能
renderer.setSize(window.innerWidth, window.innerHeight); // 將渲染畫布調整為視窗大小
renderer.shadowMap.enabled = true; // 啟用場景陰影
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 使用柔和的陰影濾鏡
renderer.outputColorSpace = THREE.SRGBColorSpace; // 設定正確的 sRGB 色彩輸出
renderer.toneMapping = THREE.ACESFilmicToneMapping; // 套用柔和的電影色調映射
renderer.toneMappingExposure = 1.08; // 調整場景整體曝光亮度
sceneRoot.appendChild(renderer.domElement); // 將 WebGL 畫布加入場景容器
const camera = new THREE.OrthographicCamera(-25.5, 25.5, 18, -18, 0.1, 150); // 建立能留出更多水面空間的正交攝影機
let cameraTheta = 0.72; // 設定攝影機初始水平方位
let cameraPhi = 0.62; // 設定攝影機初始俯視角度
let cameraDistance = 36; // 設定攝影機距離場景的初始距離
let nightMode = false; // 記錄目前是否啟用夜景
let autoRotate = false; // 記錄目前是否啟用自動旋轉
const cameraFollowTarget = new THREE.Vector3(); // 儲存攝影機平滑跟隨目標
const playerRadius = 0.34; // 設定玩家碰撞半徑
const walkableAreas = []; // 儲存平台與橋面的可行走範圍
const collisionObstacles = []; // 儲存樹木、建築與設施的碰撞形狀
const pickableSurfaces = []; // 儲存可供 Raycaster 點選的地面網格
const groundRaycaster = new THREE.Raycaster(); // 建立滑鼠地面選取射線
const groundPointer = new THREE.Vector2(); // 儲存滑鼠在標準化裝置座標的位置
const playerDestination = new THREE.Vector3(); // 儲存滑鼠點擊後的玩家目的地
const playerWaypoints = []; // 儲存集章導航需依序抵達的連橋路徑點
let hasPlayerDestination = false; // 記錄目前是否存在滑鼠行走目的地
let player = null; // 儲存方向鍵控制的玩家角色
let selectedStampIndex = null; // 記錄介面目前顯示說明的集章地點
const lampBulbs = []; // 儲存路燈燈泡材質以供明暗切換
const waterMaterial = new THREE.MeshStandardMaterial({ color: '#78bdc5', roughness: 0.58, metalness: 0.02, flatShading: true }); // 建立柔和藍綠色低多邊形水面材質
const hemisphereLight = new THREE.HemisphereLight('#f5ffff', '#75a9a0', 2.15); // 建立柔和的天空環境光
scene.add(hemisphereLight); // 將環境光加入場景
const keyLight = new THREE.DirectionalLight('#fff1ce', 3.2); // 建立暖色方向光
keyLight.position.set(-18, 30, 18); // 設定方向光由左上方照射
keyLight.castShadow = true; // 讓方向光產生陰影
keyLight.shadow.mapSize.set(2048, 2048); // 提升陰影貼圖解析度
keyLight.shadow.camera.left = -36; // 設定陰影攝影機左界
keyLight.shadow.camera.right = 36; // 設定陰影攝影機右界
keyLight.shadow.camera.top = 36; // 設定陰影攝影機上界
keyLight.shadow.camera.bottom = -36; // 設定陰影攝影機下界
keyLight.shadow.bias = -0.00025; // 減少陰影表面失真的機會
keyLight.shadow.radius = 5; // 柔化方向光投射的陰影
scene.add(keyLight); // 將方向光加入場景
const waterGeometry = new THREE.PlaneGeometry(140, 140, 80, 80); // 建立涵蓋大型浮島群的細分水面
waterGeometry.rotateX(-Math.PI / 2); // 將水面旋轉為水平
const waterPositions = waterGeometry.attributes.position; // 取得水面頂點座標
for (let index = 0; index < waterPositions.count; index += 1) { // 逐一設定水面頂點波紋
  const x = waterPositions.getX(index); // 讀取頂點的水平座標
  const z = waterPositions.getZ(index); // 讀取頂點的深度座標
  waterPositions.setY(index, Math.sin(x * 0.24) * 0.055 + Math.cos(z * 0.2) * 0.045); // 加入細微水面起伏
} // 結束水面頂點設定
waterGeometry.computeVertexNormals(); // 重新計算水面光照法線
const water = new THREE.Mesh(waterGeometry, waterMaterial); // 建立水面網格
water.position.y = -0.57; // 將水面放置於浮島下方
water.receiveShadow = true; // 讓水面承接平台與植栽陰影
scene.add(water); // 將水面加入場景

function createStripeTexture() { // 建立平台側邊黃黑斜紋貼圖
  const stripeCanvas = document.createElement('canvas'); // 建立離屏貼圖畫布
  stripeCanvas.width = 256; // 設定貼圖畫布寬度
  stripeCanvas.height = 128; // 設定貼圖畫布高度
  const context = stripeCanvas.getContext('2d'); // 取得 2D 繪圖環境
  if (!context) { // 確認瀏覽器已提供 2D 繪圖環境
    throw new Error('無法建立平台斜紋貼圖'); // 明確回報貼圖建立失敗
  } // 結束繪圖環境檢查
  context.fillStyle = '#f6c94b'; // 設定底色為安全黃
  context.fillRect(0, 0, stripeCanvas.width, stripeCanvas.height); // 填滿黃底
  context.strokeStyle = '#28373a'; // 設定斜紋為深灰黑
  context.lineWidth = 28; // 設定斜紋寬度
  for (let offset = -stripeCanvas.height; offset < stripeCanvas.width + stripeCanvas.height; offset += 52) { // 逐條繪製斜紋
    context.beginPath(); // 開始繪製單一道斜紋
    context.moveTo(offset, 0); // 設定斜紋起點
    context.lineTo(offset - stripeCanvas.height, stripeCanvas.height); // 設定斜紋終點
    context.stroke(); // 繪製斜紋線條
  } // 結束斜紋繪製
  const texture = new THREE.CanvasTexture(stripeCanvas); // 將畫布轉為 Three.js 貼圖
  texture.colorSpace = THREE.SRGBColorSpace; // 設定貼圖色彩空間
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy(); // 提升斜角觀察時的貼圖清晰度
  return texture; // 回傳黃黑斜紋貼圖
} // 結束斜紋貼圖函式

const stripeTexture = createStripeTexture(); // 建立平台側邊共用斜紋貼圖
const deckTopMaterial = new THREE.MeshStandardMaterial({ color: '#a8d7a9', roughness: 0.88, flatShading: true }); // 建立平台表面的草綠材質
const deckSideMaterial = new THREE.MeshStandardMaterial({ map: stripeTexture, roughness: 0.72, flatShading: true }); // 建立黃黑斜紋平台側面材質
const deckBottomMaterial = new THREE.MeshStandardMaterial({ color: '#355b59', roughness: 0.9 }); // 建立平台底面深綠材質
const woodMaterial = new THREE.MeshStandardMaterial({ color: '#bd8754', roughness: 0.8, flatShading: true }); // 建立長椅與橋面木質材質
const woodLightMaterial = new THREE.MeshStandardMaterial({ color: '#dfb77c', roughness: 0.8, flatShading: true }); // 建立淺色木板材質
const bridgeDeckMaterial = new THREE.MeshStandardMaterial({ color: '#4d5b5e', roughness: 0.86, flatShading: true }); // 建立參考圖風格的深灰橋面
const railMaterial = new THREE.MeshStandardMaterial({ color: '#f5c644', roughness: 0.48, metalness: 0.08 }); // 建立橋面黃色欄杆材質
const leafMaterials = [ // 建立樹冠的低多邊形色彩組
  new THREE.MeshStandardMaterial({ color: '#328b68', roughness: 0.95, flatShading: true }), // 設定深綠樹冠材質
  new THREE.MeshStandardMaterial({ color: '#55a875', roughness: 0.95, flatShading: true }), // 設定中綠樹冠材質
  new THREE.MeshStandardMaterial({ color: '#81bf83', roughness: 0.95, flatShading: true }) // 設定淺綠樹冠材質
]; // 結束樹冠材質設定
const blossomMaterials = [ // 建立公園櫻花樹的柔和粉色樹冠
  new THREE.MeshStandardMaterial({ color: '#e7a3b4', roughness: 0.95, flatShading: true }), // 設定櫻花樹深粉色樹冠
  new THREE.MeshStandardMaterial({ color: '#f0b5c2', roughness: 0.95, flatShading: true }), // 設定櫻花樹中粉色樹冠
  new THREE.MeshStandardMaterial({ color: '#f5ccd0', roughness: 0.95, flatShading: true }) // 設定櫻花樹淺粉色樹冠
]; // 結束櫻花樹材質設定
const trunkMaterial = new THREE.MeshStandardMaterial({ color: '#8f6245', roughness: 0.94, flatShading: true }); // 建立樹幹材質
const surfaceMaterials = [ // 建立五座島嶼各自的地表材質
  new THREE.MeshStandardMaterial({ color: '#a8cf83', roughness: 0.94, flatShading: true }), // 設定明亮柔和的公園草地材質
  new THREE.MeshStandardMaterial({ color: '#e6dcc3', roughness: 0.9, flatShading: true }), // 設定西側城市暖米色鋪面
  new THREE.MeshStandardMaterial({ color: '#ddd8c8', roughness: 0.9, flatShading: true }), // 設定東側城市淺石色鋪面
  new THREE.MeshStandardMaterial({ color: '#d3d5c7', roughness: 0.7, metalness: 0.04, flatShading: true }), // 設定科技城淡灰綠鋪面
  new THREE.MeshStandardMaterial({ color: '#c2c88c', roughness: 0.94, flatShading: true }) // 設定鄉間草地材質
]; // 結束地表材質設定
const pavingMaterial = new THREE.MeshStandardMaterial({ color: '#e5d7b6', roughness: 0.9, flatShading: true }); // 建立公園淺色步道材質
const roadMaterial = new THREE.MeshStandardMaterial({ color: '#59666a', roughness: 0.88, flatShading: true }); // 建立城市道路材質
const sidewalkMaterial = new THREE.MeshStandardMaterial({ color: '#e1e4dc', roughness: 0.9, flatShading: true }); // 建立城市人行道材質
const techRoadMaterial = new THREE.MeshStandardMaterial({ color: '#405e69', roughness: 0.52, metalness: 0.18, flatShading: true }); // 建立科技城道路材質
const techGlowMaterial = new THREE.MeshStandardMaterial({ color: '#8ce9e7', emissive: '#35c9cf', emissiveIntensity: 0.65, roughness: 0.36 }); // 建立科技城青色光帶材質
const windowMaterial = new THREE.MeshStandardMaterial({ color: '#8dd4dc', emissive: '#255862', emissiveIntensity: 0.12, roughness: 0.28, metalness: 0.18 }); // 建立建築玻璃窗材質
const countrySoilMaterial = new THREE.MeshStandardMaterial({ color: '#8a6943', roughness: 1, flatShading: true }); // 建立農田土壤材質
const cropMaterial = new THREE.MeshStandardMaterial({ color: '#719846', roughness: 0.96, flatShading: true }); // 建立農作物材質
const courtMaterial = new THREE.MeshStandardMaterial({ color: '#54765d', roughness: 0.92, flatShading: true }); // 建立公園球場草地材質
const courtLineMaterial = new THREE.MeshBasicMaterial({ color: '#f4f0dc' }); // 建立球場白色界線材質
const tileLineMaterial = new THREE.LineBasicMaterial({ color: '#b8af9c', transparent: true, opacity: 0.34 }); // 建立低對比度地磚縫線材質
const walkers = []; // 儲存所有會行走的居民角色
const createdCharacters = []; // 儲存使用者新增且需要顯示姓名的角色
const windmillRotors = []; // 儲存鄉村風車轉軸
const chibiHeadGeometry = new THREE.SphereGeometry(0.39, 10, 8); // 建立 Q 版人物球形頭部
const chibiHairGeometry = new THREE.SphereGeometry(0.405, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56); // 建立頭髮半球幾何
const chibiHelmetGeometry = new THREE.SphereGeometry(0.44, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55); // 建立安全帽半球幾何
const chibiTorsoGeometry = new THREE.CapsuleGeometry(0.25, 0.22, 4, 8); // 建立膠囊形軀幹幾何
const chibiArmGeometry = new THREE.CapsuleGeometry(0.095, 0.28, 3, 7); // 建立膠囊形手臂幾何
const chibiLegGeometry = new THREE.CapsuleGeometry(0.12, 0.29, 3, 7); // 建立膠囊形腿部幾何

function addShadow(mesh) { // 設定物件陰影屬性
  mesh.castShadow = true; // 讓物件投射柔和陰影
  mesh.receiveShadow = true; // 讓物件表面接收其他陰影
  return mesh; // 回傳已設定陰影的物件
} // 結束物件陰影設定函式

function registerObstacleCircle(parent, x, z, radius) { // 登記圓形障礙物供玩家碰撞檢查
  const worldPosition = parent.localToWorld(new THREE.Vector3(x, 0, z)); // 將障礙物中心轉換至世界座標
  collisionObstacles.push({ type: 'circle', x: worldPosition.x, z: worldPosition.z, radius }); // 儲存圓形障礙物碰撞資料
} // 結束圓形障礙物登記

function registerObstacleBox(parent, x, z, width, depth, rotation = 0) { // 登記方形障礙物供玩家碰撞檢查
  const worldPosition = parent.localToWorld(new THREE.Vector3(x, 0, z)); // 將障礙物中心轉換至世界座標
  const cosine = Math.abs(Math.cos(rotation)); // 計算旋轉後的水平投影係數
  const sine = Math.abs(Math.sin(rotation)); // 計算旋轉後的深度投影係數
  const halfWidth = (width * cosine + depth * sine) / 2; // 計算旋轉後的世界座標半寬
  const halfDepth = (width * sine + depth * cosine) / 2; // 計算旋轉後的世界座標半深
  collisionObstacles.push({ type: 'box', minX: worldPosition.x - halfWidth, maxX: worldPosition.x + halfWidth, minZ: worldPosition.z - halfDepth, maxZ: worldPosition.z + halfDepth }); // 儲存軸對齊方形障礙物範圍
} // 結束方形障礙物登記

function addTree(parent, x, z, scale, foliageMaterials = leafMaterials) { // 使用圓柱與低面數球體建立樹木
  const tree = new THREE.Group(); // 建立樹木群組
  tree.position.set(x, islandTop, z); // 將樹木定位於平台表面
  tree.scale.setScalar(scale); // 設定樹木整體大小
  const trunk = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.28, 1.5, 6), trunkMaterial)); // 建立六邊形樹幹
  trunk.position.y = 0.75; // 將樹幹底部對齊平台
  tree.add(trunk); // 將樹幹加入樹木群組
  const crownPositions = [[0, 1.85, 0, 1.03], [-0.38, 1.55, 0.08, 0.72], [0.42, 1.58, -0.12, 0.76]]; // 設定三層樹冠位置與尺寸
  crownPositions.forEach((position, index) => { // 逐一建立樹冠球體
    const crown = addShadow(new THREE.Mesh(new THREE.SphereGeometry(position[3], 7, 5), foliageMaterials[index % foliageMaterials.length])); // 建立低多邊形球狀樹冠
    crown.position.set(position[0], position[1], position[2]); // 設定樹冠球體位置
    crown.scale.y = 0.88; // 將球體稍微壓扁成樹冠形狀
    tree.add(crown); // 將樹冠加入樹木群組
  }); // 結束樹冠建立
  parent.add(tree); // 將完整樹木加入平台
  registerObstacleCircle(parent, x, z, 0.43 * scale); // 登記樹木樹幹與樹冠碰撞範圍
} // 結束樹木建立函式

function addBench(parent, x, z, rotation = 0) { // 使用方塊與圓柱建立長椅
  const bench = new THREE.Group(); // 建立長椅群組
  bench.position.set(x, islandTop, z); // 將長椅定位於平台表面
  bench.rotation.y = rotation; // 設定長椅朝向
  for (let plank = 0; plank < 3; plank += 1) { // 逐一建立三片座面木板
    const seat = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.2), plank === 1 ? woodLightMaterial : woodMaterial)); // 建立長椅座面木板
    seat.position.set(0, 0.62, (plank - 1) * 0.21); // 排列座面木板
    bench.add(seat); // 將座面木板加入長椅
  } // 結束座面木板建立
  const backrest = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.18), woodLightMaterial)); // 建立長椅靠背
  backrest.position.set(0, 1.03, -0.31); // 將靠背放置於座面後方
  backrest.rotation.x = -0.12; // 將靠背稍微向後傾斜
  bench.add(backrest); // 將靠背加入長椅
  [-0.62, 0.62].forEach((legX) => { // 在座面兩側建立椅腳
    const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.62, 6), trunkMaterial)); // 建立六邊形木椅腳
    leg.position.set(legX, 0.3, 0); // 將椅腳放置於座面下方
    bench.add(leg); // 將椅腳加入長椅
  }); // 結束椅腳建立
  parent.add(bench); // 將完整長椅加入平台
  registerObstacleBox(parent, x, z, 1.8, 0.72, rotation); // 登記長椅碰撞範圍
} // 結束長椅建立函式

function addLamp(parent, x, z) { // 使用圓柱與球體建立路燈
  const lamp = new THREE.Group(); // 建立路燈群組
  lamp.position.set(x, islandTop, z); // 將路燈定位於平台表面
  const pole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 2.05, 7), railMaterial)); // 建立七邊形金色燈柱
  pole.position.y = 1.03; // 將燈柱底端對齊平台
  lamp.add(pole); // 將燈柱加入路燈
  const arm = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.09, 0.1), railMaterial)); // 建立燈具短支臂
  arm.position.set(0.19, 2.0, 0); // 將支臂固定於燈柱頂端
  lamp.add(arm); // 將支臂加入路燈
  const bulbMaterial = new THREE.MeshStandardMaterial({ color: '#fff2bd', emissive: '#ffcf70', emissiveIntensity: 0.18, roughness: 0.35, flatShading: true }); // 建立可切換亮度的燈泡材質
  const bulb = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), bulbMaterial)); // 建立球形燈罩
  bulb.position.set(0.42, 1.91, 0); // 將燈罩放置於支臂末端
  lamp.add(bulb); // 將燈罩加入路燈
  lampBulbs.push(bulbMaterial); // 儲存燈泡材質供夜景切換
  parent.add(lamp); // 將完整路燈加入平台
} // 結束路燈建立函式

function addGroundPath(parent, x, z, width, depth, material, height = 0.055) { // 在平台表面鋪設道路或步道
  const path = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material); // 建立長方形地面路段
  path.position.set(x, islandTop + height / 2 + 0.015, z); // 將路段置於地表上方
  path.receiveShadow = true; // 讓路面接收人物與建築陰影
  parent.add(path); // 將路段加入平台
  return path; // 回傳路段供後續裝飾
} // 結束地面路段建立函式

function addPavingGrid(parent) { // 在城市平台上鋪設淡色方磚接縫
  const halfSize = islandSize / 2 - 0.28; // 設定地磚網格的內縮邊界
  const divisions = 10; // 設定地磚縫線數量以保持畫面簡潔
  const spacing = (halfSize * 2) / divisions; // 計算每格地磚的間距
  const positions = []; // 儲存地磚縫線的頂點座標
  for (let index = 0; index <= divisions; index += 1) { // 逐格建立縱橫接縫
    const coordinate = -halfSize + spacing * index; // 計算目前地磚接縫位置
    positions.push(-halfSize, islandTop + 0.018, coordinate, halfSize, islandTop + 0.018, coordinate); // 加入水平地磚縫線
    positions.push(coordinate, islandTop + 0.018, -halfSize, coordinate, islandTop + 0.018, halfSize); // 加入垂直地磚縫線
  } // 結束地磚接縫建立
  const gridGeometry = new THREE.BufferGeometry(); // 建立地磚縫線幾何資料
  gridGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); // 寫入地磚縫線頂點
  parent.add(new THREE.LineSegments(gridGeometry, tileLineMaterial)); // 將淡色地磚接縫加入平台
} // 結束地磚接縫建立函式

function addBuilding(parent, x, z, width, depth, height, options = {}) { // 建立有玻璃窗的現代城市建築
  const building = new THREE.Group(); // 建立單棟建築群組
  building.position.set(x, 0, z); // 設定建築在平台上的位置
  const wallMaterial = new THREE.MeshStandardMaterial({ color: options.color || '#d8e0de', roughness: options.tech ? 0.42 : 0.82, metalness: options.tech ? 0.22 : 0.04, flatShading: true }); // 建立建築外牆材質
  const wall = addShadow(new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMaterial)); // 建立方正建築主體
  wall.position.y = islandTop + height / 2; // 將建築主體底部對齊地表
  building.add(wall); // 將建築主體加入建築群組
  const roofMaterial = new THREE.MeshStandardMaterial({ color: options.roofColor || '#58676b', roughness: 0.82, flatShading: true }); // 建立建築屋頂材質
  const roof = addShadow(new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.16, depth + 0.12), roofMaterial)); // 建立建築平屋頂飾邊
  roof.position.y = islandTop + height + 0.08; // 將屋頂飾邊放置於建築頂端
  building.add(roof); // 將屋頂飾邊加入建築群組
  const columns = Math.max(2, Math.floor(width / 0.58)); // 依建築寬度計算正面窗戶欄數
  const floors = Math.max(2, Math.floor(height / 0.68)); // 依建築高度計算窗戶樓層數
  const windowsPerFacade = columns * floors; // 計算每面牆的窗戶數量
  const windowGeometry = new THREE.BoxGeometry(0.23, 0.31, 0.035); // 建立長方形玻璃窗幾何
  const frontWindows = new THREE.InstancedMesh(windowGeometry, windowMaterial, windowsPerFacade); // 建立正面窗戶實例集合
  const sideWindows = new THREE.InstancedMesh(windowGeometry, windowMaterial, windowsPerFacade); // 建立側面窗戶實例集合
  const windowTransform = new THREE.Object3D(); // 建立窗戶實例矩陣更新工具
  let windowIndex = 0; // 記錄目前建立的窗戶實例編號
  for (let floor = 0; floor < floors; floor += 1) { // 逐層放置正面與側面窗戶
    for (let column = 0; column < columns; column += 1) { // 逐欄放置正面與側面窗戶
      const localX = -width / 2 + ((column + 1) * width) / (columns + 1); // 計算窗戶水平位置
      const localZ = -depth / 2 + ((column + 1) * depth) / (columns + 1); // 計算側面窗戶深度位置
      const windowY = islandTop + 0.48 + floor * 0.62; // 計算窗戶樓層高度
      windowTransform.position.set(localX, windowY, depth / 2 + 0.025); // 設定正面窗戶位置
      windowTransform.rotation.set(0, 0, 0); // 將正面窗戶朝外
      windowTransform.updateMatrix(); // 更新正面窗戶變換矩陣
      frontWindows.setMatrixAt(windowIndex, windowTransform.matrix); // 寫入正面窗戶實例矩陣
      windowTransform.position.set(width / 2 + 0.025, windowY, localZ); // 設定側面窗戶位置
      windowTransform.rotation.set(0, Math.PI / 2, 0); // 將側面窗戶轉向外側
      windowTransform.updateMatrix(); // 更新側面窗戶變換矩陣
      sideWindows.setMatrixAt(windowIndex, windowTransform.matrix); // 寫入側面窗戶實例矩陣
      windowIndex += 1; // 前進至下一個窗戶實例
    } // 結束單層窗戶建立
  } // 結束所有樓層窗戶建立
  frontWindows.instanceMatrix.needsUpdate = true; // 更新正面窗戶實例資料
  sideWindows.instanceMatrix.needsUpdate = true; // 更新側面窗戶實例資料
  frontWindows.castShadow = true; // 讓正面窗戶參與陰影計算
  sideWindows.castShadow = true; // 讓側面窗戶參與陰影計算
  building.add(frontWindows, sideWindows); // 將正面與側面窗戶加入建築群組
  if (options.tech) { // 為科技城建築增加未來感細節
    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.085, height * 0.82, 0.055), techGlowMaterial); // 建立垂直青色發光線條
    accent.position.set(width * 0.31, islandTop + height * 0.52, depth / 2 + 0.055); // 將發光線條固定於建築正面
    building.add(accent); // 將發光線條加入建築群組
    if (height > 4.5) { // 確認高樓需要屋頂天線
      const antenna = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.85, 6), railMaterial)); // 建立六角形屋頂通訊天線
      antenna.position.set(0, islandTop + height + 0.54, 0); // 將天線安裝在屋頂中央
      building.add(antenna); // 將天線加入建築群組
    } // 結束屋頂天線判斷
  } // 結束科技城細節建立
  parent.add(building); // 將完整建築加入平台
  registerObstacleBox(parent, x, z, width + 0.18, depth + 0.18); // 登記城市建築的玩家碰撞範圍
  return building; // 回傳建築群組
} // 結束現代建築建立函式

function addCottage(parent, x, z, wallColor, roofColor, scale = 1) { // 建立鄉間獨棟房屋
  const house = new THREE.Group(); // 建立房屋群組
  house.position.set(x, 0, z); // 設定房屋在平台上的位置
  const width = 1.45 * scale; // 設定房屋寬度
  const depth = 1.28 * scale; // 設定房屋深度
  const wallHeight = 1.08 * scale; // 設定房屋牆面高度
  const walls = addShadow(new THREE.Mesh(new THREE.BoxGeometry(width, wallHeight, depth), new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.88, flatShading: true }))); // 建立暖色房屋牆面
  walls.position.y = islandTop + wallHeight / 2; // 將牆面底端對齊地表
  house.add(walls); // 將牆面加入房屋
  const roof = addShadow(new THREE.Mesh(new THREE.ConeGeometry(width * 0.68, 0.62 * scale, 4), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.92, flatShading: true }))); // 建立四面斜頂屋頂
  roof.position.y = islandTop + wallHeight + 0.27 * scale; // 將屋頂放在牆面上方
  roof.rotation.y = Math.PI / 4; // 轉動方錐屋頂以對齊房屋牆面
  house.add(roof); // 將屋頂加入房屋
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.3 * scale, 0.58 * scale, 0.07), new THREE.MeshStandardMaterial({ color: '#76513e', roughness: 0.86 })); // 建立木質房門
  door.position.set(0, islandTop + 0.29 * scale, depth / 2 + 0.04); // 將房門安裝在房屋正面
  house.add(door); // 將房門加入房屋
  const cottageWindowMaterial = new THREE.MeshStandardMaterial({ color: '#c4eff0', emissive: '#366a6c', emissiveIntensity: 0.12, roughness: 0.34 }); // 建立鄉間房屋玻璃窗
  [-0.39, 0.39].forEach((windowX) => { // 在房屋正面安裝兩扇窗戶
    const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(0.25 * scale, 0.25 * scale, 0.06), cottageWindowMaterial); // 建立小型方窗
    windowMesh.position.set(windowX * scale, islandTop + 0.69 * scale, depth / 2 + 0.045); // 將窗戶置於門的兩側
    house.add(windowMesh); // 將窗戶加入房屋
  }); // 結束房屋窗戶建立
  parent.add(house); // 將房屋加入平台
  registerObstacleBox(parent, x, z, width + 0.2, depth + 0.2); // 登記鄉間房屋的玩家碰撞範圍
  return house; // 回傳房屋群組
} // 結束鄉間房屋建立函式

function addWalker(parent, shirtColor, hairColor, helmet, backpack, route, index) { // 建立沿平台步道行走的居民
  const character = makeChibi({ shirtColor, hairColor, helmet, backpack }); // 依外觀設定建立 Q 版人物
  character.scale.setScalar(0.76); // 設定人物在建築群中的比例
  character.position.y = islandTop - 0.02; // 將人物腳底對齊平台表面
  character.userData.walkRoute = route.map((point) => new THREE.Vector2(point[0], point[1])); // 儲存人物行走路線
  character.userData.walkSpeed = 0.72; // 設定人物巡路速度
  character.userData.walkPhase = index * 0.91; // 分散不同人物的步伐相位
  character.userData.walkTotalDistance = routeLength(route); // 儲存封閉路線總長度
  character.userData.walkOffset = (index / 8) * character.userData.walkTotalDistance; // 分散人物在路線上的起始位置
  parent.add(character); // 將人物加入所屬平台
  walkers.push(character); // 登記人物以便逐影格更新動畫
  return character; // 回傳建立完成的人物
} // 結束居民建立函式

function addNamedCharacter(name, shirtColor, helmet, backpack) { // 建立並登記使用者自訂的散步角色
  const routeIndex = (createdCharacters.length + 2) % 8; // 分散新角色在公園步道上的起始位置
  const character = addWalker(scene, shirtColor, '#493328', helmet, backpack, parkRoute, routeIndex); // 依表單外觀建立沿公園步道散步的角色
  character.userData.displayName = name; // 儲存角色名稱供畫面顯示
  createdCharacters.push(character); // 登記新角色以便繪製姓名標籤
  const emptyRoster = characterList.querySelector('.empty-roster'); // 尋找名單中的空狀態提示
  if (emptyRoster) { // 確認名單目前仍顯示空狀態
    emptyRoster.remove(); // 移除空狀態提示
  } // 結束名單空狀態處理
  const rosterItem = document.createElement('li'); // 建立角色名單項目
  rosterItem.textContent = name; // 以純文字方式顯示角色名稱
  characterList.appendChild(rosterItem); // 將新角色加入選單名單
  return character; // 回傳剛建立的角色
} // 結束使用者自訂角色建立函式

characterNameInput.addEventListener('input', () => characterNameInput.setCustomValidity('')); // 使用者修改名稱時清除自訂驗證訊息
characterForm.addEventListener('submit', (event) => { // 處理新增角色表單提交
  event.preventDefault(); // 避免提交表單重新載入頁面
  const formData = new FormData(characterForm); // 讀取使用者輸入的角色設定
  const name = String(formData.get('name') || '').trim(); // 移除角色名稱前後空白
  if (!name) { // 確認角色名稱不是空白
    characterNameInput.setCustomValidity('請輸入角色名稱'); // 提示使用者提供有效名稱
    characterNameInput.reportValidity(); // 顯示瀏覽器原生欄位驗證訊息
    return; // 保留選單並等待使用者修正名稱
  } // 結束名稱驗證
  addNamedCharacter(name, String(formData.get('shirtColor')), formData.has('helmet'), formData.has('backpack')); // 依表單設定加入散步角色
  characterForm.reset(); // 將表單還原至預設外觀
  characterMenu.hidden = true; // 建立完成後關閉角色選單
}); // 結束新增角色表單處理
closeCharacterMenuButton.addEventListener('click', () => { characterMenu.hidden = true; }); // 關閉新增角色選單
document.addEventListener('keydown', (event) => { // 允許使用 Escape 快速關閉選單
  if (event.key === 'Escape' && !characterMenu.hidden) { // 確認選單開啟且按下 Escape
    characterMenu.hidden = true; // 關閉新增角色選單
  } // 結束 Escape 關閉處理
}); // 結束全域按鍵處理

function routeLength(route) { // 計算封閉行走路線的總長度
  let length = 0; // 初始化行走路線長度
  route.forEach((point, index) => { // 逐一累加相鄰路點距離
    const nextPoint = route[(index + 1) % route.length]; // 取得下一個路點並形成封閉路線
    length += Math.hypot(nextPoint[0] - point[0], nextPoint[1] - point[1]); // 累加相鄰路點間的距離
  }); // 結束路線長度計算
  return length; // 回傳完整路線長度
} // 結束路線長度計算函式

function makeChibi(parameters = {}) { // 依參數建立球頭膠囊身體的 Q 版人物
  const shirtColor = parameters.shirtColor || '#e5765d'; // 讀取上衣顏色或使用預設色
  const hairColor = parameters.hairColor || '#493328'; // 讀取頭髮顏色或使用預設色
  const helmet = Boolean(parameters.helmet); // 讀取是否配戴安全帽
  const backpack = Boolean(parameters.backpack); // 讀取是否背著背包
  const character = new THREE.Group(); // 建立人物根群組
  const skinMaterial = new THREE.MeshStandardMaterial({ color: '#f1c6a1', roughness: 0.94, flatShading: true }); // 建立暖膚色材質
  const shirtMaterial = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.9, flatShading: true }); // 建立自訂上衣材質
  const hairMaterial = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.96, flatShading: true }); // 建立自訂頭髮材質
  const body = addShadow(new THREE.Mesh(chibiTorsoGeometry, shirtMaterial)); // 建立膠囊形上衣軀幹
  body.position.y = 0.98; // 將軀幹放置於骨盆上方
  character.add(body); // 將軀幹加入人物群組
  const head = addShadow(new THREE.Mesh(chibiHeadGeometry, skinMaterial)); // 建立球形頭部
  head.position.y = 1.72; // 將頭部放置於軀幹頂端
  character.add(head); // 將頭部加入人物群組
  const hair = new THREE.Mesh(chibiHairGeometry, hairMaterial); // 建立球形頭頂髮型
  hair.position.y = 1.73; // 將頭髮貼合球形頭部
  hair.visible = !helmet; // 依安全帽選項顯示頭髮或帽子
  character.add(hair); // 將頭髮加入人物群組
  const eyeMaterial = new THREE.MeshStandardMaterial({ color: '#283b40', roughness: 0.7 }); // 建立深色眼睛材質
  [-0.13, 0.13].forEach((eyeX) => { // 在頭部前方安裝一對眼睛
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 6, 5), eyeMaterial); // 建立小型圓眼
    eye.position.set(eyeX, 1.75, 0.354); // 將眼睛放在頭部正面
    character.add(eye); // 將眼睛加入人物群組
  }); // 結束眼睛建立
  if (helmet) { // 確認人物需要安全帽
    const helmetMaterial = new THREE.MeshStandardMaterial({ color: '#f5c644', roughness: 0.56, flatShading: true }); // 建立亮黃色安全帽材質
    const helmetDome = addShadow(new THREE.Mesh(chibiHelmetGeometry, helmetMaterial)); // 建立圓頂安全帽
    helmetDome.position.set(0, 2.03, -0.015); // 將安全帽罩在頭頂
    character.add(helmetDome); // 將安全帽圓頂加入人物群組
    const helmetBrim = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.53), helmetMaterial)); // 建立安全帽帽簷
    helmetBrim.position.set(0, 2.02, 0.055); // 將帽簷固定於安全帽正面
    character.add(helmetBrim); // 將安全帽帽簷加入人物群組
  } // 結束安全帽建立
  const armPivots = []; // 儲存肩部關節群組以供行走動畫控制
  [-1, 1].forEach((side) => { // 在人物兩側建立手臂關節
    const shoulder = new THREE.Group(); // 建立肩部旋轉關節群組
    shoulder.position.set(side * 0.31, 1.23, 0); // 將肩部關節定位於軀幹兩側
    const arm = addShadow(new THREE.Mesh(chibiArmGeometry, shirtMaterial)); // 建立膠囊形手臂
    arm.position.y = -0.22; // 將手臂垂掛在肩部關節下方
    shoulder.add(arm); // 將手臂掛接至肩部關節
    character.add(shoulder); // 將肩部關節加入人物群組
    armPivots.push(shoulder); // 儲存肩部關節供前後擺動
  }); // 結束手臂關節建立
  const legPivots = []; // 儲存髖部關節群組以供行走動畫控制
  [-1, 1].forEach((side) => { // 在人物兩側建立腿部關節
    const hip = new THREE.Group(); // 建立髖部旋轉關節群組
    hip.position.set(side * 0.16, 0.57, 0); // 將髖部關節定位於軀幹下方
    const leg = addShadow(new THREE.Mesh(chibiLegGeometry, new THREE.MeshStandardMaterial({ color: side < 0 ? '#46627b' : '#526b80', roughness: 0.94, flatShading: true }))); // 建立膠囊形褲腿
    leg.position.y = -0.27; // 將褲腿垂掛在髖部關節下方
    hip.add(leg); // 將褲腿掛接至髖部關節
    character.add(hip); // 將髖部關節加入人物群組
    legPivots.push(hip); // 儲存髖部關節供前後擺動
  }); // 結束腿部關節建立
  if (backpack) { // 確認人物需要背包
    const bagMaterial = new THREE.MeshStandardMaterial({ color: '#c56e43', roughness: 0.92, flatShading: true }); // 建立橘棕色背包材質
    const bag = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.46, 0.18), bagMaterial)); // 建立方形小背包
    bag.position.set(0, 0.98, -0.31); // 將背包固定在人物背後
    character.add(bag); // 將背包加入人物群組
    [-0.14, 0.14].forEach((strapX) => { // 在背包兩側建立肩帶
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.45, 0.045), bagMaterial); // 建立細長背包肩帶
      strap.position.set(strapX, 1.08, -0.2); // 將肩帶沿肩膀固定
      strap.rotation.z = strapX < 0 ? -0.12 : 0.12; // 讓肩帶貼合肩部輪廓
      character.add(strap); // 將肩帶加入人物群組
    }); // 結束背包肩帶建立
  } // 結束背包建立
  character.userData.walkParts = { body, armPivots, legPivots, bodyBaseY: body.position.y }; // 儲存可供動畫控制的身體關節
  character.userData.walkRoute = [[-2.5, -2.5], [2.5, -2.5], [2.5, 2.5], [-2.5, 2.5]].map((point) => new THREE.Vector2(point[0], point[1])); // 設定獨立使用時的預設散步路線
  character.userData.walkSpeed = 0.72; // 設定獨立使用時的預設行走速度
  character.userData.walkPhase = 0; // 設定獨立使用時的預設步伐相位
  character.userData.walkOffset = 0; // 設定獨立使用時的預設路線起點
  character.userData.walkTotalDistance = routeLength([[-2.5, -2.5], [2.5, -2.5], [2.5, 2.5], [-2.5, 2.5]]); // 預先計算預設散步路線長度
  return character; // 回傳建立完成的 Q 版人物
} // 結束 Q 版人物建立函式

function animateWalk(character, time = performance.now() / 1000) { // 使用正弦波驅動人物手腳擺動並沿路行走
  const parts = character.userData.walkParts; // 取得人物軀幹與關節群組
  const route = character.userData.walkRoute; // 取得人物封閉行走路線
  const phase = character.userData.walkPhase; // 取得人物專屬步伐相位
  const swing = character.userData.isWalking === false ? 0 : Math.sin(time * 7 + phase) * 0.58; // 以正弦波計算四肢擺動角度
  parts.armPivots[0].rotation.x = swing; // 擺動左手臂
  parts.armPivots[1].rotation.x = -swing; // 反向擺動右手臂
  parts.legPivots[0].rotation.x = -swing * 0.86; // 反向擺動左腿
  parts.legPivots[1].rotation.x = swing * 0.86; // 反向擺動右腿
  parts.body.position.y = parts.bodyBaseY + Math.abs(swing) * 0.025; // 隨步伐輕微上下起伏
  if (character.userData.manualControl) { // 確認人物由玩家手動控制位置
    return; // 保留玩家目前位置並只更新四肢動畫
  } // 結束手動控制人物處理
  const totalDistance = character.userData.walkTotalDistance; // 取得預先計算的人物路線總長度
  let distance = (time * character.userData.walkSpeed + character.userData.walkOffset) % totalDistance; // 計算人物目前在路線上的距離
  for (let index = 0; index < route.length; index += 1) { // 沿封閉路線尋找目前所在路段
    const start = route[index]; // 取得目前路段起點
    const end = route[(index + 1) % route.length]; // 取得目前路段終點
    const segmentLength = start.distanceTo(end); // 計算目前路段長度
    if (distance <= segmentLength) { // 確認目前行走距離落在此路段
      const progress = segmentLength === 0 ? 0 : distance / segmentLength; // 計算路段內插比例
      const deltaX = end.x - start.x; // 計算路段水平方向
      const deltaZ = end.y - start.y; // 計算路段深度方向
      character.position.set(start.x + deltaX * progress, islandTop - 0.02, start.y + deltaZ * progress); // 沿路線更新人物位置
      character.rotation.y = Math.atan2(deltaX, deltaZ); // 讓人物朝著行走方向
      break; // 完成目前人物的位置更新
    } // 結束路段位置判斷
    distance -= segmentLength; // 扣除已經走過的路段距離
  } // 結束封閉路線查找
} // 結束行走動畫函式

window.makeChibi = makeChibi; // 提供外部程式建立自訂 Q 版人物
window.animateWalk = animateWalk; // 提供外部程式播放人物行走動畫

const parkRoute = [[-0.55, -6.2], [0.55, -6.2], [0.55, -0.55], [6.2, -0.55], [6.2, 0.55], [0.55, 0.55], [0.55, 6.2], [-0.55, 6.2], [-0.55, 0.55], [-6.2, 0.55], [-6.2, -0.55], [-0.55, -0.55]]; // 設定公園與街區共用的環形步行路線

function populateWalkers(platform, route, count, helmetEvery, backpackEvery, startIndex) { // 依場景類型配置來往居民
  const shirtColors = ['#e5765d', '#4d91ae', '#e3b24d', '#8973b5', '#55a783', '#e98c69', '#e9d8bb']; // 設定居民上衣色彩組
  const hairColors = ['#493328', '#342c2b', '#79513b', '#b77b45', '#343d45']; // 設定居民頭髮色彩組
  for (let index = 0; index < count; index += 1) { // 逐一建立不同外觀的行人
    const hasHelmet = helmetEvery > 0 && index % helmetEvery === 0; // 依配置決定是否配戴安全帽
    const hasBackpack = backpackEvery > 0 && index % backpackEvery === 1; // 依配置決定是否背著背包
    addWalker(platform, shirtColors[(index + startIndex) % shirtColors.length], hairColors[(index * 2 + startIndex) % hairColors.length], hasHelmet, hasBackpack, route, index); // 建立並放置行人
  } // 結束居民配置
} // 結束居民配置函式

function addPark(platform) { // 建立繁茂的中央公園島嶼
  addGroundPath(platform, 0, 0, islandSize - 0.55, 1.55, pavingMaterial, 0.075); // 鋪設東西向公園步道
  addGroundPath(platform, 0, 0, 1.55, islandSize - 0.55, pavingMaterial, 0.075); // 鋪設南北向公園步道
  const trees = [[-5.35, -5.1, 0.64], [5.35, -5.1, 0.64], [-5.35, 5.1, 0.64], [5.35, 5.1, 0.64], [-2.8, -5.65, 0.56], [2.8, 5.65, 0.56]]; // 將櫻花樹疏落配置在公園外圍
  trees.forEach((tree) => addTree(platform, tree[0], tree[1], tree[2], blossomMaterials)); // 種植柔和粉色的低多邊形櫻花樹
  const court = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 2.5), courtMaterial); // 建立簡潔的迷你球場草地
  court.position.set(-3.55, islandTop + 0.035, -3.55); // 將球場放在公園角落並避開主要步道
  platform.add(court); // 將球場草地加入公園
  const courtLines = [[0, 1.22, 3.3, 0.035], [0, -1.22, 3.3, 0.035], [-1.67, 0, 0.035, 2.4], [1.67, 0, 0.035, 2.4], [0, 0, 3.3, 0.035]]; // 定義球場邊線與中線
  courtLines.forEach((line) => { // 逐一繪製球場白色標線
    const marking = new THREE.Mesh(new THREE.BoxGeometry(line[2], 0.018, line[3]), courtLineMaterial); // 建立細長球場標線
    marking.position.set(-3.55 + line[0], islandTop + 0.076, -3.55 + line[1]); // 將標線貼合球場表面
    platform.add(marking); // 將標線加入公園球場
  }); // 結束球場標線建立
  [[-2.2, 2.3], [2.2, -2.3]].forEach((position, index) => addBench(platform, position[0], position[1], index ? Math.PI / 2 : 0)); // 在步道旁設置少量長椅
  [[-1.3, 0], [1.3, 0]].forEach((position) => addLamp(platform, position[0], position[1])); // 沿中央公園步道設置路燈
  const fountain = new THREE.Group(); // 建立公園小型噴泉群組
  fountain.position.set(2.15, islandTop, 2.15); // 將噴泉放置於步道交會處旁
  const basin = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.88, 0.24, 8), new THREE.MeshStandardMaterial({ color: '#b8ded9', roughness: 0.38, metalness: 0.12, flatShading: true }))); // 建立八角形噴泉水池
  basin.position.y = 0.14; // 將水池底部貼齊地表
  fountain.add(basin); // 將水池加入噴泉
  const fountainStem = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.82, 7), pavingMaterial)); // 建立石造噴泉柱
  fountainStem.position.y = 0.62; // 將噴泉柱立於水池中央
  fountain.add(fountainStem); // 將噴泉柱加入噴泉
  const fountainCap = new THREE.Mesh(new THREE.SphereGeometry(0.31, 8, 6), new THREE.MeshStandardMaterial({ color: '#87cddd', roughness: 0.35, metalness: 0.12, flatShading: true })); // 建立球形噴泉水珠
  fountainCap.position.y = 1.13; // 將水珠放置在噴泉柱頂端
  fountain.add(fountainCap); // 將水珠加入噴泉
  platform.add(fountain); // 將噴泉加入公園平台
  registerObstacleCircle(platform, 2.15, 2.15, 0.92); // 登記噴泉池碰撞範圍
  populateWalkers(platform, parkRoute, 4, 0, 2, 0); // 安排少量遊客沿公園步道散步
} // 結束公園島嶼建立函式

function addCity(platform, variation) { // 建立住宅密集的現代城市島嶼
  addGroundPath(platform, 0, 0, islandSize - 0.55, 1.8, roadMaterial); // 鋪設城市東西向主要道路
  addGroundPath(platform, 0, 0, 1.8, islandSize - 0.55, roadMaterial); // 鋪設城市南北向主要道路
  [-1.12, 1.12].forEach((offset) => { // 沿城市道路配置人行道
    addGroundPath(platform, 0, offset, islandSize - 0.65, 0.3, sidewalkMaterial, 0.065); // 鋪設東西向人行道
    addGroundPath(platform, offset, 0, 0.3, islandSize - 0.65, sidewalkMaterial, 0.065); // 鋪設南北向人行道
  }); // 結束城市人行道建立
  for (let dash = -5; dash <= 5; dash += 2) { // 沿城市主路繪製斷續車道線
    const horizontalDash = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.075), railMaterial); // 建立水平黃色道路標線
    horizontalDash.position.set(dash, islandTop + 0.064, 0); // 將水平標線放置於路面
    platform.add(horizontalDash); // 將水平標線加入平台
    const verticalDash = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.035, 0.62), railMaterial); // 建立垂直黃色道路標線
    verticalDash.position.set(0, islandTop + 0.064, dash); // 將垂直標線放置於路面
    platform.add(verticalDash); // 將垂直標線加入平台
  } // 結束城市道路標線建立
  const buildingPositions = [[-4.65, -4.7], [-2.35, -4.7], [2.35, -4.7], [4.65, -4.7], [-4.65, 4.7], [-2.35, 4.7], [2.35, 4.7], [4.65, 4.7]]; // 沿島嶼前後街廓疏落排列住宅
  const wallColors = variation === 0 ? ['#d9d4c7', '#bfcfd0', '#e4c6a9', '#c4d6c6', '#d2c3d8'] : ['#d9e3e3', '#bacdd1', '#e4d7c6', '#c7d2cb', '#c9c4df']; // 設定兩座城市的外牆色彩
  buildingPositions.forEach((position, buildingIndex) => { // 逐一配置城市住宅
    const color = wallColors[(buildingIndex * 3 + variation) % wallColors.length]; // 依建築位置選取外牆顏色
    const height = 2.45 + ((buildingIndex * 3 + variation) % 5) * 0.42; // 設定錯落但不壓迫的住宅樓高
    addBuilding(platform, position[0], position[1], 1.38 + (buildingIndex % 2) * 0.12, 1.32, height, { color, roofColor: variation === 0 ? '#75837e' : '#697c86' }); // 建立外觀簡潔的城市住宅
  }); // 結束城市街區建築配置
  populateWalkers(platform, parkRoute, 3, 0, 2, variation * 4 + 8); // 安排少量居民沿街道與人行道行走
} // 結束現代城市島嶼建立函式

function addTechCity(platform) { // 建立青色光帶與摩天樓組成的科技城
  addGroundPath(platform, 0, 0, islandSize - 0.5, 1.75, techRoadMaterial); // 鋪設科技城東西向主幹道
  addGroundPath(platform, 0, 0, 1.75, islandSize - 0.5, techRoadMaterial); // 鋪設科技城南北向主幹道
  [-1.02, 1.02].forEach((offset) => { // 沿科技城主幹道布置發光路緣
    const horizontalGlow = new THREE.Mesh(new THREE.BoxGeometry(islandSize - 0.7, 0.045, 0.065), techGlowMaterial); // 建立水平青色光帶
    horizontalGlow.position.set(0, islandTop + 0.05, offset); // 將水平光帶放置於道路邊緣
    platform.add(horizontalGlow); // 將水平光帶加入科技城
    const verticalGlow = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.045, islandSize - 0.7), techGlowMaterial); // 建立垂直青色光帶
    verticalGlow.position.set(offset, islandTop + 0.05, 0); // 將垂直光帶放置於道路邊緣
    platform.add(verticalGlow); // 將垂直光帶加入科技城
  }); // 結束科技城發光路緣建立
  const towerPositions = [[-4.55, -4.75], [-1.75, -4.75], [1.75, -4.75], [4.55, -4.75], [-4.55, 4.75], [-1.75, 4.75], [1.75, 4.75], [4.55, 4.75]]; // 將科技大樓集中在街區外圍並留出中央廣場
  towerPositions.forEach((position, towerIndex) => { // 逐一配置外圍科技大樓
    const height = 3.3 + ((towerIndex * 3 + 2) % 6) * 0.5; // 設定錯落且較輕盈的科技樓高
    const width = 1.05 + (towerIndex % 2) * 0.12; // 設定纖細的摩天樓底座
    addBuilding(platform, position[0], position[1], width, width, height, { color: towerIndex % 3 === 0 ? '#9ebdc2' : '#789da8', roofColor: '#416d79', tech: true }); // 建立具有玻璃窗與發光線條的科技大樓
  }); // 結束科技城建築配置
  populateWalkers(platform, parkRoute, 3, 2, 2, 20); // 安排少量工程師與居民沿科技城通道行走
} // 結束科技城島嶼建立函式

function addCountryside(platform) { // 建立農田、農舍與風車組成的鄉村島嶼
  addGroundPath(platform, 0, 0, islandSize - 0.5, 1.25, pavingMaterial, 0.07); // 鋪設鄉村東西向土路
  addGroundPath(platform, 0, 0, 1.25, islandSize - 0.5, pavingMaterial, 0.07); // 鋪設鄉村南北向土路
  [[-4.65, 4.55], [4.65, -4.55]].forEach((position, fieldIndex) => { // 在鄉村對角保留兩塊農田
    const field = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 2.35), countrySoilMaterial); // 建立尺寸適中的耕作土壤
    field.position.set(position[0], islandTop + 0.045, position[1]); // 將農田貼合草地表面
    field.receiveShadow = true; // 讓農作物陰影落在農田上
    platform.add(field); // 將土壤地塊加入鄉村平台
    for (let row = 0; row < 5; row += 1) { // 在農田中建立五排作物
      const cropRow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.11), cropMaterial); // 建立一排低矮作物
      cropRow.position.set(position[0], islandTop + 0.15, position[1] - 0.7 + row * 0.35); // 將作物列等距排列
      platform.add(cropRow); // 將作物列加入農田
      if (fieldIndex % 2 === 0) { // 在部分農田增加果實點綴
        const cropFruit = new THREE.Mesh(new THREE.SphereGeometry(0.075, 5, 4), new THREE.MeshStandardMaterial({ color: '#e5ad4e', roughness: 0.82, flatShading: true })); // 建立低面數金色果實
        cropFruit.position.set(position[0] - 0.55 + (row % 4) * 0.36, islandTop + 0.26, position[1] - 0.7 + row * 0.35); // 將果實放在作物列間
        platform.add(cropFruit); // 將果實加入作物列
      } // 結束農田果實點綴
    } // 結束農田作物列建立
  }); // 結束鄉村農田建立
  addCottage(platform, -4.2, -2, '#e8d1a7', '#a65e48', 1); // 將西側鄉間住宅移至土路西北側空地
  addCottage(platform, 4.2, 2, '#d4e0bf', '#9c6245', 1); // 將東側鄉間住宅移至土路東南側空地
  addCottage(platform, -2, 4.3, '#e4c6a5', '#687e59', 0.92); // 將南側小農舍移至土路西側空地
  addCottage(platform, 2, -4.3, '#cfb897', '#a64e3e', 1.08); // 將北側穀倉移至土路東側空地
  [[-5.8, -1.5, 0.5], [5.8, 1.5, 0.52], [-1.5, -5.8, 0.5], [1.5, 5.8, 0.5]].forEach((tree) => addTree(platform, tree[0], tree[1], tree[2])); // 在農舍與田地旁疏落種植鄉村樹木
  const windmill = new THREE.Group(); // 建立鄉村風車群組
  windmill.position.set(5.5, islandTop, -2.2); // 將風車安裝在農田邊緣
  const windmillPole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 2.15, 6), new THREE.MeshStandardMaterial({ color: '#e4ddc6', roughness: 0.9, flatShading: true }))); // 建立石白色風車塔柱
  windmillPole.position.y = 1.08; // 將風車塔柱立於地表
  windmill.add(windmillPole); // 將塔柱加入風車
  const windmillHub = new THREE.Group(); // 建立風車葉片轉軸
  windmillHub.position.set(0, 2.02, 0.08); // 將轉軸固定在塔柱頂端
  [-1, 1].forEach((side) => { // 建立風車十字形葉片
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.88, 0.08), new THREE.MeshStandardMaterial({ color: '#f0e5c9', roughness: 0.85, flatShading: true })); // 建立細長風車葉片
    blade.position.y = side * 0.46; // 將葉片分置於轉軸上下兩側
    windmillHub.add(blade); // 將葉片加入轉軸群組
  }); // 結束風車葉片建立
  windmill.add(windmillHub); // 將轉軸加入風車
  platform.add(windmill); // 將風車加入鄉村平台
  windmill.userData.rotor = windmillHub; // 儲存風車轉軸供動畫使用
  windmill.userData.isWindmill = true; // 標記風車群組
  platform.userData.windmill = windmill; // 儲存風車供場景動畫更新
  windmillRotors.push(windmillHub); // 登記風車轉軸供場景持續旋轉
  registerObstacleCircle(platform, 5.5, -2.2, 0.42); // 登記風車塔柱碰撞範圍
  populateWalkers(platform, parkRoute, 3, 0, 1, 28); // 安排少量農夫與居民沿田間道路行走
} // 結束鄉村島嶼建立函式

function addPlatform(center, index) { // 建立單一大型主題浮島
  const platform = new THREE.Group(); // 建立浮島群組
  platform.position.copy(center); // 設定浮島中心位置
  platform.userData.themeIndex = index; // 記錄浮島主題編號
  const platformGeometry = new THREE.BoxGeometry(islandSize, 0.72, islandSize); // 建立加大後厚實的方形平台
  const platformMaterials = [deckSideMaterial, deckSideMaterial, surfaceMaterials[index], deckBottomMaterial, deckSideMaterial, deckSideMaterial]; // 套用主題地表與黃黑斜紋側面
  const deck = addShadow(new THREE.Mesh(platformGeometry, platformMaterials)); // 建立具有安全斜紋側面的浮島底座
  deck.position.y = 0.25; // 將平台側面置於水面上方
  platform.add(deck); // 將底座加入浮島群組
  const edgeTrim = new THREE.MeshStandardMaterial({ color: '#e9e4c9', roughness: 0.75 }); // 建立平台邊緣淺色飾條材質
  const trim = addShadow(new THREE.Mesh(new THREE.BoxGeometry(islandSize + 0.1, 0.1, islandSize + 0.1), edgeTrim)); // 建立平台上緣細飾條
  trim.position.y = 0.64; // 將飾條定位於平台頂面
  platform.add(trim); // 將飾條加入浮島群組
  const surface = new THREE.Mesh(new THREE.BoxGeometry(islandSize - 0.26, 0.06, islandSize - 0.26), surfaceMaterials[index]); // 建立略微內縮的主題地表
  surface.position.y = 0.68; // 將地表表面對齊平台上緣
  surface.receiveShadow = true; // 讓地表承接樹木、建築與人物陰影
  platform.add(surface); // 將主題地表加入浮島群組
  if (index > 0 && index < 4) { // 確認目前平台屬於鋪面城市
    addPavingGrid(platform); // 加入參考圖風格的淡色地磚接縫
  } // 結束城市地磚配置
  pickableSurfaces.push(surface); // 登記地表供滑鼠 Raycaster 點選
  walkableAreas.push({ minX: center.x - islandSize / 2 + playerRadius, maxX: center.x + islandSize / 2 - playerRadius, minZ: center.z - islandSize / 2 + playerRadius, maxZ: center.z + islandSize / 2 - playerRadius }); // 登記浮島安全可行走範圍
  if (index === 0) { // 確認目前建立中央公園島
    addPark(platform); // 配置濃密林木、步道與公園設施
  } else if (index === 1 || index === 2) { // 確認目前建立其中一座住宅城市島
    addCity(platform, index - 1); // 配置多棟現代住宅與城市街道
  } else if (index === 3) { // 確認目前建立科技城島
    addTechCity(platform); // 配置摩天樓、青色光帶與科技街區
  } else { // 處理最後一座鄉村島
    addCountryside(platform); // 配置農田、農舍、風車與鄉間道路
  } // 結束五座浮島主題配置
  scene.add(platform); // 將完整主題浮島加入場景
  return platform; // 回傳主題浮島群組
} // 結束大型主題浮島建立函式

function addBridge(start, end) { // 建立連接平台的木橋與黃色欄杆
  const direction = new THREE.Vector3().subVectors(end, start).normalize(); // 計算橋樑延伸方向
  const bridgeLength = start.distanceTo(end) - islandSize; // 計算兩座平台邊緣之間的橋長
  const bridge = new THREE.Group(); // 建立橋樑群組
  bridge.position.set((start.x + end.x) / 2, 0.53, (start.z + end.z) / 2); // 將橋樑置於兩座平台中間
  bridge.rotation.y = -Math.atan2(direction.z, direction.x); // 將橋面長軸對齊平台連線方向
  const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(bridgeLength + 0.28, 0.24, 1.65), bridgeDeckMaterial)); // 建立簡潔的深灰橋面
  deck.position.y = 0; // 將橋面置於橋樑群組中心
  bridge.add(deck); // 將橋面加入橋樑群組
  pickableSurfaces.push(deck); // 登記橋面供滑鼠 Raycaster 點選
  const bridgeCenterX = (start.x + end.x) / 2; // 計算橋樑中心水平座標
  const bridgeCenterZ = (start.z + end.z) / 2; // 計算橋樑中心深度座標
  const bridgeHalfLength = bridgeLength / 2 + playerRadius + 0.16; // 延伸橋面安全區以順暢銜接平台
  const bridgeHalfWidth = 0.35; // 設定橋欄內側的安全行走半寬
  if (Math.abs(direction.x) > 0.5) { // 判斷目前橋樑沿水平軸延伸
    walkableAreas.push({ minX: bridgeCenterX - bridgeHalfLength, maxX: bridgeCenterX + bridgeHalfLength, minZ: bridgeCenterZ - bridgeHalfWidth, maxZ: bridgeCenterZ + bridgeHalfWidth }); // 登記水平橋面的安全通道
  } else { // 處理沿深度軸延伸的橋樑
    walkableAreas.push({ minX: bridgeCenterX - bridgeHalfWidth, maxX: bridgeCenterX + bridgeHalfWidth, minZ: bridgeCenterZ - bridgeHalfLength, maxZ: bridgeCenterZ + bridgeHalfLength }); // 登記垂直橋面的安全通道
  } // 結束橋面方向判斷
  [-0.78, 0.78].forEach((railZ) => { // 在橋面兩側建立成對欄杆
    const topRail = addShadow(new THREE.Mesh(new THREE.BoxGeometry(bridgeLength + 0.1, 0.1, 0.1), railMaterial)); // 建立細緻的黃色水平扶手
    topRail.position.set(0, 1.05, railZ); // 將扶手抬高至橋面上方
    bridge.add(topRail); // 將扶手加入橋樑群組
    const postCount = Math.max(3, Math.floor(bridgeLength / 1.2)); // 以較寬間距配置黃色欄杆柱
    for (let postIndex = 0; postIndex <= postCount; postIndex += 1) { // 沿扶手等距建立支柱
      const postX = -bridgeLength / 2 + (postIndex * bridgeLength) / postCount; // 計算支柱位置
      const post = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.09), railMaterial)); // 建立纖細的方形黃色欄杆柱
      post.position.set(postX, 0.72, railZ); // 將支柱固定於橋面兩側
      bridge.add(post); // 將欄杆柱加入橋樑群組
    } // 結束欄杆柱建立
  }); // 結束兩側欄杆建立
  scene.add(bridge); // 將完整橋樑加入場景
} // 結束橋樑建立函式

islandCenters.forEach((center, index) => addPlatform(center, index)); // 建立中央與四座周邊浮島
for (let index = 1; index < islandCenters.length; index += 1) { // 逐一連接中央浮島與周邊浮島
  addBridge(islandCenters[0], islandCenters[index]); // 建立通往每座周邊平台的木橋
} // 結束橋樑配置

function createStampMarkers() { // 在五座浮島地面建立橘色集章圓圈
  stampPoints.forEach((stamp) => { // 逐一建立集章地點的地面標記
    const marker = new THREE.Group(); // 建立集章圓圈群組
    marker.position.set(stamp.position.x, islandTop + 0.11, stamp.position.z); // 將標記放在浮島地表上方
    const fillMaterial = new THREE.MeshBasicMaterial({ color: '#f3923f', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }); // 建立橘色半透明圓面材質
    const fill = new THREE.Mesh(new THREE.CircleGeometry(stamp.radius, 36), fillMaterial); // 建立橘色圓形底面
    fill.rotation.x = -Math.PI / 2; // 將圓面轉為水平地面方向
    fill.position.y = 0.003; // 將圓面稍微抬高避免與地面重疊
    marker.add(fill); // 將圓面加入集章標記
    const ringMaterial = new THREE.MeshBasicMaterial({ color: '#ed8734', side: THREE.DoubleSide }); // 建立橘色圓環材質
    const ring = new THREE.Mesh(new THREE.RingGeometry(stamp.radius * 0.78, stamp.radius, 36), ringMaterial); // 建立醒目的橘色圓環
    ring.rotation.x = -Math.PI / 2; // 將圓環轉為水平地面方向
    ring.position.y = 0.009; // 將圓環略微抬高以保持清晰
    marker.add(ring); // 將圓環加入集章標記
    scene.add(marker); // 將集章圓圈加入場景
    stamp.fillMesh = fill; // 儲存圓面供集章後改色
    stamp.ringMesh = ring; // 儲存圓環供集章後改色
  }); // 結束五個地面標記建立
} // 結束集章圓圈建立函式

createStampMarkers(); // 建立五座島嶼的集章圓圈

function isWalkableAt(x, z) { // 確認玩家位置位於平台或橋面安全區
  return walkableAreas.some((area) => x >= area.minX && x <= area.maxX && z >= area.minZ && z <= area.maxZ); // 比對所有可行走區域
} // 結束可行走範圍判斷

function isBlockedAt(x, z) { // 確認玩家位置是否與樹木或建築相撞
  return collisionObstacles.some((obstacle) => { // 逐一檢查場景障礙物
    if (obstacle.type === 'circle') { // 處理樹木、路燈與圓形設施
      const distanceX = x - obstacle.x; // 計算玩家與圓形障礙物的水平距離
      const distanceZ = z - obstacle.z; // 計算玩家與圓形障礙物的深度距離
      const combinedRadius = playerRadius + obstacle.radius; // 計算玩家與障礙物的合併碰撞半徑
      return distanceX * distanceX + distanceZ * distanceZ < combinedRadius * combinedRadius; // 判斷兩個圓形碰撞範圍是否重疊
    } // 結束圓形障礙物檢查
    const closestX = THREE.MathUtils.clamp(x, obstacle.minX, obstacle.maxX); // 取得距離玩家最近的方形障礙物水平點
    const closestZ = THREE.MathUtils.clamp(z, obstacle.minZ, obstacle.maxZ); // 取得距離玩家最近的方形障礙物深度點
    const distanceX = x - closestX; // 計算玩家到方形障礙物的水平距離
    const distanceZ = z - closestZ; // 計算玩家到方形障礙物的深度距離
    return distanceX * distanceX + distanceZ * distanceZ < playerRadius * playerRadius; // 判斷玩家碰撞圓是否碰到建築邊界
  }); // 結束全部障礙物檢查
} // 結束障礙物碰撞判斷

function canPlayerOccupy(x, z) { // 確認玩家能否安全停留於指定座標
  return isWalkableAt(x, z) && !isBlockedAt(x, z); // 同時限制平台邊界與障礙物碰撞
} // 結束玩家位置檢查

function checkStampCollection() { // 檢查玩家是否走進尚未集章的圓圈
  stampPoints.forEach((stamp, index) => { // 逐一檢查所有集章地點
    if (stamp.collected || Math.hypot(player.position.x - stamp.position.x, player.position.z - stamp.position.z) > stamp.radius) { // 略過已完成或仍在圈外的地點
      return; // 繼續檢查其他集章地點
    } // 結束集章距離判斷
    stamp.collected = true; // 標記目前地點已完成集章
    stamp.fillMesh.material.color.set('#56b77a'); // 將地面圓面改為綠色
    stamp.ringMesh.material.color.set('#31995b'); // 將地面圓環改為綠色
    selectedStampIndex = index; // 將已完成地點設為目前說明地點
  }); // 結束所有地點集章檢查
} // 結束集章判斷函式

function getCollisionNormal(x, z, moveX, moveZ) { // 取得碰撞表面的水平外法線
  for (const obstacle of collisionObstacles) { // 逐一尋找與玩家重疊的障礙物
    if (obstacle.type === 'circle') { // 計算圓形障礙物的碰撞法線
      let normalX = x - obstacle.x; // 計算由圓心指向玩家的水平向量
      let normalZ = z - obstacle.z; // 計算由圓心指向玩家的深度向量
      const distance = Math.hypot(normalX, normalZ); // 計算圓心與玩家的距離
      if (distance < playerRadius + obstacle.radius) { // 確認玩家進入圓形障礙物碰撞範圍
        if (distance < 0.0001) { // 處理玩家剛好位於圓心的例外狀況
          normalX = -moveX; // 以移動反方向建立水平外法線
          normalZ = -moveZ; // 以移動反方向建立深度外法線
        } // 結束圓心重疊處理
        const normalLength = Math.hypot(normalX, normalZ) || 1; // 計算法線長度並避免除以零
        return { x: normalX / normalLength, z: normalZ / normalLength }; // 回傳正規化圓形碰撞法線
      } // 結束圓形重疊檢查
      continue; // 繼續檢查其餘障礙物
    } // 結束圓形障礙物法線計算
    const closestX = THREE.MathUtils.clamp(x, obstacle.minX, obstacle.maxX); // 取得距離玩家最近的方形障礙物水平點
    const closestZ = THREE.MathUtils.clamp(z, obstacle.minZ, obstacle.maxZ); // 取得距離玩家最近的方形障礙物深度點
    let normalX = x - closestX; // 計算由方形障礙物指向玩家的水平向量
    let normalZ = z - closestZ; // 計算由方形障礙物指向玩家的深度向量
    let distance = Math.hypot(normalX, normalZ); // 計算玩家到方形障礙物的最近距離
    if (distance < playerRadius) { // 確認玩家進入方形障礙物碰撞範圍
      if (distance < 0.0001) { // 處理玩家中心落在方形障礙物內部的狀況
        const edgeDistances = [{ x: -1, z: 0, distance: x - obstacle.minX }, { x: 1, z: 0, distance: obstacle.maxX - x }, { x: 0, z: -1, distance: z - obstacle.minZ }, { x: 0, z: 1, distance: obstacle.maxZ - z }]; // 計算玩家至四個方形邊界的距離
        const nearestEdge = edgeDistances.sort((first, second) => first.distance - second.distance)[0]; // 找出最近的方形邊界
        normalX = nearestEdge.x; // 設定最近邊界的水平外法線
        normalZ = nearestEdge.z; // 設定最近邊界的深度外法線
        distance = 1; // 標記已成功取得方形邊界法線
      } // 結束方形內部重疊處理
      return { x: normalX / distance, z: normalZ / distance }; // 回傳正規化方形碰撞法線
    } // 結束方形重疊檢查
  } // 結束所有障礙物法線搜尋
  return null; // 回報目前沒有可用碰撞法線
} // 結束碰撞表面法線計算

function movePlayerWithSlide(deltaX, deltaZ) { // 移動玩家並沿著碰撞物邊緣滑行
  const nextX = player.position.x + deltaX; // 計算預定水平座標
  const nextZ = player.position.z + deltaZ; // 計算預定深度座標
  if (canPlayerOccupy(nextX, nextZ)) { // 確認完整移動路徑沒有碰撞
    player.position.x = nextX; // 套用完整水平位移
    player.position.z = nextZ; // 套用完整深度位移
    return Math.abs(deltaX) + Math.abs(deltaZ) > 0.0001; // 回報玩家確實有移動
  } // 結束完整移動檢查
  const normal = getCollisionNormal(nextX, nextZ, deltaX, deltaZ); // 取得障礙物表面的碰撞法線
  if (normal) { // 確認玩家碰撞到樹木或建築
    const intoSurface = deltaX * normal.x + deltaZ * normal.z; // 計算位移朝向障礙物表面的分量
    if (intoSurface < 0) { // 確認本次位移正朝障礙物內部
      const slideX = deltaX - normal.x * intoSurface; // 移除朝向牆面的水平分量
      const slideZ = deltaZ - normal.z * intoSurface; // 移除朝向牆面的深度分量
      if (Math.abs(slideX) + Math.abs(slideZ) > 0.0001 && canPlayerOccupy(player.position.x + slideX, player.position.z + slideZ)) { // 確認沿障礙物切線滑動可行
        player.position.x += slideX; // 套用貼著障礙物的水平滑動
        player.position.z += slideZ; // 套用貼著障礙物的深度滑動
        return true; // 回報玩家已沿碰撞表面滑動
      } // 結束切線滑動檢查
    } // 結束碰撞方向判斷
  } // 結束碰撞法線滑動處理
  const axisMoves = [{ x: deltaX, z: 0 }, { x: 0, z: deltaZ }].filter((move) => Math.abs(move.x) + Math.abs(move.z) > 0.0001).sort((first, second) => Math.abs(second.x) + Math.abs(second.z) - Math.abs(first.x) - Math.abs(first.z)); // 依位移大小排序水平與垂直滑動方向
  for (const move of axisMoves) { // 逐一嘗試沿單一軸向滑動
    const slideX = player.position.x + move.x; // 計算沿邊滑動後的水平座標
    const slideZ = player.position.z + move.z; // 計算沿邊滑動後的深度座標
    if (canPlayerOccupy(slideX, slideZ)) { // 確認單軸滑動不會離開平台或撞到障礙
      player.position.x = slideX; // 套用可行的水平或垂直位移
      player.position.z = slideZ; // 套用可行的深度或水平位移
      return true; // 回報碰撞後已沿邊滑動
    } // 結束單軸滑動檢查
  } // 結束邊緣滑動嘗試
  return false; // 回報玩家被平台邊界或障礙物擋住
} // 結束碰撞滑動移動函式

function getBridgeApproach(islandIndex, centralSide) { // 計算指定連橋在中央島或外島的行走入口
 const islandCenter = islandCenters[islandIndex]; // 取得目標外島的中心座標
 const direction = new THREE.Vector3(islandCenter.x, 0, islandCenter.z).normalize(); // 計算由中央島指向外島的連橋方向
 const approachDistance = 6.25; // 將路徑點放在平台邊緣與橋面交界處
 const approach = centralSide ? direction.multiplyScalar(approachDistance) : islandCenter.clone().addScaledVector(direction, -approachDistance); // 計算連橋中央側或外島側入口
 approach.y = islandTop - 0.02; // 將連橋入口高度對齊角色地面位置
 return approach; // 回傳可行走的連橋入口座標
} // 結束連橋入口計算函式

function queueStampRoute(stamp) { // 為點選的集章地點安排連橋導航路徑
 const currentIslandIndex = islandCenters.reduce((nearestIndex, center, index, centers) => { // 尋找玩家目前最接近的浮島
   const nearestDistance = Math.hypot(player.position.x - centers[nearestIndex].x, player.position.z - centers[nearestIndex].z); // 計算目前最近浮島的距離
   const currentDistance = Math.hypot(player.position.x - center.x, player.position.z - center.z); // 計算目前比較浮島的距離
   return currentDistance < nearestDistance ? index : nearestIndex; // 保留距離玩家最近的浮島索引
 }, 0); // 從中央浮島開始尋找最近位置
 playerWaypoints.length = 0; // 清除上次導航留下的路徑點
 if (currentIslandIndex !== 0 && currentIslandIndex !== stamp.islandIndex) { // 確認玩家需要先從目前外島返回中央島
   if (currentIslandIndex === 4) { // 確認玩家目前位於有農舍的鄉村島
     playerWaypoints.push(new THREE.Vector3(-2.5, islandTop - 0.02, islandCenters[4].z - 2.2)); // 從農舍西側繞行至鄉村南側道路
     playerWaypoints.push(new THREE.Vector3(-2.5, islandTop - 0.02, islandCenters[4].z - 6)); // 沿農舍西側前往鄉村連橋入口
   } // 結束鄉村離島繞行路徑
   playerWaypoints.push(getBridgeApproach(currentIslandIndex, false)); // 安排目前外島的連橋入口
   playerWaypoints.push(new THREE.Vector3(0, islandTop - 0.02, 0)); // 經由中央公園交叉路返回樞紐
 } // 結束返回中央島路徑
 if (stamp.islandIndex !== 0 && currentIslandIndex !== stamp.islandIndex) { // 確認目標位於其他外島
   playerWaypoints.push(getBridgeApproach(stamp.islandIndex, true)); // 前往目標連橋在中央島上的入口
   playerWaypoints.push(getBridgeApproach(stamp.islandIndex, false)); // 沿連橋抵達目標外島
 } // 結束前往目標外島的連橋路徑
 if (stamp.islandIndex === 4) { // 確認目標為鄉村集章點
   playerWaypoints.push(new THREE.Vector3(-2.5, islandTop - 0.02, islandCenters[4].z - 6)); // 從連橋落點繞過北側農舍與東側樹木
 } // 結束鄉村農舍繞行路徑
 playerDestination.copy(stamp.position); // 設定最後集章地點為導航終點
 hasPlayerDestination = true; // 啟動角色沿路徑自動行走
} // 結束集章導航路徑安排函式

function setPlayerDestination(screenX, screenY, canvasWidth, canvasHeight) { // 以 Raycaster 將畫布點擊轉為地面目的地
  groundPointer.set((screenX / canvasWidth) * 2 - 1, -(screenY / canvasHeight) * 2 + 1); // 將滑鼠座標轉換成標準化裝置座標
  camera.updateMatrixWorld(true); // 更新攝影機世界矩陣以取得正確射線
  scene.updateMatrixWorld(true); // 更新場景世界矩陣以取得正確地面位置
  groundRaycaster.setFromCamera(groundPointer, camera); // 從攝影機穿過滑鼠位置建立射線
  const intersections = groundRaycaster.intersectObjects(pickableSurfaces, false); // 只檢查平台與橋面的可點選表面
  const groundHit = intersections.find((intersection) => isWalkableAt(intersection.point.x, intersection.point.z) && !isBlockedAt(intersection.point.x, intersection.point.z)); // 找出可行走且沒有障礙的最近地面
  if (!groundHit) { // 確認射線沒有命中可行走地面
    return false; // 忽略水面或障礙物上的點擊
  } // 結束可行走地面檢查
  playerWaypoints.length = 0; // 點選一般地面時清除集章專用路徑
  playerDestination.set(groundHit.point.x, islandTop - 0.02, groundHit.point.z); // 設定玩家地面移動目標
  hasPlayerDestination = true; // 啟用滑鼠點擊目的地移動
  return true; // 回報成功設定行走目的地
} // 結束滑鼠地面目的地設定

function updatePlayerMovement(p, delta) { // 依方向鍵或滑鼠目標更新玩家移動
  const forwardPressed = p.keyIsDown(p.UP_ARROW) || p.keyIsDown(87); // 讀取向前方向鍵或 W 鍵
  const backwardPressed = p.keyIsDown(p.DOWN_ARROW) || p.keyIsDown(83); // 讀取向後方向鍵或 S 鍵
  const leftPressed = p.keyIsDown(p.LEFT_ARROW) || p.keyIsDown(65); // 讀取向左方向鍵或 A 鍵
  const rightPressed = p.keyIsDown(p.RIGHT_ARROW) || p.keyIsDown(68); // 讀取向右方向鍵或 D 鍵
  const verticalInput = Number(forwardPressed) - Number(backwardPressed); // 計算相對攝影機前後輸入
  const horizontalInput = Number(rightPressed) - Number(leftPressed); // 計算相對攝影機左右輸入
  const direction = new THREE.Vector3(); // 建立相對螢幕方向的水平移動向量
  if (verticalInput || horizontalInput) { // 確認目前有方向鍵輸入
    hasPlayerDestination = false; // 手動操作時取消滑鼠行走目標
    playerWaypoints.length = 0; // 手動操作時清除集章專用路徑
    const forwardX = -Math.sin(cameraTheta); // 換算攝影機螢幕前方的世界 X 軸方向
    const forwardZ = -Math.cos(cameraTheta); // 換算攝影機螢幕前方的世界 Z 軸方向
    const rightX = Math.cos(cameraTheta); // 換算攝影機螢幕右方的世界 X 軸方向
    const rightZ = -Math.sin(cameraTheta); // 換算攝影機螢幕右方的世界 Z 軸方向
    direction.set(forwardX * verticalInput + rightX * horizontalInput, 0, forwardZ * verticalInput + rightZ * horizontalInput).normalize(); // 依斜俯視角將方向鍵轉換為世界移動方向
    player.rotation.y = Math.atan2(direction.x, direction.z); // 讓角色面向移動方向
    player.userData.isWalking = movePlayerWithSlide(direction.x * 4.1 * delta, direction.z * 4.1 * delta); // 以碰撞滑動方式執行手動移動
    return; // 結束方向鍵移動更新
  } // 結束方向鍵輸入處理
  if (!hasPlayerDestination) { // 確認目前沒有滑鼠地面移動目標
    player.userData.isWalking = false; // 停止角色手腳擺動
    return; // 結束本影格玩家更新
  } // 結束地面目的地檢查
  const activeDestination = playerWaypoints[0] || playerDestination; // 依序選取連橋路徑點或最終目的地
  direction.set(activeDestination.x - player.position.x, 0, activeDestination.z - player.position.z); // 計算玩家至目前路徑點的方向
  const remainingDistance = direction.length(); // 計算玩家至目的地的剩餘距離
  if (remainingDistance < 0.22) { // 確認玩家已抵達地面目的地
    if (playerWaypoints.length > 0) { // 確認仍有尚未走完的連橋路徑點
      playerWaypoints.shift(); // 前往下一個連橋或繞行路徑點
      player.userData.isWalking = false; // 在路徑點短暫停步
      return; // 等待下一影格開始移向下一個路徑點
    } // 結束中間路徑點處理
    hasPlayerDestination = false; // 清除已抵達的目的地
    player.userData.isWalking = false; // 停止角色手腳擺動
    return; // 結束抵達目的地處理
  } // 結束目的地距離判斷
  direction.normalize(); // 將目的地方向正規化
  player.rotation.y = Math.atan2(direction.x, direction.z); // 讓角色面向點擊目的地
  const step = Math.min(4.1 * delta, remainingDistance); // 限制單影格步距避免超過目的地
  player.userData.isWalking = movePlayerWithSlide(direction.x * step, direction.z * step); // 沿著可行走地面朝點擊位置移動
} // 結束玩家移動更新函式

function updateCamera() { // 依照目前角度與距離更新正交攝影機
  const horizontalDistance = cameraDistance * Math.cos(cameraPhi); // 計算攝影機水平距離
  camera.position.set( // 設定攝影機在場景中的位置
    cameraTarget.x + horizontalDistance * Math.sin(cameraTheta), // 設定攝影機水平 X 座標
    cameraTarget.y + cameraDistance * Math.sin(cameraPhi), // 設定攝影機高度
    cameraTarget.z + horizontalDistance * Math.cos(cameraTheta) // 設定攝影機水平 Z 座標
  ); // 結束攝影機位置設定
  camera.lookAt(cameraTarget); // 讓攝影機朝向場景中央
  camera.updateProjectionMatrix(); // 更新攝影機投影矩陣
} // 結束攝影機更新函式

function zoomCamera(zoomChange) { // 使用正交攝影機縮放值調整場景大小
  camera.zoom = THREE.MathUtils.clamp(camera.zoom + zoomChange, 0.65, 2.25); // 限制攝影機縮放比例
  camera.updateProjectionMatrix(); // 套用正交攝影機縮放比例
} // 結束攝影機縮放函式

function resizeScene() { // 依視窗尺寸調整場景投影與畫布
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1); // 計算視窗寬高比
  const halfWidth = aspect < 0.9 ? 25.5 : 25.5 * aspect; // 依裝置方向完整容納浮島並留出水面留白
  const halfHeight = halfWidth / aspect; // 依寬高比計算正交攝影機半高
  camera.left = -halfWidth; // 設定攝影機左側視錐
  camera.right = halfWidth; // 設定攝影機右側視錐
  camera.top = halfHeight; // 設定攝影機上側視錐
  camera.bottom = -halfHeight; // 設定攝影機下側視錐
  camera.updateProjectionMatrix(); // 套用新的攝影機視錐
  renderer.setSize(window.innerWidth, window.innerHeight); // 重新調整 Three.js 畫布尺寸
} // 結束場景尺寸更新函式

function setNightMode(enabled) { // 切換場景的日夜光線與色彩
  nightMode = enabled; // 更新日夜模式狀態
  scene.background.set(nightMode ? '#183847' : '#8ccbd0'); // 切換場景背景色
  scene.fog.color.set(nightMode ? '#183847' : '#8ccbd0'); // 同步切換遠景霧色
  waterMaterial.color.set(nightMode ? '#28677a' : '#78bdc5'); // 切換水面深淺色調
  hemisphereLight.intensity = nightMode ? 0.76 : 2.15; // 調整夜間環境光強度
  keyLight.intensity = nightMode ? 1.05 : 3.2; // 調整夜間主光源強度
  lampBulbs.forEach((material) => { // 逐一調整路燈燈泡發光材質
    material.emissiveIntensity = nightMode ? 2.8 : 0.18; // 設定燈泡夜間亮度
    material.color.set(nightMode ? '#ffe4a0' : '#fff2bd'); // 設定燈泡日夜顏色
  }); // 結束燈泡亮度調整
} // 結束日夜模式切換函式

player = makeChibi({ shirtColor: '#db705c', hairColor: '#453128', backpack: true }); // 建立可由使用者控制的主角
player.name = '玩家角色'; // 設定玩家角色名稱
player.scale.setScalar(0.84); // 設定主角在場景中的大小
player.position.set(0.55, islandTop - 0.02, 0.55); // 將主角放在中央公園交叉步道
player.userData.manualControl = true; // 設定主角位置由 p5 操作迴圈控制
player.userData.isWalking = false; // 設定主角初始為站立狀態
scene.add(player); // 將主角加入 Three.js 場景
cameraFollowTarget.set(player.position.x, player.position.y + 1.05, player.position.z); // 設定攝影機初始跟隨目標
cameraTarget.copy(cameraFollowTarget); // 將攝影機初始注視點對準主角
window.playerCharacter = player; // 提供外部程式存取玩家角色
updateCamera(); // 設定場景初始右上方斜俯視角度
resizeScene(); // 套用初始視窗尺寸
window.addEventListener('resize', resizeScene); // 在視窗變更時同步更新 3D 畫面

new window.p5((p) => { // 建立 p5.js 介面與互動實例
  let canvas; // 儲存 p5 介面畫布參照
  let dragging = false; // 記錄是否正在拖曳旋轉場景
  let lastPointerX = 0; // 記錄上次拖曳的水平座標
  let lastPointerY = 0; // 記錄上次拖曳的垂直座標
  let controlButtons = []; // 儲存操作按鈕位置供點擊判斷
  let uiRegions = []; // 儲存介面區域以避免點選面板時誤設目的地
  let zoomInButton = null; // 儲存放大按鈕的位置
  let zoomOutButton = null; // 儲存縮小按鈕的位置
  let addCharacterButton = null; // 儲存開啟新增角色選單的按鈕位置
  let isPointerOnControl = false; // 記錄指標是否位於操作按鈕上
  p.setup = () => { // 設定 p5 介面畫布
    canvas = p.createCanvas(window.innerWidth, window.innerHeight); // 建立覆蓋全螢幕的透明畫布
    canvas.elt.setAttribute('aria-label', '浮島公園場景操作介面'); // 為操作畫布提供無障礙名稱
    canvas.elt.style.background = 'transparent'; // 設定操作畫布背景透明
    p.pixelDensity(1); // 限制介面像素密度以降低繪製成本
    p.textFont('Noto Sans TC, sans-serif'); // 設定介面使用繁體中文字型
    p.textAlign(p.LEFT, p.CENTER); // 設定文字預設對齊方式
    p.noStroke(); // 關閉預設圖形外框
    p.frameRate(60); // 將 p5 設為輸入、動畫與 3D 繪製的主迴圈
  }; // 結束 p5 畫布設定
  p.windowResized = () => { // 讓 p5 介面隨視窗尺寸更新
    p.resizeCanvas(window.innerWidth, window.innerHeight); // 調整 p5 覆蓋畫布大小
  }; // 結束 p5 畫布尺寸更新
  p.draw = () => { // 繪製操作面板與輔助資訊
    const delta = Math.min((p.deltaTime / 1000) || 0, 0.05); // 取得並限制本影格時間差
    const elapsed = p.millis() / 1000; // 取得 p5 主迴圈累積秒數
    updatePlayerMovement(p, delta); // 依方向鍵或滑鼠目的地更新玩家
    checkStampCollection(); // 檢查玩家是否抵達任何集章地點
    walkers.forEach((character) => animateWalk(character, elapsed)); // 更新島上居民行走動畫
    animateWalk(player, elapsed); // 更新玩家手腳擺動動畫
    windmillRotors.forEach((rotor) => { rotor.rotation.z += delta * 0.8; }); // 更新鄉村風車旋轉
    cameraFollowTarget.set(player.position.x, player.position.y + 1.05, player.position.z); // 將攝影機追蹤目標設為玩家位置
    cameraTarget.lerp(cameraFollowTarget, 1 - Math.exp(-delta * 5.5)); // 平滑插值攝影機注視位置
    if (autoRotate) { // 確認是否啟用攝影機自動旋轉
      cameraTheta += delta * 0.16; // 緩慢調整攝影機水平方位
    } // 結束攝影機自動旋轉更新
    updateCamera(); // 套用攝影機跟隨與旋轉結果
    p.clear(); // 清除畫布並保留透明背景
    drawInterface(); // 繪製標題、控制按鈕與提示資訊
    renderer.render(scene, camera); // 由 p5 主迴圈呼叫 Three.js 繪製場景
  }; // 結束 p5 畫面繪製
  p.keyPressed = () => { // 攔截方向鍵以控制場景角色
    if ([p.UP_ARROW, p.DOWN_ARROW, p.LEFT_ARROW, p.RIGHT_ARROW].includes(p.keyCode)) { // 確認按下方向鍵
      return false; // 阻止方向鍵捲動瀏覽器頁面
    } // 結束方向鍵輸入檢查
    return true; // 保留其他按鍵的瀏覽器預設行為
  }; // 結束按鍵按下處理
  function drawPanel(x, y, width, height, radius = 18) { // 繪製半透明圓角玻璃面板
    p.push(); // 儲存 p5 繪圖狀態
    p.drawingContext.shadowColor = 'rgba(23, 62, 68, 0.13)'; // 設定面板柔和投影色
    p.drawingContext.shadowBlur = 14; // 設定輕柔的面板投影模糊範圍
    p.drawingContext.shadowOffsetY = 4; // 設定細緻的面板投影垂直位移
    p.fill(255, 255, 255, 224); // 設定半透明白色面板
    p.rect(x, y, width, height, radius); // 繪製圓角玻璃面板
    p.drawingContext.shadowColor = 'transparent'; // 清除後續內容的投影色
    p.pop(); // 還原 p5 繪圖狀態
  } // 結束半透明面板繪製
  function button(x, y, width, label, active = false) { // 繪製單一可操作按鈕
    p.push(); // 儲存 p5 繪圖狀態
    p.fill(active ? '#eaf5e9' : '#f5f8f6'); // 依按鈕狀態設定底色
    p.stroke(active ? '#b7d8bd' : '#e5ece8'); // 依按鈕狀態設定邊框
    p.strokeWeight(1); // 設定按鈕邊框粗細
    p.rect(x, y, width, 42, 13); // 繪製圓角操作按鈕
    p.noStroke(); // 隱藏標籤文字外框
    p.fill(active ? '#306e51' : '#496067'); // 設定按鈕標籤文字色
    p.textAlign(p.CENTER, p.CENTER); // 將按鈕文字置中
    p.textSize(width < 52 ? 22 : 12); // 依按鈕尺寸設定標籤文字大小
    p.text(label, x + width / 2, y + 21); // 繪製按鈕標籤
    p.pop(); // 還原 p5 繪圖狀態
  } // 結束按鈕繪製函式
  function rectanglesOverlap(first, second) { // 判斷兩個介面矩形是否互相遮擋
    return first.x < second.x + second.width && first.x + first.width > second.x && first.y < second.y + second.height && first.y + first.height > second.y; // 使用軸對齊矩形範圍判斷重疊
  } // 結束矩形重疊判斷函式
  function drawStampLabels() { // 將集章地點轉為可點擊的 p5 白色膠囊標籤
    camera.updateMatrixWorld(true); // 更新攝影機矩陣以取得正確的畫面投影
    const placedLabels = []; // 記錄本影格已繪製的標籤範圍
    stampPoints.forEach((stamp) => { // 逐一投影並繪製集章標籤
      const projected = stamp.screenPosition.copy(stamp.position).setY(islandTop + 0.11).project(camera); // 將集章地點轉換為畫布座標
      const anchorX = (projected.x * 0.5 + 0.5) * p.width; // 計算集章圓圈的畫面水平座標
      const anchorY = (-projected.y * 0.5 + 0.5) * p.height; // 計算集章圓圈的畫面垂直座標
      if (projected.z < -1 || projected.z > 1 || anchorX < 8 || anchorX > p.width - 8 || anchorY < 8 || anchorY > p.height - 8) { // 略過目前攝影機看不到的集章點
        stamp.labelBounds = null; // 清除畫面外標籤的點擊範圍
        return; // 繼續處理其他集章點
      } // 結束畫面可見範圍檢查
      const labelWidth = 148; // 設定白色地點膠囊標籤寬度
      const labelHeight = 34; // 設定白色地點膠囊標籤高度
      const candidates = [{ x: anchorX, y: anchorY - 37 }, { x: anchorX - 78, y: anchorY - 34 }, { x: anchorX + 78, y: anchorY - 34 }, { x: anchorX, y: anchorY - 68 }, { x: anchorX - 78, y: anchorY - 66 }, { x: anchorX + 78, y: anchorY - 66 }, { x: anchorX, y: anchorY - 100 }]; // 依序嘗試集章圓圈上方的標籤位置
      const labelCenter = candidates.find((candidate) => { // 找出不遮擋介面與其他標籤的候選位置
        const bounds = { x: candidate.x - labelWidth / 2, y: candidate.y - labelHeight / 2, width: labelWidth, height: labelHeight }; // 計算候選標籤範圍
        const insideCanvas = bounds.x >= 4 && bounds.x + bounds.width <= p.width - 4 && bounds.y >= 4 && bounds.y + bounds.height <= p.height - 4; // 確認標籤完整位於畫布內
        const overlapsInterface = uiRegions.some((region) => rectanglesOverlap(bounds, region)); // 確認標籤不會遮住任何操作面板
        const overlapsLabel = placedLabels.some((placed) => rectanglesOverlap(bounds, placed)); // 確認標籤不會與其他集章標籤重疊
        return insideCanvas && !overlapsInterface && !overlapsLabel; // 僅接受不遮擋畫面的候選位置
      }); // 結束集章標籤位置挑選
      if (!labelCenter) { // 確認目前畫面沒有合適的標籤顯示位置
        stamp.labelBounds = null; // 清除暫時無法顯示標籤的點擊範圍
        return; // 繼續處理其他集章點
      } // 結束候選標籤檢查
      const bounds = { x: labelCenter.x - labelWidth / 2, y: labelCenter.y - labelHeight / 2, width: labelWidth, height: labelHeight }; // 計算最終膠囊標籤的畫面範圍
      stamp.labelBounds = bounds; // 儲存標籤範圍供滑鼠點擊判斷
      placedLabels.push(bounds); // 保留範圍避免後續標籤互相遮擋
      p.push(); // 儲存集章標籤繪圖狀態
      p.stroke(stamp.collected ? '#48a66a' : '#e98b39'); // 設定標籤連接線顏色
      p.strokeWeight(1.5); // 設定標籤連接線粗細
      p.line(anchorX, anchorY - 5, labelCenter.x, bounds.y + bounds.height); // 將標籤連接至地面集章圓圈
      p.drawingContext.shadowColor = 'rgba(23, 62, 68, 0.18)'; // 設定白色膠囊標籤的柔和陰影
      p.drawingContext.shadowBlur = 10; // 設定標籤陰影模糊範圍
      p.drawingContext.shadowOffsetY = 3; // 設定標籤陰影垂直位移
      p.fill(255, 255, 255, 128); // 將浮島標籤白色底設為百分之五十透明
      p.noStroke(); // 關閉膠囊標籤外框
      p.rect(bounds.x, bounds.y, bounds.width, bounds.height, labelHeight / 2); // 繪製白色膠囊形標籤
      p.drawingContext.shadowColor = 'transparent'; // 清除後續文字的陰影
      p.fill(stamp.collected ? '#58a875' : '#ed7d3d'); // 設定橘色或完成狀態的圓形編號底
      p.circle(bounds.x + 19, labelCenter.y, 26); // 繪製參考圖風格的編號圓章
      p.fill('#ffffff'); // 設定圓章編號文字顏色
      p.textAlign(p.CENTER, p.CENTER); // 將編號置於圓章中心
      p.textStyle(p.BOLD); // 加粗圓章編號
      p.textSize(10); // 設定圓章編號大小
      p.text(stamp.collected ? '✓' : stamp.code, bounds.x + 19, labelCenter.y); // 顯示集章編號或完成勾號
      p.fill('#3f5051'); // 設定地點名稱文字顏色
      p.textAlign(p.LEFT, p.CENTER); // 將地點名稱靠左排列
      p.textSize(11); // 設定地點名稱字級
      p.text(stamp.name, bounds.x + 39, labelCenter.y); // 顯示集章地點名稱
      p.pop(); // 還原集章標籤繪圖狀態
    }); // 結束集章標籤繪製
  } // 結束 p5 集章標籤繪製函式
  function drawCharacterNames() { // 將新增角色名稱投影到畫面上
    camera.updateMatrixWorld(true); // 更新攝影機矩陣以取得正確的人物投影
    createdCharacters.forEach((character) => { // 逐一繪製新增角色的姓名標籤
      const projected = character.position.clone().setY(character.position.y + 2.35).project(camera); // 將姓名位置投影到畫布
      const x = (projected.x * 0.5 + 0.5) * p.width; // 計算姓名標籤水平座標
      const y = (-projected.y * 0.5 + 0.5) * p.height; // 計算姓名標籤垂直座標
      if (projected.z < -1 || projected.z > 1 || x < 8 || x > p.width - 8 || y < 8 || y > p.height - 8) { // 略過目前攝影機看不到的角色
        return; // 繼續繪製其他角色名稱
      } // 結束姓名標籤可見範圍檢查
      const name = character.userData.displayName; // 取得角色自訂名稱
      p.push(); // 儲存姓名標籤繪圖狀態
      p.textAlign(p.CENTER, p.CENTER); // 將姓名置中
      p.textSize(9); // 設定姓名標籤字級
      const labelWidth = Math.max(48, p.textWidth(name) + 18); // 依名稱長度計算膠囊寬度
      p.fill(35, 51, 54, 232); // 設定高對比度深色姓名標籤底
      p.rect(x - labelWidth / 2, y - 10, labelWidth, 20, 10); // 繪製浮動姓名膠囊
      p.fill('#ffffff'); // 設定姓名文字顏色
      p.text(name, x, y); // 顯示角色名稱
      p.pop(); // 還原姓名標籤繪圖狀態
    }); // 結束新增角色姓名標籤繪製
  } // 結束角色姓名標籤函式
  function drawInterface() { // 繪製整體 p5 操作介面
    const margin = 24; // 設定介面與視窗邊緣的間距
    const narrow = p.width < 700; // 判斷目前是否為窄螢幕版面
    const stackControls = p.width < 610; // 判斷控制按鈕是否需要移至標題面板下方
    const titleWidth = Math.min(narrow ? 220 : 260, p.width - margin * 2); // 計算精簡標題面板在不同螢幕的寬度
    const titleHeight = 82; // 精簡標題與集章進度區的高度
    drawPanel(margin, margin, titleWidth, titleHeight, 18); // 繪製左上角標題與集章進度面板
    p.push(); // 儲存標題區的繪圖狀態
    p.fill('#f0bb42'); // 設定品牌圖示底色
    p.circle(margin + 24, margin + 24, 30); // 繪製品牌圓形圖示底
    p.fill('#fff8df'); // 設定品牌圖示中心色
    p.circle(margin + 24, margin + 24, 12); // 繪製品牌圖示中心圓
    p.fill('#294c4d'); // 設定品牌圖示標記色
    p.circle(margin + 24, margin + 24, 5); // 繪製品牌圖示中心點
    p.textAlign(p.LEFT, p.CENTER); // 將標題文字設為靠左對齊
    p.fill('#183c42'); // 設定主標題文字色
    p.textStyle(p.BOLD); // 設定主標題文字粗細
    p.textSize(15); // 設定主標題字級
    p.text('浮島公園', margin + 47, margin + 23); // 繪製場景主標題
    p.textStyle(p.NORMAL); // 還原標題文字粗細
    p.fill('#71878a'); // 設定副標題文字色
    p.textSize(8); // 設定副標題字級
    p.text('FLOATING ISLANDS  /  01', margin + 48, margin + 43); // 繪製英文場景副標題
    addCharacterButton = { x: margin + titleWidth - 42, y: margin + 8, width: 34, label: '+' }; // 設定新增角色按鈕位置
    p.fill('#e87e3d'); // 設定新增角色按鈕的橘色底
    p.circle(addCharacterButton.x + 17, addCharacterButton.y + 17, 28); // 繪製圓形新增角色按鈕
    p.fill('#ffffff'); // 設定加號符號顏色
    p.textAlign(p.CENTER, p.CENTER); // 將加號置中
    p.textStyle(p.BOLD); // 加粗加號
    p.textSize(21); // 設定加號字級
    p.text('+', addCharacterButton.x + 17, addCharacterButton.y + 16); // 顯示新增角色符號
    p.textStyle(p.NORMAL); // 還原文字粗細
    p.textAlign(p.LEFT, p.CENTER); // 還原標題與進度文字靠左對齊
    const collectedCount = stampPoints.filter((stamp) => stamp.collected).length; // 計算目前已完成的集章數量
    const allStampsCollected = collectedCount === stampPoints.length; // 判斷五座浮島是否已全部集章
    p.fill(allStampsCollected ? '#368d57' : '#71878a'); // 設定集章進度文字顏色
    p.textSize(9); // 設定集章進度文字大小
    p.text(allStampsCollected ? '全部集滿！巡島完成' : `集章 ${collectedCount} / ${stampPoints.length}`, margin + 48, margin + 66); // 顯示集章數量或全部完成訊息
    if (!allStampsCollected) { // 確認仍有尚未完成的集章地點
      const progressX = margin + 120; // 設定集章進度條水平座標
      const progressY = margin + 62; // 設定集章進度條垂直座標
      const progressWidth = Math.max(30, titleWidth - 135); // 依面板寬度計算進度條長度
      p.noStroke(); // 關閉進度條外框
      p.fill('#e7eee9'); // 設定進度條底色
      p.rect(progressX, progressY, progressWidth, 8, 4); // 繪製集章進度條底層
      p.fill('#e9a14a'); // 設定橘色集章進度
      p.rect(progressX, progressY, progressWidth * collectedCount / stampPoints.length, 8, 4); // 依已集章比例填滿進度條
    } // 結束集章進度條繪製
    p.pop(); // 還原標題區繪圖狀態
    const buttonY = stackControls ? margin + titleHeight + 14 : margin + 22; // 依畫面寬度安排控制列位置
    const buttonWidth = narrow ? (stackControls ? Math.max(84, (p.width - margin * 2 - 20) / 3) : 84) : 116; // 依窄螢幕寬度縮放按鈕
    const buttonGap = 8; // 設定按鈕之間的間距
    const controlWidth = buttonWidth * 3 + buttonGap * 2; // 計算整列控制按鈕寬度
    const buttonStartX = stackControls ? margin : p.width - margin - controlWidth - 20; // 依畫面寬度安排控制列水平位置
    const nightButton = { x: buttonStartX, y: buttonY, width: buttonWidth, label: nightMode ? '☼  日間模式' : '☾  夜間模式' }; // 設定日夜切換按鈕位置與文字
    const rotateButton = { x: buttonStartX + buttonWidth + buttonGap, y: buttonY, width: buttonWidth, label: autoRotate ? '旋轉：開啟' : '旋轉：關閉' }; // 設定自動旋轉按鈕位置與文字
    const resetButton = { x: buttonStartX + (buttonWidth + buttonGap) * 2, y: buttonY, width: buttonWidth, label: '重置視角' }; // 設定視角重置按鈕位置與文字
    controlButtons = [nightButton, rotateButton, resetButton, addCharacterButton]; // 儲存操作與新增角色按鈕位置
    drawPanel(buttonStartX - 10, buttonY - 10, controlWidth + 20, 62, 17); // 繪製控制按鈕底板
    button(nightButton.x, nightButton.y, nightButton.width, nightButton.label, nightMode); // 繪製日夜切換按鈕
    button(rotateButton.x, rotateButton.y, rotateButton.width, rotateButton.label, autoRotate); // 繪製自動旋轉按鈕
    button(resetButton.x, resetButton.y, resetButton.width, resetButton.label, false); // 繪製重置視角按鈕
    const zoomX = p.width - margin - 42; // 設定縮放控制列的水平位置
    const zoomY = p.height / 2 - 42; // 設定縮放控制列的垂直位置
    zoomInButton = { x: zoomX, y: zoomY, width: 42, label: '+' }; // 設定放大按鈕位置與文字
    zoomOutButton = { x: zoomX, y: zoomY + 48, width: 42, label: '−' }; // 設定縮小按鈕位置與文字
    controlButtons = [nightButton, rotateButton, resetButton, addCharacterButton, zoomInButton, zoomOutButton]; // 儲存全部操作按鈕位置供點擊判斷
    const infoWidth = Math.min(248, p.width - margin * 2); // 依畫面寬度計算精簡地點說明面板寬度
    const infoHeight = 82; // 預留地點說明與場景資訊的精簡面板高度
    const infoY = p.height - infoHeight - margin; // 計算地點說明面板的垂直位置
    uiRegions = [{ x: margin, y: margin, width: titleWidth, height: titleHeight }, { x: buttonStartX - 10, y: buttonY - 10, width: controlWidth + 20, height: 62 }, { x: zoomX - 8, y: zoomY - 26, width: 58, height: 124 }, { x: margin, y: infoY, width: infoWidth, height: infoHeight }, { x: p.width - 71, y: p.height - 72, width: 48, height: 48 }]; // 記錄所有非場景操作介面的範圍
    drawPanel(zoomX - 8, zoomY - 26, 58, 124, 17); // 繪製縮放按鈕玻璃底板
    p.push(); // 儲存縮放標題的繪圖狀態
    p.fill('#71878a'); // 設定縮放標題文字色
    p.textAlign(p.CENTER, p.CENTER); // 將縮放標題置中
    p.textSize(10); // 設定縮放標題字級
    p.text('縮放', zoomX + 21, zoomY - 13); // 顯示縮放控制標題
    p.pop(); // 還原縮放標題繪圖狀態
    button(zoomInButton.x, zoomInButton.y, zoomInButton.width, zoomInButton.label); // 繪製放大按鈕
    button(zoomOutButton.x, zoomOutButton.y, zoomOutButton.width, zoomOutButton.label); // 繪製縮小按鈕
    drawPanel(margin, infoY, infoWidth, infoHeight, 17); // 繪製左下角場景資訊與地點說明面板
    p.push(); // 儲存場景資訊區繪圖狀態
    p.textAlign(p.LEFT, p.CENTER); // 將場景資訊設為靠左對齊
    p.fill('#4d9977'); // 設定狀態指示點顏色
    p.circle(margin + 19, infoY + 19, 7); // 繪製場景運作狀態指示點
    p.fill('#345158'); // 設定場景資訊文字色
    p.textSize(10); // 設定場景資訊字級
    p.text('05 座浮島', margin + 32, infoY + 19); // 顯示浮島數量
    p.fill('#9aacaa'); // 設定資訊分隔線顏色
    p.text('·', margin + 103, infoY + 19); // 繪製資訊分隔點
    p.fill('#345158'); // 設定橋樑資訊文字色
    p.text('04 座連橋', margin + 119, infoY + 19); // 顯示連橋數量
    p.fill('#849795'); // 設定操作提示文字色
    p.textSize(9); // 設定操作提示字級
    p.text('方向鍵移動  ·  點地前往  ·  滾輪縮放', margin + 18, infoY + 39); // 顯示角色與場景操作提示
    const selectedStamp = selectedStampIndex === null ? null : stampPoints[selectedStampIndex]; // 取得目前選取或完成集章的地點
    const locationDescription = selectedStamp ? `${selectedStamp.name}：${selectedStamp.description}${selectedStamp.collected ? '（已集章）' : ''}` : '點擊上方白色標籤，前往收集五座島嶼印章。'; // 組合目前地點說明或集章操作提示
    p.fill(selectedStamp && selectedStamp.collected ? '#368d57' : '#526b6e'); // 依集章狀態設定地點說明顏色
    p.textSize(8); // 設定地點說明字級
    p.text(locationDescription, margin + 18, infoY + 61, infoWidth - 32, 24); // 在左下方面板顯示地點說明
    p.pop(); // 還原場景資訊區繪圖狀態
    p.push(); // 儲存右下角指南針繪圖狀態
    p.fill(255, 255, 255, 190); // 設定指南針底色
    p.circle(p.width - 47, p.height - 48, 48); // 繪製指南針背景圓
    p.fill('#567a78'); // 設定指南針方向標記色
    p.triangle(p.width - 47, p.height - 64, p.width - 53, p.height - 43, p.width - 41, p.height - 43); // 繪製指南針指北箭頭
    p.fill('#758d8c'); // 設定指南針文字色
    p.textAlign(p.CENTER, p.CENTER); // 將指南針文字置中
    p.textSize(8); // 設定指南針文字大小
    p.text('N', p.width - 47, p.height - 33); // 標示指南針北方
    p.pop(); // 還原指南針繪圖狀態
    drawStampLabels(); // 繪製避開操作面板的白色集章膠囊標籤
    drawCharacterNames(); // 顯示使用者新增角色的姓名標籤
  } // 結束整體介面繪製
  p.mousePressed = () => { // 處理畫布點擊與拖曳起始
    const clickedStamp = stampPoints.find((stamp) => stamp.labelBounds && p.mouseX >= stamp.labelBounds.x && p.mouseX <= stamp.labelBounds.x + stamp.labelBounds.width && p.mouseY >= stamp.labelBounds.y && p.mouseY <= stamp.labelBounds.y + stamp.labelBounds.height); // 判斷是否點擊集章膠囊標籤
    if (clickedStamp) { // 確認使用者選取集章地點標籤
      selectedStampIndex = stampPoints.indexOf(clickedStamp); // 設定左下方顯示的地點說明
      queueStampRoute(clickedStamp); // 安排經由連橋與必要繞行點的自動行走路徑
      dragging = false; // 避免點擊標籤時旋轉攝影機
      return false; // 結束標籤點擊並阻止場景點地處理
    } // 結束標籤點擊處理
    isPointerOnControl = controlButtons.some((item) => p.mouseX >= item.x && p.mouseX <= item.x + item.width && p.mouseY >= item.y && p.mouseY <= item.y + 42); // 判斷是否點擊控制按鈕
    const isPointerOnHud = uiRegions.some((region) => p.mouseX >= region.x && p.mouseX <= region.x + region.width && p.mouseY >= region.y && p.mouseY <= region.y + region.height); // 判斷是否點擊介面面板區域
    dragging = !isPointerOnControl && !isPointerOnHud; // 只有場景空白區域可開始攝影機拖曳
    lastPointerX = p.mouseX; // 記錄拖曳起始水平位置
    lastPointerY = p.mouseY; // 記錄拖曳起始垂直位置
    if (isPointerOnControl) { // 確認指標點擊了操作按鈕
      const clickedButton = controlButtons.find((item) => p.mouseX >= item.x && p.mouseX <= item.x + item.width && p.mouseY >= item.y && p.mouseY <= item.y + 42); // 找出實際點擊的操作按鈕
      if (clickedButton === controlButtons[0]) { // 確認點擊日夜切換按鈕
        setNightMode(!nightMode); // 切換場景日夜光線
      } else if (clickedButton === controlButtons[1]) { // 確認點擊自動旋轉按鈕
        autoRotate = !autoRotate; // 切換攝影機自動旋轉
      } else if (clickedButton === controlButtons[2]) { // 確認點擊視角重置按鈕
        cameraTheta = 0.72; // 還原攝影機水平方位
        cameraPhi = 0.62; // 還原攝影機俯視角度
        cameraDistance = 36; // 還原攝影機遠近距離
        camera.zoom = 1; // 還原攝影機縮放比例
        updateCamera(); // 套用重置後的攝影機位置
      } else if (clickedButton === addCharacterButton) { // 確認點擊新增角色按鈕
        characterMenu.hidden = false; // 顯示角色外觀設定選單
        window.requestAnimationFrame(() => characterNameInput.focus()); // 開啟後將輸入焦點移至角色名稱
      } else if (clickedButton === zoomInButton) { // 確認點擊放大按鈕
        zoomCamera(0.15); // 放大正交攝影機畫面
      } else if (clickedButton === zoomOutButton) { // 確認點擊縮小按鈕
        zoomCamera(-0.15); // 縮小正交攝影機畫面
      } // 結束操作按鈕判斷
    } else if (!isPointerOnHud) { // 確認點擊位置不在介面面板
      setPlayerDestination(p.mouseX, p.mouseY, p.width, p.height); // 使用 Raycaster 將地面點擊設為目的地
    } // 結束控制按鈕處理
    return false; // 避免瀏覽器執行預設滑鼠動作
  }; // 結束畫布點擊處理
  p.mouseDragged = () => { // 使用拖曳改變場景攝影機方位
    if (!dragging || isPointerOnControl) { // 確認目前拖曳不在控制按鈕上
      return false; // 忽略介面按鈕區域拖曳
    } // 結束拖曳區域檢查
    hasPlayerDestination = false; // 開始旋轉場景時取消滑鼠行走目的地
    const deltaX = p.mouseX - lastPointerX; // 計算滑鼠水平移動量
    const deltaY = p.mouseY - lastPointerY; // 計算滑鼠垂直移動量
    cameraTheta -= deltaX * 0.006; // 依水平移動調整攝影機方位
    cameraPhi = THREE.MathUtils.clamp(cameraPhi + deltaY * 0.005, 0.2, 1.25); // 依垂直移動調整並限制俯仰角度
    lastPointerX = p.mouseX; // 更新拖曳水平位置
    lastPointerY = p.mouseY; // 更新拖曳垂直位置
    updateCamera(); // 套用拖曳後的攝影機位置
    return false; // 避免拖曳造成瀏覽器預設選取
  }; // 結束畫布拖曳處理
  p.mouseReleased = () => { // 在滑鼠放開時結束視角拖曳
    dragging = false; // 清除場景拖曳狀態
    isPointerOnControl = false; // 清除控制按鈕指標狀態
  }; // 結束滑鼠放開處理
  p.mouseWheel = (event) => { // 以滑鼠滾輪調整攝影機遠近
    zoomCamera(-event.delta * 0.0015); // 依滾輪方向調整正交攝影機縮放
    return false; // 阻止頁面隨滾輪捲動
  }; // 結束滾輪縮放處理
}); // 結束 p5 操作介面實例
