// 행사용 Supabase 연결 정보 (docs/SUPABASE_SETUP.md 참고)
// 비워 두면 서버 없이 지금처럼 이 기기 / Claude 아티팩트 저장소를 써요.
// anon(public) 키는 공개돼도 되는 키예요. 권한은 서버의 RLS 가 막아요.
// ⚠️ service_role 키는 절대 넣지 마세요.
window.YUJU_CONFIG = {
  supabaseUrl: '',      // 예: 'https://abcdefgh.supabase.co'
  supabaseAnonKey: ''   // 예: 'eyJhbGciOi...'
};
