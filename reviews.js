// Rating + review backend. Cloudflare KV binding name: REVIEWS
const APPS=["android","tv","windows","linux","macos","web"];
const J=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json","cache-control":"no-store"}});
const clean=(t,n)=>String(t||"").replace(/[\u0000-\u001f<>]/g," ").trim().slice(0,n);
export async function onRequestGet({request,env}){
 const app=new URL(request.url).searchParams.get("app");
 if(!APPS.includes(app))return J({error:"bad app"},400);
 if(!env.REVIEWS)return J({error:"KV not bound"},500);
 const items=JSON.parse(await env.REVIEWS.get("r:"+app)||"[]");
 const avg=items.length?items.reduce((s,x)=>s+x.rating,0)/items.length:0;
 return J({count:items.length,avg,items:items.slice(0,50)});
}
export async function onRequestPost({request,env}){
 if(!env.REVIEWS)return J({error:"KV not bound"},500);
 let b;try{b=await request.json()}catch(e){return J({error:"Bad request"},400)}
 if(b.hp)return J({ok:true});                       // bot honeypot
 const rating=Math.round(+b.rating);
 if(!APPS.includes(b.app)||!(rating>=1&&rating<=5))return J({error:"Invalid rating"},400);
 const ip=request.headers.get("cf-connecting-ip")||"x",k="ip:"+ip+":"+b.app;
 if(await env.REVIEWS.get(k))return J({error:"Please wait a minute before posting again"},429);
 const key="r:"+b.app,items=JSON.parse(await env.REVIEWS.get(key)||"[]");
 items.unshift({name:clean(b.name,30),rating,comment:clean(b.comment,500),created:Math.floor(Date.now()/1000)});
 await env.REVIEWS.put(key,JSON.stringify(items.slice(0,300)));
 await env.REVIEWS.put(k,"1",{expirationTtl:60});
 return J({ok:true});
}
