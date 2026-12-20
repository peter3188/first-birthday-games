# Supabase 전환 설계안

지금의 컬렉션을 그대로 테이블로 옮기는 안이에요. 하객은 익명 로그인(Supabase Anonymous Sign-in)으로 자기 기록만 쓰고, 관리자는 이메일 로그인 + `admin` 역할로 전체를 다뤄요.

## 테이블

| 테이블 | 키 | 주요 열 | 비고 |
|---|---|---|---|
| `players` | `pid` (= auth.uid) | nick, tag, household, created_at | 닉네임 화면에서 생성 |
| `scores` | `id` | pid, game, score, max_combo, hidden_at_play, hidden_code, hidden_min_at_play, mode, created_at | 모든 판. 클라이언트 id 로 insert (중복 시 무시) |
| `best` | (pid, game) | score, score_id, created_at | `scores` insert 트리거로 더 높을 때만 갱신 |
| `messages` | `id` | pid, nick, tag, msg(≤80), game, created_at | 유주에게 한마디 |
| `settings` | `key='event'` | hidden_min_score, awards_per_game, max_awards_per_household, award_order | 관리자만 수정 |
| `households` | `pid` | household | 관리자 가정 지정 |
| `awards` | `key` | kind, rank, label, pid, household, score, confirmed_at, received, received_at | 확정 명단·수령 확인 |
| `draws` | `id` | pid, pool_size, method, created_at | 대체 추첨 기록 |

## 권한(RLS)

- `players`, `scores`, `messages`: 본인(`pid = auth.uid()`)만 insert. 읽기는 랭킹에 필요한 열만 뷰로 공개.
- `best`: 트리거만 쓰기, 모두 읽기(랭킹).
- `settings`, `households`, `awards`, `draws`: `admin` 역할만 쓰기·읽기.
- 점수 검증: `score >= 0`, 게임별 상한(예: 하늘 30,000 / 장난감 60,000) 체크 제약.

## 클라이언트 변경

`SupabaseStore` 가 `DocStore` 인터페이스(`put/get/list/del`)를 구현하면 `RankingService` 는 그대로 써요.
`best` 는 서버 트리거가 갱신하므로, 그때는 `submitScore` 에서 `best` 쓰기를 빼면 돼요.

## 미리 정할 것

- 히든 최소 점수(현재 10,000, 미확정)
- 관리자 계정
- 행사 종료 후 기록 보관 기간
