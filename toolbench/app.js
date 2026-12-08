const $=s=>document.querySelector(s), out=$('#out');
const field=(label,id,attr='',tag='input')=>`<label for="${id}">${label}</label>`+(tag==='input'?`<input id="${id}" ${attr}>`:`<${tag} id="${id}">${attr}</${tag}>`);
const val=id=>$('#'+id).value;
const say=(t,c='')=>{const p=document.createElement('p');p.textContent=t;p.className=c;out.append(p)};
function save(data,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.textContent='Download '+name;out.append(a)}
const files=()=>{const f=[...$('#file').files];if(!f.length)throw Error('Choose a file first.');return f};
const load=async f=>PDFLib.PDFDocument.load(await f.arrayBuffer());
const savePdf=async(doc,name)=>save(await doc.save(),name,'application/pdf');
const pdfIn=field('PDF file','file','type="file" accept="application/pdf"');
const imgIn=field('Image','file','type="file" accept="image/*"');
function pages(text,total){
  const list=[];
  for(const part of text.split(',')){
    const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    const a=m&&+m[1], b=m&&+(m[2]||m[1]);
    if(!m||a<1||b>total||a>b)throw Error(`Use page numbers from 1 to ${total}, like 1-3, 5.`);
    for(let i=a;i<=b;i++)list.push(i-1);
  }
  return list;
}
async function canvasFrom(file,maxW){
  const img=await createImageBitmap(file), k=maxW?Math.min(1,maxW/img.width):1;
  const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c;
}
const blobOf=(c,type,q)=>new Promise(r=>c.toBlob(r,type,q));
const base=f=>f.name.replace(/\.[^.]+$/,'');

const tools=[
{g:'PDF',n:'Merge PDF',d:'Join several PDFs into one',
 f:field('PDF files (joined in the order shown by your file picker)','file','type="file" accept="application/pdf" multiple'),
 run:async()=>{const f=files();if(f.length<2)throw Error('Choose at least two PDFs.');const doc=await PDFLib.PDFDocument.create();
  for(const x of f){const s=await load(x);(await doc.copyPages(s,s.getPageIndices())).forEach(p=>doc.addPage(p))}await savePdf(doc,'merged.pdf')}},
{g:'PDF',n:'Split PDF',d:'Take out the pages you need',f:pdfIn+field('Pages','range','placeholder="1-3, 5"'),
 run:async()=>{const s=await load(files()[0]), doc=await PDFLib.PDFDocument.create();
  (await doc.copyPages(s,pages(val('range'),s.getPageCount()))).forEach(p=>doc.addPage(p));await savePdf(doc,'pages.pdf')}},
{g:'PDF',n:'JPG to PDF',d:'Turn photos into a PDF',f:field('Images','file','type="file" accept="image/*" multiple'),
 run:async()=>{const doc=await PDFLib.PDFDocument.create();
  for(const x of files()){const c=await canvasFrom(x,2000), j=await doc.embedJpg(await (await blobOf(c,'image/jpeg',.9)).arrayBuffer());
   doc.addPage([j.width,j.height]).drawImage(j,{x:0,y:0,width:j.width,height:j.height})}await savePdf(doc,'images.pdf')}},
{g:'PDF',n:'PDF to JPG',d:'Save each page as a picture',f:pdfIn,
 run:async()=>{const f=files()[0], pdf=await pdfjsLib.getDocument({isEvalSupported:false,data:await f.arrayBuffer()}).promise;
  for(let i=1;i<=pdf.numPages;i++){const p=await pdf.getPage(i), v=p.getViewport({scale:2}), c=document.createElement('canvas');
   c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;
   save(await blobOf(c,'image/jpeg',.9),`${base(f)}-page-${i}.jpg`,'image/jpeg')}}},
{g:'PDF',n:'Rotate PDF',d:'Fix sideways pages',f:pdfIn+field('Turn clockwise','deg','<option value="90">90°</option><option value="180">180°</option><option value="270">270°</option>','select'),
 run:async()=>{const doc=await load(files()[0]);doc.getPages().forEach(p=>p.setRotation(PDFLib.degrees((p.getRotation().angle+ +val('deg'))%360)));await savePdf(doc,'rotated.pdf')}},
{g:'Images',n:'Compress image',d:'Make a photo smaller for forms',f:imgIn+field('Target size in KB','kb','type="number" value="100" min="5"'),
 run:async()=>{const f=files()[0], target=+val('kb')*1024;if(!(target>0))throw Error('Enter a size in KB.');let w=(await createImageBitmap(f)).width,blob;
  for(let n=0;n<12;n++){const c=await canvasFrom(f,w);for(const q of[.9,.75,.6,.45]){blob=await blobOf(c,'image/jpeg',q);if(blob.size<=target)break}
   if(blob.size<=target)break;w=Math.round(w*.8)}
  say(`New size: ${Math.ceil(blob.size/1024)} KB`+(blob.size>target?' (could not reach the target)':''));save(blob,base(f)+'-small.jpg','image/jpeg')}},
{g:'Images',n:'Resize image',d:'Set a new width',f:imgIn+field('Width in pixels (height follows)','w','type="number" value="800" min="1"'),
 run:async()=>{const f=files()[0], img=await createImageBitmap(f), w=+val('w');if(!(w>=1&&w<=10000))throw Error('Enter a width from 1 to 10000.');
  const c=document.createElement('canvas');c.width=w;c.height=Math.max(1,Math.round(img.height*w/img.width));c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  save(await blobOf(c,'image/png'),base(f)+'-resized.png','image/png')}},
{g:'Everyday',n:'EMI calculator',d:'Monthly payment for any loan',f:field('Loan amount (₹)','p','type="number" value="200000"')+field('Interest per year (%)','r','type="number" step="0.01" value="10"')+field('Months','m','type="number" value="36"'),
 run:()=>{const p=+val('p'),r=+val('r')/1200,m=+val('m');if(!(p>0&&r>=0&&m>=1))throw Error('Enter a valid amount, rate and months.');
  const e=r?p*r*(1+r)**m/((1+r)**m-1):p/m, inr=x=>'₹'+Math.round(x).toLocaleString('en-IN');
  say(inr(e)+' per month','big');say(`Total payment ${inr(e*m)}, interest ${inr(e*m-p)}`)}},
{g:'Everyday',n:'QR code maker',d:'For links, text or UPI IDs',f:field('Link or text','t','','textarea'),
 run:()=>{if(!val('t'))throw Error('Type something first.');qr(val('t'),'qr.gif')}},
{g:'Everyday',n:'Word counter',d:'Words and characters',f:field('Your text','t','','textarea'),
 run:()=>{const t=val('t');say(`${(t.trim().match(/\S+/g)||[]).length} words, ${[...t].length} characters`,'big')}},
{g:'Everyday',n:'Password maker',d:'Strong random passwords',f:field('Length','len','type="number" value="16" min="8" max="64"'),
 run:()=>{const n=+val('len');if(!(n>=8&&n<=64))throw Error('Choose a length from 8 to 64.');const s='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*',limit=256-256%s.length;let p='';
  while(p.length<n){const b=crypto.getRandomValues(new Uint8Array(1))[0];if(b<limit)p+=s[b%s.length]}say(p,'big')}}
];

function qr(text,name){qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];const q=qrcode(0,'M');q.addData(text);try{q.make()}catch{throw Error('That text is too long for a QR code.')}
  const url=q.createDataURL(8,32),i=new Image();i.src=url;i.alt='QR code';const a=document.createElement('a');a.href=url;a.download=name;a.textContent='Download '+name;out.append(i,a)}

const num=id=>{const n=parseFloat(val(id));if(!isFinite(n))throw Error('Fill in all the number boxes.');return n};
const need=id=>{const v=val(id).trim();if(!v)throw Error('Fill in: '+$(`label[for="${id}"]`).textContent);return v};
const opts=a=>a.map(o=>`<option>${o}</option>`).join('');
const select=(l,id,a)=>field(l,id,opts(a),'select');
const inr=x=>'₹'+x.toLocaleString('en-IN',{maximumFractionDigits:2});
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);return[c,x]};
const size=(id,min,max)=>{const n=Math.round(num(id));if(n<min||n>max)throw Error(`Use a value from ${min} to ${max}.`);return n};
function cover(img,x,dx,dy,w,h){const k=Math.max(w/img.width,h/img.height),sw=w/k,sh=h/k;x.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,dx,dy,w,h)}
async function saveJpg(c,name,kb){let b;for(let q=.95;q>=.2;q-=.05){b=await blobOf(c,'image/jpeg',q);if(!kb||b.size<=kb*1024)break}
  say(`${c.width} × ${c.height} px, ${(b.size/1024).toFixed(1)} KB`);
  if(kb&&b.size>kb*1024)say(`Could not get under ${kb} KB at this pixel size. Use a smaller width and height.`,'err');save(b,name,'image/jpeg')}
// Maps a point on the page as the reader sees it (from bottom left) onto PDF coordinates.
function view(page){const b=page.getCropBox(),r=((page.getRotation().angle%360)+360)%360,side=r%180!==0;
  return{r,w:side?b.height:b.width,h:side?b.width:b.height,at:(u,v)=>{const[x,y]=r===90?[b.width-v,u]:r===180?[b.width-u,b.height-v]:r===270?[v,b.height-u]:[u,v];return{x:x+b.x,y:y+b.y}}}}
async function textFont(doc,text){const f=await doc.embedFont(PDFLib.StandardFonts.Helvetica);try{f.encodeText(text)}catch{throw Error('This tool supports English letters and numbers only.')}return f}
function sheet(html){const d=document.createElement('div');d.className='doc';d.innerHTML=html;
  const b=document.createElement('button');b.className='btn btn-primary';b.type='button';b.textContent='Print or save as PDF';b.onclick=()=>print();out.append(b,d)}
const rows=(id,count)=>need(id).split('\n').filter(l=>l.trim()).map(l=>{const a=l.split(','),n=a.splice(-count).map(v=>v.trim()===''?NaN:Number(v));
  if(!a.length||n.length<count||n.some(v=>!(v>=0)))throw Error('Check this line: '+l);return[a.join(',').trim(),...n]});
const script=(src,integrity)=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=src;e.integrity=integrity;e.crossOrigin='anonymous';e.onload=ok;e.onerror=()=>{e.remove();no(Error('Could not load. Check your internet and try again.'))};document.head.append(e)});
const dims=(w,h,kb)=>field('Width in pixels','w',`type="number" value="${w}"`)+field('Height in pixels','h',`type="number" value="${h}"`)+field('Maximum size in KB','kb',`type="number" value="${kb}"`);
const units={Length:{metre:1,kilometre:1000,centimetre:.01,inch:.0254,foot:.3048,mile:1609.344},Weight:{kilogram:1,gram:.001,pound:.45359237,quintal:100,tonne:1000},
  Area:{'square metre':1,'square foot':.09290304,'square yard (gaj)':.83612736,acre:4046.8564224,hectare:10000},Temperature:{Celsius:1,Fahrenheit:1,Kelvin:1}};

tools.push(
{g:'Exam forms',n:'Photo resize',d:'Exact pixels, under a KB limit',f:imgIn+dims(200,230,50)+'<p>The photo is cropped from the centre. Check your form for its exact rules.</p>',
 run:async()=>{const f=files()[0],img=await createImageBitmap(f),[c,x]=canvas(size('w',20,4000),size('h',20,4000));cover(img,x,0,0,c.width,c.height);await saveJpg(c,base(f)+'-photo.jpg',size('kb',5,5000))}},
{g:'Exam forms',n:'Signature resize',d:'Clean the paper and resize',f:imgIn+dims(140,60,20)+select('Paper background','clean',['Make it white','Keep as it is']),
 run:async()=>{const f=files()[0];let src=await canvasFrom(f,1600);
  if(val('clean')==='Make it white'){const x=src.getContext('2d'),d=x.getImageData(0,0,src.width,src.height),p=d.data;let x0=src.width,y0=src.height,x1=0,y1=0;
   for(let i=0;i<p.length;i+=4){const ink=p[i]*.3+p[i+1]*.6+p[i+2]*.1<130;if(!ink)p[i]=p[i+1]=p[i+2]=255;else{const a=i/4%src.width,b=Math.floor(i/4/src.width);x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b)}}
   if(x1<=x0||y1<=y0)throw Error('No dark ink found. Use a clearer photo or keep the background.');
   x.putImageData(d,0,0);const[t,tx]=canvas(x1-x0+1,y1-y0+1);tx.drawImage(src,-x0,-y0);src=t}
  const[c,x]=canvas(size('w',20,2000),size('h',20,2000)),k=Math.min(c.width/src.width,c.height/src.height)*.94,w=src.width*k,h=src.height*k;
  x.drawImage(src,(c.width-w)/2,(c.height-h)/2,w,h);await saveJpg(c,base(f)+'-sign.jpg',size('kb',2,2000))}},
{g:'Exam forms',n:'Name and date on photo',d:'Add a white strip below',f:imgIn+field('Name','nm')+field('Date','dt','type="date"')+field('Maximum size in KB','kb','type="number" value="50"'),
 run:async()=>{const f=files()[0],nm=need('nm'),dt=need('dt').split('-').reverse().join('/'),src=await canvasFrom(f,800),band=Math.round(src.width*.22),[c,x]=canvas(src.width,src.height+band);
  x.drawImage(src,0,0);x.fillStyle='#000';x.textAlign='center';x.font=`bold ${Math.round(band*.3)}px Arial`;x.fillText(nm.toUpperCase(),c.width/2,src.height+band*.42,c.width*.94);x.fillText(dt,c.width/2,src.height+band*.82);
  await saveJpg(c,base(f)+'-named.jpg',size('kb',5,5000))}},
{g:'Exam forms',n:'Passport photo sheet',d:'8 photos on a 4×6 inch print',f:imgIn+'<p>Makes 35×45 mm photos. Print at 100% size on 4×6 inch paper.</p>',
 run:async()=>{const img=await createImageBitmap(files()[0]),[c,x]=canvas(1800,1200);
  for(let i=0;i<8;i++){const a=38+i%4*437,b=57+Math.floor(i/4)*555;cover(img,x,a,b,413,531);x.strokeStyle='#999';x.strokeRect(a,b,413,531)}await saveJpg(c,'passport-sheet.jpg')}},
{g:'Exam forms',n:'Age calculator',d:'Age on a cut-off date',f:field('Date of birth','dob','type="date"')+field('Age as on','on','type="date"'),
 run:()=>{const a=new Date(need('dob')),b=new Date(need('on'));if(a>b)throw Error('The date of birth is after the cut-off date.');
  const add=m=>{const y=a.getUTCFullYear(),mo=a.getUTCMonth()+m,last=new Date(Date.UTC(y,mo+1,0)).getUTCDate();return new Date(Date.UTC(y,mo,Math.min(a.getUTCDate(),last)))};
  let m=(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth();if(add(m)>b)m--;
  say(`${Math.floor(m/12)} years, ${m%12} months, ${Math.round((b-add(m))/864e5)} days`,'big')}},

{g:'PDF',n:'Compress PDF',d:'Best for scanned files',f:pdfIn+select('Quality','q',['Balanced','Smallest file','Sharper'])+'<p>Pages become pictures, so text can no longer be selected.</p>',
 run:async()=>{const f=files()[0],[scale,q]={Balanced:[1.5,.7],'Smallest file':[1,.5],Sharper:[2,.82]}[val('q')],pdf=await pdfjsLib.getDocument({isEvalSupported:false,data:await f.arrayBuffer()}).promise,doc=await PDFLib.PDFDocument.create();
  for(let i=1;i<=pdf.numPages;i++){const p=await pdf.getPage(i),real=p.getViewport({scale:1}),v=p.getViewport({scale}),[c,x]=canvas(Math.round(v.width),Math.round(v.height));
   await p.render({canvasContext:x,viewport:v}).promise;const j=await doc.embedJpg(await(await blobOf(c,'image/jpeg',q)).arrayBuffer());doc.addPage([real.width,real.height]).drawImage(j,{x:0,y:0,width:real.width,height:real.height})}
  const data=await doc.save(),kb=n=>Math.ceil(n/1024)+' KB';
  if(data.length>=f.size)return say(`This file is already small (${kb(f.size)}). Compressing would not shrink it.`);
  say(`${kb(f.size)} → ${kb(data.length)}`,'big');save(data,base(f)+'-small.pdf','application/pdf')}},
{g:'PDF',n:'Delete or reorder pages',d:'Keep pages in your order',f:pdfIn+field('Pages to keep, in the new order','range','placeholder="3, 1, 4-6"'),
 run:async()=>{const s=await load(files()[0]),doc=await PDFLib.PDFDocument.create(),list=pages(val('range'),s.getPageCount());
  for(const i of list){const[p]=await doc.copyPages(s,[i]);doc.addPage(p)}await savePdf(doc,'arranged.pdf')}},
{g:'PDF',n:'Add page numbers',d:'Number every page',f:pdfIn,
 run:async()=>{const doc=await load(files()[0]),font=await textFont(doc,'0'),all=doc.getPages();
  all.forEach((p,i)=>{const v=view(p),t=`${i+1} / ${all.length}`;p.drawText(t,{...v.at((v.w-font.widthOfTextAtSize(t,11))/2,20),size:11,font,rotate:PDFLib.degrees(v.r)})});await savePdf(doc,'numbered.pdf')}},
{g:'PDF',n:'Add watermark',d:'Stamp text across pages',f:pdfIn+field('Watermark text','t','placeholder="CONFIDENTIAL"'),
 run:async()=>{const t=need('t'),doc=await load(files()[0]),font=await textFont(doc,t);
  for(const p of doc.getPages()){const v=view(p),s=Math.min(64,v.w*.8/font.widthOfTextAtSize(t,1)),w=font.widthOfTextAtSize(t,s)*Math.SQRT1_2;
   p.drawText(t,{...v.at((v.w-w)/2,(v.h-w)/2),size:s,font,opacity:.2,rotate:PDFLib.degrees(v.r+45)})}await savePdf(doc,'watermarked.pdf')}},
{g:'PDF',n:'Sign PDF',d:'Place your signature image',f:pdfIn+field('Signature image','sig','type="file" accept="image/*"')+field('Page number','pg','type="number" value="1"')+select('Position','pos',['Bottom right','Bottom left','Bottom centre'])+field('Signature width (% of page)','wd','type="number" value="25"'),
 run:async()=>{const doc=await load(files()[0]),s=$('#sig').files[0];if(!s)throw Error('Choose your signature image.');
  const c=await canvasFrom(s,800),x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height);for(let i=0;i<d.data.length;i+=4)if(d.data[i]>180&&d.data[i+1]>180&&d.data[i+2]>180)d.data[i+3]=0;x.putImageData(d,0,0);
  const page=doc.getPages()[size('pg',1,doc.getPageCount())-1],v=view(page),img=await doc.embedPng(await(await blobOf(c,'image/png')).arrayBuffer()),w=v.w*size('wd',5,90)/100,h=w*img.height/img.width,pos=val('pos');
  const u=pos==='Bottom left'?36:pos==='Bottom centre'?(v.w-w)/2:v.w-w-36;page.drawImage(img,{...v.at(u,36),width:w,height:h,rotate:PDFLib.degrees(v.r)});await savePdf(doc,'signed.pdf')}},

{g:'Money',n:'GST calculator',d:'Add or remove GST',f:field('Amount (₹)','a','type="number" step="0.01"')+field('GST rate (%)','r','type="number" step="0.01" value="18"')+select('Amount is','m',['Without GST','With GST']),
 run:()=>{const a=num('a'),r=num('r');if(a<0||r<0)throw Error('Use positive numbers.');const net=val('m')==='With GST'?a/(1+r/100):a,tax=net*r/100;
  say('Total '+inr(net+tax),'big');say(`Before GST ${inr(net)}, GST ${inr(tax)} (CGST ${inr(tax/2)} + SGST ${inr(tax/2)})`)}},
{g:'Money',n:'SIP calculator',d:'Value of monthly investing',f:field('Monthly investment (₹)','p','type="number" value="5000"')+field('Expected return per year (%)','r','type="number" step="0.1" value="12"')+field('Years','y','type="number" value="10"'),
 run:()=>{const p=num('p'),i=num('r')/1200,n=Math.round(num('y')*12);if(p<=0||i<0||n<1)throw Error('Use positive numbers.');const v=i?p*((1+i)**n-1)/i*(1+i):p*n;
  say(inr(Math.round(v)),'big');say(`You invest ${inr(p*n)}. This is an estimate; returns are not guaranteed.`)}},
{g:'Money',n:'FD calculator',d:'Fixed deposit maturity',f:field('Deposit (₹)','p','type="number" value="100000"')+field('Interest per year (%)','r','type="number" step="0.01" value="7"')+field('Years','y','type="number" step="0.25" value="3"'),
 run:()=>{const p=num('p'),r=num('r')/100,y=num('y');if(p<=0||r<0||y<=0)throw Error('Use positive numbers.');const v=p*(1+r/4)**(4*y);
  say(inr(Math.round(v)),'big');say(`Interest ${inr(Math.round(v-p))}, compounded every quarter, before tax.`)}},
{g:'Money',n:'Invoice maker',d:'Bill with GST',f:field('Your business name and address','from','','textarea')+field('Customer name and address','to','','textarea')+field('Invoice number','no')+field('Date','dt','type="date"')+field('Items, one per line: name, quantity, rate','items','','textarea')+field('GST rate (%)','r','type="number" value="18"'),
 run:()=>{const list=rows('items',2),r=num('r'),sub=list.reduce((t,x)=>t+x[1]*x[2],0),tax=sub*r/100;
  sheet(`<h3>Invoice ${esc(need('no'))}</h3><p>Date: ${esc(need('dt').split('-').reverse().join('/'))}</p><h4>From</h4><p>${esc(need('from'))}</p><h4>Bill to</h4><p>${esc(need('to'))}</p><table><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>${list.map(x=>`<tr><td>${esc(x[0])}</td><td>${x[1]}</td><td>${inr(x[2])}</td><td>${inr(x[1]*x[2])}</td></tr>`).join('')}<tr><td colspan="3">Subtotal</td><td>${inr(sub)}</td></tr><tr><td colspan="3">GST ${r}%</td><td>${inr(tax)}</td></tr><tr><th colspan="3">Total</th><th>${inr(sub+tax)}</th></tr></table>`)}},
{g:'Money',n:'Salary slip maker',d:'For small businesses',f:field('Company name','co')+field('Employee name','em')+field('Month','mo','type="month"')+field('Earnings, one per line: name, amount','ea','placeholder="Basic, 15000"','input').replace(/<input id="ea"[^>]*>/,'<textarea id="ea" placeholder="Basic, 15000"></textarea>')+field('Deductions, one per line: name, amount (optional)','de','','textarea'),
 run:()=>{const e=rows('ea',1),d=val('de').trim()?rows('de',1):[],sum=a=>a.reduce((t,x)=>t+x[1],0),table=(t,a)=>`<table><tr><th>${t}</th><th>Amount</th></tr>${a.map(x=>`<tr><td>${esc(x[0])}</td><td>${inr(x[1])}</td></tr>`).join('')}<tr><th>Total</th><th>${inr(sum(a))}</th></tr></table>`;
  sheet(`<h3>${esc(need('co'))}</h3><p>Salary slip for ${esc(need('mo'))}\nEmployee: ${esc(need('em'))}</p>${table('Earnings',e)}${table('Deductions',d)}<h4>Net pay: ${inr(sum(e)-sum(d))}</h4>`)}},
{g:'Money',n:'UPI payment QR',d:'Let customers scan and pay',f:field('UPI ID','pa','placeholder="name@bank"')+field('Payee name','pn')+field('Amount (₹, optional)','am','type="number" step="0.01" min="0"')+'<p>Test it with your own phone and check the name before sharing.</p>',
 run:()=>{const pa=need('pa');if(!/^[\w.\-]+@[\w.\-]+$/.test(pa))throw Error('Enter a UPI ID like name@bank.');
  let u=`upi://pay?pa=${pa}&pn=${encodeURIComponent(need('pn'))}&cu=INR`;if(val('am')){if(!(num('am')>0))throw Error('The amount must be more than zero.');u+='&am='+num('am').toFixed(2)}qr(u,'upi-qr.gif')}},

{g:'Everyday',n:'Resume maker',d:'Clean one-page resume',f:field('Full name','nm')+field('Phone, email, city','ct')+field('About you','ab','','textarea')+field('Work experience','ex','','textarea')+field('Education','ed','','textarea')+field('Skills','sk','','textarea'),
 run:()=>{sheet(`<h3>${esc(need('nm'))}</h3><p>${esc(need('ct'))}</p>`+[['ab','Profile'],['ex','Experience'],['ed','Education'],['sk','Skills']].filter(([i])=>val(i).trim()).map(([i,t])=>`<h4>${t}</h4><p>${esc(val(i).trim())}</p>`).join(''))}},
{g:'Everyday',n:'Unit converter',d:'Length, weight, area, temperature',f:select('Type','k',Object.keys(units))+field('Value','v','type="number" step="any" value="1"')+select('From','a',Object.keys(units.Length))+select('To','b',Object.keys(units.Length)),
 init:()=>{$('#k').onchange=()=>{$('#a').innerHTML=$('#b').innerHTML=opts(Object.keys(units[val('k')]));$('#b').selectedIndex=1};$('#b').selectedIndex=1},
 run:()=>{const k=val('k'),a=val('a'),b=val('b'),v=num('v');let r;
  if(k==='Temperature'){const c=a==='Fahrenheit'?(v-32)*5/9:a==='Kelvin'?v-273.15:v;r=b==='Fahrenheit'?c*9/5+32:b==='Kelvin'?c+273.15:c}else r=v*units[k][a]/units[k][b];
  say(`${v} ${a} = ${+r.toPrecision(8)} ${b}`,'big')}},
{g:'Images',n:'Image to text',d:'Read English text from a photo',f:imgIn+'<p>The first run downloads the text reader, so it takes longer.</p>',
 run:async()=>{const f=files()[0];say('Reading the image…');if(!window.Tesseract)await script('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js','sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F');
  const w=await Tesseract.createWorker('eng');try{const{data}=await w.recognize(f);out.innerHTML='';if(!data.text.trim())return say('No text found in this image.');
   const t=document.createElement('textarea');t.value=data.text;t.rows=10;t.setAttribute('aria-label','Text found');out.append(t)}finally{await w.terminate()}}},
{g:'Images',n:'Image converter',d:'Change to JPG, PNG or WebP',f:imgIn+select('Convert to','to',['JPG','PNG','WebP']),
 run:async()=>{const f=files()[0],to=val('to'),type={JPG:'image/jpeg',PNG:'image/png',WebP:'image/webp'}[to];let c;
  if(to==='JPG')c=await canvasFrom(f);else{const i=await createImageBitmap(f);c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0)}
  save(await blobOf(c,type,.92),`${base(f)}.${to.toLowerCase()}`,type)}}
);
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),2200)}
tools.push(
{g:'Images',n:'Image to Base64',d:'Get data URL for embedding',f:imgIn,
 run:async()=>{const f=files()[0],data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
 
  const pre=document.createElement('pre');pre.textContent=data.slice(0,200)+'… ('+Math.round(data.length/1024)+' KB)';out.append(pre);
  const btn=document.createElement('button');btn.className='btn btn-ghost btn-sm';btn.textContent='Copy full Base64';
  btn.onclick=()=>{navigator.clipboard.writeText(data);toast('Copied')};out.append(btn)}},

{g:'Money',n:'Discount calculator',d:'Final price after discount',f:field('Original price (₹)','p','type="number" step="0.01"')+field('Discount (%)','d','type="number" step="0.1" value="10"'),
 run:()=>{const p=num('p'),d=num('d');if(p<0||d<0)throw Error('Use positive numbers.');
  const off=p*d/100,final=p-off;say(inr(final),'big');say(`You save ${inr(off)} (${d}% off ${inr(p)})`)}},

{g:'Money',n:'Percentage calculator',d:'Quick percent math',f:field('X','a','type="number" step="any"')+field('Y','p','type="number" step="any"')+select('Find','mode',['What is X% of Y','X is what % of Y','Increase Y by X%','Decrease Y by X%']),
 run:()=>{const a=num('a'),p=num('p'),mode=val('mode');
  if(mode==='What is X% of Y')say((a*p/100).toLocaleString('en-IN'),'big');
  else if(mode==='X is what % of Y'){if(!p)throw Error('Cannot divide by zero');say(((a/p)*100).toFixed(2)+'%', 'big')}
  else if(mode==='Increase Y by X%')say((p*(1+a/100)).toLocaleString('en-IN'),'big');
  else say((p*(1-a/100)).toLocaleString('en-IN'),'big')}},

{g:'Everyday',n:'Text case converter',d:'UPPER, lower, Title Case…',f:field('Text','t','','textarea')+select('Convert to','mode',['UPPERCASE','lowercase','Title Case','Sentence case']),
 run:()=>{const t=val('t'),mode=val('mode');let r=t;
  if(mode==='UPPERCASE')r=t.toUpperCase();
  else if(mode==='lowercase')r=t.toLowerCase();
  else if(mode==='Title Case')r=t.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
  else r=t.toLowerCase().replace(/(^\s*\w|[.!?]\s*\w)/g,c=>c.toUpperCase());
  const pre=document.createElement('pre');pre.textContent=r;out.append(pre);
  const btn=document.createElement('button');btn.className='btn btn-ghost btn-sm';btn.textContent='Copy';
  btn.onclick=()=>{navigator.clipboard.writeText(r);toast('Copied')};out.append(btn)}},

{g:'Everyday',n:'JSON formatter',d:'Pretty-print or minify JSON',f:field('JSON','t','','textarea')+select('Mode','mode',['Pretty print','Minify']),
 run:()=>{try{const obj=JSON.parse(val('t'));const r=val('mode')==='Minify'?JSON.stringify(obj):JSON.stringify(obj,null,2);
  const pre=document.createElement('pre');pre.textContent=r;out.append(pre);
  const btn=document.createElement('button');btn.className='btn btn-ghost btn-sm';btn.textContent='Copy';
  btn.onclick=()=>{navigator.clipboard.writeText(r);toast('Copied')};out.append(btn)}catch(e){throw Error('Invalid JSON: '+e.message)}}},

{g:'Everyday',n:'Date difference',d:'Days between two dates',f:field('From date','d1','type="date"')+field('To date','d2','type="date"'),
 run:()=>{const d1=new Date(val('d1')),d2=new Date(val('d2'));if(isNaN(d1)||isNaN(d2))throw Error('Pick both dates.');
  const days=Math.round((d2-d1)/86400000);say(Math.abs(days)+' days','big');say(days>=0?`From ${d1.toLocaleDateString('en-IN')} to ${d2.toLocaleDateString('en-IN')}`:`${d1.toLocaleDateString('en-IN')} is ${-days} days after ${d2.toLocaleDateString('en-IN')}`)}},

{g:'Exam forms',n:'ID photo size',d:'Square photo or small signature',f:imgIn+select('Type','type',['Photo (200×200)','signature (200×60)'])+field('Max size (KB)','kb','type="number" value="30"'),
 run:async()=>{const f=files()[0],type=val('type'),target=size('kb',5,100)*1024;
  const [tw,th]=type.includes('signature')?[200,60]:[200,200];
  const img=await createImageBitmap(f),c=document.createElement('canvas');c.width=tw;c.height=th;
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,tw,th);
  const scale=(type.includes('signature')?Math.min:Math.max)(tw/img.width,th/img.height),sw=tw/scale,sh=th/scale,sx=(img.width-sw)/2,sy=(img.height-sh)/2;
  x.drawImage(img,sx,sy,sw,sh,0,0,tw,th);
  if(type.includes('signature')){const d=x.getImageData(0,0,tw,th);for(let i=0;i<d.data.length;i+=4){const v=d.data[i]*0.3+d.data[i+1]*0.59+d.data[i+2]*0.11;if(v>200)d.data[i+3]=0;else{d.data[i]=d.data[i+1]=d.data[i+2]=30}}x.putImageData(d,0,0)}
  let q=.9,b;for(let i=0;i<10;i++){b=await blobOf(c,type.includes('signature')?'image/png':'image/jpeg',q);if(b.size<=target||q<.15)break;q*=.8}
  const ext=b.type.includes('png')?'png':'jpg';save(await b.arrayBuffer(),'id-image.'+ext,b.type);say(`${tw}×${th} px · ${(b.size/1024).toFixed(1)} KB`)}},

{g:'Images',n:'Bulk compress images',d:'Shrink many photos at once',f:field('Images','file','type="file" accept="image/*" multiple')+field('Target size per image (KB)','kb','type="number" value="150" min="10"'),
 run:async()=>{const list=files(),target=size('kb',10,5000)*1024;if(!list.length)throw Error('Choose images.');
  say(`Compressing ${list.length} image(s)…`);
  for(const f of list){let q=.9,c=await canvasFrom(f,2000),b;
   for(let i=0;i<10;i++){b=await blobOf(c,'image/jpeg',q);if(b.size<=target||q<.2)break;q*=.82}
   if(b.size>target){const k=Math.sqrt(target/b.size);const c2=document.createElement('canvas');c2.width=Math.max(1,Math.round(c.width*k));c2.height=Math.max(1,Math.round(c.height*k));c2.getContext('2d').drawImage(c,0,0,c2.width,c2.height);b=await blobOf(c2,'image/jpeg',.85)}
   save(await b.arrayBuffer(),base(f)+'-small.jpg','image/jpeg')}
  say('Done. Download each file above.')}},

{g:'Images',n:'Remove white background',d:'Simple white/near-white to transparent',f:imgIn+field('Sensitivity (higher = more removed)','sens','type="number" value="30" min="5" max="80"'),
 run:async()=>{const f=files()[0],sens=size('sens',5,80);
  const img=await createImageBitmap(f),c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const x=c.getContext('2d');x.drawImage(img,0,0);const d=x.getImageData(0,0,c.width,c.height);
  for(let i=0;i<d.data.length;i+=4){const r=d.data[i],g=d.data[i+1],b=d.data[i+2];
   if(r>255-sens&&g>255-sens&&b>255-sens)d.data[i+3]=0}
  x.putImageData(d,0,0);const blob=await blobOf(c,'image/png');save(await blob.arrayBuffer(),base(f)+'-transparent.png','image/png');
  say('White areas made transparent. Best for logos and product shots on white.')}},

{g:'Images',n:'Color picker from image',d:'Click a pixel to get its colour',f:imgIn,
 run:async()=>{const f=files()[0],img=await createImageBitmap(f),c=document.createElement('canvas');
  const maxW=480,k=Math.min(1,maxW/img.width);c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  const x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);c.style.cssText='max-width:100%;cursor:crosshair;border-radius:10px;border:1px solid var(--border)';
  out.append(c);const info=document.createElement('p');info.textContent='Click anywhere on the image';out.append(info);
  c.onclick=e=>{const r=c.getBoundingClientRect(),px=Math.floor((e.clientX-r.left)/r.width*c.width),py=Math.floor((e.clientY-r.top)/r.height*c.height);
   const d=x.getImageData(px,py,1,1).data,hex='#'+[d[0],d[1],d[2]].map(v=>v.toString(16).padStart(2,'0')).join('');
   info.innerHTML='';info.append(document.createTextNode(`${hex}  ·  rgb(${d[0]}, ${d[1]}, ${d[2]})  `));
   const btn=document.createElement('button');btn.className='btn btn-ghost btn-sm';btn.textContent='Copy hex';
   btn.onclick=()=>{navigator.clipboard.writeText(hex);toast('Copied')};info.append(btn)}}},

{g:'Everyday',n:'Hash generator',d:'SHA fingerprint of any text',f:field('Text','t','','textarea')+select('Algorithm','alg',['SHA-256','SHA-1','SHA-384','SHA-512']),
 run:async()=>{const t=val('t');if(!t)throw Error('Enter some text.');
  const alg=val('alg'),buf=new TextEncoder().encode(t);
  const hash=await crypto.subtle.digest(alg,buf);const hex=[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('');
  say(hex,'big');
  const btn=document.createElement('button');btn.className='btn btn-ghost btn-sm';btn.textContent='Copy';
  btn.onclick=()=>{navigator.clipboard.writeText(hex);toast('Copied')};out.append(btn)}},

{g:'Everyday',n:'Lorem ipsum',d:'Generate placeholder text',f:field('Paragraphs','n','type="number" value="3" min="1" max="20"'),
 run:()=>{const n=size('n',1,20);
  const words='lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur'.split(' ');
  const paras=[];for(let p=0;p<n;p++){const len=40+Math.floor(Math.random()*30);let s='';for(let i=0;i<len;i++)s+=(i?' ':'')+words[Math.floor(Math.random()*words.length)];
   s=s.charAt(0).toUpperCase()+s.slice(1)+'.';paras.push(s)}
  const text=paras.join('\n\n');const pre=document.createElement('pre');pre.textContent=text;out.append(pre);
  const btn=document.createElement('button');btn.className='btn btn-ghost btn-sm';btn.textContent='Copy';
  btn.onclick=()=>{navigator.clipboard.writeText(text);toast('Copied')};out.append(btn)}},

{g:'Everyday',n:'Unix timestamp',d:'Convert between date and timestamp',f:field('Unix timestamp (seconds)','ts','type="number" placeholder="Leave empty to use now"')+field('Or pick a date','dt','type="datetime-local"'),
 run:()=>{let ts=val('ts'),dt=val('dt');
  if(ts){const d=new Date(+ts*1000);if(isNaN(d))throw Error('Invalid timestamp');say(d.toLocaleString('en-IN',{timeZoneName:'short'}),'big');say('ISO: '+d.toISOString())}
  else if(dt){const d=new Date(dt);say(String(Math.floor(d.getTime()/1000)),'big');say(d.toLocaleString('en-IN'))}
  else{const now=Math.floor(Date.now()/1000);say(String(now),'big');say(new Date().toLocaleString('en-IN',{timeZoneName:'short'}))}}},

{g:'Money',n:'Simple interest',d:'Interest without compounding',f:field('Principal (₹)','p','type="number" value="100000"')+field('Rate per year (%)','r','type="number" step="0.01" value="7"')+field('Years','y','type="number" step="0.25" value="2"'),
 run:()=>{const p=num('p'),r=num('r'),y=num('y');if(p<=0||r<0||y<=0)throw Error('Use positive numbers.');
  const interest=p*r*y/100;say(inr(interest),'big');say(`Total amount ${inr(p+interest)}`)}},

{g:'Money',n:'Currency notes',d:'Break amount into Indian notes',f:field('Amount (₹)','a','type="number" value="2780"'),
 run:()=>{let a=Math.floor(num('a'));if(a<0)throw Error('Use a positive amount.');
  const dens=[500,200,100,50,20,10,5,2,1];const parts=[];
  for(const d of dens){const n=Math.floor(a/d);if(n){parts.push(`${n} × ₹${d}`);a-=n*d}}
  say(parts.join('  +  ')||'₹0','big')}}
);
/* ========== UI / ROUTING ========== */
const $$=s=>[...document.querySelectorAll(s)];
const slug=t=>t.n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const groups=[...new Set(tools.map(t=>t.g))];
let current=null,activeGroup='All',favs=new Set();
try{favs=new Set(JSON.parse(localStorage.getItem('favs')||'[]'))}catch{}
const star=on=>`<svg width="16" height="16" viewBox="0 0 24 24" fill="${on?'currentColor':'none'}" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;

function list(){
  const q=$('#search').value.toLowerCase().trim(),home=$('#home');home.innerHTML='';
  let shown=tools.filter(t=>{
    if(activeGroup==='Favorites'&&!favs.has(slug(t)))return false;
    if(!['All','Favorites'].includes(activeGroup)&&t.g!==activeGroup)return false;
    return (t.n+' '+t.d+' '+t.g).toLowerCase().includes(q);
  });
  if(activeGroup==='All'&&!q)shown.sort((a,b)=>favs.has(slug(b))-favs.has(slug(a)));
  $$('.chip').forEach(c=>{const on=c.dataset.g===activeGroup;c.classList.toggle('active',on);c.setAttribute('aria-pressed',on)});
  if(!shown.length){home.innerHTML='<div class="empty">No tools match. Try another search or category.</div>';return}
  for(const t of shown){
    const id=slug(t),on=favs.has(id),wrap=document.createElement('div');wrap.className='tool-wrap';
    wrap.innerHTML=`<button type="button" class="tool-card"><span class="g">${t.g}</span><strong>${t.n}</strong><span class="d">${t.d}</span></button><button type="button" class="fav${on?' on':''}" aria-pressed="${on}" aria-label="Favorite ${t.n}">${star(on)}</button>`;
    wrap.firstChild.onclick=()=>location.hash=id;
    wrap.lastChild.onclick=()=>{on?favs.delete(id):favs.add(id);try{localStorage.setItem('favs',JSON.stringify([...favs]))}catch{}list();toast(on?'Removed from favorites':'Added to favorites')};
    home.append(wrap);
  }
}
function openList(group){activeGroup=group;$('#search').value='';list();if(location.hash==='#all')route();else location.hash='all'}

const icons={PDF:'pdf',Images:'images','Exam forms':'exam',Money:'money',Everyday:'everyday'};
for(const g of groups){
  const m=tools.filter(t=>t.g===g);
  $('#cats').insertAdjacentHTML('beforeend',`<article class="cat"><img src="images/${icons[g]}.svg" width="320" height="200" alt=""><button type="button" class="cat-title"><strong>${g}</strong> <span>${m.length} tools</span></button><ul>${m.map(t=>`<li><a href="#${slug(t)}">${t.n}</a></li>`).join('')}</ul></article>`);
  $('#cats').lastChild.querySelector('button').onclick=()=>openList(g);
}
for(const g of['All','Favorites',...groups]){
  const c=document.createElement('button');c.type='button';c.className='chip';c.dataset.g=g;c.textContent=g;c.onclick=()=>{activeGroup=g;list()};$('#chips').append(c);
}

function route(){
  const id=decodeURIComponent(location.hash.slice(1)),t=tools.find(x=>slug(x)===id);current=t;
  $('#panel').hidden=!t;$('#all').hidden=id!=='all';$('#landing').hidden=!!t||id==='all';out.innerHTML='';
  if(t){
    $('#name').textContent=t.n;$('#desc').textContent=t.d;
    $('#form').innerHTML=t.f+'<button class="btn btn-primary go" type="submit">Run</button>';t.init?.();
  }
  scrollTo(0,0);
}

/* Theme */
function applyTheme(theme){
  document.documentElement.dataset.theme=theme;
  $('#iconSun').toggleAttribute('hidden',theme==='dark');$('#iconMoon').toggleAttribute('hidden',theme!=='dark');
}
let theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
try{theme=localStorage.getItem('theme')||theme}catch{}
applyTheme(theme);
$('#themeBtn').onclick=()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';applyTheme(next);try{localStorage.setItem('theme',next)}catch{}};

/* Motion */
function motion(still){
  document.documentElement.classList.toggle('still',still);
  $$('img[src^="images/"]').forEach(i=>i.setAttribute('src',i.getAttribute('src').replace(/(-still)?\.svg$/,still?'-still.svg':'.svg')));
  const label=still?'Play motion':'Pause motion';$('#motion').title=label;$('#motion').setAttribute('aria-label',label);$('#motion').setAttribute('aria-pressed',still);
  try{localStorage.setItem('still',still?'1':'')}catch{}
}
$('#motion').onclick=()=>motion(!document.documentElement.classList.contains('still'));
try{if(localStorage.getItem('still'))motion(true)}catch{}

$('#browse').onclick=$('#allBtn').onclick=()=>openList('All');
$('#back').onclick=()=>location.hash='all';
$('#search').oninput=list;

const online=location.protocol.startsWith('http');
const post=(url,body)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
$('#form').onsubmit=async e=>{
  e.preventDefault();const b=$('.go'),tool=slug(current);b.disabled=true;b.textContent='Working…';out.innerHTML='';
  try{await current.run();if(online)post('/api/track',{tool}).catch(()=>{})}
  catch(err){out.innerHTML='';say(/encrypt|password/i.test(err?.message)?'This PDF is password protected. Remove the password and try again.':err?.message||'Something went wrong. Check your internet or try another file.','err')}
  b.disabled=false;b.textContent='Run';
};
$('#fb').onsubmit=async e=>{
  e.preventDefault();const b=e.target.querySelector('button[type="submit"]'),msg=$('#fbMsg');b.disabled=true;msg.textContent='Sending…';
  try{if(!online)throw 0;const r=await post('/api/feedback',{message:val('message'),email:val('email'),website:val('website')});if(!r.ok)throw 0;e.target.reset();msg.textContent='Sent. Thank you.'}
  catch{msg.textContent='Your message could not be sent. Please try again later.'}b.disabled=false;
};

/* Ads, set from the admin dashboard */
async function showAd(){
  const r=await fetch('/api/ads');if(!r.ok)return;
  const ad=await r.json(),box=$('#ad');
  if(ad.mode==='banner'){
    const a=document.createElement('a');a.href=ad.link;a.target='_blank';a.rel='sponsored noopener noreferrer';
    const i=new Image();i.src=ad.image;i.alt=ad.alt;a.append(i);box.append(a);
  }else if(ad.mode==='adsense'){
    const s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';
    s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+ad.client;
    s.onerror=()=>box.hidden=true;document.head.append(s);
    const ins=document.createElement('ins');ins.className='adsbygoogle';ins.style.display='block';
    Object.assign(ins.dataset,{adClient:ad.client,adSlot:ad.slot,adFormat:'auto',fullWidthResponsive:'true'});
    box.append(ins);(window.adsbygoogle=window.adsbygoogle||[]).push({});
  }else return;
  box.hidden=false;
}
if(online)showAd().catch(()=>{});

addEventListener('hashchange',route);
list();route();
$('#count').textContent=tools.length;
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){let n=0;const step=()=>{$('#count').textContent=++n;if(n<tools.length)setTimeout(step,28)};step()}
if('serviceWorker'in navigator&&online)navigator.serviceWorker.register('/sw.js').catch(()=>{});
