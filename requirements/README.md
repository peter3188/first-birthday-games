# 요구사항 (블랙박스 검증용)

[ai-qa-framework](https://github.com/peter3188/ai-qa-framework)의 블랙박스 QA가 읽는 요구사항이에요. 소스코드를 보지 않고 실제 브라우저로 게임을 조작하며 수용 기준(AC)을 확인해요.

| 문서 | 내용 |
|---|---|
| REQ-001 | 닉네임 정하기 |
| REQ-002 | 한 판 진행(60초·90초)과 자동 점수 등록 |
| REQ-003 | 게임별 랭킹 |
| REQ-004 | 유주에게 한마디 |
| REQ-005 | 하객용·개발 모드 분리 |

블랙박스로 확인하지 않는 것: 게임 화면(캔버스) 안의 점수 계산·충돌·히든 당첨(점수를 마음대로 만들 수 없음), 관리자 시상. 이 부분은 `tests/logic.test.js`·`tests/sim/`·`tests/e2e/`가 맡아요.

실행: ai-qa-framework 저장소의 `explore-target` 워크플로 (`repository=peter3188/first-birthday-games`, `req=REQ-001,REQ-002,REQ-003,REQ-004,REQ-005`). 설정은 `qa.config.mjs`.
