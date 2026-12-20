# 구조

`index.html` 한 파일 안에서 네 구역을 분리해 두었어요. 위쪽 구역은 아래쪽을 모르고, 아래쪽만 위쪽을 사용해요.

```
[LOGIC]   규칙 · 점수 · 시간 간격 · 두 게임 로직        ← DOM·Canvas·저장소를 모름
[SERVICE] 저장소 어댑터 · 랭킹 · 시상                   ← 로직만 앎
[RENDER]  하늘/장난감 캔버스 그리기 · 캐릭터 이미지       ← 로직 상태를 읽기만 함
[UI]      화면 전환 · 입력 · 튜토리얼 · 결과 · 관리자 · 개발 패널
```

`// <logic>` ~ `// </logic>`, `// <service>` ~ `// </service>` 표시가 있어서, 테스트는 이 구역만 떼어 Node 에서 그대로 실행해요.

## LOGIC

| 이름 | 역할 | Nuxt 전환 위치 |
|---|---|---|
| `RULES` | 행사 규칙. 일반 모드에서는 `Object.freeze` 로 얼려 바꿀 수 없음 | `core/rules.ts` |
| `EVENT_DEFAULTS` | 운영 설정 기본값(히든 생일 코드, 최소 점수, 시상 인원·순서) | `core/event.ts` |
| `Scoring` | 콤보 배율, 히든 판정 | `core/scoring.ts` |
| `FixedStepper` | 1/120초 고정 간격 시뮬레이션. 프레임률과 무관하게 같은 결과 | `core/stepper.ts` |
| `SkyLogic` | 하늘 여행. 고정 세계 360×560, 5칸, 같은 줄 최소 간격 64 | `games/sky/logic.ts` |
| `ToyLogic` | 장난감 정리. 테트로미노 7종, 7개 묶음 랜덤, 튜토리얼 모드 | `games/toy/logic.ts` |

- 난수(`rng`)와 시간(`dt`)은 밖에서 넣어요. 같은 시드면 30·60·144fps 어디서든 결과가 완전히 같아요.
- 점수를 보정하는 코드는 없어요. 히든은 최종 점수 그대로 판정해요.

## SERVICE

| 이름 | 역할 |
|---|---|
| `LocalStore` | localStorage 어댑터 |
| `SupabaseStore` | 행사 서버. 컬렉션을 Supabase 표에 연결 (`config.js` 가 채워지면 사용) |
| `OfflineStore` | 서버를 쓰기로 했는데 연결이 안 될 때. 모든 저장·읽기를 실패로 알림 |
| `ArtifactDbStore` | Claude 아티팩트 공유 DB 어댑터 (서버 미설정 시) |
| `FailingStore` | 쓰기만 실패시키는 래퍼 (개발 모드·테스트용) |
| `RankingService` | 모든 판 기록(`scores`) + 사람·게임별 최고 기록(`best`), 한마디, 설정, 가정 지정, 시상, 추첨 기록 |
| `Awards` | 순수 함수. 시상 후보 계산(가정당 중복 제외), 히든 후보, 대체 추첨 |

저장소 어댑터 인터페이스:

```ts
interface DocStore {
  kind: 'local' | 'shared'
  put(col: string, id: string, doc: object): Promise<void>   // 실패하면 예외
  get(col: string, id: string): Promise<object | null>
  list(col: string): Promise<object[]>
  del(col: string, id: string): Promise<void>
}
```

- 같은 id 로 다시 보내도 기록이 늘지 않아요(재시도 안전).
- 저장 실패는 예외로 올라가고, UI 는 "완료"를 표시하지 않아요. 기록은 기기 보관함(outbox)에 남아 다시 등록·다음 실행 때 재전송돼요.
- 개발 모드는 컬렉션 이름 앞에 `dev_` 를 붙여 행사 기록과 분리해요.

## 저장소 고르는 순서

1. 개발 모드(`#dev`) → 항상 이 기기(`LocalStore`, `dev_` 컬렉션)
2. `config.js` 에 Supabase 정보가 있으면 → `SupabaseStore` (실패 시 `OfflineStore`)
3. Claude 아티팩트 안이면 → `ArtifactDbStore`
4. 그 밖 → `LocalStore`

## RENDER

- 하늘 여행: 고정 세계를 화면에 맞게 확대·축소하고, 남는 곳은 하늘 배경으로 채워요. 캐릭터는 `idle/left/right/milk` 4포즈(분유 > 이동 > 기본), 바뀔 때 0.12초 겹쳐 전환.
- 장난감 정리: 게임판 + 옆 칸(다음 블록, 지운 줄 수). 줄 제거 축하 그림은 **한 번에 지운 줄 수**(1~4)로 고르고 화면 가운데에 크게 잠깐 표시.
- 이미지를 못 읽으면 기존 그림(캔버스/SVG)으로 자동 대체해요.

## UI

- 화면: 홈 → 닉네임(+가족 이름 선택) → 설명 → (첫 진입 시 직접 해 보는 튜토리얼) → 3·2·1 → 플레이 → 결과 → 랭킹
- 터치 방해 차단: 스크롤·확대·길게 누르기·더블탭 확대를 막고, 스크롤이 필요한 영역(`.body`, `.scroll`)만 예외.
- 다른 앱으로 나가면 자동 일시정지.

## Nuxt 3 + TypeScript + Supabase 전환 순서 (제안)

1. `// <logic>` 구역을 `core/`, `games/*/logic.ts` 로 옮기고 타입만 붙이기 (테스트 그대로 재사용)
2. `// <service>` 를 `services/` 로, `SupabaseStore` 추가 → [SUPABASE_PLAN.md](SUPABASE_PLAN.md)
3. 렌더러를 `<SkyCanvas>`, `<ToyCanvas>` 컴포넌트로, UI 화면을 `pages/` 로
4. 관리자 페이지는 Supabase Auth 로 보호
