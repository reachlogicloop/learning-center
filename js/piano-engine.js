'use strict';
const el=id=>document.getElementById(id), total=pianoExercises.length;
const P=data.piano||(data.piano={demoDone:false,solved:[],helped:[],finished:false});
let pianoHeard=new Set(),pianoReady=false;
let prefix=0,hinted=false,feedback='',reviewing=false,music=null,playing=[],marked=[];
const natural={C:0,D:2,E:4,F:5,G:7,A:9,B:11},letters='CDEFGAB';
function midi(note){const m=/^([A-G])([#b]?)([2-6])$/.exec(note);if(!m)throw Error('Bad note '+note);return 12*(Number(m[3])+1)+natural[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)}
function noteLabel(n){return n.replace('#','♯').replace('b','♭')}
function diatonic(n){return Number(n.slice(-1))*7+letters.indexOf(n[0])}
const nameForMidi=n=>['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][n%12]+(Math.floor(n/12)-1);
const score=()=>P.solved.filter(x=>x.firstTry).length,stars=()=>Math.ceil(score()/total*3);
const idx=()=>Math.min(P.solved.length,total-1),current=()=>pianoExercises[reviewing?Math.max(0,P.solved.length-1):idx()];
function node(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
function button(txt,cls,fn){const n=node('button',cls,txt);n.type='button';n.onclick=fn;return n}
function speech(txt){const p=node('p','piano-instruction',txt+' ');const b=button('🔊 Listen','audio',()=>{stopMusic();speak(txt,b)});p.append(b);return p}
function stopMusic(){for(const n of playing){try{n.stop()}catch{}}playing=[]}
function audioContext(){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;music=music||new A();if(music.state==='suspended')music.resume().catch(()=>{});return music}
function tone(ctx,n,start,duration,volume=.13){const f=440*2**((n-69)/12),gain=ctx.createGain();gain.connect(ctx.destination);gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(volume,start+.018);gain.gain.exponentialRampToValueAtTime(.0001,start+Math.max(.06,duration));for(const [multiple,amp] of [[1,1],[2,.22],[3,.09]]){const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=f*multiple;g.gain.value=amp;o.connect(g);g.connect(gain);o.start(start);o.stop(start+Math.max(.07,duration)+.03);playing.push(o);o.onended=()=>{playing=playing.filter(x=>x!==o);try{o.disconnect();g.disconnect()}catch{}}}setTimeout(()=>{try{gain.disconnect()}catch{}},Math.max(100,(start-ctx.currentTime+duration+.2)*1000))}
function playNote(n){try{const c=audioContext();if(c)tone(c,n,c.currentTime+.01,.35)}catch{}}
function listen(events,tempo=80){stopReading();stopMusic();try{const c=audioContext();if(!c){el('feedback').textContent='Sound is unavailable in this browser.';return}let t=c.currentTime+.05;for(const [notes,beats] of events){const dur=beats*60/tempo;if(notes!==null){const ns=Array.isArray(notes)?notes:[notes];for(const n of ns)tone(c,midi(n),t,dur*.91,.13/Math.sqrt(ns.length))}t+=dur}}catch{const f=el('feedback');if(f)f.textContent='Unable to play audio. Try again.'}}
const svgNS='http://www.w3.org/2000/svg';
function sv(tag,attrs={},txt){const x=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));if(txt!==undefined)x.textContent=txt;return x}
function staff(events,clef='treble',opts={}){
 const bottom=clef==='bass'?'G2':'E4',base=diatonic(bottom),spacing=6.5,yy=n=>76-(diatonic(n)-base)*spacing;
 const pitchYs=events.flatMap(([ns])=>ns===null?[]:(Array.isArray(ns)?ns:[ns]).map(yy)),top=Math.min(0,...pitchYs.map(y=>y-38)),bottomY=Math.max(120,...pitchYs.map(y=>y+38));const width=Math.max(285,90+events.length*48),s=sv('svg',{viewBox:'0 '+top+' '+width+' '+(bottomY-top),role:'img','aria-label':opts.label||'Music notation, '+clef+' clef',class:'piano-staff'});
 for(let j=0;j<5;j++)s.append(sv('line',{x1:12,x2:width-12,y1:76-13*j,y2:76-13*j,stroke:'#475569','stroke-width':1.15}));
 s.append(sv('text',{x:19,y:clef==='bass'?63:79,'font-size':clef==='bass'?43:63,'font-family':'Segoe UI Symbol, Noto Music, serif',fill:'#17263b'},clef==='bass'?'𝄢':'𝄞'));
 if(opts.meter){const [a,b]=opts.meter.split('/');s.append(sv('text',{x:55,y:48,'font-size':19,'font-weight':700,fill:'#17263b'},a),sv('text',{x:55,y:72,'font-size':19,'font-weight':700,fill:'#17263b'},b))}
 const start=opts.meter?88:70,step=(width-start-15)/Math.max(events.length,1),priorAccidentals=new Map();
 events.forEach(([notes,beats],i)=>{
 const x=start+step*(i+.5),dotted=[.75,1.5,3,6].includes(beats),dur=dotted?beats/1.5:beats;
 if(notes===null){
 if(dur>=2)s.append(sv('rect',{x:x-7,y:dur>=4?37:45,width:14,height:5,fill:'#17263b'}));
 else s.append(sv('text',{x:x-10,y:65,'font-size':32,'font-family':'Segoe UI Symbol, Noto Music, serif',fill:'#17263b'},dur===1?'𝄽':dur===.5?'𝄾':'𝄿'));
 if(dotted)s.append(sv('circle',{cx:x+12,cy:52,r:2,fill:'#17263b'}));return}
 const ns=Array.isArray(notes)?notes:[notes],ys=ns.map(yy),up=ys.reduce((a,b)=>a+b,0)/ys.length>=50;
 for(let j=0;j<ns.length;j++){const n=ns[j],y=ys[j];for(let ly=89;ly<=y+.1;ly+=13)s.append(sv('line',{x1:x-10,x2:x+10,y1:ly,y2:ly,stroke:'#17263b'}));for(let ly=11;ly>=y-.1;ly-=13)s.append(sv('line',{x1:x-10,x2:x+10,y1:ly,y2:ly,stroke:'#17263b'}));
 const acc=n.includes('#')?'♯':n.includes('b')?'♭':'',prior=priorAccidentals.get(diatonic(n));if(acc||prior)s.append(sv('text',{x:x-19,y:y+5,'font-size':17,fill:'#17263b'},acc||'♮'));priorAccidentals.set(diatonic(n),acc);
 s.append(sv('ellipse',{cx:x,cy:y,rx:dur>=4?7.5:6.6,ry:4.5,fill:dur>=2?'white':'#17263b',stroke:'#17263b','stroke-width':1.5,transform:'rotate(-15 '+x+' '+y+')'}));
 if(dotted)s.append(sv('circle',{cx:x+12,cy:y-2,r:2.2,fill:'#17263b'}));
 }
 if(dur<4){const sx=x+(up?6:-6),from=up?Math.max(...ys):Math.min(...ys),to=up?Math.min(...ys)-31:Math.max(...ys)+31;s.append(sv('line',{x1:sx,x2:sx,y1:from,y2:to,stroke:'#17263b','stroke-width':1.6}));if(dur<=.5){s.append(sv('path',{d:'M '+sx+' '+to+' q 13 '+(up?9:-9)+' 7 '+(up?20:-20),fill:'none',stroke:'#17263b','stroke-width':2.4}));if(dur<=.25)s.append(sv('path',{d:'M '+sx+' '+(to+(up?8:-8))+' q 13 '+(up?9:-9)+' 7 '+(up?20:-20),fill:'none',stroke:'#17263b','stroke-width':2.4}))}}
 });return s
}
function keyboard(q){const range=q.range||['C4','B4'],lo=midi(range[0]),hi=midi(range[1]);const wrap=node('div','piano-keyboard');wrap.setAttribute('role','group');wrap.setAttribute('aria-label','Playable piano keyboard');const whites=[],blacks=[];for(let n=lo;n<=hi;n++){const name=nameForMidi(n);if(name.includes('#'))blacks.push(n);else whites.push(n)}wrap.style.setProperty('--whites',whites.length);for(let j=0;j<whites.length;j++){const n=whites[j],b=button(noteLabel(nameForMidi(n)),'piano-key white-key',()=>pressKey(n,q));b.setAttribute('aria-label',nameForMidi(n));if(marked.includes(n))b.classList.add('played');if(hinted&&expected(q)===n)b.classList.add('hinted');wrap.append(b)}for(const n of blacks){const count=whites.filter(k=>k<n).length;if(!count||count===whites.length)continue;const b=button(noteLabel(nameForMidi(n)),'piano-key black-key',()=>pressKey(n,q));b.style.left=(count/whites.length*100)+'%';b.setAttribute('aria-label',nameForMidi(n));if(marked.includes(n))b.classList.add('played');if(hinted&&expected(q)===n)b.classList.add('hinted');wrap.append(b)}return wrap}
function expected(q){return !reviewing&&q.type==='keys'&&prefix<q.answer.length?midi(q.answer[prefix]):-1}
function markHelp(){if(!P.helped.includes(idx())){P.helped.push(idx());save()}}
function wrong(txt){markHelp();feedback=txt;playFeedback(false);render()}
function success(){P.solved.push({firstTry:!P.helped.includes(idx())});reviewing=true;hinted=false;feedback='Well done!';syncDone();playFeedback(true);save();render()}
function pressKey(n,q){if(P.demoDone&&!reviewing&&!pianoReady)return;playNote(n);if(reviewing||!P.demoDone||q.type!=='keys')return;if(n!==expected(q)){prefix=0;marked=[];wrong('Try again from the first note.');return}marked.push(n);prefix++;hinted=false;if(prefix===q.answer.length){success()}else{feedback='Good! Play the next note.';render()}}
function syncDone(){data.done=P.demoDone?[0,...[2,4,5,7,total].map((n,i)=>P.solved.length>=n?i+1:null).filter(n=>n!==null),...(P.finished?[6]:[])]:[]}
function update(){el('time').textContent=Math.floor((data.seconds||0)/60)+' min';el('bar').max=total+2;el('bar').value=(P.demoDone?1:0)+P.solved.length+(P.finished?1:0);el('percent').textContent=Math.round(el('bar').value/(total+2)*100)+'%';el('starsCompact').textContent='★ '+stars()+'/3';el('stage').textContent=P.finished?'Lesson completed':!P.demoDone?'Learn the concept':'Solved '+P.solved.length+' of '+total}
function finish(){P.finished=true;syncDone();data.attempts.push({...config,stage:5,score:score(),total,at:new Date().toISOString(),seconds:data.seconds});save();render()}
function next(){pianoHeard.clear();pianoReady=false;stopMusic();if(!P.demoDone){P.demoDone=true;syncDone();save()}else if(P.solved.length===total){finish();return}reviewing=false;prefix=0;hinted=false;marked=[];feedback='';render()}
function choiceOrder(q){const a=q.options.slice(),offset=(idx()*7+1)%a.length;return a.slice(offset).concat(a.slice(0,offset))}
function render(){stopReading();update();const content=el('content');content.replaceChildren();if(P.finished){content.append(node('h2','','Great work!'),node('div','stars','★'.repeat(stars())+'☆'.repeat(3-stars())),speech('You finished all ten exercises.'),speech('First try without hints: '+score()+' out of '+total+'.'),speech('Set 1: '+P.solved.slice(0,5).filter(x=>x.firstTry).length+'/5. Set 2: '+P.solved.slice(5).filter(x=>x.firstTry).length+'/5.'),button('Return to my lessons','primary',()=>document.querySelector('main>a').click()));return}
 const demo=!P.demoDone,q=demo?pianoDemo:current();const status=node('p','piano-feedback',feedback);status.id='feedback';status.setAttribute('role','status');
 if(!demo){const sets=node('div','piano-sets');for(let i=0;i<2;i++){const n=Math.max(0,Math.min(5,P.solved.length-i*5)),b=node('div','piano-set'+(n===5?' complete':''));b.append(node('strong','','Set '+(i+1)+(i===0?' · Practice':' · Challenge')),node('small','',n+'/5 solved'));sets.append(b)}content.append(sets)}
 content.append(node('small','',demo?'Learn and listen':'Set '+(Math.floor((reviewing?P.solved.length-1:idx())/5)+1)+' · Exercise '+((reviewing?P.solved.length-1:idx())%5+1)+' of 5'),node('h2','',demo?pianoTitle:q.heading||'Try it'),speech(q.prompt));
 const promptButton=content.querySelector('.piano-instruction .audio'), requirements=new Map([['prompt',promptButton]]), answerButtons=[];
 if(q.events&&q.notation!==false)content.append(staff(q.events,q.clef||'treble',{meter:q.meter,label:q.staffLabel}));
 if((q.audio||q.events)?.length){const b=button(demo?'▶ Play example':'▶ Hear example','secondary',()=>listen(q.audio||q.events,q.tempo||80));content.append(b)}
 if(demo){content.append(keyboard({range:q.range||['C4','B4']}),speech(q.explain),button('Start exercises','primary',next),status);return}
 if(q.type==='keys'){const keys=keyboard(q);answerButtons.push(...keys.querySelectorAll('.piano-key'));content.append(keys,node('small','',reviewing?'Sequence completed':prefix+' of '+q.answer.length+' notes entered'))}
 else {const choices=node('div','piano-choices');for(const option of choiceOrder(q)){const b=button(option,'piano-choice'+(reviewing&&option===q.answer?' correct':'')+(hinted&&option===q.answer?' hinted':''),()=>{if(reviewing||!pianoReady)return;if(option===q.answer)success();else wrong('Not quite. Try another answer.')});b.disabled=reviewing;answerButtons.push(b);const row=node('div','piano-choice-row');row.append(b);const a=button('🔊 Listen','audio',()=>{stopMusic();speak(String(option),a)});a.setAttribute('aria-label','Listen to '+option);row.append(a);requirements.set('option:'+option,a);choices.append(row)}content.append(choices)}
 const controls=node('div','piano-controls');if(reviewing){content.append(speech(q.explain));controls.append(button(P.solved.length===total?'See results':P.solved.length===5?'Start Set 2 →':'Next exercise →','primary',next))}
 else{controls.append(button('💡 Hint','secondary',()=>{markHelp();hinted=true;feedback=q.hint||'Look at the highlighted answer.';render()}));if(q.type==='keys')controls.append(button('Start notes again','secondary',()=>{prefix=0;marked=[];hinted=false;feedback='';render()}))}
 if(!reviewing){const notice=node('p','listening-status');notice.setAttribute('role','status');const refresh=()=>{pianoReady=[...requirements.keys()].every(k=>pianoHeard.has(k));answerButtons.forEach(b=>b.disabled=!pianoReady);notice.textContent=pianoReady?'✓ Listening complete. Choose your answer.':'🔊 Listen to the instructions and answer choices ('+[...requirements.keys()].filter(k=>pianoHeard.has(k)).length+'/'+requirements.size+' listened).';};for(const [k,b] of requirements){if(pianoHeard.has(k))b.textContent='✓ Listen again';b.addEventListener('lesson-audio-complete',()=>{pianoHeard.add(k);b.textContent='✓ Listen again';refresh()});b.addEventListener('lesson-audio-error',()=>{notice.textContent='Audio could not finish. Please tap Listen again.'})}refresh();content.append(notice)}
 content.append(status,controls)
}
if(P.solved.length===total&&!P.finished)reviewing=true;
syncDone();
setInterval(()=>{if(!document.hidden&&!P.finished){recordLearningSecond();if(data.seconds%5===0)save()}},1000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopMusic();stopReading();save()}});window.addEventListener('pagehide',()=>{stopMusic();save()});render();