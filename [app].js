// Real download link kokhono HTML-e jay na. /dl/android -> 302 -> real file.
const M={
 android:{e:"DL_ANDROID",r:"GH_REPO_APP",d:"anikhasanjihad/Cinebox",m:a=>/\.apk$/i.test(a)&&!/tv/i.test(a)},
 tv:{e:"DL_TV",r:"GH_REPO_APP",d:"anikhasanjihad/Cinebox",m:a=>/tv.*\.apk$/i.test(a)},
 windows:{e:"DL_WINDOWS",r:"GH_REPO_DESK",d:"anikhasanjihad22/CineHub-desktop",m:a=>/\.(exe|msi)$/i.test(a)},
 linux:{e:"DL_LINUX",r:"GH_REPO_DESK",d:"anikhasanjihad22/CineHub-desktop",m:a=>/\.(appimage|deb|rpm)$/i.test(a)},
 macos:{e:"DL_MACOS",r:"GH_REPO_DESK",d:"anikhasanjihad22/CineHub-desktop",m:a=>/\.(dmg|pkg)$/i.test(a)}
};
const H={"cache-control":"no-store","x-robots-tag":"noindex"};
export async function onRequestGet({params,request,env}){
 const c=M[params.app],u=new URL(request.url);
 if(!c)return new Response("Not found",{status:404});
 // onno site theke hotlink korle home-e pathao
 const ref=request.headers.get("referer");
 try{if(ref&&new URL(ref).host!==u.host)return Response.redirect(u.origin+"/",302)}catch(e){}
 const go=l=>new Response(null,{status:302,headers:{...H,location:l}});
 if(env[c.e])return go(env[c.e]);
 const repo=env[c.r]||c.d,page=`https://github.com/${repo}/releases/latest`;
 try{
  const h={"user-agent":"cinehub-pages","accept":"application/vnd.github+json"};
  if(env.GH_TOKEN)h.authorization="Bearer "+env.GH_TOKEN;
  const r=await fetch(`https://api.github.com/repos/${repo}/releases/latest`,{headers:h,cf:{cacheTtl:600,cacheEverything:true}});
  if(!r.ok)return go(page);
  const d=await r.json(),as=d.assets||[];
  let a=as.find(x=>c.m(x.name));
  if(!a&&params.app==="tv")a=as.find(x=>/\.apk$/i.test(x.name));
  return go(a?a.browser_download_url:page);
 }catch(e){return go(page)}
}
