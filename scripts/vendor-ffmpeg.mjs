import { mkdir, copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
const require=createRequire(import.meta.url);
const ffmpegEntry=require.resolve("@ffmpeg/ffmpeg");
const coreEntry=require.resolve("@ffmpeg/core");
const root=process.cwd();
const out=join(root,"assets/ffmpeg");
await mkdir(out,{recursive:true});
await copyFile(ffmpegEntry,join(out,"ffmpeg.js"));
const coreDir=dirname(coreEntry);
for(const name of ["ffmpeg-core.js","ffmpeg-core.wasm","ffmpeg-core.worker.js"]){
  try{await copyFile(join(coreDir,name),join(out,name));console.log("Copied",name)}
  catch(error){console.error("Missing",name,"in",coreDir);throw error}
}
console.log("FFmpeg WebAssembly assets are ready.");