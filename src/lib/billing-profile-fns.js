import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {secrets} from "base44:runtime";
import {requireUser} from "@/lib/auth-middleware";
const fields=["first_name","last_name","email","phone","company","line1","line2","city","state","postal_code","country"];
import {ALLOWED_BILLING_COUNTRIES as countries} from "@/lib/allowed-billing-markets";
const line=(n)=>z.string().trim().max(n);
const profileSchema=z.object({first_name:line(80).min(1),last_name:line(80).min(1),email:line(254).email(),phone:line(40).refine(s=>!s||/^[+0-9() .-]{5,40}$/.test(s),"Invalid telephone number"),company:line(160),line1:line(180).min(1),line2:line(180),city:line(100).min(1),state:line(100),postal_code:line(24),country:z.string().refine(s=>countries.includes(s),"Select a valid country")});
const dbFor=c=>c.getBase44().asServiceRole.entities;
const ownRow=async(db,user)=>await db.User.get(user.id);
const profile=(row,user)=>Object.fromEntries(fields.map(k=>[k,String(row?.["billing_"+k]|| (k==="email"?user.email:k==="country"?row?.country_code:"")||"")]));
async function stripe(path,form,key){const secret=secrets.get("STRIPE_SECRET_KEY");if(!secret)throw Error("Billing service unavailable.");const r=await fetch("https://api.stripe.com/v1/"+path,{method:form?"POST":"GET",headers:{Authorization:"Bearer "+secret,...(form?{"Content-Type":"application/x-www-form-urlencoded"}:{}),...(key?{"Idempotency-Key":key}:{})},...(form?{body:form.toString()}:{})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error("Stripe billing update unavailable.");return j;}
const validCustomer=id=>typeof id==="string"&&/^cus_[A-Za-z0-9]+$/.test(id);
const formFor=p=>{const f=new URLSearchParams({name:p.company||p.first_name+" "+p.last_name,email:p.email,phone:p.phone,"address[line1]":p.line1,"address[line2]":p.line2,"address[city]":p.city,"address[state]":p.state,"address[postal_code]":p.postal_code,"address[country]":p.country});return f;};
const linkedCustomer=(row,subs)=>subs.find(s=>validCustomer(s.stripe_customer_id))?.stripe_customer_id||(validCustomer(row?.billing_stripe_customer_id)?row.billing_stripe_customer_id:"");
export const getMyBillingProfile=createServerFn({method:"GET"}).middleware([requireUser]).handler(async({context})=>{const db=dbFor(context),user=context.user,row=await ownRow(db,user);return {profile:profile(row,user),loginEmail:user.email||"",complete:profileSchema.safeParse(profile(row,user)).success};});
export const saveMyBillingProfile=createServerFn({method:"POST"}).middleware([requireUser]).validator(profileSchema).handler(async({context,data})=>{
 const db=dbFor(context),user=context.user;await db.User.update(user.id,Object.fromEntries(fields.map(k=>["billing_"+k,data[k]])));
 const row=await ownRow(db,user),subs=await db.UserSubscription.filter({user_id:user.id},"-created_date",50,0),id=linkedCustomer(row,subs);let stripeSync=id?"pending":"not_linked";
 if(id)try{await stripe("customers/"+encodeURIComponent(id),formFor(data));stripeSync="synced";}catch{}
 return {profile:profile(row,user),loginEmail:user.email||"",complete:true,stripeSync};
});
function safeInvoiceUrl(value){try{const u=new URL(value);return u.protocol==="https:"&&(u.hostname==="stripe.com"||u.hostname.endsWith(".stripe.com"))?u.href:"";}catch{return "";}}
export const getMyBillingInvoices=createServerFn({method:"GET"}).middleware([requireUser]).handler(async({context})=>{const db=dbFor(context),rows=await db.PaymentLedgerEntry.filter({user_id:context.user.id,status:{$in:["paid","refunded","disputed"]}},"-paid_at",100,0);return rows.filter(x=>x.stripe_invoice_id&&(safeInvoiceUrl(x.invoice_pdf_url)||safeInvoiceUrl(x.hosted_invoice_url))).map(x=>({id:x.id,date:x.paid_at||x.created_date,currency:x.currency,amount:x.amount_paid_cents,status:x.status,pdf:safeInvoiceUrl(x.invoice_pdf_url),url:safeInvoiceUrl(x.hosted_invoice_url)}));});
