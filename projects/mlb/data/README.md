# MLB 데모 데이터

원본: 공개 저장소 https://github.com/g9g9g/mlb_data_pipeLine (커밋 39cd9ec). 값은 새로 계산하지 않고 옮기기만 했다.

- `predictions-2026-07-19.json`: 원본의 `2026-07-19_prediction.csv`(시작 시각, 한글 팀명, 선발, 홈 승률)와 `.txt`(영문 팀명, 더블헤더 차수, 모델 설명)를 `build_predictions.py`로 합친 것. 실행: `python -I build_predictions.py <원본 클론 경로>`.
- `research.json`: 원본 `PROGRESS.md`의 수치를 손으로 옮긴 것. 각 항목의 `ref`는 PROGRESS.md 항목 번호(9, 10, 14, 15, 16, 17, 18, 19, 21번). 자동 실행 단계(`tracking.steps`)는 원본 `run_hourly_update.py`의 `STEPS` 순서를 일반화한 이름이다.
- 원본에는 확률 구간별 캘리브레이션 표나 누적 예측 기록이 커밋되어 있지 않아(`data/`가 .gitignore) 데모에 넣지 않았다.
