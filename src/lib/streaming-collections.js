export const STREAM_COLLECTIONS=[
{id:"rp",en:"GTA Roleplay",fr:"GTA Roleplay",tags:["GTA RP","Roleplay","RP","FiveM"]},
{id:"action",en:"Action & gameplay",fr:"Action et gameplay",categories:["Gaming","Gameplay"],tags:["Action","Gameplay"]},
{id:"funny",en:"Funny moments",fr:"Moments drôles",categories:["Comedy","Humour","Humor"],tags:["Comedy","Funny","Funny moments","Fails"]},
{id:"cars",categories:["Véhicules","Vehicles","Cars","Racing"],en:"Cars, races & stunts",fr:"Voitures, courses et cascades",tags:["Cars","Racing","Stunts","Vehicles","Courses","Cascades"]},
{id:"police",en:"Police & chases",fr:"Police et poursuites",tags:["Police","Chase","Chases","Police chase","Poursuites"]},
{id:"cinema",en:"Cinematic GTA",fr:"GTA cinématique",categories:["Cinematics","Cinematic","Paysages","Landscapes","Scenery"],tags:["Cinematic","Cinematics","Scenery","Landscape","Paysage"]},
{id:"short",en:"Under 60 seconds",fr:"Moins de 60 secondes",short:true},
{id:"fr",en:"French-language clips",fr:"Vidéos en français",language:"fr"}];
export function matchesCollection(a,c){if(!a||a.asset_type!=="source"||a.is_test_product)return false;if(c.short)return a.duration_seconds>0&&a.duration_seconds<=60;if(c.language)return a.language===c.language;const norm=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();const words={cinema:/\b(cinematic|cinematics|cinema|trailer|sunset|sunrise|landscape|scenery|scenic|panorama|paysage|ocean beach view)\b/,rp:/\b(roleplay|fivem|gta rp|role play)\b/,cars:/\b(car|cars|race|racing|stunt|vehicle|voiture|vehicule|course|cascade|drift)s?\b/,police:/\b(police|cop|cops|chase|poursuite|flic|wanted)s?\b/,funny:/\b(funny|humour|humor|comedy|fail|drole|hilarious|meme)s?\b/};return Boolean(c.categories?.some(v=>norm(v)===norm(a.category))||c.tags?.some(t=>a.tags?.some(v=>norm(t)===norm(v)))||words[c.id]?.test(norm([a.title,a.description,a.category,...(a.tags||[])].join(" "))));}
export function toggleDemoFavourite(old,key){return old.includes(key)?old.filter(x=>x!==key):[...old,key];}
