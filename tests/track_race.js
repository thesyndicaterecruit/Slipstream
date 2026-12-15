const THREE=require('three'),fs=require('fs');// SERIES=f2|f3 races that series; OPP sets the number of AI cars (default 15, F3 full grid is 29)
const SER=process.env.SERIES||'f1', SIM=new Function('THREE',fs.readFileSync('sim.js','utf8')+'; return createSimulation(null,"'+SER+'");')(THREE);
const ids=(process.argv[2]||SIM.TRACKS.map(t=>t.id).join(',')).split(',');
for (const id of ids) {
  const T=SIM.setTrack(id);
  // straight before the line (for the grid) and after it
  let back=0; for(let q=1;q<400;q++){ if(Math.abs(T.k[(T.n-q)%T.n])>1/400) break; back=q*T.ds; }
  let fwd=0; for(let q=0;q<400;q++){ if(Math.abs(T.k[q])>1/400) break; fwd=q*T.ds; }
  const R=SIM.createRace({mode:'race',team:SER==='f1'?'alpain':SIM.TEAMS[3].id,opp:+(process.env.OPP||15),laps:2,diff:0.95,auto:true,assist:{abs:true,tc:true,steer:true},damage:1,seed:3});
  const pc=R.player; R.cars.splice(R.cars.indexOf(pc),1);
  let walls=0,hits=0,stew=0,ret=0; const t0=Date.now();
  for(let t=0;t<600;t+=SIM.H){SIM.update(R,SIM.H);for(const e of R.events){if(e.type==='hit'){if(e.b)hits++;else walls++;} if(e.type==='steward')stew++; if(e.type==='retire')ret++;} R.events.length=0; if(R.state==='done'||R.cars.every(c=>c.finished||c.out))break;}
  const fin=R.cars.filter(c=>c.finished).length, best=Math.min(...R.cars.map(c=>c.bestLap||999));
  const stuck=R.cars.filter(c=>!c.finished&&!c.out).map(c=>c.name+'@'+c.s.toFixed(0)+'/L'+c.lap);
  const nC=R.cars.length; console.log(id.padEnd(12),'grid straight',back.toFixed(0)+'m','after line',fwd.toFixed(0)+'m','| finished',fin+'/'+R.cars.length,'best',best.toFixed(1),'ideal',T.est.toFixed(1),'| wall hits',walls,'contacts',hits,'stewards',stew,'out',ret, stuck.length?'STUCK '+stuck.join(' '):'', ((Date.now()-t0)/1000).toFixed(0)+'s');
}
