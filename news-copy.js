// Editorial copy lives outside the simulation and its qualifying worker.
// {tokens} come from the saved issue. The reader escapes the expanded text.
// A line that starts with [name] is only printed when that is true of the story: the conditions are at the end of write().
// Every list keeps lines without a condition, so there is always something to print. An older save has fewer facts in its
// stories; a condition nobody can check counts as false.
function createPaddockCopy() {
  const stories={};
  function story(key,heads,lead,colour){
    stories[key]={heads:heads.split('|'),lead:lead.split('|'),colour:colour.split('|')};
  }
  story('first','{team} hands {who} a first shot in {series}|Meet {who}, the new name at {team}|A fresh face behind the visor of number {num}|The first chapter for {who} starts at {team}|{who} takes the long way to the front',
    'At {age}, {who} has a place at {team} and a number on the entry list. The first {series} outing will give us a proper look at the new pairing.',
    '{background} Qualifying will give the garage its first direct comparison.|{background} The most useful yardstick in the opening rounds will be the other side of the garage.');
  story('newYear','{who} starts a new season in {team} colours|Another crack at {series} for {who}|{team} sets the stage for {who} in {year}|New season, familiar number for {who}|Where does {who} go from here?',
    'Number {num} is back on the {series} grid. {past} {team} will run {who} in {year}.','{background} The standings are back to zero. The team has last year’s results on file.|{background} A winter of changes makes early comparisons particularly interesting.');
  story('step','From {prior} to {series} for {who}|The next rung for number {num}|{team} brings {who} up from {prior}|Promotion secured as {who} joins {team}',
    'A place in {series} is the reward for finishing P{previous} in {prior}. {who} will race for {team} in {year}.','{background} A new field means a new reference point for the rookie.');
  story('reserve','{who} faces a wait for a race seat|Testing duties for {who} as the grid fills up|The comeback route for {who} starts in testing|No place on the starting grid for number {num}',
    '{who} opens {year} in the F1 reserve pool. For now the job is to make an impression during testing.',
    'A driver change during the season could put a reserve straight into the race. The other route back is a contract for next year.');
  story('welcome','The paddock catches up with {who}|All eyes on the next chapter for {who}|Inside the {year} season with {who}',
    'Coverage begins here, with {completed} race results already recorded in the current {series} season. {who} is on our watchlist.',
    'Results and contracts carry over. The news archive starts from this edition.');
  story('preview','{team} sets the winter benchmark|First look at the {year} pecking order|{other} chasing {team} before a wheel turns|The numbers put {team} ahead at launch|Winter honours go to {team}',
    'The opening car index puts {team} first on {score}, with {other} just {margin} index points away. This comparison uses a balanced circuit and leaves driver ability out.',
    'A car that looks ordinary here may be a handful to pass at Monzza. The long straights put a premium on drag and engine power.|The first test for the order will be Sakheer. Braking and tyre wear matter more there than the launch table suggests.');
  story('link','{team} weighs a move for {who}|{who} emerges as an option at {team}|Could {who} take the seat held by {other}?|[contested]{team} looks beyond {other} for next year|A route to {team} opens for {who}|{who} enters the conversation at {team}|[contested]{other} faces fresh competition from {who}|[vacant]{team} looks for somebody to follow {other}|The name that keeps coming up at {team}',
    'Sources in the paddock put {who} on the list for a {start} seat at {team}. The drive in question is currently held by {other}.|{team} is considering {who} for next year, according to people close to the search. {other} has the seat today.',
    'The case for the {age}-year-old rests on {reasonLower}. An agreement would still need both sides to settle on terms.|The interest reaches as far as {origin}. The case for a move centres on {reasonLower}, but other names remain in play.');
  story('callup','{team} casts an eye over F2’s {who}|From P{rank} in F2 to a seat at {team}?|A fast track to F1 could open for {who}|The junior making a case for the {team} drive|[contested]{other} has competition from the junior ranks',
    '{who} is P{rank} in Formula 2 and features among the options for {team} in {start}. {other} currently occupies the seat.',
    'At {age}, the prospect offers a different profile. The question for {team} is how much rookie learning time it can afford.|The scouting case centres on {reasonLower}. A place on the list still leaves a lot of ground to cover.');
  story('longshot','One photograph, two coffees and a rumour about {team}|Why {who} has been linked with {team} overnight|The seating plan that put {who} in the {team} conversation|A borrowed umbrella fuels talk of a move to {team}|A familiar face at the wrong motorhome?|Is the {who} story as thin as it sounds?|One paddock sighting puts {team} in the spotlight',
    'The latest theory has {who} leaving {origin} for {team} in {start}. {clue} That is the entire case so far.',
    'Nobody has produced evidence of a meeting about the seat held by {other}. Take this one with a very large pinch of salt.|It only takes a few steps to get from one hospitality unit to the next. A contract takes rather more work.');
  story('pursuit','{team} link persists for {who}|Still in the frame after round {from}|{who} remains a possibility for {team}|No answer yet on the seat held by {other}',
    'We first reported the connection in round {from}. {who} is still among the names being weighed up for the seat at {team}.',
    'There is still room for talks to go either way. The seat has yet to be committed for next season.');
  story('offer','{team} makes a play for {who} behind closed doors|Talks pick up between {team} and {who}|Could {who} be on the move to {team}?|{who} has a decision to make as {team} circles|Interest from {team} gathers pace',
    'An approach from {team} has put {who} into the picture for {start}. The parties have yet to announce an agreement.',
    'The attraction for the team is {reasonLower}. The next word belongs to the driver.|People around the deal point to {reasonLower}. Terms could still change before a decision.');
  story('extension','{team} wants to keep {who}|Renewal talks open for {who}|{who} and {team} discuss a longer stay|A familiar face tops the list at {team}',
    'A continuation into {start} is on the table for {who}. The case for keeping the partnership together rests on {reasonLower}.',
    'The offer leaves the driver with a choice. News of a signature would settle one of the questions for next year.');
  story('risk','Pressure mounts on {who} at {team}|How much time will {team} give {who}?|[trailing]{other} sets the standard as {who} faces scrutiny|[leading]Ahead of {other}, and still under pressure|The seat at risk inside {team}|A difficult run puts {who} in the spotlight|{team} has a decision to make over {who}|Another uncomfortable debrief for {who}',
    '{riskLine} The contract is up for review this season.',
    '{policy} The next few results could change the picture. No replacement has been announced.|[trailing]{policy} The surest way to ease the pressure is to beat {other}.|[leading]{policy} Beating {other} is a start. The team wants more places from the car.');
  story('recover','{who} takes the heat out of the seat debate|Breathing room for {who} at {team}|The numbers turn back in favour of {who}',
    'The performance pressure on {who} has eased since our round {from} report. The driver is still racing for {team}.',
    'The team will keep assessing the latest results as older ones drop out of the review period.');
  story('reprieve','{who} still in place after a tense spell|The axe stays in the cupboard at {team}|{team} keeps faith with {who} for now|{who} rides out the first wave of speculation',
    'Our round {from} report flagged a vulnerable seat. {who} remains in the car at {team}.',
    'A stay of execution says little about next year. The points and the comparison with the other car still matter.');
  story('cold','Trail goes cold on the {who} story|The {team} move that never caught fire|No breakthrough for {who} at {team}|Silence follows the {who} speculation|The noise around {team} dies down|{who} to {team}? Little to show for it',
    'The link between {team} and {who} has gone quiet since {when}. No agreement emerged in that time.|We have been following the {who} story since {when}. There is still no deal to report at {team}.',
    'We are closing this line of reporting unless fresh evidence emerges.|This is where the trail ends for now. A future approach would be a separate development.');
  story('withdraw','Talks between {team} and {who} end without a deal|The door closes at {team} for {who}|{team} moves on after talks with {who}|No agreement between {who} and {team}',
    'The approach we reported in round {from} is no longer on the table. {who} has not agreed to those terms with {team}.',
    'The two sides can now look at other options.');
  story('sign','{team} signs {who} for {start}|Deal done as {who} joins {team}|{who} commits to {team} through {end}|A new name on the {team} entry for {start}|{team} gets its driver in {who}|{who} secures the {team} seat|{team} names {who} alongside its plans for {start}|The {team} vacancy goes to {who}',
    '{team} has confirmed {who} for {start}. The deal runs through {end} and covers the seat currently held by {other}.|{who} will take over from {other} at {team} in {start}. The contract ends after the {end} season.',
    'The team cited {reasonLower}. {departure}|{departure} That gives the new pairing time to plan for winter testing.');
  story('renew','{who} stays at {team} through {end}|{team} keeps {who} on board|Another season together for {who} and {team}|{who} shuts the door on a winter move|Continuity wins the argument at {team}|{team} locks down the seat of {who}|{who} puts pen to paper for {start}|{team} sticks with a familiar face|{who} agrees fresh terms at {team}|No change of colours for {who}|{team} extends its partnership with {who}|{who} settles the question of next year',
    'The agreement keeps {who} at {team} for {duration}. It comes into effect in {start}.|{who} will keep the same seat in {start}. The new deal with {team} runs through {end}.|{team} has confirmed a renewal for {who}. The new term covers {duration} from {start}.',
    'The team’s case for keeping the driver centres on {reasonLower}. Every rival looking for a driver can cross one name off the list.|The decision gives the engineers a familiar voice for winter development. The deciding factor was {reasonLower}.|{team} pointed to {reasonLower} as the reason to continue together.');
  story('promote','F1 beckons for {who} after {team} deal|{team} picks {who} from Formula 2|{who} graduates to the top flight|The F2 gamble that {team} is willing to take|{team} hands {who} a first F1 contract',
    'Formula 2 driver {who} will step up to F1 with {team} in {start}. The seat is currently occupied by {other}.',
    'The agreement runs through {end}. The first benchmark will be the driver in the other car.');
  story('swap','{team} promotes {who} and sends {other} the other way|{who} gets the call as {other} heads to {destination}|A straight swap changes two garages at once|{team} shuffles the pack before round {next}',
    '{who} will take over at {team} from round {next}. {other} moves to {destination} as part of the same agreement.',
    'Both drivers have to learn a different car in the middle of the season. Points already scored stay on the books.');
  story('sacked','{team} drops {other} mid-season|{who} replaces {other} with immediate effect|{other} loses the {team} seat|{team} runs out of patience with {other}',
    '{team} has ended its partnership with {other} after a run of results below expectations. {who} takes over for round {next}.',
    '{arrival} The replacement has the rest of the season to make a case for staying.');
  story('recall','{team} calls on {who} to fill the vacancy|{who} steps in after the {destination} recall|{team} names a replacement for {other}',
    'With {other} recalled by {destination}, {team} has turned to {who} for round {next}.',
    'A move at one team has changed the line-up at two. The new pairing gets to work immediately.');
  story('retire','{who} to retire at the end of {year}|One last campaign for {who}|{team} prepares for life after {who}|{who} sets a date for the final farewell',
    'At {age}, {who} has decided to make this the final F1 season. The driver will see out the campaign with {team}.',
    'The decision puts a {next} seat in play. The timing gives the team the second half of the season to find a successor.');
  story('release','{team} and {who} part ways|{who} leaves the {team} line-up|No race seat for {who} in the new grid|{who} heads for the reserve pool|{team} opts against a new deal for {who}',
    '{who} leaves {team} at the end of {year} without a race seat for {next}.',
    'A return now hinges on an opening elsewhere. A mid-season vacancy can change the picture quickly.');

  const result='The win adds {pts} to the tally for {who}. {runner}|{runner} {who} takes home {pts} from the {format}.';
  story('victory','{who} takes the flag at {track}|{team} on top as {who} wins in {track}|{track} belongs to {who}|Full marks for {who} at {track}|{who} delivers for {team} in the {track} {format}|{who} wins for {team} at {track}|{who} turns P{grid} into victory|{who} takes the top step in {track}|From the {gridWord} row to the top step for {who}|{team} celebrates a win at {track}',
    '{who} started from P{grid} and came through to win the {series} {format} at {track}.|A start from P{grid} left work to do. {who} made up the ground to take the {track} {format}.',result);
  story('pole','Pole to victory for {who} at {track}|{who} converts the best seat on the grid|{team} turns P1 into a win at {track}|The perfect bookends for {who}|{who} starts first and finishes first|{track} pole pays off for {team}|{who} makes the most of clear air at the start|First on the grid, first at the flag',
    'The front row gave {who} the best possible starting position at {track}. The {team} driver took the flag in first place.|{who} won the {track} {format} after starting at the head of the field.',result);
  story('reverse','From the front of the reverse grid to victory|{who} capitalises on the sprint start|The {track} sprint goes to {who}|{team} makes the most of the reverse grid',
    '{who} started at the head of the reversed group in the {track} sprint and took the flag in first place.',result);
  story('charge','From P{grid} to victory for {who}|{who} cuts through the pack at {track}|A win from the {gridWord} row for {team}|{track} rewards a remarkable climb by {who}',
    '{who} began the {format} in P{grid}, with {placesWon} cars ahead. By the flag at {track} the {team} entry was first.',result);
  story('streak','{who} makes it {run} in a row|The winning run rolls on for {who}|Who can stop {who}?|Another win for {who} leaves the field chasing|{track} extends a streak for {who}|{who} keeps a firm grip on the top step',
    'A start from P{grid} and a win at {track} make it {run} successive victories in {series} for {who}.',result);
  story('breaker','{who} ends the winning run of {toppled}|A different winner at last as {who} strikes|{track} brings the streak to a halt|The run ends at {unbeaten} for {toppled}|{team} breaks the sequence at {track}',
    'For {unbeaten} races in a row, {toppled} was the name at the top of the results sheet. That run ended when {who} won the {track} {format} from P{grid}.',result);
  story('narrow','Just {margin}s separates the top two at {track}|{who} edges {other} at the flag|{team} wins a thriller by {margin}s|{other} misses out by a fraction at {track}|A finish worth replaying at {track}',
    'The timing screen gave {who} the win over {other} by {margin} seconds in the {track} {format}.',
    '{who} started P{grid}. The final classification awards the winner {pts}.');
  story('out','{track} ends early for {who}|No chequered flag for {who} at {track}|{team} loses number {number} before the flag|{who} retires from the {track} {format}|A weekend to put behind {who}',
    '{who} started P{grid} in the {format} at {track} and failed to finish. {reasonOut}',
    'The championship tally from this race is {pts}. A single retirement carries less weight in a performance review than a pattern of poor finishes.');
  const comparison='{garageLine} The team will weigh the result against the original grid positions.|{garageLine} {penalty}';
  story('breakthrough','First points of the season for {who}|{who} gets off the mark at {track}|At the {attempt} attempt, {who} breaks through|The wait for points ends for {who}|P{pos} changes the season for {who}',
    'After {wait} starts without a point this season, {who} scored {pts} for {team} at {track}. The {series} driver went from P{grid} to P{pos}.',comparison);
  story('podium','{who} on the podium in {track}|P{pos} gives {team} something to celebrate|{who} takes home a trophy from {track}|A top-three finish for {who}|A podium and {pts} for {who}',
    '{who} took P{pos} for {team} from P{grid} on the {track} grid. That finish was worth {pts}.',comparison);
  story('rally','{who} claws back {placesWon} places in {track}|From P{grid} to P{pos} for {who}|A recovery drive from {who} earns P{pos}|{who} makes up ground in the {track} {format}|An afternoon of progress for {who}',
    '{who} gained {placesWon} positions from the start at {track}. {gainLine}',comparison);
  story('fall','{who} slips from P{grid} to P{pos}|{track} leaves {who} counting lost places|[promising]A promising grid slot goes begging at {team}|{who} gives up {lostPlaces} places in the {format}|A difficult run to the flag for {who}',
    'After lining up P{grid}, {who} finished P{pos} at {track}. {lossLine}',comparison);
  story('points','{who} pockets {pts} at {track}|P{pos} adds points for {team}|{who} comes away from {track} with {pts}|{team} adds to the tally in {track}|{who} puts P{pos} on the board|Points on the road for {who}|A scoring finish for {who} in the {format}|{track} pays out for {who}',
    'The {track} {format} yielded {pts} for {who}. The {team} car started P{grid} and finished P{pos}.|From P{grid} on the grid at {track}, {who} brought the {team} entry home in P{pos} for {pts}.',comparison);
  story('outside','No points for {who} in {track}|{who} takes P{pos} in the {format}|[dry]The points stay out of reach for {who}|P{pos} leaves {who} empty-handed|{team} driver {who} finishes outside the points|{who} takes the flag in P{pos}|Inside the numbers behind P{pos} for {who}|{track} offers little reward for {who}|Grid to flag with {who} at {track}|How {who} fared in the {track} {format}|{who} signs off from {track} with P{pos}|[dry]{who} searches for a way into the points',
    'Starting P{grid} at {track}, {who} came home in P{pos}. The result fell outside the points-paying positions.|The final classification at {track} lists {who} in P{pos} after a start from P{grid}.',comparison);
  story('shock','{who} out after a top-six start|{team} loses a front-runner in {track}|From P{grid} to retirement for {who}|{track} takes a toll on {team}',
    '{who} started the race in P{grid} and retired at {track}. {reasonOut}','The retirement cost a chance to convert a strong grid position into points.');
  story('comeback','{who} picks up {places} places at {track}|P{grid} on the grid, P{pos} at the flag for {who}|[outsider]A charge into the points for {who}|[outsider]{team} finds an unlikely scorer at {track}|[midfield]The recovery drive behind the podium battle',
    '{who} went from P{grid} to P{pos} in the final classification at {track}.','The drive was worth {pts}. A swing that large can do wonders for a driver’s standing in the team.');
  const standings='After {track}, {who} leads the {series} {contest} on {pts}. {other} is second on {second}.|The latest {series} {contest} table has {who} on {points} and {other} on {second}. The gap is {gapPts}.';
  story('tie','Nothing between {who} and {other} on points|Countback puts {who} ahead|Level at the top of the {series} {contest}|A dead heat on points after {track}',
    '{who} and {other} leave {track} tied on {pts} in the {contest}. The current tiebreak places {who} first.','{runIn}');
  story('lead','{who} takes over at the top|{previous} loses the {series} {contest} lead|A new leader after {track}|{who} turns the {contest} race around|The lead changes hands in {series}|{who} dislodges {previous} at the summit|{track} upends the title order|Advantage {who} in the {contest}',standings,
    '{previous} held the lead going into the round. {runIn}');
  story('leadWatch','{who} holds a {gap}-point advantage|What will it take to catch {who}?|The gap to {who} stands at {gapPts}|{other} has work to do in the {contest}|The {series} title picture after {track}|{who} keeps the chasing pack at bay|{other} still in the hunt with {left} to go',standings,
    '{runIn} A run of strong finishes from {other} could still put pressure on the leader.');
  story('chase','{other} closes in on {who}|The {contest} gap shrinks to {gapPts}|{who} sees the cushion cut by {recovered}|{track} breathes life into the {contest}|{other} takes a bite out of the lead|A narrower margin for {who} after {track}',standings,
    'The gap to second stood at {before} before this round. {runIn}');
  story('finale','One race left to settle the {series} {contest}|{who} or {other}? It comes down to the finale|{gapPts} between the top two with one to go|The {series} {contest} goes to the wire',standings,
    '{runIn} Matching the challenger’s score would be enough for {who}.');
  story('clinch','{who} seals the {series} {contest} early|Championship secured for {who} with {left} to spare|{who} ends the title fight at {track}|The {series} {contest} belongs to {who}',standings,
    'The {gap}-point margin is now bigger than the {max} points still available. Nobody can catch the leader.');
  story('champion','{who} wins the {year} {series} {contest}|Champion at the flag as {who} takes the crown|{who} seals the title in {track}|The final word in the {contest} goes to {who}|{who} crowned at the end of a long campaign',
    '{who} finishes the {series} {contest} on {pts}. {other} takes second on {second}.','{finalGap} The full podium in the championship is below.');
  story('defend','Champion {who} finishes the season on {pts}|How {who} closed out a title-winning season|Final margin settled in the {series} {contest}|{who} signs off with the trophy',
    '{who} had already secured the {series} {contest} before {track}. The final totals are {points} for the champion and {second} for {other}.','{finalGap}');
  const duel='At {track}, {who} started P{grid} and finished P{pos}. {other} went from P{alt} to P{behind}. Their race comparison now reads {a}–{b} when both finish.';
  story('photo','Only {photo}s between the {team} cars|{who} edges {other} in a garage showdown|One team, two cars and {photo}s at the line|The team battle that went to the final metre',duel,
    'The gap was just {photo} seconds on corrected time. That is little comfort for the driver on the wrong side of it.');
  story('swapOrder','{who} overturns the starting order at {team}|{who} wins this one at {team}|{other} starts ahead but finishes behind|A change of order inside {team}|Who has the upper hand at {team}?',duel,
    'Starting ahead used to be the easy part of the argument. The drivers now have very different reasons to want a look at the data.|The next debrief has a ready-made talking point. How hard should team-mates race each other?');
  story('fight','A fight at the front puts {team} on edge|{who} takes the glory as {other} stays close|No easy way to split the {team} garage|Can {team} keep both drivers happy?',duel,
    'With a win on the line, the same garage has two good reasons to celebrate and two sets of data to pick apart. Who had the pace to lead?');
  story('tension','The temperature is rising at {team}|{who} and {other} give the pit wall a headache|A rivalry takes shape inside {team}|How long can {team} let them race?|The hardest opponent is in the next garage|The scrap for status at {team}',duel,
    'Recent finishes have put the two crews under a microscope. It is easy to read tension into that run. Only the results are public.|The pit wall has two drivers with plenty to prove. Two cars fighting for the same piece of track put the team in a difficult position.');
  story('cool','A quieter weekend inside {team}|Breathing space for the {team} pit wall|The {team} rivalry eases off|Less heat in the battle between {who} and {other}',duel,
    'The intensity of their recent battles has eased. The next close finish could bring the debate straight back.');

  // ---------- Relationships and paddock politics ----------
  story('orderObeyed','{who} moves over for {other} at {track}|Team orders decide the {team} running order|{team} swaps its cars at {track}|[willing]{who} plays the team game|A call from the {team} pit wall, and {who} obliges|One message, one place: how {team} settled it',
    '{who} let {other} through at {track} after a call from the pit wall. {orderLine}',
    '{boss} said it was the right call for the team. The driver who gave up the place was brief afterwards.|[willing]Nobody enjoys that message on the radio. {who} took it without a fuss, and {boss} will have noticed.|[late]It took {who} a while to follow the call, and {boss} will have noticed that too.|[terms]{who} asked for something in return on the radio. {boss} will be reminded of it.');
  story('orderDefied','{who} ignores the call at {track}|[flat]“No” on the {team} radio|{team} asked, {who} stayed put|[said]{who} says yes and does the opposite|The order {who} would not follow|Open defiance inside {team}|{who} stays put as {team} calls for a swap',
    '{team} told {who} to let {other} through at {track}. The message was received and the place was not given up. {orderLine}',
    '{boss} has asked for a private word. The rest of the paddock would like to listen in.|It will please anyone who hates team orders. It will not please {boss}, or {other}.');
  story('placeReturned','{who} keeps the bargain with {other}|The place comes back at {track}|{team} shows how a swap should work|A deal honoured at {track}|{who} hands the position back',
    '{other} moved aside at {track} on the understanding that the place would come back. The chase came to nothing and {who} returned it.',
    'The garage will remember it. So will {other}, the next time the radio asks for help.|{boss} called it proof that the two of them can work together.');
  story('placeKept','{who} refuses to give the place back|A broken deal at {track}|The {team} order {who} would not hear|{other} left waiting after the {team} swap|{who} keeps P{pos} and starts a row|Trust takes a hit inside {team}|“That was not what we agreed”',
    '{team} asked {other} to let {who} through at {track}. The place was meant to come back if the chase failed. It failed, the call came, and {who} stayed in front.',
    '{boss} now has one driver who feels cheated and another who got away with it.|{other} had every reason to expect P{pos}. What happens next in that garage is anyone’s guess.');
  story('promiseBroken','{team} accused of breaking its word|What {who} was promised at {team}|A promise that did not last at {team}|Sources say {who} was misled|{team} and the small print',
    'People close to {who} say {team} went back on {issue}.',
    '{boss} denies there was ever an agreement in those terms.|Drivers talk to each other. The next name on the {team} shortlist will have heard about it.');
  story('exitClause','{who} is free to leave {team}|[agreed]{team} and {who} agree a date to part|The door opens for {who}|{who} heads for the exit at {team}|A seat comes free at {team}',
    '{who} will be out of contract at {team} at the end of {year}. {exitLine}',
    'Other teams can make an offer for next season. The rest of this one goes ahead as planned.|{team} now has a seat to fill, and the phones have started to ring.');
  story('outburst','{who} goes public over {issue}|“I was told one thing and got another”|{who} takes aim at {aim}|Angry words from {who} at {team}|The row at {team} spills into the media pen|{who} airs a grievance in front of the cameras|No more silence from {who}',
    '{who} has criticised {aim} in public. The complaint is about {issue}.|It took one question for {who} to bring up {issue}. {aim} will not enjoy the answer.',
    '{boss} will have to respond. A public complaint is rarely forgotten, whoever is in the right.|Colleagues say the driver has a point. They also say there are quieter ways to make it.');
  story('lookingAround','{who} sounds out other teams|The phone calls {team} would rather not hear about|Is {who} looking for a way out of {team}?|{who} and {team} drift apart|The agent for {who} has a busy week',
    'The people around {who} have been asking which seats are open elsewhere. {causeLine}',
    '{boss} says the contract speaks for itself. That is what principals say.|{team} has not commented. Its rivals have taken note.');
  story('feud','{who} and {other}: the rivalry everyone is watching|It is getting personal between {who} and {other}|The paddock braces for {who} against {other}|How {who} and {other} fell out|No end in sight for {who} and {other}|Keep those two apart',
    'It is no longer only about points for {who} and {other}. {feudLine}',
    'Expect both to leave a little less room the next time they go side by side.|{sharing}');
  story('truce','{who} and {other} clear the air|A handshake between {who} and {other}|Peace breaks out between {who} and {other}|{who} and {other} put it behind them',
    'A private conversation has taken some of the heat out of things between {who} and {other}.',
    'Neither would say who picked up the phone.|It will be tested the next time they arrive at a corner together.');
  story('numberOne','{team} is built around {who}|The number one at {team} is no secret|{who} gets the big chair at {team}|Where does this leave {other}?|{team} puts its weight behind {who}',
    '{favourLine}',
    '{boss} says every driver gets the same chance. {other} may see it differently.|[ahead]The points explain some of it, {points} to {theirs}. {other} will need better results to change the picture.|[outscored]{other} has scored more points this season, {theirs} to {points}. {boss} says points are not the whole story.');
  story('firstParts','{who} first in line at {team}|{other} waits as {team} upgrades one car|Only one set ready, and {team} picks {who}|A single upgrade, two hopeful drivers|{team} makes its choice for the next race',
    'One set of the new {part} is ready for the next race. {team} will fit it to the car of {who}.',
    '{other} should have the same parts a round later.|{boss} put it down to timing. The other side of the garage will do its own maths.');
  story('quoteJab','{who} has a dig at {other}|Sharp words from {who} about {other}|{who} and {other} swap looks and words|One question, one jab at {other}|{who} leaves no doubt about {other}|No love lost between {who} and {other}',
    'Asked about {other}, {who} did not hold back.|{who} used the press conference to have a go at {other}.',
    'It got a laugh in the room. It may not get one from {other}.|{other} had already left the paddock when the quote started to travel.');
  story('quoteBlame','{who} points the finger at {team}|[drought]“I can only drive the car I’m given”|{who} questions the work of {team}|[machine]The car, not the driver, says {who}',
    '[result]{who} put the result down to the team rather than the driving.|{who} was asked about {team} and did not hold back.|It was a short interview, and most of it was about what {team} got wrong.',
    '{boss} heard about it before the trucks were packed.|Engineers read the papers too. The next debrief could be a quiet one.');
  story('quoteDemand','A public demand from {who}|{boss} gets a message through the media|{who} wants more from {team}|[top]{who} wants to be the number one at {team}|[top]{who} asks {team} to choose|[same]{who} wants the same treatment as {other}|[debt]{who} expects {team} to return the favour|[parts]{who} asks why {other} got the new parts first',
    '{who} used the press conference to put some pressure on {boss}.|[top]{who} has asked {team} for clear priority over {other}.|[same]{who} has asked {team} for the same treatment as {other}.|[debt]{who} did as {team} asked for {other}, and expects the next call to go the other way.|[parts]{who} wants to know what it takes to get new parts before {other}.|[racer]{who} says the job is to race, not to follow {other}.|[push]{who} wants {team} to take more risks on race day.',
    '{answerLine}|[personal]{other} did not need the question repeated. {answerLine}');
  story('quoteOpen','{who} refuses to commit to {team}|“We’ll see what’s out there”|{who} keeps the options open|A pause, a smile and no promise from {who}',
    'Asked about next season, {who} would not promise to stay at {team}.|{who} was offered an easy question about loyalty to {team} and did not take it.',
    '{boss} would have preferred a different answer.|Every rival with a free seat will have written that one down.');

  const profile='{who} is P{rank} for {team} with {pts} after {events} scored {meetings} in {series}. {academyLine}';
  story('young','At {age}, {who} is already in the {series} conversation|{team} has a youngster worth watching|A teenager to follow in {series}|The next name to learn is {who}|A strong showing at {age} for {who}',profile,
    'The next test is consistency. A scouting file gets a lot more interesting when the same name keeps appearing near the front.|{youthGap} There is time on this driver’s side.');
  story('prospect','{who} makes a case for the next step|Scout report on {team} prospect {who}|The junior catching the eye in P{rank}|Keep an eye on {who} in {series}|Where could {who} go next?|One for the notebook at {team}',profile,
    '{youthGap} Progress also depends on which seats open up over the winter.|{youthGap} The timing of the next vacancy could make all the difference.');
  story('juniorCrown','{who} takes the {series} crown|A title for {who} in the junior ranks|{team} celebrates the {series} title|{series} honours go to {who}',
    '{who} has finished top in {series} for {team} on {pts}. {academyLine}',
    'At {age}, the champion has given the scouts a performance to remember. The next move depends on the seats available.');
  story('graduate','An F2 seat awaits {who}|{team} takes a chance on a rising F3 talent|{who} joins the F2 intake for {next}|Moving day for {who} after F3',
    '{who} is one of {count} drivers making the step from F3 to F2. The destination is {team} for {next}.','{academyLine} A winter of preparation separates the new recruit from the first sprint.');
  story('backing','{academy} puts {who} under the microscope|Backing in doubt for {who}|A nervous wait inside the {team} garage',
    'Support for {who} stands at {confidence} out of 100 after {track}. {academy} is keeping a close eye on the season.',
    'A year-end score below 35 costs the driver that backing. Better results could still turn it around.');
  story('lost','{who} loses academy backing|{academy} cuts ties with {who}|A tougher route ahead for {who}',
    '{academy} has ended its backing for {who} after a P{rank} finish in {series}. The final confidence score was {confidence} out of 100.',
    'The old programme can no longer help place the driver. Results will carry more weight when teams compare candidates.');
  story('eligible','{who} earns a shot at {up}|The results are in and {who} clears the promotion bar|A step closer to {up} for {who}',
    '{who} finished P{rank} in {series} with a performance grade of {grade}. That clears the sporting criteria for {up}.',
    'The next question is which teams have room. A promotion still depends on the driver securing a seat.');
  story('hold','Another season of learning ahead for {who}|{up} must wait for {who}|Work left to do after P{rank} in {series}',
    'P{rank} and a performance grade of {grade} have left {who} short of the full promotion criteria.',
    'A driver needs points, a top-{cut} finish, a grade of at least 65 and finishes in two thirds of the races.');
  const workshop='The new part is the {part} for round {at} at {track}. {detail}.';
  const budget='{team} has committed {spend} million dollars of a {budget} million parts budget.|The car now ranks P{rank} on the balanced circuit index. The change from launch is {gain}.';
  story('fit','{team} clears the {part} for {track}|Inside the latest {team} upgrade|New hardware for {team} at {track}|The {part} gets the green light|{team} bolts on the latest factory delivery|{track} debut for the new {team} package|What changed on the {team} car?|A fresh specification leaves the {team} factory|The development race reaches {team}|{team} brings a new solution to {track}',workshop,budget);
  story('partial','{team} misses its target with the {part}|A smaller step than promised for {team}|{team} finds only part of the expected gain|Testing takes the shine off the new {part}',
    '{team} will run the new {part} at {track}. Testing delivered less than the designers expected. {detail}.',budget);
  story('reject','{team} shelves the {part}|A costly false start at {team}|Why the latest {team} upgrade will stay in the garage|Back to the old specification for {team}|{team} abandons a planned change for {track}|A failed test dents the {team} budget',
    'The {part} failed to make the cut for {track}. {detail}.|Engineers at {team} rejected the {part} before round {at}. {detail}.',
    'The cost still counts against this year’s allowance. The team has committed {spend} million of its {budget} million parts budget.');
  story('delay','{team} sends the {part} back for another try|A redesign delays the {team} upgrade|The factory misses its {track} deadline|Another week on the bench for the {part}',
    'The {part} will miss its planned debut in round {at}. {detail}',budget);
  story('gains','{team} finds more this season than anybody else|The most improved car on the grid belongs to {team}|Who found the most pace this season?|The biggest step from winter testing to round 12',
    '{team} has moved {gain} index points since launch. Its car now sits P{rank} on the balanced circuit comparison.',
    'The factory fitted {fitted} packages and rejected {failed}. Engine revisions also count towards the change in the car index.');
  story('aduo','{unit} earns extra testing time|How much ground can {unit} recover?|The engine review gives {unit} room to work|{unit} qualifies for development relief|The latest ADUO numbers for {unit}',
    'The round {at} review measured an {part} for {unit}. {detail}',
    'The test compares combustion performance. Extra bench hours can improve the chances of passing durability tests. Any gain still has to be earned.');
  const shared='The same specification goes to every supplied team. The current list includes {users}.';
  story('engine','{unit} clears a new engine specification|Revised {unit} hardware for round {at}|A step forward on the dyno for {unit}|New parts leave the {unit} engine shop|{unit} finds more combustion power|What the latest {unit} revision delivers',
    '{unit} has signed off its latest revision. {detail} Combustion output now measures {power} kW.',shared);
  story('surge','A breakthrough on the dyno for {unit}|Big power gain for {unit}|{unit} lands a major upgrade|The engine step that could shift the order',
    'The {unit} test programme delivered one of the bigger gains of the season for round {at}. {detail} Output now stands at {power} kW.',shared);
  story('dynoFail','Durability stops the latest {unit} engine|{unit} keeps its old specification|A setback in the {unit} test cell|The {unit} revision that failed on the bench',
    '{unit} could not sign off {part} for round {at}. {detail}',
    'The test cost time and money. The existing unit stays at {power} kW for {users}.');
  story('cooling','{unit} works around the freeze with a reliability fix|New cooling seals for {unit}|Keeping the V6 alive at {unit}',
    'The latest {unit} work focuses on cooling. {detail}',shared);
  story('programme','{team} backs a new works engine|Factory plans give {team} a route to independence|A new engine project takes shape at {team}',
    '{team} has announced the {part}. {detail}','The current car still runs on {unit} power. The engineering challenge will be fitting a completely different package into the next design.');
  story('supplierStay','{team} keeps faith with {unit}|Same engine partner for {team}|{team} extends the {unit} supply agreement|Continuity in the engine bay for {team}',
    '{team} has confirmed {part}. {detail}','The engineers can carry their existing installation knowledge into the next design.');
  story('supplier','{team} sets a date to leave {unit}|A change of engine partner for {team}|{team} signs up for {part}|The next {team} car will have a different heartbeat|A supply shake-up at {team}',
    '{team} has confirmed {part}. {detail}','Until the change, the team will continue racing with {unit}. New cooling and packaging requirements can cost development time over winter.');
  story('debut','{team} rolls out with {unit} power|The first {unit} installation at {team}|A new engine era begins at {team}|First look at the {team} and {unit} partnership',
    '{team} has changed from {old} to {unit}. The opening combustion specification delivers {output} kW.',
    'The first few circuits should reveal how well the chassis and power unit work together.');
  story('testing','New tunnel allocation for {team}|Aero testing limits reset after round six|What the halfway table means for {team}|Wind tunnel hours follow the standings|The mid-season testing reshuffle explained',
    '{team} started at {before}% of the standard aero testing allowance. Its share for the second half is {after}%.',
    'Lower-placed teams have more time for wind tunnel and computational work. The new limits apply to fresh aero projects.');
  story('hybrid','Hybrid power shifts towards the V6|How the {target} energy rules change a lap|A bigger energy window for the V6 era',
    'The {target} package allows 4.5 MJ of usable energy. Normal deployment is capped at 300 kW and overtake mode allows 350 kW.',
    'F1 teams are balancing usable battery charge against the higher combustion contribution. The first pressure point is the end of a long straight.');
  story('recovery','More V6 power for {target}|What changes when the battery reaches 5 MJ?|A new recovery limit for the {target} grid',
    'The combustion reference rises to 450 kW for {target}. Recovery reaches 400 kW with a 5 MJ usable window.',
    'The teams have until halfway through {target} to find extra V6 performance. The freeze starts at round seven.');
  story('freeze','V6 performance frozen for {target}|One last season for the hybrid V6|Engine builders turn their attention to the V8',
    'The V6 performance freeze covers all of {target}. Manufacturers can still work on reliability.',
    'The chassis factories can keep finding performance. A car that gives up power may need a particularly efficient rear wing.');
  story('reset','The V8 returns in {target}|A new soundtrack and a new order for F1|Inside the 2.1-litre turbo V8 changeover|A clean sheet for the {target} cars',
    'The {target} formula pairs a turbo V8 with 100 kW of regular electrical deployment and another 100 kW for overtaking.',
    'This career also resets much of the chassis design. The most useful development work may be the part a team chose to save for winter.');
  story('scope','{rule} puts {area} in the spotlight|A change of direction for {target}|F1 teams face a partial reset on {area}',
    'The {target} change targets {area}. The factories will carry less of their advantage in that area into the new car.',
    'Other departments keep more of this season’s work. The best response depends on where each team is already strong.');
  story('rewrite','A new chassis formula for {target}|A clean sheet looms for the whole grid|F1’s biggest design change in years is coming',
    'The {target} package rewrites the chassis rules. All six departments face a substantial loss of carry-over.',
    'The next car takes a bigger share of the budget. Smaller teams with extra testing time may have a chance to close the gap.');
  story('cycle','{target} rules in focus as teams plan for {reset}|Inside the {target} rule book|The next big chassis deadline is {reset}|Where the factories will spend testing time',
    'The entry for {target} on the regulation calendar is “{rule}”. The next full chassis cycle is scheduled for {reset}.',
    'Designs that survive a regulation change leave more budget for refinements elsewhere.');

  // Fictional voices. Each post refers back to the race that sparked it.
  const fanReport='Supporters gave {who} a score of {now} out of 100 after {track}, compared with {old} going into the race. {fanFinish}|{fanFinish} After {track}, our fan panel rated {who} at {now} out of 100. The previous score was {old}.';
  story('fansWin','The {team} end of the grandstand has its say|{who} wins over the crowd in {track}|The view from the stands as {team} wins|What a win means to the {team} faithful',
    fanReport,'That last lap took years off me and I knew the result when I watched it back.|I kept the timing screen open for ten minutes just to see our name at the top.|Someone tell the podium crew we’ll have the same again next week.|I said we should have gone for a different driver. I have gone back and deleted that post.');
  story('fansOut','Fans rally round {who} after retirement|Frustration in the {team} grandstand|A long trip home for the {who} fans|The {team} faithful debate another chance',
    fanReport,'Put the pitchforks down. We need to hear what happened first.|Can we get a race with a finish next time? My Sunday plans depend on it.|Half my row stayed right to the flag. Give us a reason to bring the banner back.|I’ll judge a driver over a season. I’ve seen enough comebacks to know better.');
  story('fansPenalty','The call that split the {team} fans|Supporters debate the penalty for {who}|The stewards have company in the comments',
    fanReport,'The rule is the rule until it’s our car, apparently.|I would like to see that one more time from the other car before I make my mind up.|Everyone in my row became a steward at exactly the same moment.');
  story('fansGain','{who} has the grandstand talking|P{grid} to P{pos}, and the {team} fans noticed|Supporters like the direction {who} took|[climb]The {team} fans loved that climb|[climb]A recovery worth the price of a ticket|[climb]The drive the timing screen could barely follow|[climb]Supporters pick out a charge from P{grid}',
    fanReport,'Imagine what happens if we start a bit further forward next time.|[climb]I went to get a drink and spent the next lap asking everyone how we got up there.|[climb]I was counting places on my fingers. Best afternoon I’ve had at the track in ages.|A place is a place. I’ll take it every weekend.|That drive deserved more airtime. I watched most of it on the timing screen.');
  story('fansLoss','From P{grid} to P{pos} and a divided grandstand|The {team} fans go over it again after {track}|P{pos} leaves the {who} fans wanting more|[slide]Hard questions from the {team} fans|[slide]Supporters want answers after {track}|[slide]Where did the places go for {who}?|[slide]A tough watch for the {team} faithful',
    fanReport,'[slide]Before we blame the driver, can we talk about what that car was like in traffic?|I had the finishing order planned out before the lights went out. That was my first mistake.|Getting it right over one lap is only half the job.|[slide]I would trade the early excitement for a quiet race and a decent result.|It was close to a good day. That’s what bothers me.');
  story('fansTurn','{who} wins back the doubters|The {team} fans change their tune|A good day to dig out old predictions|The grandstand swings back behind {who}|A reason for the {team} faithful to believe again',
    fanReport,'I owe the driver an apology. I had the reserve in that car by Tuesday.|The banner never went in the bin. I just left it in the boot for a few weekends.|Look who’s back in all the profile pictures.|That was the drive I knew we had in us.');
  story('fansDip','A reality check for the {team} faithful|A sharp turn in the verdict on {who}|One result at {track} takes the shine off|Doubts creep in after P{pos}',
    fanReport,'Are we allowed to be disappointed yet?|I still rate the driver. I want to know what went wrong between the grid and the flag.|Suddenly all the people who said we’d struggle have found their passwords.|I think we all got a little carried away.');
  story('fansPodium','A trophy for {who} and a debate in the stands|Was there more on offer than P{pos}?|P{pos} has the {team} crowd split|The view from the rostrum looks different from the stands|How the {team} fans saw the fight for the podium|How much is P{pos} worth to the {team} faithful?|The argument over a {track} podium|[held]{who} delivers a trophy from the same grid spot',
    fanReport,'The person next to me wanted the win. I’d take that result every weekend.|I love that we can be fussy about a podium now.|We brought the flags and they gave us a reason to wave them.|At least the trip to the podium was shorter than the queue to get out of the car park.|[held]We finished where we started and I still lost my voice.|I’m saving the photo. We can worry about the top step tomorrow.');
  story('fansHold','Fans weigh up a steady run for {who}|Same spot at the flag and different views in the stands|Was P{pos} the limit for {team}?|Where could {who} have found a place?|From P{grid} to P{pos} the long way round|The numbers stand still at {track}|Fans take stock after a quiet result for {who}|A case for patience in the {team} stand|The {track} verdict on {who}|A day to stick or twist at {team}?',
    fanReport,'Some days bringing it home where you started is a result in itself.|All that action and we ended up exactly where we began.|I kept waiting for the big move. Maybe there wasn’t one to make.|One more place would have given us something to sing about.|I could have taken a picture of the grid and gone home a lot earlier.|Does anyone else think we need a better qualifying lap more than anything?|An entire race and my prediction survived. That never happens.');
  story('gossip','The curious case of {subject} at {team}|Somebody at {team} has been shopping|A curious rumour escapes the {team} motorhome|Did {team} really ask for {subject}?|A quiet morning in the paddock gets out of hand|The rumour doing the rounds at {team}|{team}, {subject} and a very long lunch|A wild theory from the back of the {team} garage',
    'Today’s whisper involves {team} and {subject}. {sighting}',
    'Our source is two tables away from the person who says they heard it. Make of that what you will.|No one at the factory has put their name to the story. The queue at the coffee truck remains convinced.|Our correspondent has precisely one witness and a rapidly cooling cup of tea.');
  story('quiet','The truth behind the {team} whisper|One paddock mystery solved|The {team} story that went nowhere|A correction from the coffee queue|What really happened at {team}|The least surprising denial of the week',
    'Remember the talk of {subject} at {team}? {answer}',
    'We are retiring this rumour. The person who passed it on has already moved to the next table.|The garage can get back to work. Our source has volunteered to stick to the weather forecast.');
  const sightings=[
    ['Someone spotted a sheet of mirror film going into the paint shop.','The mirror film went on the windows of the team truck.'],
    ['The crew was heard rehearsing the same four bars behind the garage.','The mechanics were trying to name a song from the radio.'],
    ['An orange lid was sitting in a box marked for the number one car.','It belonged to a marshal collecting a signed souvenir.'],
    ['A very serious man in restaurant whites walked the length of the pit lane.','The caterer was looking for a missing tray.'],
    ['A tailor turned up carrying a photograph from the eighties.','The suit was for a museum display.'],
    ['A set of enormous furry paws was seen beside the spare front wings.','A local school had booked the garage tour. The paws went home with them.'],
    ['A booking for eight drivers was traced to a hotel used by the team.','The booking was for eight people who drive the team trucks.'],
    ['A parcel of fluorescent paint was delivered to the garage.','The engineers were checking the airflow with coloured paint.'],
    ['Two cameras followed the crew through the paddock gates.','The footage was for a training video on moving equipment safely.'],
    ['A machine with a hand-written instruction to never switch it off has arrived.','Nobody could remember how to set the clock after a power cut.'],
    ['Someone spent the morning peeling a logo off a transporter.','The replacement was the same logo, applied the right way up.'],
    ['Two wheel guns and a stopwatch were signed out just before dinner.','A mechanic was checking the battery life on the wheel guns.']
  ];
  const replies={
    fansWin:['The team deserves some credit too.','Let me enjoy this one before we start talking about the championship.','And suddenly everyone wants a cap.'],
    fansOut:['I’d settle for seeing the chequered flag.','I’m keeping my ticket for the next one.','Spare a thought for the crew packing the car away.'],
    fansPenalty:['I’m still waiting for the onboard.','Would you say that if the cars were the other way round?','Half my group chat disagrees with the other half.'],
    fansGain:['Just once I’d like that pace in qualifying.','[climb]The replay is going straight into the season highlights.','More of this from the first lap next time.'],
    fansLoss:['Being quick on Saturday only gets you so far.','We’ll learn more from the next circuit.','[slide]I hope the team has a better explanation than we do.'],
    fansTurn:['Welcome back. We kept your seat.','Can we give it another race before we change our minds again?','Someone save these comments for the next bad weekend.'],
    fansDip:['One bad result doesn’t undo all that work.','Go back and read what you wrote last week.','The circuit matters too. Give it a round.'],
    fansPodium:['I still think there was a win there.','Try telling the teams further back to turn down a trophy.','I’m happy. The people behind me were already talking about next week.'],
    fansHold:['I’d take a risk next time. What was there to lose?','There are worse things than holding your ground.','I want to see the lap times before I decide.']
  };
  const desks={
    'Result':'Race control','Official':'Team announcements','Bulletin':'Rules desk','Report':'Paddock desk',
    'Profile':'Nina Vale','Analysis':'Ellis Ward','Technical':'Alex Park','Fan view':'Grandstand',
    'Rumour':'Rowan Cole','Gossip':'The coffee queue','Follow-up':'Paddock desk','Opinion':'Jo Marchant'
  };
  // What a grievance is about, by the promise that was broken
  const issues={lead:'a promise of number one status',equal:'a promise of equal treatment',parts:'a promise of new parts first',car:'a promise about the car',
    exit:'an exit clause',upgrade:'a promise of the next new part',favour:'a favour the team owed',noorders:'a promise of no more team orders'};
  // The latest reason, not the first one: a feud can be older than what keeps it going
  const feuds={clash:'Contact on the track is the latest chapter, and neither side has let it go.',title:'A championship fight has turned into something more.',
    duels:'They keep meeting on the same piece of track.',press:'Each has had plenty to say about the other in public.',
    mates:'Sharing a team has made it worse.',betrayal:'A place that was never returned is the latest chapter.',order:'A team order has made it worse.',
    seat:'A change of seat has made it worse.',juniors:'They have known each other since their days in the junior categories.'};
  const handles=['TurnOneTom','PurpleSector','TinTopTess','DirtyAirClub','PitBoardPete','KerbWatcher','GrandstandG','OneMoreLap','NoLiftNell','LateApex'];
  const count=(n,noun)=>n+' '+noun+(n===1?'':'s');
  const times=n=>n===1?'once':n===2?'twice':n+' times';
  const ordinal=n=>n+([11,12,13].includes(n%100)?'th':({1:'st',2:'nd',3:'rd'})[n%10]||'th');
  const initials=s=>s?s[0].toLowerCase()+s.slice(1):'';
  function write(a) {
    const d=a.data,t=stories[a.k],v=a.v||0;
    const f={...d,policy:d.policy?d.team+' '+initials(d.policy):'',pts:count(d.points,'point'),gapPts:count(d.gap,'point'),number:d.num,attempt:ordinal(d.wait+1),
      contest:d.teams?'constructors’ championship':'drivers’ championship',
      runIn:count(d.left,'race')+(d.left===1?' remains':' remain')+' with up to '+count(d.max,'point')+' available.',
      finalGap:d.gap?'The winning margin was '+count(d.gap,'point')+'.':'The title was decided on countback after a tie on points.',
      duration:count(d.end-d.start+1,'season'),reasonLower:initials(d.reason),
      placesWon:d.grid-(d.pos||1),lostPlaces:d.pos-d.grid,
      gridWord:['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth','thirteenth','fourteenth','fifteenth'][Math.ceil(d.grid/2)-1],
      when:d.from?'round '+d.from:'pre-season',runner:d.other?d.other+' finished second.':'',
      penalty:d.pen?'The result includes a time penalty.':'',reasonOut:d.why?'The race report lists “'+d.why+'”.':'',
      garageLine:d.beaten===d.mates?'That was the best finish in the team.':d.beaten?'The result split the team’s cars.':'The other side of the garage came out ahead.',
      background:d.academy==='Independent route'?'The driver is making the trip without academy backing.':'The driver has backing from '+d.academy+'.',
      past:d.previous?'Last season ended in P'+d.previous+'.':'',
      departure:d.origin?'The switch from '+d.origin+' takes effect after this campaign.':'The change takes effect over the winter.',
      arrival:d.promoted?'It is an immediate step up from Formula 2.':'The change takes effect immediately.',
      youthGap:d.rank===1?'The points table already has '+d.who+' at the top.':d.gap?'The gap to '+d.leader+' is '+count(d.gap,'point')+'.':'The leader is level on points.',
      // relationships and politics
      issue:issues[d.kind]||'a place that was never given back',aim:d.by===false?d.team:d.other,
      orderLine:{title:'The championship was the reason given.',status:'It says plenty about the order inside the team.',
        pace:'The pit wall judged the car behind to be quicker.'}[d.reason]||'',
      causeLine:{betrayal:'It follows a place on the track that was never given back.',promise:'It follows a promise the team did not keep.',
        unhappy:'The mood in the garage has been poor for some time.'}[d.cause]||'',
      feudLine:feuds[d.cause]||feuds.duels,
      sharing:d.mates?'They share a garage at '+d.team+', which makes it the pit wall’s problem as well.':'Race control will be watching the next meeting closely.',
      exitLine:d.agreed?d.boss+' has agreed to an early release.':'An exit clause depended on the car, which ranks P'+d.at+' after round 8. The target was P'+d.goal+'.',
      answerLine:d.ok?d.boss+' did not argue with it.':d.boss+' said the team decides who gets what, and when.',
      riskLine:d.lost>(d.won??d.n-d.lost)?d.who+' finished behind the other car '+times(d.lost)+' in the last '+d.n+' races'+(d.won?', and ahead of it '+times(d.won):'')+'. That spell brought '+count(d.points,'point')+'.':
        d.won>d.lost?d.who+' finished ahead of the other car '+times(d.won)+' in the last '+d.n+' races'+(d.lost?', and behind it '+times(d.lost):'')+'. The results are still short of what the car should manage, with '+count(d.points,'point')+' in that spell.':
        'The last '+d.n+' races brought '+d.who+' '+count(d.points,'point')+', short of what the car should manage.',
      gainLine:d.points?'The result puts '+count(d.points,'point')+' on the board for this race.':'It was not enough for points.',
      lossLine:d.points?'The result still brought in '+count(d.points,'point')+'.':'There were no points for it.',
      favourLine:d.series==='Karting'?d.who+' has become the first name on the list at '+d.team+'.':
        d.series==='F1'?'New parts, strategy calls and the pit wall’s patience all seem to favour '+d.who+' at '+d.team+'.':'Strategy calls and the pit wall’s patience seem to favour '+d.who+' at '+d.team+'.',
      meetings:d.events===1?'round':'rounds',academyLine:d.academy==='Independent route'?'This is an independent campaign.':'The driver is part of '+d.academy+'.',
      fanFinish:d.pos?'The result was P'+d.pos+' from P'+d.grid+(d.pen?' with a penalty.':'.'):'The driver retired after starting P'+d.grid+'.',
      clue:['A photograph shows two coffees on the same table.','Someone spotted a shared taxi outside the circuit.','Their names appeared together on a dinner plan.','A team umbrella changed hands outside the motorhome.','One of the crew held a door open for the driver.','They were in the same lift at the hotel.','The driver walked through the team’s garage on the way to scrutineering.'][v%7],
      sighting:sightings[d.index]?.[0],answer:sightings[d.index]?.[1]};
    const about=k=>d.about===k, moved=Math.abs(d.grid-d.pos);
    const facts={contested:d.vacant===false,vacant:!!d.vacant,trailing:d.lost>(d.won??d.n-d.lost),leading:d.won>d.lost,
      promising:d.grid<=10,dry:d.tally===0,outsider:d.grid>10,midfield:d.pos>3,
      willing:d.late===false&&!d.terms,late:!!d.late,terms:!!d.terms,flat:!!d.flat,said:!!d.said,agreed:!!d.agreed,
      ahead:d.points>d.theirs,outscored:d.points<d.theirs,
      drought:about('drought'),machine:about('drought')||about('car'),result:about('drought')||about('out'),
      top:about('mateBehind')||about('status')&&d.first,same:about('mateAhead')||about('status')&&d.first===false,debt:about('order'),
      parts:about('parts'),racer:about('defied'),push:about('quiet'),personal:!!d.about&&!about('quiet'),
      climb:moved>=3,slide:moved>=3,held:d.grid===d.pos};
    const choose=(list,n)=>{
      const open=list.filter(s=>{const c=/^\[(\w+)\]/.exec(s);return !c||facts[c[1]];});
      return open[n%open.length].replace(/^\[\w+\]/,'');
    };
    // Preserve the clue in a correction even when the next edition uses
    // another headline. A byline is fictional, like the grid it covers.
    const fill=s=>s.replace(/\{(\w+)\}/g,(_,key)=>String(f[key])).trim();
    const title=fill(choose(t.heads,v));
    const lead=fill(choose(t.lead,Math.floor(v/2)));
    let text=fill(choose(t.colour,v));
    if(d.contest)text+=' '+d.contest;
    if(d.role)text+=' The team sees '+d.who+' as a'+(/^[aeiou]/i.test(d.role)?'n':'')+' '+d.role.toLowerCase()+'.';
    if(d.decision)text+=' '+d.team+' also reviewed its development plan. '+d.decision;
    const written={title,lead,text,by:a.section==='Titles'&&a.type==='Official'?'Championship desk':desks[a.type]};
    if(replies[a.k]){
      const i=(v+a.id*3)%handles.length;
      written.handle=handles[i];written.replyTo=handles[(i+1+a.id%9)%handles.length];
      written.reply=choose(replies[a.k],v);
    }
    return written;
  }
  return {write,stories};
}
