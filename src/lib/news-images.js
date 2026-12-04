const covers = {
 city: ["https://media.base44.com/images/public/6b02e11e6786e710c26cc578/0e5c70633452353a9e2d3747fb1c7651_vice-city-15.jpg", "Vice City waterfront in GTA VI", "Front de mer de Vice City dans GTA VI"],
 car: ["https://media.base44.com/images/public/6b02e11e6786e710c26cc578/dbde45a2fd6a696f6f3145e1fd93d92e_vice-city-24.jpg", "A customised car in Vice City in GTA VI", "Voiture personnalisée à Vice City dans GTA VI"],
 world: ["https://media.base44.com/images/public/6b02e11e6786e710c26cc578/fbf3722dba252b2c0d9782ff32175539_download_2_.webp", "Jason and Lucia in Vice City at sunset", "Jason et Lucia à Vice City au coucher du soleil"],
};

export function fallbackNewsImage(article) {
 const title = article.title || "";
 const kind = /\b(cars?|driving|vehicles?|motorcycles?|races?|voitures?|motos?)\b/i.test(title) ? "car"
  : /\b(jason|lucia|characters?|personnages?|story|music|musique)\b/i.test(title) ? "world" : "city";
 const [url, en, fr] = covers[kind];
 return {url, alt: article.locale === "fr" ? fr : en};
}
 
export function usableNewsImage(value) {
 const input = typeof value === "string" ? value.trim() : "";
 if (!/^https:\/\//i.test(input) || /\.svg(?:[?#]|$)|unsplash|pexels|pixabay|placeholder/i.test(input)) return "";
 try { const url = new URL(input); return url.hostname && !url.username && !url.password ? input : ""; } catch { return ""; }
}

export function newsImageFields(article) {
 const url = usableNewsImage(article.image_url);
 const fallback = fallbackNewsImage(article);
 return url ? {image_url:url,image_alt:article.image_alt?.trim() || article.title || "GTA VI"}
  : {image_url:fallback.url,image_alt:fallback.alt};
}
