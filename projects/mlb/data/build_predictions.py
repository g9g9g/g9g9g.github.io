"""mlb_data_pipeLine 저장소의 2026-07-19_prediction.csv/.txt 를 predictions-2026-07-19.json 으로 옮긴다.

사용: python -I build_predictions.py <mlb_data_pipeLine 클론 경로>
값은 계산하지 않고 그대로 옮긴다. 영문 팀명과 더블헤더 표기는 .txt 에서, 나머지는 .csv 에서 가져온다.
"""
import csv, json, os, re, sys

src = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
TEAM_KO = {  # 원본 app.py 의 TEAM_KO 중 이 날짜에 쓰이는 짧은 이름 (영문 -> 한글 매칭용)
    "Arizona Diamondbacks": "다이아몬드백스", "Atlanta Braves": "브레이브스", "Baltimore Orioles": "오리올스",
    "Boston Red Sox": "레드삭스", "Chicago Cubs": "컵스", "Chicago White Sox": "화이트삭스",
    "Cincinnati Reds": "레즈", "Cleveland Guardians": "가디언스", "Colorado Rockies": "로키스",
    "Detroit Tigers": "타이거스", "Houston Astros": "애스트로스", "Kansas City Royals": "로열스",
    "Los Angeles Angels": "에인절스", "Los Angeles Dodgers": "다저스", "Miami Marlins": "말린스",
    "Milwaukee Brewers": "브루어스", "Minnesota Twins": "트윈스", "New York Mets": "메츠",
    "New York Yankees": "양키스", "Athletics": "애슬레틱스", "Philadelphia Phillies": "필리스",
    "Pittsburgh Pirates": "파이리츠", "San Diego Padres": "파드리스", "San Francisco Giants": "자이언츠",
    "Seattle Mariners": "매리너스", "St. Louis Cardinals": "카디널스", "Tampa Bay Rays": "레이스",
    "Texas Rangers": "레인저스", "Toronto Blue Jays": "블루제이스", "Washington Nationals": "내셔널스",
}

txt_rows = []
with open(os.path.join(src, "2026-07-19_prediction.txt"), encoding="utf-8") as f:
    lines = f.read().splitlines()
model_desc = lines[1].strip("() ")
for line in lines:
    m = re.match(r"^(.+?)\s{2,}(.+?)\s{2,}(.+?)\s{2,}(.+?)\s{2,}([\d.]+)%\s+(home|away)$", line)
    if not m:
        continue
    away, home = m.group(1).strip(), m.group(2).strip()
    dh = re.search(r"\((\d)차전\)", home)
    home_team = re.sub(r"\s*\(\d차전\)", "", home)
    txt_rows.append({"away": away, "home": home_team, "game": int(dh.group(1)) if dh else None,
                     "prob": float(m.group(5)), "pick": m.group(6)})

games = []
with open(os.path.join(src, "2026-07-19_prediction.csv"), encoding="utf-8-sig") as f:
    for r in csv.DictReader(f):
        prob = float(r["홈팀승률(%)"])
        match = [t for t in txt_rows if t["prob"] == prob and r["홈팀"].endswith(TEAM_KO[t["home"]])]
        assert len(match) == 1, r
        t = match[0]
        games.append({
            "start_kst": r["경기시작(한국시간)"], "start_et": r["경기시작(현지ET)"],
            "away": t["away"], "home": t["home"], "away_ko": r["원정팀"], "home_ko": r["홈팀"],
            "doubleheader_game": t["game"],
            "away_sp": r["원정선발"] or None, "home_sp": r["홈선발"] or None,
            "home_win_pct": prob, "pick": t["pick"],
        })
assert len(games) == len(txt_rows)
out = {"date": "2026-07-19", "model": model_desc,
       "source": "g9g9g/mlb_data_pipeLine: 2026-07-19_prediction.csv, 2026-07-19_prediction.txt",
       "games": games}
with open(os.path.join(here, "predictions-2026-07-19.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print(len(games), "games")
