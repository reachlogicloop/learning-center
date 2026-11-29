const ctx=window.lessonContext;let data=ctx.initial||{done:[],attempts:[],seconds:0};let pending=Promise.resolve(),resetDetected=false;
function save(){
 if(ctx.preview){update();return Promise.resolve(true)}
 if(resetDetected)return Promise.resolve(false);
 data.lastAccess=new Date().toISOString();
 const payload=JSON.parse(JSON.stringify(data));
 pending=pending.catch(()=>{}).then(async()=>{
  if(resetDetected)return false;
  try{
   const {error}=await ctx.db.from('progress').upsert({student_id:ctx.user,unit_id:config.unit,payload});
   if(error)throw error;
   document.getElementById('saveStatus').textContent='Progress saved';return true
  }catch(error){
   if(error?.message==='LESSON_PROGRESS_RESET'){
    resetDetected=true;document.getElementById('saveStatus').textContent='Your teacher reset this lesson. Starting over…';stopReading();location.reload();return false;
   }
   document.getElementById('saveStatus').textContent='Progress not saved. Keep this page open and try again.';return false
  }
 });update();return pending
}
document.querySelector('main>a').addEventListener('click',async e=>{e.preventDefault();const href=e.currentTarget.href;stopReading();if(await save())location.href=href});
