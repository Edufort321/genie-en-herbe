// Ajoute les nouvelles questions bilingues (gen/new-*.txt) à culture.js et culture-en.js.
const fs=require('fs'),vm=require('vm');
const norm=s=>String(s).toLowerCase().replace(/œ/g,'oe').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const ok=(k,v)=>{const n=' '+norm(v)+' ';return k.some(x=>x.split('&').every(p=>{p=norm(p);return p.length<=3?n.includes(' '+p+' '):n.includes(p)}))};
const ART={fr:/^(le|la|les|l|un|une|des|du|de la|de l)\s+/,en:/^(the|a|an)\s+/};
function parse(a,d,lang){
  const m=a.match(/\s*\{([^}]*)\}\s*$/);let disp=a,k;
  if(m){disp=a.slice(0,m.index).trim();k=m[1].split(',').map(x=>x.trim()).filter(Boolean)}
  if(!k){const core=norm(disp.replace(/\([^)]*\)/g,'')).replace(ART[lang],'');k=[core];const par=(disp.match(/\(([^)]*)\)/)||[])[1];if(par){const p=norm(par).replace(ART[lang],'');if(p&&!d.some(x=>ok([p],x)))k.push(p)}}
  return {a:disp,k}
}
const CAT={A:['Actualité 2025-2026','Current events 2025-2026'],S:['Sports','Sports'],V:['Varia','Trivia mix'],P:['Politique et institutions','Politics and government']};
const FILES=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const FR=[],EN=[],errs=[];
for(const f of (FILES.length?FILES:['new-actu.txt','new-sport.txt','new-varia.txt']))for(const [i,l] of fs.readFileSync('gen/'+f,'utf8').split('\n').entries()){
  if(!l.trim())continue;const p=l.split('|');if(p.length!==8){errs.push(f+':'+(i+1)+' champs='+p.length);continue}
  const [c,lvl,fq,fa,fd,eq,ea,ed]=p,lv=+lvl;
  for(const [q,a,d,lang,arr] of [[fq,fa,fd,'fr',FR],[eq,ea,ed,'en',EN]]){
    const dd=d.split(';').map(x=>x.trim()).filter(Boolean),r=parse(a.trim(),dd,lang);
    const tag=f+':'+(i+1)+' '+lang;
    if(!q.trim().endsWith('?'))errs.push(tag+' pas de ?');
    if(dd.length!==3||new Set(dd).size!==3)errs.push(tag+' choix '+dd.join(' / '));
    if(!ok(r.k,r.a))errs.push(tag+' clé ne correspond pas à la réponse: '+r.a+' '+r.k);
    const bad=dd.find(x=>ok(r.k,x));if(bad)errs.push(tag+' un mauvais choix est accepté: '+bad+' ~ '+r.k);
    if(![1,2,3].includes(lv))errs.push(tag+' niveau');
    arr.push({c:CAT[c][lang==='fr'?0:1],lvl:lv,q:q.trim(),a:r.a,k:r.k,d:dd});
  }
}
if(errs.length){console.log(errs.join('\n'));process.exit(1)}
const W={};W.window=W;vm.createContext(W);vm.runInContext(fs.readFileSync('culture.js','utf8')+';'+fs.readFileSync('culture-en.js','utf8'),W);
const seenFR=new Set(W.CULTURE.map(q=>norm(q.q))),seenEN=new Set(W.CULTURE_EN.map(q=>norm(q.q)));
const dupQ=FR.filter(q=>seenFR.has(norm(q.q))).length+EN.filter(q=>seenEN.has(norm(q.q))).length;if(dupQ){console.log('questions déjà présentes',dupQ);process.exit(1)}
if(process.argv.includes('--write')){
  const cu=[...W.CULTURE.filter(q=>!/^(Actualité 2025-2026|Varia)$/.test(q.c)||true),...FR],ce=[...W.CULTURE_EN,...EN];
  fs.writeFileSync('culture.js','// Culture générale : questions originales, niveaux 1 facile, 2 moyen, 3 difficile.\nwindow.CULTURE='+JSON.stringify(cu)+';\n');
  const en=fs.readFileSync('culture-en.js','utf8').replace(/window\.CULTURE_EN=\[[\s\S]*?\];\n/,()=>'window.CULTURE_EN='+JSON.stringify(ce)+';\n');
  fs.writeFileSync('culture-en.js',en);
}
// rapport : réponses identiques à des questions existantes (pour relecture)
const ans=new Map(W.CULTURE.map(q=>[norm(q.a),q.q]));
console.log('OK',FR.length,'nouvelles questions par langue');
FR.filter(q=>ans.has(norm(q.a))).forEach(q=>console.log('même réponse:',q.a,'|',q.q.slice(0,60),'||',ans.get(norm(q.a)).slice(0,60)));
