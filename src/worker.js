// CineHub Worker: static site (public/) + /api/reviews + /dl/<app>
// KV binding name: REVIEWS (wrangler.jsonc theke set hobe)

const APPS = ["android","tv","windows","linux","macos","web"];
const J = (d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json","cache-control":"no-store"}});
const clean = (t,n)=>String(t||"").replace(/[\u0000-\u001f<>]/g," ").trim().slice(0,n);

async function reviewsGet(request, env){
  const app = new URL(request.url).searchParams.get("app");
  if(!APPS.includes(app)) return J({error:"bad app"},400);
  if(!env.REVIEWS) return J({error:"KV not bound"},500);
  const items = JSON.parse(await env.REVIEWS.get("r:"+app) || "[]");
  const avg = items.length ? items.reduce((s,x)=>s+x.rating,0)/items.length : 0;
  return J({count:items.length, avg, items:items.slice(0,50)});
}

async function reviewsPost(request, env){
  if(!env.REVIEWS) return J({error:"KV not bound"},500);
  let b; try{ b = await request.json(); }catch(e){ return J({error:"Bad request"},400); }
  if(b.hp) return J({ok:true});
  const rating = Math.round(+b.rating);
  if(!APPS.includes(b.app) || !(rating>=1 && rating<=5)) return J({error:"Invalid rating"},400);
  const ip = request.headers.get("cf-connecting-ip") || "x";
  const k = "ip:"+ip+":"+b.app;
  if(await env.REVIEWS.get(k)) return J({error:"Please wait a minute before posting again"},429);
  const key = "r:"+b.app;
  const items = JSON.parse(await env.REVIEWS.get(key) || "[]");
  items.unshift({name:clean(b.name,30), rating, comment:clean(b.comment,500), created:Math.floor(Date.now()/1000)});
  await env.REVIEWS.put(key, JSON.stringify(items.slice(0,300)));
  await env.REVIEWS.put(k, "1", {expirationTtl:60});
  return J({ok:true});
}

const DL = {
  android:{e:"DL_ANDROID", r:"GH_REPO_APP",  d:"anikhasanjihad/Cinebox",          m:a=>/\.apk$/i.test(a) && !/tv/i.test(a)},
  tv:     {e:"DL_TV",      r:"GH_REPO_APP",  d:"anikhasanjihad/Cinebox",          m:a=>/tv.*\.apk$/i.test(a)},
  windows:{e:"DL_WINDOWS", r:"GH_REPO_DESK", d:"anikhasanjihad22/CineHub-desktop", m:a=>/\.(exe|msi)$/i.test(a)},
  linux:  {e:"DL_LINUX",   r:"GH_REPO_DESK", d:"anikhasanjihad22/CineHub-desktop", m:a=>/\.(appimage|deb|rpm)$/i.test(a)},
  macos:  {e:"DL_MACOS",   r:"GH_REPO_DESK", d:"anikhasanjihad22/CineHub-desktop", m:a=>/\.(dmg|pkg)$/i.test(a)}
};

async function download(app, request, env){
  const c = DL[app];
  const u = new URL(request.url);
  if(!c) return new Response("Not found",{status:404});
  const ref = request.headers.get("referer");
  try{ if(ref && new URL(ref).host !== u.host) return Response.redirect(u.origin+"/",302); }catch(e){}
  const go = l => new Response(null,{status:302,headers:{"cache-control":"no-store","x-robots-tag":"noindex",location:l}});
  if(env[c.e]) return go(env[c.e]);
  const repo = env[c.r] || c.d;
  const page = `https://github.com/${repo}/releases/latest`;
  try{
    const h = {"user-agent":"cinehub-pages","accept":"application/vnd.github+json"};
    if(env.GH_TOKEN) h.authorization = "Bearer " + env.GH_TOKEN;
    const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`,{headers:h,cf:{cacheTtl:600,cacheEverything:true}});
    if(!r.ok) return go(page);
    const d = await r.json(), as = d.assets || [];
    let a = as.find(x=>c.m(x.name));
    if(!a && app==="tv") a = as.find(x=>/\.apk$/i.test(x.name));
    return go(a ? a.browser_download_url : page);
  }catch(e){ return go(page); }
}

export default {
  async fetch(request, env){
    const url = new URL(request.url);
    if(url.pathname === "/api/reviews"){
      if(request.method === "GET") return reviewsGet(request, env);
      if(request.method === "POST") return reviewsPost(request, env);
      return J({error:"method not allowed"},405);
    }
    const dl = url.pathname.match(/^\/dl\/([a-z]+)\/?$/);
    if(dl) return download(dl[1], request, env);
    return env.ASSETS.fetch(request);
  }
};
