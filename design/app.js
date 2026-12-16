// Схема аккорда из записи вида x02210 (6-я струна слева).
function chordSVG(shape){
  const f=[...shape].map(c=>c==='x'?-1:+c), played=f.filter(v=>v>0);
  const base=played.length&&Math.max(...played)>4?Math.min(...played):1, rows=4;
  const x=i=>8+i*9, y=j=>16+j*11; let g='';
  for(let i=0;i<6;i++) g+=`<line x1="${x(i)}" y1="${y(0)}" x2="${x(i)}" y2="${y(rows)}" stroke="currentColor" stroke-opacity=".5"/>`;
  for(let j=0;j<=rows;j++) g+=`<line x1="${x(0)}" y1="${y(j)}" x2="${x(5)}" y2="${y(j)}" stroke="currentColor" stroke-width="${j||base>1?1:3}" stroke-opacity="${j?.5:1}"/>`;
  if(base>1) g+=`<text x="${x(5)+4}" y="${y(1)-3}" font-size="8" fill="currentColor">${base}</text>`;
  // Баре: одинаковый минимальный лад на 1-й и самой низкой играемой струне.
  const min=Math.min(...played), lo=f.findIndex(v=>v>=0);
  if(played.filter(v=>v===min).length>=3 && f[5]===min && f[lo]===min) g+=`<rect x="${x(lo)-3.5}" y="${y(min-base+1)-9}" width="${x(5)-x(lo)+7}" height="7" rx="3.5" class="dot"/>`;
  f.forEach((v,i)=>{
    if(v<0) g+=`<text x="${x(i)}" y="10" text-anchor="middle" font-size="8" fill="currentColor" fill-opacity=".7">×</text>`;
    else if(v===0) g+=`<circle cx="${x(i)}" cy="7" r="2.6" fill="none" stroke="currentColor"/>`;
    else g+=`<circle cx="${x(i)}" cy="${y(v-base+1)-5.5}" r="3.6" class="dot"/>`;
  });
  return `<svg viewBox="0 0 61 ${y(rows)+3}" aria-hidden="true">${g}</svg>`;
}
// Бой из строки по восьмым: D вниз, U вверх, X глушение, B бас, - пауза.
function strumHTML(p,on){
  const sym={D:'↓',U:'↑',X:'×',B:'Б','-':'·',1:'1',2:'2',3:'3'}, cnt=p.length===6?['1','и','2','и','3','и']:['1','и','2','и','3','и','4','и'];
  return [...p].map((s,i)=>`<div class="${s==='X'?'x':s==='-'?'p':''}${i===on?' on':''}"><span>${sym[s]}</span><small>${cnt[i%cnt.length]}</small></div>`).join('');
}
function hydrate(root){
  root.querySelectorAll('.scr').forEach(s=>{
    if(!s.querySelector('.sb')) s.prepend(document.getElementById('t-sb').content.cloneNode(true));
    if(s.dataset.tabs && !s.querySelector('.tabbar')){
      s.append(document.getElementById('t-tabs').content.cloneNode(true));
      s.querySelector(`[data-tab=${s.dataset.tabs}]`).classList.add('on');
    }
  });
  root.querySelectorAll('.cd[data-s]').forEach(c=>{ if(!c.querySelector('svg')) c.querySelector('figcaption').insertAdjacentHTML('afterend',chordSVG(c.dataset.s)); });
  root.querySelectorAll('.strum[data-p]').forEach(s=>{ s.innerHTML=strumHTML(s.dataset.p, s.dataset.on==null?-1:+s.dataset.on); });
}

// ===== Аккорды: открытые аппликатуры, баре, транспонирование =====
const OPEN={Am:'x02210',A:'x02220',A7:'x02020',Am7:'x02010',Amaj7:'x02120',C:'x32010',C7:'x32310',Cmaj7:'x32000',
  D:'xx0232',Dm:'xx0231',D7:'xx0212',Dm7:'xx0211',Dmaj7:'xx0222',E:'022100',Em:'022000',E7:'020100',Em7:'020000',
  G:'320003',G7:'320001',Fmaj7:'xx3210',B7:'x21202',Bm7:'x20202'};
const BARRE={F:'133211',Fm:'133111',F7:'131211','F#':'244322','F#m':'244222','F#7':'242322',Gm:'355333',Gm7:'353333',
  'G#':'466544','G#m':'466444','G#7':'464544',Bb:'x13331',Bbm:'x13321',Bb7:'x13131',B:'x24442',Bm:'x24432',Cm:'x35543',
  'C#':'x46664','C#m':'x46654','C#7':'x46464',Eb:'x68886',Ebm:'x68876',Eb7:'x68686'};
const NOTES=['C','C#','D','Eb','E','F','F#','G','G#','A','Bb','B'];
const ALIAS={Db:'C#','D#':'Eb',Gb:'F#',Ab:'G#','A#':'Bb',H:'B',Cb:'B',Fb:'E'};
const SUBS={F:'Fmaj7',Bm:'Bm7',B:'B7'};
function splitChord(c){const m=/^([A-H])(#|b)?(.*)$/.exec(c);if(!m)return null;const r=m[1]+(m[2]||'');return{r:ALIAS[r]||r,s:m[3]}}
function transpose(c,k){const p=splitChord(c);if(!p||NOTES.indexOf(p.r)<0)return c;return NOTES[(NOTES.indexOf(p.r)+k+120)%12]+p.s}
const substitute=c=>SUBS[c]||c;
const shapeOf=c=>OPEN[c]||BARRE[c]||null;
const isBarre=c=>!OPEN[c];
const showName=(c,h)=>h?c.replace(/^B(?!b)/,'H'):c;

// ===== ChordPro: [Am]слово, строка «# Припев» — подпись части =====
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function chordsIn(text){return [...new Set([...text.matchAll(/\[([^\]]+)\]/g)].map(m=>m[1]))]}
function chordProHTML(text){
  return text.trim().split('\n').map(line=>{
    if(line.startsWith('#'))return `<div class="lb">${esc(line.slice(1).trim())}</div>`;
    if(!line.trim())return '';
    const parts=line.split(/\[([^\]]+)\]/);let h=esc(parts[0]);
    // Пробел после слова остаётся вне inline-block, иначе он схлопывается и слова слипаются.
    for(let i=1;i<parts.length;i+=2){const rest=parts[i+1]||'',w=/^\S*/.exec(rest)[0]||' ';
      h+=`<span class="w"><b data-c="${esc(parts[i])}"></b>${esc(w)}</span>${esc(rest.slice(w.length))}`}
    return `<p>${h}</p>`}).join('');
}

// ===== Разбор вставки: аккорды над словами, [Am] в строке, «Припев:» =====
const CHORD_RE=/^[A-H](#|b)?(maj7|maj|m7|m|7|sus2|sus4|add9|dim|aug|6|9)*(\/[A-H](#|b)?)?$/;
const isChordLine=l=>!!l.trim()&&l.trim().split(/\s+/).every(x=>CHORD_RE.test(x));
function toChordPro(raw){
  const L=raw.replace(/\r/g,'').replace(/\t/g,'    ').split('\n'),out=[];
  for(let i=0;i<L.length;i++){const l=L[i],next=L[i+1];
    if(/^\s*[^\s\[].{0,30}:\s*$/.test(l)&&!isChordLine(l)){out.push('# '+l.trim().slice(0,-1));continue}
    if(isChordLine(l)&&next!=null&&next.trim()&&!isChordLine(next)){
      let t=next;for(const m of [...l.matchAll(/\S+/g)].reverse()){const c=m.index;t=t.padEnd(c);t=t.slice(0,c)+'['+m[0]+']'+t.slice(c)}
      out.push(t.replace(/\s+$/,''));i++;continue}
    out.push(isChordLine(l)?l.trim().split(/\s+/).map(c=>'['+c+']').join(' '):l)}
  return out.join('\n');
}

// ===== Звук: Web Audio, звучат аккорды по своим схемам =====
const Sound=(()=>{let ac;const OPENF=[82.41,110,146.83,196,246.94,329.63];
  function ctx(){if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ac=new C()}if(ac.state==='suspended')ac.resume();return ac}
  function pluck(f,t,v,d){const o=ac.createOscillator(),g=ac.createGain(),lp=ac.createBiquadFilter();o.type='sawtooth';o.frequency.value=f;
    lp.type='lowpass';lp.frequency.setValueAtTime(f*7,t);lp.frequency.exponentialRampToValueAtTime(f*1.4,t+d);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d);
    o.connect(lp).connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.05)}
  function noise(t,v=.3){const n=ac.sampleRate*.05|0,b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);
    const s=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter();f.type='highpass';f.frequency.value=1500;g.gain.value=v;s.buffer=b;s.connect(f).connect(g).connect(ac.destination);s.start(t)}
  function hit(step,chord,t){if(!ctx())return;t=t??ac.currentTime;
    const fs=[...(shapeOf(chord)||'x02210')].map((c,i)=>c==='x'?0:OPENF[i]*2**(+c/12)),on=fs.filter(Boolean);
    if(step==='D')on.forEach((f,j)=>pluck(f,t+j*.012,.06,1.3));
    else if(step==='U')on.slice(-4).reverse().forEach((f,j)=>pluck(f,t+j*.01,.045,.8));
    else if(step==='X'){on.forEach((f,j)=>pluck(f,t+j*.005,.05,.06));noise(t)}
    else if(step==='B')pluck(on[0],t,.12,1.5);
    else if(fs[6-step])pluck(fs[6-step],t,.09,1.1)}
  // Аккорд целиком: demo-звуки уроков (чистое баре, дребезг, глухие струны, по одной струне).
  function strum(chord,o={}){const a=ctx();if(!a)return;const t=a.currentTime+.03+(o.at||0);
    const sh=/^[x0-9]{6}$/.test(chord)?chord:(shapeOf(chord)||'x02210');let j=0;
    [...sh].forEach((c,i)=>{if(c==='x')return;const f=OPENF[i]*2**(+c/12),at=t+j++*(o.gap??14)/1000,dead=(o.dead||[]).includes(i);
      if(dead){pluck(f,at,.03,.05);noise(at,.06);return}
      pluck(f,at,o.vol??.06,o.decay??1.4);
      if(o.buzz&&i>=3){pluck(f*1.015,at,.035,.3);noise(at+.015,.1)}})}
  function click(at,acc){const a=ctx();if(!a)return;const t=a.currentTime+.03+at,o=a.createOscillator(),g=a.createGain();
    o.frequency.value=acc?1600:1100;g.gain.setValueAtTime(acc?.25:.13,t);g.gain.exponentialRampToValueAtTime(.0005,t+.05);o.connect(g).connect(a.destination);o.start(t);o.stop(t+.06)}
  return{ctx,hit,strum,click}})();

// Бой по восьмым: звук планируется вперёд (точно), подсветка догоняет через setTimeout.
const Beat={timer:0,on:false,
  start(get){this.stop();const ac=Sound.ctx();if(!ac)return false;let i=0,next=ac.currentTime+.08;this.on=true;
    this.timer=setInterval(()=>{const{pattern,bpm,chords,onStep}=get(),slot=30/bpm,bar=pattern.length===4?8:pattern.length;
      while(next<ac.currentTime+.12){const idx=i%pattern.length,ch=chords[Math.floor(i/bar)%chords.length],at=next;
        if(pattern[idx]!=='-')Sound.hit(pattern[idx],ch,at);
        setTimeout(()=>this.on&&onStep(idx,ch),Math.max(0,(at-ac.currentTime)*1000));next+=slot;i++}},25);return true},
  stop(){clearInterval(this.timer);this.on=false}};
