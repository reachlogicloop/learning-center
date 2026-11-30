'use strict';
const R=globalThis.ChessPuzzleRules, glyph={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟︎','.':''};
const pieceName={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
const el=id=>document.getElementById(id);
const total=chessPuzzles.length,setSize=5;
const C=data.chess||(data.chess={demoDone:false,solved:[],helped:[],finished:false});
const extended=!!C.finished&&C.solved.length<total;
C.total=total;
if(extended){C.finished=false;data.done=[0,1,2,3];}
function syncDone(){data.done=C.demoDone?[0,...[2,4,5,7,total].map((n,i)=>C.solved.length>=n?i+1:null).filter(n=>n!==null),...(C.finished?[6]:[])]:[]}
syncDone();
function setNumber(i){return Math.floor(i/setSize)+1}
function setName(i){return 'Set '+setNumber(i)+' · '+(i<setSize?'Warm-up':'Challenge')}
function puzzleLabel(i){return setName(i)+' · Puzzle '+(i%setSize+1)+' of '+setSize}
let selected=-1,hinted=false,demoShown=false,promotion=null,feedback='';
const puzzleIndex=()=>C.solved.length<chessPuzzles.length?C.solved.length:chessPuzzles.length-1;
let viewingSolved=false, phase=null, finalBoard=null, demoBoard=null;
function activePuzzle(){return !C.demoDone?chessDemo:chessPuzzles[viewingSolved?Math.max(0,C.solved.length-1):puzzleIndex()]}
function startPosition(){return R.parse(activePuzzle().fen)}
function findMove(s,k){return R.legal(s).find(m=>R.key(m)===k)}
function solvedPosition(){const p=activePuzzle(),s=startPosition();if(!p.branches)return R.apply(s,findMove(s,p.answer));const n=R.apply(s,findMove(s,p.answer)),branch=p.branches[0],r=R.apply(n,findMove(n,branch.reply));return R.apply(r,findMove(r,branch.mates[0]))}
function targetMove(){return phase?phase.branch.mates[0]:activePuzzle().answer}
function boardPosition(){return phase?phase.board:startPosition()}
function task(p){return p.prompt||'Select a white piece, then a square. Find a move that leaves Black in check with no legal escape.'}
function goal(p){return p.heading||'White to move — checkmate in one'}
function score(){return C.solved.filter(x=>x.firstTry).length}
function stars(){return Math.ceil(score()/total*3)}
function markHelp(){if(!C.demoDone||C.finished||viewingSolved)return;const i=puzzleIndex();if(!C.helped.includes(i)){C.helped.push(i);save()}}
function update(){el('time').textContent=Math.floor((data.seconds||0)/60)+' min';el('bar').max=total+2;el('bar').value=(C.demoDone?1:0)+C.solved.length+(C.finished?1:0);el('percent').textContent=Math.round(el('bar').value/(total+2)*100)+'%';el('starsCompact').textContent='★ '+stars()+'/3';el('stage').textContent=C.finished?'Lesson completed':!C.demoDone?'Learn and watch':'Solved '+C.solved.length+' of '+total+' puzzles'}
function node(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
function button(text,cls,fn){const b=node('button',cls,text);b.type='button';b.onclick=fn;return b}
function speakButton(text){const b=button('🔊 Listen','audio',()=>speak(text,b));return b}
function spoken(text){const p=node('p','chess-instruction',text+' ');p.append(speakButton(text));return p}
function board(s,locked){const b=node('div','chess-board');b.setAttribute('role','group');b.setAttribute('aria-label','Chess position, White at bottom');const moves=locked?[]:R.legal(s);const targets=moves.filter(m=>m[0]===selected).map(m=>m[1]);const ans=R.index(targetMove().slice(0,2));for(let j=0;j<64;j++){const i=(j>>3)*16+(j&7),p=s.b[i],coord=R.sq(i);const cell=button('', 'square '+(((j>>3)+(j&7))%2?'dark':'light'),()=>choose(i));cell.dataset.square=coord;cell.setAttribute('aria-label',coord+', '+(p==='.'?'empty':(R.side(p)===1?'White ':'Black ')+pieceName[p.toLowerCase()]));cell.setAttribute('aria-pressed',String(selected===i));cell.disabled=locked;const piece=node('span','piece '+(R.side(p)===1?'white-piece':'black-piece'),glyph[p]);piece.setAttribute('aria-hidden','true');cell.append(piece);if(selected===i||(!locked&&hinted&&i===ans))cell.classList.add('selected');if(targets.includes(i))cell.classList.add('target');if((j&7)===0)cell.append(node('span','rank',coord[1]));if(j>>3===7)cell.append(node('span','file',coord[0]));b.append(cell)}return b}
function choose(i){if(!C.demoDone||viewingSolved||C.finished||promotion)return;const s=boardPosition();if(R.side(s.b[i])===s.t){selected=selected===i?-1:i;feedback='';render(i);return}const moves=R.legal(s).filter(m=>m[0]===selected&&m[1]===i);if(moves.length>1){promotion=moves;render();return}if(moves.length===1)tryMove(moves[0]);else{feedback='Choose one of the highlighted squares.';render(i)}}
function tryMove(m){
 const p=activePuzzle(),s=boardPosition(),n=R.apply(s,m),key=R.key(m);promotion=null;selected=-1;hinted=false;
 if(p.branches&&!phase&&key===p.answer){const branch=p.branches[p.replyIndex||0];const reply=findMove(n,branch.reply);if(!reply)throw Error('Invalid puzzle reply');phase={board:R.apply(n,reply),branch};feedback='Good first move! Black has replied. Now find checkmate.';playFeedback(true);render();return}
 const correct=phase?R.mate(n)&&phase.branch.mates.includes(key):p.kind&&p.kind!=='mate'?key===p.answer:R.mate(n);
 if(correct){const i=puzzleIndex();C.solved.push({move:p.answer,firstTry:!C.helped.includes(i)});syncDone();finalBoard=n;phase=null;viewingSolved=true;feedback=p.branches||!p.kind||p.kind==='mate'?'Checkmate! Well done.':'Correct! Well done.';playFeedback(true);save();render()}else{markHelp();feedback=phase?'Not checkmate yet. Try again.':p.branches?'That move does not force mate in two. Try again.':p.kind&&p.kind!=='mate'?'Not quite. Look at the task and try another move.':R.checked(n)?'That is check, but Black can still escape. Try again.':'Not checkmate yet. Try another move.';playFeedback(false);render()}
}
function finish(){if(C.solved.length!==chessPuzzles.length)return;C.finished=true;syncDone();data.attempts.push({...config,stage:5,score:score(),total:total,at:new Date().toISOString(),seconds:data.seconds});viewingSolved=false;save();render()}
function next(){if(!C.demoDone){C.demoDone=true;syncDone();save()}else if(C.solved.length===chessPuzzles.length){finish();return}viewingSolved=false;phase=null;finalBoard=null;selected=-1;hinted=false;feedback='';render()}
function render(focusSquare){stopReading();update();const content=el('content');content.replaceChildren();if(C.finished){content.append(node('h2','', 'Great work!'),node('div','stars','★'.repeat(stars())+'☆'.repeat(3-stars())),spoken('You solved all '+total+' chess puzzles.'),spoken('Set 1: '+C.solved.slice(0,setSize).filter(x=>x.firstTry).length+' of 5 on the first try. Set 2: '+C.solved.slice(setSize).filter(x=>x.firstTry).length+' of 5 on the first try.'),spoken('First try without a hint: '+score()+' out of '+total+'.'),button('Return to my lessons','primary',()=>document.querySelector('main>a').click()));return}const demo=!C.demoDone,p=activePuzzle(),solved=demo?demoShown:viewingSolved;content.append(node('small','',demo?'Demonstration':puzzleLabel(viewingSolved?C.solved.length-1:puzzleIndex())),node('h2','',demo?(p.heading||'What is checkmate?'):goal(p)),spoken(demo?(p.prompt||'Checkmate means the king is in check and has no legal escape. Watch the queen give checkmate.'):solved?(p.kind&&p.kind!=='mate'&&!p.branches?'Correct move!': 'Checkmate! Black cannot escape.'):phase?'Black has replied. Find checkmate in one move.':task(p)),board(solved?(finalBoard||solvedPosition()):boardPosition(),demo||solved));
 const controls=node('div','chess-controls');if(demo){if(!demoShown)controls.append(button(p.kind&&p.kind!=='mate'?'Show solution':'Show checkmate','primary',()=>{demoShown=true;render()}));else{content.append(spoken(p.tip));controls.append(button('Watch again','secondary',()=>{demoShown=false;render()}),button('Start puzzles','primary',next))}}else if(solved){content.append(spoken(p.tip));controls.append(button(C.solved.length===total?'See results':C.solved.length===setSize?'Start Set 2 →':'Next puzzle →','primary',next))}else{controls.append(button('💡 Hint','secondary',()=>{markHelp();hinted=true;selected=-1;feedback='Tap the highlighted piece, then choose its destination.';render()}),button('Clear selection','secondary',()=>{selected=-1;hinted=false;feedback='';render()}));if(promotion){const choice=node('div','chess-controls');for(const m of promotion)choice.append(button(pieceName[m[2]],'secondary',()=>tryMove(m)));choice.append(button('Cancel','secondary',()=>{promotion=null;render()}));content.append(choice)}}if(feedback){const f=node('p','chess-feedback'+(solved?' correct':''),feedback+' ');f.setAttribute('role','status');f.append(speakButton(feedback));content.append(f)}if(!demo&&!C.finished){const sets=node('div','chess-set-progress');for(let i=0;i<2;i++){const n=Math.max(0,Math.min(setSize,C.solved.length-i*setSize));const box=node('div','chess-set'+(n===setSize?' set-complete':''));box.append(node('strong','', 'Set '+(i+1)+' · '+(i===0?'Warm-up':'Challenge')),node('small','',n+' / '+setSize+' solved'));sets.append(box)}content.prepend(sets)}content.append(controls);if(focusSquare!==undefined)content.querySelector('[data-square="'+R.sq(focusSquare)+'"]')?.focus()}
if(C.demoDone&&C.solved.length===total&&!C.finished)viewingSolved=true;if(extended)feedback='Set 1 is already complete. Continue with Set 2!';
setInterval(()=>{if(!document.hidden&&!C.finished){recordLearningSecond();if(data.seconds%5===0)save()}},1000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopReading();save()}});window.addEventListener('pagehide',save);render();
