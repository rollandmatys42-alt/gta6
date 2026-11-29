import {createFileRoute} from "@tanstack/react-router";
import {getAccessToken} from "@base44/sdk";
import {AuthGateError,requireSignedIn} from "@/components/auth/AuthGate";
export const Route=createFileRoute("/admin/import")({ssr:false,beforeLoad:requireSignedIn,errorComponent:AuthGateError,component:ImportPage});
function ImportPage(){
 const {user}=Route.useRouteContext();
 if(user?.role!=="admin")return <main><h1>Accès refusé</h1></main>;
 return <main><h1>Studio vidéo</h1><button onClick={()=>{const url=new URL("https://openshorts.my-arenagames.com/vicehub/?studio=1");const token=getAccessToken();if(token)url.hash=new URLSearchParams({session:token});window.location.assign(url.href)}}>Importer et gérer mes vidéos</button></main>;
}
