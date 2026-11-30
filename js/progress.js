const ctx=window.lessonContext;let data=ctx.initial||{done:[],attempts:[],seconds:0};let pending=Promise.resolve(),resetDetected=false;
// Separate per-day, per-tab counters: retries are idempotent and teacher previews never log time.
const timeSession=ctx.preview?null:(globalThis.crypto?.randomUUID?.()||null);
const timeDays=Object.create(null),timeSent=Object.create(null);
const timeFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
function activityDate(){const p=Object.fromEntries(timeFormatter.formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day}
function recordLearningSecond(){data.seconds=(Number(data.seconds)||0)+1;if(timeSession&&!ctx.preview){const d=activityDate();timeDays[d]=Math.min(86400,(timeDays[d]||0)+1)}}
async function saveLearningTime(snapshot){if(!timeSession)return true;const days=Object.fromEntries(Object.entries(snapshot).filter(([d,n])=>n>(timeSent[d]||0)));if(!Object.keys(days).length)return true;const {error}=await ctx.db.rpc('record_learning_time',{p_unit_id:config.unit,p_session_id:timeSession,p_days:days});if(error)return false;for(const [d,n] of Object.entries(days))timeSent[d]=Math.max(timeSent[d]||0,n);return true}
function save(){
 if(ctx.preview){update();return Promise.resolve(true)}
 if(resetDetected)return Promise.resolve(false);
 data.lastAccess=new Date().toISOString();
 const payload=JSON.parse(JSON.stringify(data)),timeSnapshot={...timeDays};
 pending=pending.catch(()=>{}).then(async()=>{
  if(resetDetected)return false;
  try{
   const {error}=await ctx.db.from('progress').upsert({student_id:ctx.user,unit_id:config.unit,payload});
   if(error)throw error;
   let timeOK=false;try{timeOK=await saveLearningTime(timeSnapshot)}catch{}
   document.getElementById('saveStatus').textContent=timeOK?'Progress saved':'Lesson saved. Weekly time will retry on the next save.';return timeOK
  }catch(error){
   if(error?.message==='LESSON_PROGRESS_RESET'){
    resetDetected=true;document.getElementById('saveStatus').textContent='Your teacher reset this lesson. Starting over…';stopReading();location.reload();return false;
   }
   document.getElementById('saveStatus').textContent='Progress not saved. Keep this page open and try again.';return false
  }
 });update();return pending
}
document.querySelector('main>a').addEventListener('click',async e=>{e.preventDefault();const href=e.currentTarget.href;stopReading();if(await save())location.href=href});
