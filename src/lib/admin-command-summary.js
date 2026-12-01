import {createServerFn} from "@tanstack/react-start";
import {requireUser} from "@/lib/auth-middleware";
async function scan(entity,query,fields,limit=5000){
 const rows=[],ids=new Set();for(let offset=0;offset<limit;offset+=200){const p=await entity.filter(query,"-created_date",Math.min(200,limit-offset),offset,fields);if(!Array.isArray(p))throw Error("Source unavailable");let added=0;for(const row of p){if(!row?.id||ids.has(row.id))continue;ids.add(row.id);rows.push(row);added++;}if(p.length<Math.min(200,limit-offset))return {rows,partial:false};if(!added)return {rows,partial:true};}return {rows,partial:true};
}
export const getAdminCommandSummary=createServerFn({method:"GET"}).middleware([requireUser]).handler(async({context})=>{
 if(context.user?.role!=="admin")throw Object.assign(Error("Administrator access required."),{status:403});
 const db=context.getBase44().asServiceRole.entities,now=new Date(),month=now.toISOString().slice(0,7);
 const specs=[
 ["users",()=>scan(db.User,{},["id","role"])],
 ["subscriptions",()=>scan(db.UserSubscription,{status:"active",tier_code:{$in:["starter","pro","premium"]}},["id","user_id","tier_code","currency","current_monthly_price_cents"])],
 ["payments",()=>scan(db.PaymentLedgerEntry,{status:{$in:["paid","refunded"]}},["id","currency","amount_paid_cents","refund_amount_cents","paid_at","created_date"])],
 ["support",()=>scan(db.SupportTicket,{status:{$in:["open","in_progress","waiting_customer"]}},["id"],2000)],
 ["reports",()=>scan(db.ContentReport,{status:"open"},["id"],2000)],
 ["articles",()=>scan(db.NewsArticle,{status:"published"},["id","locale"],2000)]
 ];
 const result=await Promise.allSettled(specs.map(([,run])=>run())),data={},errors=[],partial=[];result.forEach((r,i)=>{const k=specs[i][0];if(r.status==="fulfilled"){data[k]=r.value.rows;if(r.value.partial)partial.push(k);}else errors.push(k);});
 const known=k=>Object.hasOwn(data,k),count=k=>known(k)?data[k].length:null,subscriptions=data.subscriptions||[],payments=data.payments||[];
 const monthly=payments.filter(p=>{const date=new Date(p.paid_at||p.created_date||0);return Number.isFinite(date.getTime())&&date.toISOString().slice(0,7)===month;});
 const currencies=["GBP","EUR","USD"].map(currency=>({currency,mrr:known("subscriptions")?subscriptions.filter(s=>s.currency===currency).reduce((n,s)=>n+Math.max(0,Number(s.current_monthly_price_cents)||0),0):null,net:known("payments")?monthly.filter(p=>p.currency===currency).reduce((n,p)=>n+Math.max(0,Number(p.amount_paid_cents||0)-Number(p.refund_amount_cents||0)),0):null}));
 return {month,checkedAt:now.toISOString(),errors,partial,counts:{users:count("users"),support:count("support"),reports:count("reports"),articles:count("articles")},currencies,tiers:["starter","pro","premium"].map(tier=>({tier,count:known("subscriptions")?new Set(subscriptions.filter(s=>s.tier_code===tier).map(s=>s.user_id).filter(Boolean)).size:null}))};
});
