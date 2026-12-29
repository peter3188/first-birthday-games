"""브라우저 테스트용 사본을 만든다.

배포용 index.html 에는 테스트 훅이 없다. 이 스크립트는 tests/e2e/.build/ 에
  - t.html          : 테스트 훅(window.__t)을 넣은 사본 + assets 폴더
  - noassets/t.html : 같은 사본이지만 이미지 폴더가 없음 (이미지 실패 대체 그림 검사용)
을 만든다. 훅은 시간 빨리 감기·저장 실패 흉내 같은 검사에만 쓰이며 배포본에는 들어가지 않는다.
"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "tests" / "e2e" / ".build"
MARK = "/* [테스트 훅 자리]"
HOOK = ("window.__t={s:()=>session,Rank,setEvent:e=>{EVENT=Object.assign({},EVENT,e);},"
        "Outbox,Assets,SPRITE,Music,Sound,musicWant};\n")


def main():
    src = (ROOT / "index.html").read_text(encoding="utf-8")
    if src.count(MARK) != 1:
        raise SystemExit("index.html 에서 훅 위치 표시를 찾지 못했어요")
    test_html = src.replace(MARK, HOOK + MARK)
    shutil.rmtree(BUILD, ignore_errors=True)
    (BUILD / "noassets").mkdir(parents=True)
    (BUILD / "t.html").write_text(test_html, encoding="utf-8")
    (BUILD / "noassets" / "t.html").write_text(test_html, encoding="utf-8")
    shutil.copytree(ROOT / "assets", BUILD / "assets")
    # 서버 없는 모드 테스트: 실제 연결 정보 대신 빈 설정
    (BUILD / "config.js").write_text("window.YUJU_CONFIG={supabaseUrl:'',supabaseAnonKey:''};\n", encoding="utf-8")
    # 서버 모드 사본: 가짜 Supabase 를 먼저 읽고, config.js 에 가짜 연결 정보를 채움
    srv = BUILD / "server"
    srv.mkdir()
    (srv / "t.html").write_text(test_html.replace('<script src="config.js"></script>',
        '<script src="fake_supabase.js"></script>\n<script src="config.js"></script>'), encoding="utf-8")
    (srv / "config.js").write_text("window.YUJU_CONFIG={supabaseUrl:'https://fake.supabase.test',supabaseAnonKey:'fake-anon-key'};\n", encoding="utf-8")
    shutil.copy(ROOT / "tests" / "e2e" / "fake_supabase.js", srv / "fake_supabase.js")
    shutil.copytree(ROOT / "assets", srv / "assets")
    print(f"테스트 사본 생성: {BUILD}")


if __name__ == "__main__":
    main()
