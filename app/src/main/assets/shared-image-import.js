/* Shared originals use the same import dialog or prompt-set parser as gallery picks. */
(function () {
 'use strict';
 let serial=0;
 function valid(image){return image&&/^[a-f0-9]{32}\.(png|jpg|webp|gif|bmp)$/.test(image.token)&&Number.isSafeInteger(image.size)&&image.size>0&&image.size<=48*1024*1024&&/^image\//.test(image.mime);}
 function release(image){const bridge=window.AndroidNovelAI;if(bridge&&image&&typeof image.token==='string')bridge.releaseSharedImage(image.token);}
 async function read(image,current){
  const bridge=window.AndroidNovelAI,parts=[];
  if(!valid(image)||!bridge)throw new Error('전달된 이미지를 읽을 수 없습니다.');
  let offset=0;
  while(offset<image.size){
   if(current!==serial)return null;
   const text=bridge.sharedImageChunk(image.token,offset);
   if(!text)throw new Error('이미지 파일을 읽지 못했습니다.');
   const raw=atob(text),bytes=new Uint8Array(raw.length);
   if(!bytes.length||bytes.length>128*1024||offset+bytes.length>image.size)throw new Error('이미지 파일 크기가 맞지 않습니다.');
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   parts.push(bytes);offset+=bytes.length;
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  return current===serial?new File(parts,image.name||'Arca.png',{type:image.mime}):null;
 }
 window.NAISharedImage={
  cancel(){serial++;},
  async open(image){
   const current=++serial;
   try{const file=await read(image,current);if(file&&current===serial)await NAIPromptSet.importFiles([file],{isCurrent:()=>current===serial});}
   catch(error){if(current===serial)toast('이미지 불러오기 실패 · '+(error.message||'알 수 없는 오류'));}
   finally{release(image);}
  },
  async openSet(batch){
   const current=++serial;
   const images=batch&&Array.isArray(batch.images)?batch.images:[];
   try{
    if(!images.length||images.length>200||!images.every(valid)||!window.NAIPromptSet)throw new Error('전달된 프롬프트 세트를 읽을 수 없습니다.');
    await window.NAIPromptSet.importFiles(images,{
     title:batch.title||'Arca 프롬프트 세트',isCurrent:()=>current===serial,
     loadFile:image=>read(image,current)
    });
   }catch(error){if(current===serial)toast('프롬프트 세트 불러오기 실패 · '+(error.message||'알 수 없는 오류'));}
   finally{images.forEach(release);}
  }
 };
})();
