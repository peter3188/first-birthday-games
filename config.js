// 행사용 Supabase 연결 정보 (docs/SUPABASE_SETUP.md 참고)
// 비워 두면 서버 없이 지금처럼 이 기기 / Claude 아티팩트 저장소를 써요.
// publishable 키(sb_publishable_…)는 브라우저에 공개돼도 되는 키예요. 권한은 서버의 RLS 가 막아요.
// ⚠️ secret 키(sb_secret_…)나 예전 service_role 키는 절대 넣지 마세요.
// ⚠️ Claude 아티팩트에는 이 파일을 올리지 않아요 (아티팩트 안에서는 보안 정책상 Supabase 에 접속할 수 없어 저장이 모두 실패해요).
window.YUJU_CONFIG = {
  supabaseUrl: 'https://wqigqjqypslcxputdfhq.supabase.co',
  supabaseAnonKey: 'sb_publishable_HBVvh6nivwyEeE6YiifLGw_cEbZPpGs' // publishable 키 (예전 anon 키 자리)
};
