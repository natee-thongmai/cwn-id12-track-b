#!/bin/sh
set -eu
cd "${1:-.}"
for phase in train eval; do
  [ -f "frames/${phase}_0001.jpg" ] || { echo "missing $phase frames" >&2; exit 1; }
  tmp="${phase}.tmp.mp4"
  for crf in 28 32; do
    ffmpeg -v error -y -framerate 1 -i "frames/${phase}_%04d.jpg" -vf scale=1280:720 -c:v libx264 -crf "$crf" -preset slow -pix_fmt yuv420p "$tmp"
    if python3 - "$tmp" <<'PY'
import json,os,subprocess,sys
p=sys.argv[1]
i=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,width,height,r_frame_rate:format=duration','-of','json',p]))
s=i['streams'][0]
sys.exit(not (s['codec_name']=='h264' and s['width']==1280 and s['height']==720 and s['r_frame_rate']=='1/1' and float(i['format']['duration'])<=180 and os.path.getsize(p)<=10*1024*1024))
PY
    then mv "$tmp" "${phase}.mp4"; break; fi
  done
  [ ! -f "$tmp" ] || { rm -f "$tmp"; echo 'timelapse validation failed' >&2; exit 1; }
done
