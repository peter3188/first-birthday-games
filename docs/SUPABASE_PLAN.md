# Supabase 설계

> 실제 SQL: [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) · 설정 순서: [SUPABASE_SETUP.md](SUPABASE_SETUP.md)

지금의 컬렉션을 테이블로 옮겼어요. 하객은 익명 로그인(Supabase Anonymous Sign-in)으로 자기 기록만 쓰고, 관리자는 이메일 로그인 + `admin` 역할로 전체를 다뤄요.

## 테이블

| 테이블 | 키 | 주요 열 | 비고 |
|---|---|---|---|
| `players` | `pid` (= auth.uid) | nick, tag | 누구나 읽기(랭킹), 본인만 쓰기 |
| `player_private` | `pid` | household | 가족 이름. 본인·관리자만 읽기 |
| `scores` | `id` | pid, game, score, max_combo, hidden_at_play, hidden_code, hidden_min_at_play, mode, created_at | 모든 판. 클라이언트 id 로 insert (중복 시 무시) |
| `best` | (pid, game) | score, score_id, achieved_at | `scores` insert 트리거로 더 높을 때만 갱신 |
| `leaderboard` (뷰) | | game, pid, nick, tag, score, achieved_at | 랭킹 화면용. 가족 이름 없음 |
| `admins` | `user_id` | note | 관리자 목록. SQL Editor 에서만 추가 |
| `messages` | `id` | pid, msg(≤80), game, created_at | 유주에게 한마디. 본인·관리자만 읽기 |
| `settings` | `key='event'` | data(jsonb: hiddenMinScore, awardsPerGame, maxAwardsPerHousehold, awardOrder) | 누구나 읽기, 관리자만 수정 |
| `households` | `pid` | household | 관리자 가정 지정 |
| `awards` | `key` | data(jsonb: kind, rank, label, pid, household, score, received, receivedAt) | 확정 명단·수령 확인 |
| `draws` | `id` | data(jsonb: pid, poolSize, method) | 대체 추첨 기록 |

## 권한(RLS)

- `players`, `scores`, `messages`: 본인(`pid = auth.uid()`)만 insert. 읽기는 랭킹에 필요한 열만 뷰로 공개.
- `best`: 트리거만 쓰기, 모두 읽기(랭킹).
- `settings`, `households`, `awards`, `draws`: `admin` 역할만 쓰기·읽기.
- 점수 검증: `score >= 0`, 게임별 상한(하늘 50,000 / 장난감 150,000) 체크 제약. 기록 시각은 서버 시계로 고정.
- 게임 점수 자체는 폰에서 계산하므로, 상한을 넘지 않는 조작까지 막지는 못해요(행사용으로는 충분한 수준).

## 클라이언트 변경

`SupabaseStore` 가 `DocStore` 인터페이스(`put/get/list/del`)를 구현해서 `RankingService` 를 그대로 써요.
`best` 는 서버 트리거가 갱신하므로 `SupabaseStore.put('best')` 는 아무 일도 하지 않아요.
서버를 쓰기로 했는데 연결이 안 되면 `OfflineStore` 로 바뀌어 **실패로 표시**하고, 기록은 기기 보관함에서 다시 보내요.

## 미리 정할 것

- 히든 최소 점수(현재 10,000, 미확정 — 시뮬레이션상 1,000 권장)
- 관리자 계정
- 행사 종료 후 기록 보관 기간
- 익명 로그인 횟수 제한 (기본 IP당 시간당 30회 → 행사장 와이파이 대비 올리기)
