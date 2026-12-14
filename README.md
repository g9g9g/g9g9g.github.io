# 포트폴리오 사이트

개인 포트폴리오. 허브 페이지(프로젝트 목록)와 프로젝트별 페이지로 이루어져 있고, 앱 프로젝트 페이지 맨 위에는 실제 앱 화면을 따라 만든 클릭 가능한 프로토타입이 있다.

서버, DB, API 키, 빌드 도구 없이 동작하는 정적 사이트다. 저장소 루트를 그대로 정적 호스팅하면 된다.

## 폴더 구조

```
index.html              허브 (이름·한 줄 소개, 프로젝트 목록 카드, 기술 스택, 연락처)
site.config.js          이름, 한 줄 소개, GitHub, 이메일, 추가 링크 (페이지가 data-site 속성으로 가져다 씀)
assets/
  site.css              공통 디자인 토큰과 컴포넌트 (색, 간격, 글꼴, 카드, 버튼, 탭, 라이트/다크)
  site.js               공통 스크립트 (테마 전환, site.config.js 값 채우기, 탭 키보드 동작, 연도)
  proto.css, proto.js   앱 프로토타입 공통 틀 (폰 프레임, 화면 이동, 뒤로 가기, 탭 바, 시트·다이얼로그·토스트, 화면 목록). 사용법은 proto.js 상단 주석
projects/
  jjikgogallae/         찍고갈래?          (웹 프레임 편집기 데모)
  study-algo/           study_algo        (소개 페이지 + app/ 실제 코드 시각화 도구)
  mlb/                  MLB 승부 예측      (정적 대시보드 데모, data/에 원본 저장소에서 옮긴 JSON)
  crescendo/            Crescendo         (변환 파이프라인, CI/CD 다이어그램 데모)
  campung/              캠펑               (POI 충돌 회피, 위치 공유 데모)
  helloworld/           HelloWorld        (부부 연동, 임신 주차 계산, 카드 플립, 차트 데모)
  shinsegae/            신세계 퓨처앤드림 아카데미 (기획 사례 카드)
  _template/            새 프로젝트 페이지 틀 (프로토타입 예시 화면 포함, 사이트에 링크하지 않음)
```

## 구조와 작성 규칙

- 모든 경로는 상대 경로로 쓴다. 프로젝트 페이지는 공통 파일을 `../../assets/site.css`, `../../assets/site.js`, `../../site.config.js`로 불러온다.
- 새 프로젝트 페이지는 `projects/_template/`을 `projects/<slug>/`로 복사해 `[ ]` 부분을 채운다. 순서는 개요(제목, 역할, 한 줄) → 프로토타입(`<section class="section proto-section" id="prototype">`, 바로 사용) → 설명(문제, 해결, 내가 한 일, 구현 내용) → 링크. 앱이 아닌 기획 프로젝트는 프로토타입 섹션을 뺀다.
- 페이지 상단에는 `<nav class="breadcrumb" aria-label="현재 위치">`로 "← 허브로" 링크와 현재 프로젝트 이름을 둔다.
- 앱 프로토타입은 `assets/proto.css`, `assets/proto.js`를 불러와 `<div class="proto" data-proto>` 안에 화면(`data-screen`)을 HTML로 쓴다. 화면 이동은 `data-go`, 뒤로는 `data-back`, 탭은 `data-tab`, 시트·다이얼로그는 `data-sheet-open`/`data-dialog-open`, 토스트는 `data-toast`. 앱 색은 `.proto` 요소에 `--app-*` CSS 변수로 지정한다(사이트 테마와 무관). 화면마다 `data-owner="me|team"`으로 내가 구현한 화면/팀원 구현 화면을 표시한다.
- 데모 코드는 같은 폴더의 `demo.js`, `demo.css`에 두고, 스타일은 `#demo` 아래로 범위를 좁힌다. `assets/site.css`의 전역 선택자를 덮어쓰지 않는다.
- 데모는 서버나 API 키 없이 브라우저에서만 동작해야 한다. 데이터가 필요하면 폴더 안에 정적 JSON으로 둔다. 외부 라이브러리는 정확한 버전을 고정한 CDN으로 불러온다.
- 이름, 이메일 같은 사이트 정보는 페이지에 직접 쓰지 않고 `data-site="name"`, `data-site="email"`로 `site.config.js` 값을 가져온다. 비밀 값(토큰, 레지스트리 계정, 개인 도메인, 내부 IP)은 어디에도 쓰지 않는다.
- 색은 `var(--text)`, `var(--surface)` 같은 토큰을 써서 라이트/다크 테마를 자동으로 따른다. 테마는 `<html data-theme="light|dark">`로 바뀌고, 지정이 없으면 OS 설정을 따른다.
- 접근성: 제목 순서(h1 → h2 → h3), 키보드로 모든 조작 가능, 포커스 표시 유지, 이미지에 `alt`, 375px 폭에서 가로 스크롤 없음.
- 공통 컴포넌트(`assets/site.css`): `.container`, `.section`, `.btn`, `.card`, `.card-grid`, `.tags`/`.tag`, `.badge`, `.tabs[data-tabs]`(role=tablist/tab/tabpanel), `.note`, `.project-hero`, `.facts`, `.decision`, `.coming-soon`, `.breadcrumb`, `.proto-section`/`.proto-stage`, 허브 카드 `.project-list`/`.project-card`/`.project-art`.
- study_algo 앱(`projects/study-algo/app/`)은 원본 저장소 https://github.com/g9g9g/study_algo 의 정적 파일 복사본이다. 원본과 달라진 점은 `projects/study-algo/app/PORTFOLIO_CHANGES.md`에 있다.

## 로컬에서 미리 보기

```sh
python -m http.server 8000
# 브라우저에서 http://localhost:8000/ 접속
```

`file://`로 열어도 대부분 보이지만, study_algo 앱의 Python 실행(Pyodide 워커)과 MLB 데모의 JSON 읽기는 http로 열어야 확실히 동작한다. study_algo 앱은 처음 실행할 때 고정 버전 CDN에서 Pyodide·sql.js를 받으므로 인터넷 연결이 필요하다.

## GitHub Pages로 공개하기

1. 저장소를 공개로 바꾼다: Settings > General > Danger Zone > Change repository visibility > Public.
   (무료 계정은 공개 저장소에서만 Pages를 쓸 수 있다.)
2. Settings > Pages > Build and deployment에서 Source를 "Deploy from a branch"로, Branch를 `main` / `/ (root)`로 고르고 Save.
3. 몇 분 뒤 `https://g9g9g.github.io/`에서 허브와 각 프로젝트 페이지, 데모가 동작하는지 확인한다. 모든 경로가 상대 경로라 별도 설정은 필요 없다.
