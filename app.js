'use strict';
const app=document.getElementById('app');
const MODES={
 quick:{name:'Quick Check',mins:35,sets:1,lang:2,tasks:1,mc:36,desc:'36 ข้อ + เขียน 1 งาน'},
 standard:{name:'Standard Placement',mins:75,sets:2,lang:3,tasks:2,mc:66,desc:'66 ข้อ + เขียน 2 งาน'},
 marathon:{name:'Intensive Challenge',mins:150,sets:4,lang:6,tasks:2,mc:132,desc:'132 ข้อ + เขียน 2 งาน'}
};
const STAGES=['Listening','Reading','Language Use','Written Response'];
const labels=['Pre-A1','A1','A2','B1','B2','C1','C2'];
const messages=['สู้ ๆ นะ ทำได้แน่!','เชื่อมั่นในตัวเองนะ!','อีกนิดเดียว เก่งมาก ๆ!','ค่อย ๆ คิดนะ ไม่ต้องรีบ','ขอให้คะแนนพัฒนาขึ้นมากกว่ารอบก่อนนะ!','สู้ ๆ นะ! ทำวนไปอีก!'];
let mode='standard',exam=null,timer=null,screen='home',playing=false,currentUtterance=null,currentAudio=null,history=readLocal('ep-history',[]),activeResult=null;
const esc=x=>String(x??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
function readLocal(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function writeLocal(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
function shuffle(a){let b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
function choose(arr,n,old){return [...shuffle(arr.filter(o=>!old.includes(o.id))),...shuffle(arr.filter(o=>old.includes(o.id)))].slice(0,n)}
function stopAudio(){let a=currentAudio;currentAudio=null;if(a){a.pause();a.src=''}currentUtterance=null;if('speechSynthesis' in window)window.speechSynthesis.cancel();playing=false}


function playRecording(id,onEnd,onError,onStart){
 stopAudio();const a=new Audio('audio/'+id+'.mp3');currentAudio=a;playing=true;let started=false;
 a.onplaying=()=>{if(currentAudio===a&&!started){started=true;onStart?.()}};
 a.onended=()=>{if(currentAudio===a){playing=false;currentAudio=null;onEnd?.()}};
 const fail=()=>{if(currentAudio===a){playing=false;currentAudio=null;onError?.()}};
 a.onerror=fail;a.play().catch(fail);
}

function nav(which){document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n.id===which));}
function scrollTop(){window.scrollTo({top:0,behavior:'instant'})}
// Google Sheets integration: paste the deployed Apps Script /exec URL here.
// Do not put the teacher's class code in this public source file.
const SHEET_WEB_APP = 'https://script.google.com/macros/s/AKfycbwji5OQfyVGgc0xb8oVZ5CpZfuOy4ZtrUBXrOQdkyZ7tVMBX9fjINvx8Wtaav6oma05Bw/exec';
let pendingClassCode = '';
const syncInFlight = new Set();
function sheetsEnabled(){return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(SHEET_WEB_APP)}
function randomHex(n){const a=new Uint8Array(n);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('')}
function schoolFields(prefix,student={},includeCheckbox=false){
 return `<div class="note" style="background:#f1f5fb;border:1px solid #dce6f2;color:var(--ink);margin:13px 0"><b>ส่งผลการฝึกให้ครู (ไม่บังคับ)</b>
 <p class="small muted">เมื่อเลือกส่ง ระบบส่งชื่อ รหัสผู้เรียน/ชั้น (ถ้ากรอก) คะแนน และงานเขียนให้ครูผู้ดูแลใน Google Sheets ส่วนตัว ข้อมูลเป็นผลฝึกซ้อม ไม่ใช่ผลสอบทางการ</p>
 <div class="rubric-grid" style="margin-top:12px">
 <label>รหัสนักเรียน (ไม่บังคับ)<input id="${prefix}Id" maxlength="30" autocomplete="off" placeholder="เช่น 12345" value="${esc(student.id||'')}" style="display:block;width:100%;padding:9px;border:1px solid var(--line);border-radius:8px"></label>
 <label>ชั้น / ห้อง (ไม่บังคับ)<input id="${prefix}Room" maxlength="30" autocomplete="off" placeholder="เช่น ม.5/1" value="${esc(student.room||'')}" style="display:block;width:100%;padding:9px;border:1px solid var(--line);border-radius:8px"></label>
 <label>รหัสส่งผลที่ครูแจ้ง<input id="${prefix}Code" type="password" maxlength="80" autocomplete="off" placeholder="รหัสจากครู" style="display:block;width:100%;padding:9px;border:1px solid var(--line);border-radius:8px"></label>
 </div><label style="display:flex;align-items:flex-start;gap:8px"><input type="checkbox" id="${prefix}Consent" style="margin-top:7px"> <span>${includeCheckbox?'ตกลงส่งผลและคำตอบงานเขียนให้ครูอัตโนมัติเมื่อจบข้อสอบ':'ตกลงส่งผลและคำตอบงานเขียนให้ครู'}</span></label></div>`
}
function collectStudent(prefix){return {id:document.getElementById(prefix+'Id')?.value.trim()||'',room:document.getElementById(prefix+'Room')?.value.trim()||'',consent:!!document.getElementById(prefix+'Consent')?.checked}}
function getClassCode(prefix){return document.getElementById(prefix+'Code')?.value.trim()||''}
function receiptStatus(r,receipt){
 return new Promise((resolve,reject)=>{
   if(!sheetsEnabled()){reject(new Error('not configured'));return}
   const cb='__epReceipt_'+randomHex(12),script=document.createElement('script'),url=new URL(SHEET_WEB_APP);
   let settled=false;const clean=()=>{if(settled)return false;settled=true;clearTimeout(timeout);delete window[cb];script.remove();return true};
   const timeout=setTimeout(()=>{if(clean())reject(new Error('receipt timeout'))},7000);
   window[cb]=value=>{if(clean())resolve(value?.recorded===true)};
   script.onerror=()=>{if(clean())reject(new Error('receipt read failed'))};
   url.searchParams.set('callback',cb);url.searchParams.set('attempt',r.id);url.searchParams.set('receipt',receipt);url.searchParams.set('_',Date.now());script.src=url.href;document.head.appendChild(script);
 });
}
function setSyncLabel(r,msg){
 if(activeResult?.id!==r.id||screen!=='result')return;
 const el=document.querySelector('#sheetStatus');if(el)el.textContent=msg;
 const btn=document.querySelector('#sendTeacher');if(btn)btn.disabled=syncInFlight.has(r.id)||r.sheetState==='sent';
}
async function sendToTeacher(r,classCode){
 if(!sheetsEnabled()||r.sheetState==='sent'||syncInFlight.has(r.id))return;
 if(!classCode||!r.student?.consent||!r.name||r.name==='ผู้เรียน'){setSyncLabel(r,'กรุณาระบุชื่อผู้สอบ รหัสส่งผล และยืนยันการส่ง');return}
 r.receipt=r.receipt||randomHex(24);r.sheetState='pending';syncInFlight.add(r.id);writeLocal('ep-history',history);
 setSyncLabel(r,'กำลังส่งผลและตรวจสอบการบันทึก...');
 try{
   const payload={attempt:r.id,receipt:r.receipt,studentName:r.name,studentId:r.student.id||'',room:r.student.room||'',submittedAt:new Date(r.at).toISOString(),mode:r.mode,minutes:r.elapsed,timed:r.timed===true,
     listening:{correct:r.ls.correct,total:r.ls.total,level:labels[r.ls.level]},
     reading:{correct:r.rs.correct,total:r.rs.total,level:labels[r.rs.level]},
     language:{correct:r.us.correct,total:r.us.total,level:labels[r.us.level]},
     provisional:labels[r.overall],
     writing:(r.writing||[]).slice(0,2).map(w=>({title:w.title,text:w.text,level:LEVELS[w.level],response:w.response})),consent:true};
   // A no-CORS POST is not proof that the row exists. Verify with a read-only receipt lookup.
   const body=new URLSearchParams({classCode,payload:JSON.stringify(payload)});
   const controller=new AbortController(),limit=setTimeout(()=>controller.abort(),12000);
   try{await fetch(SHEET_WEB_APP,{method:'POST',mode:'no-cors',credentials:'omit',redirect:'follow',body,signal:controller.signal})}catch{}finally{clearTimeout(limit);}
   let confirmed=false;
   for(let i=0;i<3;i++){try{if(await receiptStatus(r,r.receipt)){confirmed=true;break}}catch{}if(i<2)await new Promise(resolve=>setTimeout(resolve,1800))}
   r.sheetState=confirmed?'sent':'unconfirmed';writeLocal('ep-history',history);
   setSyncLabel(r,confirmed?'✓ ส่งผลให้ครูแล้ว · ยืนยันว่าบันทึกในชีตสำเร็จ':'ยังยืนยันการบันทึกไม่ได้ โปรดตรวจสอบรหัสหรืออินเทอร์เน็ตแล้วกดส่งอีกครั้ง (ไม่สร้างแถวซ้ำ)');
 }catch{r.sheetState='unconfirmed';writeLocal('ep-history',history);setSyncLabel(r,'ส่งไม่สำเร็จ โปรดลองใหม่')}
 finally{syncInFlight.delete(r.id);if(activeResult?.id===r.id&&screen==='result'){const b=document.querySelector('#sendTeacher');if(b)b.disabled=r.sheetState==='sent';}}
}
function printReport(r,overall,g){
 const previous=document.getElementById('ep-print-report');if(previous)previous.remove();
 const el=document.createElement('section');el.id='ep-print-report';
 const level=labels[overall]||'—',stamp=new Date(r.at).toLocaleString('th-TH');
 const rows=[['Listening',r.ls],['Reading',r.rs],['Language Use',r.us]];
 el.innerHTML=`<style>
 #ep-print-report{display:none;}
 @page{size:A4 portrait;margin:14mm}
 @media print{html,body{background:#fff!important;color:#172e4d!important;margin:0!important;padding:0!important;font-family:Arial,"Noto Sans Thai",sans-serif!important;line-height:1.5}
 body>*:not(#ep-print-report){display:none!important}
 #ep-print-report{display:block!important;width:100%;max-width:182mm;padding:3mm;font-size:12pt;color:#172e4d;-webkit-print-color-adjust:exact;print-color-adjust:exact}
 #ep-print-report *{box-sizing:border-box}
 #ep-print-report .rp-head{border-bottom:3px solid #255fc9;padding-bottom:6mm;display:flex;justify-content:space-between;align-items:center;gap:8mm}
 #ep-print-report .rp-head img{height:28mm;object-fit:contain}
 #ep-print-report .rp-head h1{font-size:22pt;line-height:1.15;letter-spacing:0;margin:1.5mm 0}
 #ep-print-report .rp-head small{font-size:10pt;color:#415670;font-weight:bold;letter-spacing:1px}
 #ep-print-report .rp-meta{display:grid;grid-template-columns:1fr 1fr;gap:3mm 6mm;margin:7mm 0;font-size:11pt;overflow-wrap:anywhere}
 #ep-print-report .rp-score{background:#eff5ff;border:1px solid #a6bfeb;padding:6mm;display:flex;justify-content:space-between;align-items:center;gap:6mm;margin:5mm 0}
 #ep-print-report .rp-level{font-size:38pt;line-height:1;font-weight:800;color:#17488e}
 #ep-print-report table{width:100%;border-collapse:collapse;margin:5mm 0;font-size:11pt;table-layout:auto}
 #ep-print-report th{background:#17375c;color:#fff;text-align:left;font-weight:bold}
 #ep-print-report td,#ep-print-report th{padding:3mm;border-bottom:1px solid #d3dfed}
 #ep-print-report .rp-small{font-size:10pt;color:#50637d;margin:4mm 0}
 #ep-print-report .rp-foot{border-top:1px solid #cbd9ea;margin-top:6mm;padding-top:3mm;font-size:9pt;color:#52647b}
 #ep-print-report .rp-meta,#ep-print-report .rp-score,#ep-print-report table,#ep-print-report .rp-head{break-inside:avoid}
 }
 </style>
 <div class="rp-head"><div><small>DSN SPECIAL PROGRAM</small><h1>English Placement Lab</h1><b>รายงานผลการฝึกประเมินภาษาอังกฤษ</b><br><span style="font-size:11pt">English Practice Assessment Report</span></div><img src="pp-buddy.webp" alt="Buddy"></div>
 <div class="rp-meta"><span><b>ชื่อผู้สอบ:</b> ${esc(r.name)}</span><span><b>รหัสผู้เรียน:</b> ${esc(r.student?.id||'—')}</span><span><b>ชั้น/ห้อง:</b> ${esc(r.student?.room||'—')}</span><span><b>วันที่สอบ:</b> ${esc(stamp)}</span><span><b>รูปแบบ:</b> ${esc(MODES[r.mode].name)}</span><span><b>เวลาที่ใช้:</b> ${r.elapsed} นาที</span><span><b>Attempt ID:</b> ${esc(r.id)}</span></div>
 <div class="rp-score"><div><b>ระดับ CEFR โดยประมาณ</b><br>${g===null?'รอประเมิน Writing / Provisional':'รวมผล Writing ที่กรอกในเครื่อง (ยังไม่ยืนยันโดยระบบ)'}</div><div class="rp-level">${level}</div><div style="text-align:right"><b style="font-size:22pt">${r.pct}%</b><br>${r.correct}/${r.total} ข้อปรนัย</div></div>
 <h2 style="font-size:15pt;margin-top:7mm">ผลการประเมินรายทักษะ</h2><table><thead><tr><th>Skill</th><th>คะแนน</th><th>ระดับโดยประมาณ</th></tr></thead><tbody>${rows.map(([name,s])=>`<tr><td>${name}</td><td>${s.correct}/${s.total} (${s.pct}%)</td><td>${esc(labels[s.level])}</td></tr>`).join('')}<tr><td>Written Response</td><td>${(r.writing||[]).filter(w=>String(w.response||'').trim()).length} งานส่ง</td><td>${g===null?'รอตรวจ':esc(labels[g])+' (กรอกในเครื่อง)'}</td></tr></tbody></table>
 <p class="rp-small"><b>Speaking:</b> ไม่ได้ประเมินในแบบทดสอบนี้</p>
 <p class="rp-small"><b>คำอธิบาย:</b> Language Use ใช้เป็นข้อมูลประกอบ ไม่ใช่ระดับ Writing ผลเบื้องต้นคำนวณจาก Listening และ Reading เมื่อระบุระดับงานเขียนในเครื่อง ผลรวมจะปรับตามเกณฑ์ที่ระบบกำหนด</p>
 <div class="rp-foot"><b>Practice report only · ไม่ใช่ใบรับรอง CEFR ทางการ</b><br>ข้อสอบยังไม่ได้สอบเทียบกับมาตรฐานการรับรองระดับภาษา ผลคะแนนเกิดจากการฝึกบนเว็บและไม่ได้ยืนยันตัวตนผู้สอบ</div>`;
 document.body.appendChild(el);window.print();
}

function home(){screen='home';stopAudio();nav('navHome');const latest=history[0];const latestText=latest?'ครั้งล่าสุด '+labels[latest.overall]+' · '+latest.pct+'%':'ยังไม่มีการสอบ';let draft=readLocal('ep-active',null);
app.innerHTML=`<section class="hero"><div class="hero-text"><div class="eyebrow">CEFR-aligned practice</div><h1>Unlock your English<br>potential.</h1><p>ค้นหาระดับภาษาอังกฤษของคุณ ตั้งแต่พื้นฐานจนถึงระดับเชี่ยวชาญ ฝึกใหม่ได้ทุกครั้งด้วยคลังข้อสอบ 180 ข้อและงานเขียน 18 หัวข้อ</p><div class="levels">${LEVELS.map((l,i)=>`<div class="level">${l}<small>${['Beginner','Elementary','Intermediate','Upper Int.','Advanced','Mastery'][i]}</small></div>`).join('')}</div><div class="hero-actions"><button class="primary" id="chooseMode">เริ่มต้นทำแบบทดสอบ</button><span style="font-size:14px;color:#d4e6ff">${esc(latestText)}</span></div></div><div class="hero-art"><img src="pp-buddy.webp" alt="Buddy ตัวละครคุณครูน่ารัก"><div class="bubble">สวัสดี! ฉัน Buddy ✨<br>${latest?'ขอให้คะแนนพัฒนาขึ้นมากกว่ารอบก่อนนะ!':'สู้ ๆ นะ ทำได้แน่!'}</div></div></section>
<div class="section-head"><div><h2>ทักษะที่ประเมิน</h2><p>ประเมิน 3 ด้าน ไม่รวม Speaking</p></div></div>
<div class="cards"><div class="card"><div class="skill-icon">♫</div><h3>Listening</h3><p>ฟังประกาศ บทสัมภาษณ์ บทสนทนาหลายเสียง สำเนียง US/UK และวิเคราะห์ความหมายโดยนัย</p><div class="stat">60 คำถาม · 30 บทฟัง</div></div><div class="card"><div class="skill-icon read">▤</div><h3>Reading</h3><p>อ่านข้อความ บทความ และข้อเขียนเชิงวิชาการ ตอบคำถามความเข้าใจ</p><div class="stat">60 คำถาม · 30 บทอ่าน</div></div><div class="card"><div class="skill-icon write">✎</div><h3>Writing</h3><p>วัดการใช้ภาษาและเขียนข้อความ อีเมล ข้อเสนอ หรือเรียงความ</p><div class="stat">60 ข้อการใช้ภาษา · 18 งานเขียน</div></div></div>
<section id="setupSection"><div class="section-head"><div><h2>เลือกรูปแบบการสอบ</h2><p>ทุกชุดครอบคลุมระดับ A1–C2 และเปลี่ยนโจทย์ทุกครั้ง</p></div></div><div class="modes">${Object.entries(MODES).map(([k,m])=>`<button class="mode ${mode===k?'selected':''}" data-mode="${k}" aria-pressed="${mode===k}"><i class="radio"></i><b>${m.name}</b><span>${m.desc}</span><span>${m.mins} นาที</span></button>`).join('')}</div>
<div class="setup"><label>ชื่อผู้สอบ (ไม่บังคับ)<input id="candidate" placeholder="ชื่อ - นามสกุล" maxlength="100" value="${esc(latest?.name||'')}"></label><button class="ghost" id="checkSound">♫ ทดสอบเสียงภาษาอังกฤษ</button><button class="primary" id="startTest">เริ่มสอบ</button>${draft?'<button class="secondary" id="resumeTest">ทำชุดเดิมต่อ</button>':''}</div><div id="audioStatus" class="small muted"></div>${sheetsEnabled()?schoolFields("pre",{},true):""}<div class="note"><b>ข้อควรรู้:</b> ข้อสอบเป็นโจทย์ต้นฉบับที่ออกตามแนวการวัด CEFR ไม่ใช่ข้อสอบจริงของ Cambridge คะแนนที่ได้เป็นการประเมินเพื่อการฝึกฝน ยังไม่ผ่านการสอบเทียบมาตรฐาน ส่วนงานเขียนต้องให้ครูตรวจด้วยเกณฑ์ที่กำหนด Listening ใช้ไฟล์เสียง Neural TTS สำเนียงอังกฤษและอเมริกันที่สร้างด้วย Kokoro-82M เปิดเสียงหรือใช้หูฟังก่อนเริ่มสอบ</div></section>
<details><summary>เกณฑ์อ้างอิงและการประเมิน</summary><p class="muted">พัฒนารูปแบบคำถามโดยอ้างอิง <a href="https://support.cambridgeenglish.org/hc/en-gb/articles/360000241043-Cambridge-English-Placement-Test-CEPT-Types-of-CEPT-Questions" target="_blank" rel="noopener">Cambridge English Placement Test task types</a> และระดับทักษะตาม <a href="https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors-search" target="_blank" rel="noopener">Council of Europe: CEFR descriptors</a> โดยใช้ข้อสอบที่สร้างขึ้นใหม่ คะแนนไม่สามารถใช้แทนผลสอบทางการได้</p></details>`;
document.querySelector('#chooseMode').onclick=()=>document.querySelector('#setupSection').scrollIntoView({behavior:'smooth'});
document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>{mode=btn.dataset.mode;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('selected',b.dataset.mode===mode);b.setAttribute('aria-pressed',b.dataset.mode===mode)})});
document.querySelector('#checkSound').onclick=()=>{const status=document.querySelector('#audioStatus');status.textContent='กำลังทดสอบเสียง…';playRecording('sample',()=>{status.textContent='ทดสอบเสร็จแล้ว หากได้ยินเสียง คุณพร้อมสอบ Listening'},()=>status.textContent='ยังเล่นไฟล์เสียงไม่ได้ หากเพิ่งนำเว็บขึ้น GitHub ให้รอ GitHub Actions สร้างไฟล์ MP3 และเผยแพร่สำเร็จก่อน')};
document.querySelector('#startTest').onclick=()=>{if(draft&&!confirm('เริ่มชุดใหม่แทนชุดที่ยังทำไม่เสร็จหรือไม่?'))return;let name=document.querySelector('#candidate').value.trim(),student=sheetsEnabled()?collectStudent('pre'):{};pendingClassCode=student.consent?getClassCode('pre'):'';if(student.consent&&(!name||!pendingClassCode)){alert('กรุณากรอกชื่อและรหัสส่งผลที่ครูแจ้ง หรือยกเลิกการส่งผลอัตโนมัติ');return;}start(name,student)};
if(draft)document.querySelector('#resumeTest').onclick=()=>{pendingClassCode="";exam=draft;mode=exam.mode;if(exam.deadline<=Date.now()){finish(true);return}renderExam();startTimer()};scrollTop();
}
function createPages(kind,source,n,old){let pages=[];source.forEach((groups,l)=>{let mapped=groups.map((g,i)=>({id:kind+l+'-'+i,title:g[0],text:g[1],level:l,kind,questions:[{id:kind+l+'-'+i+'a',text:g[2],opts:shuffle(g[3].split('|')),answer:g[3].split('|')[0]},{id:kind+l+'-'+i+'b',text:g[4],opts:shuffle(g[5].split('|')),answer:g[5].split('|')[0]}]}));pages.push(...choose(mapped,n,old))});return pages}
function createLanguage(n,old){return language.map((groups,l)=>{let questions=groups.map((g,i)=>({id:'U'+l+'-'+i,text:g[0],opts:shuffle(g[1].split('|')),answer:g[1].split('|')[0],explain:g[2]}));return {id:'UP'+l,kind:'U',level:l,title:'Choose the best answer',questions:choose(questions,n,old)}})}
function start(name,student={}){stopAudio();clearInterval(timer);let config=MODES[mode],old=readLocal('ep-prev-items',[]);let pages=[...createPages('L',listening,config.sets,old),...createPages('R',reading,config.sets,old),...createLanguage(config.lang,old)];let used=pages.flatMap(p=>[p.id,...p.questions.map(q=>q.id)]);writeLocal('ep-prev-items',used);exam={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:name||'ผู้เรียน',student,mode,pages,index:0,answers:{},responses:{},plays:{},deadline:Date.now()+config.mins*60000,started:Date.now(),writingAdded:false};persist();renderExam();startTimer()}
function persist(){if(exam)writeLocal('ep-active',exam)}
function stageOf(p){return {L:0,R:1,U:2,W:3}[p.kind]}
function allQ(pages){return pages.flatMap(p=>(p.questions||[]).map(q=>({...q,level:p.level,kind:p.kind,passage:p.text,title:p.title})))}
function basicScore(pages,kind,answers){let qs=allQ(pages).filter(q=>q.kind===kind),bands=LEVELS.map((_,i)=>{let relevant=qs.filter(q=>q.level===i);return {total:relevant.length,correct:relevant.filter(q=>answers[q.id]===q.answer).length}});let correct=qs.filter(q=>answers[q.id]===q.answer).length;let level=0,cum=0,total=0;for(let i=0;i<6;i++){cum+=bands[i].correct;total+=bands[i].total;if(total&&bands[i].total&&cum/total>=.75&&bands[i].correct/bands[i].total>=.5)level=i+1;else break}return {correct,total:qs.length,level,bands,pct:Math.round(100*correct/Math.max(1,qs.length))}}
function addWriting(){if(exam.writingAdded)return;let l=basicScore(exam.pages,'L',exam.answers).level,r=basicScore(exam.pages,'R',exam.answers).level;let chosen=Math.min(5,Math.max(0,Math.floor((l+r)/2)-1));let old=readLocal('ep-prev-writing',[]);let levels=MODES[exam.mode].tasks===1?[chosen]:[Math.max(0,chosen-1),Math.min(5,chosen+1)];if(chosen===5&&levels[0]===levels[1])levels[0]=4;let prompts=levels.map((level,i)=>{let opts=writing[level].map((p,j)=>({id:'W'+level+'-'+j,p}));let {id,p}=choose(opts,1,old)[0];return {id,kind:'W',level,title:p[0],text:p[1],words:p[2]}});exam.pages.push(...prompts);exam.writingAdded=true;writeLocal('ep-prev-writing',prompts.map(p=>p.id));persist()}
function startTimer(){clearInterval(timer);tick();timer=setInterval(tick,1000)}
function tick(){if(!exam)return;let left=Math.max(0,Math.ceil((exam.deadline-Date.now())/1000));let el=document.querySelector('#timer');if(el){el.textContent=Math.floor(left/60).toString().padStart(2,'0')+':'+(left%60).toString().padStart(2,'0');el.style.color=left<120?'#ba3434':''}if(left===0)finish(true)}
function progress(){let q=allQ(exam.pages);return {done:q.filter(x=>exam.answers[x.id]!=null).length,written:Object.values(exam.responses).filter(v=>v.trim()).length,total:MODES[exam.mode].mc+MODES[exam.mode].tasks}}
function renderExam(){screen='exam';nav('');stopAudio();let p=exam.pages[exam.index],stage=stageOf(p),prog=progress(),stagePages=exam.pages.filter(x=>stageOf(x)===stage),pageNum=stagePages.indexOf(p)+1;let words=exam.responses[p.id]||'';
app.innerHTML=`<div class="exam-layout"><aside class="card sidebar"><div class="small muted">เวลาคงเหลือ · ${MODES[exam.mode].name}</div><div class="timer" id="timer">--:--</div><div class="progress-track"><i style="width:${(prog.done+prog.written)/prog.total*100}%"></i></div><div id="progressText" class="small muted">ตอบแล้ว ${prog.done+prog.written} / ${prog.total}</div><div class="stages">${STAGES.map((s,i)=>`<div class="stage ${stage===i?'active':stage>i?'done':''}"><span class="dot">${stage>i?'✓':i+1}</span>${s}</div>`).join('')}</div><div class="side-buddy"><img src="pp-buddy.webp" alt="Buddy"><div><small>BUDDY</small>${messages[(exam.index+1)%messages.length]}</div></div></aside>
<section><div class="exam-header"><div><h2>${STAGES[stage]}</h2><div class="small muted">ชุดโจทย์ ${pageNum} / ${stagePages.length} · ${esc(exam.name)}</div></div><button class="ghost" id="finishEarly">ส่งข้อสอบ</button></div><div class="card question-panel">
${p.kind==='R'?`<h3>Read the text and answer the questions.</h3><div class="passage"><h3>${esc(p.title)}</h3>${esc(p.text)}</div>`:p.kind==='L'?`<h3>Listen to the recording and answer the questions.</h3><div class="audio"><button class="play" id="playAudio" aria-label="เล่นเสียง" ${(exam.plays[p.id]||0)>=2?'disabled':''}>▶</button><div><b id="audioTitle">${esc(p.title)}</b><div id="playCount" class="small muted">เล่นได้อีก ${2-(exam.plays[p.id]||0)} ครั้ง · Neural audio</div><div id="audioError" class="small" style="color:#a92b2b"></div></div><div class="wave" id="wave">${Array.from({length:17},(_,i)=>`<i style="--h:${9+Math.round(Math.abs(Math.sin(i*1.7))*25)}px;--d:${i*.07}s"></i>`).join('')}</div></div>`:p.kind==='U'?'<h3>Choose the option that best completes each sentence.</h3>':`<h3>${esc(p.title)}</h3><div class="note" style="font-size:16px;color:var(--ink)">${esc(p.text)}<br><b>Suggested length: ${p.words} words</b></div>`}
${(p.questions||[]).map((q,i)=>`<div class="q"><h3>${i+1}. ${esc(q.text)}</h3>${q.opts.map((o,j)=>`<button class="option ${exam.answers[q.id]===o?'selected':''}" data-q="${q.id}" data-option="${j}" aria-pressed="${exam.answers[q.id]===o}"><span class="letter">${String.fromCharCode(65+j)}</span><span>${esc(o)}</span></button>`).join('')}</div>`).join('')}
${p.kind==='W'?`<label for="essay" style="display:block;font-weight:700;margin:18px 0 8px">Your response</label><textarea class="editor" id="essay" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off" placeholder="Write your answer in English…">${esc(words)}</textarea><div class="editor-meta"><span>บันทึกในเบราว์เซอร์นี้อัตโนมัติ</span><span id="wc">${wordCount(words)} words</span></div>`:''}
<div class="exam-actions"><button class="ghost" id="prev" ${exam.index===0?'disabled':''}>ย้อนกลับ</button><div class="right"><button class="primary" id="next">${p.kind==='W'&&exam.index===exam.pages.length-1?'ตรวจผลการสอบ':'ถัดไป'}</button></div></div></div></section></div>`;
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{let q=p.questions.find(q=>q.id===b.dataset.q);exam.answers[q.id]=q.opts[Number(b.dataset.option)];document.querySelectorAll('[data-q="'+q.id+'"]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',x===b)});persist();updateProgress()});
if(p.kind==='L')document.querySelector('#playAudio').onclick=()=>playClip(p);
if(p.kind==='W')document.querySelector('#essay').oninput=e=>{exam.responses[p.id]=e.target.value;document.querySelector('#wc').textContent=wordCount(e.target.value)+' words';persist();updateProgress()};
document.querySelector('#prev').onclick=()=>{if(exam.index>0){exam.index--;persist();renderExam()}};
document.querySelector('#next').onclick=()=>{if(exam.index===exam.pages.length-1&&!exam.writingAdded)addWriting();if(exam.index<exam.pages.length-1){exam.index++;persist();renderExam()}else finish(false)};
document.querySelector('#finishEarly').onclick=()=>finish(false);tick();scrollTop()}
function wordCount(t){return (t.trim().match(/\S+/g)||[]).length}
function updateProgress(){let p=progress();document.querySelector('.progress-track i').style.width=((p.done+p.written)/p.total*100)+'%';document.querySelector('#progressText').textContent='ตอบแล้ว '+(p.done+p.written)+' / '+p.total}
function playClip(p){if(playing||(exam.plays[p.id]||0)>=2)return;let btn=document.querySelector('#playAudio'),error=document.querySelector('#audioError'),wave=document.querySelector('#wave');btn.disabled=true;btn.textContent='♫';wave.classList.add('playing');error.textContent='';function reset(){wave.classList.remove('playing');btn.textContent='▶';btn.disabled=(exam.plays[p.id]||0)>=2;document.querySelector('#playCount').textContent='เล่นได้อีก '+(2-(exam.plays[p.id]||0))+' ครั้ง'}playRecording(p.id,reset,()=>{error.textContent='ไฟล์เสียงไม่พร้อม โปรดตรวจสอบการเชื่อมต่อหรือรอ GitHub Actions สร้างไฟล์เสียง';reset()},()=>{exam.plays[p.id]=(exam.plays[p.id]||0)+1;persist();document.querySelector('#playCount').textContent='กำลังเล่น · เหลือ '+(2-exam.plays[p.id])+' ครั้ง'})}
function finish(timed){if(!exam)return;let prog=progress();if(!timed&&!confirm(prog.done+prog.written<prog.total?'ยังตอบไม่ครบ '+(prog.total-prog.done-prog.written)+' รายการ ต้องการส่งข้อสอบหรือไม่?':'ยืนยันส่งข้อสอบและดูผลคะแนน?'))return;stopAudio();clearInterval(timer);let ls=basicScore(exam.pages,'L',exam.answers),rs=basicScore(exam.pages,'R',exam.answers),us=basicScore(exam.pages,'U',exam.answers);let total=ls.total+rs.total+us.total,correct=ls.correct+rs.correct+us.correct;let previous=history.find(h=>h.mode===exam.mode);let rec={id:exam.id,name:exam.name,student:exam.student||{},mode:exam.mode,at:Date.now(),ls,rs,us,overall:Math.floor((ls.level+rs.level)/2),correct,total,pct:Math.round(correct/total*100),writing:exam.pages.filter(p=>p.kind==='W').map(p=>({...p,response:exam.responses[p.id]||''})),review:allQ(exam.pages).map(q=>({...q,chosen:exam.answers[q.id]??null})),prevPct:previous?.pct??null,elapsed:Math.round((Date.now()-exam.started)/60000),timed:!!timed,rubric:null};history=[rec,...history.filter(x=>x.id!==rec.id)].slice(0,30);writeLocal('ep-history',history);writeLocal('ep-active',null);exam=null;const code=pendingClassCode;pendingClassCode="";showResult(rec);if(rec.student?.consent&&code&&sheetsEnabled())sendToTeacher(rec,code)}
function levelCard(name,s,icon){return `<div class="card"><div class="skill-result"><div><div class="small muted">${icon} ${name}</div><strong>${labels[s.level]}</strong></div><b>${s.correct}/${s.total}</b></div><div class="scorebar"><i style="width:${s.pct}%"></i></div><div class="bands">${s.bands.map((b,i)=>`<div class="${s.level>=i+1?'earned':''}"><b>${LEVELS[i]}</b>${b.correct}/${b.total}</div>`).join('')}</div></div>`}
const criteria=[['Content','ความครบถ้วนและความสอดคล้องกับโจทย์'],['Communication','จุดประสงค์และระดับภาษาเหมาะสม'],['Organisation','ลำดับความคิดและความเชื่อมโยง'],['Language','ความหลากหลายและความถูกต้องของภาษา']];
function showResult(r){screen='result';nav('');activeResult=r;let grade=r.rubric?Math.floor(r.rubric.reduce((a,b)=>a+b,0)/4):null;let overall=grade==null?r.overall:[r.ls.level,r.rs.level,grade].sort((a,b)=>a-b)[1];let diff=r.prevPct==null?null:r.pct-r.prevPct;
let feedback=diff==null?'เก่งมากที่ทำจนจบ! ลองฝึกอีกรอบนะ':diff>0?'เย้! คะแนนดีขึ้น '+diff+' จุดเปอร์เซ็นต์ สู้ต่อไปนะ!':diff===0?'เก่งมาก! รักษาความสม่ำเสมอไว้ ทำวนไปอีก!':'ไม่เป็นไรเลย บางชุดอาจยากกว่าเดิม สู้ ๆ นะ ทำได้แน่!';
app.innerHTML=`<section class="result-hero"><div class="result-level">${labels[overall]}</div><div class="info"><div class="eyebrow">${grade==null?'Provisional placement':'Writing level entered locally'}</div><h2>ผลการประเมินของ ${esc(r.name)}</h2><p>${r.correct} / ${r.total} ข้อปรนัย · ${r.pct}% · ${MODES[r.mode].name} · ${r.elapsed} นาที</p><p><b>Buddy:</b> ${feedback}</p>${r.timed?'<p>หมดเวลาสอบ ระบบส่งคำตอบที่บันทึกไว้แล้ว</p>':''}</div><img src="pp-buddy.webp" alt="Buddy ให้กำลังใจ"></section>
<div class="section-head"><div><h2>ผลรายทักษะ</h2><p>ระดับโดยประมาณจากความถูกต้องของโจทย์แต่ละระดับ</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ghost" id="printReport">พิมพ์ / บันทึก PDF</button><button class="primary" id="again">ฝึกทำชุดใหม่</button></div></div><div class="cards">${levelCard('Listening',r.ls,'♫')}${levelCard('Reading',r.rs,'▤')}${levelCard('Language Use',r.us,'✎')}</div>
<div class="note"><b>การคำนวณ:</b> ระดับรายทักษะต้องตอบถูกสะสมอย่างน้อย 75% และถูกในระดับนั้นอย่างน้อย 50% ต่อเนื่องจาก A1 หากยังไม่ผ่าน A1 จะแสดง Pre-A1. คะแนนก่อนตรวจ Writing ใช้ค่าเฉลี่ยระดับ Listening และ Reading (ปัดลง) ส่วน Language Use เป็นข้อมูลประกอบ ไม่ใช่ระดับ Writing. เมื่อครูตรวจงานเขียนแล้ว ผลรวมใช้ค่ามัธยฐาน 3 ทักษะ ทั้งหมดเป็นเกณฑ์ทดลองที่ยังไม่ได้สอบเทียบมาตรฐานจริง</div>
<div class="section-head"><div><h2>Written Response</h2><p>ระดับ Writing: ${grade===null?'รอครูประเมิน':labels[grade]}</p></div><button id="export" class="ghost">บันทึกรายงาน (.txt)</button></div><div class="card">
${r.writing.length?r.writing.map((w,i)=>`<div><h3>Task ${i+1} · ${LEVELS[w.level]} · ${esc(w.title)}</h3><p>${esc(w.text)}</p><p class="small muted">คำตอบ ${wordCount(w.response)} คำ · แนะนำ ${esc(w.words)} คำ</p><div class="response">${esc(w.response)||'ยังไม่ได้เขียนคำตอบ'}</div></div>`).join(''):'<p>ไม่ได้เข้าสู่ส่วนงานเขียนในชุดนี้</p>'}
${r.writing.some(w=>w.response.trim())?`<details><summary>สำหรับครู: ตรวจและระบุระดับงานเขียน</summary><p class="small muted">ประเมินจากผลงานจริงและความยากของงาน ไม่ควรให้ระดับที่สูงกว่าหลักฐานที่โจทย์สามารถวัดได้</p><div class="rubric-grid">${criteria.map((c,i)=>`<label>${c[0]}<span class="small muted"> · ${c[1]}</span><select id="rub${i}"><option value="">เลือกระดับ</option>${labels.map((l,j)=>`<option value="${j}" ${r.rubric?.[i]===j?'selected':''}>${l}</option>`).join('')}</select></label>`).join('')}</div><p class="small muted">A1: ข้อความสั้นง่าย ๆ · A2: ประโยคพื้นฐานเชื่อมกัน · B1: ข้อความต่อเนื่องในเรื่องคุ้นเคย · B2: ให้เหตุผลชัดเจนและรายละเอียด · C1: โครงสร้างชัดและยืดหยุ่น · C2: สละสลวย แม่นยำ และเหมาะกับบริบท</p><button class="primary" id="grade">บันทึกระดับ Writing</button></details>`:''}</div>
${sheetsEnabled()?`<div class="section-head"><div><h2>ส่งรายงานให้ครู</h2><p id="sheetStatus" aria-live="polite">${r.sheetState==='sent'?'✓ ส่งผลให้ครูแล้ว':r.sheetState==='unconfirmed'?'ยังยืนยันการส่งไม่ได้ โปรดลองอีกครั้ง':'ยังไม่ได้ส่งผลให้ครู'}</p></div></div><div class="card">${r.sheetState==='sent'?'<p>บันทึกผลการฝึกใน Google Sheets สำเร็จแล้ว</p>':`<label>ชื่อผู้สอบ<input id="syncName" maxlength="100" style="display:block;padding:9px;border:1px solid var(--line);border-radius:8px;width:100%;max-width:380px" value="${esc(r.name==='ผู้เรียน'?'':r.name)}"></label>${schoolFields('post',r.student)}<button class="primary" id="sendTeacher">ส่งผลให้ครู</button>`}</div>`:'<div class="note">บันทึกในเครื่องแล้ว · ระบบส่งผลให้ครูยังไม่ได้เปิดใช้งาน</div>'}<div class="section-head"><h2>ทบทวนข้อสอบ</h2></div><div class="card"><p class="muted">เปิดดูคำตอบและเหตุผลเพื่อพัฒนาก่อนเริ่มชุดใหม่</p>${['L','R','U'].map((k,i)=>`<details><summary>${STAGES[i]} · เฉลย ${r.review.filter(q=>q.kind===k).length} ข้อ</summary>${r.review.filter(q=>q.kind===k).map((q,j)=>`<div class="review-item"><b>${j+1}. ${esc(q.text)}</b><span class="small muted"> · ${LEVELS[q.level]}</span>${q.passage?`<details><summary class="small">ดู${k==='L'?'บทฟัง':'บทอ่าน'}</summary><p style="white-space:pre-wrap">${esc(q.passage)}</p></details>`:''}<p class="${q.chosen===q.answer?'correct':'incorrect'}">คำตอบของคุณ: ${esc(q.chosen??'ไม่ตอบ')}</p><p class="correct">คำตอบที่ถูก: ${esc(q.answer)}</p>${q.explain?`<p>${esc(q.explain)}</p>`:''}</div>`).join('')}</details>`).join('')}</div>`;
document.querySelector('#again').onclick=()=>{mode=r.mode;home();document.querySelector('#setupSection').scrollIntoView({behavior:'smooth'})};
document.querySelector('#export').onclick=()=>downloadReport(r,overall,grade);
document.querySelector('#printReport').onclick=()=>printReport(r,overall,grade);
const sendBtn=document.querySelector('#sendTeacher');if(sendBtn)sendBtn.onclick=()=>{const student=collectStudent('post'),code=getClassCode('post'),name=document.getElementById('syncName').value.trim();if(!student.consent||!name||!code){setSyncLabel(r,'กรุณากรอกชื่อ รหัสส่งผล และติ๊กยืนยันการส่ง');return;}r.name=name;r.student=student;writeLocal('ep-history',history);sendToTeacher(r,code)};
let gradeBtn=document.querySelector('#grade');if(gradeBtn)gradeBtn.onclick=()=>{let v=criteria.map((_,i)=>document.querySelector('#rub'+i).value);if(v.some(x=>x==='')){alert('กรุณาเลือกระดับให้ครบทั้ง 4 เกณฑ์');return}let max=Math.max(...r.writing.filter(w=>w.response.trim()).map(w=>w.level+1));if(v.some(x=>Number(x)>max)&&!confirm('ระดับที่เลือกสูงกว่าระดับโจทย์ที่มีคำตอบ ยืนยันตามหลักฐานเพิ่มเติมหรือไม่?'))return;r.rubric=v.map(Number);writeLocal('ep-history',history);showResult(r)};scrollTop()}
function downloadReport(r,overall,g){let report=['DSN English Placement Lab','รายงานการฝึกประเมินระดับภาษาอังกฤษ (ไม่ใช่ใบรับรอง CEFR)','ผู้สอบ: '+r.name,'วันที่: '+new Date(r.at).toLocaleString('th-TH'),'รูปแบบ: '+MODES[r.mode].name,'ผลโดยประมาณ: '+labels[overall]+' · '+(g===null?'Provisional':'Writing level entered locally'),'Listening: '+labels[r.ls.level]+' ('+r.ls.correct+'/'+r.ls.total+')','Reading: '+labels[r.rs.level]+' ('+r.rs.correct+'/'+r.rs.total+')','Language Use: '+labels[r.us.level]+' ('+r.us.correct+'/'+r.us.total+')','Writing: '+(g===null?'รอตรวจ':labels[g]),'คะแนนปรนัย: '+r.pct+'%',...r.writing.map(w=>'\n'+w.title+' ('+LEVELS[w.level]+')\n'+w.text+'\n\nResponse:\n'+w.response),'\nPractice only. Not an official certification.'].join('\n');let url=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));let a=document.createElement('a');a.href=url;a.download='Placement_'+r.id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function showHistory(){screen='history';nav('navHistory');stopAudio();app.innerHTML=`<div class="section-head" style="margin-top:0"><div><h2>ประวัติการสอบ</h2><p>ประวัติแสดงจากเบราว์เซอร์นี้ ผลที่เลือกส่งให้ครูจะบันทึกใน Google Sheets ด้วย</p></div><button class="primary" id="newExam">เริ่มชุดใหม่</button></div><div class="card">${history.length?history.map(r=>`<div class="history-row"><div><b>${labels[r.rubric?[r.ls.level,r.rs.level,Math.floor(r.rubric.reduce((a,b)=>a+b,0)/4)].sort((a,b)=>a-b)[1]:r.overall]} · ${r.pct}%</b><small>${esc(r.name)} · ${MODES[r.mode].name} · ${new Date(r.at).toLocaleString('th-TH')}</small></div><button class="ghost" data-result="${r.id}">ดูผล</button></div>`).join(''):'<div class="empty">ยังไม่มีประวัติการสอบ ลองเริ่มฝึกชุดแรกกับ Buddy!</div>'}</div>`;document.querySelector('#newExam').onclick=home;document.querySelectorAll('[data-result]').forEach(b=>b.onclick=()=>showResult(history.find(r=>r.id===b.dataset.result)));scrollTop()}
function leave(next){if(screen==='exam'){if(!confirm('กลับออกจากหน้าสอบหรือไม่? ระบบจะเก็บคำตอบไว้ แต่เวลาสอบยังเดินต่อ'))return;persist();clearInterval(timer);exam=null;pendingClassCode='';stopAudio()}next()}
document.querySelector('#navHome').onclick=()=>leave(home);
document.querySelector('#navHistory').onclick=()=>leave(showHistory);
home();

