#!/bin/bash
set -eu
dest="$PWD/audio-bin"
mkdir -p "$dest" node_modules/.cache/audio-build
cd node_modules/.cache/audio-build
fetch() {
 if ! echo "$2  $1" | shasum -a 256 -c - >/dev/null 2>&1; then
 curl --retry 3 -fsSL "$3" -o "$1"
 echo "$2  $1" | shasum -a 256 -c -
 fi
}
fetch lame.tar.gz 9e429838b6f7d222c1c8b13aba22adf51a3dbb5e85ef835a1a9dc3d17967bb11 https://downloads.sourceforge.net/project/lame/lame/4.1/lame-4.1.tar.gz
fetch ffmpeg.tar.xz 1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433 https://ffmpeg.org/releases/ffmpeg-9.1.tar.xz
prefix="$PWD/$(uname -m)-4.1-9.1"
jobs=$(sysctl -n hw.ncpu)
if [ ! -f "$prefix/bin/ffprobe" ] || [ ! -f "$prefix/bin/ffmpeg" ]; then
 tar xf lame.tar.gz
 (cd lame-4.1 && ./configure --prefix="$prefix" --disable-shared --disable-frontend --disable-decoder && make -j"$jobs" && make install)
 tar xf ffmpeg.tar.xz
 cd ffmpeg-9.1
 ./configure --prefix="$prefix" --disable-autodetect --disable-network --disable-doc --disable-debug --disable-x86asm --disable-everything \
 --enable-protocol=file --enable-demuxer=matroska,mov,aac,ogg,mp3 --enable-parser=aac,opus,mpegaudio \
 --enable-decoder=aac,opus,vorbis,mp3,mp3float --enable-encoder=libmp3lame --enable-libmp3lame --enable-muxer=mp3 \
 --enable-filter=aresample,aformat,anull --extra-cflags="-I$prefix/include" --extra-ldflags="-L$prefix/lib"
 make -j"$jobs"
 make install
 cd ..
fi
cp "$prefix/bin/ffmpeg" "$prefix/bin/ffprobe" "$dest/"
cp ffmpeg-9.1/COPYING.LGPLv2.1 "$dest/FFmpeg-LICENSE"
cp lame-4.1/COPYING "$dest/LAME-LICENSE"
