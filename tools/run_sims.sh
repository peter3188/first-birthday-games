#!/usr/bin/env bash
# 봇 시뮬레이션으로 점수 분포·히든 당첨 빈도를 다시 계산한다.
# 사용: tools/run_sims.sh [하늘 판 수] [장난감 판 수]   (기본 60000 / 30000, 2코어 기준 약 3~4분)
set -euo pipefail
cd "$(dirname "$0")/.."
SKY=${1:-60000}; TOY=${2:-30000}
OUT=tests/sim/out; mkdir -p "$OUT"
H=$((SKY/2)); T=$((TOY/2))
node tests/sim/play_bot.js index.html sky "$H" 1        > "$OUT/s1.json" &
node tests/sim/play_bot.js index.html sky "$H" $((H+1)) > "$OUT/s2.json" &
wait
node tests/sim/play_bot.js index.html toy "$T" 1        > "$OUT/t1.json" &
node tests/sim/play_bot.js index.html toy "$T" $((T+1)) > "$OUT/t2.json" &
wait
node tests/sim/hidden_odds.js
node tests/sim/hidden_min_score.js
