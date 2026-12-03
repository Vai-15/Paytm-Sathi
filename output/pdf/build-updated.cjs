const fs = require('node:fs/promises');
const {pathToFileURL} = require('node:url');
(async()=>{
const {Presentation,PresentationFile} = await import(pathToFileURL(require.resolve('@oai/artifact-tool')).href);
const src=await fs.readFile('output/pdf/create_slides.py','utf8');
const p=Presentation.create({slideSize:{width:1280,height:720}});
const navy='#10234B', blue='#007CA6', ink='#162846', muted='#526881';
function box(s,x,y,w,h,t,size,color,bold=false,fill='none'){
 const a=s.shapes.add({geometry:fill==='none'?'textbox':'rect',position:{left:x,top:y,width:w,height:h},fill,line:{fill:'none',width:0}});
 a.text=t;a.text.style={fontFamily:'Arial',fontSize:size,color,bold,verticalAlignment:'middle',insets:{left:fill==='none'?0:12,right:10,top:0,bottom:0}};
}
const cover=p.slides.add(); cover.background.fill=navy;
box(cover,75,85,1100,40,'TRACK 1   /   MERCHANT GROWTH AI',22,'#9BE3F4',true);
box(cover,75,220,1100,110,'Paytm Saathi',76,'#FFFFFF',true);
box(cover,75,338,1100,55,'A growth copilot for small merchants',36,'#FFFFFF');
box(cover,75,558,1100,45,'Hackathon prototype. Synthetic data and simulated campaigns.',22,'#C3D9E8');
for(const block of src.split('\nbase(').slice(1)){
 const [,section,title,n]=block.match(/^'([^']+)','([^']+)',(\d+)/);
 const s=p.slides.add(); s.background.fill='#F5F8FC';
 box(s,0,0,1280,12,'',12,blue,false,blue);
 box(s,72,55,1136,32,section.toUpperCase(),18,blue,true);
 box(s,72,104,1136,62,n==='4'?'System architecture and tech stack':title,44,navy,true);
 if(n==='4'){
 const nodes=[['Merchant','Text or voice'],['Dashboard','React + Recharts'],['Server APIs','Next.js + Zod'],['Analytics','TypeScript + demo JSON']];
 nodes.forEach(([a,b],i)=>{const x=72+i*292;box(s,x,206,250,92,a+'\n'+b,23,navy,true,'#DCEEF6');if(i<3)box(s,x+254,225,34,50,'→',30,blue,true);});
 box(s,656,303,32,40,'↓',29,blue,true);
 box(s,656,345,542,92,'Copilot  /  Gemini with Groq fallback\nUses approved tools to request analytics evidence.',22,navy,false,'#E5ECF8');
 box(s,72,345,540,92,'Campaign approval\nServer rechecks opt-in and simulates the outcome.',22,navy,false,'#E5ECF8');
 box(s,72,303,570,40,'Campaign requests go through the same server APIs.',20,muted);
 box(s,72,493,1136,65,'The dashboard returns calculated insights directly. Copilot explains evidence on demand.',24,ink);
 box(s,72,586,1136,42,'Prototype uses synthetic data. Campaign delivery is simulated.',20,muted);
 }else{
  [...block.matchAll(/y=item\(y,'([^']+)','([^']+)'\)/g)].forEach((m,i)=>{let y=202+i*119;box(s,72,y,1136,31,m[1],26,blue,true);box(s,72,y+35,1120,62,m[2],23,ink);});
  const note=block.match(/text\(62,9\d,'([^']+)'/); if(note)box(s,72,590,1136,42,note[1],19,muted);
 }
 box(s,72,667,1100,25,'PAYTM SAATHI   /   TRACK 1 MERCHANT GROWTH AI',14,muted);
 box(s,1170,667,40,25,n.padStart(2,'0'),14,muted);
}
const ppt=await PresentationFile.exportPptx(p);
await ppt.save('output/pdf/Paytm_Saathi_Track1_Updated.pptx');
const png=await p.export({slide:p.slides.items[3],format:'png',scale:.8});
await fs.writeFile('output/pdf/technology-preview.png',new Uint8Array(await png.arrayBuffer()));
})().catch(e=>{console.error(e);process.exitCode=1});
