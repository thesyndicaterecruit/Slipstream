// Repeat the same second-gear corner exit on each surface. Use the production
// tyre, drivetrain and steering code with collisions disabled on the test pad.
const assert=require('node:assert/strict'),fs=require('fs');
const make=new Function('THREE',fs.readFileSync('sim.js','utf8')+';return createSimulation')(require('three'));
const sim=make();
sim.setTrack('monzza');
function exit(weather,throttle,steer=.8,tc=true){
  const R=sim.createRace({mode:'practice',weather,laps:5,team:'haaz',seed:5,auto:true,opp:0,
    damage:0,assist:{abs:true,tc,steer:true}});
  const c=R.player;
  c.test=true;c.u=30;
  c.vx=c.u*Math.sin(c.h);c.vz=c.u*Math.cos(c.h);
  c.w.fill(c.u/c.P.R);c.gear=2;c.clutch=1;
  let peak=0,sliding=0,residual=0;
  for(let i=0;i<480*2.3;i++){
    const t=i*sim.H;
    c.in.steer=Math.min(1,t*5)*steer*(1-Math.min(1,Math.max(0,(t-1.35)*2)));
    c.in.thr=throttle*Math.max(0,Math.min(1,(t-.43)*4));
    sim.update(R,sim.H);
    const angle=Math.abs(Math.atan2(c.v-c.r*c.P.b,Math.max(Math.abs(c.u),3)));
    if(t>.43)peak=Math.max(peak,angle);
    if(angle>.13)sliding+=sim.H;
    if(t>1.75)residual=Math.max(residual,angle);
  }
  return {peak:peak*180/Math.PI,sliding,residual:residual*180/Math.PI,speed:c.u};
}
const dry=exit('dry',1),light=exit('light',1),rain=exit('rain',1),wet=exit('heavy',1);
const gentle=exit('heavy',.45),straight=exit('heavy',1,0),off=exit('heavy',1,.8,false);
console.table({dry,light,rain,wet,gentle,straight,off});
assert.ok(dry.peak<4&&dry.speed>40);
assert.ok(light.peak>dry.peak&&rain.peak>light.peak&&wet.peak>rain.peak);
assert.ok(wet.sliding>.15&&wet.peak>7.5&&wet.peak<18&&wet.residual<6);
assert.ok(gentle.sliding===0&&gentle.peak<4&&straight.peak<1);
assert.ok(off.peak>wet.peak*2);
