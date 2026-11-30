import {createServerFn} from "@tanstack/react-start";
export const getHomeReviewSummary=createServerFn({method:"GET"}).handler(async({context})=>{
 const db=context.getBase44().asServiceRole.entities.CommunityReview;
 const distribution=[0,0,0,0,0],reviews=[],seen=new Set();let count=0,sum=0;
 for(let offset=0;;offset+=100){
  const page=await db.filter({status:"published"},"-created_date",100,offset);
  if(!Array.isArray(page))throw new Error("Review statistics unavailable.");
  for(const r of page){if(seen.has(r.id))continue;seen.add(r.id);const rating=Number(r.rating);if(!Number.isInteger(rating)||rating<1||rating>5)continue;distribution[rating-1]++;sum+=rating;count++;if(reviews.length<18)reviews.push({id:r.id,rating,title:r.title,review_text:r.review_text,display_name:r.display_name,created_date:r.created_date});}
  if(page.length<100)break;
 }
 const legacy={count:0,average:null,distribution:[0,0,0,0,0],reviews:[]};
 try{
  const source=context.getBase44().asServiceRole.entities.LegacyReviewCandidate;
  const filter={status:"confirmed",source_evidence:"Publisher declared reviews checked in conversation; independent authentication not established."};
  const keys=new Set(),texts=new Set();let total=0;
  for(let offset=0;offset<10000;offset+=100){
   const page=await source.filter(filter,"import_key",100,offset);
   if(!Array.isArray(page))throw Error("Legacy review data unavailable");
   let added=0;
   for(const r of page){
    if(!r.import_key||keys.has(r.import_key))continue;keys.add(r.import_key);added++;
    const text=String(r.review_text||"").trim(),key=text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim(),rating=Number(r.rating);
    if(!key||texts.has(key)||!Number.isInteger(rating)||rating<1||rating>5)continue;
    texts.add(key);legacy.distribution[rating-1]++;total+=rating;
    legacy.reviews.push({id:r.import_key,display_name:r.display_name,rating,review_text:text,language:r.language});
   }
   if(page.length<100||!added)break;
  }
  legacy.count=legacy.reviews.length;legacy.average=legacy.count?Math.round(total/legacy.count*100)/100:null;
 }catch{legacy.count=0;legacy.average=null;legacy.distribution=[0,0,0,0,0];legacy.reviews=[]}
 return {count,average:count?Math.round(sum/count*100)/100:null,distribution,reviews,legacy};
});