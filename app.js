(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const PROFESSOR_EMAIL = 'paulodetarso101@hotmail.com';
  const STATIC_IDS = ['studentName','studentId','classGroup','studentEmail','patientName','patientGender','examDate','academicConfirm'];
  const state = { examType:'', imageDataUrl:'', imageName:'', rotation:0, inverted:false, qr:null, saveTimer:null, dynamic:{} };

  const examConfig = {
    panoramic: {
      label:'Panorâmica', short:'PANORÂMICA', pdfTitle:'RADIOGRAFIA PANORÂMICA DOS MAXILARES', className:'pan', region:false,
      sections:[
        ['atm','ARTICULAÇÕES TEMPORO-MANDIBULARES'],['sinuses','SEIOS MAXILARES'],['nasal','FOSSAS NASAIS E SEPTO NASAL'],['maxilla','MAXILA'],['mandible','MANDÍBULA'],['conclusion','CONCLUSÃO']
      ]
    },
    periapical:{label:'Periapical',short:'PERIAPICAL',pdfTitle:'PERIAPICAL',className:'',region:true,sections:[['teeth','DENTES'],['conclusion','CONCLUSÃO']]},
    interproximal:{label:'Interproximal',short:'INTERPROXIMAL',pdfTitle:'INTERPROXIMAL',className:'',region:true,sections:[['teeth','DENTES'],['conclusion','CONCLUSÃO']]}
  };

  const corrections = new Map([
    ['radiografico','radiográfico'],['radiografica','radiográfica'],['radiograficos','radiográficos'],['radiograficas','radiográficas'],['periapice','periápice'],['periapices','periápices'],
    ['reabsorçao','reabsorção'],['reabsorcao','reabsorção'],['calcificaçao','calcificação'],['calcificacao','calcificação'],['raizes','raízes'],['apice','ápice'],['apices','ápices'],
    ['radiolucida','radiolúcida'],['radiolucido','radiolúcido'],['radiopaca','radiopaca'],['radiopaco','radiopaco'],['lesao','lesão'],['lesoes','lesões'],['regiao','região'],
    ['ausencia','ausência'],['presenca','presença'],['carie','cárie'],['caries','cáries'],['restauraçao','restauração'],['restauracao','restauração'],['endodontico','endodôntico'],
    ['endodontica','endodôntica'],['mandibula','mandíbula'],['coronario','coronário'],['coronaria','coronária'],['oclusao','oclusão'],['corticalizaçao','corticalização'],['corticalizacao','corticalização'],
    ['pneumatizaçao','pneumatização'],['pneumatizacao','pneumatização'],['atricao','atrição'],['atriçao','atrição'],['giroversao','giroversão'],['neoformacao','neoformação'],['neoformaçao','neoformação']
  ]);
  const preserveUpper = new Set(['ATM','ATMS','TCFC','CBCT','PAI','DICOM','RM','TC','RX','JEC']);

  function esc(s){return String(s ?? '').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));}
  function toast(message){let t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';document.body.appendChild(t)}t.textContent=message;t.classList.add('show');clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.remove('show'),2500)}
  function showMessage(title,text,type='ok'){ $('messageTitle').textContent=title;$('messageText').textContent=text;$('messageIcon').textContent=type==='error'?'!':'✓';$('messageIcon').style.background=type==='error'?'#fff0f0':'#e8f8ee';$('messageIcon').style.color=type==='error'?'#bd3030':'#079437';$('messageDialog').showModal(); }
  function safeClose(d){if(d?.open)d.close()}
  function todayISO(){const d=new Date(); const z=n=>String(n).padStart(2,'0'); return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`}
  function dateBR(value){if(!value)return '—';const [y,m,d]=value.split('-');return `${d}/${m}/${y}`}
  function slug(s){return String(s||'').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
  function lines(text){return String(text||'').split(/\n+/).map(s=>s.trim()).filter(Boolean)}

  function normalizeLine(line){
    let s=String(line||'').normalize('NFC').replace(/[ \t]+/g,' ').trim();
    if(!s)return '';
    s=s.replace(/\s+([,.;:!?])/g,'$1').replace(/([,;:!?])(?=[A-Za-zÀ-ÖØ-öø-ÿ])/g,'$1 ');
    s=s.replace(/\b([A-Za-zÀ-ÖØ-öø-ÿ]+)\b/g,word=>{const upper=word.toLocaleUpperCase('pt-BR'),lower=word.toLocaleLowerCase('pt-BR');if(preserveUpper.has(upper))return upper;const c=corrections.get(lower);if(c)return c;if(word.length>2&&word===upper&&!/^DENTE$/i.test(word))return lower;return word});
    s=s.replace(/\bnão observa se\b/gi,'não se observa').replace(/\bnão observa-se\b/gi,'não se observa').replace(/\bobserva se\b/gi,'observa-se').replace(/\bevidencia se\b/gi,'evidencia-se').replace(/\blocaliza se\b/gi,'localiza-se').replace(/\bencontra se\b/gi,'encontra-se');
    const m=s.match(/^(DENTE\s+\d+(?:\s*[-–]\s*\d+)?\s*:)(.*)$/i);
    if(m){const rest=m[2].trim();s=`${m[1].toLocaleUpperCase('pt-BR')} ${rest}`.trim();if(rest)s=s.replace(/:\s+([A-ZÁÀÂÃÉÊÍÓÔÕÚÇ])/,(all,c)=>`: ${c.toLocaleLowerCase('pt-BR')}`)}
    else s=s.charAt(0).toLocaleUpperCase('pt-BR')+s.slice(1);
    if(s && !/[.!?;:]$/.test(s))s+='.';
    return s;
  }
  function formatTextarea(el){const formatted=lines(el.value).map(normalizeLine).join('\n');if(formatted!==el.value){el.value=formatted;captureDynamic();scheduleSave()}}

  function captureDynamic(){
    if(!state.examType)return;
    const obj={}; document.querySelectorAll('[data-dynamic]').forEach(el=>obj[el.dataset.dynamic]=el.value); state.dynamic[state.examType]=obj;
  }
  function draftObject(){const d={examType:state.examType,dynamic:state.dynamic};STATIC_IDS.forEach(id=>{const el=$(id);d[id]=el.type==='checkbox'?el.checked:el.value});return d}
  function scheduleSave(){ $('saveState').classList.remove('saved');$('saveState').classList.add('saving');clearTimeout(state.saveTimer);state.saveTimer=setTimeout(saveDraft,350) }
  function saveDraft(){captureDynamic();localStorage.setItem('unifsa-laudos-v2',JSON.stringify(draftObject()));$('saveState').classList.remove('saving');$('saveState').classList.add('saved')}
  function restoreDraft(){
    try{const d=JSON.parse(localStorage.getItem('unifsa-laudos-v2')||'null');if(!d){$('examDate').value=todayISO();return}STATIC_IDS.forEach(id=>{if(!(id in d))return;const el=$(id);if(el.type==='checkbox')el.checked=!!d[id];else el.value=d[id]||''});state.dynamic=d.dynamic||{};if(!$('examDate').value)$('examDate').value=todayISO();if(d.examType&&examConfig[d.examType])selectExam(d.examType,false);$('saveState').classList.add('saved')}catch{$('examDate').value=todayISO()}
  }
  function resetCase(){if(!confirm('Iniciar um novo laudo? Os dados digitados serão apagados deste dispositivo.'))return;STATIC_IDS.forEach(id=>{const el=$(id);if(el.type==='checkbox')el.checked=false;else el.value=''});$('examDate').value=todayISO();state.dynamic={};selectExam('',false);removeImage(false);localStorage.removeItem('unifsa-laudos-v2');saveDraft();toast('Novo laudo iniciado');window.scrollTo({top:0,behavior:'smooth'})}

  function renderTemplate(type){
    const c=examConfig[type]; if(!c){$('templateContainer').hidden=true;$('templateEmpty').hidden=false;$('editorLegend').hidden=true;$('templateHeading').textContent='Selecione uma radiografia';$('reviewAllButton').disabled=true;return}
    const saved=state.dynamic[type]||{};
    let html=`<div class="template-titleplate ${c.className}"><b>${esc(c.pdfTitle)}</b>${c.region?'<span>Informe a região/dentes abaixo</span>':'<span>Estrutura sistematizada para os principais grupos anatômicos</span>'}</div>`;
    if(c.region)html+=`<div class="template-region"><label class="field"><span>Região / elementos</span><input data-dynamic="region" value="${esc(saved.region||'')}" placeholder="Ex.: Elementos 24, 25 e 26" /></label></div>`;
    if(type==='panoramic')html+=`<div class="technical-card"><div class="technical-card__head"><b>INFORMAÇÕES TÉCNICAS</b><small>opcional • uma frase</small></div><textarea data-dynamic="technical" rows="2" placeholder="Ex.: Exame realizado em aparelho panorâmico digital...">${esc(saved.technical||'')}</textarea></div><div class="template-titleplate" style="padding:3px 6px 8px"><b style="font-size:14px;color:#111">ACHADOS RADIOGRÁFICOS</b></div>`;
    c.sections.forEach(([key,title])=>{const conclusion=key==='conclusion';const ph=conclusion?'Uma conclusão por linha. Cada linha aparecerá com um marcador verde no PDF.':(key==='teeth'?'Ex.: DENTE 24: presença de material restaurador radiopaco...\nEx.: Cristas ósseas alveolares preservadas.':'Uma observação por linha. Cada linha será transformada em um item no PDF.');html+=`<div class="report-section-card ${conclusion?'conclusion':''}"><div class="report-section-card__head"><b>${esc(title)}</b><small>${conclusion?'conclusões':'uma observação por linha'}</small></div><textarea data-dynamic="${key}" rows="${conclusion?4:5}" spellcheck="true" placeholder="${esc(ph)}">${esc(saved[key]||'')}</textarea></div>`});
    $('templateContainer').innerHTML=html;$('templateContainer').hidden=false;$('templateEmpty').hidden=true;$('editorLegend').hidden=false;$('templateHeading').textContent=`Modelo • ${c.label}`;$('reviewAllButton').disabled=false;
  }
  function selectExam(type,scroll=true){captureDynamic();state.examType=type;document.querySelectorAll('.exam-card').forEach(b=>{const a=b.dataset.exam===type;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a))});renderTemplate(type);scheduleSave();if(scroll&&type)setTimeout(()=>$('reportPanel').scrollIntoView({behavior:'smooth',block:'start'}),80)}

  async function fileToDataUrl(file){if(!file)throw new Error('Nenhum arquivo selecionado.');if(!file.type.startsWith('image/'))throw new Error('Selecione uma imagem.');if(file.size>22*1024*1024)throw new Error('A imagem excede 22 MB.');return await new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(f.result);f.onerror=()=>j(new Error('Não foi possível ler a imagem.'));f.readAsDataURL(file)})}
  function setImage(data,name='radiografia'){state.imageDataUrl=data;state.imageName=name;state.rotation=0;state.inverted=false;const img=$('radiographImage');img.src=data;img.hidden=false;$('emptyState').hidden=true;$('imageTools').hidden=false;applyImage();toast('Radiografia carregada')}
  function applyImage(){$('radiographImage').style.transform=`rotate(${state.rotation}deg)`;$('radiographImage').style.filter=state.inverted?'invert(1)':'none'}
  function removeImage(notify=true){state.imageDataUrl='';state.imageName='';state.rotation=0;state.inverted=false;const img=$('radiographImage');img.src='';img.hidden=true;$('emptyState').hidden=false;$('imageTools').hidden=true;applyImage();if(notify)toast('Imagem removida')}
  async function loadUrl(url){const u=String(url||'').trim();if(!/^https?:\/\//i.test(u)&&!/^data:image\//i.test(u))throw new Error('Cole um link direto válido para a imagem.');if(/^data:image\//i.test(u)){setImage(u,'radiografia-link');return}const res=await fetch(u,{mode:'cors'});if(!res.ok)throw new Error('O servidor recusou o acesso à imagem.');const blob=await res.blob();if(!blob.type.startsWith('image/'))throw new Error('O endereço não retornou uma imagem.');setImage(await fileToDataUrl(new File([blob],'radiografia-link',{type:blob.type})),'radiografia-link')}
  async function startQr(){ $('qrDialog').showModal();try{if(state.qr){try{await state.qr.stop()}catch{}state.qr.clear()}state.qr=new Html5Qrcode('qrReader');await state.qr.start({facingMode:'environment'},{fps:10,qrbox:{width:220,height:220}},async decoded=>{try{await state.qr.stop();state.qr.clear();safeClose($('qrDialog'));await loadUrl(decoded)}catch(e){showMessage('QR Code lido',`O QR foi reconhecido, mas a imagem não pôde ser carregada: ${e.message}`,'error')}},()=>{})}catch{safeClose($('qrDialog'));showMessage('Câmera indisponível','Verifique a permissão da câmera no navegador.','error')}}
  async function stopQr(){try{if(state.qr)await state.qr.stop()}catch{}try{state.qr?.clear()}catch{}state.qr=null;safeClose($('qrDialog'))}

  function getDynamic(){captureDynamic();return state.dynamic[state.examType]||{}}
  function validate(requireConfirm=true){
    captureDynamic();const missing=[];if(!$('studentName').value.trim())missing.push('nome do aluno');if(!$('patientName').value.trim())missing.push('nome do paciente');if(!$('patientGender').value)missing.push('gênero');if(!$('examDate').value)missing.push('data');if(!state.examType)missing.push('tipo de radiografia');
    const d=getDynamic();if(state.examType&&examConfig[state.examType].region&&!String(d.region||'').trim())missing.push('região / elementos');const contentKeys=state.examType==='panoramic'?['atm','sinuses','nasal','maxilla','mandible']:['teeth'];if(state.examType&&!contentKeys.some(k=>String(d[k]||'').trim()))missing.push('achados radiográficos');if(state.examType&&!String(d.conclusion||'').trim())missing.push('conclusão');if(requireConfirm&&!$('academicConfirm').checked)missing.push('confirmação acadêmica');
    if(missing.length){showMessage('Falta conferir',`Preencha: ${missing.join(', ')}.`,'error');return false}return true
  }
  function pdfFileName(){const c=examConfig[state.examType];return `UNIFSA_LAUDO_${c?c.short:'RADIOGRAFICO'}_${slug($('studentName').value)||'aluno'}_${slug($('patientName').value)||'paciente'}_${$('examDate').value||todayISO()}.pdf`}

  function pdfColors(doc){return {navy:[36,61,84],blue:[0,112,232],red:[201,0,0],green:[0,181,37],text:[20,20,20],gray:[190,190,190]}}
  function drawHeader(doc){
    const C=pdfColors(doc), W=210;let logo=document.querySelector('.brand__seal img');try{doc.addImage(logo,'PNG',13,9,25,25)}catch{}
    doc.setFont('helvetica','bold');doc.setFontSize(15);doc.setTextColor(...C.navy);doc.text('LAUDO RADIOGRÁFICO',W/2,16,{align:'center'});doc.setFont('helvetica','normal');doc.setFontSize(7.6);doc.setTextColor(90,104,117);doc.text('Centro Universitário Santo Agostinho • Extensão • Radiologia Odontológica',W/2,21,{align:'center'});
    doc.setDrawColor(205,205,205);doc.setLineWidth(.3);doc.line(13,37,197,37);
    const labels=[['NOME DO PACIENTE',$('patientName').value.trim()],['GÊNERO',$('patientGender').value],['DATA',dateBR($('examDate').value)]];const xs=[13,133,167],valsX=[45,149,178];doc.setFontSize(8.1);labels.forEach((m,i)=>{doc.setFont('helvetica','bold');doc.setTextColor(...C.navy);doc.text(`${m[0]}:`,xs[i],42);doc.setFont('helvetica','normal');doc.setTextColor(...C.text);doc.text(doc.splitTextToSize(m[1]||'—',i===0?82:28),valsX[i],42)});
    doc.setFontSize(6.9);doc.setTextColor(111,118,125);doc.text(`Aluno: ${$('studentName').value.trim()}  •  Matrícula: ${$('studentId').value.trim()||'—'}  •  Turma: ${$('classGroup').value.trim()||'—'}`,197,48,{align:'right'});return 54
  }
  function drawPageHeaderContinuation(doc){const C=pdfColors(doc);doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(...C.navy);doc.text(`LAUDO RADIOGRÁFICO • ${examConfig[state.examType].short}`,13,11);doc.setFont('helvetica','normal');doc.setTextColor(105,112,118);doc.text(`${$('patientName').value.trim()} • ${dateBR($('examDate').value)}`,197,11,{align:'right'});doc.setDrawColor(205,205,205);doc.line(13,14,197,14);return 20}
  function ensure(doc,y,need){if(y+need>282){doc.addPage();return drawPageHeaderContinuation(doc)}return y}
  function drawBullet(doc,text,y,isCheck=false){
    const C=pdfColors(doc),x=18,textX=24,maxW=169,lineH=5.1;y=ensure(doc,y,11);if(isCheck){doc.setFillColor(...C.green);doc.roundedRect(17.3,y-3.2,4.2,4.2,.7,.7,'F');doc.setDrawColor(255,255,255);doc.setLineWidth(.55);doc.line(18.3,y-1.1,19.1,y-.2);doc.line(19.1,y-.2,20.5,y-2.2)}else{doc.setFillColor(15,15,15);doc.rect(18.6,y-2.25,1.5,1.5,'F')}
    const m=String(text).match(/^(DENTE\s+\d+(?:\s*[-–]\s*\d+)?\s*:)(.*)$/i);doc.setFontSize(9.3);
    if(m){const prefix=m[1].toLocaleUpperCase('pt-BR');const rest=m[2].trim();doc.setFont('helvetica','bold');doc.setTextColor(18,32,138);doc.text(prefix,textX,y);const pw=doc.getTextWidth(prefix+' ');doc.setFont('helvetica','normal');doc.setTextColor(...C.text);const split=doc.splitTextToSize(rest,Math.max(55,maxW-pw));if(split.length){doc.text(split[0],textX+pw,y);if(split.length>1)doc.text(split.slice(1),textX,y+lineH)}return y+(Math.max(1,split.length))*lineH+1.4}
    doc.setFont('helvetica','normal');doc.setTextColor(...C.text);const split=doc.splitTextToSize(text,maxW);doc.text(split,textX,y);return y+split.length*lineH+1.4
  }
  function drawSection(doc,title,text,y,conclusion=false){const C=pdfColors(doc),items=lines(text);if(!items.length)return y;y=ensure(doc,y,15);doc.setFont('helvetica','bold');doc.setFontSize(10.5);doc.setTextColor(...(conclusion?C.red:C.blue));doc.text(title.toUpperCase(),13,y);doc.setDrawColor(185,185,185);doc.setLineWidth(.25);doc.line(13,y+2,197,y+2);y+=7;items.forEach(item=>{y=drawBullet(doc,item,y,conclusion)});return y+1.6}

  async function buildPdfBlob(){
    if(!validate())throw new Error('Dados incompletos');const {jsPDF}=window.jspdf;const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});const C=pdfColors(doc),cfg=examConfig[state.examType],d=getDynamic();let y=drawHeader(doc);
    doc.setFont('helvetica','bold');doc.setFontSize(state.examType==='panoramic'?17:19);doc.setTextColor(...(state.examType==='panoramic'?C.red:C.navy));doc.text(cfg.pdfTitle,105,y+5,{align:'center'});y+=11;
    if(cfg.region){doc.setFontSize(10.5);doc.setTextColor(20,20,20);doc.text(`Região: ${d.region||'—'}`,105,y,{align:'center'});y+=9}
    if(state.examType==='panoramic'&&String(d.technical||'').trim()){doc.setFont('helvetica','normal');doc.setFontSize(8.4);doc.setTextColor(45,45,45);const tl=doc.splitTextToSize(normalizeLine(d.technical),176);doc.text(tl,105,y,{align:'center'});y+=tl.length*4.4+4}
    if(state.examType==='panoramic'){doc.setFont('helvetica','bold');doc.setFontSize(13.5);doc.setTextColor(15,15,15);doc.text('ACHADOS RADIOGRÁFICOS',105,y,{align:'center'});y+=8}
    cfg.sections.forEach(([key,title])=>{y=drawSection(doc,title,d[key]||'',y,key==='conclusion')});
    const pageCount=doc.getNumberOfPages();for(let p=1;p<=pageCount;p++){doc.setPage(p);doc.setDrawColor(215,215,215);doc.line(13,289,197,289);doc.setFont('helvetica','normal');doc.setFontSize(6.7);doc.setTextColor(125,125,125);doc.text('Atividade acadêmica de Extensão • UNIFSA • Documento sujeito à avaliação e validação do professor responsável.',105,293,{align:'center'});doc.text(`${p}/${pageCount}`,197,293,{align:'right'})}
    return doc.output('blob')
  }

  async function savePdf(){try{const blob=await buildPdfBlob();const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=pdfFileName();a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);toast('PDF gerado e salvo')}catch(e){if(e.message!=='Dados incompletos')showMessage('Erro ao gerar PDF',e.message,'error')}}
  async function sharePdf(){try{const blob=await buildPdfBlob(),file=new File([blob],pdfFileName(),{type:'application/pdf'});if(navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({title:'Laudo radiográfico • UNIFSA',text:`${examConfig[state.examType].label} — ${$('studentName').value.trim()}`,files:[file]});else{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);showMessage('PDF salvo','O navegador não oferece compartilhamento direto de arquivos. O PDF foi salvo para você compartilhar pelo Mail, Gmail ou outro aplicativo.')}}catch(e){if(e.name!=='AbortError'&&e.message!=='Dados incompletos')showMessage('Não foi possível compartilhar',e.message,'error')}}
  async function blobToBase64(blob){return await new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(',')[1]);f.onerror=j;f.readAsDataURL(blob)})}
  async function sendToProfessor(){
    if(!validate())return;let blob;try{blob=await buildPdfBlob()}catch{return}const b=$('sendButton');b.disabled=true;b.querySelector('span').textContent='Enviando…';try{const d=getDynamic(),base64=await blobToBase64(blob),res=await fetch('/api/enviar-laudo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pdfBase64:base64,filename:pdfFileName(),professorEmail:PROFESSOR_EMAIL,studentName:$('studentName').value.trim(),studentId:$('studentId').value.trim(),classGroup:$('classGroup').value.trim(),studentEmail:$('studentEmail').value.trim(),patientName:$('patientName').value.trim(),patientGender:$('patientGender').value,examDate:$('examDate').value,examType:state.examType,examLabel:examConfig[state.examType].label,region:d.region||''})});const data=await res.json().catch(()=>({}));if(!res.ok){if(res.status===503){showMessage('Envio direto ainda não configurado',`O destino já está definido como ${PROFESSOR_EMAIL}, mas falta configurar o serviço Resend no Vercel. Enquanto isso use “Compartilhar”.`,'error');return}throw new Error(data.error||'Falha no envio.')}showMessage('Laudo enviado',`Enviado para ${PROFESSOR_EMAIL}. O assunto começa com [UNIFSA • LAUDO EXTENSÃO] para facilitar a identificação na caixa de entrada.`)}catch(e){showMessage('Falha no envio',`${e.message} Você ainda pode usar “Compartilhar”.`,'error')}finally{b.disabled=false;b.querySelector('span').textContent='Enviar'}}

  async function reviewText(){
    if(!state.examType)return;document.querySelectorAll('[data-dynamic]').forEach(el=>{if(el.tagName==='TEXTAREA')formatTextarea(el)});captureDynamic();const d=getDynamic(),fields={};Object.entries(d).forEach(([k,v])=>{if(k!=='region'&&String(v||'').trim())fields[k]=String(v)});if(!Object.keys(fields).length){showMessage('Nada para revisar','Digite o laudo antes de solicitar a revisão.','error');return}$('reviewDialog').showModal();try{const res=await fetch('/api/revisar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({examType:state.examType,fields})});const data=await res.json().catch(()=>({}));if(!res.ok){safeClose($('reviewDialog'));if(res.status===503){showMessage('Formatação local aplicada','A normalização local foi aplicada. Para revisão gramatical avançada, configure OPENAI_API_KEY no Vercel.');return}throw new Error(data.error||'Não foi possível revisar.')}Object.entries(data.fields||{}).forEach(([k,v])=>{const el=document.querySelector(`[data-dynamic="${CSS.escape(k)}"]`);if(el&&typeof v==='string')el.value=v});captureDynamic();scheduleSave();safeClose($('reviewDialog'));showMessage('Texto revisado','Ortografia, concordância, regência e pontuação foram revisadas sem criar novos achados. Confira antes de finalizar.')}catch(e){safeClose($('reviewDialog'));showMessage('Revisão indisponível',e.message,'error')}
  }

  function printHTML(){
    const cfg=examConfig[state.examType],d=getDynamic();const section=(title,text,conclusion=false)=>{const lis=lines(text).map(item=>{const m=item.match(/^(DENTE\s+\d+(?:\s*[-–]\s*\d+)?\s*:)(.*)$/i);const body=m?`<strong>${esc(m[1].toLocaleUpperCase('pt-BR'))}</strong>${esc(m[2])}`:esc(item);return `<li class="${conclusion?'check':''}">${body}</li>`}).join('');return lis?`<section class="pr-section ${conclusion?'conclusion':''}"><h3>${esc(title)}</h3><ul class="pr-list">${lis}</ul></section>`:''};
    let body='';if(state.examType==='panoramic')body+=`<div class="pr-achados">ACHADOS RADIOGRÁFICOS</div>`;cfg.sections.forEach(([k,t])=>body+=section(t,d[k]||'',k==='conclusion'));
    return `<header class="pr-head"><img src="assets/unifsa-logo-v2.png" alt="UNIFSA"><div class="pr-head-center"><h1>LAUDO RADIOGRÁFICO</h1><p>Centro Universitário Santo Agostinho • Extensão • Radiologia Odontológica</p></div><div></div></header><div class="pr-patient"><div><b>NOME DO PACIENTE:</b> ${esc($('patientName').value)}</div><div><b>GÊNERO:</b> ${esc($('patientGender').value)}</div><div><b>DATA:</b> ${esc(dateBR($('examDate').value))}</div></div><div class="pr-student">Aluno: ${esc($('studentName').value)} • Matrícula: ${esc($('studentId').value||'—')} • Turma: ${esc($('classGroup').value||'—')}</div><div class="pr-exam-title ${state.examType==='panoramic'?'pan':''}"><h2>${esc(cfg.pdfTitle)}</h2>${cfg.region?`<p>Região: ${esc(d.region||'—')}</p>`:''}</div>${state.examType==='panoramic'&&String(d.technical||'').trim()?`<p class="pr-tech">${esc(normalizeLine(d.technical))}</p>`:''}${body}<footer class="pr-footer">Atividade acadêmica de Extensão • UNIFSA • Documento sujeito à avaliação e validação do professor responsável.</footer>`
  }
  async function printReport(){if(!validate())return;$('printReport').innerHTML=printHTML();const img=$('printReport').querySelector('img');if(img?.decode)try{await img.decode()}catch{}setTimeout(()=>window.print(),80)}

  function bind(){
    STATIC_IDS.forEach(id=>{$(id).addEventListener('input',scheduleSave);$(id).addEventListener('change',scheduleSave)});document.querySelectorAll('.exam-card').forEach(b=>b.addEventListener('click',()=>selectExam(b.dataset.exam)));
    $('templateContainer').addEventListener('input',e=>{if(e.target.matches('[data-dynamic]')){captureDynamic();scheduleSave()}});$('templateContainer').addEventListener('blur',e=>{if(e.target.tagName==='TEXTAREA'&&e.target.matches('[data-dynamic]'))formatTextarea(e.target)},true);
    $('btnNewCase').addEventListener('click',resetCase);$('fileButton').addEventListener('click',()=>$('fileInput').click());$('cameraButton').addEventListener('click',()=>$('cameraInput').click());
    $('fileInput').addEventListener('change',async e=>{try{const f=e.target.files[0];if(f)setImage(await fileToDataUrl(f),f.name)}catch(err){showMessage('Imagem não carregada',err.message,'error')}e.target.value=''});$('cameraInput').addEventListener('change',async e=>{try{const f=e.target.files[0];if(f)setImage(await fileToDataUrl(f),f.name)}catch(err){showMessage('Foto não carregada',err.message,'error')}e.target.value=''});
    $('linkButton').addEventListener('click',()=>$('linkDialog').showModal());$('loadUrlButton').addEventListener('click',async()=>{const b=$('loadUrlButton');b.disabled=true;b.textContent='Carregando…';try{await loadUrl($('imageUrl').value);safeClose($('linkDialog'))}catch(e){showMessage('Link não carregado',e.message,'error')}finally{b.disabled=false;b.textContent='Carregar imagem'}});$('qrButton').addEventListener('click',startQr);$('closeQrButton').addEventListener('click',stopQr);$('qrDialog').addEventListener('cancel',e=>{e.preventDefault();stopQr()});
    $('fitImage').addEventListener('click',()=>{state.rotation=0;applyImage();toast('Imagem ajustada')});$('rotateImage').addEventListener('click',()=>{state.rotation=(state.rotation+90)%360;applyImage()});$('invertImage').addEventListener('click',()=>{state.inverted=!state.inverted;applyImage()});$('removeImage').addEventListener('click',()=>removeImage());
    $('reviewAllButton').addEventListener('click',reviewText);$('closeReviewButton').addEventListener('click',()=>safeClose($('reviewDialog')));$('pdfButton').addEventListener('click',savePdf);$('shareButton').addEventListener('click',sharePdf);$('printButton').addEventListener('click',printReport);$('sendButton').addEventListener('click',sendToProfessor);$('messageOk').addEventListener('click',()=>safeClose($('messageDialog')));
    const dz=$('dropZone');['dragenter','dragover'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add('dragover')}));['dragleave','drop'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove('dragover')}));dz.addEventListener('drop',async e=>{const f=e.dataTransfer.files?.[0];if(f)try{setImage(await fileToDataUrl(f),f.name)}catch(err){showMessage('Imagem não carregada',err.message,'error')}})
  }
  restoreDraft();bind();if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
})();
