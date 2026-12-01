import {createServerFn} from "@tanstack/react-start";
import {secrets} from "base44:runtime";
import {requireUser} from "@/lib/auth-middleware";
const root="https://gta6-creators.base44.app/api/stripe/webhook";
const needed=["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.expired","customer.subscription.updated","customer.subscription.deleted","invoice.paid","invoice.payment_failed","charge.refunded"];
async function read(path,test=false){
 const key=secrets.get(test?"STRIPE_TEST_SECRET_KEY":"STRIPE_SECRET_KEY")||"";
 if(!(test?/^(sk|rk)_test_/:/^(sk|rk)_live_/).test(key))throw Error("Credentials unavailable");
 const r=await fetch("https://api.stripe.com/v1/"+path,{headers:{Authorization:"Bearer "+key},cache:"no-store"});
 if(!r.ok)throw Error("Stripe read unavailable");
 return r.json();
}
async function list(path,test=false){
 const rows=[];let cursor="";
 for(let i=0;i<10;i++){
  const p=await read(path+(path.includes("?")?"&":"?")+"limit=100"+(cursor?"&starting_after="+encodeURIComponent(cursor):""),test);
  if(!Array.isArray(p.data))throw Error("Invalid list");
  rows.push(...p.data);if(!p.has_more)return rows;
  if(!p.data.length)break;cursor=p.data.at(-1).id;
 }
 throw Error("Incomplete list");
}
const safe=async(fn)=>{try{return {readable:true,...await fn()};}catch{return {readable:false};}};
export const getStripeLaunchReadiness=createServerFn({method:"POST"}).middleware([requireUser]).handler(async({context})=>{
 if(context.user?.role!=="admin")throw Error("Access denied.");
 const [merchant,tax,registrations,webhook,portal,sandbox]=await Promise.all([
 safe(async()=>{const a=await read("account");return {chargesEnabled:a.charges_enabled===true,payoutsEnabled:a.payouts_enabled===true,detailsSubmitted:a.details_submitted===true,country:a.country||"",requirementsDue:Array.isArray(a.requirements?.currently_due)?a.requirements.currently_due.length:null};}),
 safe(async()=>{const t=await read("tax/settings");return {active:t.status==="active",country:t.head_office?.address?.country||"",code:t.defaults?.tax_code||"",live:t.livemode===true};}),
 safe(async()=>{const a=await list("tax/registrations?status=active");return {regions:a.filter(x=>x.livemode===true&&x.status==="active").map(x=>({country:x.country,state:x.country_options?.[String(x.country).toLowerCase()]?.state||"",type:x.country_options?.[String(x.country).toLowerCase()]?.type||""}))};}),
 safe(async()=>{const a=await list("webhook_endpoints");const w=a.find(x=>x.url===root&&x.status==="enabled"&&x.livemode===true);return {found:!!w,missing:w?needed.filter(n=>!(w.enabled_events||[]).includes("*")&&!(w.enabled_events||[]).includes(n)):needed,version:w?.api_version||""};}),
 safe(async()=>{const a=await list("billing_portal/configurations?active=true");const p=a.find(x=>x.is_default&&x.livemode===true);return {found:!!p,invoices:p?.features?.invoice_history?.enabled===true,paymentMethods:p?.features?.payment_method_update?.enabled===true,cancel:p?.features?.subscription_cancel?.enabled===true,cancelMode:p?.features?.subscription_cancel?.mode||"",changePlan:p?.features?.subscription_update?.enabled===true};}),
 safe(async()=>{const sessions=await list("checkout/sessions?status=complete",true);const c=sessions.filter(x=>x.livemode===false&&x.metadata?.vicehub_admin_test==="true"&&x.payment_status==="paid"&&x.mode==="subscription").sort((a,b)=>b.created-a.created)[0];if(!c)return {found:false};const sid=typeof c.subscription==="string"?c.subscription:c.subscription?.id;if(!sid)return {found:true,paid:true,subscription:false};const sub=await read("subscriptions/"+encodeURIComponent(sid),true);const iid=typeof sub.latest_invoice==="string"?sub.latest_invoice:sub.latest_invoice?.id;const invoice=iid?await read("invoices/"+encodeURIComponent(iid),true):null;return {found:true,paid:true,subscription:sub.livemode===false&&sub.status==="active",invoice:invoice?.livemode===false&&invoice?.status==="paid",pdf:!!invoice?.invoice_pdf,amount:c.amount_total,currency:c.currency,date:c.created};})
 ]);
 return {merchant,tax,registrations,webhook,portal,sandbox,checkedAt:new Date().toISOString(),checkoutAuthorized:secrets.get("STRIPE_TAX_ENABLED")==="true"};
});
