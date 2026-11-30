import {useState} from "react";
export default function NewsIllustration({article:a={},className=""}){
 const [failed,setFailed]=useState("");
 const url=typeof a.image_url==="string"?a.image_url.trim():"";
 if(!url||failed===url||/\.svg(?:[?#]|$)|unsplash|pexels|pixabay|placeholder/i.test(url))return null;
 return <img className={className} src={url} alt={a.image_alt||a.title||"GTA VI"} loading="lazy" style={{display:"block",width:"100%",height:"100%",objectFit:"cover"}} onError={()=>setFailed(url)}/>;
}
