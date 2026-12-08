#!/bin/sh
# Rebuild the demo video's HLS stream (1080p / 720p / 480p, 4 s fMP4 chunks) from the source MP4.
# fMP4 (CMAF), not MPEG-TS: Video.js 10's <hls-video> engine only plays fMP4 segments.
# The source stays out of git: at ~30 MB it is over Cloudflare Pages' 25 MiB per-file limit.
set -e
cd "$(dirname "$0")/../assets/video"
SRC=${1:-nekohub-showreel.mp4}
rm -rf hls && mkdir hls && cd hls
ffmpeg -v error -y -i "../$SRC" \
  -filter_complex "[0:v]split=3[v1][v2][v3];[v2]scale=-2:720[v2o];[v3]scale=-2:480[v3o]" \
  -map "[v1]" -map "[v2o]" -map "[v3o]" -map 0:a -map 0:a -map 0:a \
  -c:v libx264 -preset slow -profile:v high -pix_fmt yuv420p -g 60 -keyint_min 60 -sc_threshold 0 \
  -b:v:0 1400k -maxrate:v:0 1800k -bufsize:v:0 2800k \
  -b:v:1 800k -maxrate:v:1 1000k -bufsize:v:1 1600k \
  -b:v:2 400k -maxrate:v:2 500k -bufsize:v:2 800k \
  -c:a aac -b:a 96k -ac 2 \
  -f hls -hls_time 4 -hls_playlist_type vod -hls_segment_type fmp4 -hls_fmp4_init_filename init.mp4 \
  -hls_flags independent_segments -hls_segment_filename "%v/seg_%03d.m4s" -master_pl_name master.m3u8 \
  -var_stream_map "v:0,a:0,name:1080p v:1,a:1,name:720p v:2,a:2,name:480p" "%v/index.m3u8"
# Players start on the first variant listed: put 720p first so nobody starts on a 1080p chunk.
awk 'NR<=2{print;next} /^#EXT-X-STREAM-INF/{inf=$0;next} NF{v[$0]=inf} END{split("720p 1080p 480p",o," ");for(i=1;i<=3;i++){k=o[i]"/index.m3u8";print v[k];print k}}' master.m3u8 > master.tmp && mv master.tmp master.m3u8
# Poster frame: the title card, 3 s in
ffmpeg -v error -y -ss 3 -i "../$SRC" -frames:v 1 -vf scale=1280:-1 -q:v 4 ../nekohub-showreel-poster.jpg
echo "HLS written to assets/video/hls"
