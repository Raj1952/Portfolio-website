import sharp from 'sharp';
import fs from 'node:fs/promises';
import {orbitalAll} from './src/data/orbitalMedia.js';
import {essays} from './src/data/essays.js';
import {createHash} from 'node:crypto';
const previews={},thumbs={};
await fs.mkdir('public/fast',{recursive:true});
async function encode(src,width,height,quality,inline=false){
 const data=await sharp('public'+src).autoOrient().resize({width,height,fit:'inside',withoutEnlargement:true}).webp({quality}).toBuffer();
 if(inline)return 'data:image/webp;base64,'+data.toString('base64');
 const url='/fast/'+createHash('sha256').update(data).digest('hex').slice(0,16)+'.webp';
 await fs.writeFile('public'+url,data);
 return url;
}
const posters={};
for(const {cover} of orbitalAll){
 thumbs[cover]=await encode(cover,108,155,60,true);
 previews[cover]=await encode(cover,380,560,81);
 posters[cover]=await encode(cover,540,810,86);
}
await fs.writeFile('src/data/posters.json',JSON.stringify(posters));
for(const src of new Set(Object.values(essays).flatMap(x=>x.images))){
 previews[src]=await encode(src,1440,1750,82);
 thumbs[src]=await encode(src,48,50,45,true);
}
for(const [id] of JSON.parse(await fs.readFile('src/data/frameList.json'))){
 const src='/proofs/'+id+'.webp';
 previews[src]=await encode(src,520,580,78);
}
const sizes={},blur={};
for(const [src,url] of Object.entries(previews)){
 const im=sharp('public'+url);
 const {width,height}=await im.metadata();
 if(src.startsWith('/proofs/'))blur[src]='data:image/webp;base64,'+(await im.resize(20).webp({quality:36}).toBuffer()).toString('base64');
 else sizes[src]=width+'/'+height;
}
await fs.writeFile('src/data/fast.json',JSON.stringify({previews,sizes,blur}));

await fs.writeFile('src/data/thumbs.json',JSON.stringify(thumbs));
