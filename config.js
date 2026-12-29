// 행사용 Supabase 연결 정보 (docs/SUPABASE_SETUP.md 참고)
// publishable 키(sb_publishable_…)는 브라우저에 공개돼도 되는 키예요. 권한은 서버의 RLS 가 막아요.
// ⚠️ secret 키(sb_secret_…)나 예전 service_role 키는 절대 넣지 마세요.
//
// 행사 서버는 아래 공개 주소에서 열었을 때만 써요.
// 그 밖의 주소(127.0.0.1 로컬 검사, 블랙박스 QA, Claude 아티팩트 등)에서는 빈 설정이 되어
// 기록이 그 기기에만 남고 행사 서버에 닿지 않아요. (qa.config.mjs 의 안전 전제)
(function () {
  var EVENT_HOSTS = ['peter3188.github.io'];
  var onEventHost = EVENT_HOSTS.indexOf(location.hostname) >= 0;
  window.YUJU_ON_EVENT_HOST = onEventHost; // 행사 주소에서는 #dev(개발 모드)를 끔
  window.YUJU_CONFIG = onEventHost ? {
    supabaseUrl: 'https://wqigqjqypslcxputdfhq.supabase.co',
    supabaseAnonKey: 'sb_publishable_HBVvh6nivwyEeE6YiifLGw_cEbZPpGs' // publishable 키 (예전 anon 키 자리)
  } : {};
})();
