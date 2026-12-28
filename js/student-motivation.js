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
 function tile(icon,label,value,detail){const t=element('div','motivation-tile');const i=element('span','motivation-icon',icon);i.setAttribute('aria-hidden','true');t.append(i,element('small','',label),element('strong','',value),element('span','motivation-detail',detail));grid.append(t)}
 tile('🏆','Lessons completed',String(finished),finished===1?'1 lesson completed':'Great work! Keep going.');
 tile('📚','In progress',String(started.length),'Every small step counts.');
 tile('⏱','Total lesson time',wtDuration(lifetime),'Time saved in your lesson progress.');
 section.append(grid);
 const path=element('div','motivation-path');path.append(element('h3','','Your next step'));
 if(next){const m=modules.find(x=>x.id===next.module_id);const route=element('div','motivation-route');for(const [label,icon] of [['My dashboard','🏠'],[m?.name||'Learning module',(moduleThemes[next.module_id]||['default','📘'])[1]],[next.title,'🎯']]){const step=element('div','motivation-step');const i=element('span','',icon);i.setAttribute('aria-hidden','true');step.append(i,element('span','',label));route.append(step)}path.append(route);const a=element('a','plan-start',hasProgress(rec(next))?'Continue this lesson →':'Start this lesson →');a.href=next.path;path.append(a)}else path.append(element('p','plan-celebrate',list.length?'🎉 You finished your assigned lessons!':'Your next lesson will appear here when assigned.'));
 section.append(path);
 const weekly=element('div','motivation-week');weekly.append(element('h3','','This week’s learning'));
 const status=element('div','motivation-week-content');status.setAttribute('aria-live','polite');status.append(element('p','plan-note','Loading your learning time…'));weekly.append(status);section.append(weekly);
 host.prepend(section);
 const start=wtMonday(wtDate(new Date()));
 (async()=>{try{const report=await query(db.rpc('student_weekly_learning_time',{p_week_start:start}));if(!section.isConnected)return;const a=wtAggregate(report);status.replaceChildren();const top=element('div','motivation-week-summary');top.append(element('strong','',wtDuration(a.total)+' this week'),element('span','',a.active+' learning '+(a.active===1?'day':'days')+' so far'));status.append(top);const chart=element('div','motivation-chart');const max=Math.max(1,...a.days.map(d=>d.seconds));for(const d of a.days){const day=element('div','motivation-day');const track=element('div','motivation-track');const fill=element('div','motivation-fill');fill.style.height=(d.seconds?Math.max(4,d.seconds/max*100):0)+'%';track.append(fill);const future=d.date>report.today,untracked=d.date<report.tracking_started;const value=future?'—':untracked?'Not tracked':wtDuration(d.seconds);day.setAttribute('aria-label',wtLabel(d.date,{weekday:'long'})+': '+value);day.append(element('span','motivation-day-value',value),track,element('span','',wtLabel(d.date,{weekday:'short'})));chart.append(day)}status.append(chart,element('p','plan-note',a.total?'Every minute of practice helps you grow!':'Ready for your first learning moment this week?'));}catch{if(section.isConnected)status.replaceChildren(element('p','plan-note','Weekly trends are not available yet. Your saved lesson time is shown above.'));}})();
}