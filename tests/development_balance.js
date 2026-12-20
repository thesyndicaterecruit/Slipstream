// Drive the real reserve-season model so no player race results are injected.
// Run e.g. SAVES=100 node tests/development_balance.js
const assert=require('assert'),fs=require('fs');
const sim=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return SIM')(require('three'));
const car=sim.career,D=car.development,m=car.market;
const N=Number(process.env.SAVES||20), years=Number(process.env.YEARS||6);
const wins=Array.from({length:years},()=>({})),ranges=[],supply={},seasonGain=[],winterStep=[];
let rejected=0,delayed=0,fitted=0,contenders=0,champions=0,indexTop=0,burst=0,maxSize=0;
const midfield=D.ids.slice(4,9);
const add=(obj,id)=>obj[id]=(obj[id]||0)+1;
for(let i=0;i<N;i++) {
  let c=car.create('alpain',0,3,{name:'Reserve '+i,academy:'independent',num:78,nation:'Britain',developmentSeed:i});
  const gas=c.market.people.gas;
  c.market.reserve=true;c.seat=c.driver.seat=-1;c.driver.deal=null;
  c.market.grid[10]='gas';gas.seat=0;gas.deal={end:2027,pay:6};delete gas.freeSince;
  for(let y=0;y<years;y++){
    const d=c.market.dev;
    assert.equal(d.year,y+2027);
    for(let j=0;j<12;j++){
      assert(m.reserveRound(c));assert.equal(d.round,j+1);
      for(const t of Object.values(d.teams)){
        assert(t.running+t.winter+t.spent<=t.limit+.001 && t.limit<=215);
        assert(t.car.every(v=>v>=48&&v<=98));
        assert(d.units[t.pu]);
      }
      for(const u of Object.values(d.units))assert(u.spent<=u.budget+u.relief+.001);
    }
    const res=car.teamStandings(c),leaders=D.table(d);
    add(wins[y],res[0].team);
    (ranges[y]??=[]).push(leaders[0].score-leaders.at(-1).score);
    if(d.year>=2030)assert.equal(d.teams.calidac.pu,'gm');
    for(const id of ['ferrarei','mercedeez','oddi'])assert.equal(d.teams[id].pu,id);
    assert.equal(d.teams.redbulb.pu,'bulbfjord');
    const counts={};
    for(const t of Object.values(d.teams)){
      add(counts,t.pu);
      if(d.year>=2031)assert(counts[t.pu]<=2);
      if(y===years-1)add(supply,t.id+' '+t.pu);
      rejected+=t.failed; fitted+=t.fitted;
      seasonGain.push(Math.abs(D.table(d).find(o=>o.id===t.id).score-t.start));
    }
    delayed+=d.log.filter(e=>e.year===d.year&&e.status==='Delayed').length;
    burst+=d.log.filter(e=>e.year===d.year&&e.status==='Breakthrough').length;
    if(y===5){
      if(res.some(t=>midfield.includes(t.team)&&t.points>=.8*res[0].points))contenders++;
      if(midfield.includes(res[0].team))champions++;
      if(leaders.some(t=>midfield.includes(t.id)&&t.score>=leaders[0].score-1.5))indexTop++;
    }
    maxSize=Math.max(maxSize,Buffer.byteLength(JSON.stringify(c)));
    assert(car.nextSeason(c));
    for(const x of leaders)(winterStep[y]??=[]).push(Math.abs(d.teams[x.id].start-x.score));
    c=car.load(JSON.parse(JSON.stringify(c)));assert(c);
  }
}
const avg=arr=>+(arr.reduce((s,v)=>s+v,0)/arr.length).toFixed(2);
console.log(JSON.stringify({saves:N,years,wins,spread:ranges.map(avg),meanInSeason:avg(seasonGain),winter:winterStep.map(avg),
  contenders,champions,indexTop,rejected,delayed,fitted,burst,maxSize,supply},null,1));
