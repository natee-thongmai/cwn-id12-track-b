# MEDIA-OPEN · TC-SEC-1 (3) · needs git, ffmpeg, ffprobe · writes media bytes only (the same bytes already stored in .git/objects) outside the repo
# opens the "  media:" lines only ("  media-skip:" lines are not reviewed, see the scope table)
SEC_OUT=/tmp/sec-check-2.txt
# run (2) must have passed with paths shown (round 9): otherwise its media lines carry "[path withheld]" and nothing is opened
grep -qx 'PATHS shown' "$SEC_OUT" && grep -qx 'TC-SEC-1 PASS' "$SEC_OUT" || { echo "MEDIA-OPEN STOP run (2) is not PASS with PATHS shown"; exit 1; }
REVIEW_DIR=$(mktemp -d /tmp/sec-media.XXXXXX)
sed -n 's/^  media: //p' "$SEC_OUT" | while read -r b c p; do
  [ "$(git rev-parse "$c:$p")" = "$b" ] || echo "MISMATCH $b"          # PASS: never printed
  ext=${p##*.}; git cat-file blob "$b" > "$REVIEW_DIR/$b.${ext,,}" && [ -s "$REVIEW_DIR/$b.${ext,,}" ] \
    || { echo "MISMATCH $b cat-file"; rm -f "$REVIEW_DIR/$b.${ext,,}"; }    # PASS: never printed (a failed copy is not counted as opened)
done
echo "OPENED $(ls "$REVIEW_DIR" | wc -l) of $(sed -n 's/^MEDIA review=\([0-9]*\) .*/\1/p' "$SEC_OUT")"   # PASS: the two numbers are equal
# still image (png/jpg/jpeg/webp): open $REVIEW_DIR/<blob>.<ext> and view the whole image at 100 %
# gif/mp4/webm: extract the frames at 0 %, 25 %, 50 %, 75 %, 100 % of the duration and view each
for f in "$REVIEW_DIR"/*.gif "$REVIEW_DIR"/*.mp4 "$REVIEW_DIR"/*.webm; do
  [ -e "$f" ] || continue
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f") && [ -n "$d" ] || { echo "FRAME-ERROR $f duration"; continue; }
  for q in 0 25 50 75 100; do
    t=$(awk -v d="$d" -v q="$q" 'BEGIN { t = d * q / 100; if (q == 100) t = d - 0.05; if (t < 0) t = 0; print t }')
    ffmpeg -v error -y -ss "$t" -i "$f" -frames:v 1 "${f%.*}_q$q.png" && [ -s "${f%.*}_q$q.png" ] || echo "FRAME-ERROR $f q=$q"
  done
done   # PASS: no MISMATCH and no FRAME-ERROR line (a FRAME-ERROR blob cannot be marked ไม่พบ; fix the tool and rerun)
# after the table is written: rm -rf "$REVIEW_DIR"
