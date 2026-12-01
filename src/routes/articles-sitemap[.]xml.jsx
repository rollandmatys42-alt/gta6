import { createFileRoute } from "@tanstack/react-router";

const xml=value=>String(value||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");

export const Route=createFileRoute("/articles-sitemap.xml")({
  server:{handlers:{GET:async({context})=>{
    try{
      const db=context.getBase44().asServiceRole.entities,rows=[];for(let offset=0;offset<50000;offset+=500){const batch=await db.NewsArticle.filter({status:"published",indexable:{$ne:false}},"-published_at",500,offset,["slug","published_at","last_verified_at"]);rows.push(...batch);if(batch.length<500)break;}
      const entries=rows.filter(row=>row.slug).map(row=>{
        const modified=row.last_verified_at||row.published_at;const lastmod=modified&&Number.isFinite(new Date(modified).getTime())?"<lastmod>"+new Date(modified).toISOString()+"</lastmod>":"";
        return "<url><loc>https://gta6-creators.base44.app/news/"+xml(row.slug)+"</loc>"+lastmod+"</url>";
      }).join("");
      return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+entries+"</urlset>",{headers:{"content-type":"application/xml; charset=utf-8","cache-control":"public, max-age=300"}});
    }catch{
      return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',{headers:{"content-type":"application/xml; charset=utf-8","cache-control":"public, max-age=60"}});
    }
  }}},
  component:()=>null,
});
