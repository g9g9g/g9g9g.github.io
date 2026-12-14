# 포트폴리오용으로 바꾼 점

원본: https://github.com/g9g9g/study_algo (커밋 `8b7641504d370156f7015b31ea7477cacda99073`)

복사한 파일: `index.html`, 모든 `*.js`, `*.css`
뺀 파일: `server.py`, `실행.bat`, `java/`, `tools/`, `tests/`, `docs/`, `README.md` (README 내용은 `../index.html` 소개 페이지에 정리)

원본을 다시 복사할 때 아래를 다시 적용한다.

| 파일 | 바꾼 내용 | 이유 |
| --- | --- | --- |
| `index.html` | `<title>`에 "study_algo · (데모)" 추가 | 포트폴리오 안의 데모임을 표시 |
| `index.html` | `<link rel="icon" href="data:,">` 추가 | favicon.ico 404 방지 |
| `index.html` | `window.CV_STATIC_HOSTING = true` 인라인 스크립트 추가 | 정적 호스팅에서는 Java 서버(`/api/java`)가 없음을 알림 |
| `index.html` | 위쪽 바에 "← 소개"(`../index.html`) 링크 추가 | 소개 페이지로 돌아가기 |
| `index.html` | `#py-java-note` 문구를 "로컬 서버 필요, 웹 데모에서는 Python · C · SQL만" 으로 변경 | `실행.bat` 안내는 웹 데모에 맞지 않음 |
| `index.html` | `<script src="vendor/vendor.js">` 제거 | `vendor/`를 올리지 않아 매번 404가 나므로. Pyodide 0.27.2 · sql.js 1.10.3은 `assets.js`가 처음 쓸 때 CDN(jsDelivr, 버전 고정)에서 받음 |
| `trace-editor.js` | 처음 언어 기본값 `java` → `py` | 첫 화면에서 Python 예제가 채워진 채 바로 실행할 수 있게 |
| `javaclient.js` | `javaTrace()` 맨 앞에서 `CV_STATIC_HOSTING`이면 `fetch` 없이 `{ ok: false, fatal: '...로컬 서버가 필요해요...' }` 반환 | 없는 API로 요청해 서버 오류(404/501)가 나는 대신 안내 문구를 보여주기 위해 |

`share.js`의 `file://` 안내 문구에는 `실행.bat`이 남아 있지만, 웹 주소로 열면 나오지 않는 문구라 그대로 두었다.
