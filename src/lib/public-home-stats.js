import {createServerFn} from "@tanstack/react-start";
let cached=null,expires=0,inflight=null;
const visible={status:"ready",asset_type:"source",review_status:"approved",public_video_status:"published",rights_status:{$in:["authorised","not_applicable"]},is_test_product:{$ne:true}};
async function count(entity,filter){
 const pageSize=200;let cursor="",total=0;
 // Keyset pagination: stable unique ID ordering, independent of publication timestamps.
 for(let page=0;page<500;page++){
  const rows=await entity.filter({...filter,...(cursor?{id:{$gt:cursor}}:{})},"id",pageSize,0,["id"]);
  if(!Array.isArray(rows))throw Error("Count unavailable");
  for(const row of rows){if(typeof row.id!=="string"||row.id<=cursor)throw Error("Unstable catalogue pagination");cursor=row.id;total++;}
  if(rows.length<pageSize)return {count:total,partial:false};
 }
 return {count:total,partial:true};
}
export const getPublicHomeCounts=createServerFn({method:"GET"}).handler(async({context})=>{
 if(cached&&Date.now()<expires)return cached;if(inflight)return inflight;
 const db=context.getBase44().asServiceRole.entities;
 inflight=Promise.allSettled([count(db.User,{}),count(db.InternalVideoAsset,visible)]).then(([m,v])=>{
  const members=m.status==="fulfilled"?m.value:null,videos=v.status==="fulfilled"?v.value:null;
  cached={members,videos,at:new Date().toISOString()};expires=Date.now()+(videos&&!videos.partial?15000:5000);return cached;
 }).finally(()=>{inflight=null});return inflight;
});
