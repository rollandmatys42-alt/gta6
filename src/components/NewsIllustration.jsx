import {useState} from "react";
import {fallbackNewsImage, usableNewsImage} from "@/lib/news-images";

export default function NewsIllustration({article = {}, className = ""}) {
 const [failed, setFailed] = useState("");
 const url = usableNewsImage(article.image_url);
 const usePrimary = Boolean(url) && failed !== url;
 const cover = usePrimary ? {url, alt: article.image_alt || article.title || "GTA VI"} : fallbackNewsImage(article);
 return <img key={cover.url} className={className} src={cover.url} alt={cover.alt}
  loading="lazy" decoding="async" style={{display:"block",width:"100%",height:"100%",objectFit:"cover"}}
  onError={usePrimary ? () => setFailed(url) : undefined}/>;
}
