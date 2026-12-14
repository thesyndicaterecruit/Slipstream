// Run with node tests/liveries_test.js from the repository root.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const sim = new Function('THREE',readFileSync('sim.js','utf8')+';return SIM;')(require('three'));
const art = new Function(readFileSync('liveries.js','utf8')+';return LIVERIES;')();
const marks = new Set(), schemes = new Set(), used = new Set(), counts = [];
for (const team of sim.TEAMS) {
  const {id} = team;
  const l = art.resolve(id);
  const deals = new Set(Object.values(l.deals).filter(Boolean));
  counts.push(deals.size);
  assert.ok(deals.size >= 12);
  for(const sponsor of deals)used.add(sponsor);
  assert.equal(art.resolve(id,JSON.parse(JSON.stringify(l.deals))).key,l.key);
  marks.add(art.crest(id));
  schemes.add(l.name);
  assert.ok(l.deals.title && l.deals.front && l.deals.rear);
  for(const slot of art.slots){
    if(!l.deals[slot])continue;
    const patch = {[slot]:null};
    const fresh = art.resolve(id,patch);
    assert.notEqual(fresh.key,l.key);
    assert.equal(fresh.deals[slot],null);
    assert.deepEqual(art.resolve(id),l);
  }
}
assert.equal(marks.size,sim.TEAMS.length);
assert.equal(schemes.size,sim.TEAMS.length);
// One sponsor on two panels, with an unrelated deal already in place.
const original = {nose:'skids'};
const patch = art.replacePartner('alpain','soda','buck',original);
assert.deepEqual(patch,{nose:'skids',title:'buck',drink:'buck'});
assert.deepEqual(original,{nose:'skids'});
assert.equal(art.resolve('alpain').deals.title,'soda');
const removed = art.replacePartner('alpain','buck',null,patch);
assert.equal(art.resolve('alpain',removed).deals.title,null);
assert.throws(()=>art.resolve('alpain',{fake:'buck'}),/placement/);
assert.throws(()=>art.resolve('alpain',{nose:'fake'}),/partner/);
console.log(schemes.size,'schemes,',marks.size,'badges,',used.size,'active partners,',
  Math.min(...counts),'to',Math.max(...counts),'per team,',art.slots.length,'slots');
