const THREE=require('three'),fs=require('fs');const SIM=new Function('THREE',fs.readFileSync('sim.js','utf8')+'; return SIM;')(THREE);
const pts={},best={},tally={},hits={n:0,big:0,parts:0,ret:0}; const P=[25,18,15,12,10,8,6,4,2,1];
const seeds=(process.argv[2]||'1,2,3').split(',').map(Number);
for (const seed of seeds){
 const R=SIM.createRace({mode:'race',team:'alpain',opp:21,laps:5,diff:0.95,auto:true,assist:{abs:true,tc:true,steer:true},damage:1,seed});
 const pc=R.player; pc.ai={...SIM.createRace({mode:'race',opp:1,laps:1,diff:0.95,seed:1}).cars.find(c=>c.ai).ai}; pc.ai.off=pc.ai.tOff=pc.lat-SIM.T.off[pc.idx]; pc.player=false; pc.name='Alpain sub';
 for(let t=0;t<520;t+=SIM.H){SIM.update(R,SIM.H);for(const e of R.events){if(e.type==='steward')tally[e.level]=(tally[e.level]||0)+1;if(e.type==='hit'){hits.n++;if(e.m>6)hits.big++;}if(e.type==='part')hits.parts++;if(e.type==='retire')hits.ret++;}R.events.length=0;if(R.cars.every(c=>c.finished||c.out))break;}
 SIM.standings(R).forEach((c,k)=>{const n=c.team.name;pts[n]=(pts[n]||0)+(P[k]||0);if(c.bestLap)best[n]=Math.min(best[n]||99,c.bestLap);});
}
console.log('points over',seeds.length,'races:',Object.entries(pts).sort((a,b)=>b[1]-a[1]).map(([n,p])=>n+' '+p+' ('+best[n].toFixed(2)+')').join(', '));
console.log('stewards',JSON.stringify(tally),'contacts per race',(hits.n/seeds.length).toFixed(1),'big',(hits.big/seeds.length).toFixed(1),'parts',hits.parts,'retirements',hits.ret);
