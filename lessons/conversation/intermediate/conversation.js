const by=id=>document.getElementById(id), log=by('log'), panel=by('panel');
const state=data.dialogue??={answers:[],misses:[]};
const count=()=>state.answers.length;
function update(){
 by('time').textContent=Math.floor(data.seconds/60)+' min';
 by('meter').value=count();
 if(!document.querySelector('.feedback .next'))by('turn').textContent=count()===8?'Complete':'Turn '+(count()+1)+' of 8';
}
function node(parent,tag,txt,cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=txt;parent.append(e);return e
}
function listen(parent,txt,label,done){
 const b=node(parent,'button','▶ Listen','audio');
 b.setAttribute('aria-label','Listen to '+label);
 b.onclick=()=>{if(!window.speechSynthesis){by('notice').textContent='Speech unavailable. Enable speech in your browser and try again.';return} speak(txt,b)};
 b.addEventListener('lesson-audio-complete',()=>{b.textContent='✓ Replay';b.classList.add('heard');done?.()});
 b.addEventListener('lesson-audio-error',()=>by('notice').textContent='Audio stopped. Tap Listen to try again.');
 return b
}
function line(who,txt,mine,done){
 const row=node(log,'div','',mine?'mine':'friend');node(row,'small',who);
 const p=node(row,'p',txt);listen(p,txt,who+' saying '+txt,done)
}
function render(){
 stopReading();log.replaceChildren();panel.replaceChildren();update();
 const i=count(),heard=new Set(),buttons=[];
 let locked=false;
 state.answers.forEach((id,j)=>{line(person,turns[j][0],false);line('You',turns[j][2+2*id],true)});
 if(i===8){
 const a=data.attempts.filter(x=>x.stage===5).at(-1);
 node(panel,'h2','Conversation complete');
 node(panel,'strong','★'.repeat(Math.ceil(a.score/8*3))+'☆'.repeat(3-Math.ceil(a.score/8*3))+' · '+a.score+'/8 on the first try');
 node(panel,'p','You finished all eight turns. '+takeaway);
 node(panel,'p','Scroll through the conversation to review your replies.');
 const retry=node(panel,'button','Practice again','next');
 retry.onclick=()=>{state.answers=[];state.misses=[];render();save()};
 log.scrollTop=log.scrollHeight;return
 }
 const t=turns[i];
 function heardOne(k){
 if(locked)return;
 heard.add(k);by('notice').textContent=heard.size===5?'Choose a reply that fits the goal.':heard.size+' of 5 heard · Listen to the message and all four replies.';
 if(heard.size===5)buttons.forEach(b=>b.disabled=false)
 }
 line(person,t[0],false,()=>heardOne(4));log.scrollTop=log.scrollHeight;
 node(panel,'h2',t[1]);const hint=node(panel,'div','Listen to the message and all four replies.','hint');hint.id='notice';hint.setAttribute('role','status');
 const order=[0,1,2,3];for(let j=3;j>0;j--){const k=Math.floor(Math.random()*(j+1));[order[j],order[k]]=[order[k],order[j]]}
 const options=node(panel,'div','','options'),feedback=node(panel,'div','','feedback');feedback.setAttribute('aria-live','polite');
 for(const id of order){
 const txt=t[2+id*2],row=node(options,'div','','choice'),b=node(row,'button',txt,'reply');buttons.push(b);b.disabled=true;
 listen(row,txt,'reply '+(buttons.length),()=>heardOne(id));
 b.onclick=()=>{
 if(locked||heard.size!==5)return;
 const ok=id<2;stopReading();playFeedback(ok);feedback.replaceChildren();
 buttons.forEach(x=>x.classList.remove('miss'));b.classList.add(ok?'good':'miss');
 const msg=(ok?'Good choice. ':'Try again. ')+t[3+id*2];
 listen(node(feedback,'p',msg),msg,'feedback');
 if(!ok){state.misses[i]=true;save();feedback.scrollIntoView({block:'nearest'});return}
 locked=true;buttons.forEach(x=>x.disabled=true);hint.textContent='Reply chosen';state.answers.push(id);
 if(count()===8){
 const score=8-state.misses.filter(Boolean).length;
 data.attempts.push({...config,stage:5,score,total:8,seconds:data.seconds,at:new Date().toISOString()});
 data.done=[0,1,2,3,4,5,6]
 }
 const advance=node(feedback,'button',i===7?'See results':'Next turn →','next');
 by('turn').textContent='Turn '+(i+1)+' of 8';advance.onclick=()=>{render();window.scrollTo(0,0)};save();by('turn').textContent='Turn '+(i+1)+' of 8';advance.scrollIntoView({block:'nearest'})
 }
 }
}
setInterval(()=>{if(!document.hidden){recordLearningSecond();if(data.seconds%5===0)save()}},1000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopReading();save()}});
window.addEventListener('pagehide',save);render();requestAnimationFrame(()=>log.scrollTop=log.scrollHeight);