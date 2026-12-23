# Supabase 연결하기 (직접 해 주실 일)

코드와 SQL은 준비돼 있어요. 아래 순서대로 한 번만 설정하면 행사 서버로 동작해요. 약 15분 걸려요.

## 1. 프로젝트 만들기
1. [supabase.com](https://supabase.com) 에서 새 프로젝트를 만들어요.
2. 지역(Region)은 **Northeast Asia (Seoul)** 을 고르면 하객 폰에서 빨라요.
   - 지금 프로젝트는 **유럽(파리, eu-west-3)** 이에요. 한 판에 요청이 몇 번뿐이라 동작에는 문제없지만, 저장이 1초 안팎 늦을 수 있어요. 행사 전에 서울로 새로 만들지 정해 주세요.

## 2. 로그인 방식 켜기
**Authentication → Sign In / Providers** 에서:
- **Allow anonymous sign-ins** 켜기 → 하객이 회원가입 없이 바로 플레이
- **Email** 켜 두기 → 관리자 로그인용

## 3. ⚠️ 익명 로그인 횟수 제한 올리기 (중요)
Supabase 는 익명 로그인을 **같은 IP 에서 시간당 30번**으로 막아 두는 게 기본값이에요.
행사장 와이파이 하나로 하객 수십 명이 접속하면 30명 넘게 막힐 수 있어요.

**Authentication → Rate Limits** 에서 익명 로그인 한도를 하객 수보다 넉넉하게(예: 시간당 300) 올려 주세요.

> 참고: Supabase 는 익명 로그인 남용을 막으려고 보이지 않는 CAPTCHA(Cloudflare Turnstile 등)를 권장해요. 하객에게 추가 단계가 생길 수 있어 지금 코드에는 넣지 않았어요. 필요하면 2단계에서 함께 검토해요.

## 4. 표 만들기
**SQL Editor** 에 [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) 내용을 통째로 붙여 넣고 **Run**.
표 10개, 권한(RLS), 최고 기록 트리거, 랭킹 뷰가 만들어져요.

## 5. 관리자 계정 만들기
1. **Authentication → Users → Add user → Create new user**: 관리자 이메일·비밀번호 입력, *Auto Confirm User* 체크
2. **SQL Editor** 에서 한 번 실행 (이메일만 바꿔서):
   ```sql
   insert into public.admins (user_id, note)
   select id, '관리자' from auth.users where email = '관리자@이메일';
   ```

## 6. 연결 정보 넣기 ✅ (완료: `wqigqjqypslcxputdfhq`)
**Project Settings → API Keys** 의 Project URL 과 **publishable 키**(`sb_publishable_…`)를 [`config.js`](../config.js) 에 넣어요.
```js
window.YUJU_CONFIG = {
  supabaseUrl: 'https://wqigqjqypslcxputdfhq.supabase.co',
  supabaseAnonKey: 'sb_publishable_…'   // publishable 키 (예전 anon 키 자리)
};
```
- publishable 키는 공개돼도 괜찮은 키예요. 실제 권한은 4번의 RLS 가 막아요.
- **secret 키(`sb_secret_…`)·예전 service_role 키는 절대 넣지 마세요.** (모든 권한을 우회하는 키예요)
- Supabase 는 예전 anon·service_role 키를 2026년 말까지 폐기할 예정이라 publishable 키를 써요.

## 7. 외부 주소에 올리고 확인
- Claude 아티팩트 안에서는 보안 정책상 Supabase 에 접속할 수 없어요. 그래서 아티팩트에는 `config.js` 를 비워 두고, **외부 주소(ROADMAP 2단계)** 에 올린 판에서 확인해요.
- 확인 순서
  1. 폰으로 접속 → 닉네임 → 한 판 → 결과에 "**행사 랭킹에 저장됨**"
  2. Supabase **Table Editor** 의 `scores`, `best` 에 기록이 생겼는지
  3. `주소/#admin` → 관리자 로그인 → 기록·한마디가 보이는지

## 문제가 생기면
| 증상 | 확인할 것 |
|---|---|
| 결과에 "랭킹 등록에 실패했어요 · 서버 연결 도구를 불러오지 못했어요" | 주소에서 `cdn.jsdelivr.net` 이 막혀 있지 않은지 (회사·학교망) |
| "하객 로그인에 실패했어요" | 2번 익명 로그인 켜기, 3번 횟수 제한 |
| "저장 권한이 없어요" | 4번 SQL 을 실행했는지 |
| 관리자 "등록되지 않은 계정" | 5번 `admins` 에 넣었는지 |
