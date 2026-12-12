const run=require('./kbd_test.js');
for (const team of ['alpain','redbulb','calidac']) for (const [push,tc] of [[1.04,true],[1.08,true],[1.0,false]]) {
  const r=run(team,{secs:200,push,assist:{tc}}); console.log(team.padEnd(9),'push',push,'tc',tc,'laps',r.laps,'best',r.best.toFixed(2),'slides',r.slides,'spins',r.spins,'walls',r.walls,'maxslip',r.maxB);
}
