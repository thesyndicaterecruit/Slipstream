const THREE=require('three'),fs=require('fs');const SIM=new Function('THREE',fs.readFileSync('sim.js','utf8')+'; return SIM;')(THREE);
const out={};
for (const t of (process.argv[2]?process.argv[2].split(','):SIM.TRACKS.map(t=>t.id))) { const r=SIM.trace(t); const T=SIM.setTrack(t);
  const P=[]; for(let i=0;i<T.n;i+=2)P.push([+T.px[i].toFixed(1),+T.pz[i].toFixed(1)]);
  // closest approach between parts of the track more than 300 m apart along it
  let md=1e9; for(let i=0;i<T.n;i+=4)for(let j=i+120;j<T.n;j+=4){ if (T.n-(j-i)<120) continue; const d=Math.hypot(T.px[i]-T.px[j],T.pz[i]-T.pz[j]); if(d<md)md=d; }
  const ap=T.apexes.map(a=>[+T.px[a].toFixed(0),+T.pz[a].toFixed(0),Math.round(T.vp[a]*3.6)]);
  out[t]={P,ap,len:T.len,report:r.report,md,est:T.est,sm:T.sm.map(z=>[z.a,z.b]),ot:T.ot.s,ds:T.ds,cross:T.cross};
  console.log(t.padEnd(12),r.report.padEnd(70),'len',T.len.toFixed(0),'lap',T.est.toFixed(1),'closest',md.toFixed(0),'m','corners',ap.length,'slowest',Math.min(...ap.map(a=>a[2])),'km/h');
}
fs.writeFileSync('preview.json',JSON.stringify(out));
