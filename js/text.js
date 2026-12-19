// Типографика (неразрывные пробелы) и мини-рендер LaTeX — взято из мензурного комплекта
/* типографика: короткие слова не отрываются от следующего */
const NBSP='\u00A0',PRE='в|во|к|ко|с|со|у|о|об|на|по|за|из|от|до|при|про|над|под|без|для|и|а|но|не|ни|же|бы|ли|или';
const RXP=new RegExp('(?<=^|[\\s(«„\\u00A0])('+PRE+')[ \\t]+(?=\\S)','giu');
const NBT=s=>String(s).replace(RXP,(m,b)=>b+NBSP).replace(/[ \t]+—/g,NBSP+'—').replace(/№[ \t]+/g,'№'+NBSP).replace(/(\d)[ \t]+(?=(?:мл|г|Н|см|мм|кг|°|%)(?![а-яёa-z]))/gi,(m,d)=>d+NBSP);
const NBH=h=>String(h).split(/(<[^>]+>)/).map((x,i)=>i%2?x:NBT(x)).join('');
function typo(root){if(!document.createTreeWalker)return;const w=document.createTreeWalker(root,4),ns=[];let n;while(n=w.nextNode())ns.push(n);
 ns.forEach(n=>{const p=n.parentNode&&n.parentNode.nodeName;if(p==='SCRIPT'||p==='STYLE')return;n.nodeValue=NBT(n.nodeValue)});
 if(root.querySelectorAll)root.querySelectorAll('[data-tip]').forEach(e=>e.setAttribute('data-tip',NBT(e.getAttribute('data-tip'))))}
/* мини-рендер LaTeX без внешних библиотек */
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
function K(s){let i=0;
 const SYM={rho:'ρ',mu:'μ',cdot:'<span class="to">·</span>',Delta:'Δ',pm:'±',approx:'<span class="to">≈</span>',ldots:'…',' ':'&nbsp;',',':'&#8201;'};
 const cmd=()=>{let j=i+1;while(/[a-zA-Z]/.test(s[j]||''))j++;const named=j>i+1;if(!named)j++;const n=s.slice(i+1,j);i=j;if(named)while(s[i]===' ')i++;return n};
 const raw=()=>{i++;let j=s.indexOf('}',i);if(j<0)j=s.length;const r=s.slice(i,j);i=j+1;return r};
 const arg=()=>{if(s[i]==='{'){i++;const r=seq();i++;return r}return one()};
 function one(){const c=s[i];if(c===undefined){i++;return''}
  if(c==='\\'){const n=cmd();
   if(n==='text')return `<span class="tu">${esc(raw())}</span>`;
   if(n==='dfrac'||n==='frac'){const a=arg(),b=arg();return `<span class="tf"><span>${a}</span><span>${b}</span></span>`}
   if(n==='left'||n==='right')return s[i++];
   return SYM[n]||''}
  i++;if(/[a-zA-Z]/.test(c))return c;
  if(c==='='||c==='+')return `<span class="to">${c}</span>`;if(c==='-')return '−';return esc(c)}
 function seq(){let r='';while(i<s.length&&s[i]!=='}'){let a=s[i]==='{'?arg():one();
  while(s[i]==='_'||s[i]==='^'){const t=s[i++],b=arg();a+=t==='_'?`<sub>${b}</sub>`:`<sup>${b}</sup>`}r+=a}return r}
 let out='';while(i<s.length){out+=seq();if(s[i]==='}')i++}return `<span class="tex">${out}</span>`}
