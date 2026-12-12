const run=require('./kbd_test.js');
// a mouse driver: steering in proportion to the turn needed, smoothed like the game's mouse filter
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
for (const team of ['alpain','redbulb','calidac']) for (const push of [1.0,1.04]) {
  let ms=0;
  const r=run(team,{secs:200,push,filter:(kb,ts,keyT,keyB,c,dt)=>{ kb.th+=clamp(keyT-kb.th,-7*dt,4*dt); kb.br+=clamp(keyB-kb.br,-7*dt,6*dt); const want=clamp(kb.dem||0,-1,1); ms+=clamp(want-ms,-10*dt,10*dt); kb.st=ms; }});
  console.log(team.padEnd(9),'push',push,'laps',r.laps,'best',r.best.toFixed(2),'slides',r.slides,'spins',r.spins,'walls',r.walls,'maxslip',r.maxB);
}
