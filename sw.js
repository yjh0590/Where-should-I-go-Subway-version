// 내리는 문 — 4단계 API 연결용 오프라인 캐시
// 화면·데이터 파일을 바꿔 배포할 때마다 버전을 올려야 사용자 기기의 오래된 캐시가 교체됩니다.
const CACHE = "naerineun-mun-ride-v47";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./ride.css?v=47",
  "./fonts/PretendardVariable.woff2",
  "./ride.js?v=47",
  "./feedback.js",
  "./landscape.js",
  "./landscape.js?v=37",
  "./seoul-weather.js",
  "./planner.js",
  "./config.js",
  "./config.js?v=40",
  "./data/stations-seoul.js",
  "./data/metro.js",
  "./data/icn1-track.js",
  "./data/icn1-map.js",
  "./data/icn1-sensors.js",
  "./data/national.js",
  "./data/metro-platforms.js",
  "./data/platform-types-seoul.js",
  "./data/door-overrides.js",
  "./manifest.json",
  "./icon-192.png?v=26",
  "./icon-512.png?v=26",
  "./icon-maskable-512.png?v=26",
  "./apple-touch-icon.png?v=26"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    APP_ASSETS.map(path=>new Request(new URL(path,self.location.href),{cache:"reload"}))
  )));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key.startsWith("naerineun-mun-") && key !== CACHE).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  // PC 미리보기(로컬 서버)에서는 고친 파일이 바로 보이도록 캐시를 거치지 않습니다.
  if (["localhost", "127.0.0.1"].includes(self.location.hostname)) return;
  const url = new URL(event.request.url);
  if(url.pathname.startsWith("/admin/")) return;
  if(url.origin==="https://api.open-meteo.com") return;

  // 실시간 도착정보는 오래된 캐시를 사용하면 안 됩니다.
  if (url.pathname.includes("/api/subway/")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Worker 주소 설정은 배포 후 바뀔 수 있으므로 네트워크를 먼저 확인하고, 오프라인이면 마지막 값을 씁니다.
  if (url.origin === self.location.origin && url.pathname.endsWith("/config.js")) {
    event.respondWith(
      fetch(event.request, {cache:"no-store"}).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put("./config.js", copy));
        }
        return response;
      }).catch(() => caches.match("./config.js"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached =>
      cached || fetch(event.request).then(response => {
        if (response.ok && url.origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => event.request.mode === "navigate" ? caches.match("./index.html") : Response.error())
    )
  );
});
