// Words for relationships and paddock politics. The simulation decides what happens and stores only ids and numbers.
// Everything a person says is written here, so a line can be reworded without touching a save. No DOM: the tests read it.
const politicsCopy=(()=>{
  const last=name=>(name||'').split(' ').slice(1).join(' ')||name||'';
  // The same weekend always reads the same: a variant is picked by the item's number, not by chance.
  const pick=(list,n=0)=>Array.isArray(list)?list[Math.abs(Math.floor(n))%list.length]:list;
  const fill=(text,x)=>(text||'').replace(/\{(\w+)\}/g,(m,k)=>x[k]??m);
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const count=(n,noun)=>n+' '+noun+(n===1?'':'s');
  const number=n=>['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][n]||String(n);
  // A line that states a fact is chosen by that fact. The simulation passes what is true (who leads on points, who the
  // garage works for, what happened last time out) and the words follow it. tests/truth_test.js holds every line to that.

  // ---------- Decisions on your desk ----------
  // Each option: the button, what you do, and what it is likely to cost or bring.
  const answers={
    public:['Say it in public','Tell the press exactly what was agreed.','The fans will back you. {boss} will not enjoy reading it.'],
    private:['Take it to {boss}','Ask the team to put it right, behind closed doors.','You may be owed something. You may be told to move on.'],
    accept:['Let it go','Say nothing more about it.','{boss} will be grateful, and may ask you again.'],
    explore:['Look at other teams','Ask your agent to find out who would have you.','{boss} will hear about it if word gets out.']
  };
  const grievance='If you don’t answer before the next race, the team takes it as accepted.';
  const decisions={
    betrayal:{kicker:'Team orders',title:'{other} kept your place',wait:grievance,options:answers,
      text:['You let {other} past at {track} on one condition: if the car ahead got away, the place came back. It got away. {other} was told to give it back, and stayed in front.',
        'The deal at {track} was simple. {other} goes through, and gives the place back if it doesn’t work. It didn’t work. {other} kept it anyway.']},
    promise:{kicker:'Broken promise',wait:grievance,options:answers,
      // the second part of the key is how the promise was broken
      kinds:{
        lead:['Number one in name only','Your contract makes you the lead driver at {team}. The garage is working for {mate}.'],
        'lead/order':['Number one in name only','Your contract makes you the lead driver at {team}. The pit wall still moved you aside for {mate}.'],
        equal:['So much for equal treatment','{boss} promised you the same treatment as {mate}. The garage is working for {mate}.'],
        'equal/order':['So much for equal treatment','{boss} promised you the same treatment as {mate}. Then you were told to move over, because {mate} comes first.'],
        'equal/part':['So much for equal treatment','{boss} promised you the same treatment as {mate}. The latest new part went to {mate}, and it wasn’t the first sign of a favourite.'],
        parts:['The new parts went to the other car','Your contract puts new parts on your car first. {mate} has the latest one, and you don’t.'],
        car:['This is not the car you were promised','You signed for a car in the top {goal}. {boss} gave you their word on it. {rank}'],
        exit:['Your way out is closed','The car missed the mark in your contract, so you should be free to go. {boss} says the clause does not apply.'],
        upgrade:['The next part was yours','{boss} gave you their word that you would get the next new part. It is on {mate}’s car.'],
        favour:['The favour was never returned','{boss} owed you the next call. It came, and it went against you.'],
        noorders:['No more orders, they said','{boss} promised not to ask you to move over this season. The pit wall asked anyway.']
      }},
    order:{kicker:'Team orders',title:'{boss} wants a word',wait:'Stay away and {boss} will draw their own conclusions.',
      text:{swap:'You were asked to let {other} past, and stayed ahead.',hold:'You were told to stay behind {other}, and went for the place.',return:'You were told to give the place back to {other}, and kept it.'},
      said:{swap:'You agreed on the radio to let {other} past, then stayed ahead.',hold:'You agreed on the radio to stay behind {other}, then went for the place.',return:'You agreed on the radio to give the place back to {other}, then kept it.'},
      title2:' {other} is fighting for the championship.',gained:' You finished ahead.',
      options:{sorry:['Apologise','Tell {boss} it won’t happen again.','Repairs some of the damage.'],
        reason:['Explain yourself','Say what you saw from the car.','Works on a principal who already trusts you.'],
        defiant:['Stand by it','You were hired to race.','The fans will like it. {boss} won’t.']}},
    clash:{kicker:'Incident',title:'You and {other} collided',wait:'Leave it, and it will be remembered.',
      text:{guilty:'The stewards put it down to you.',even:'The stewards called it a racing incident.',victim:'The stewards put it down to {other}.'},
      out:{guilty:' It ended {other}’s race.',even:' It ended a race early.',victim:' It ended your race.'},mates:' {boss} is not pleased with either of you.',
      options:{mend:['Call {other}','Clear it up before it grows.','Cools things down.'],guilty:['Apologise to {other}','Say it was your mistake.','Costs some pride. Cools things down.'],
        blame:['Blame {other}','Say it in front of the cameras.','Makes a rival of {other}.'],shrug:['Leave it','These things happen in racing.','No fuss, and no friends made.']}},
    truce:{kicker:'Private message',title:'{other} wants to clear the air',wait:'No answer will be taken as a no.',
      text:['{other} has asked for ten minutes before the next race, to talk about what is going on between you.','A message from {other}: “We should talk before this gets any worse.”'],
      options:{shake:['Meet and shake hands','Put it behind you both.','The rivalry cools.'],refuse:['Turn it down','You have nothing to say.','It gets worse from here.']}},
    exit:{kicker:'Contract clause',title:'You are free to leave',wait:'If you don’t use the clause now, it lapses.',
      text:'Your contract lets you go at the end of the season if the car is not in the top {goal}. It is P{at}. {boss} has confirmed the clause stands.',
      options:{leave:['Use the clause','End your contract after this season and see who calls.','{boss} will take it badly.'],stay:['Stay','Tell {boss} you still believe in this team.','Goes down well. The clause is gone.']}}
  };
  const outcomes={
    betrayal:{public:'You told the press what had been agreed, word for word. {other} called it unnecessary. {boss} rang an hour later.',
      heard:'{boss} listened, then agreed that you are owed something. You have a new promise.',again:'{boss} listened, and stood by what you were already promised.',unheard:'{boss} said the team’s result came first, and that the matter was closed.',
      accept:'You shook {other}’s hand and left it there. {boss} noticed.'},
    promise:{public:'You told the press what had been promised, and what had happened instead. {boss} rang an hour later.',
      heard:'{boss} listened, then agreed that you are owed something. You have a new promise.',again:'{boss} listened, and stood by what you were already promised.',unheard:'{boss} said that plans change, and that the matter was closed.',
      accept:'You told {boss} you understood. It was noticed.'},
    explore:'Your agent made some calls.',leaked:' Word got out before the weekend.',quiet:' Nobody in the press knows.',
    order:{sorry:'{boss} accepted the apology.',ok:'{boss} heard you out and let it go.',no:'{boss} was not convinced.',defiant:'You told {boss} you would do the same again.'},
    clash:{mend:'You and {other} talked it through.',guilty:'You told {other} it was your mistake. It helped.',blame:'You gave the cameras your side of it. {other} has seen the clip.',shrug:'You left it there.'},
    truce:{shake:'You shook hands. It is a start.',refuse:'You turned it down. {other} won’t ask again soon.'},
    exit:{leave:'It is done. You are free at the end of the season.',stay:'{boss} was pleased, and a little surprised.'}
  };

  // ---------- Press conferences ----------
  // A key with a slash is the same question when something else is true. ask() picks it from what the simulation passed.
  const questions={
    barb:['{other} had a few things to say about you this week. Have you seen it?','You will have read what {other} said. Your answer?'],
    order:['You let {other} through today. Whose idea was that?','The team moved you aside for {other}. Are you happy with that?'],
    'order/hold':['You were told to stay behind {other} at the end, and you did. Was that the right call?','The team asked you to hold station behind {other}. Are you happy with that?'],
    defied:['The team asked you to move over for {other}, and you didn’t. Why?','We all heard the call. You stayed ahead of {other}. What happened?'],
    'defied/hold':['The team told you to stay behind {other}, and you went for the place. Why?','We all heard the call to hold station behind {other}. You raced anyway. What happened?'],
    kept:['You were asked to give the place back to {other}. You kept it. Why?','{other} expected that place back. What do you say?'],
    'clash/guilty':['You and {other} touched today. The stewards say it was down to you. Do you agree?','Another look at the contact with {other}. Would you do it differently?'],
    clash:['What did you make of {other}’s driving today?','You and {other} touched. How did you see it?'],
    parts:['{other} had the new parts this weekend, and you didn’t. How does that sit with you?','There was one set of new parts, and it went to {other}. Fair?'],
    win:['You won today. What made the difference?','A win. What does it do for your season?'],
    'win/again':['That is win number {n} of the season. What are you doing right?','Another win. Is anybody going to stop you?'],
    podium:['P{pos} today. Is that where this {car} belongs?','A podium. How much more is there to come?'],
    out:['Not the race you wanted. What happened out there?','Your race ended early today. Talk us through it.'],
    mateAhead:['{other} has finished ahead of you {num} times in a row. What is the difference?','That is {num} in a row to {other}. Is it a worry?'],
    mateBehind:['You have beaten {other} {num} times in a row. Are you the number one now?','{Num} in a row over {other}. Does the team treat you differently?'],
    'mateBehind/first':['You have beaten {other} {num} times in a row, and the team is built around you. Is the job done?','{Num} in a row over {other}. Do you still see {other} as a rival?'],
    rival:['People say you and {other} don’t get on. Is it personal?','There is some history between you and {other}. Does it matter to you?'],
    'rival/road':['You and {other} keep finding each other on track. Is it personal?','Another race close to {other}. Is there a history?'],
    'title/lead':['You lead {other} by {pts}. Is it yours to lose?','{Pts} clear of {other}. Can you hold on?'],
    title:['{Pts} behind {other}. Can you still win this?','{other} is {pts} ahead. Do you believe it can be done?'],
    'title/level':['You and {other} are level on points. What decides it from here?'],
    future:['Your contract is running out. Where will you be next year?','There is talk about your future. Can you clear it up?'],
    drought:['{Num} races without a point. What is going wrong?','Another weekend without points. Is the pressure getting to you?'],
    start:['A new season. What should people expect from you?','One race down. What is the target this year?'],
    mate:['How are you and {other} getting on?','What is {other} like to share a garage with?'],
    'status/clear':['The team looks built around you these days. Is that how it feels?'],
    'status/first':['From outside, the garage seems to lean your way. Is that how it feels?'],
    status:['From outside, {other} seems to get the better of the garage. Do you agree?'],
    next:['What is realistic at the next race?','Where do you go from here?'],
    car:['Is the car good enough?','Is this car where you need it to be?'],
    'car/top':['Is this one of the best cars on the grid?','Does this car give you everything you need?'],
    'car/spec':['Are you happy with the {car}?','Does the {car} do what you want it to?'],
    quiet:['A quiet weekend for you. What did you take from it?','Not many headlines for you today. A fair reflection?']
  };
  const variant=z=>({order:z.hold&&'hold',defied:z.hold&&'hold',clash:z.guilty&&'guilty',win:z.n>1&&'again',mateBehind:z.first&&'first',rival:z.road&&'road',
    title:!z.gap?'level':z.rank===1&&'lead',status:z.first&&(z.clear?'clear':'first'),car:z.rank===0?'spec':z.rank<=2&&'top'})[z.q];
  const choose=(list,z,k='')=>{const v=variant(z),key=k||z.q;return v&&list[key+'/'+v]!==undefined?list[key+'/'+v]:list[key];};
  const tones={
    praise:['Be generous','Cools things with {other}.'],jab:['Hit back','Stokes the rivalry with {other}.'],
    own:['Take responsibility','The garage respects it.'],team:['Credit the team','Goes down well inside the team.'],
    blame:['Question the team','Puts pressure on the factory, and on you.'],demand:['Push for more','{boss} may not like being asked in public.'],
    pledge:['Make a promise','Good if you deliver it. Bad if you don’t.'],open:['Leave the door open','Other teams will hear it. So will {boss}.'],
    stay:['Commit to the team','{boss} will remember it.'],dodge:['Give nothing away','No harm done. The fans want more.']
  };
  // What you promise the press: checked against the next result
  const claims={podium:'a podium at the next race',beat:'to beat {other} at the next race',points:'points at the next race',top12:'a top 12 at the next race'};
  // An answer with a slash belongs to the question with the same ending
  const quotes={
    barb:{praise:'I have a lot of respect for {other}. I’ll leave it at that.',jab:'If {other} drove as well as {other} talks, we would have a problem.',dodge:'I don’t read any of it.'},
    order:{team:'The team asked, and I understood why. We win together.',demand:'I did my part. Next time I expect it to go the other way.',dodge:'That stays inside the team.'},
    defied:{own:'I made that decision in the {car}. If it was wrong, that’s on me.',demand:'I’m here to race, not to follow. The team knows that.',dodge:'We’ll talk about it inside.'},
    kept:{own:'I should have given it back. I’ll speak to {other}.',jab:'If {other} wants the place, there is a way to take it.',dodge:'I saw a race, and I raced.'},
    clash:{own:'My mistake. I’ll tell {other} the same.',praise:'Hard racing. {other} would say the same.',jab:'{other} seems to think the track is private property.',dodge:'I haven’t seen the replay yet.'},
    parts:{team:'If it helps the team learn faster, I’m fine with it.',demand:'I’d like to know what I have to do to go first.',blame:'It says a lot about how things are done here.'},
    win:{team:'This one belongs to everybody in that garage.',pledge:'Ask me again when I’m on the podium next time.',own:'I’ve worked for this, and I’m going to enjoy it tonight.'},
    podium:{team:'We got everything right today. This is for the people in the garage.',pledge:'There is more to come. Watch the next one.',own:'I got the most out of it today, and that’s my job.'},
    out:{own:'That was down to me. I’ll learn from it.',blame:'We gave ourselves no chance today. The team has to look at that.',team:'I feel for the crew. They deserved to see it finish.',dodge:'We’ll look at the data first.'},
    mateAhead:{praise:'{other} is doing a better job at the moment. Fair play.',pledge:'It ends at the next race.',demand:'Give us the same treatment, then ask me again.',own:'I have to find more. It’s as simple as that.'},
    mateBehind:{praise:'{other} is closer than it looks. It keeps me honest.',demand:'Results should count for something when the calls are made.',own:'I still have to go out and do it every weekend.',team:'We share everything. That’s how it should be.'},
    rival:{praise:'I have no problem with {other}. We race hard, that’s all.',jab:'Ask {other}. I’m not the one with a problem.',dodge:'I race everyone the same way.'},
    'rival/road':{praise:'I enjoy racing {other}. It’s never dull.',jab:'I’ll stop meeting {other} on track when {other} stops getting in the way.',dodge:'I race everyone the same way.'},
    title:{pledge:'I’ll be on the podium at the next one, and then we’ll see.',team:'This garage deserves it. We’ll fight to the last lap.',jab:'One of us is losing sleep over it, and it isn’t me.'},
    'title/lead':{pledge:'I’ll be on the podium at the next one, and then we’ll see.',team:'This garage deserves it. We’ll fight to the last lap.',jab:'I’d rather be me than {other} right now.'},
    future:{stay:'I want to stay here. That’s my answer.',open:'I listen to everybody. That’s normal.',dodge:'You’ll know when there is something to know.'},
    drought:{own:'I haven’t been good enough. I know that.',blame:'I can only drive the {car} I’m given.',pledge:'We’ll have points at the next race.'},
    start:{pledge:'You’ll see us in the points, and soon.',team:'We’ve worked hard all winter. I want to pay that back.',own:'A step forward every weekend. From me, first of all.'},
    mate:{praise:'{other} is the best kind of team-mate. Quick, and honest.',jab:'We’re not here to be friends.',dodge:'Fine. Next question.'},
    status:{demand:'I’d like the same chance as {other}. No more, no less.',team:'We’re one garage. That’s how I see it.',dodge:'You would have to ask {boss}.'},
    'status/first':{demand:'It should be clear to everybody who this team is counting on.',team:'We’re one garage. That’s how I see it.',dodge:'You would have to ask {boss}.'},
    'status/clear':{demand:'It should be clear to everybody who this team is counting on.',team:'We’re one garage. That’s how I see it.',dodge:'You would have to ask {boss}.'},
    next:{pledge:'Points. That’s the minimum.',team:'Everybody here is pushing. We’ll be ready.',dodge:'Ask me on Sunday.'},
    car:{team:'It will be. I trust the people who are working on it.',blame:'No. And everybody here knows it.',own:'There is more in it than I’ve been getting out.',dodge:'It has four wheels. We’ll see.'},
    'car/top':{team:'It’s a very good car. The factory has been brilliant.',blame:'It could be better still. The factory knows where.',own:'There is more in it than I’ve been getting out.',dodge:'It has four wheels. We’ll see.'},
    'car/spec':{team:'The crew gives me a good one every weekend. I can’t ask for more.',own:'There is more in it than I’ve been getting out.',dodge:'It has four wheels. We’ll see.'},
    quiet:{team:'We did our job, all of us. That counts.',demand:'I want more weekends where we go for it.',own:'I left something on the table. I’ll find it.'}
  };
  // A pledge made in a longer answer has to match what the promise is actually about
  const pledged={podium:'Put me down for a podium at the next race.',beat:'{other} won’t finish ahead of me at the next one.',points:'We’ll score at the next race. You can quote me.',top12:'We’ll be in the top 12 next time. You can quote me.'};
  const reactions={
    praise:'It was the line everybody used. {other} saw it.',jab:'It was the only thing anybody quoted. {other} has seen it.',own:'The garage appreciated it.',team:'{boss} appreciated that. So did the crew.',
    blame:'The factory has read it too.',pledge:'It’s in print now: {claim}.',open:'The phones started within the hour.',stay:'{boss} thanked you for it.',dodge:'They moved on to somebody else.',
    demandOk:'{boss} took the point.',demandNo:'{boss} said that these things are not decided in the press.'
  };

  // ---------- Private conversations ----------
  // [label, what you say, yes, no]
  const topics={
    status:['Ask where you stand','“Tell me honestly. Where do I stand here?”'],
    parts:['Ask for the next new part','“When the next new part comes, I want it on my car.”','“All right. The next one is yours. You have my word.”'],
    equal:['Ask for equal treatment','“I’m not asking for more than {mate} gets. Just the same.”','“Fair enough. {equal}, from now on.”','“I decide what’s fair in this garage.”'],
    orders:['Ask for no more team orders','“Don’t ask me to move over this year.”','“You have my word. You won’t hear that call this season.”','“If the team needs you to move, you’ll move.”'],
    future:['Ask about next season','“I’d like to know what you’re planning for my seat.”'],
    release:['Ask to be released','“I think it’s better for both of us if I leave at the end of the year.”','“I won’t keep a driver who doesn’t want to be here. You can go after the last race.”','“You signed a contract. I expect you to see it through.”'],
    back:['Offer your support','“Whatever the team needs from me this year, you have it.”','“That means a lot. I’ll make sure the whole garage knows it too.”'],
    sorry:['Apologise for the order','“I got it wrong. It won’t happen again.”','“Good. Then let’s forget about it.”'],
    debrief:['Stay for the full debrief','“Let’s go through all of it. I’ve got time.”','{name} pulled up a second chair. You were there until ten.'],
    credit:['Thank the crew','“I know how much work goes into this. Thank everybody for me.”','{name} did. You could hear it from the corridor.'],
    'credit/perfect':['Thank the crew','“That {car} was perfect last time out. Tell everybody.”'],
    fault:['Question the calls','“We could have done more with the strategy last time. I want sharper calls.”','{name} said little, and went back over every call. The next race will be sharper.'],
    air:['Clear the air','“Whatever this is, let’s end it here.”','{other} thought about it, then held out a hand.','{other} heard you out, and walked off.'],
    pact:['Agree to race clean','“We leave each other room this year. Always.”','“Deal. But it goes both ways.”','“I’ll race you like I race everyone.”'],
    respect:['Pay a compliment','“For what it’s worth, I rate you as a driver.”','{other} hadn’t expected it.'],
    'respect/drive':['Pay a compliment','“That was a proper drive last time out.”'],
    needle:['Get under their skin','“Big year for you. No pressure.”','{other} laughed, but not with the eyes.','{other} smiled and said nothing. That one missed.'],
    'needle/beaten':['Get under their skin','“You looked a bit lost in the last sector last time out.”'],
    'needle/ahead':['Get under their skin','“Enjoy it while it lasts.”']
  };
  // Why the principal won't promise you the next part
  const refusals={
    taken:'“The next one is promised to {mate}. I don’t go back on that.”',
    points:'“Parts go where the points are. {mate} has {theirs}, you have {yours}. Change that, and ask me again.”',
    trust:'“You and I have to trust each other first. Ask me again when we do.”',
    level:'“There’s nothing between you and {mate} on points. I won’t promise it to one of you.”',
    fair:'“You have the points, {yours} to {theirs}. I know that. But I won’t promise this one to one side of the garage.”',
    open:'“You have the points, {yours} to {theirs}. I know that. But I’ll decide when the part is here, not before.”',
    edge:'“The garage already leans your way, and you have the points. You don’t need a promise on top of that.”'
  };
  // Where you stand: who the garage works for, and what the points say when they say something else
  const standing=(r,mate)=>{
    const lean=Math.round(r.lean),ahead=r.yours>r.theirs,behind=r.yours<r.theirs,score=r.yours+' to '+r.theirs;
    if(lean>=38)return '“You’re the one we build around. Everybody here knows it.”';
    if(lean>=14)return behind?'“You have the edge here. '+last(r.rival)+' has more points, so don’t take it for granted.”':'“Right now, you have the edge. Keep it.”';
    if(lean>-14)return ahead?'“In this garage, you’re level for now. On points you’re ahead, '+score+'. I’ve noticed.”':
      behind?'“In this garage, you’re level for now. On points, '+last(r.rival)+' is ahead, '+r.theirs+' to '+r.yours+'. Results decide it.”':'“You’re level. Results decide it.”';
    return (lean>-38?'“At the moment, '+mate+' has the edge.':'“'+mate+' comes first. I won’t pretend otherwise.')+(ahead?' I know you have more points. Points aren’t all I look at.”':'”');
  };
  // the same steps as the trust shown on the screen
  const trusted=v=>['“And we have a problem, you and I.”','“And between us, something needs repairing.”','“I need to see a bit more from you.”','“I’m happy with your work.”','“And I trust you completely.”'][step(v,[34,48,62,82])];
  const evasive=cars=>'“You’re '+(cars>2?'all':'both')+' very important to this team.” Not quite an answer.';

  // ---------- Promises ----------
  // [title, what it means, how it reads inside a sentence]
  const promises={
    lead:['Number one status','The garage works for you first, and you are not moved aside.','number one status'],
    equal:['Equal treatment','Nobody comes first. Where there are new parts, you take turns.','equal treatment'],
    parts:['New parts first','A new part goes on your car before the other one.','new parts first'],
    car:['A car in the top {goal}','Checked against the development table after round 8.','a car in the top {goal}'],
    exit:['An exit clause','Free to leave after the season if the car is outside the top {goal} at round 8.','an exit clause'],
    upgrade:['The next new part','It goes on your car before the other one.','the next new part'],
    favour:['The next call','The next close call on the pit wall goes your way.','the next call on the pit wall'],
    noorders:['No more team orders','You are not asked to move over this season.','no more team orders']
  };
  const asks={lead:'Number one status',equal:'Equal treatment',parts:'New parts first',car:'A car in the top {goal}',exit:'Exit clause'};
  const states={open:'Open',kept:'Kept',broken:'Broken',void:'Lapsed'}, via={contract:'In your contract',talk:'In private',order:'In return for an order',amends:'To make up for something'};
  // A label belongs to the number on the screen, which is rounded. 61.6 reads as 62, so it is named as 62.
  const step=(v,at)=>at.filter(x=>Math.round(v)>=x).length;
  const wordLabel=w=>['Promises mean little here','Promises come and go','Usually keeps promises','Keeps promises'][step(w,[45,62,80])];

  // ---------- People ----------
  const characters={
    Maverick:'Big ego, own rules. Hard to give orders to.',Superstar:'Expects to be the centre of the team.','Model professional':'Does the job, takes the call, says the right thing.',
    Firebrand:'Quick to attack, on track and off it.','Team player':'Puts the team first and expects others to.',Careerist:'Always looking at the next move.','Easy-going':'Little ego. Hard to offend.',
    Driven:'Wants titles, and soon.','Free spirit':'Does things their own way. Not always on time.',Professional:'Reliable, and careful with words.',Loyalist:'Stays when others would leave.',Fighter:'Won’t give up a place without contact.',Proud:'Remembers a slight.',Balanced:'No sharp edges.'
  };
  const trust=v=>['Broken','Strained','Fair','Good','Full trust'][step(v,[34,48,62,82])];
  const bond=v=>['Hostile','Cold','Neutral','Friendly','Close'][step(v,[30,44,58,76])];
  const rivalry=h=>['Quiet','Friction','Rivals','Feud','Open war'][step(h,[20,40,60,80])];
  // good, neither or bad: the same steps as the words
  const tone={view:v=>step(v,[44,58])-1,trust:v=>step(v,[48,62])-1,word:v=>step(v,[45,62])-1};
  // x: what this series has. Junior teams have no new parts, karts have no pit stops and no team orders.
  const garage=(value,mate,x={pits:true,parts:true})=>{
    const lean=Math.round(value);
    const goods=[x.pits&&'pit stops',x.parts&&'new parts'].filter(Boolean),both=goods.join(' and ');
    return lean>=38?['The garage works for you',x.pits?'You get first call on pit stops'+(x.parts?', the sharper crew and new parts first.':' and the sharper crew.'):'When it matters, the team backs you.']:
      lean>=14?['The garage leans your way',both?'Close calls on '+both+' tend to go to you.':'When it’s close, the team tends to back you.']:
      lean>-14?['An even garage',both?'Close calls on '+both+' go either way.':'Nobody comes first here.']:
      lean>-38?['The garage leans towards '+mate,both?'Close calls on '+both+' tend to go to '+mate+'.':'When it’s close, the team tends to back '+mate+'.']:
      [mate+' comes first',both?mate+' gets first call on '+both+', and you may be asked to move over.':'When it matters, the team backs '+mate+'.'];
  };
  // How a principal tends to run a garage. What it means for you is on the garage card.
  const manner=(authority,fair)=>(authority>=80?'Runs the team with a firm hand. ':authority>=64?'Expects to be listened to. ':'Prefers to talk things through. ')+
    (fair>=75?'Tries to treat every driver the same.':fair>=55?'Will back one driver over another, within reason.':'Likes to build a team around one driver.');
  const reasons={clash:'Contact on track',title:'Championship fight',duels:'Wheel to wheel',press:'Words in the press',mates:'Same garage',betrayal:'A place not given back',order:'Team orders',seat:'A seat lost',juniors:'Old junior rivals'};
  // a count belongs to incidents, not to a title fight or a shared garage that simply goes on
  const lasting=['title','mates','juniors','seat'];
  const reason=w=>reasons[w.k]+(w.n>1&&!lasting.includes(w.k)?' ×'+w.n:'')+' · '+w.year;
  const reputations={
    outspoken:['Outspoken','You settle things in public. Principals who like control are wary of that, but they think twice before breaking a promise to you.'],
    difficult:['Hard to manage','You don’t do what the pit wall says. It asks you less often, and trusts you less.'],
    restless:['Half out of the door','Everybody knows you listen to other teams. Principals hesitate to build around you.'],
    loyal:['Team first','Principals everywhere like how you handle things. It also makes you the first one asked to move over.'],
    discreet:['Discreet','You keep trouble behind closed doors. Principals like that, and find it easier to let a promise slip.'],
    '':['No clear reputation yet','How you handle trouble decides what other teams think of you, for the rest of your career.']
  };

  // ---------- What changed ----------
  const traits={professionalism:'Professionalism',ego:'Ego',loyalty:'Loyalty',ambition:'Ambition',aggression:'Aggression',feedback:'Feedback'};
  const reps={voice:['More outspoken','More discreet'],yields:['More of a team player','Harder to manage'],roam:['More likely to leave','More settled']};
  // One row for the list under a decision: label, before, after, and whether it is good news
  function change(c,me,name) {
    const n=id=>last(name(id))||'';
    if(c.t==='view') {
      if(c.b===me)return {text:c.a.startsWith('boss/')?n(c.a)+'’s trust in you':n(c.a)+'’s view of you',from:c.from,to:c.to,good:c.to>c.from};
      if(c.a===me)return {text:'Your view of '+n(c.b),from:c.from,to:c.to,good:c.to>c.from};
      return null;
    }
    if(c.t==='heat')return c.a===me||c.b===me?{text:'Rivalry with '+n(c.a===me?c.b:c.a),from:c.from,to:c.to,good:c.to<c.from}:null;
    if(c.t==='lean')return c.a===me?{text:'Your standing in the garage',from:c.from,to:c.to,good:c.to>c.from,signed:true}:null;
    if(c.t==='mood')return c.a===me?{text:'Supporter mood',from:c.from,to:c.to,good:c.to>c.from}:null;
    if(c.t==='word')return {text:n(c.a)+'’s reputation for keeping promises',from:c.from,to:c.to,good:c.to>c.from};
    if(c.t==='promise')return c.a===me?{text:'New promise: '+promises[c.k][2],good:true}:null;
    if(c.t==='rep')return c.a===me&&Math.abs(c.to-c.from)>=.3?{text:'Reputation: '+reps[c.k][c.to>c.from?0:1].toLowerCase(),good:null}:null;
    if(c.t==='trait')return c.a===me&&c.to!==c.from?{text:traits[c.k]||cap(c.k),from:c.from,to:c.to,good:null}:null;
    return null;
  }

  // ---------- The paddock's diary ----------
  const diary={
    promiseKept:'{boss} kept a promise to {who}: {promise}.',promiseBroken:'{boss} broke a promise to {who}: {promise}.',
    heard:'{who} complained to {boss} in private, and was heard.',unheard:'{who} complained to {boss} in private. Nothing changed.',
    letGo:'{who} let it go.',spoke:'{who} criticised {target} in public.',looking:'{who} is looking at other teams, and word is out.',quietLook:'{who} asked an agent to look at other teams.',
    truce:'{who} and {other} cleared the air.',exit:'{who} used an exit clause to leave {team} at the end of the season.',released:'{team} will let {who} go at the end of the season.',
    pact:'{who} and {other} agreed to race each other cleanly.',pactBroken:'Contact ended the agreement between {who} and {other}.',
    clash:'{who} hit {other}.',clashEven:'{who} and {other} collided.',clashOut:'{who} took {other} out of the race.',
    defied:'{who} was told to let {other} past, and didn’t.',defiedHold:'{who} was told to stay behind {other}, and didn’t.',
    given:'{who} gave the place back to {other}, as agreed.',caught:'{other} moved over, and {who} made it count.',kept:'{who} refused to give a place back to {other} at {track}.',order:'{who} moved over for {other}.',
    claimKept:'{who} promised the press {claim}, and delivered.',claimMissed:'{who} promised the press {claim}, and fell short.',
    summit:'{boss} sat {who} and {other} down to talk.',dig:'{who} had a dig at {other} in the press.',feud:'It has boiled over between {who} and {other}.',
    numberOne:'The {team} garage now works for {who} first.',firstPart:'{who} got the new {part} before {other}.',leaving:'{who} will leave {team} for {to}.',dropped:'{who} lost the {team} seat to {other}.'
  };
  // Conversations and quiet enquiries only the people in the room know about
  const secret=['heard','unheard','quietLook','letGo'];
  // x: how to look up a club, a circuit and a principal
  function entry(n,x) {
    if(secret.includes(n.k)&&!n.mine)return '';
    const k=n.k==='clash'?n.even?'clashEven':n.out?'clashOut':'clash':n.k==='defied'&&n.hold?'defiedHold':n.k;
    const boss=n.team?x.boss(n.team):'The team',other=last(n.other);
    if(!diary[k])return '';
    return fill(diary[k],{who:last(n.who),other,boss,team:n.team?x.team(n.team):'',to:n.to?x.team(n.to):'',track:n.track||'',part:(n.part||'').toLowerCase(),
      target:other||boss,promise:n.kind?fill(promises[n.kind]?.[2]||'',{goal:n.goal||8}):'',claim:fill(claims[n.goal]||claims.points,{other})});
  }
  // Your own decisions, as a line in your story
  const choices={public:'You went public',private:'You took it to {boss}',accept:'You let it go',explore:'You asked about other teams',sorry:'You apologised',reason:'You explained yourself',defiant:'You stood by it',
    mend:'You made peace',blame:'You blamed {other}',shrug:'You left it',shake:'You shook hands',refuse:'You turned it down',leave:'You used the clause',stay:'You stayed',silence:'You said nothing',
    praise:'You were generous',jab:'You hit back',own:'You took responsibility',team:'You credited the team',demand:'You pushed for more',pledge:'You made a promise',open:'You left the door open',dodge:'You gave nothing away'};
  const moments={betrayal:'{other} kept your place',promise:'A promise was broken',order:'Called in over team orders',clash:'Contact with {other}',truce:'{other} asked to talk',exit:'Your exit clause',defied:'You ignored a team order'};

  // ---------- Putting it together ----------
  const names=x=>({other:last(x.other),boss:last(x.boss),mate:last(x.mate)||'your team-mate',team:x.team,car:x.kart?'kart':'car',
    equal:x.pits===false?'The same for everybody':x.parts===false?'Same calls':'Same parts, same calls',...x.more});
  function decision(q,x) {
    const d=decisions[q.k],f={...names({...x,other:q.x.name}),track:q.x.track||x.track||'',goal:q.x.goal||8,at:q.x.at,pos:q.x.pos};
    if(q.k==='press')return press(q,x);
    let title=d.title,text;
    if(q.k==='promise') {
      [title,text]=d.kinds[q.x.kind+'/'+q.x.why]||d.kinds[q.x.kind];
      if(q.x.mate)f.mate=last(q.x.mate);
      f.rank=q.x.at?'It is P'+q.x.at+'.':'The car is not there.';
    }
    else if(q.k==='order')text=(q.x.said?d.said:d.text)[q.x.call]+(q.x.why==='title'?d.title2:'')+(q.x.gained?d.gained:'');
    else if(q.k==='clash'){const w=q.x.even?'even':q.x.guilty?'guilty':'victim';text=d.text[w]+(q.x.out?d.out[w]:'')+(q.x.mates?d.mates:'');}
    else text=pick(d.text,q.id);
    return {kicker:d.kicker,title:fill(title,f),text:fill(text,f),wait:fill(d.wait,f),
      options:q.options.map(k=>{const [label,line,hint]=(k==='mend'&&q.x.guilty?d.options.guilty:d.options[k]).map(s=>fill(s,f));return {k,label,line,hint};})};
  }
  const said=(q,k,claim)=>k==='pledge'&&claim&&!(q.x.q==='title'||q.x.q==='win'||q.x.q==='podium'&&claim!=='podium')?pledged[claim]:choose(quotes,q.x)?.[k]||quotes[q.x.q]?.[k]||quotes.quiet[k]||'';
  function press(q,x) {
    const z=q.x,pts=count(z.gap||0,'point'),num=number(z.n||0),f={...names({...x,other:z.name}),n:z.n,pos:z.pos,pts,Pts:pts,num,Num:cap(num)};
    return {kicker:'Press conference',title:fill(pick(choose(questions,z),q.id),f),text:'',wait:'Skip it and the press writes its own version.',
      options:z.tones.map(k=>({k,label:tones[k][0],line:'“'+fill(said(q,k,x.claim),f)+'”',hint:fill(k==='pledge'?'You promise '+claims[x.claim||'points']+'. '+tones.pledge[1]:tones[k][1],f)}))};
  }
  // How it went, in a sentence or two
  function outcome(q,choice,r,x) {
    const f={...names({...x,other:q.x.name}),claim:''};
    let s;
    if(q.k==='press') {
      f.claim=r.claim?fill(claims[r.claim],f):'';
      s=choice==='demand'?r.ok?reactions.demandOk:reactions.demandNo:(choice==='praise'||choice==='jab')&&!q.x.name?'It was the line everybody used.':reactions[choice];
    }
    else if(choice==='explore')s=outcomes.explore+(r.offers>0?' '+(r.offers===1?'One team has':cap(number(r.offers))+' teams have')+' made an offer.':r.signed?' Your next contract is already signed, so there was little to discuss.':
      r.open>0?' Nobody new came forward. '+(r.open===1?'The offer you have is':'The offers you have are')+' still on the table.':r.bound?' You are under contract until '+r.bound+', so for now teams can only take note.':
      r.junior?' Other teams know you would listen.':' Nobody has a seat for you yet, but they know you would listen.')+(r.out?outcomes.leaked:outcomes.quiet);
    else if(q.k==='betrayal'||q.k==='promise')s=outcomes[q.k][choice==='private'?r.heard?r.again?'again':'heard':'unheard':choice];
    else if(q.k==='order')s=outcomes.order[choice==='reason'?r.ok?'ok':'no':choice];
    else if(q.k==='clash')s=outcomes.clash[choice==='mend'&&q.x.guilty?'guilty':choice];
    else s=outcomes[q.k][choice];
    return fill(s,f);
  }
  // x.scene: what the last race allows you to say
  function topic(k,x) {
    const z=x.scene||{},v=({credit:z.perfect&&'perfect',respect:z.drive&&'drive',needle:z.beaten?'beaten':z.ahead&&'ahead'})[k];
    const [label,line]=(v&&topics[k+'/'+v]||topics[k]).map(s=>fill(s,names(x)));
    return {label,line};
  }
  function reply(k,r,x) {
    const f={...names(x),name:x.name},[,,yes,no]=topics[k];
    if(k==='status')return r.frank?standing(r,last(r.mate)||f.mate)+' '+trusted(r.trust):evasive(r.cars);
    if(k==='future')return r.text;
    if(k==='parts'&&!r.ok)return fill(refusals[r.why]||refusals.open,{...f,mate:last(r.mate)||f.mate,yours:r.yours,theirs:r.theirs});
    return fill(r.ok===false?no:yes,f);
  }
  const promise=(k,goal)=>promises[k].map(s=>fill(s,{goal:goal||8}));
  const ask=(k,goal)=>fill(asks[k],{goal:goal||8});
  function past(d,x) {
    const f=names({...x,other:d.other});
    if(d.k.startsWith('talk/')){const k=d.k.slice(5);return [fill(topics[k]?.[0]||k,{...f,name:x.name}),d.choice==='yes'?'Agreed':d.choice==='no'?'Turned down':'Done'];}
    if(d.k.startsWith('press/')){const k=d.k.slice(6);return [fill('Press: '+({barb:'a dig from {other}',order:'team orders',defied:'the order you ignored',kept:'the place you kept',clash:'the contact with {other}',parts:'the new parts',win:'your win',podium:'your podium',out:'your early finish',
      mateAhead:'losing to {other}',mateBehind:'beating {other}',rival:'{other}',title:'the title fight',future:'your future',drought:'the points drought',start:'the season ahead',mate:'{other}',status:'who comes first',next:'the next race',car:'the car',quiet:'a quiet weekend'})[k],f),fill(choices[d.choice]||'',f)];}
    if(d.k==='defied')return [fill(moments.defied,f),d.other?({swap:'You stayed ahead of ',hold:'You raced ',return:'You kept the place from '})[d.choice]+f.other:''];
    return [fill(moments[d.k]||'',f),fill(choices[d.choice]||'',f)];
  }
  return {last,fill,decision,outcome,topic,reply,promise,ask,states,via,wordLabel,characters,trust,bond,rivalry,tone,garage,manner,reason,reputations,change,entry,past,claims,promises,questions,tones,quotes,topics,refusals,decisions,diary};
})();
