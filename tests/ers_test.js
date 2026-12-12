const THREE=require('three'),fs=require('fs');const SIM=new Function('THREE',fs.readFileSync(process.argv[2]||'sim.js','utf8')+'; return SIM;')(THREE);
const secs=+(process.argv[3]||300), seed=+(process.argv[4]||3);
const R=SIM.createRace({mode:'race',opp:12,laps:99,diff:0.95,auto:true,assist:{abs:true,tc:true,steer:true},damage:1,seed});
R.cars.splice(R.cars.indexOf(R.player),1);
const st={};for(const c of R.cars)st[c.id]={min:1,max:0,ot:0,otT:0,clip:0,smT:0,boostT:0,modes:[0,0,0],laps:[]};
let otEv=0;
for(let t=0;t<secs+7;t+=SIM.H){SIM.update(R,SIM.H);R.events.length=0;if(R.state!=='run')continue;
 for(const c of R.cars){const s=st[c.id],E=c.ers,f=E.soc/4e6;if(R.t>70){s.min=Math.min(s.min,f);s.max=Math.max(s.max,f);}if(E.otOn)s.otT+=SIM.H;if(E.clip)s.clip+=SIM.H;if(c.sm)s.smT+=SIM.H;if(E.boost)s.boostT+=SIM.H;s.modes[E.mode]+=SIM.H;if(E.otArm&&!s.arm)s.ot++;s.arm=E.otArm;if(c.lastLap&&s.laps[s.laps.length-1]!==c.lastLap)s.laps.push(c.lastLap);}
}
const n=R.t/66;
for(const c of SIM.standings(R)){const s=st[c.id],E=c.ers;console.log(c.name.padEnd(13),c.team.name.padEnd(9),'lap',c.lap,'best',c.bestLap.toFixed(2),'soc',(s.min*100).toFixed(0)+'-'+(s.max*100).toFixed(0)+'%','dep/lap',(E.lastDep/1e6||0).toFixed(2),'harv/lap',(E.lastHarv/1e6||0).toFixed(2),'OT armed',s.ot,'OT on s',s.otT.toFixed(0),'clip s/lap',(s.clip/n).toFixed(1),'SM s/lap',(s.smT/n).toFixed(1),'boost s',s.boostT.toFixed(0),'modes%',s.modes.map(x=>(x/R.t*100).toFixed(0)).join('/'),c.out?'OUT':'', 'fuel',c.fuel.toFixed(1));}
