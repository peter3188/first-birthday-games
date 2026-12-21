// AI-QA Framework 블랙박스 검증 설정 (https://github.com/peter3188/ai-qa-framework, docs/blackbox-qa.md)
// 소스코드를 보지 않고 브라우저로 게임을 조작하며 requirements/ 의 수용 기준을 확인한다.
// 실행: ai-qa-framework 의 explore-target 워크플로가 이 폴더를 정적 서버로 띄우고 `qa explore run` 을 실행한다.
//
// 안전(§9): 로컬 정적 서버만 대상으로 한다. config.js 가 비어 있으므로 기록은 브라우저 localStorage 에만
// 남고, 검증 행마다 새 브라우저 컨텍스트라 하객 데이터·행사 서버(Supabase)에 닿지 않는다.
export default {
  blackbox: {
    environments: [
      {
        name: 'local',
        baseUrl: 'http://127.0.0.1:8080/',
        dataPolicy: 'mutable',
      },
    ],
  },
}
