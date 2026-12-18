(()=>{
const $=s=>document.querySelector(s), app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const norm=s=>String(s||'').toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const ARTS=/^(le|la|les|l|un|une|des|du|de|d|the|a)\s+/;
const autoKeys=a=>{let n=norm(a);while(ARTS.test(n))n=n.replace(ARTS,'');return [n||norm(a)]};
const NAV=20,avSrc=n=>`avatars/a${n}.webp`,avImg=(n,c='av')=>n?`<img class="${c}" src="${avSrc(n)}" alt="">`:'';
// ---------- maîtrise des questions (stats locales) ----------
const qid=q=>{const t=String(q.q||(q.clues&&q.clues.join(' '))||q.spell||'');let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h.toString(36)};
let STATS=null;const stats=()=>STATS||(STATS=store.get('geh-stats',{}));
function record(q,ok){if(!q)return;const st=stats(),id=q.id||qid(q),r=st[id]||(st[id]={ok:0,ko:0,s:0});ok?(r.ok++,r.s++):(r.ko++,r.s=0);r.t=Date.now();store.set('geh-stats',st)}
const MASTER=3;
function recordSpeed(good,mine){const sp=store.get('geh-speed',{n:0,sum:0,best:0,opp:{}});
  sp.n++;sp.sum+=mine.rt;sp.best=sp.best?Math.min(sp.best,mine.rt):mine.rt;
  good.filter(x=>x.who!==myId).forEach(x=>{const o=sp.opp[x.who]||(sp.opp[x.who]={nom:'',w:0,l:0,t:0});o.nom=O.names[x.who]||o.nom;
    Math.abs(x.rt-mine.rt)<100?o.t++:mine.rt<x.rt?o.w++:o.l++});
  store.set('geh-speed',sp)}
function level(q){const r=stats()[q.id||qid(q)];if(!r)return 'new';if(r.s>=MASTER)return 'acq';if(r.ko>r.ok||r.s===0)return 'weak';return 'prog'}
function weakScore(q){const r=stats()[q.id||qid(q)];if(!r)return 1;if(r.s>=MASTER)return -10;return r.ko*2-r.ok-r.s*2+3}
// ordre intelligent : les moins bien réussies d'abord, les acquis à la fin (ou exclus)
function smartOrder(list){const sh=shuffle(list);if(S.smart===false)return sh;
  const ord={weak:0,new:1,prog:2,acq:3},s2=sh.sort((a,b)=>ord[level(a)]-ord[level(b)]||weakScore(b)-weakScore(a));
  if(S.incAcq)return s2;const non=s2.filter(q=>level(q)!=='acq');return non.length?non:s2}
function counts(L){const c={weak:0,prog:0,acq:0,new:0};L.forEach(q=>c[level(q)]++);return c}
function mbar(L){const c=counts(L),t=L.length||1;return ['weak','prog','acq','new'].map(k=>`<i class="m-${k}" style="width:${c[k]/t*100}%"></i>`).join('')}
const pct=(a,b)=>b?Math.round(a/b*100):0;
const ptsOf=(q,ci=0)=>q.clues?q.pts[Math.min(ci,q.pts.length-1)]:(q.p||10);
const answerOf=q=>q.spell?q.spell:q.a;
function isRight(q,val){
  if(!val||!val.trim())return false;
  if(q.spell)return val.trim().toLowerCase().replace(/’/g,"'")===q.spell;
  const n=' '+norm(val)+' ';
  return (q.k||autoKeys(q.a)).some(k=>k.split('&').every(p=>{p=norm(p);return p.length<=3?n.includes(' '+p+' '):n.includes(p)}));
}
const rate=()=>S.rate??1.3;
function speak(q){
  if(!('speechSynthesis' in window)||!rate())return;
  speechSynthesis.cancel();
  const v=speechSynthesis.getVoices().find(v=>/fr[-_]CA/i.test(v.lang))||speechSynthesis.getVoices().find(v=>/^fr/i.test(v.lang));
  [q.spell,q.s,q.spell].forEach(t=>{const u=new SpeechSynthesisUtterance(t);u.lang='fr-CA';if(v)u.voice=v;u.rate=Math.max(.8,rate()*.8);speechSynthesis.speak(u)});
}
const blank=q=>esc(q.s).replace(new RegExp(q.spell,'i'),'<b style="color:var(--gold)">_____</b>');

// ---------- banques ----------
const mine=()=>store.get('geh-mine',[]);
const EN=LANG==='en',SRL=EN?['en-CA','en-US']:['fr-CA','fr-FR'];
const CULTURE=(EN?window.CULTURE_EN:window.CULTURE)||[];
if(EN&&window.DIVERS_EN)DIVERS=window.DIVERS_EN;
const SRC={mine:()=>EN?mine():[...SHEET,...mine()],divers:()=>DIVERS,culture:()=>CULTURE};
const DIF=['','Facile','Moyen','Difficile'];
let S=store.get('geh-prefs',{src:SHEET.length&&!EN?'mine':'culture',cats:{},lv:[1,2,3,4,5],len:20,timer:true});
if(!SRC[S.src])S.src='mine';if(!S.dif)S.dif=[1,2,3];
const save=()=>store.set('geh-prefs',S);
const catsOf=src=>[...new Set(SRC[src]().map(q=>q.c))];
function pool(){
  let list=SRC[S.src]();
  if(S.src==='divers')list=list.filter(q=>S.lv.includes(q.n));
  if(S.src==='culture')list=list.filter(q=>S.dif.includes(q.lvl||2));
  const off=S.cats[S.src]||[];
  return list.filter(q=>!off.includes(q.c));
}
let G=null,timerId=null;
const stopTimer=()=>{clearInterval(timerId);timerId=null};

// ---------- accueil ----------
const openF=new Set(store.get('geh-open',[]));
const fold=(id,title,sum,body)=>`<details class="fold" data-fold="${id}" ${openF.has(id)?'open':''}><summary><span>${title}</span><em>${esc(sum)}</em></summary><div class="fb">${body}</div></details>`;
app.addEventListener('toggle',e=>{const f=e.target.dataset?.fold;if(!f)return;e.target.open?openF.add(f):openF.delete(f);store.set('geh-open',[...openF])},true);
function home(){
  stopTimer();G=null;setTimeout(pillUpd,0);
  const cats=catsOf(S.src),off=S.cats[S.src]||[],n=pool().length,best=store.get('geh-best',{})[S.src];
  const tab=(k,t,c)=>`<button data-src="${k}" class="${S.src===k?'on':''}">${t}<small>${c} questions</small></button>`;
  app.innerHTML=`
  <div class="hero"><img src="icon-192.webp" alt="Logo Genia"><div><h1>Genia</h1><p>${P?['Salut '+esc(P.nom),esc(P.ecole)].filter(Boolean).join(' · '):'Révise, teste-toi, deviens imbattable.'}</p></div>${P?`<button class="me ${P.av?'hasav':''}" data-act="profil" aria-label="Mon profil">${P.av?avImg(P.av,'meav'):esc(P.nom.trim()[0]||'?').toUpperCase()}</button>`:''}</div>
  <button class="pill" id="pill" data-go="online" style="display:none"></button>
  <div class="tabs">${tab('mine','Mes questions',(EN?0:SHEET.length)+mine().length)}${tab('culture','Culture G',CULTURE.length)}${tab('divers','Divers',DIVERS.length)}</div>
  ${S.src==='culture'?fold('dif','Difficulté',S.dif.length===3?'Tous les niveaux':S.dif.map(l=>DIF[l]).join(', '),`<div class="chips">${[1,2,3].map(l=>`<button class="chip gold ${S.dif.includes(l)?'on':''}" data-dif="${l}">${DIF[l]} <small>${CULTURE.filter(q=>q.lvl===l).length}</small></button>`).join('')}</div>`):''}
  ${S.src==='divers'?fold('lv','Niveau',S.lv.length===5?'Sec 1 à 5':S.lv.map(l=>'Sec '+l).join(', '),`<div class="chips">${[1,2,3,4,5].map(l=>`<button class="chip gold ${S.lv.includes(l)?'on':''}" data-lv="${l}">Sec ${l}</button>`).join('')}</div>`):''}
  ${S.src==='mine'&&!SRC.mine().length?`<div class="drop" id="drop0"><h3>Ajoute tes propres questions</h3><p>Prends une photo ou une capture de ta feuille : l'IA trouve les réponses et prépare les choix.</p><div class="row" style="justify-content:center"><button class="btn gold" data-go="import">Ajouter mes questions</button></div></div>`:`
  ${fold('cat','Catégories',off.length?`${cats.length-off.length} sur ${cats.length}`:'Toutes',`<div class="chips"><button class="chip ${off.length?'':'on'}" data-all>Toutes</button>${cats.map(c=>`<button class="chip ${off.includes(c)?'':'on'}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>`)}
  ${fold('opt','Réglages',`${qcm()?'Choix multiples':'Réponse écrite'} · ${S.len||'Toutes les'} q.`,`<div class="opts"><div class="seg"><button data-act="qcm" class="${qcm()?'on':''}">Choix multiples</button><button data-act="qcm" class="${qcm()?'':'on'}">Réponse écrite</button></div></div><div class="lbl">Langue</div><div class="opts"><div class="seg"><button data-act="lang" data-l="fr" class="${EN?'':'on'}">Français</button><button data-act="lang" data-l="en" class="${EN?'on':''}">English</button></div></div><div class="lbl">Lecture à voix haute</div><div class="opts"><div class="seg">${[[0,'Muette'],[1,'Lente'],[1.3,'Normale'],[1.6,'Rapide']].map(([v,t])=>`<button data-act="orate" data-r="${v}" class="${rate()===v?'on':''}">${t}</button>`).join('')}</div></div><div class="lbl">Examen</div><div class="opts"><div class="seg">${[10,20,30,0].map(l=>`<button data-len="${l}" class="${S.len===l?'on':''}">${l||'Tout'}</button>`).join('')}</div>
    </div><div class="lbl">Chrono de l'examen</div><div class="opts"><div class="seg">${[0,10,20,30,45].map(t=>`<button data-act="etime" data-t="${t}" class="${(S.timer?(S.etime||30):0)===t?'on':''}">${t?t+' s':'Aucun'}</button>`).join('')}</div></div>
    <div class="lbl">Révision intelligente</div><div class="opts" style="flex-direction:column;align-items:flex-start">
    <button class="tog" data-act="tsmart"><span class="sw ${S.smart!==false?'on':''}"></span>Les questions les moins réussies d'abord</button>
    <button class="tog" data-act="tacq"><span class="sw ${S.incAcq?'on':''}"></span>Inclure les questions déjà acquises</button></div>`)}
  <div class="count"><b>${n}</b> question${n>1?'s':''} sélectionnée${n>1?'s':''}</div>
  <div class="modes">
    <button class="mode rev" data-go="rev"><h2>Révision</h2><p>Les questions les moins réussies d'abord. Les ratées reviennent.</p><span class="go">Commencer</span></button>
    <button class="mode exa" data-go="exam"><h2>Examen</h2><p>Tu écris ta réponse, on calcule ton pointage comme en vrai match.</p><span class="go">Me tester</span></button>
    <button class="mode duo" data-go="duel"><h2>Duel</h2><p>2 joueurs face à face sur le même téléphone.</p><span class="go">Affronter</span></button>
    <button class="mode onl" data-go="online"><h2>En ligne</h2><p>Entre dans une salle avec un code, vois qui est là et lance un défi.</p><span class="go">Jouer en ligne</span></button>
  </div>
  ${(()=>{const L=pool(),a=L.filter(q=>level(q)==='acq').length,w=L.filter(q=>level(q)==='weak').length;return `<button class="statb" data-act="stats"><span><b>Mes statistiques</b><small>${pct(a,L.length)} % acquis · ${w} à revoir</small></span><span class="mbar">${mbar(L)}</span></button>`})()}
  ${best!=null?`<div class="best">Meilleur examen ici : <b>${best} %</b></div>`:''}`}
  <div class="row">${installEvt?'<button class="btn ghost" data-install>Installer l\'app</button>':''}</div>`;
}
app.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.src){S.src=d.src;save();home()}
  else if(d.dif){const l=+d.dif;S.dif=S.dif.includes(l)?S.dif.filter(x=>x!==l):[...S.dif,l].sort();if(!S.dif.length)S.dif=[l];save();home()}
  else if(d.lv){const l=+d.lv;S.lv=S.lv.includes(l)?S.lv.filter(x=>x!==l):[...S.lv,l].sort();if(!S.lv.length)S.lv=[l];save();home()}
  else if('all' in d){S.cats[S.src]=[];save();home()}
  else if(d.cat){const o=S.cats[S.src]||[];const c=d.cat;let nx=o.includes(c)?o.filter(x=>x!==c):[...o,c];if(nx.length>=catsOf(S.src).length)nx=catsOf(S.src).filter(x=>x!==c);S.cats[S.src]=nx;save();home()}
  else if(d.len){S.len=+d.len;save();home()}
  else if('timer' in d){S.timer=!S.timer;save();home()}
  else if('install' in d){installEvt.prompt();installEvt=null}
  else if(d.go==='rev')startRev(pool());
  else if(d.go==='exam')startExam();
  else if(d.go==='import')importScreen();
  else if(d.go==='duel')duelSetup();
  else if(d.go==='online')onlineScreen();
  else if(d.go==='home')home();
  else if(d.act&&ACT[d.act])ACT[d.act](b);
});

// ---------- rendu question ----------
function qBlock(q,ci,reveal){
  let h=`<span class="tag">${esc(q.c)}${q.n?` <em>Sec ${q.n}</em>`:q.lvl?` <em>${DIF[q.lvl]}</em>`:''}${G.mode==='exam'?` <em>${ptsOf(q,ci)} pts</em>`:''}</span>`;
  if(q.clues){h+=q.clues.slice(0,ci+1).map((c,i)=>`<div class="clue"><b>${q.pts[i]} p.</b>${esc(c)}</div>`).join('')}
  else if(q.spell){h+=`<div class="q">Comment épelle-t-on le mot manquant ?</div><div class="clue">${reveal?esc(q.s):blank(q)}</div><button class="say" data-act="say">Écouter le mot et la phrase</button>`}
  else h+=`<div class="q">${esc(q.q)}</div>`;
  if(q.h)h+=`<div class="hint">Indice : ${esc(q.h)}</div>`;
  return h;
}
const topBar=(i,n,extra='')=>`<div class="top"><button class="x" data-go="home" aria-label="Quitter">✕</button><div class="bar"><i style="width:${i/n*100}%"></i></div>${extra}<span class="n">${Math.min(i+1,n)} / ${n}</span></div>`;

// ---------- révision ----------
function startRev(list){
  if(!list.length)return;
  G={mode:'rev',deck:smartOrder(list),i:0,ci:0,rev:false,first:new Map(),total:list.length};
  rev();
}
// ---------- choix de réponses ----------
const qcm=()=>S.qcm!==false;
const NUMW=['Deux','Trois','Quatre','Cinq','Six','Sept','Huit','Neuf','Dix','Onze','Douze'];
const GRAM=['Nom','Verbe','Adjectif','Adverbe','Déterminant','Pronom','Préposition','Conjonction'];
const wc=t=>String(t).split(/\s+/).length;
function misspell(w){const v=new Set(),R=[[/ss/,'s'],[/([^s])s(?!s)/,'$1ss'],[/é/,'è'],[/é/,'e'],[/ph/,'f'],[/ie$/,'i'],[/ées$/,'és'],[/ées$/,'ée'],[/nn/,'n'],[/n(?!n)/,'nn'],[/i/,'y'],[/g/,'gu'],[/a/,'e']];
  for(const[a,b]of R)if(a.test(w))v.add(w.replace(a,b));v.delete(w);return shuffle([...v]).slice(0,3)}
function choicesFor(q){
  const ans=answerOf(q);let d=[];
  if(q.d)d=shuffle(q.d).slice(0,3);
  else if(q.spell)d=misspell(q.spell);
  else if(NUMW.includes(ans)){const i=NUMW.indexOf(ans);d=shuffle([i-2,i-1,i+1,i+2].filter(x=>x>=0&&x<NUMW.length).map(x=>NUMW[x])).slice(0,3)}
  else if(GRAM.includes(ans))d=shuffle(GRAM.filter(x=>x!==ans)).slice(0,3);
  else if(/^\d+$/.test(norm(ans))){const n=+norm(ans),st=n>1000?[-10,10,-100,25]:n>100?[-10,10,20,-20,100]:[-2,-1,1,2,n];d=shuffle([...new Set(st.map(x=>n+x).filter(x=>x>0&&x!==n))]).slice(0,3).map(String)}
  if(d.length<3){
    const all=[...SRC[S.src](),...SHEET,...DIVERS,...CULTURE],seen=new Set([norm(ans)]),pick=list=>shuffle(list).sort((x,y)=>Math.abs(wc(answerOf(x))-wc(ans))-Math.abs(wc(answerOf(y))-wc(ans))).forEach(x=>{const t=answerOf(x),n=norm(t);if(d.length<3&&!seen.has(n)&&!x.spell&&!isRight(q,t)){seen.add(n);d.push(t)}});
    d.forEach(t=>seen.add(norm(t)));
    pick(all.filter(x=>x.c===q.c&&x!==q));pick(all.filter(x=>x!==q));
  }
  return shuffle([ans,...d.slice(0,3)]);
}
function chBlock(q,picked,lock){
  if(G.chFor!==q){G.ch=choicesFor(q);G.chFor=q}
  const ans=answerOf(q);
  return `<div class="choices">${G.ch.map((c,i)=>`<button class="choice ${lock?(c===ans?'ok':c===picked?'ko':'dim'):''}" data-act="pick" data-i="${i}" ${lock?'disabled':''}><b>${'ABCD'[i]}</b><span>${esc(c)}</span></button>`).join('')}</div>`;
}
function rev(){
  const q=G.deck[G.i];if(!q)return revEnd();
  const more=q.clues&&G.ci<q.clues.length-1&&!G.rev,mc=qcm();
  app.innerHTML=topBar(G.i,G.deck.length)+`<div class="card">${qBlock(q,G.ci,G.rev)}
  ${mc?chBlock(q,G.picked,G.rev):''}
  ${G.rev?(mc?`<div class="ans ${G.picked===answerOf(q)?'ok':'ko'}"><small>${G.picked===answerOf(q)?'Bravo !':'La bonne réponse'}</small><div>${esc(answerOf(q))}</div></div>
   <div class="acts"><button class="btn pri" data-act="mcnext">Suivante</button></div>`
   :`<div class="ans"><small>Réponse</small><div>${esc(answerOf(q))}</div></div>
   <div class="acts"><button class="btn bad" data-act="again">À revoir</button><button class="btn good" data-act="knew">Je savais</button></div>`)
  :`<div class="acts">${more?'<button class="btn" data-act="clue">Indice suivant</button>':''}${mc?'<button class="btn ghost" data-act="show">Je ne sais pas</button>':'<button class="btn pri" data-act="show">Voir la réponse</button>'}</div>`}
  </div><div class="keys">${mc?'1 à 4 : choisir · Entrée : suivante':'Espace : réponse · 1 : à revoir · 2 : je savais'}</div>`;
  if(q.spell&&!G.rev)setTimeout(()=>speak(q),250);
}
function revNext(knew){
  const q=G.deck[G.i];record(q,knew);
  if(!G.first.has(q))G.first.set(q,knew);
  if(!knew)G.deck.splice(Math.min(G.i+4,G.deck.length),0,q);
  G.i++;G.ci=0;G.rev=false;G.picked=null;G.chFor=null;rev();
}
function revEnd(){
  const ok=[...G.first.values()].filter(Boolean).length,t=G.first.size;
  app.innerHTML=`<div class="card end"><img src="icon-192.webp" alt=""><div class="big">${pct(ok,t)} %</div><p class="count">réussies du premier coup (${ok} sur ${t})</p>
  <div class="row" style="justify-content:center"><button class="btn pri" data-act="revagain">Recommencer</button><button class="btn" data-go="home">Accueil</button></div></div>`;
  G.last=[...G.first.keys()];
}

// ---------- examen ----------
function startExam(list){
  let d=list?shuffle(list):smartOrder(pool());if(!list&&S.len)d=d.slice(0,S.len);if(!d.length)return;
  G={mode:'exam',deck:d,i:0,ci:0,done:false,score:0,max:d.reduce((s,q)=>s+ptsOf(q,0),0),res:[]};
  exam();
}
function exam(){
  stopTimer();
  const q=G.deck[G.i];if(!q)return examEnd();
  const r=G.res[G.i],more=q.clues&&G.ci<q.clues.length-1&&!G.done;
  app.innerHTML=topBar(G.i,G.deck.length,`<span class="score">${pct(G.score,G.res.reduce((t,r)=>t+ptsOf(r.q,0),0))} %</span>`)+`<div class="card">${qBlock(q,G.ci,G.done)}
  ${G.done&&r.mc?chBlock(q,r.val,true):''}
  ${G.done?`<div class="ans ${r.ok?'ok':'ko'}"><small>${r.ok?'Bonne réponse !':(r.val?'Pas tout à fait':'Temps écoulé ou passé')}</small><div>${esc(answerOf(q))}</div>${r.val&&!r.ok?`<div class="v">Ta réponse : ${esc(r.val)}</div>`:''}</div>
   <div class="acts">${!r.ok&&r.val&&!r.mc?'<button class="btn good" data-act="override">J\'avais raison</button>':''}<button class="btn pri" data-act="next">${G.i+1<G.deck.length?'Question suivante':'Voir mon résultat'}</button></div>`
  :`${qcm()?chBlock(q,null,false):'<input class="in" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Ta réponse…">'}
   ${S.timer?'<div class="timer" id="tm"><i style="width:100%"></i></div>':''}
   <div class="acts">${more?`<button class="btn" data-act="clue">Indice suivant (${ptsOf(q,G.ci+1)} pts)</button>`:''}<button class="btn ghost" data-act="skip">Passer</button>${qcm()?'':'<button class="btn pri" data-act="submit">Valider</button>'}</div>`}
  </div><div class="keys">Entrée : valider / continuer</div>`;
  if(!G.done){
    const inp=$('#ans');if(inp)setTimeout(()=>inp.focus(),50);
    if(q.spell)setTimeout(()=>speak(q),250);
    if(S.timer){const base=S.etime||30,tot=q.spell?base+5:base;let t=G.tleft??tot;G.tleft=t;const tm=$('#tm');
      const draw=()=>{tm.firstChild.style.width=(t/tot*100)+'%';tm.classList.toggle('low',t<=5)};draw();
      timerId=setInterval(()=>{t--;G.tleft=t;draw();if(t<=0){stopTimer();submit($('#ans')?.value||'')}},1000)}
  }
}
function submit(val){
  stopTimer();const q=G.deck[G.i],mc=qcm(),ok=mc?val===answerOf(q):isRight(q,val),pts=ok?ptsOf(q,G.ci):0;
  G.score+=pts;G.res[G.i]={q,val:val.trim(),ok,pts,mc};record(q,ok);G.done=true;G.tleft=null;exam();
}
function examEnd(){
  stopTimer();
  const pc=G.max?Math.round(G.score/G.max*100):0,ok=G.res.filter(r=>r.ok).length,miss=G.res.filter(r=>!r.ok);
  const best=store.get('geh-best',{});if(G.deck.length>=10&&(best[S.src]??-1)<pc){best[S.src]=pc;store.set('geh-best',best)}
  const msg=pc>=90?'Niveau finale provinciale.':pc>=75?'Solide. Ton équipe compte sur toi.':pc>=50?'Bon départ, encore un peu de révision.':'On révise et on revient plus fort.';
  app.innerHTML=`<div class="card end"><img src="icon-192.webp" alt=""><div class="big">${pc} %</div><p class="count">${msg}</p>
  <div class="stats"><div><b>${pct(ok,G.res.length)} %</b>de bonnes réponses</div><div><b>${ok}/${G.res.length}</b>bonnes réponses</div></div>
  <div class="row" style="justify-content:center">${miss.length?'<button class="btn gold" data-act="revmiss">Réviser mes erreurs</button>':''}<button class="btn pri" data-go="exam">Nouvel examen</button><button class="btn" data-go="home">Accueil</button></div>
  ${miss.length?`<ul class="miss">${miss.map(r=>`<li>${esc(r.q.q||(r.q.clues?r.q.clues.at(-1):'Épeler : '+r.q.s))}<span>${esc(answerOf(r.q))}</span>${r.val?`<i>Toi : ${esc(r.val)}</i>`:''}</li>`).join('')}</ul>`:''}</div>`;
  G.missed=miss.map(r=>r.q);
}

function statsScreen(){
  stopTimer();G=null;const L=pool(),c=counts(L),cats=[...new Set(L.map(q=>q.c))];
  const hard=L.filter(q=>stats()[qid(q)]&&level(q)!=='acq').sort((a,b)=>weakScore(b)-weakScore(a)).slice(0,15);
  app.innerHTML=`<div class="top"><button class="x" data-go="home" aria-label="Retour">✕</button><h2 style="font-size:20px">Mes statistiques</h2></div>
  <div class="codebox"><small>Questions acquises (sélection actuelle)</small><div class="code" style="letter-spacing:2px;padding:0">${pct(c.acq,L.length)} %</div>
  <div class="mbar big">${mbar(L)}</div>
  <div class="legend"><span><i class="m-weak"></i>À revoir ${c.weak}</span><span><i class="m-prog"></i>En progrès ${c.prog}</span><span><i class="m-acq"></i>Acquises ${c.acq}</span><span><i class="m-new"></i>Jamais vues ${c.new}</span></div></div>
  <div class="row"><button class="btn pri" style="flex:1" data-act="revweak" ${c.weak+c.prog?'':'disabled'}>Réviser mes points faibles (${c.weak+c.prog})</button></div>
  <small style="display:block;color:var(--mut);margin-top:6px">Une question est acquise après ${MASTER} bonnes réponses de suite. Une erreur la remet à revoir.</small>
  ${(()=>{const sp=store.get('geh-speed',null);if(!sp||!sp.n)return'';const op=Object.values(sp.opp).sort((a,b)=>(b.w+b.l+b.t)-(a.w+a.l+a.t));
    return `<div class="lbl">Rapidité en ligne (quand plusieurs ont la bonne réponse)</div><div class="codebox" style="text-align:left"><div style="display:flex;justify-content:space-around;text-align:center"><div><b style="font-size:22px">${fmtS(sp.sum/sp.n)}</b><small style="display:block">temps moyen</small></div><div><b style="font-size:22px">${fmtS(sp.best)}</b><small style="display:block">meilleur temps</small></div></div>
    ${op.map(o=>`<div class="catrow"><div class="ct"><b>vs ${esc(o.nom||'?')}</b><small>${o.w+o.l+o.t} duels de vitesse</small></div><div style="flex:1;font-size:13px"><span class="g">${o.w}</span> gagnés · <span class="r">${o.l}</span> perdus${o.t?' · '+o.t+' même clic':''}</div></div>`).join('')}</div>`})()}
  <div class="lbl">Par catégorie (de la moins bonne à la meilleure)</div>
  ${cats.map(k=>{const Lc=L.filter(q=>q.c===k),cc=counts(Lc);return{k,Lc,cc,r:(cc.acq+cc.prog*.5)/Lc.length-(cc.weak/Lc.length)}}).sort((a,b)=>a.r-b.r).map(({k,Lc,cc})=>`<div class="catrow"><div class="ct"><b>${esc(k)}</b><small>${cc.acq}/${Lc.length} acquises${cc.weak?' · '+cc.weak+' à revoir':''}</small></div><div class="mbar">${mbar(Lc)}</div></div>`).join('')}
  ${hard.length?`<div class="lbl">Tes questions les plus difficiles</div><ul class="miss">${hard.map(q=>{const r=stats()[qid(q)];return `<li>${esc(q.q||(q.clues?q.clues.at(-1):'Épeler : '+q.s))}<span>${esc(answerOf(q))}</span><i>${r.ko} erreur${r.ko>1?'s':''} · ${r.ok} bonne${r.ok>1?'s':''}</i></li>`}).join('')}</ul>`:'<p class="note">Joue quelques parties : tes questions difficiles apparaîtront ici.</p>'}
  <div class="row" style="justify-content:center;margin-top:20px"><button class="btn ghost" data-act="statreset">${G?.rz?'Touche encore pour confirmer':'Remettre mes statistiques à zéro'}</button></div>`;
}
let rz=0;
const ACT={
  say(){speak(G.deck[G.i])},
  show(){G.rev=true;G.picked=null;rev()},
  clue(){G.ci++;G.mode==='rev'?rev():(G.tleft=null,exam())},
  knew(){revNext(true)},again(){revNext(false)},
  revagain(){startRev(G.last)},
  submit(){submit($('#ans').value)},
  skip(){submit('')},
  next(){G.i++;G.ci=0;G.done=false;G.chFor=null;exam()},
  pick(b){const v=G.ch[+b.dataset.i];if(G.mode==='rev'){G.picked=v;G.rev=true;rev()}else if(!G.done)submit(v)},
  mcnext(){revNext(G.picked===answerOf(G.deck[G.i]))},
  qcm(){S.qcm=!qcm();save();home()},
  etime(b){const t=+b.dataset.t;S.timer=t>0;if(t)S.etime=t;save();home()},
  tsmart(){S.smart=S.smart===false;save();home()},
  tacq(){S.incAcq=!S.incAcq;save();home()},
  stats(){statsScreen()},
  revweak(){const L=pool().filter(q=>['weak','prog'].includes(level(q)));if(L.length)startRev(L)},
  statreset(b){if(Date.now()-rz<4000){STATS={};store.set('geh-stats',{});store.set('geh-speed',{n:0,sum:0,best:0,opp:{}});rz=0;statsScreen()}else{rz=Date.now();b.textContent='Touche encore pour confirmer'}},
  orate(b){S.rate=+b.dataset.r;save();home();if(S.rate)say(['Lecture lente.','Lecture normale.','Lecture rapide.'][[1,1.3,1.6].indexOf(S.rate)])},
  override(){const r=G.res[G.i];r.ok=true;r.pts=ptsOf(r.q,G.ci);G.score+=r.pts;exam()},
  revmiss(){startRev(G.missed)},
};
document.addEventListener('keydown',e=>{
  if(!G)return;
  if(qcm()&&/^[1-4]$/.test(e.key)&&!(G.mode==='rev'?G.rev:G.done)){const b=document.querySelectorAll('.choice')[+e.key-1];if(b)ACT.pick(b);return}
  if(G.mode==='rev'&&qcm()){if(e.key==='Enter'&&G.rev)ACT.mcnext();return}
  if(G.mode==='rev'){if(e.target.tagName==='TEXTAREA')return;
    if(e.key===' '&&!G.rev){e.preventDefault();ACT.show()}else if(G.rev&&e.key==='1')ACT.again();else if(G.rev&&(e.key==='2'||e.key==='Enter'))ACT.knew()}
  else if(G.mode==='exam'&&e.key==='Enter'){e.preventDefault();G.done?ACT.next():ACT.submit()}
});

// ---------- import ----------
let pending='';
// ---------- import : capture d'écran + remplissage IA ----------
let AIQ=[],aiBusy=false;
function importScreen(){
  stopTimer();G=null;const m=mine();
  app.innerHTML=`<div class="top"><button class="x" data-go="home" aria-label="Retour">✕</button><h2 style="font-size:22px">Mes questions perso</h2></div>
  <div class="drop" id="drop"><h3>Captures d'écran ou photos de feuilles</h3><p>L'IA lit chaque question, trouve la réponse et prépare 3 mauvais choix crédibles. Tu vérifies avant d'ajouter.</p>
  <div class="row" style="justify-content:center"><label class="btn gold" style="cursor:pointer">Choisir des captures<input type="file" id="aifile" multiple accept="image/*" hidden></label></div>
  <details class="fold" style="margin-top:12px;text-align:left"><summary><span>Ou coller du texte</span></summary><div class="fb"><textarea class="in" id="aitxt" style="min-height:120px" placeholder="Colle ici des questions (avec ou sans réponses)…"></textarea><button class="btn" style="margin-top:8px" data-act="aitext">Remplir avec l'IA</button></div></details></div>
  <div id="aicode" style="display:none" class="row"><input class="in" id="aicodein" style="margin:0;flex:1;font-size:15px" placeholder="Code d'accès à l'IA"><button class="btn pri" data-act="aicode">OK</button></div>
  <div id="stat" class="note"></div>
  <div id="aiq"></div>
  <details class="fold"><summary><span>Sans IA (texte ou fichier)</span><em>question | réponse</em></summary><div class="fb">
  <p class="note" style="margin-top:0">Fichiers .txt, .csv ou .json, ou photo lue sans IA. Format : une question par ligne, <b>question | réponse</b>.</p>
  <label class="btn" style="cursor:pointer;display:inline-block">Choisir des fichiers<input type="file" id="file" multiple accept="image/*,.txt,.csv,.json" hidden></label>
  <div id="ed" style="${pending?'':'display:none'}"><textarea class="in" id="txt">${esc(pending)}</textarea>
  <div class="row"><input class="in" id="cat" style="margin:0;flex:1;font-size:15px" placeholder="Catégorie" value="Feuille importée"><button class="btn pri" data-act="doimport">Ajouter</button></div></div></div></details>
  <div class="note">Questions perso enregistrées sur cet appareil : <b style="color:var(--gold)">${m.length}</b></div>
  ${m.length?`<div class="row"><button class="btn" data-act="export">Exporter (.json)</button><button class="btn bad" data-act="wipe">Tout effacer</button></div>`:''}`;
  const dz=$('#drop');
  ['dragenter','dragover'].forEach(t=>dz.addEventListener(t,e=>{e.preventDefault();dz.classList.add('hov')}));
  ['dragleave','drop'].forEach(t=>dz.addEventListener(t,()=>dz.classList.remove('hov')));
  $('#file').addEventListener('change',e=>handleFiles(e.target.files));
  $('#aifile').addEventListener('change',e=>aiFiles([...e.target.files]));
  aiRender();
}
function shrink(file){return new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);
  img.onload=()=>{const M=1600,r=Math.min(1,M/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*r);c.height=Math.round(img.height*r);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res({type:'image/jpeg',data:c.toDataURL('image/jpeg',.82).split(',')[1]})};
  img.onerror=()=>rej(new Error('image illisible'));img.src=u})}
let aiLast=null;
async function aiCall(payload){
  const r=await fetch('/api/extraire',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...payload,lang:LANG,code:S.aiCode||''})});
  let j={};try{j=await r.json()}catch(e){}
  if(r.status===401&&j.needCode){aiLast=payload;$('#aicode').style.display='';throw new Error('Entre le code d\'accès à l\'IA, puis touche OK.')}
  if(!r.ok)throw new Error(j.error||('erreur '+r.status));
  return j.questions||[];
}
async function aiRun(batches){
  if(aiBusy)return;aiBusy=true;const st=$('#stat');let n=0;
  try{for(const [i,b] of batches.entries()){st.textContent=`L'IA lit ${batches.length>1?'le lot '+(i+1)+'/'+batches.length:'ta feuille'}… (environ 20 s)`;
      const qs=await aiCall(b);AIQ.push(...qs.map(q=>({...q,keep:true})));n+=qs.length;aiRender()}
    st.textContent=n?`${n} questions trouvées. Vérifie-les, puis touche « Ajouter ».`:'Aucune question trouvée. Essaie une image plus nette ou plus rapprochée.'}
  catch(e){st.textContent=e.message}
  aiBusy=false;
}
async function aiFiles(files){
  files=files.filter(f=>f.type.startsWith('image/'));if(!files.length)return;if(!$('#aifile'))importScreen();
  $('#stat').textContent='Préparation des images…';
  const imgs=[];for(const f of files){try{imgs.push(await shrink(f))}catch(e){}}
  const batches=[];for(let i=0;i<imgs.length;i+=3)batches.push({images:imgs.slice(i,i+3)});
  aiRun(batches);
}
const LV=['','Facile','Moyen','Difficile'];
function aiRender(){
  const box=$('#aiq');if(!box)return;const k=AIQ.filter(q=>q.keep).length;
  if(!AIQ.length){box.innerHTML='';return}
  box.innerHTML=`<div class="lbl">À vérifier (${k} retenue${k>1?'s':''})</div>
  ${AIQ.map((q,i)=>`<div class="aic ${q.keep?'':'off'}" data-i="${i}">
    <div class="aih"><input class="ain" data-f="c" value="${esc(q.c)}" placeholder="Catégorie"><select class="ain" data-f="lvl">${[1,2,3].map(l=>`<option value="${l}" ${q.lvl===l?'selected':''}>${LV[l]}</option>`).join('')}</select><button class="tx" data-act="aitog" data-i="${i}" aria-label="Retirer">${q.keep?'✕':'↺'}</button></div>
    <textarea class="ain aq" data-f="q" rows="2">${esc(q.q)}</textarea>
    <label class="al">Réponse</label><input class="ain ${q.a?'':'miss'}" data-f="a" value="${esc(q.a)}" placeholder="Réponse à compléter">
    <label class="al">Mauvais choix (séparés par ;)</label><input class="ain" data-f="d" value="${esc((q.d||[]).join(' ; '))}"></div>`).join('')}
  <div class="row aibar"><button class="btn pri" style="flex:1" data-act="aisave" ${k?'':'disabled'}>Ajouter ${k} question${k>1?'s':''}</button><button class="btn ghost" data-act="aiclear">Tout annuler</button></div>`;
  box.querySelectorAll('.ain').forEach(el=>el.addEventListener('input',()=>{const i=+el.closest('.aic').dataset.i,f=el.dataset.f,q=AIQ[i];
    if(f==='d')q.d=el.value.split(';').map(x=>x.trim()).filter(Boolean);else if(f==='lvl')q.lvl=+el.value;else q[f]=el.value;if(f==='a'){q.k=null;el.classList.toggle('miss',!el.value.trim())}}));
}
function linesFromParsed(arr){return arr.map(o=>`${(o.q||'').replace(/\|/g,'/')} | ${o.a||''}`).join('\n')}
function parseOcr(text){
  const out=[];let buf=[];
  text.split('\n').map(l=>l.trim()).filter(Boolean).forEach(l=>{
    const m=l.match(/^(.*?)\bR\s*\.?\s*:\s*(.+)$/);
    if(m){buf.push(m[1]);const q=buf.join(' ').replace(/^\s*\d+\s*[.)]?\s*/,'').replace(/^\d+\s*p\.\s*/,'').trim();if(q||m[2])out.push({q,a:m[2].trim()});buf=[]}
    else if(/^#\d+|points? par|©|Saison|secondaire$|^Q\.\s*#/i.test(l)){buf=[]}
    else buf.push(l);
  });
  return out;
}
let tess=null;
function loadTess(){return tess||(tess=new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';s.onload=res;s.onerror=()=>rej(new Error('Lecture d\'image indisponible hors ligne'));document.head.appendChild(s)}))}
async function handleFiles(files){
  files=[...files];if(!files.length)return;
  if(!$('#drop'))importScreen();
  const st=$('#stat');let acc=[];
  for(const [i,f] of files.entries()){
    st.textContent=`Lecture de ${f.name} (${i+1}/${files.length})…`;
    try{
      if(f.type.startsWith('image/')){
        await loadTess();
        const r=await Tesseract.recognize(f,'fra',{logger:m=>{if(m.status==='recognizing text')st.textContent=`Lecture de ${f.name} : ${Math.round(m.progress*100)} %`}});
        const p=parseOcr(r.data.text);acc.push(p.length?linesFromParsed(p):r.data.text);
      }else{
        const t=await f.text();
        if(/\.json$/i.test(f.name)){const j=JSON.parse(t);acc.push(linesFromParsed(Array.isArray(j)?j:j.questions||[]))}
        else acc.push(t.split('\n').map(l=>l.replace(/\t|;/,' | ')).join('\n'));
      }
    }catch(err){st.textContent='Erreur avec '+f.name+' : '+err.message}
  }
  pending=[pending,...acc].filter(Boolean).join('\n').trim();
  st.textContent='Texte extrait. Corrige au besoin, puis ajoute.';
  $('#ed').style.display='';$('#txt').value=pending;
}
Object.assign(ACT,{
  lang(b){if((b.dataset.l==='en')!==EN)setLang(b.dataset.l)},
  aitext(){const t=$('#aitxt').value.trim();if(t)aiRun([{texte:t}])},
  aicode(){S.aiCode=$('#aicodein').value.trim();save();$('#aicode').style.display='none';if(aiLast)aiRun([aiLast])},
  aitog(b){const q=AIQ[+b.dataset.i];q.keep=!q.keep;aiRender()},
  aiclear(){AIQ=[];aiRender();$('#stat').textContent=''},
  aisave(){const ok=AIQ.filter(q=>q.keep&&q.q.trim()&&q.a.trim()),miss=AIQ.filter(q=>q.keep&&!q.a.trim()).length;
    const add=ok.map(q=>({c:(q.c||'Feuille importée').trim(),lvl:q.lvl||2,q:q.q.trim(),a:q.a.trim(),k:q.k&&q.k.length?q.k:autoKeys(q.a),...(q.d&&q.d.length>=3?{d:q.d.slice(0,3)}:{})}));
    if(!add.length){$('#stat').textContent='Complète au moins une réponse avant d\'ajouter.';return}
    store.set('geh-mine',[...mine(),...add]);AIQ=AIQ.filter(q=>q.keep&&!q.a.trim());S.src='mine';save();importScreen();
    $('#stat').textContent=add.length+(add.length>1?' questions ajoutées':' question ajoutée')+' dans Mes questions.'+(miss?' '+miss+' sans réponse à compléter.':'')},
  doimport(){
    const cat=($('#cat').value||'Feuille importée').trim();
    const add=$('#txt').value.split('\n').map(l=>l.split('|')).filter(p=>p.length>=2&&p[0].trim()&&p[1].trim()).map(p=>({c:cat,q:p[0].trim(),a:p.slice(1).join('|').trim(),k:autoKeys(p.slice(1).join('|'))}));
    if(!add.length){$('#stat').textContent='Aucune ligne au format « question | réponse ».';return}
    store.set('geh-mine',[...mine(),...add]);pending='';S.src='mine';save();
    importScreen();$('#stat').textContent=add.length+' questions ajoutées.';
  },
  export(){const b=new Blob([JSON.stringify(mine(),null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='genie-en-herbe-mes-questions.json';a.click()},
  wipe(){if(confirm(T('Effacer toutes tes questions importées ?'))){store.set('geh-mine',[]);importScreen()}}
});
// glisser-déposer n'importe où
let dc=0;const cover=$('#dragcover');
addEventListener('dragenter',e=>{if(e.dataTransfer?.types?.includes('Files')){dc++;cover.style.display='flex'}});
addEventListener('dragleave',()=>{if(--dc<=0){dc=0;cover.style.display='none'}});
addEventListener('dragover',e=>e.preventDefault());
addEventListener('drop',e=>{e.preventDefault();dc=0;cover.style.display='none';const f=[...e.dataTransfer.files];if(!f.length)return;const im=f.filter(x=>x.type.startsWith('image/')),ot=f.filter(x=>!x.type.startsWith('image/'));if(im.length){if(!$('#aifile'))importScreen();aiFiles(im)}if(ot.length)handleFiles(ot)});

// ---------- PWA ----------
let installEvt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;if(!G&&!$('#drop'))home()});
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
// ---------- accueil animé + profil ----------
let P=store.get('geh-profil',null);
function profil(){
  G=null;stopTimer();
  app.innerHTML=`<div class="onb"><img src="icon-192.webp" alt=""><h1>${P?'Mon profil':'Bienvenue !'}</h1><p>${P?'Modifie tes infos.':pendingRoom?'Présente-toi, puis tu entres dans la salle '+esc(pendingRoom)+'.':'Présente-toi avant de commencer.'}</p>
  <form id="pf" autocomplete="off">
    <label>Ton avatar</label><div class="avgrid" id="avg">${Array.from({length:NAV},(_,i)=>`<button type="button" class="avb ${(P?.av||0)===i+1?'on':''}" data-av="${i+1}">${avImg(i+1)}</button>`).join('')}</div>
    <label>Prénom<input class="in" id="pn" maxlength="30" required value="${esc(P?.nom||'')}" placeholder="Ton prénom"></label>
    <label>Âge<input class="in" id="pa" type="number" inputmode="numeric" min="8" max="20" value="${esc(P?.age||'')}" placeholder="12"></label>
    <label>École<input class="in" id="pe" maxlength="60" value="${esc(P?.ecole||'')}" placeholder="Nom de ton école"></label>
    <button class="btn pri go" id="pgo" type="submit">${P?'Enregistrer':'Go'}</button>
  </form><div class="seg" style="margin-top:14px;display:inline-flex"><button data-act="lang" data-l="fr" class="${EN?'':'on'}">Français</button><button data-act="lang" data-l="en" class="${EN?'on':''}">English</button></div><small>Ces infos restent seulement sur ton appareil. <a href="confidentialite.html${EN?'#en':''}" style="color:var(--cyan)">Confidentialité</a></small>
  ${P?`<div class="lbl" style="margin-top:22px;text-align:left">Mes questions perso</div>
  <button class="btn" style="width:100%" data-go="import">Mes questions perso (sur ce téléphone)${mine().length?' · '+mine().length:''}</button>
  <small>Photographie une feuille ou tes notes de classe pour réviser dessus. Elles restent seulement sur ce téléphone.</small>
  <div class="row" style="justify-content:center"><button class="btn ghost" data-go="home">Retour</button></div>`:''}</div>`;
  $('#avg').addEventListener('click',e=>{const b=e.target.closest('.avb');if(!b)return;$('#avg .avb.on')?.classList.remove('on');b.classList.add('on')});
  const f=$('#pf'),pn=$('#pn'),chk=()=>$('#pgo').disabled=!pn.value.trim();chk();pn.addEventListener('input',chk);
  if(!P)setTimeout(()=>pn.focus(),300);
  f.addEventListener('submit',e=>{e.preventDefault();if(!pn.value.trim())return;
    const age=parseInt($('#pa').value)||null,first=!P;
    P={nom:pn.value.trim(),age,ecole:$('#pe').value.trim(),av:+($('#avg .avb.on')?.dataset.av||0)||P?.av||0};store.set('geh-profil',P);
    if(first&&age){const lv=Math.min(5,Math.max(1,age-11));S.lv=Array.from({length:lv},(_,i)=>i+1);save()}
    afterProfile()});
}
ACT.profil=profil;
const IQS=new URLSearchParams(location.search),INVITE=((location.pathname.match(/^\/s\/([A-Za-z0-9]{4,6})/)||[])[1]||IQS.get('salle')||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
if(INVITE){try{IQS.delete('salle');history.replaceState(null,'','/'+(IQS.toString()?'?'+IQS:''))}catch(e){}}
let pendingRoom=INVITE.length>=4?INVITE:'';
function avPopup(){
  if(!P||P.av||S.avAsk)return;
  const box=document.createElement('div');box.className='ov';box.id='avpop';
  box.innerHTML=`<div class="ovc"><h2>Nouveau : ton avatar !</h2><p>Choisis le personnage qui te représente. Tes amis le verront en ligne.</p>
  <div class="avgrid">${Array.from({length:NAV},(_,i)=>`<button type="button" class="avb" data-avp="${i+1}">${avImg(i+1)}</button>`).join('')}</div>
  <div class="row" style="justify-content:center"><button class="btn ghost" data-avlater>Plus tard</button></div></div>`;
  box.addEventListener('click',e=>{const b=e.target.closest('[data-avp]');
    if(b){P.av=+b.dataset.avp;store.set('geh-profil',P);box.remove();if(NET)NET.update();if($('.hero'))home();return}
    if(e.target.closest('[data-avlater]')){S.avAsk=true;save();box.remove()}});
  document.body.appendChild(box);
}
function afterProfile(){if(pendingRoom){const c=pendingRoom;pendingRoom='';app.innerHTML='<div class="onb" style="padding-top:30vh"><div id="ost" class="note">Connexion à la salle '+esc(c)+'…</div></div>';enterRoom(c)}else home()}
function boot(){
  app.innerHTML=`<div class="splash"><img src="icon-192.webp" alt=""><h1>Genia</h1></div>`;
  setTimeout(()=>{const sp=$('.splash');if(sp)sp.classList.add('out');setTimeout(()=>{P?afterProfile():profil();setTimeout(avPopup,600)},350)},1900);
  if(P&&!pendingRoom&&S.room&&S.stay&&(window.GEH_CONFIG||{}).supabaseUrl)setTimeout(()=>enterRoom(S.room,true),2400);
}
// ---------- duel 2 joueurs ----------
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let D=null,dT=[],rec=null,actx=null;
const later=(f,ms)=>dT.push(setTimeout(f,ms));
function dClear(){dT.forEach(clearTimeout);dT=[];if(D)clearInterval(D.iv),clearInterval(D.civ);try{rec&&rec.abort()}catch(e){}rec=null}
function beep(f=880,d=.15){try{actx=actx||new(window.AudioContext||window.webkitAudioContext)();const o=actx.createOscillator(),g=actx.createGain();o.type='square';o.frequency.value=f;g.gain.value=.07;o.connect(g);g.connect(actx.destination);o.start();o.stop(actx.currentTime+d)}catch(e){}}
function say(t,cb){
  if(!('speechSynthesis' in window)||!rate()){cb&&setTimeout(cb,Math.min(6000,String(t).length*55));return}
  speechSynthesis.cancel();t=T(String(t));const u=new SpeechSynthesisUtterance(t),vs=speechSynthesis.getVoices();
  const L2=LANG==='en'&&!/[àâçéèêëîïôûù]/i.test(t)?'en':'fr',v=vs.find(v=>new RegExp('^'+L2+'[-_]CA','i').test(v.lang))||vs.find(v=>new RegExp('^'+L2,'i').test(v.lang));if(v)u.voice=v;u.lang=L2+'-CA';u.rate=rate();
  if(cb){let done=false;u.onend=u.onerror=()=>{if(!done){done=true;cb()}}}
  speechSynthesis.speak(u);
}
async function micOK(){
  try{if(!navigator.mediaDevices?.getUserMedia)return false;
    const st=await navigator.mediaDevices.getUserMedia({audio:true});st.getTracks().forEach(t=>t.stop());return true}catch(e){return false}
}
const dPool=()=>pool().filter(q=>!q.spell);
function duelSetup(){
  stopTimer();G=null;dClear();D=null;
  const n=dPool().length,dl=S.dlen||10,voc=SR&&S.dvoc!==false;
  app.innerHTML=`<div class="onb"><img src="icon-192.webp" alt=""><h1>Duel 2 joueurs</h1><p>Posez le téléphone à plat entre vous deux.</p>
  <form id="df" autocomplete="off">
    <label>Joueur 1 (en bas)<input class="in" id="d1" maxlength="20" value="${esc(S.dn1||P?.nom||'Joueur 1')}"></label>
    <label>Joueur 2 (en haut)<input class="in" id="d2" maxlength="20" value="${esc(S.dn2||'Joueur 2')}"></label>
    <label>Avatar du joueur 2</label><div class="avgrid" id="dav">${Array.from({length:NAV},(_,i)=>`<button type="button" class="avb ${(S.dav2||0)===i+1?'on':''}" data-dav="${i+1}">${avImg(i+1)}</button>`).join('')}</div>
    <label>Nombre de questions</label><div class="seg" style="margin-top:6px">${[10,15,20].map(l=>`<button type="button" data-dl="${l}" class="${dl===l?'on':''}">${l}</button>`).join('')}</div>
    <label>Réponse</label><div class="seg" style="margin-top:6px"><button type="button" data-dv="1" class="${voc?'on':''}" ${SR?'':'disabled'}>Au micro</button><button type="button" data-dv="0" class="${voc?'':'on'}">Choix A B C D</button></div>
    ${SR?'':'<small>Ce navigateur ne permet pas la reconnaissance vocale : réponses par choix.</small>'}
    <small>Attention : buzzer avant la fin de la lecture et se tromper coûte la moitié des points de la question.</small>
    <button class="btn pri go" type="submit">Lancer le duel</button>
  </form><small>${n} questions disponibles avec tes filtres actuels.</small><div class="row" style="justify-content:center"><button class="btn ghost" data-go="home">Retour</button></div></div>`;
  $('#df').addEventListener('click',e=>{const b=e.target.closest('button[type=button]');if(!b)return;
    if(b.dataset.dav){S.dav2=+b.dataset.dav;S.dn1=$('#d1').value;S.dn2=$('#d2').value;save();$('#dav .avb.on')?.classList.remove('on');b.classList.add('on');return}
    if(b.dataset.dl){S.dlen=+b.dataset.dl}else if(b.dataset.dv){S.dvoc=b.dataset.dv==='1'}S.dn1=$('#d1').value;S.dn2=$('#d2').value;save();duelSetup()});
  $('#df').addEventListener('submit',async e=>{e.preventDefault();S.dn1=$('#d1').value.trim()||'Joueur 1';S.dn2=$('#d2').value.trim()||'Joueur 2';save();
    const deck=shuffle(dPool()).slice(0,S.dlen||10);if(!deck.length)return;
    let vocal=!!(SR&&S.dvoc!==false);
    if(vocal){const go=$('#df .go');go.disabled=true;go.textContent='Autorisation du micro…';
      if(!(await micOK())){S.dvoc=false;save();go.disabled=false;go.textContent='Lancer le duel';
        const m=document.createElement('small');m.style.color='var(--bad)';m.textContent='Micro refusé ou indisponible : le duel se jouera avec les choix A B C D. Appuie de nouveau sur Lancer, ou autorise le micro dans les réglages de Chrome (icône à gauche de l\'adresse).';
        $('#df').appendChild(m);$('#df [data-dv="1"]').classList.remove('on');$('#df [data-dv="0"]').classList.add('on');return}}
    D={p:[{n:S.dn1,s:0,av:P?.av||0},{n:S.dn2,s:0,av:S.dav2||0}],deck,i:0,vocal};
    say('Duel ! '+S.dn1+' contre '+S.dn2+'. Prêts ?');dStart()});
}
function dStart(){
  dClear();const q=D.deck[D.i];
  Object.assign(D,{ci:0,phase:'read',who:null,bad:[],tried:[false,false],heard:'',ok:null,ch:choicesFor(q),deadline:Infinity,total:1,reading:false,early:false,pen:null});
  dRender();later(()=>dRead(),D.i?300:1700);
  D.iv=setInterval(dTick,200);
}
const dText=q=>q.clues?q.clues[D.ci]:q.q;
function dRead(){
  const q=D.deck[D.i];if(D.phase!=='read')return;
  const t=dText(q);D.deadline=Date.now()+t.length*75+12000;D.total=D.deadline-Date.now();
  const me=D,mi=D.i,mc=D.ci;D.reading=true; // lecture en cours : buzzer maintenant = interruption
  say(t,()=>{if(D===me&&D.i===mi&&D.ci===mc)D.reading=false;if(D&&D.phase==='read'){D.deadline=Date.now()+(q.clues&&D.ci<q.clues.length-1?6000:12000);D.total=D.deadline-Date.now()}});
}
function dTick(){
  if(!D)return;const left=D.deadline-Date.now(),bar=$('#dbar');
  if(bar)bar.style.width=(isFinite(left)?Math.max(0,left/D.total*100):100)+'%';
  if(left<=0){const q=D.deck[D.i];
    if(D.phase==='read'){if(q.clues&&D.ci<q.clues.length-1&&!D.tried.some(Boolean)){D.ci++;dRender();dRead()}else dReveal()}
    else if(D.phase==='ans')dJudge(D.who,[])}
}
function dBuzz(k){
  if(!D||D.phase!=='read'||D.tried[k])return;
  D.early=D.reading;D.reading=false;speechSynthesis.cancel();if(!D.vocal)beep();navigator.vibrate&&navigator.vibrate(90);
  Object.assign(D,{phase:'ans',who:k,heard:'',alts:[],lock:Date.now()+600});D.tried[k]=true;D.deadline=Date.now()+(D.vocal?10000:10000);D.total=D.deadline-Date.now();
  dRender();if(D.vocal)dListen(k);
}
function lev(a,b){const m=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=m[0];m[0]=i;for(let j=1;j<=b.length;j++){const t=m[j];m[j]=Math.min(m[j]+1,m[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=t}}return m[b.length]}
function voiceRight(q,v){
  if(isRight(q,v))return true;
  const n=norm(v),ws=n.split(' ');
  const near=k=>{k=norm(k);if(k.length<5)return n.includes(k);const tol=k.length>=8?2:1;
    if(lev(n.replace(/ /g,''),k.replace(/ /g,''))<=tol)return true;
    const kw=k.split(' ').length;for(let i=0;i+kw<=ws.length;i++)if(lev(ws.slice(i,i+kw).join(' '),k)<=tol)return true;return false};
  // tolérance aux erreurs de transcription : un mot proche (1 lettre d'écart, 2 pour les mots longs)
  return (q.k||autoKeys(q.a)).some(alt=>alt.split('&').every(near));
}
function dListen(k,lang){
  try{rec&&rec.abort()}catch(e){}
  let r;try{r=new SR()}catch(e){D.vocal=false;dRender();return}
  rec=r;r.lang=lang||SRL[0];r.interimResults=true;r.maxAlternatives=5;r.continuous=true;
  const st=t=>{const h=$('#mst'+k);if(h)h.textContent=t};
  D.alts=D.alts||[];
  r.onaudiostart=()=>st('Micro ouvert, parle !');
  r.onspeechstart=()=>st('J\'écoute…');
  r.onresult=e=>{
    for(let i=e.resultIndex;i<e.results.length;i++){const res=e.results[i],alts=[...res].map(a=>a.transcript.trim()).filter(Boolean);
      if(!alts.length)continue;D.heard=alts[0];const h=$('#heard'+k);if(h)h.textContent='« '+D.heard+' »';
      if(alts.some(v=>voiceRight(D.deck[D.i],v))){dJudge(k,alts);return}
      if(res.isFinal)D.alts.push(...alts)}
  };
  r.onerror=e=>{
    if(e.error==='not-allowed'||e.error==='service-not-allowed'){st('Micro refusé : on passe aux choix');later(()=>ACT.dchoix(),900);return}
    if(e.error==='language-not-supported'&&r.lang!==SRL[1]){dListen(k,SRL[1]);return}
    if(e.error==='network'){st('Pas d\'internet pour la voix : on passe aux choix');later(()=>ACT.dchoix(),1200);return}
    st(e.error==='no-speech'?'Je n\'entends rien… parle plus fort':'Micro : '+e.error);
  };
  r.onend=()=>{ // relance tant qu'il reste du temps (Android coupe souvent l'écoute)
    if(rec===r&&D&&D.phase==='ans'&&D.who===k&&D.vocal&&D.deadline-Date.now()>800)later(()=>{if(rec===r&&D&&D.phase==='ans')dListen(k,r.lang)},150);
  };
  try{r.start()}catch(e){st('Micro indisponible');}
}
function dJudge(k,vals){
  if(!D||D.phase!=='ans'||D.who!==k)return;
  try{rec&&rec.abort()}catch(e){}rec=null;
  const q=D.deck[D.i],ans=answerOf(q);if(!vals.length&&D.alts&&D.alts.length)vals=D.alts;const ok=vals.some(v=>v===ans||voiceRight(q,v));
  D.heard=vals[0]||'';
  if(ok){const pts=ptsOf(q,D.ci);D.p[k].s+=pts;Object.assign(D,{phase:'show',ok:k,gain:pts});beep(1320,.12);later(()=>beep(1760,.15),130);dRender();say('Bonne réponse ! '+ans);later(dNext,3200);return}
  beep(200,.35);navigator.vibrate&&navigator.vibrate([60,60,60]);
  // pénalité : mauvaise réponse après avoir buzzé avant la fin de la lecture de la question
  let pen=0;if(D.early){pen=Math.ceil(ptsOf(q,D.ci)/2);D.p[k].s-=pen;D.pen={k,v:pen}}D.early=false;
  if(!D.tried[1-k]){Object.assign(D,{phase:'read',who:null,miss:k});D.deadline=Date.now()+8000;D.total=8000;dRender();say(pen?'Interruption ratée : moins '+pen+' points. Réplique pour '+D.p[1-k].n:'Non. Réplique pour '+D.p[1-k].n)}
  else{if(pen)say('Interruption ratée : moins '+pen+' points.');dReveal(!!pen)}
}
function dReveal(wait){
  if(!D)return;Object.assign(D,{phase:'show',ok:null});dRender();const a=answerOf(D.deck[D.i]);
  if(wait)later(()=>say('La réponse était : '+a),2600);else say('La réponse était : '+a);later(dNext,wait?6000:3600);
}
function dNext(){if(!D)return;dClear();D.done=(D.done||0)+ptsOf(D.deck[D.i],0);D.i++;D.i>=D.deck.length?dEnd():dStart()}
function dHalf(k){
  const q=D.deck[D.i],me=D.p[k],ans=answerOf(q);let z;
  const pn=D.pen&&D.pen.k===k?`<small class="pen">Interruption : −${D.pen.v} pts</small>`:'';
  if(D.phase==='ans'&&D.who===k){
    z=D.vocal?`<div class="state talk"><div class="mic"></div><div id="mst${k}">Parle maintenant !</div><div class="heard" id="heard${k}">${D.heard?'« '+esc(D.heard)+' »':''}</div><div class="row" style="margin-top:4px;justify-content:center"><button class="btn ghost" data-act="dmic" data-k="${k}">Relancer le micro</button><button class="btn ghost" data-act="dchoix">Choix A B C D</button></div></div>`
      :`<div class="choices">${D.ch.map((c,i)=>`<button class="choice" data-act="dpick" data-k="${k}" data-i="${i}"><b>${'ABCD'[i]}</b><span>${esc(c)}</span></button>`).join('')}</div>`;
  }else if(D.phase==='ans')z=`<div class="state">${esc(D.p[D.who].n)} répond…</div>`;
  else if(D.phase==='show')z=`<div class="state ${D.ok===k?'win':D.ok===null?'':'lose'}">${D.ok!=null?avImg(D.p[D.ok].av,'wav'):''}<small>${D.ok===k?'Bonne réponse !':D.ok===null?'Personne':esc(D.p[D.ok].n)+' a eu le point'}</small><div class="big2">${esc(ans)}</div>${D.heard&&D.ok!==k&&D.who===k?`<small>Tu as dit « ${esc(D.heard)} »</small>`:''}${pn}</div>`;
  else if(D.tried[k])z=`<div class="state lose">Raté ! ${D.miss===k?esc(D.heard?'« '+D.heard+' »':''):''}${pn}<small>Réplique pour ${esc(D.p[1-k].n)}</small></div>`;
  else if(!D.vocal)z=`<div class="fast">${D.tried[1-k]?'<div class="rep">RÉPLIQUE !</div>':''}${D.ch.map((c,i)=>`<button class="fbtn" data-dfast="${k}" data-i="${i}" ${D.bad.includes(i)?'disabled':''}><b>${'ABCD'[i]}</b><span>${esc(c)}</span></button>`).join('')}</div>`;
  else z=`<button class="buzz" data-buzz="${k}">${D.tried[1-k]?'RÉPLIQUE !':'BUZZ'}</button>`;
  return `<div class="half p${k} ${k===1?'flip':''}"><div class="hd"><span class="hdn">${avImg(me.av,'hav')}${esc(me.n)}</span><b>${pct(me.s,D.done||0)} %</b></div>
  <div class="dq">${q.clues?`<em>${q.pts[D.ci]} pts · indice ${D.ci+1}/${q.clues.length}</em> `:''}${esc(dText(q))}</div>${z}</div>`;
}
function dRender(){
  if(!D)return;
  app.innerHTML=`<div class="duel">${dHalf(1)}<div class="mid"><button class="x" data-act="dquit" aria-label="Quitter">✕</button><span>Question ${D.i+1}/${D.deck.length}</span><div class="bar"><i id="dbar" style="width:100%"></i></div><button class="x" data-act="dsay" aria-label="Relire">↻</button></div>${dHalf(0)}</div>`;
}
function dEnd(){
  dClear();const [a,b]=D.p;const w=a.s===b.s?null:(a.s>b.s?a:b);
  say(w?'Victoire de '+w.n+' !':'Égalité !');
  app.innerHTML=`<div class="card end"><img src="icon-192.webp" alt="">${w&&w.av?avImg(w.av,'ovav'):''}<div class="big">${w?esc(w.n):'Égalité'}</div><p class="count">${w?'remporte le duel':'Match nul, revanche ?'}</p>
  <div class="stats"><div><b>${pct(a.s,D.done)} %</b>${esc(a.n)}</div><div><b>${pct(b.s,D.done)} %</b>${esc(b.n)}</div></div>
  <div class="row" style="justify-content:center"><button class="btn pri" data-go="duel">Revanche</button><button class="btn" data-act="dhome">Accueil</button></div></div>`;
}
function dFast(k,i){
  if(!D||D.phase!=='read'||D.tried[k]||D.bad.includes(i))return;
  D.early=D.reading;D.reading=false;speechSynthesis.cancel();navigator.vibrate&&navigator.vibrate(60);
  Object.assign(D,{phase:'ans',who:k,heard:''});D.tried[k]=true;
  const v=D.ch[i];if(v!==answerOf(D.deck[D.i]))D.bad.push(i);dJudge(k,[v]);
}
app.addEventListener('pointerdown',e=>{const f=e.target.closest('[data-dfast]');if(f&&!f.disabled){e.preventDefault();dFast(+f.dataset.dfast,+f.dataset.i);return}
  const b=e.target.closest('[data-buzz]');if(b){e.preventDefault();dBuzz(+b.dataset.buzz)}});
Object.assign(ACT,{
  dpick(b){if(Date.now()<(D?.lock||0))return;const k=+b.dataset.k;dJudge(k,[D.ch[+b.dataset.i]])},
  dchoix(b){if(b&&Date.now()<(D?.lock||0))return;try{rec&&rec.abort()}catch(e){}D.vocal=false;D.deadline=Date.now()+10000;D.total=10000;dRender()},
  dmic(b){if(Date.now()<(D?.lock||0))return;dListen(+b.dataset.k)},
  dquit(){dClear();speechSynthesis.cancel();D=null;home()},
  dhome(){D=null;home()},
  dsay(){if(D&&D.phase==='read')dRead()},
});

// ---------- en ligne (salle privée avec code) ----------
const CFG=window.GEH_CONFIG||{},QS=new URLSearchParams(location.search);
const myId=QS.get('pid')||store.get('geh-id',null)||(()=>{const id=Math.random().toString(36).slice(2,10);store.set('geh-id',id);return id})();
const myNom=()=>QS.get('pn')||P?.nom||'Joueur';
let NET=null,ROOM=null,PEERS={},O=null,INV=null,sbc=null,READY=false;const LOBBY=30000;
const CODECH='ABCDEFGHJKMNPQRSTUVWXYZ23456789',newCode=()=>Array.from({length:5},()=>CODECH[Math.random()*CODECH.length|0]).join('');
function loadSB(){return window.supabase?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';s.onload=res;s.onerror=()=>rej(new Error('librairie Supabase non chargée'));document.head.appendChild(s)})}
async function netJoin(code,onPeers,onMsg,onDrop){
  const me=()=>({id:myId,nom:myNom(),ecole:P?.ecole||'',av:P?.av||0,ready:READY,busy:!!(O&&!O.over&&!O.spectator),game:(O&&!O.over&&O.isHost)?{gid:O.gid,fmt:O.fmt,duel:!!O.targets,ids:Object.keys(O.sc),n:O.deck.length,i:O.i,ph:O.phase,left:O.phase==='read'?Math.max(0,O.end-Date.now()):O.phase==='lobby'?Math.max(0,O.lobbyEnd-Date.now()):0,top:topLine()}:null});
  if(CFG.supabaseUrl&&CFG.supabaseKey){
    await loadSB();sbc=sbc||window.supabase.createClient(new URL(CFG.supabaseUrl).origin,CFG.supabaseKey,{auth:{persistSession:false}});
    const ch=sbc.channel('geh-'+code,{config:{presence:{key:myId},broadcast:{self:false}}});
    ch.on('presence',{event:'sync'},()=>{const out={};Object.values(ch.presenceState()).forEach(a=>a.forEach(m=>{if(m.id!==myId)out[m.id]=m}));onPeers(out)});
    ch.on('broadcast',{event:'m'},({payload})=>onMsg(payload));
    let state='JOINING',ok=false,left=false;
    await new Promise((res,rej)=>{const to=setTimeout(()=>rej(new Error('délai dépassé')),12000);ch.subscribe((st,err)=>{state=st;
      if(st==='SUBSCRIBED'){clearTimeout(to);ch.track(me());if(!ok){ok=true;res()}}
      else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'||st==='CLOSED'){clearTimeout(to);
        if(!ok){try{sbc.removeChannel(ch)}catch(e){}rej(new Error(st+(err?.message?' : '+err.message:'')))}
        else if(!left&&onDrop)onDrop()}})});   // connexion perdue après coup -> reconnexion
    return {send:m=>ch.send({type:'broadcast',event:'m',payload:{...m,from:myId}}),update:()=>ch.track(me()),state:()=>state,
      leave:()=>{left=true;sbc.removeChannel(ch)}};
  }
  // mode test sans serveur : onglets du même appareil
  const bc=new BroadcastChannel('geh-'+code),seen={},peersOf=()=>Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,v.p]));
  const hello=()=>bc.postMessage({t:'_hi',p:me(),from:myId});
  const iv=setInterval(()=>{hello();let c=false;for(const k in seen)if(Date.now()-seen[k].at>7000){delete seen[k];c=true}if(c)onPeers(peersOf())},2500);
  bc.onmessage=e=>{const m=e.data;if(m.from===myId)return;
    if(m.t==='_bye'){delete seen[m.from];onPeers(peersOf());return}
    if(m.t==='_hi'){const nw=!seen[m.from];seen[m.from]={p:m.p,at:Date.now()};if(nw)hello();onPeers(peersOf());return}
    onMsg(m)};
  hello();
  return {send:m=>bc.postMessage({...m,from:myId}),update:hello,state:()=>'SUBSCRIBED',leave:()=>{bc.postMessage({t:'_bye',from:myId});clearInterval(iv);bc.close()}};
}
let OSTAT={t:'',at:0};
function oStatus(t){OSTAT={t,at:Date.now()};const e=$('#ost');if(e)e.textContent=t}
function onlineScreen(){
  stopTimer();G=null;if(D){dClear();D=null}
  if(!P){profil();return}
  if(ROOM){roomRender(true);return}
  app.innerHTML=`<div class="onb"><img src="icon-192.webp" alt=""><h1>En ligne</h1><p>Joue contre tes amis avec un code de salle.</p>
  <button class="btn pri go" data-act="ocreate">Créer une salle</button>
  <div class="lbl" style="margin-top:20px">ou rejoindre une salle</div>
  <div class="row" style="margin-top:6px"><input class="in codein" id="ocode" maxlength="5" placeholder="CODE" autocapitalize="characters" value="${esc(S.room||'')}"><button class="btn gold" data-act="ojoin">Entrer</button></div>
  ${S.room?`<small>Dernière salle : <b style="color:var(--gold)">${esc(S.room)}</b> · <button data-act="oforget" style="color:var(--cyan);text-decoration:underline;font-size:inherit">oublier ce code</button></small>`:''}
  <div id="ost" class="note"></div>
  ${CFG.supabaseUrl?'':'<small>Mode test : le serveur en ligne n\'est pas encore branché. La salle fonctionne seulement entre onglets de cet appareil.</small>'}
  <small>Seuls ton prénom et ton école sont visibles par les joueurs de la salle. Rien n'est conservé.</small>
  <div class="row" style="justify-content:center"><button class="btn ghost" data-go="home">Retour</button></div></div>`;
}
let joinedAt=0,toasts=[];
async function enterRoom(code,silent){
  code=code.toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length<4){oStatus('Le code doit avoir 5 caractères.');return}
  if(NET)leaveRoom();
  oStatus('Connexion…');
  try{NET=await netJoin(code,onPeers,onNet,onDrop)}
  catch(e){if(!silent)oStatus('Connexion impossible ('+(e?.message||e)+'). Vérifie internet et réessaie.');return}
  ROOM=code;S.room=code;S.stay=true;save();joinedAt=Date.now();OSTAT={t:'',at:0};
  silent?pillUpd():roomRender(true);
}
// ---------- reconnexion automatique (Android coupe la connexion en arrière-plan) ----------
let rejoining=false,conn='ok';
function setConn(c){conn=c;pillUpd();const e=$('#conn');if(e){e.className='conn '+c;e.textContent=c==='ok'?'Connecté':'Reconnexion…'}}
function onDrop(){setConn('re');setTimeout(rejoin,1500)}
async function rejoin(){
  if(!ROOM||rejoining)return;rejoining=true;setConn('re');
  try{try{NET&&NET.leave()}catch(e){}NET=await netJoin(ROOM,onPeers,onNet,onDrop);joinedAt=Date.now();setConn('ok')}
  catch(e){setTimeout(()=>{rejoining=false;rejoin()},4000);return}
  rejoining=false;
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible'||!ROOM||!NET)return;
  if(NET.state&&NET.state()!=='SUBSCRIBED')rejoin();else{try{NET.update()}catch(e){rejoin()}}
});
setInterval(()=>{if(ROOM&&NET&&document.visibilityState==='visible'){if(NET.state&&NET.state()!=='SUBSCRIBED')rejoin();else try{NET.update()}catch(e){}}},20000);
function onPeers(p){
  const old=PEERS;PEERS=p;Object.values(p).forEach(x=>{if(x.game)x.game.at=Date.now()});
  if(O&&!O.over){
    // tolérance : un joueur peut disparaître quelques secondes le temps de se reconnecter
    const g=O.gid;
    if(!O.isHost&&!PEERS[O.host])setTimeout(()=>{if(O&&O.gid===g&&!O.over&&!PEERS[O.host])oAbort((O.names[O.host]||'L\'hôte')+' a quitté : partie terminée.')},10000);
    if(O.isHost)setTimeout(()=>{if(!O||O.gid!==g||O.over)return;let c=false;O.away=O.away||{};for(const id of Object.keys(O.sc))if(id!==myId&&!PEERS[id]&&!O.away[id]){O.away[id]=true;c=true}
      if(c){gList();if(O.phase==='read')hostAllLocked();oRender()}},10000);
  }
  if(Date.now()-joinedAt>2500&&!(O&&!O.over))Object.values(p).filter(x=>!old[x.id]).forEach(friendToast);
  if(!(O&&!O.over))Object.values(p).forEach(x=>{const g=liveOf(x);if(g&&!seenLive.has(g.gid)){seenLive.add(g.gid);
    toast(`<b>Partie en cours</b><small>chez ${esc(x.nom)}</small>`,null,15000,(READY||g.ids?.includes(myId))?`<button class="btn gold" data-act="ojoinlive" data-id="${esc(x.id)}">${g.ids?.includes(myId)?'Revenir':'Rejoindre'}</button>`:`<button class="btn" data-act="owatch" data-id="${esc(x.id)}">Regarder</button>`)}});
  roomRender(false);pillUpd();
}
// ---------- couche d'alertes (par-dessus n'importe quel écran) ----------
const layer=document.createElement('div');layer.id='layer';document.body.appendChild(layer);
layer.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.act;
  if(a==='tclose'){toasts=toasts.filter(t=>t.k!==b.dataset.k);drawLayer()}
  else if(a&&ACT[a]){if(a==='oinvite'){toasts=toasts.filter(t=>t.id!==b.dataset.id)}ACT[a](b);drawLayer()}});
function drawLayer(){
  layer.innerHTML=`<div class="toasts">${toasts.map(t=>`<div class="toast"><span class="dot"></span><div class="tt">${t.html}</div>${t.btn&&!(O&&!O.over)?t.btn:t.id&&PEERS[t.id]&&!PEERS[t.id].busy&&!(O&&!O.over)?`<button class="btn pri" data-act="oinvite" data-id="${esc(t.id)}">Démarrer</button>`:''}<button class="tx" data-act="tclose" data-k="${t.k}" aria-label="Fermer">✕</button></div>`).join('')}</div>`+invHTML();
}
const seenLive=new Set();
function toast(html,id,ms=12000,btn){const k=Math.random().toString(36).slice(2);toasts.push({k,html,id,btn});toasts=toasts.slice(-3);drawLayer();setTimeout(()=>{toasts=toasts.filter(t=>t.k!==k);drawLayer()},ms)}
function friendToast(p){
  beep(880,.09);setTimeout(()=>beep(1175,.12),110);navigator.vibrate&&navigator.vibrate([70,50,70]);
  toast(`${p.av?avImg(p.av,'tav'):''}<b>${esc(p.nom)}</b> est en ligne !<small>Salle ${esc(ROOM)}</small>`,p.id);
}
function pillUpd(){const e=$('#pill');if(!e)return;if(!ROOM){e.style.display='none';return}const n=Object.keys(PEERS).length;e.style.display='';e.innerHTML=`<span class="dot ${conn!=='ok'?'busy':n?'':'off'}"></span>Salle ${esc(ROOM)} · ${conn!=='ok'?'reconnexion…':n?n+' en ligne':'personne pour l\'instant'}`}
function leaveRoom(){if(O&&!O.over)ACT.oquit(true);try{NET&&NET.leave()}catch(e){}NET=null;ROOM=null;PEERS={};INV=null;O=null;toasts=[];drawLayer()}
function invHTML(){return INV?`<div class="ov"><div class="ovc">${INV.av?avImg(INV.av,'ovav'):'<img src="icon-192.webp" alt="">'}<h2>${esc(INV.nom)} ${INV.duel?'te défie':'lance une partie'} !</h2><p>${FMTN[INV.fmt||'classic']} · ${INV.qs?INV.qs+' s par question · ':''}${INV.fmt==='tourney'?'élimination par manches':INV.deck.length+' questions'}${INV.duel?'':' · pour toute la salle'}</p><p style="font-size:13px">Il faut être prêt pour participer. Sinon, tu peux regarder.</p><div style="display:grid;gap:8px;margin-top:14px"><button class="btn pri" data-act="oacc">Je suis prêt, je joue !</button><button class="btn" data-act="owatchinv">Regarder seulement</button><button class="btn ghost" data-act="odec">Non merci</button></div></div></div>`:''}
function topLine(){if(!O)return'';const ids=Object.keys(O.sc).sort((a,b)=>O.sc[b]-O.sc[a]).slice(0,3);return ids.map(id=>(O.names[id]||'?')+' '+pct(O.sc[id],O.done||0)+' %').join(' · ')}
function liveOf(p){return p.game&&(!p.game.duel||p.game.ids?.includes(myId))?p.game:null}
const waitingFor=new Set(),SEL=new Set();
function liveHTML(list){const h=list.find(p=>p.game);if(!h||(O&&!O.over))return'';const g=h.game,mine=g.ids?.includes(myId),canJoin=!g.duel||mine;
  return `<div class="live"><span class="dot busy"></span><div class="pn"><b>${g.duel&&!mine?'Défi privé':g.fmt==='tourney'?'Tournoi':g.fmt==='blitz'?'Blitz':'Partie en cours'} chez ${esc(h.nom)}</b>
  <small>${g.ph==='lobby'?`Départ dans <b id="livecount" data-left="${g.left}" data-at="${g.at}">${Math.ceil(g.left/1000)} s</b>${READY||mine?'':' · coche « Prêt » pour jouer'}`:g.ph==='read'?`Question ${g.i+1}/${g.n} · <b id="livecount" data-left="${g.left}" data-at="${g.at}">${Math.ceil(g.left/1000)} s</b>`:g.i<0?'Ça commence…':`Question ${g.i+1}/${g.n} terminée`}</small>
  ${g.top?`<small class="ltop">${esc(g.top)}</small>`:''}</div>
  <div class="lbtns">${canJoin&&(READY||mine)?`<button class="btn gold" data-act="ojoinlive" data-id="${esc(h.id)}">${mine?'Revenir':g.ph==='lobby'?'Je participe':'Rejoindre'}</button>`:''}${!mine&&!g.duel?`<button class="btn" data-act="owatch" data-id="${esc(h.id)}">Regarder</button>`:''}
  ${mine?'':waitingFor.has(g.gid)?'<small class="wok">✓ Il sait que tu attends</small>':`<button class="btn ghost" data-act="owait" data-id="${esc(h.id)}">M'attendre</button>`}</div></div>`}
setInterval(()=>{const l=$('#lobcount');if(l&&O&&O.lobbyEnd)l.textContent=Math.max(0,Math.ceil((O.lobbyEnd-Date.now())/1000))+' s'},500);
setInterval(()=>{const e=$('#livecount');if(!e)return;const l=+e.dataset.left-(Date.now()-+e.dataset.at);e.textContent=Math.max(0,Math.ceil(l/1000))+' s'},500);
function roomRender(force){
  if(!ROOM||(O&&!O.over))return;if(!force&&!$('.room'))return;
  const list=Object.values(PEERS).sort((a,b)=>a.nom.localeCompare(b.nom)),mic=S.omode==='micro';
  app.innerHTML=`<div class="room"><div class="top"><button class="x" data-go="home" aria-label="Retour au jeu">←</button><h2 style="font-size:20px;flex:1">Salle <span id="conn" class="conn ${conn}">${conn==='ok'?'Connecté':'Reconnexion…'}</span></h2><button class="btn bad" style="padding:8px 12px;font-size:13px" data-act="oleave">Quitter la salle</button></div>
  <p class="note" style="margin:0 0 10px">Tu peux retourner jouer : tu restes connecté et une alerte s'affiche quand un ami arrive ou lance une partie.</p>
  <div class="codebox"><small>Code de la salle</small><div class="code">${ROOM}</div><button class="btn pri" data-act="oshare">Inviter des amis (lien)</button><small style="display:block;margin-top:8px;text-transform:none;letter-spacing:0">Tes amis touchent le lien et arrivent directement ici. Ils peuvent aussi taper le code dans En ligne.</small></div>
  <button class="btn readyb ${READY?'on':''}" data-act="oready">${READY?'✓ Je suis prêt · en attente d\'une partie':'Je suis prêt à jouer'}</button>
  <small style="display:block;text-align:center;color:var(--mut);margin-top:6px">${READY?'Touche encore pour ne plus être prêt.':'Seuls les joueurs prêts participent. Les autres peuvent regarder.'}</small>
  ${liveHTML(list)}
  ${(()=>{for(const id of [...SEL])if(!PEERS[id]||PEERS[id].busy)SEL.delete(id);const n=SEL.size;
    return n?`<button class="btn pri" style="width:100%;margin-top:14px;padding:16px;font-size:17px" data-act="osel">Défier ${n} joueur${n>1?'s':''}</button><button class="btn ghost" style="width:100%;margin-top:6px" data-act="oselclr">Annuler la sélection</button>`
      :`<button class="btn pri" style="width:100%;margin-top:14px;padding:16px;font-size:17px" data-act="ogroup" ${list.length?'':'disabled'}>Lancer une partie pour toute la salle</button><small style="display:block;text-align:center;color:var(--mut);margin-top:6px">ou touche des joueurs ci-dessous pour en défier quelques-uns</small>`})()}
  <div class="lbl" style="display:flex;align-items:center">En ligne maintenant (${list.length})<button class="btn ghost" style="margin-left:auto;padding:4px 10px;font-size:12px" data-act="orefresh">Actualiser</button></div>
  ${list.length?list.map(p=>`<div class="peer">${p.av?avImg(p.av,'pav'):''}<span class="dot ${p.busy?'busy':''}"></span><div class="pn"><b>${esc(p.nom)}${p.ready&&!p.busy?' <span class="rdy">Prêt</span>':''}</b><small>${esc(p.ecole||'')}${p.busy?(p.ecole?' · ':'')+'en partie':''}</small></div><button class="pick ${SEL.has(p.id)?'on':''}" data-act="opick" data-id="${esc(p.id)}" ${p.busy?'disabled':''} aria-label="Choisir">${SEL.has(p.id)?'✓':''}</button></div>`).join('')
   :`<p class="note">Personne d'autre pour l'instant. Donne le code <b style="color:var(--gold)">${ROOM}</b> à tes amis.</p>`}
  <div class="lbl">Format</div><div class="opts"><div class="seg">${[['classic','Classique'],['blitz','Blitz'],['tourney','Tournoi'],['review','Révision de groupe']].map(([v,t])=>`<button data-act="ofmt" data-f="${v}" class="${(S.ofmt||'classic')===v?'on':''}">${t}</button>`).join('')}</div></div>
  <small style="display:block;color:var(--mut);margin-top:6px">${FMTTXT[S.ofmt||'classic']}</small>
  <div class="lbl">Temps par question</div><div class="opts"><div class="seg">${TIMES.map(t=>`<button data-act="odur" data-t="${t}" class="${qsec(S.ofmt||'classic')===t?'on':''}">${t} s</button>`).join('')}</div></div>
  ${(S.ofmt||'classic')==='tourney'?'':`<div class="lbl">Nombre de questions</div><div class="opts"><div class="seg">${[5,10,15,20,0].map(l=>`<button data-act="olen" data-l="${l}" class="${(S.olen??10)===l?'on':''}">${l?l+' q.':'Toutes'}</button>`).join('')}</div></div>`}
  <div class="lbl">Ma façon de répondre</div><div class="opts"><div class="seg"><button data-act="omode" data-m="choix" class="${mic?'':'on'}">Choix A B C D</button><button data-act="omode" data-m="micro" class="${mic?'on':''}" ${SR?'':'disabled'}>Au micro</button></div></div>
  <div id="ost" class="note">${Date.now()-OSTAT.at<10000?esc(OSTAT.t):''}</div></div>`;
}
// ---------- partie de groupe : l'hôte arbitre, nombre de joueurs illimité ----------
const QDUR=22000,RND=5;
const FMTTXT={review:'Les questions que le groupe réussit le moins. Celles que tout le monde a acquises sont sautées.',classic:'Le format habituel, à ton rythme.',blitz:'Questions rapides, enchaînement sans pause.',tourney:'Manches de 5 questions : le dernier de chaque manche est éliminé, jusqu\'au champion.'};
const FMTN={review:'Révision de groupe',classic:'Classique',blitz:'Blitz',tourney:'Tournoi'};
const DDEF={classic:22,blitz:8,tourney:15,review:30},TIMES=[5,8,10,15,22,30,45];
const qsec=f=>(S.odurs&&S.odurs[f])||DDEF[f]||22;
const durOf=f=>qsec(f)*1000;
function packQ(q){const ch=choicesFor(q);return{id:qid(q),c:q.c,q:q.clues?q.clues.join(' '):q.q,a:answerOf(q),k:q.k||autoKeys(answerOf(q)),ch,p:10}}
function oClr(){if(!O)return;clearTimeout(O.tm);clearTimeout(O.grace);clearTimeout(O.ltm);clearInterval(O.bi);try{rec&&rec.abort()}catch(e){}rec=null}
function stopOther(){stopTimer();G=null;if(D){dClear();D=null}speechSynthesis.cancel();toasts=[];drawLayer()}
function onNet(m){
  if(m.to&&!(Array.isArray(m.to)?m.to.includes(myId):m.to===myId))return;
  if(m.t==='ginv'){if(O&&!O.over||INV)return;
    if(READY){INV=m;toast(`<b>${esc(m.nom)}</b> lance une partie : tu es inscrit !`,null,4000);ACT.oacc();return}
    INV=m;beep(990,.1);navigator.vibrate&&navigator.vibrate([80,60,80]);
    say(m.nom+(m.duel?' te défie !':' lance une partie !'));drawLayer();setTimeout(()=>{if(INV&&INV.gid===m.gid){INV=null;drawLayer()}},30000);return}
  if(!O||m.gid!==O.gid)return;
  if(O.isHost&&m.t==='emo'){showEmo(m.from,m.e);return}
  if(O.isHost){
    if(m.t==='gjoin'){if(m.st)O.pst[m.from]=m.st;if(!(m.from in O.sc))O.sc[m.from]=0;O.names[m.from]=m.nom;O.av[m.from]=m.av||0;if(O.away)delete O.away[m.from];gList();
      if(O.phase==='lobby'){oRender();tgtCheck();return}
      // arrivée ou retour en cours de partie : on lui envoie l'état actuel
      NET.send({t:'gsync',to:m.from,gid:O.gid,fmt:O.fmt,elim:O.elim||{},deck:O.deck,sc:O.sc,names:O.names,av:O.av,away:O.away||{},i:O.i,phase:O.phase,left:O.phase==='read'?O.end-Date.now():0,locked:O.locked||{},done:O.done||0});
      NET.update();oRender();return}
    if(m.t==='gno'&&O.targets&&O.phase==='lobby'){O.no=O.no||{};O.no[m.from]=1;toast(esc((PEERS[m.from]?.nom||'Un ami')+' a refusé le défi.'),null,4000);tgtCheck();return}
    if(m.t==='wait'){O.waiting=O.waiting||{};O.waiting[m.from]=m.nom;const box=$('#emos');if(box){const d=document.createElement('div');d.className='emo txt';d.innerHTML=`${avImg(m.av,'eav')}<span>${esc(m.nom)}</span>t'attend pour la prochaine partie`;box.appendChild(d);setTimeout(()=>d.remove(),4000)}else toast(`<b>${esc(m.nom)}</b> t'attend pour la prochaine partie`,null,6000);if(O.over)oEnd(O.sc);return}
    if(m.t==='gwatch'){O.watch=O.watch||{};O.watch[m.from]=m.nom;NET.send({t:'gsync',to:m.from,gid:O.gid,fmt:O.fmt,elim:O.elim||{},deck:O.deck,sc:O.sc,names:O.names,av:O.av,away:O.away||{},i:O.i,phase:O.phase,left:O.phase==='read'?O.end-Date.now():0,locked:O.locked||{},done:O.done||0,lobbyLeft:O.phase==='lobby'?O.lobbyEnd-Date.now():0});oRender();return}
    if(m.t==='gquit'){if(O.watch?.[m.from]){delete O.watch[m.from];oRender();return}if(O.phase==='lobby')delete O.sc[m.from];else{O.away=O.away||{};O.away[m.from]=true}gList();if(O.phase==='lobby'&&O.targets)oAbort((O.names[m.from]||'Ton ami')+' a quitté.');else{if(O.phase==='read')hostAllLocked();oRender()}return}
    if(m.t==='ans')hostAns(m.from,m.i,m);
    return}
  if(m.t==='emo'){showEmo(m.from,m.e);return}
  if(m.t==='glist'){O.sc=m.sc;O.names=m.names;O.av=m.av||{};O.away=m.away||{};oRender()}
  else if(m.t==='gsync'){Object.assign(O,{fmt:m.fmt||'classic',elim:m.elim||{},deck:m.deck,sc:m.sc,names:m.names,av:m.av||{},away:m.away||{},done:m.done||0});stopOther();
    if(m.phase==='lobby'){O.phase='lobby';O.lobbyEnd=Date.now()+(m.lobbyLeft||0);oRender();return}
    if(m.phase==='read'&&m.left>1500){oShowQ(m.i,m.left);Object.assign(O.locked,m.locked||{})}else{O.i=m.i;O.phase='wait';oRender()}}
  else if(m.t==='gstart'){O.sc=m.sc;O.names=m.names;O.av=m.av||{};O.fmt=m.fmt||O.fmt;if(m.deck)O.deck=m.deck;O.phase='wait';stopOther();oRender();say('C\'est parti !')}
  else if(m.t==='q')oShowQ(m.i,m.dur);
  else if(m.t==='miss')oMiss(m.who);
  else if(m.t==='res')oRes(m);
  else if(m.t==='elim')oElim(m);
  else if(m.t==='end')oEnd(m.sc,m.sp);
  else if(m.t==='gcancel')oAbort(m.why==='few'?'Partie annulée : il faut au moins 2 joueurs prêts.':'La partie a été annulée.');
}
function oLaunch(targets){
  if(O&&!O.over)return;
  const base=pool().filter(q=>!q.spell);
  const fmt=S.ofmt||'classic',src=shuffle(base.length?base:SHEET.filter(q=>!q.spell)),deck=src.slice(0,fmt==='tourney'?60:((S.olen??10)||src.length)).map(packQ),gid=myId+Date.now();
  toasts=[];drawLayer();READY=true;
  O={gid,host:myId,isHost:true,fmt,qs:qsec(fmt),base:fmt==='review'?src:null,pst:{},lobbyEnd:Date.now()+LOBBY,deck,sc:{[myId]:0},names:{[myId]:myNom()},av:{[myId]:P?.av||0},phase:'lobby',over:false,i:-1,targets};
  NET.send({t:'ginv',to:targets||undefined,gid,nom:myNom(),av:P?.av||0,lobbyLeft:LOBBY,fmt,qs:qsec(fmt),deck,duel:!!targets});NET.update();oRender();
  O.lt=setInterval(()=>{const e=$('#lobcount');if(e&&O)e.textContent=Math.max(0,Math.ceil((O.lobbyEnd-Date.now())/1000))+' s'},500);
  setTimeout(()=>{if(!O||O.gid!==gid||O.phase!=='lobby')return;clearInterval(O.lt);
    if(Object.keys(O.sc).length>=2)gStart();else{NET.send({t:'gcancel',gid,why:'few'});oAbort('Partie annulée : il faut au moins 2 joueurs prêts.')}},LOBBY);
}
function tgtCheck(){if(!O||!O.targets||O.phase!=='lobby')return;const resp=O.targets.filter(id=>id in O.sc||O.no?.[id]);
  if(resp.length<O.targets.length)return;Object.keys(O.sc).length>=2?gStart():oAbort(O.targets.length>1?'Personne n\'a accepté le défi.':(PEERS[O.targets[0]]?.nom||'Ton ami')+' a refusé le défi.')}
function gList(){NET.send({t:'glist',gid:O.gid,sc:O.sc,names:O.names,av:O.av,away:O.away||{}})}
function packStats(){return Object.fromEntries(Object.entries(stats()).map(([k,r])=>[k,[r.ok,r.ko,r.s]]))}
function groupDeck(){ // faiblesse combinée du groupe ; on saute ce que tout le monde a acquis
  const ids=Object.keys(O.sc),me=packStats(),ws=r=>!r?1:r[2]>=MASTER?-10:r[1]*2-r[0]-r[2]*2+3;
  const scored=O.base.map(q=>{const id=qid(q),each=ids.map(p=>ws((p===myId?me:O.pst[p]||{})[id]));return{q,w:each.reduce((a,b)=>a+b,0),allAcq:each.every(x=>x===-10)}}).filter(x=>!x.allAcq);
  const L=shuffle(scored).sort((a,b)=>b.w-a.w).map(x=>x.q);const n=(S.olen??10)||L.length;return (L.length?L:O.base).slice(0,n).map(packQ)}
function gStart(){if(!O||Object.keys(O.sc).length<2)return;clearInterval(O.lt);if(O.fmt==='review'&&O.base)O.deck=groupDeck();O.phase='wait';setTimeout(()=>NET.update(),50);NET.send({t:'gstart',gid:O.gid,sc:O.sc,names:O.names,av:O.av,fmt:O.fmt,deck:O.fmt==='review'?O.deck:undefined});say('C\'est parti !');oRender();setTimeout(oNextQ,1800)}
function oNextQ(){if(!O||O.over)return;const i=O.i+1;
  if(i>=O.deck.length){gEnd();return}
  const d=(O.qs||qsec(O.fmt))*1000;NET.send({t:'q',gid:O.gid,i,dur:d});oShowQ(i,d)}
function oShowQ(i,dur){if(O&&O.isHost)setTimeout(()=>NET&&NET.update(),60);
  oClr();Object.assign(O,{i,phase:'read',locked:{},marks:{},mine:null,listening:false,heard:'',res:null,pend:[],shown:performance.now(),end:Date.now()+dur,dur});
  oRender();say(O.deck[i].q);
  O.bi=setInterval(()=>{const b=$('#obar');if(b&&O)b.style.width=Math.max(0,(O.end-Date.now())/O.dur*100)+'%'},250);
  if(O.isHost)O.tm=setTimeout(()=>{if(O&&O.phase==='read'&&O.i===i)hostResolve(null)},dur+600);
}
function oSend(a){const i=O.i;a.rt=performance.now()-O.shown;O.isHost?hostAns(myId,i,a):NET.send({t:'ans',to:O.host,gid:O.gid,i,...a})}
function oTap(idx){if(!O||O.spectator||O.elim?.[myId]||O.phase!=='read'||O.locked[myId]||O.mine!=null)return;O.mine=idx;navigator.vibrate&&navigator.vibrate(40);speechSynthesis.cancel();oRender();oSend({v:idx})}
function oBuzz(){if(!O||O.spectator||O.elim?.[myId]||O.phase!=='read'||O.locked[myId]||O.mine!=null||O.listening)return;speechSynthesis.cancel();navigator.vibrate&&navigator.vibrate(50);O.listening=true;O.heard='';oRender();oListen()}
function oListen(){
  const q=O.deck[O.i];let done=false;
  const fin=ok=>{if(done)return;done=true;clearTimeout(O.ltm);try{rec&&rec.abort()}catch(e){}rec=null;if(!O||O.phase!=='read')return;O.listening=false;O.mine=ok?'ok':'x';oRender();oSend({ok})};
  O.fin=fin;O.ltm=setTimeout(()=>fin(false),Math.min(8000,Math.max(1500,O.end-Date.now()-300)));
  const start=lang=>{let r;try{r=new SR()}catch(e){fin(false);return}rec=r;r.lang=lang;r.interimResults=true;r.maxAlternatives=5;r.continuous=true;
    r.onresult=e=>{for(let j=e.resultIndex;j<e.results.length;j++){const alts=[...e.results[j]].map(x=>x.transcript.trim()).filter(Boolean);if(!alts.length)continue;
      O.heard=alts[0];const h=$('#oheard');if(h)h.textContent='« '+O.heard+' »';if(alts.some(v=>voiceRight(q,v))){fin(true);return}}};
    r.onerror=e=>{if(e.error==='language-not-supported'&&lang!==SRL[1]){start(SRL[1]);return}
      if(['not-allowed','service-not-allowed','network'].includes(e.error)){S.omode='choix';save();const h=$('#oheard');if(h)h.textContent='Micro indisponible : choix A B C D à la prochaine question'}};
    r.onend=()=>{if(!done&&rec===r)setTimeout(()=>{if(!done&&rec===r)start(lang)},150)};
    try{r.start()}catch(e){}};
  start(SRL[0]);
}
function attOk(a){const q=O.deck[O.i];return a.ok!==undefined?!!a.ok:q.ch[a.v]===q.a}
function hostAns(who,i,a){
  // réponse arrivée juste après la résolution : comptée pour la rapidité (bonne mais trop lente)
  if(O&&O.phase==='show'&&i===O.i&&Date.now()-(O.resAt||0)<2000&&(O.att=O.att||{})&&!(O.att[i]||[]).some(x=>x.who===who)){(O.att[i]=O.att[i]||[]).push({who,rt:a.rt,ok:attOk(a),late:1});return}
  if(!O||O.phase!=='read'||i!==O.i||O.locked[who]||O.elim?.[who]||!(who in O.sc))return;O.pend.push({who,a});if(!O.grace)O.grace=setTimeout(hostJudge,350)}
function hostJudge(){
  O.grace=null;O.pend.sort((x,y)=>x.a.rt-y.a.rt);const q=O.deck[O.i];
  while(O.pend.length&&O.phase==='read'){const {who,a}=O.pend.shift();if(O.locked[who])continue;
    const ok=attOk(a);O.att=O.att||{};(O.att[O.i]=O.att[O.i]||[]).push({who,rt:a.rt,ok});
    if(ok){O.pend.filter(x=>!O.locked[x.who]&&x.who!==who).forEach(x=>O.att[O.i].push({who:x.who,rt:x.a.rt,ok:attOk(x.a)}));O.pend=[];hostResolve(who);return}
    NET.send({t:'miss',gid:O.gid,who});oMiss(who)}
  hostAllLocked();
}
function speedSum(){ // par joueur : temps moyen des bonnes réponses, meilleur, gagnés/perdus au clic ; duels 2 à 2
  const S2={},pw={},add=(id)=>S2[id]=S2[id]||{n:0,sum:0,best:0,won:0,lost:0,tie:0};
  Object.values(O.att||{}).forEach(L=>{const good=L.filter(x=>x.ok).sort((a,b)=>a.rt-b.rt);
    L.forEach(x=>{add(x.who);if(x.ok){const r=S2[x.who];r.n++;r.sum+=x.rt;r.best=r.best?Math.min(r.best,x.rt):x.rt}});
    if(good.length>1){const w=good[0];good.slice(1).forEach(x=>{const tie=x.rt-w.rt<100;tie?(S2[w.who].tie++,S2[x.who].tie++):(S2[w.who].won++,S2[x.who].lost++)})}
    for(let a=0;a<good.length;a++)for(let b=a+1;b<good.length;b++){const f=good[a].who,sl=good[b].who;(pw[f]=pw[f]||{})[sl]=((pw[f]||{})[sl]||0)+1}});
  return {s:S2,pw}}
function gEnd(){const sp=speedSum();NET.send({t:'end',gid:O.gid,sc:O.sc,sp});oEnd(O.sc,sp)}
function hostAllLocked(){if(O&&O.phase==='read'&&Object.keys(O.sc).filter(id=>!O.away?.[id]&&!O.elim?.[id]).every(id=>O.locked[id]))hostResolve(null)}
function hostResolve(win){if(!O||O.phase!=='read')return;if(win)O.sc[win]=(O.sc[win]||0)+O.deck[O.i].p;
  O.resAt=Date.now();const m={t:'res',gid:O.gid,i:O.i,win,sc:O.sc,att:(O.att&&O.att[O.i]||[]).map(x=>({who:x.who,rt:Math.round(x.rt),ok:x.ok}))};NET.send(m);oRes(m);
  if(O.fmt==='tourney'&&(O.i+1)%RND===0)setTimeout(tourneyCut,2500);else setTimeout(oNextQ,O.fmt==='blitz'?1500:3000)}
// tournoi : à la fin de chaque manche, le ou les derniers sont éliminés
function tourneyCut(){
  if(!O||O.over)return;const act=Object.keys(O.sc).filter(id=>!O.away?.[id]&&!O.elim?.[id]);
  if(act.length<=1){gEnd();return}
  const lo=Math.min(...act.map(id=>O.sc[id])),out=act.filter(id=>O.sc[id]===lo);
  const ids=out.length<act.length?out:[];const m={t:'elim',gid:O.gid,ids,round:(O.i+1)/RND};NET.send(m);oElim(m);
  const left=act.length-ids.length;setTimeout(()=>{if(!O||O.over)return;if(left<=1){gEnd()}else oNextQ()},4500);
}
function oElim(m){if(!O)return;O.elim=O.elim||{};m.ids.forEach(id=>O.elim[id]=true);O.phase='cut';O.cut=m;oRender();
  const n=m.ids.map(id=>O.names[id]).join(' et ');
  say(m.ids.includes(myId)?'Fin de la manche. Tu es éliminé.':m.ids.length?'Fin de la manche. '+n+(m.ids.length>1?' sont éliminés.':' est éliminé.'):'Fin de la manche. Égalité, personne n\'est éliminé.')}
function oMiss(who){if(!O)return;if(who===myId&&!O.locked[myId]&&!O.spectator)record(O.deck[O.i],false);O.locked[who]=true;O.marks[who]='x';
  if(who===myId){beep(200,.3);navigator.vibrate&&navigator.vibrate([60,60,60]);O.listening=false;try{rec&&rec.abort()}catch(e){}}
  oRender()}
const fmtS=ms=>(ms/1000).toFixed(1).replace('.',',')+' s';
function attLine(att){if(!att||!att.length)return'';const L=[...att].sort((a,b)=>a.rt-b.rt).slice(0,5),w=L.find(x=>x.ok);
  return `<div class="att">${L.map(x=>`<span class="${x.ok?'ok':'ko'} ${x.who===myId?'mine':''}">${esc(x.who===myId?'Toi':O.names[x.who]||'?')} ${fmtS(x.rt)} ${x.ok?'✓':'✗'}${x.ok&&w&&x!==w?(x.rt-w.rt<100?' · même clic':' · +'+fmtS(x.rt-w.rt)):''}</span>`).join('')}</div>`}
function oRes(m){if(!O)return;oClr();if(m.att&&m.att.length){const mine=m.att.find(x=>x.who===myId),good=m.att.filter(x=>x.ok).sort((a,b)=>a.rt-b.rt);if(mine&&mine.ok&&good.length>1)recordSpeed(good,mine)}if(!O.spectator&&!O.locked[myId]&&(m.win===myId||O.mine==='ok'||(O.mine!=null&&O.deck[O.i].ch[O.mine]===O.deck[O.i].a)))record(O.deck[O.i],true);O.done=(O.done||0)+O.deck[O.i].p;if(O.isHost)setTimeout(()=>NET&&NET.update(),60);O.phase='show';O.sc=m.sc;O.res=m;if(m.win)O.marks[m.win]='ok';oRender();
  const a=O.deck[O.i].a;if(m.win===myId){beep(1320,.12);setTimeout(()=>beep(1760,.15),130);say('Bravo ! '+a)}else if(m.win)say(O.names[m.win]+' a le point. '+a);else say('La réponse était : '+a)}
function board(){const ids=Object.keys(O.sc).sort((a,b)=>O.sc[b]-O.sc[a]);
  return `<div class="board">${ids.map(id=>`<div class="sb ${id===myId?'self':''} ${O.away?.[id]||O.elim?.[id]?'away':''} ${O.marks?.[id]||''}">${avImg(O.av?.[id],'sav')}<span>${esc(O.names[id]||'?')}</span><b>${pct(O.sc[id],O.done||0)} %</b>${O.marks?.[id]==='x'?'<i>✗</i>':O.marks?.[id]==='ok'?'<i>✓</i>':''}</div>`).join('')}</div>`}
function oRender(){
  if(!O)return;const n=Object.keys(O.sc).length,hostN=esc(O.names[O.host]||'L\'hôte');
  if(O.phase==='lobby'){
    app.innerHTML=`<div class="room"><div class="top"><button class="x" data-act="oquit" aria-label="Annuler">✕</button><h2 style="font-size:20px">${O.targets?'Défi envoyé':'Partie de salle'}</h2></div>
    <div class="codebox"><small>${O.spectator?'Tu regardes · la partie commence dans':'Départ dans'} <b id="lobcount">${Math.max(0,Math.ceil(((O.lobbyEnd||Date.now())-Date.now())/1000))} s</b> · minimum 2 joueurs prêts</small>
    <small style="display:block;margin-top:6px">${O.isHost?(O.targets?'Défi envoyé, en attente des réponses':'Les joueurs prêts s\'inscrivent'):O.spectator?'':'Tu es inscrit !'}</small><div class="code" style="font-size:40px;letter-spacing:2px;padding:0">${n}</div><small>joueur${n>1?'s':''} · ${FMTN[O.fmt||'classic']}${O.qs?' · '+O.qs+' s':''}${O.fmt==='tourney'?'':' · '+O.deck.length+' questions'}</small></div>
    <div class="lbl">Inscrits</div>${Object.keys(O.sc).map(id=>`<div class="peer">${avImg(O.av?.[id],'pav')}<span class="dot"></span><div class="pn"><b>${esc(O.names[id])}${id===O.host?' (hôte)':''}</b></div></div>`).join('')}
    ${O.isHost?(O.targets&&O.targets.length<2?'':`<button class="btn pri" style="width:100%;margin-top:16px;padding:16px;font-size:17px" data-act="ostart" ${n<2?'disabled':''}>${n<2?'En attente de joueurs…':'Commencer ('+n+' joueurs)'}</button>`):`<p class="note">En attente que ${hostN} commence…</p>`}</div>`;
    return}
  const q=O.deck[O.i];let z='';
  if(!q)z='<div class="state">Préparez-vous…</div>';
  else if(O.phase==='show'){const r=O.res;z=`<div class="state ${r.win===myId?'win':r.win?'lose':''}">${r.win?avImg(O.av?.[r.win],'wav'):''}<small>${r.win===myId?'Bonne réponse !':r.win?esc(O.names[r.win])+' a eu le point':'Personne n\'a trouvé'}</small><div class="big2">${esc(q.a)}</div>${attLine(r.att)}</div>`}
  else if(O.phase==='cut'){const c=O.cut;z=`<div class="state ${c.ids.includes(myId)?'lose':''}"><small>Fin de la manche ${c.round}</small><div class="big2">${c.ids.includes(myId)?'Tu es éliminé·e':c.ids.length?c.ids.map(id=>esc(O.names[id])).join(', ')+(c.ids.length>1?' éliminés':' éliminé·e'):'Égalité : personne n\'est éliminé'}</div><small>${c.ids.includes(myId)?'Tu peux regarder la suite du tournoi.':Object.keys(O.sc).filter(id=>!O.elim?.[id]&&!O.away?.[id]).length+' joueurs encore en lice'}</small></div>`}
  else if(O.elim?.[myId])z=`<div class="state">Éliminé·e<small>Tu regardes la suite du tournoi.</small></div>`;
  else if(O.spectator)z=`<div class="state">Tu regardes la partie<small>Coche « Prêt » dans la salle pour jouer la prochaine.</small></div>`;
  else if(O.locked[myId])z=`<div class="state lose">Raté !<small>La question reste ouverte pour les autres.</small></div>`;
  else if(O.mine!=null)z=`<div class="state">${O.mine==='ok'?'Bonne réponse ! Vérification…':'Réponse envoyée…'}</div>`;
  else if(O.listening)z=`<div class="state talk"><div class="mic"></div><div>Parle ! Les autres ne t'entendent pas.</div><div class="heard" id="oheard">${O.heard?'« '+esc(O.heard)+' »':''}</div><button class="btn ghost" data-act="opass">Je passe</button></div>`;
  else if(S.omode==='micro'&&SR)z=`<button class="buzz obuzz" data-obuzz="1">BUZZ</button>`;
  else z=`<div class="fast">${q.ch.map((c,i)=>`<button class="fbtn" data-ofast="${i}"><b>${'ABCD'[i]}</b><span>${esc(c)}</span></button>`).join('')}</div>`;
  app.innerHTML=`<div class="oplay p0"><div class="top"><button class="x" data-act="oquit" aria-label="Quitter">✕</button><div class="bar"><i id="obar" style="width:${O.phase==='read'?Math.max(0,(O.end-Date.now())/O.dur*100):0}%"></i></div><span class="n">${O.fmt==='tourney'?`Manche ${Math.floor(Math.max(0,O.i)/RND)+1} · ${Math.max(0,O.i)%RND+1}/${RND}`:`${Math.max(1,O.i+1)} / ${O.deck.length}`}</span></div>
  ${board()}<div id="emos"></div>${q?`<div class="card ocard"><span class="tag">${esc(q.c)}</span><div class="q">${esc(q.q)}</div>${z}</div>`:z}${emoBar()}</div>`;
}
const EMOS=['👏','🔥','😂','😮','😅','😱','👍','🎉'];
const QUICK=['Bien joué !','Bravo !','Trop fort !','Bonne chance !','On lâche pas !','GG !'];
const emoBar=()=>`<div class="emobar">${EMOS.map((e,i)=>`<button data-act="oemo" data-e="${i}" aria-label="Réaction">${e}</button>`).join('')}</div>
  <div class="quick">${QUICK.map((t,i)=>`<button data-act="oemo" data-e="${100+i}">${t}</button>`).join('')}</div>`;
let lastEmo=0;
function showEmo(id,i){const box=$('#emos'),t=i>=100?QUICK[i-100]:EMOS[i];if(!box||!t)return;const d=document.createElement('div');d.className='emo'+(i>=100?' txt':'');d.innerHTML=`${avImg(O&&O.av?.[id],'eav')}<span>${esc((O&&O.names[id])||'?')}</span>${esc(t)}`;box.appendChild(d);setTimeout(()=>d.remove(),2600)}
function oEnd(sc,sp){
  if(!O)return;oClr();O.over=true;O.sc=sc;NET.update();
  const ids=Object.keys(sc).sort((a,b)=>sc[b]-sc[a]),rank=ids.indexOf(myId)+1,top=sc[ids[0]],win=ids.filter(id=>sc[id]===top);
  say(win.includes(myId)?(win.length>1?'Égalité au premier rang !':'Victoire !'):(O.names[ids[0]]+' gagne la partie.'));
  app.innerHTML=`<div class="card end"><img src="icon-192.webp" alt=""><div class="big">${rank===1?(win.length>1?'Égalité !':'Victoire !'):rank+'e place'}</div>
  ${sp&&sp.s?speedTable(sp):''}
  <ol class="podium">${ids.map((id,k)=>`<li class="${id===myId?'self':''}"><span>${k<3?['🥇','🥈','🥉'][k]:k+1+'.'}</span>${avImg(O.av?.[id],'pav')}<b>${esc(O.names[id]||'?')}</b><em>${pct(sc[id],O.done||O.deck.reduce((t,q)=>t+q.p,0))} %</em></li>`).join('')}</ol>
  ${O.isHost&&O.waiting&&Object.keys(O.waiting).length?`<p class="note" style="text-align:center">Ils t'attendent : <b style="color:var(--gold)">${Object.values(O.waiting).map(esc).join(', ')}</b></p>`:''}<div class="row" style="justify-content:center"><button class="btn pri" data-act="ogroup">Nouvelle partie</button><button class="btn" data-act="oroom">Retour à la salle</button></div>${emoBar()}</div><div id="emos"></div>`;
}
function speedTable(sp){const ids=Object.keys(sp.s).filter(id=>sp.s[id].n);if(!ids.length)return'';
  ids.sort((a,b)=>sp.s[a].sum/sp.s[a].n-sp.s[b].sum/sp.s[b].n);
  const me=sp.s[myId],pw=sp.pw||{};
  return `<div class="lbl" style="text-align:left">Rapidité (bonnes réponses)</div><table class="spd"><tr><th>Joueur</th><th>Moy.</th><th>Meilleur</th><th>Gagnés au clic</th><th>Perdus</th></tr>
  ${ids.map(id=>{const r=sp.s[id];return `<tr class="${id===myId?'self':''}"><td>${avImg(O.av?.[id],'sav')} ${esc(O.names[id]||'?')}</td><td>${fmtS(r.sum/r.n)}</td><td>${fmtS(r.best)}</td><td>${r.won}${r.tie?` <small>(${r.tie} égal.)</small>`:''}</td><td>${r.lost}</td></tr>`}).join('')}</table>
  ${me?`<div class="vs2">${Object.keys(O.sc).filter(id=>id!==myId).map(id=>{const w=(pw[myId]||{})[id]||0,l=(pw[id]||{})[myId]||0;return w+l?`<span>Toi vs ${esc(O.names[id])} : <b class="g">${w}</b> plus vite · <b class="r">${l}</b> moins vite</span>`:''}).join('')}</div>`:''}`}
function oAbort(msg){if(!O)return;oClr();clearInterval(O.lt);O=null;if(NET)NET.update();roomRender(true);oStatus(msg);toast(esc(msg),null,6000)}
app.addEventListener('pointerdown',e=>{const f=e.target.closest('[data-ofast]');if(f&&!f.disabled){e.preventDefault();oTap(+f.dataset.ofast);return}
  if(e.target.closest('[data-obuzz]')){e.preventDefault();oBuzz()}});
Object.assign(ACT,{
  ocreate(){enterRoom(newCode())},
  orefresh(){rejoin()},
  ojoin(){enterRoom($('#ocode').value)},
  oleave(){const c=ROOM,box=document.createElement('div');box.className='ov';box.id='leavepop';
    box.innerHTML=`<div class="ovc"><h2 style="margin-top:0">Quitter la salle ${esc(c)} ?</h2><p>${O&&!O.over?'Ta partie en cours sera quittée. ':''}Que veux-tu faire avec ce code ?</p>
    <div style="display:grid;gap:8px;margin-top:16px">
      <button class="btn pri" data-lv="new">Créer un nouveau code</button>
      <button class="btn" data-lv="forget">Quitter et effacer ce code</button>
      <button class="btn" data-lv="keep">Quitter (garder ${esc(c)} pour plus tard)</button>
      <button class="btn ghost" data-lv="cancel">Annuler</button></div></div>`;
    box.addEventListener('click',e=>{const b=e.target.closest('[data-lv]');if(!b)return;const v=b.dataset.lv;box.remove();if(v==='cancel')return;
      leaveRoom();S.stay=false;if(v!=='keep')S.room='';save();if(v==='new')enterRoom(newCode());else onlineScreen()});
    document.body.appendChild(box)},
  oforget(){S.room='';S.stay=false;save();onlineScreen()},
  oshare(){const url=`${location.origin}/s/${ROOM}`,text=LANG==='en'?`Come play Genia with me! Room ${ROOM}`:`Viens jouer avec moi à Genia ! Salle ${ROOM}`;
    if(navigator.share)navigator.share({title:T('Défie-moi à Genia !'),url}).catch(()=>{});else navigator.clipboard?.writeText(text+'\n'+url).then(()=>oStatus('Lien copié !'),()=>{})},
  olen(b){S.olen=+b.dataset.l;save();roomRender(true)},
  ofmt(b){S.ofmt=b.dataset.f;save();roomRender(true)},
  odur(b){S.odurs=S.odurs||{};S.odurs[S.ofmt||'classic']=+b.dataset.t;save();roomRender(true)},
  omode(b){if(b.dataset.m!=='micro'){S.omode='choix';save();roomRender(true);return}
    micOK().then(ok=>{S.omode=ok?'micro':'choix';save();roomRender(true);if(!ok)oStatus('Micro refusé ou indisponible : réponses par choix.')})},
  ogroup(){if(O&&O.over)O=null;oLaunch(null)},
  oinvite(b){if(O&&O.over)O=null;oLaunch([b.dataset.id])},
  ostart(){gStart()},
  oready(){READY=!READY;NET&&NET.update();roomRender(true);
    if(READY){const h=Object.values(PEERS).find(p=>p.game&&p.game.ph==='lobby'&&(!p.game.duel||p.game.ids?.includes(myId)));if(h)ACT.ojoinlive({dataset:{id:h.id}})}},
  owatch(b){const h=PEERS[b.dataset.id],g=h&&h.game;if(!g){roomRender(true);return}stopOther();if(O&&O.over)O=null;
    O={gid:g.gid,host:h.id,isHost:false,spectator:true,deck:[],sc:{},names:{[h.id]:h.nom},av:{[h.id]:h.av||0},away:{},phase:'wait',over:false,i:-1,locked:{},marks:{}};
    NET.send({t:'gwatch',to:h.id,gid:g.gid,nom:myNom()});oRender()},
  owatchinv(){const v=INV;if(!v)return;INV=null;drawLayer();ACT.owatch({dataset:{id:v.from}})},
  opick(b){const id=b.dataset.id;SEL.has(id)?SEL.delete(id):SEL.add(id);roomRender(true)},
  oselclr(){SEL.clear();roomRender(true)},
  osel(){const t=[...SEL].filter(id=>PEERS[id]&&!PEERS[id].busy);SEL.clear();if(!t.length){roomRender(true);return}if(O&&O.over)O=null;oLaunch(t)},
  owait(b){const h=PEERS[b.dataset.id],g=h&&h.game;if(!g)return;NET.send({t:'wait',to:h.id,gid:g.gid,nom:myNom(),av:P?.av||0});waitingFor.add(g.gid);roomRender(true)},
  ojoinlive(b){const h=PEERS[b.dataset.id],g=h&&liveOf(h);if(!g){roomRender(true);return}READY=true;toasts=toasts.filter(t=>!t.btn);drawLayer();stopOther();if(O&&O.over)O=null;
    O={gid:g.gid,host:h.id,isHost:false,deck:[],sc:{},names:{[h.id]:h.nom},av:{[h.id]:h.av||0},away:{},phase:'wait',over:false,i:-1,locked:{},marks:{}};
    NET.send({t:'gjoin',to:h.id,gid:g.gid,nom:myNom(),av:P?.av||0,st:g.fmt==='review'?packStats():null});NET.update();oRender();
    setTimeout(()=>{if(O&&O.gid===g.gid&&!O.deck.length)oAbort('Impossible de rejoindre la partie.')},8000)},
  oacc(){const v=INV;if(!v)return;INV=null;READY=true;drawLayer();stopOther();if(O&&O.over)O=null;
    O={gid:v.gid,host:v.from,isHost:false,fmt:v.fmt||'classic',qs:v.qs,lobbyEnd:Date.now()+(v.lobbyLeft||LOBBY),deck:v.deck,sc:{},names:{[v.from]:v.nom},av:{[v.from]:v.av||0},phase:'lobby',over:false,i:-1};
    NET.send({t:'gjoin',to:v.from,gid:v.gid,nom:myNom(),av:P?.av||0,st:v.fmt==='review'?packStats():null});NET.update();oRender()},
  odec(){if(INV)NET.send({t:'gno',to:INV.from,gid:INV.gid});INV=null;drawLayer()},
  opass(){O&&O.fin&&O.fin(false)},
  oemo(b){if(!O||Date.now()-lastEmo<1200)return;lastEmo=Date.now();const e=+b.dataset.e;NET.send({t:'emo',gid:O.gid,e});showEmo(myId,e)},
  oquit(silent){if(!O)return;if(O.isHost)NET.send({t:'gcancel',gid:O.gid});else NET.send({t:'gquit',to:O.host,gid:O.gid});oClr();O=null;NET&&NET.update();if(silent!==true)roomRender(true)},
  oroom(){O=null;NET.update();roomRender(true)},
});

boot();
})();
