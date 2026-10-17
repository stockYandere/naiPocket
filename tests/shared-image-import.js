const assert=require('assert'),fs=require('fs'),vm=require('vm');
const script=fs.readFileSync('app/src/main/assets/shared-image-import.js','utf8');
function setup(data,reader){
 const imported=[],released=[],errors=[];const bridge={sharedImageChunk:reader||((token,offset)=>Buffer.from(data.subarray(offset,offset+128*1024)).toString('base64')),releaseSharedImage:t=>released.push(t)};
 class FakeFile{constructor(parts,name,options){this.bytes=Buffer.concat(parts.map(p=>Buffer.from(p)));this.name=name;this.type=options.type;}}
 const context={window:{AndroidNovelAI:bridge},File:FakeFile,Uint8Array,Number,atob:s=>Buffer.from(s,'base64').toString('binary'),setTimeout,openMetadataImport:async(f,current)=>{if(current())imported.push(f)},toast:t=>errors.push(t)};
 context.NAIPromptSet=context.window.NAIPromptSet={importFiles:async(files,options)=>{if(options.isCurrent())imported.push(files[0]);}};vm.runInNewContext(script,context);return{api:context.window.NAISharedImage,context,imported,released,errors};
}
(async()=>{
 const bytes=Buffer.alloc(300017);for(let i=0;i<bytes.length;i++)bytes[i]=i%256;
 const image={token:'a'.repeat(32)+'.png',name:'Arca-original.png',mime:'image/png',size:bytes.length};
 const s=setup(bytes);await s.api.open(image);assert.equal(s.imported.length,1);assert.deepEqual(s.imported[0].bytes,bytes);assert.equal(s.imported[0].name,image.name);assert.equal(s.imported[0].type,image.mime);assert.deepEqual(s.released,[image.token]);assert.equal(s.errors.length,0);
 const invalid=setup(bytes);await invalid.api.open({...image,token:'../account.json'});assert.equal(invalid.imported.length,0);assert.equal(invalid.errors.length,1);
 const truncated=setup(bytes,()=>Buffer.alloc(0).toString('base64'));await truncated.api.open(image);assert.equal(truncated.imported.length,0);assert.equal(truncated.errors.length,1);assert.equal(truncated.released.length,1);
 const race=setup(bytes);const first=race.api.open(image);const second=race.api.open({...image,token:'b'.repeat(32)+'.png'});await Promise.all([first,second]);assert.equal(race.imported.length,1);assert.equal(race.released.length,2);
 const cancel=setup(bytes);const pending=cancel.api.open(image);cancel.api.cancel();await pending;assert.equal(cancel.imported.length,0);
 // A new share arriving while metadata is being parsed cannot publish the old modal.
 const parsing=setup(bytes);let ready,finish;const started=new Promise(r=>ready=r),done=new Promise(r=>finish=r);let currentCheck;
 parsing.context.NAIPromptSet.importFiles=async(files,options)=>{currentCheck=options.isCurrent;ready();await done;if(options.isCurrent())parsing.imported.push(files[0])};
 const old=parsing.api.open(image);await started;parsing.api.cancel();assert.equal(currentCheck(),false);finish();await old;assert.equal(parsing.imported.length,0);
 // The actual ordinary importer opens the same options without applying them automatically.
 const html=fs.readFileSync('app/src/main/assets/v01139.html','utf8');
 const importer=html.slice(html.indexOf('async function openMetadataImport('),html.indexOf('function setImportOption('));
 const elements=new Map(),options=[],state={mainPositive:'keep current prompt',characters:[]};
 const meta={width:832,height:1216,mainPositive:'received prompt',mainNegative:'negative',characters:[{positive:'character'}],model:'V4.5',sampler:'k_euler',steps:28,scale:6,hasStructuredMeta:true,seed:123,detectedSummary:'NovelAI',statusLine:'found'};
 const actual=setup(bytes);Object.assign(actual.context,{state,readImageMetadata:async()=>meta,modelLabel:model=>model||"",URL:{createObjectURL:()=> 'blob:original',revokeObjectURL:()=>{}},document:{querySelector:id=>{if(!elements.has(id))elements.set(id,{classList:{remove:()=>{elements.get(id).opened=true}}});return elements.get(id)}},setImportOption:(...args)=>options.push(args),NAISeed:{configureChoice:()=>{}}});
 vm.runInNewContext(importer,actual.context);await actual.api.open(image);await actual.context.openMetadataImport(actual.imported[0],()=>true);
 assert.deepEqual(state.pendingImportFile.bytes,bytes);assert.equal(state.pendingImport.mainPositive,'received prompt');assert.equal(state.mainPositive,'keep current prompt');assert.equal(state.characters.length,0);assert.equal(elements.get('#importModal').opened,true);assert.equal(elements.get('#applyImport').disabled,false);assert(options.find(o=>o[0]==='Characters'&&o[1]&&o[2]));
 const before=state.pendingImportFile;await actual.context.openMetadataImport({name:'old'},()=>false);assert.strictEqual(state.pendingImportFile,before);
 console.log('Shared image import: exact bytes, unified editor dispatch, optional importer, invalid input, truncation, replacement and cancellation passed.');
})().catch(e=>{console.error(e);process.exit(1)});
