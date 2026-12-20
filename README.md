# 유주의 첫 돌 놀이터

돌잔치 하객이 QR 코드로 접속해 회원가입 없이 바로 즐기는 **모바일 웹 미니게임 2종**의 프로토타입이에요.
주 이용자는 40~60대라서 큰 글씨, 넓은 버튼, 동화책 같은 따뜻한 디자인을 기준으로 만들었어요.

| 게임 | 한 판 | 방식 |
|---|---|---|
| ☁️ 유주의 하늘 여행 | 60초 | 5칸 하늘길을 ◀ ▶ 로 오가며 별·딸기·딸랑이 모으기. 분유 파워 3회, 콤보 최대 3배 |
| 🧸 유주의 장난감 정리 | 90초 | 아기용품 그림의 4칸 블록 7종(테트로미노)으로 가로줄 채우기 |

게임이 끝나면 점수가 랭킹에 자동 등록되고, 원하면 유주에게 한마디를 남길 수 있어요.
최종 점수 **끝 세 자리가 123·607·103**(유주와 엄마·아빠 생일)이면 히든 축하 화면이 나와요.

## 바로 실행

빌드 과정이 없는 정적 페이지예요. 폴더를 그대로 아무 정적 호스팅(Netlify Drop, GitHub Pages, Vercel 등)에 올리면 돼요.

```bash
npm run serve          # http://localhost:8080
```

> 이미지를 상대 경로(`assets/yuju/...`)로 읽기 때문에 `index.html`만 따로 올리면 안 되고 **폴더째** 올려야 해요.

> 📌 지금은 Claude 아티팩트(내부 링크)로 공유 중이에요. 행사용 **외부 QR 링크**는 [ROADMAP 2단계](docs/ROADMAP.md#2단계--외부-공개-배포--qr-claude-아티팩트에서-독립)를 마친 뒤 우리 도메인 주소로 만들어요.

## 모드

| 주소 | 모드 | 설명 |
|---|---|---|
| `/` | 일반 | 하객용. 개발 기능은 화면에도 코드 실행에도 나타나지 않아요 |
| `/#dev` | 개발 | 설정 패널, 시간 건너뛰기, 저장 실패 흉내, 히든 연출 미리보기. 기록은 개발용 저장소에만, **설정을 바꾼 판은 등록 안 됨** |
| `/#admin` | 관리자 | 수상자 선정(가정당 중복 제외), 수령 확인, 게임별 랭킹, 히든 당첨자·대체 추첨, 한마디 모음, 운영 설정 |

> ⚠️ `#dev`, `#admin` 은 시제품용 입구예요. 실제 행사 전에 Supabase Auth + RLS 로 관리자 권한을 보호해야 해요 → [docs/SUPABASE_PLAN.md](docs/SUPABASE_PLAN.md)

## 저장소(랭킹·한마디)

| `config.js` | 저장 위치 |
|---|---|
| Supabase 정보 있음 | **행사 서버(Supabase)** — 하객 익명 로그인, 관리자 이메일 로그인 |
| 비어 있음 + Claude 아티팩트 | Claude 아티팩트 공유 DB (Claude 로그인 사용자만) |
| 비어 있음 | 이 기기(localStorage) |

Supabase 설정 순서는 [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) 에 있어요. 프로젝트(`wqigqjqypslcxputdfhq`) 연결 정보는 `config.js` 에 들어가 있고, 표 만들기·로그인 설정이 남았어요.

> Claude 아티팩트에는 `config.js` 를 올리지 않아요. 아티팩트 안에서는 보안 정책상 Supabase 에 접속할 수 없어 저장이 모두 실패하기 때문이에요.

## 폴더

```
index.html                 # 게임 전체 (로직 · 서비스 · 렌더 · UI 가 한 파일 안에서 구역으로 나뉨)
config.js                  # 행사 서버(Supabase) 연결 정보 — 비우면 서버 없이 동작
supabase/migrations/       # Supabase 표·권한·트리거 SQL
supabase/tests/            # 로컬 PostgreSQL 권한(RLS) 테스트
assets/yuju/               # 모바일용 WebP 캐릭터 이미지 + manifest.json
assets-src/                # 원본 PNG 에셋(받은 ZIP 그대로)과 메인 이미지 원본
docs/                      # 설계·규칙·테스트 문서
tests/logic.test.js        # 로직·저장소·시상 자동 테스트 (Node)
tests/e2e/*.py             # 브라우저 시나리오 테스트 (Playwright)
tests/sim/*.js             # 봇 시뮬레이션 (점수 분포·히든 확률·시간 비교)
tools/                     # 테스트 사본 생성, 시뮬레이션 실행 스크립트
```

## 테스트

```bash
npm test                   # 로직·저장소 61개 + Supabase 저장소 26개 (Node 18+)
npm run test:db            # Supabase SQL·권한 34개 (로컬 PostgreSQL 16, PGHOST=/tmp/pgsock)
pip install playwright && python3 -m playwright install chromium
npm run test:e2e           # 브라우저 시나리오 (CHROME_PATH 로 크롬 지정 가능)
npm run sim                # 봇 9만 판 시뮬레이션 (약 3~4분)
```

자세한 결과는 [docs/TEST_REPORT.md](docs/TEST_REPORT.md) 에 있어요.

## 문서

- **[docs/ROADMAP.md](docs/ROADMAP.md) — 다음 플랜: Supabase 연결 → 외부 QR 공개 배포 체크리스트**
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — 구역 분리, Nuxt 3 + TypeScript 전환 지도
- [docs/GAME_RULES.md](docs/GAME_RULES.md) — 게임 규칙, 점수, 히든, 시상
- [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) — **Supabase 연결하기 (직접 해 주실 일)**
- [docs/SUPABASE_PLAN.md](docs/SUPABASE_PLAN.md) — 테이블·권한 설계
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md) — 테스트·시뮬레이션 결과
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — 변경 이력
