# 다음 플랜

> **현재 상태 (v0.4.0)**: Claude 아티팩트(내부 링크)로 공유하며 검증 중.
> **목표**: 행사 당일 하객이 **외부 QR 코드**로 접속해 로그인 없이 플레이하고, 기록이 한곳에 모이게 하기.
>
> ⚠️ 지금 Claude 아티팩트 링크는 QR에 넣지 않아요. 아래 2단계를 마친 **우리 도메인 주소**를 QR에 넣어요.

## 1단계 · Supabase 연결 (기록을 한곳에)

설계는 [SUPABASE_PLAN.md](SUPABASE_PLAN.md) 참고.

- [ ] Supabase 프로젝트 생성, 테이블·RLS 적용 (`players`, `scores`, `best`, `messages`, `settings`, `households`, `awards`, `draws`)
- [ ] 하객 익명 로그인(Anonymous Sign-in), 관리자 이메일 로그인 + `admin` 역할
- [ ] `SupabaseStore` 구현 (`put/get/list/del`) → `RankingService` 에 연결
- [ ] `best` 갱신을 서버 트리거로 옮기고 `submitScore` 에서 `best` 쓰기 제거
- [ ] 점수 상한 체크 제약 (예: 하늘 30,000 / 장난감 60,000)
- [ ] 저장 실패·재전송(outbox) 흐름을 Supabase 오류 코드로 다시 테스트

## 2단계 · 외부 공개 배포 + QR (Claude 아티팩트에서 독립)

### 코드에서 Claude 전용 부분 걷어내기
- [ ] `ArtifactDbStore` 제거 → `SupabaseStore` 로 대체 (`window.claude.use('db')` 호출 삭제)
- [ ] `window.claude.hot` (새 버전 반영 시 입력 유지) 코드 정리 또는 제거
- [ ] 홈 화면 `<claude-share>` 공유 버튼 제거
- [ ] 결과·랭킹 문구 "행사 서버 연결 전 시제품" 등 임시 문구 정리

### 배포
- [ ] 호스팅 결정: 지금 구조(정적 폴더)는 Netlify / Vercel / GitHub Pages 어디든 가능. Nuxt 전환 후에는 Vercel 또는 Netlify 권장
- [ ] 우리 도메인 또는 짧은 주소 연결 (HTTPS)
- [ ] **QR은 바뀌지 않는 짧은 주소 → 실제 배포 주소로 넘겨주는 방식**으로 (인쇄 후 배포 주소가 바뀌어도 QR 재인쇄 불필요)
- [ ] 카카오톡 공유용 미리보기: `og:title`, `og:description`, `og:image`(메인 유주 이미지)
- [ ] 이미지·페이지 캐시 설정 (행사장 LTE에서 첫 로딩 3초 이내 목표, 현재 이미지 약 300KB)

### 보안 · 운영
- [ ] `#dev` 개발 모드 배포본에서 끄기 (환경 변수로 빌드 시 제외)
- [ ] `#admin` 은 QR 주소에 노출하지 않고 로그인으로 보호
- [ ] 개인정보 안내 한 줄: 닉네임·가족 이름만 받고, 행사 후 언제 지우는지
- [ ] 히든 최소 점수 확정 (시뮬레이션상 1,000점 권장)
- [ ] 행사 전날 테스트 기록 초기화

### QR · 현장 테스트
- [ ] 아이폰 기본 카메라 → Safari, 안드로이드 카메라 → Chrome 에서 첫 화면까지 확인
- [ ] **카카오톡·네이버 앱 안 브라우저**로 열었을 때: 저장(localStorage), 소리, 진동, 화면 확대 막기 확인
- [ ] 40~60대 실제 사용자 2~3명에게 QR부터 결과 화면까지 직접 해 보기
- [ ] QR 인쇄 크기(최소 3cm 이상)·행사장 조명에서 인식 확인, QR 아래 짧은 주소 글자로도 적기
- [ ] 동시 접속 100명 기준 Supabase 부하 점검

## 3단계 · Nuxt 3 + TypeScript 전환 (선택)

[ARCHITECTURE.md](ARCHITECTURE.md) 의 전환 순서 참고. 행사 일정이 빠듯하면 2단계까지 정적 페이지로 진행하고 행사 후에 전환해도 돼요.
