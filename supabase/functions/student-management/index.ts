import {createClient} from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const validPassword=(v:unknown):v is string=>typeof v==="string"&&v.length>=8&&v.length<=128;
const validName=(v:unknown):v is string=>typeof v==="string"&&v.trim().length>=1&&v.trim().length<=100;
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply(405,{error:"Method not allowed"});
 try{
 const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];if(!token)return reply(401,{error:"Teacher login required"});
 const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const auth=await admin.auth.getUser(token);if(auth.error||!auth.data.user)return reply(401,{error:"Teacher login required"});
 const teacher=await admin.from("profiles").select("role,active").eq("id",auth.data.user.id).maybeSingle();if(teacher.error||teacher.data?.role!=="teacher"||!teacher.data.active)return reply(403,{error:"Teacher login required"});
 const b=await req.json();
 if(b.action==="create"){
  const loginName=typeof b.loginName==="string"?b.loginName.trim().toLowerCase():"";
  if(!validName(b.name)||!/^[a-z0-9][a-z0-9_-]{2,39}$/.test(loginName)||!validPassword(b.password))return reply(400,{error:"Enter a name, unique login ID (3–40 letters, numbers, dashes or underscores), and password (8–128 characters)."});
  const exists=await admin.from("profiles").select("id").eq("login_name",loginName).maybeSingle();if(exists.error)return reply(503,{error:"Account lookup unavailable"});if(exists.data)return reply(409,{error:"Login ID already in use"});
  const created=await admin.auth.admin.createUser({email:crypto.randomUUID()+"@students.learning-center.invalid",password:b.password,email_confirm:true});
  if(created.error||!created.data.user)return reply(400,{error:"Unable to create account. Check password requirements."});
  const id=created.data.user.id;
  const saved=await admin.from("profiles").insert({id,name:b.name.trim(),role:"student",login_name:loginName,active:true});
  if(saved.error){await admin.auth.admin.deleteUser(id);return reply(saved.error.code==="23505"?409:503,{error:"Unable to register student; login ID may already exist."})}
  return reply(201,{ok:true,id});
 }
 if(typeof b.studentId!=="string"||!/^[0-9a-f-]{36}$/i.test(b.studentId))return reply(400,{error:"Invalid student"});
 const target=await admin.from("profiles").select("id,role,active").eq("id",b.studentId).eq("role","student").maybeSingle();
 if(target.error||!target.data)return reply(404,{error:"Student not found"});
 const id=target.data.id;
 if(b.action==="rename"){
  if(!validName(b.name))return reply(400,{error:"Enter a valid name"});
  const r=await admin.from("profiles").update({name:b.name.trim()}).eq("id",id).eq("role","student");if(r.error)return reply(503,{error:"Unable to rename student"});
 }else if(b.action==="resetPassword"){
  if(!validPassword(b.password))return reply(400,{error:"Password must contain 8–128 characters"});
  const r=await admin.auth.admin.updateUserById(id,{password:b.password});if(r.error)return reply(400,{error:"Unable to reset password"});
 }else if(b.action==="setActive"){
  if(typeof b.active!=="boolean")return reply(400,{error:"Invalid activity status"});
  // The database active flag is enforced by restrictive RLS and student RPC checks.
  if(b.active){const r=await admin.auth.admin.updateUserById(id,{ban_duration:"none"});if(r.error)return reply(503,{error:"Unable to reactivate account"});}
  const r=await admin.from("profiles").update({active:b.active}).eq("id",id).eq("role","student");if(r.error)return reply(503,{error:"Unable to change account status"});
  if(!b.active){const ban=await admin.auth.admin.updateUserById(id,{ban_duration:"876000h"});if(ban.error)return reply(200,{ok:true,warning:"Learning Center access blocked; Auth ban could not be set."});}
 }else{return reply(400,{error:"Unknown action"})}
 return reply(200,{ok:true});
 }catch{return reply(400,{error:"Unable to manage student"})}
});