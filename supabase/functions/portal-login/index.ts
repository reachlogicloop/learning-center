import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const reply=(status:number, data:unknown)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply(405,{error:"Method not allowed"});
 try {
  const body=await req.json(); const role=body?.role, password=body?.password;
  const loginName=typeof body?.loginName==="string"?body.loginName.trim().toLowerCase():"";
  if(loginName&&(role!=="student"||!/^[a-z0-9][a-z0-9_-]{2,39}$/.test(loginName)))return reply(400,{error:"Invalid sign-in"});
  if(!["student","teacher"].includes(role)||typeof password!=="string"||password.length<1||password.length>256)return reply(400,{error:"Invalid sign-in"});
  const url=Deno.env.get("SUPABASE_URL")!, opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
  const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,opts);
  if(!loginName){
  const allowed=await admin.rpc("consume_portal_login_attempt",{p_role:role});
  if(allowed.error)return reply(503,{error:"Sign-in temporarily unavailable"});
  if(!allowed.data)return reply(429,{error:"Too many attempts. Try again in five minutes."});
  }
  let lookup=admin.from("profiles").select("id").eq("role",role).eq("active",true);
  lookup=loginName?lookup.eq("login_name",loginName):lookup.is("login_name",null);
  const p=await lookup.limit(2);
  if(p.error||p.data?.length!==1)return reply(401,{error:"Unable to sign in"});
  if(loginName){const allowed=await admin.rpc("consume_student_login_attempt",{p_student_id:p.data[0].id});if(allowed.error)return reply(503,{error:"Sign-in temporarily unavailable"});if(!allowed.data)return reply(429,{error:"Too many attempts. Try again in five minutes."});}
  const user=await admin.auth.admin.getUserById(p.data[0].id);
  if(user.error||!user.data.user?.email)return reply(401,{error:"Unable to sign in"});
  const client=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,opts);
  const {data,error}=await client.auth.signInWithPassword({email:user.data.user.email,password});
  if(error||!data.session||data.user?.id!==p.data[0].id)return reply(401,{error:"Unable to sign in"});
  return reply(200,{access_token:data.session.access_token,refresh_token:data.session.refresh_token});
 } catch {return reply(400,{error:"Unable to sign in"});}
});