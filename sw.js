/* FC JEMIRO 서비스 워커
   - HTML(화면): 항상 최신(no-store 네트워크) → 접속 시 최신 버전 보장, 오프라인 시 캐시 폴백
   - 정적 자원(이미지·CSS·JS·폰트): 캐시 우선 + 백그라운드 갱신 → 재접속 로딩 가속
   - 서비스워커 스크립트 자체는 캐시하지 않음 (알림 등록 실패 방지) */
var CACHE = 'kicktown-v6';

self.addEventListener('install', function(e){ self.skipWaiting(); });

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k!==CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

/* 앱에서 캐시 정리 요청(업데이트 시) */
self.addEventListener('message', function(e){
  if(e.data==='CLEAR_CACHE'){
    caches.keys().then(function(ks){ ks.forEach(function(k){ caches.delete(k); }); });
  }
});

function isStatic(url){ return /\.(png|jpg|jpeg|webp|gif|svg|ico|css|js|woff2?|ttf|otf)$/i.test(url.pathname); }

/* 서비스워커 스크립트는 항상 네트워크에서 직접 받아야 한다. */
function isServiceWorkerScript(url){
  return /\/sw\.js$/.test(url.pathname);   /* 하위 경로(/app/sw.js) 배포도 대응 */
}

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var url = new URL(req.url);
  if(url.origin !== self.location.origin) return;   // Firebase/카카오 등 외부는 건드리지 않음

  if(isServiceWorkerScript(url)) return;            // 가로채지 않고 브라우저에 맡김

  var wantsHTML = (req.mode==='navigate') || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');

  if(wantsHTML){
    // 화면(HTML)은 항상 최신 → no-store 네트워크 우선, 실패 시 캐시
    e.respondWith(
      fetch(req, {cache:'no-store'}).then(function(res){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copy); }).catch(function(){});
        return res;
      }).catch(function(){
        return caches.match(req, {ignoreSearch:true}).then(function(hit){
          return hit || caches.match('./index.html', {ignoreSearch:true});
        });
      })
    );
    return;
  }

  if(isStatic(url)){
    // 정적 자원은 캐시 우선(빠름) + 백그라운드 갱신
    e.respondWith(
      caches.match(req, {ignoreSearch:true}).then(function(hit){
        var net = fetch(req).then(function(res){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); }).catch(function(){});
          return res;
        }).catch(function(){ return hit; });
        return hit || net;
      })
    );
    return;
  }

  // 기타 same-origin(version.json 등): 네트워크 우선
  e.respondWith(
    fetch(req).then(function(res){
      var copy = res.clone();
      caches.open(CACHE).then(function(c){ c.put(req, copy); }).catch(function(){});
      return res;
    }).catch(function(){ return caches.match(req, {ignoreSearch:true}); })
  );
});

/* ── JEMIRO MANAGER 휴대폰 알림 (웹 푸시) ──
   서버(Supabase 함수 kt-fm-push)가 보낸 소식을 휴대폰 위쪽 알림으로 띄운다. 누르면 매니저 모드의 그 화면으로. */
self.addEventListener('push', function(e){
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch(x){ try { d = { body: e.data.text() }; } catch(y){ d = {}; } }
  var tag = d.tag || 'fm';
  e.waitUntil(self.registration.showNotification(d.title || 'JEMIRO MANAGER', {
    body: d.body || '', tag: tag, renotify: true,
    icon: 'icon-192.png', badge: 'icon-monochrome-512.png',
    timestamp: d.t || Date.now(),
    data: { url: d.url || 'fm.html', cat: d.cat || '' }
  }));
});

self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var d = e.notification.data || {}, url = new URL(d.url || 'fm.html', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (/\/fm\.html/.test(c.url) && 'focus' in c) { c.postMessage({ t: 'fm-go', k: d.cat || '' }); return c.focus(); }
    }
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});
