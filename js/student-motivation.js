'use strict';
function studentMotivation(host,p,modules,units,assignments,records,plan){
 const assigned=new Set(assignments.filter(a=>a.student_id===p.id).map(a=>a.unit_id));
 const list=units.filter(u=>assigned.has(u.id)&&allowedUnit(u));
 const rec=u=>records.get(p.id+':'+u.id);
 const finished=list.filter(u=>completed(rec(u))).length;
 const started=list.filter(u=>!completed(rec(u))&&hasProgress(rec(u))).sort((a,b)=>String(rec(b)?.payload?.lastAccess||'').localeCompare(String(rec(a)?.payload?.lastAccess||'')));
 const today=(plan?.today||[]).map(x=>list.find(u=>u.id===x.unit_id)).filter(Boolean);
 const pending=(plan?.pending||[]).map(x=>list.find(u=>u.id===x.unit_id)).filter(u=>u&&!completed(rec(u)));
 const next=today.find(u=>!completed(rec(u))&&hasProgress(rec(u)))||today.find(u=>!completed(rec(u)))||pending[0]||started[0]||(!plan?.configured?list.find(u=>!completed(rec(u))):null);
 const lifetime=[...records.values()].filter(r=>r.student_id===p.id).reduce((s,r)=>s+Math.max(0,Number(r.payload?.seconds)||0),0);
 const section=element('section','student-motivation panel');section.setAttribute('aria-label','My learning progress');
 section.append(element('h2','','Look how much you’ve grown! 🌟'));
 const grid=element('div','motivation-grid');
 function tile(icon,label,value,detail){const t=element('div','motivation-tile');const i=element('span','motivation-icon',icon);i.setAttribute('aria-hidden','true');t.append(i,element('small','',label),element('strong','',value));const d=element('span','motivation-detail',detail);t.append(d);grid.append(t);return d}
 tile('🏆','Lessons completed',String(finished),finished===1?'1 lesson completed':'Great work! Keep going.');
 tile('📚','In progress',String(started.length),'Every small step counts.');
 const weekly=tile('⏱','Total learning time',wtDuration(lifetime),'This week: …');weekly.setAttribute('aria-live','polite');
 section.append(grid);
 const path=element('div','motivation-path');path.append(element('h3','','Your next step'));
 if(next){const m=modules.find(x=>x.id===next.module_id);const route=element('div','motivation-route');for(const [label,icon] of [['My dashboard','🏠'],[m?.name||'Learning module',(moduleThemes[next.module_id]||['default','📘'])[1]],[next.title,'🎯']]){const step=element('div','motivation-step');const i=element('span','',icon);i.setAttribute('aria-hidden','true');step.append(i,element('span','',label));route.append(step)}path.append(route);const a=element('a','plan-start',hasProgress(rec(next))?'Continue this lesson →':'Start this lesson →');a.href=next.path;path.append(a)}else path.append(element('p','plan-celebrate',list.length?'🎉 You finished your assigned lessons!':'Your next lesson will appear here when assigned.'));
 section.append(path);
 host.prepend(section);
 const start=wtMonday(wtDate(new Date()));
 (async()=>{try{const report=await query(db.rpc('student_weekly_learning_time',{p_week_start:start}));if(!section.isConnected)return;const a=wtAggregate(report);weekly.textContent='This week: '+wtDuration(a.total)+' · '+a.active+' learning '+(a.active===1?'day':'days');}catch{if(section.isConnected)weekly.textContent='This week: unavailable';}})();
}
