// Offline exports. Generate the workbook on demand, with inline strings
// (driver names must always be treated as data) and no external libraries.
function historyExport(b,kind) {
  const tags=['Series','Year'],cols=['Starts','Wins','Podiums','Poles','Fastest laps','Points','DNFs','Sprint wins','Titles'];
  const {team,seriesName:sn}=b;
  const key=g=>[sn(g.series),g.year],values=d=>b.fields.map(k=>d[k]);
  const result=['Series','Year','Round','Circuit','Format','Driver ID','Driver','Team','Grid','Finish','Points','Pole','Fastest lap','Projected','Simulated','Fastest lap (s)'];
  const results=[result];
  for(const g of b.seasons)for(const e of g.races)for(const r of e.rows)
    results.push([...key(g),e.round,e.circuit,e.format,r.id,r.name,team(r.team),r.grid||null,r.pos||'DNF',r.points,+r.pole,+r.fast,+r.estimated,+e.simulated,r.fast?e.fastTime:null]);
  if(kind==='csv'){
    const field=v=>{
      const s=String(v??'');
      return '"'+(typeof v==='string'&&/^\s*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
    };
    return new Blob(['\ufeff',results.map(row=>row.map(field).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  }
  const scopes=['all',...b.series];
  const all=scopes.map(s=>({series:s,drivers:b.allTime(s),constructors:b.allTime(s,true),records:b.records(s)}));
  // Iterate only over actual pairings, once per shared race. A three-car
  // team produces three pairings. Each pair has a stable left-hand driver.
  const pairs=new Map();
  for(const g of b.seasons)for(const e of g.races){
    for(const a of e.rows)for(const d of e.rows)if(a.id<d.id&&a.team===d.team){
      const k=[g.series,g.year,a.team,a.id,d.id].join('/');
      if(!pairs.has(k))pairs.set(k,{series:g.series,year:g.year,team:a.team,a:a.id,b:d.id,shared:0,qa:0,qb:0,wa:0,wb:0,pa:0,pb:0});
      const p=pairs.get(k);
      p.shared++;p.pa+=a.points;p.pb+=d.points;
      if(e.format!=='sprint'&&a.grid&&d.grid&&a.grid!==d.grid)p[a.grid<d.grid?'qa':'qb']++;
      if(a.pos!==d.pos)p[(a.pos||99)<(d.pos||99)?'wa':'wb']++;
    }
  }
  const honours=b.seasons.filter(g=>g.final).map(g=>({series:g.series,year:g.year,champion:g.drivers[0].id,constructor:g.teams[0].id}));
  const skills=['Overall','Pace','Qualifying','Racecraft','Consistency','Tyres','Starts skill','Experience'];
  if(kind==='json')return new Blob([JSON.stringify({schema:1,player:b.player,names:b.names,teams:b.teams,skills,seasons:b.seasons,
    legacy:b.legacy,legacyCars:b.legacyCars,ratings:b.ratings,moves:b.moves,teammates:[...pairs.values()],allTime:all,honours})],{type:'application/json'});
  const tracks=Array.from(new Set(b.seasons.flatMap(g=>g.rounds)));
  const sheets={
    Overview:[['Slipstream career',b.names[b.player]],['Current season',b.latest],['Driver ID',b.player],
      ['Championships','Includes the four series and the current season. Titles only count at the end of a championship.'],
      ['Matrix','Purple marks fastest lap. Gold, silver and bronze mark podiums. Rank and points repeat for each race format.'],
      ['Points','Team totals belong to the team at the race. Sprint wins are included in wins. Sprint grids do not count as poles.'],
      ['Teammates','Only shared starts. A double retirement gives neither driver a race win.'],
      ['Older careers','Summary rows and partial series can have missing results. Totals use the facts available.']],
    Championships:[[...tags,'Status','Rank','Driver ID','Driver','Teams',...cols,'Best']],
    Constructors:[[...tags,'Status','Rank','Constructor',...cols,'Best','Engine','Launch index','Latest index']],
    Matrix:[[...tags,'Driver','Format','Teams','Rank','Points',...tracks.map(t=>b.labels[t])]],
    Results:results,
    Ratings:[[...tags,'Driver ID','Driver','Teams','Age',...skills,'Overall change']],
    Transfers:[['Effective year','Round','Driver ID','Driver','From','To','Move','Signed in round','Through','Status','Agreed role']],
    Teammates:[[...tags,'Team','Driver A','Driver B','Shared','Quali A','Quali B','Races A','Races B','Points A','Points B']],
    'All-time drivers':[['Series','Driver ID','Name','Seasons',...cols,'Best','Partial']],
    'All-time teams':[['Series','Team ID','Name','Seasons',...cols,'Best','Partial']],
    Records:[['Series','Record','Value','Holder','Detail','Unit']],
    'Hall of Fame':[[...tags,'Drivers champion','Constructors champion']],
    'Car development':[['Year','Constructor','Engine',...Array.from({length:12},(_,i)=>'Round '+(i+1))]],
    'Player history':[[...tags,'Team','Rank','Points','Wins','Champion','Overall','Coverage']]
  };
  for(const g of b.seasons){
    const row=[...key(g),g.partial?'Partial':g.final?'Final':g.held?'Live':'Pre-season'];
    for(const d of g.drivers){
      const teams=d.teams.map(team).join(' / ');
      sheets.Championships.push([...row,d.rank,d.id,d.name,teams,...values(d),d.best]);
      for(const format of new Set(g.races.map(e=>e.format))){
        const cells=new Map();
        for(const e of g.races)if(e.format===format){
          const r=e.rows.find(x=>x.id===d.id);
          if(r)cells.set(e.track,{value:r.pos||'DNF',style:r.fast?2:r.pos&&r.pos<=3?r.pos+2:0});
        }
        sheets.Matrix.push([...key(g),b.identify(d.id),format,teams,d.rank,d.points,...tracks.map(t=>cells.get(t))]);
      }
    }
    for(const t of g.teams){
      sheets.Constructors.push([...row,t.rank,t.name,...values(t),t.best,t.engine,t.pace?.[0],t.pace?.at(-1)]);
      if(t.pace)sheets['Car development'].push([g.year,t.name,t.engine,...t.pace]);
    }
    if(g.active){
      const d=g.drivers.find(x=>x.id===b.player);
      sheets['Player history'].push([...key(g),d?d.teams.map(team).join(' / '):'Reserve',d?.rank,d?.points,d?.wins,
        g.final?g.drivers[0].name:null,d?.values?.[0],row[2]]);
    }
  }
  for(const g of b.legacyCars)for(const t of g.teams)
    sheets['Car development'].push([g.year,team(t.id),t.engine,...Array(11).fill(null),t.pace[0]]);
  for(const h of b.legacy)sheets['Player history'].push([...key(h),h.pos?team(h.team):'Reserve',h.pos||null,h.points,h.wins,h.champion,h.overall,'Summary']);
  for(const r of b.ratings)sheets.Ratings.push([...key(r),r.id,r.name,r.teams.map(team).join(' / '),r.age,...skills.map((_,i)=>r.values[i]),r.change]);
  for(const r of b.moves)sheets.Transfers.push([r.year,r.round||'Winter',r.id,r.name,team(r.from),team(r.to),r.kind,r.signed,r.end,r.pending?'Future':'Effective',r.role]);
  for(const d of pairs.values())sheets.Teammates.push([...key(d),team(d.team),b.identify(d.a),b.identify(d.b),d.shared,d.qa,d.qb,d.wa,d.wb,d.pa,d.pb]);
  for(const v of all){
    for(const k of ['drivers','constructors'])for(const d of v[k])
      sheets[k==='drivers'?'All-time drivers':'All-time teams'].push([sn(v.series),d.id,d.name,d.years,...values(d),d.best,d.partial?'Yes':'No']);
    for(const r of v.records)for(const h of r.holders)sheets.Records.push([sn(v.series),r.label,r.value,h.name,h.where,r.unit]);
  }
  for(const h of honours)sheets['Hall of Fame'].push([...key(h),b.identify(h.champion),team(h.constructor)]);
  for(const h of b.legacy)sheets['Hall of Fame'].push([...key(h),h.champion,null]);
  return careerWorkbook(sheets);
}

function careerWorkbook(sheets) {
  const enc=new TextEncoder(),parts=[],directory=[];
  let offset=0;
  // Store-only ZIP. Write each XML part once and keep a small directory.
  const crcTable=Uint32Array.from({length:256},(_,x)=>{
    for(let i=0;i<8;i++)x=(x>>>1)^((x&1)?0xedb88320:0);
    return x;
  });
  const u16=x=>[x&255,(x>>>8)&255],u32=x=>[...u16(x),...u16(x>>>16)];
  function part(path,xml){
    const name=enc.encode(path),bytes=enc.encode('<?xml version="1.0" encoding="UTF-8"?>'+xml);
    let crc=-1;
    for(const v of bytes)crc=crcTable[(crc^v)&255]^(crc>>>8);
    const info=[20,0,0,0,0,0,0,0,33,0,...u32(crc^-1),...u32(bytes.length),...u32(bytes.length),...u16(name.length),0,0];
    const header=Uint8Array.from([80,75,3,4,...info,...name]);
    directory.push(Uint8Array.from([80,75,1,2,20,0,...info,...Array(10).fill(0),...u32(offset),...name]));
    parts.push(header,bytes);offset+=header.length+bytes.length;
  }
  const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const rels=items=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    items.map(([kind,file],i)=>`<Relationship Id="r${i+1}" Type="${rel}/${kind}" Target="${file}"/>`).join('')+'</Relationships>';
  const titles=Object.keys(sheets),sheet=i=>'worksheets/sheet'+(i+1)+'.xml';
  const type=(file,what)=>`<Override PartName="/xl/${file}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${what}+xml"/>`;
  part('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
    type('workbook.xml','sheet.main')+type('styles.xml','styles')+titles.map((_,i)=>type(sheet(i),'worksheet')).join('')+'</Types>');
  part('_rels/.rels',rels([['officeDocument','xl/workbook.xml']]));
  part('xl/_rels/workbook.xml.rels',rels([...titles.map((_,i)=>['worksheet',sheet(i)]),['styles','styles.xml']]));
  part('xl/workbook.xml',`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${titles.map((n,i)=>`<sheet name="${n}" sheetId="${i+1}" r:id="r${i+1}"/>`).join('')}</sheets></workbook>`);
  const colours=['142139','8237C0','FFDC78','D7E0ED','EBA876'];
  part('xl/styles.xml',`<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${colours.map(c=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`).join('')}</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf/>${colours.map((_,i)=>`<xf fontId="${i<2?1:0}" fillId="${i+2}" borderId="0" numFmtId="0" xfId="0" applyFill="1" applyFont="1"/>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  const xml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const column=i=>(i>=26?column(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26);
  titles.forEach((name,i)=>{
    const rows=sheets[name],cols=rows[0].map((h,k)=>{
      let width=String(h).length+4;
      for(const row of rows.slice(1,100))if(typeof row[k]==='string')width=Math.max(width,row[k].length+2);
      return `<col min="${k+1}" max="${k+1}" width="${Math.min(name==='Overview'?118:52,Math.max(width,9))}" customWidth="1"/>`;
    }).join('');
    const data=rows.map((row,j)=>`<row r="${j+1}">${row.map((cell,k)=>{
      if(cell==null)return '';
      const v=cell.value??cell,style=j?cell.style||0:1;
      const tag=`<c r="${column(k)}${j+1}" s="${style}"`;
      return tag+(typeof v==='number'?`><v>${v}</v></c>`:` t="inlineStr"><is><t>${xml(v)}</t></is></c>`);
    }).join('')}</row>`).join('');
    const pane=name==='Matrix'?'xSplit="3" ySplit="1" topLeftCell="D2" activePane="bottomRight"':'ySplit="1" topLeftCell="A2" activePane="bottomLeft"';
    const filter=name==='Overview'?'':`<autoFilter ref="A1:${column(rows[0].length-1)}${rows.length}"/>`;
    part('xl/'+sheet(i),`<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ${pane} state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${data}</sheetData>${filter}</worksheet>`);
  });
  const n=directory.length,end=Uint8Array.from([80,75,5,6,0,0,0,0,...u16(n),...u16(n),...u32(directory.reduce((a,x)=>a+x.length,0)),...u32(offset),0,0]);
  return new Blob([...parts,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
