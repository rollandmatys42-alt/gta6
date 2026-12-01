import {resolveCampaign} from "@/lib/affiliate-studio-fns";
import {createServerFn} from "@tanstack/react-start";
import {getRequest} from "@tanstack/react-start/server";
import {z} from "zod";
import {requireUser} from "@/lib/auth-middleware";
import {digestMedia,enforceCatalogRate,optionalCatalogUser} from "@/lib/media-security";
const kinds=["visit","preview","register_view","checkout_view","checkout_attempt","referral_visit"],channels=["direct","search","tiktok","instagram","youtube","facebook","reddit","discord","x","email","referral","other"];
const schema=z.object({session:z.string().uuid(),day:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),kind:z.enum(kinds),channel:z.enum(channels),analytics:z.literal(true),marketing:z.boolean().default(false),referralCode:z.string().regex(/^[A-Z0-9]{6,12}$/).optional(),campaignId:z.string().regex(/^[A-Za-z0-9_-]{8,128}$/).optional(),consentVersion:z.literal(2)});
export const trackAcquisition=createServerFn({method:"POST"}).validator(schema).handler(async({context,data})=>{
 const req=getRequest(),origin=req.headers.get("origin"),site=new URL(req.url).origin;
 if(origin&&origin!==site&&origin!=="https://gta6-creators.base44.app")return {accepted:false};
 if(req.headers.get("sec-fetch-site")==="cross-site")return {accepted:false};
 const day=new Date().toISOString().slice(0,10);if(day!==data.day)return {accepted:false};
 const user=await optionalCatalogUser(context);if(user?.role==="admin")return {accepted:false};
 const db=context.getBase44().asServiceRole.entities,key=await digestMedia("vh-acq-v2|"+day+"|"+data.session);
 let code="",campaignId="";if(data.marketing&&data.referralCode){const [p]=await db.ReferralProfile.filter({referral_code:data.referralCode,status:"active"},"-created_date",1,0);if(p&&p.user_id!==user?.id){code=p.referral_code;campaignId=await resolveCampaign(db,data.campaignId,p.user_id)}}
 if(data.kind==="referral_visit"&&!code)return {accepted:false};
 const channel=data.channel==="referral"&&!code?"direct":data.channel;
 const query={session_key:key,kind:data.kind,day};
 const prior=await db.AcquisitionEvent.filter(query,"-created_date",1,0);if(prior.length)return {accepted:true,duplicate:true};
 // Global ceiling limits storage amplification; this telemetry is deliberately non-critical.
 await enforceCatalogRate(db,"acquisition-global","analytics-ingest",600,60);
 await db.AcquisitionEvent.create({...query,channel,...(code?{referral_code:code}:{}),...(campaignId?{campaign_id:campaignId}:{}),consent_version:2});
 return {accepted:true};
});
async function readEvents(db,filter,cap=12000){let rows=[],seen=new Set(),partial=false;for(let off=0;off<cap;off+=200){const page=await db.AcquisitionEvent.filter(filter,"-created_date",200,off,["id","session_key","kind","channel","referral_code","day"]);if(!Array.isArray(page))throw Error("Analytics unavailable");let added=0;for(const r of page)if(r.id&&!seen.has(r.id)){seen.add(r.id);rows.push(r);added++}if(page.length<200)return {rows,partial};if(!added)return {rows,partial:true}}return {rows,partial:true}}
const count=(rows,kind)=>new Set(rows.filter(r=>r.kind===kind).map(r=>r.session_key)).size;
export const trafficSummary=async(db,days)=>{const end=new Date().toISOString().slice(0,10),start=new Date(Date.now()-(days-1)*86400000).toISOString().slice(0,10),{rows,partial}=await readEvents(db,{day:{$gte:start,$lte:end}});const visits=new Map(rows.filter(r=>r.kind==="visit").map(r=>[r.session_key,r])),cohort=rows.filter(r=>visits.has(r.session_key)),sources={},refs={};for(const r of visits.values())sources[r.channel]=(sources[r.channel]||0)+1;for(const r of rows.filter(r=>r.kind==="referral_visit"&&r.referral_code)){(refs[r.referral_code]||=new Set()).add(r.session_key)}return {start,end,partial,sessions:visits.size,previewSessions:count(cohort,"preview"),registerSessions:count(cohort,"register_view"),checkoutSessions:count(cohort,"checkout_view"),attemptSessions:count(cohort,"checkout_attempt"),referralSessions:count(rows,"referral_visit"),sources:Object.entries(sources).sort((a,b)=>b[1]-a[1]),referrals:Object.entries(refs).map(([code,set])=>[code,set.size]).sort((a,b)=>b[1]-a[1]).slice(0,50)}};
export const getMyReferralTraffic=createServerFn({method:"GET"}).middleware([requireUser]).handler(async({context})=>{const db=context.getBase44().asServiceRole.entities,[profile]=await db.ReferralProfile.filter({user_id:context.user.id,status:"active"},"-created_date",1,0);if(!profile)return {visits:0,partial:false};const start=new Date(Date.now()-29*86400000).toISOString().slice(0,10),{rows,partial}=await readEvents(db,{day:{$gte:start},kind:"referral_visit",referral_code:profile.referral_code},6000);const attrs=await db.PartnerAttribution.filter({referrer_user_id:context.user.id,first_paid_at:{$gte:start+"T00:00:00.000Z"}},"-first_paid_at",500,0,["referred_user_id","status"]);return {visits:count(rows,"referral_visit"),partial,firstPaid:new Set(attrs.filter(x=>x.status!=="blocked").map(x=>x.referred_user_id)).size,paidPartial:attrs.length===500};});
export const purgeOldAcquisition=createServerFn({method:"POST"}).middleware([requireUser]).handler(async({context})=>{if(context.user?.role!=="admin")throw Error("Administrator access required");const db=context.getBase44().asServiceRole.entities,cutoff=new Date(Date.now()-90*86400000).toISOString().slice(0,10);const rows=await db.AcquisitionEvent.filter({day:{$lt:cutoff}},"day",200,0,["id"]);let deleted=0;for(const r of rows){await db.AcquisitionEvent.delete(r.id);deleted++}return {deleted,more:rows.length===200}});
