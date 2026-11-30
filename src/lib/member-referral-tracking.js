import {createServerFn} from "@tanstack/react-start";
import {requireUser} from "@/lib/auth-middleware";
export const getMemberReferralTracking=createServerFn({method:"GET"}).middleware([requireUser]).handler(async({context})=>{
 const db=context.getBase44().asServiceRole.entities,userId=context.user.id;
 const end=new Date().toISOString().slice(0,10),start=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
 const [profile]=await db.ReferralProfile.filter({user_id:userId,status:"active"},"-created_date",1,0);
 const attrs=await db.PartnerAttribution.filter({referrer_user_id:userId,first_paid_at:{$gte:start+"T00:00:00.000Z",$lte:end+"T23:59:59.999Z"}},"-first_paid_at",500,0,["referred_user_id","status"]);
 const firstPaid=new Set(attrs.filter(x=>x.status!=="blocked").map(x=>x.referred_user_id).filter(Boolean)).size;
 const rows=[],seen=new Set();let partial=false;
 if(profile){for(let offset=0;offset<6000;offset+=200){const page=await db.AcquisitionEvent.filter({referral_code:profile.referral_code,day:{$gte:start,$lte:end}},"-created_date",200,offset,["id","session_key","kind","channel","day"]);if(!Array.isArray(page))throw Error("Analytics unavailable");let added=0;for(const r of page)if(r.id&&!seen.has(r.id)){seen.add(r.id);rows.push(r);added++;}if(page.length<200)break;if(!added||offset===5800){partial=true;break;}}}
 const sessions=new Map();for(const r of rows)if(r.kind==="referral_visit"&&r.session_key&&!sessions.has(r.session_key))sessions.set(r.session_key,{channel:r.channel||"other",kinds:new Set()});
 for(const r of rows){const session=sessions.get(r.session_key);if(session)session.kinds.add(r.kind);}
 const counts={visits:0,previews:0,registrationViews:0,checkoutViews:0,checkoutAttempts:0},channels={};
 for(const {channel,kinds} of sessions.values()){const b=channels[channel]||=( {...counts,visits:0,previews:0,registrationViews:0,checkoutViews:0,checkoutAttempts:0});for(const target of [counts,b]){target.visits++;if(kinds.has("preview"))target.previews++;if(kinds.has("register_view"))target.registrationViews++;if(kinds.has("checkout_view"))target.checkoutViews++;if(kinds.has("checkout_attempt"))target.checkoutAttempts++;}}
 return {start,end,partial,firstPaid,paidPartial:attrs.length===500,...counts,channels:Object.entries(channels).map(([channel,metrics])=>({channel,...metrics})).sort((a,b)=>b.visits-a.visits)};
});
