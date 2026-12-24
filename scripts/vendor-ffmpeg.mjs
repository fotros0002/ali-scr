import { mkdir, copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
const require=createRequire(import.meta.url);
const ffmpegEntry=require.resolve("@ffmpeg/ffmpeg");
const coreEntry=require.resolve("@ffmpeg/core");
const root=process.cwd();
await mkdir(join(root,"assets/ffmpeg"),{recursive:true});
const candidates=[
  [join(dirname(ffmpegEntry),"umd","ffmpeg.js"),join(root,"assets/ffmpeg/ffmpeg.js")],
  [join(dirname(coreEntry),"dist","umd","ffmpeg-core.js"),join(root,"assets/ffmpeg/ffmpeg-core.js")],
  [join(dirname(coreEntry),"dist","umd","ffmpeg-core.wasm"),join(root,"assets/ffmpeg/ffmpeg-core.wasm")],
  [join(dirname(coreEntry),"dist","umd","ffmpeg-core.worker.js"),join(root,"assets/ffmpeg/ffmpeg-core.worker.js")]
];
for(const [src,dest] of candidates){try{await copyFile(src,dest);console.log("Copied",src)}catch{console.warn("Not found:",src)}}
console.log("FFmpeg assets copied where available. Check assets/ffmpeg before packaging.");