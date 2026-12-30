import sharp from 'sharp';
import {mkdir,writeFile} from 'node:fs/promises';
import {photos, morePhotos} from './src/data/content.js';
await mkdir('public/proofs',{recursive:true});
const gallery={};
for (const {src} of [...photos,...morePhotos]) {
  const key=src.split('/').pop().replace('showcase1 (','s').replace(')','').replace('.','-');
  const {width,height}=await sharp('public'+src).autoOrient()
    .resize({width:1280,height:1400,fit:'inside',withoutEnlargement:true})
    .webp({quality:84}).toFile('public/proofs/'+key+'.webp');
  gallery[key]={src,width,height};
}
await writeFile('src/data/proofs.json',JSON.stringify(gallery,null,2)+'\n');
console.log(Object.keys(gallery).length);
