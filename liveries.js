// Slipstream sign shop. Everything here is 2D artwork, independent of THREE and SIM.
// The constructor owns its paint and crest. A contract owns a set of placements.
const LIVERIES = (() => {
  const white='#fafbff', dark='#0a101a', gold='#ffce32', red='#ff2046';
  // Vector badges in a 100 x 100 box, ordered back to front.
  const badges={
    mercedeez:[
      [white,'M50 2 96 28 96 72 50 98 4 72 4 28Z'],
      [dark,'M50 8 90 31 90 69 50 92 10 69 10 31Z'],
      ['#04e0c0','M15 36 31 27 50 49 69 27 85 36 85 65 73 72 73 41 50 68 27 41 27 72 15 65Z'],
      [white,'M36 24 50 16 64 24 50 39Z']],
    ferrarei:[
      [dark,'M7 7H93L88 59Q85 80 50 99Q15 80 12 59Z'],
      [gold,'M11 11H89L84 58Q81 78 50 94Q19 78 16 58Z'],
      ['#018555','M12 11H38V21H13Z'],[white,'M38 11H62V21H38Z'],['#f22d3c','M62 11H88L87 21H62Z'],
      [dark,'M23 28H80L73 39H49L45 48H66L59 58H41L33 72 27 66 36 39H28ZM76 44 71 57 51 80 40 75 50 64 62 62Z']],
    redbulb:[
      [gold,'M18 49A33 33 0 1 1 74 69L63 80H37L29 65Z'],
      [white,'M26 80H72L67 89H33ZM36 92H63L56 99H43Z'],
      [white,'M4 58 54 16 46 40 97 23 51 72 54 54 4 71Z'],
      ['#f51c38','M0 62 49 23 41 45 100 26 48 77 58 49 1 71Z']],
    mclaran:[
      [white,'M3 73 23 31 39 31 26 58 46 31H61L40 73H26L33 60 20 73Z'],
      ['#ff7200','M46 73 71 24 98 20 73 59 90 59 79 73Z']],
    racingbulbs:[
      [white,'M10 13H73Q105 13 94 46L87 62 92 86H5L15 58 3 58Z'],
      ['#133ad3','M16 19H43Q65 19 56 40Q52 52 42 54L46 79H31L28 56 20 79H9L24 32H12ZM36 32 33 43Q43 44 44 37Q46 32 36 32Z'],
      ['#e51741','M64 19H76Q97 19 88 39L79 49Q94 59 77 75L69 79H49ZM58 69 76 48H68L80 26 58 52H66Z']],
    alpain:[
      [white,'M3 81 47 12H61L37 55 59 55 67 39 95 81H76L69 68H30L22 81Z'],
      ['#ff5eaa','M39 74H64L50 88H30ZM55 17 65 4 77 17 60 43 46 43Z']],
    haaz:[
      [red,'M5 11H95L78 46 95 89H5L22 46Z'],
      [white,'M34 22H48L42 41H58L64 22H78L60 78H46L53 54H37L30 78H16Z']],
    oddi:[
      [red,'M26 13H93L74 87H7Z'],
      [dark,'M30 26H77L64 75H17ZM40 38 34 63H54L60 38Z'],
      [white,'M31 20H85L71 75H17ZM43 34 36 61H59L66 34Z']],
    willyams:[
      ['#19d6fa','M1 17H17L32 58 42 29 50 53 36 86H25Z'],
      [white,'M30 17H47L62 58 78 17H98L71 86H56Z']],
    faston:[
      ['#dbfa5a','M1 32H99L86 45H62L50 72 38 45H14ZM18 50H35L42 62H30ZM82 50H65L58 62H70Z'],
      [white,'M34 27 50 14 66 27ZM32 68H43L50 78 57 68H68L50 88Z']],
    calidac:[
      ['#e8c896','M4 22H96V57L50 93 4 57Z'],
      [dark,'M10 28H90V54L50 84 10 54Z'],
      [white,'M16 35H80L68 45H32L51 59 74 50 50 75 16 51Z'],
      [red,'M11 9 35 17 49 5 65 17 89 9 88 19H12Z']],
    // Formula 2 teams
    invincta:[[dark,'M50 2 95 20 87 70 50 98 13 70 5 20Z'],[gold,'M50 9 88 24 81 67 50 90 19 67 12 24Z'],[dark,'M28 30H72L50 78Z'],[gold,'M40 36H60L50 58Z']],
    hytech:[[white,'M4 20H96V80H4Z'],[red,'M10 26H90V74H10Z'],[white,'M20 34H33V46H67V34H80V66H67V54H33V66H20Z']],
    kampos:[[gold,'M50 3A47 47 0 1 1 49.9 3Z'],['#d91c24','M50 10A40 40 0 1 1 49.9 10Z'],[gold,'M68 30Q50 18 34 30Q22 44 34 66Q50 82 70 68L62 58Q50 66 42 58Q34 48 42 38Q50 30 60 38Z']],
    damms:[['#0d2c6c','M3 15H97L84 85H16Z'],['#26b8ff','M14 26H42Q66 26 66 50Q66 74 42 74H14ZM27 37V63H40Q52 63 52 50Q52 37 40 37Z'],[white,'M70 26H86L80 74H64Z']],
    mph:[['#ff6a14','M2 50 30 8H98L70 92H2Z'],[dark,'M18 70 34 28H45L50 50 63 28H75L60 70H50L55 52 45 70H38L36 52 29 70Z']],
    prima:[[white,'M50 2 98 50 50 98 2 50Z'],['#ce1126','M50 10 90 50 50 90 10 50Z'],[white,'M36 28H58Q72 28 72 42Q72 56 58 56H48V72H36ZM48 38V46H56Q60 46 60 42Q60 38 56 38Z']],
    rodent:[[dark,'M8 8H92V92H8Z'],['#2ff2c6','M20 78 50 18 80 78H66L50 44 34 78Z'],[white,'M44 66H56V78H44Z']],
    part:[['#14213d','M2 30 50 2 98 30V70L50 98 2 70Z'],[white,'M30 74 50 22 70 74H58L54 62H46L42 74ZM48 52H52L50 44Z']],
    trydent:[['#234cc4','M50 2 96 50 50 98 4 50Z'],[white,'M30 24 36 24 38 48H46V18H54V48H62L64 24H70L68 56H54V82H46V56H32Z']],
    ayex:[['#6a1fd0','M3 3H97V97H3Z'],['#ff3fa4','M14 82 38 18H52L76 82H62L56 66H34L28 82ZM38 54H52L45 34Z'],[white,'M74 18H88L80 40H66Z']],
    vanam:[['#0f1c2e','M50 3A47 47 0 1 1 49.9 3Z'],['#16a8a0','M18 26H34L50 62 66 26H82L58 80H42Z'],[white,'M44 18H56L50 30Z']]
  };
  for(const id of ['kampos','trydent','mph','part','vanam','rodent','prima','hytech','ayex','damms'])badges[id+'3']=badges[id];
  // Karting constructors.
  Object.assign(badges,{
    tonnykart:[['#18a144','M50 2 94 18V54Q94 82 50 98Q6 82 6 54V18Z'],['#ff8a1c','M22 24H78V38H57V82H43V38H22Z'],[white,'M30 86H70L50 93Z']],
    kartrepublik:[[dark,'M50 2A48 48 0 1 1 49.9 2Z'],['#e5202a','M50 12 61 38 89 38 66 55 75 83 50 66 25 83 34 55 11 38 39 38Z'],[white,'M44 44H56V56H44Z']],
    crj:[['#d3182b','M50 2 98 50 50 98 2 50Z'],[white,'M18 44H82V56H18Z'],['#111214','M50 16 58 44H42ZM42 56H58L50 84Z']],
    birrel:[[white,'M6 6H94V94H6Z'],['#d3202d','M22 18H60Q80 18 80 34Q80 46 68 50Q82 54 82 68Q82 82 62 82H22ZM36 30V44H58Q64 44 64 37Q64 30 58 30ZM36 56V70H60Q67 70 67 63Q67 56 60 56Z']],
    sodikarte:[['#1d4fd0','M4 4H96V96H4Z'],[white,'M10 58Q30 30 50 52Q70 74 90 46V62Q70 90 50 68Q30 46 10 74Z'],[white,'M40 16H60V36H40Z']],
    parolini:[['#ffd21a','M50 2 94 26V74L50 98 6 74V26Z'],['#15161a','M20 32 50 50 80 32V48L50 66 20 48ZM20 56 50 74 80 56V68L50 86 20 68Z']],
    pragga:[['#0b1f4a','M50 2A48 48 0 1 1 49.9 2Z'],['#0c9fb2','M56 8 22 56H46L38 92 78 40H54L64 8Z']],
    expritt:[['#101935','M8 6H92L86 70 50 96 14 70Z'],['#b6ff1c','M24 50H60V32L84 56 60 80V62H24Z']],
    enerjee:[['#ff6b0f','M50 4 98 92H2Z'],[white,'M56 26 34 66H50L44 84 68 48H52L60 26Z']],
    riccardi:[['#5b2bd6','M50 2A48 48 0 1 1 49.9 2Z'],['#ffcf24','M18 70 24 30 38 50 50 22 62 50 76 30 82 70Z'],[white,'M18 74H82V82H18Z']]
  });
  // Each brand has a symbol, a typographic treatment and independent lettering.
  // Shapes use even-odd winding so holes reveal the paint underneath.
  const symbols={
    avian:'M1 19 47 42 97 9 63 54 77 52 45 92 32 54Z',
    bolt:'M42 2H90L57 40H88L16 99 36 57H9Z',
    arc:'M4 90 44 10H63L98 90H73L53 37 26 90ZM37 83 51 55 65 83Z',
    wind:'M2 22H71L95 42H24ZM15 51H92L78 67H33ZM33 74H71L56 91Z',
    gem:'M50 4 99 50 50 96 1 50ZM50 24 77 50 50 76 23 50ZM49 35 66 49 49 66 34 49Z',
    globe:'M1 50A49 49 0 1 0 99 50A49 49 0 1 0 1 50M15 47Q51 21 85 38L80 48Q53 36 23 56ZM26 66Q57 49 76 57L71 68Q50 62 33 74Z',
    bird:'M1 21Q47 10 60 48L99 25 73 71 61 69 49 85Q43 38 1 21Z',
    claw:'M3 26 31 7 4 85ZM27 35 66 5 32 96ZM61 41 98 10 70 82Z',
    shell:'M49 4 61 8 55 62 71 12 84 23 64 63 92 33 98 54 70 76 69 87H29L28 76 2 54 7 33 36 63 16 23 29 12 45 62 39 8Z',
    drop:'M50 2Q96 50 88 68A40 40 0 0 1 12 68Q4 50 50 2M40 44Q7 73 46 82Q32 67 40 44',
    star:'M50 0 62 34 98 35 70 57 78 94 50 73 19 94 29 57 1 35 37 34Z',
    horn:'M4 9 33 34 45 29 39 47 61 47 55 29 67 34 96 9 89 43 77 54 67 79 50 96 33 79 23 54 11 43ZM22 50 40 56 40 65ZM78 50 60 56 60 65Z',
    cloud:'M24 82C-6 82-8 35 23 35C32-6 88 11 82 44C106 44 106 82 80 82Z',
    fast:'M8 14H54L92 50 54 86H8L45 50ZM41 27 64 50 41 73H51L75 50 51 27Z',
    box:'M4 26 49 3 96 26 50 49ZM4 36 44 57V97L4 73ZM55 57 96 36V73L55 97Z',
    pay:'M4 54A36 36 0 1 0 76 54A36 36 0 1 0 4 54M29 34A34 34 0 1 0 97 34A34 34 0 1 0 29 34',
    ring:'M3 50A47 47 0 1 0 97 50A47 47 0 1 0 3 50M25 50A25 25 0 1 0 75 50A25 25 0 1 0 25 50M44 8V55L72 70 79 58 58 46V8Z',
    orbit:'M5 55A41 41 0 1 0 87 55A41 41 0 1 0 5 55M24 55A22 22 0 1 0 68 55A22 22 0 1 0 24 55M69 8H99V37H69Z',
    wifi:'M1 35Q50-9 99 35L86 49Q50 18 14 49ZM21 55Q52 28 79 55L65 69Q50 56 35 69ZM35 78 50 67 65 78 50 94Z',
    pill:'M13 27H87V73H13ZM24 42V58H78V42Z',
    mountain:'M0 84 36 14 56 46 69 21 100 84 69 49 57 78 38 47 21 84Z',
    chip:'M9 9H91V91H9ZM21 21V79H79V21ZM31 31H69V69H31Z',
    key:'M52 4A31 31 0 1 0 80 50L98 68 89 94 48 60ZM31 23 18 36 34 50 47 37Z',
    fizz:'M4 51A39 39 0 1 0 82 51A39 39 0 1 0 4 51M62 15A15 15 0 1 0 92 15A15 15 0 1 0 62 15M24 44Q33 29 58 33Q38 36 30 55Z',
    leaf:'M4 18Q80 4 84 71L33 37 71 82Q12 98 4 18M59 12Q86 15 90 41L99 9Z',
    sun:'M1 54A49 49 0 0 1 99 54ZM3 61H97L91 71H8ZM18 78H84L65 88H34Z',
    link:'M0 51 40 11H69L29 51 49 72 35 88ZM100 49 60 89H31L71 49 51 28 65 12Z',
    crown:'M6 23 33 47 50 10 67 47 94 23 83 75H17ZM19 81H81V91H19Z',
    wing:'M1 28H99L80 45H19ZM22 52H78L62 67H37ZM40 73H59L50 86Z',
    boltNut:'M50 1 94 26V74L50 99 6 74V26ZM50 30A20 20 0 1 0 50 70A20 20 0 1 0 50 30',
    peak:'M8 85 31 12H51L29 85ZM38 85 61 12H92L72 36 55 85Z',
    eye:'M0 50Q50-23 100 50Q50 123 0 50ZM28 50A22 22 0 1 0 72 50A22 22 0 1 0 28 50M40 50A10 10 0 1 0 60 50A10 10 0 1 0 40 50'
  };

  const brands={
    kestrel:['KESTREL','avian','wide'], voltare:['VOLTARE','bolt','fast'], arclight:['ARCLIGHT','arc','wide'],
    northwind:['NORTHWIND','wind','fast'], meridian:['Meridian','gem','serif'], talon:['TALON','claw','fast'],
    halcyon:['HALCYON','bird','wide'], slipstream:['SLIPSTREAM','peak','fast'],
    buck:['BuckMe','horn','sans','Vehicle rental. Bring it back in one piece.'],
    soda:['Sod Off!','fizz','script','The aggressively refreshing soda.'],
    shart:['SHARTLINK','orbit','fast','High-speed internet. Occasional brownouts.'],
    skids:['SkidMarx','peak','round','Performance underwear. Tested under pressure.'],
    faux:['FAUXLEX','crown','roman','Correct twice a day.'],
    pits:['PITSUBISHI','gem','block'], sheld:['Shellfish','shell','sans','Premium oil. For cars with expensive tastes.'],
    fuel:['PetrOlé','drop','round'], drips:['DRIPCO','drop','wide'], slick:['SLICK 50/50','drop','fast'],
    gassy:['GASOLINA','sun','retro'], gloss:['LUBE JOB','boltNut','block','We get into tight spaces.'],
    oracle:['ORIFICE','eye','wide','Enterprise software. Pay through the nose.'],
    soft:['MacroHard','box','sans','Productivity software. Updates during qualifying.'],
    nvid:['inVYDIA','eye','sans'], doodle:['Gaggle','orbit','sans'], cloud:['Cloud Nein','cloud','round'],
    gpus:['OVERCLOCK','chip','wide'], data:['DataLeak','link','sans','Your data is our business. And everyone else’s.'],
    sped:['DreadEx','fast','block','When it absolutely has to be late.'],
    parcel:['DHLATER','wind','fast'], post:['OOPS','box','block','Worldwide parcel misplacement.'],
    ship:['Ship Happens','box','retro'], move:['YEET','fast','fast','Same day. Wrong address.'],
    watch:['TAG HOURS','ring','block'], tock:['TIKK','ring','wide'], clock:['LAST MINUTE','ring','fast'],
    pay:['PayFoul','pay','round'], cash:['Crapital One','arc','serif','What’s left in your wallet?'],
    overdraft:['Overdraft','gem','serif'], debt:['DEBT DIRECT','fast','block'], visa:['VISTA','wing','fast'],
    drink:['Piston Pop','fizz','retro'], juice:['TURBO JUICE','bolt','fast'], milk:['MooD','horn','sans'],
    cola:['Choke Cola','fizz','script','Best served under pressure.'], water:['WET.','drop','block'],
    lemon:['Bitter Lemon','leaf','script'], chips:['Crispy Bits','sun','round'], bun:['Bun Intended','sun','round'],
    nuts:['DEEZ NUTS','boltNut','block','Precision fasteners. Always check your torque.'],
    tools:['Snap-Off','key','fast','Tools with a built-in breaking point.'],
    spanner:['SPANNER','key','block'], fix:['BODGIT','boltNut','fast'], grip:['GRIPTEK','claw','wide'],
    lens:['RayBanned','sun','script'], cloth:['PÜFFA','mountain','block'], shoe:['Reboot','fast','sans'],
    kit:['TRIP STRIPE','peak','fast'], laces:['LACELESS','link','wide'], bag:['Excess','mountain','script'],
    air:['AIR FARES','wing','fast'], jet:['EASYDEBT','bird','block'], fly:['Ryanairball','avian','sans'],
    delays:['DELAYWAYS','wing','roman'], first:['LAST CLASS','bird','wide'],
    tel:['No Signal','wifi','sans'], bar:['onebar','wifi','wide'], roam:['ROAMING','orbit','wide'],
    fibre:['LagMobile','link','sans'], ping:['PING!','wifi','block'], stream:['Buffering','cloud','sans'],
    app:['OnlyFins','leaf','round','Social networking for fish.'], song:['Splatify','globe','round'],
    ride:['Ünder','arc','block'], swipe:['Fumble','fizz','sans'], click:['ClickBait','eye','round'],
    bulb:['Red Bulb','bolt','retro'], torque:['TORQUÉ','boltNut','serif'], crash:['Crash Test','star','block'],
    brake:['BREMBRO','ring','fast'], brake2:['STOPIT','pill','block'], brake3:['NOPE','star','wide'],
    // Formula 2 partners: team backers and the drivers' home-market money
    invwatch:['INVINCTA','ring','roman','Watches. Always running slightly fast.'],
    pumba:['PUMBA','fast','sans','Racewear. No worries.'],
    gazebo:['GAZEBO RACING','arc','fast','Garden structures, built for the Nürburgring.'],
    painbridge:['Painbridge','link','sans','Annuities with a bit of a sting.'],
    dammit:['Estrella Dammit','star','script','Brewed in Barcelona. Swearing optional.'],
    tellsell:['TELLSELL','wifi','block','Mexico’s loudest phone network.'],
    looseoil:['Loose Oil','drop','sans','Engine additives. Mostly ends up on the track.'],
    dumbo:['DUMBO','leaf','retro','Dutch supermarkets. Mind the cheese aisle.'],
    stroop:['Stroopwaffle','ring','round','Fuel for the Dutch.'],
    ironminx:['IRON MINX','claw','wide','GT racing, slightly feral.'],
    juanv:['Juan Valdull','mountain','serif','Colombian coffee. Smooth, mostly.'],
    rodentcars:['RODENT CARS','fast','wide','Hypercars from the bottom of the world.'],
    gunness:['Gunness','fizz','serif','Good things come to those who pit.'],
    pavlova:['PAVLOVA','bird','script','New Zealand dessert power.'],
    totally:['TotallyEnergies','sun','sans','Energy, totally.'],
    tata:['TA-TA','arc','block','Trucks, tea and goodbyes.'],
    ppt:['PPT','drop','block','Thai petroleum, presented in slides.'],
    monstar:['MONSTAR','claw','retro','Energy drink with claws.'],
    grappah:['GRAPPAH','drop','roman','Italian spirit. Not a fuel.'],
    ponzi:['Ponzi Partners','pay','serif','Returns guaranteed. By the next investor.'],
    petrobrass:['PETROBRASS','drop','fast','Brazilian oil, polished.'],
    heinekeg:['HEINEKEG','star','serif','When you drive, never drink. When you sponsor, always.'],
    hondo:['HONDO','wing','block','The power of daydreams.'],
    aramcon:['ARAMCON','sun','block','Series energy partner. Terms and conditions apply.'],
    // Formula 3 partners
    estrella:['Estrella Galaxia','star','serif','Spanish lager from a galaxy far, far away.'],
    mapfry:['MAPFRY','shell','block','Insurance for everything except racing incidents.'],
    santandy:['Santandy','ring','sans','Banking with a beach view.'],
    lavazzle:['LAVAZZLE','drop','roman','Italian espresso. Wakes up the whole garage.'],
    pepperoni:['Pepperoni','star','script','Italian beer. Best served with pizza.'],
    ziggo:['ZiggoGo','wifi','round','Dutch broadband. Buffering since 1999.'],
    sparko:['SPARKO','bolt','fast','Race suits, very nearly fireproof.'],
    alpinescars:['ALPINESCARS','star','wide','Racing boots for the scrapes you will collect.'],
    omg:['OMG','ring','block','Steering wheels and seats. Oh my gosh.'],
    wobble:['Wobble 1','pill','sans','Synthetic oil. Keeps it running, mostly.'],
    castroll:['CASTROLL','drop','fast','Liquid engineering. Liquid accounting.'],
    bybyte:['BYBYTE','chip','wide','Crypto exchange. Bye bye, savings.'],
    taghour:['TAG HOUR','crown','serif','Swiss watches. Always on time, rarely on pole.'],
    kingspam:['KINGSPAM','box','block','Insulation panels and unsolicited email.'],
    cognisnot:['cognisnot','eye','sans','IT consulting. Have you tried turning it off and on?'],
    lenoovo:['Lenoovo','chip','sans','Laptops that crash less than the drivers.'],
    dingdong:['DingDong','ring','round','Helmets. Knock knock.'],
    // Karting partners
    lecount:['LeCOUNT','claw','fast','Control slicks. Count the laps, not the sets.'],
    vegan:['VEGAN','leaf','wide','Kart tyres. 100% plant-based grip, allegedly.'],
    mychrony:['MyCRONY','chip','block','Data loggers that tell your dad where you lost time.'],
    motool:['MOTOOL','drop','fast','Two-stroke oil. Smells like Sunday morning.'],
    rotaxi:['ROTAXI','orbit','wide','Engines. And a lift home.'],
    freelance:['FREELANCE','wing','block','Kart parts, invoiced eventually.'],
    kgb:['KGB','star','block','Bumpers, nassau panels and secrets.'],
    aray:['ARAY','crown','retro','Hand-made helmets for small, valuable heads.'],
    stealo:['STEALO','eye','wide','Helmets with radios. Hear your engineer, finally.'],
    birelli:['BIRELLI','peak','fast','Chains and sprockets. Never the weak link.'],
    otk:['OTKAY','gem','sans','Frames, axles and an attitude.'],
    sniffer:['SNIFFER','fizz','retro','Energy drink for paddock all-nighters.'],
    tilly:['TILLYTSON','boltNut','block','Carburettors. Mixing it since 1914.'],
    pinkie:['PINKIE','ring','round','Junior racing gloves. Pinky promise.'],
    vortecks:['VORTECKS','wind','fast','Two-stroke engines. Spins right round.'],
    iamehk:['IAMEH','gem','wide','Engines from Bergamo. I am, eh?'],
    tn:['TN RACING','boltNut','block','Engines. Not TM. Definitely not TM.'],
    birrelli:['BIRREL','bird','serif','Chassis. Beer not included.']
  };
  // Repeating one ID buys several panels. Null means the slot is left as bare paint.
  const locations={
    title:'Sidepod & helmet',rear:'Rear wing',engine:'Engine cover',front:'Front wing',
    halo:'Halo',finance:'Sidepod deck',oil:'Nose & sidepod',tech:'Sidepod deck & halo',
    freight:'Chassis',time:'Rear endplate',drink:'Chassis',tools:'Lower sidepod',
    phone:'Airbox',app:'Nose',kit:'Halo',airline:'Shark fin',
    brake:'Front endplate',nose:'Nose tip',mirror:'Mirrors'
  };
  // The same slots on a kart.
  const kartLocations={title:'Sidepods & suit',rear:'Rear bumper',engine:'Front panel & suit',front:'Nose & suit',halo:'Suit',
    finance:'Sidepod tops',oil:'Seat back',tech:'Sidepod tops',drink:'Nose',kit:'Sleeves',brake:'Nose'};
  const slots=Object.keys(locations);
  const panels={nose:'Chassis',pod:'Lower sidepod',cover:'Engine cover',tail:'Sidepod',air:'Airbox',fin:'Shark fin'};
  // Where a slot sits on this team's car, or null where the design has no room for it.
  const where=(id,slot)=>karts[id]?kartLocations[slot]||null:lookOf({id}).spots?.[slot]===null?null:panels[lookOf({id}).spots?.[slot]?.[4]]||locations[slot];
  // Main field, secondary, keyline, title ink, engine field, engine ink, rear field, rear ink.
  const teams={
    mercedeez:['Silver Current',['#c4d2db','#0b1920','#00f9c8',dark,'#101b22',white,'#00ecc0',dark],
      'kestrel soft drips northwind shart meridian drips gpus parcel faux water nuts bar song cloth halcyon brake soft ping'],
    ferrarei:['Rosso Corsa',['#e3071a','#700314','#ffca32',white,'#db0218',white,'#fff7ea','#ab0014'],
      'voltare sheld soft talon faux overdraft sheld nvid sped faux cola spanner roam ride lens air brake2 voltare sheld'],
    redbulb:['High Voltage',['#121c50','#090f29','#ffca13',white,'#162456',white,'#131934',white],
      'oracle bulb arclight shart buck visa fuel cloud move watch bulb nuts shart app skids jet brake oracle click'],
    mclaran:['Apex Peel',['#ff7800','#101217','#7fe5ff',dark,'#15171b',white,'#ff8000',dark],
      'doodle northwind buck talon drink pay slick gpus parcel tock drink tools bar song kit first brake3 grip ping'],
    racingbulbs:['Flashpoint',['#f6fbff','#1335d4','#ff143c','#1528b2','#1634cf',white,'#1432b8',white],
      'visa pay bulb ride song cash gassy nvid post tock bulb nuts tel swipe shoe fly brake2 talon -'],
    alpain:['Bubblegum Ridge',['#ff70ac','#0844bd','#79e2ff','#091a51','#0a40b8',white,'#ff69ad','#091954'],
      'soda halcyon shart skids fibre meridian fuel soft ship watch soda tools fibre app bag halcyon brake water ping'],
    haaz:['Stars & Spanners',['#f2f4f8','#182130','#ef142b','#151b28','#e0162a',white,'#e21830',white],
      'pits meridian fix buck post meridian gloss data post clock milk nuts bar click cloth air brake spanner -'],
    oddi:['Mirror Signal',['#949ca8','#1c1c23','#ff1436','#0a101f','#21232c',white,'#ff1534',white],
      'slipstream nvid gpus grip soft debt drips nvid sped faux water tools tel stream shoe - brake2 torque -'],
    willyams:['Tidal Shift',['#0b32bf','#061747','#00dcff',white,'#081c5c',white,'#00d7fc',dark],
      'cash buck kestrel parcel click cash sheld data parcel watch juice spanner ping song laces delays brake - -'],
    faston:['British Racing Slime',['#02674e','#053632','#c6ff23',white,'#005443',white,'#054637','#d9ff57'],
      'gassy voltare halcyon grip faux meridian gassy cloud ship faux lemon nuts roam app lens halcyon brake2 - -'],
    // Formula 2 teams carry fewer partners, so more slots stay as bare paint.
    invincta:['Black Gold',['#121212','#2a2a2a','#d6ae4a',white,'#141414','#d6ae4a','#121212','#d6ae4a'],
      'invwatch invwatch pumba talon aramcon overdraft - gpus - invwatch - - - - pumba - brake2 talon parcel'],
    hytech:['Lab Coat',['#f2f3f5','#d51f2e','#14213d',dark,'#e9eaee','#d51f2e','#d51f2e',white],
      'gazebo painbridge gazebo talon aramcon painbridge - - - tock - tools - - - - brake talon parcel'],
    kampos:['Fiesta',['#d91c24','#8e0d12','#ffd33d',white,'#c8161d','#ffd33d','#ffd33d','#8e0d12'],
      'dammit tellsell dammit talon aramcon - gassy - - clock dammit - tellsell - - - brake3 talon parcel'],
    damms:['Riviera',['#0d2c6c','#071a42','#26b8ff',white,'#0f3277',white,'#26b8ff',dark],
      'looseoil looseoil looseoil talon aramcon - looseoil - - watch - - - - - - brake talon parcel'],
    mph:['Hazard',['#ff6a14','#15171c','#ffd400',dark,'#15171c','#ff6a14','#15171c','#ff6a14'],
      'dumbo stroop dumbo talon aramcon - - - ship - stroop nuts - - - - brake2 talon parcel'],
    prima:['Tricolore',['#ce1126','#f4f4f4','#0c8a45',white,'#b80e21',white,'#f4f4f4','#ce1126'],
      'ironminx juanv ironminx talon aramcon debt - - - tock juanv - - - - - brake talon parcel'],
    rodent:['Night Glow',['#15171d','#272b35','#2ff2c6',white,'#1b1e26','#2ff2c6','#2ff2c6',dark],
      'rodentcars gunness pavlova talon aramcon - - - - - gunness - - - - - brake3 talon parcel'],
    part:['Clean Sheet',['#f4f6fa','#14213d','#e8b21b',dark,'#14213d',white,'#14213d',white],
      'totally tata ppt talon aramcon - totally - - clock - - tata - - - brake2 talon parcel'],
    trydent:['Sea Spray',['#234cc4','#122a78','#f2f4f8',white,'#1d40a8',white,'#f2f4f8','#122a78'],
      'monstar grappah monstar talon aramcon - drips - post - monstar - - - - - brake talon parcel'],
    ayex:['Neon Rush',['#6a1fd0','#33106b','#ff3fa4',white,'#5a19b5','#ff3fa4','#ff3fa4',white],
      'ponzi petrobrass ponzi talon aramcon ponzi petrobrass - - - - - - - - - brake2 talon parcel'],
    vanam:['Lagoon',['#16a8a0','#0f1c2e','#f2c84b',white,'#0f1c2e','#16a8a0','#0f1c2e','#16a8a0'],
      'heinekeg hondo heinekeg talon aramcon - gloss - - watch - - hondo - - - brake3 talon parcel'],
    calidac:['Split Decision',['#11151d','#fcfaf1','#e2ba78',white,'#f9f7ef','#15171d','#11151d','#efd69c'],
      'sped talon cash crash skids cash slick soft sped clock cola nuts tel ride - - brake3 - -']
  };
  // Formula 3 teams: the same organisations as in Formula 2, so the same colours, but their own, smaller partners.
  for(const [id,roster] of Object.entries({
    kampos3:'estrella mapfry estrella talon aramcon santandy - - - clock estrella - - - sparko - brake3 talon parcel',
    trydent3:'lavazzle monstar lavazzle talon aramcon - wobble - - - lavazzle - - - omg - brake talon parcel',
    mph3:'ziggo dumbo ziggo talon aramcon - castroll - ship - - nuts ziggo - - - brake2 talon parcel',
    part3:'cognisnot totally cognisnot talon aramcon - totally - - taghour - - - - alpinescars - brake2 talon parcel',
    vanam3:'heinekeg kingspam heinekeg talon aramcon - - - - watch - tools - - sparko - brake3 talon parcel',
    rodent3:'rodentcars bybyte rodentcars talon aramcon bybyte - - - - gunness - - - - - brake3 talon parcel',
    prima3:'pepperoni ironminx pepperoni talon aramcon - - lenoovo - tock - - - - sparko - brake talon parcel',
    hytech3:'lenoovo gazebo lenoovo talon aramcon painbridge - lenoovo - - - tools - - - - brake talon parcel',
    ayex3:'dingdong ponzi dingdong talon aramcon ponzi - - - - - - - - omg - brake2 talon parcel',
    damms3:'wobble looseoil wobble talon aramcon - looseoil - - taghour - - - - alpinescars - brake talon parcel'}))
    teams[id]=[teams[id.slice(0,-1)][0],teams[id.slice(0,-1)][1],roster];
  // Karting teams: [name, palette, roster]. kartLocations says where each slot goes.
  Object.assign(teams,{
    tonnykart:['Verde Factory',['#18a144','#0b5f26','#ff8a1c',white,'#0f2c18',white,'#18a144',white],
      'otk lecount motool vegan sparko otk birelli mychrony - - sniffer - - - aray - kgb - -'],
    kartrepublik:['Nero Republik',['#16171b','#2b2c33','#e5202a',white,'#16171b','#e5202a','#e5202a',white],
      'iamehk lecount motool freelance omg mychrony iamehk tilly - - - - - - stealo - kgb - -'],
    crj:['Rosso Classico',['#d3182b','#7d0d17','#111214',white,'#111214',white,'#111214',white],
      'tn lecount motool vegan sparko - birelli mychrony - - sniffer - - - aray - kgb - -'],
    birrel:['Bianco Corsa',['#f2f3f5','#d3202d','#141820',dark,'#d3202d',white,'#d3202d',white],
      'birrelli lecount motool freelance alpinescars - birelli mychrony - - - - - - dingdong - kgb - -'],
    sodikarte:['Bleu de France',['#1d4fd0','#0f2b78','#ffffff',white,'#0f2b78',white,'#ffffff','#1d4fd0'],
      'sniffer lecount motool vegan omg - tn mychrony - - sniffer - - - stealo - kgb - -'],
    parolini:['Giallo Veloce',['#ffd21a','#15161a','#e01b2b',dark,'#15161a','#ffd21a','#15161a','#ffd21a'],
      'rotaxi lecount motool freelance sparko - birelli tilly - - - - - - aray - kgb - -'],
    pragga:['Praha Teal',['#0c9fb2','#0b1f4a','#ffffff',white,'#0b1f4a','#0c9fb2','#0b1f4a',white],
      'pinkie lecount motool vegan alpinescars - iamehk mychrony - - - - - - dingdong - kgb - -'],
    expritt:['Lime Shock',['#101935','#1f2c5a','#b6ff1c',white,'#b6ff1c',dark,'#b6ff1c',dark],
      'sniffer lecount motool freelance omg - tn mychrony - - sniffer - - - stealo - kgb - -'],
    enerjee:['Arancia',['#ff6b0f','#a63c00','#ffffff',white,'#15161a','#ff6b0f','#15161a',white],
      'castroll lecount motool vegan sparko - tn tilly - - - - - - aray - kgb - -'],
    riccardi:['Viola Reale',['#5b2bd6','#2e1478','#ffcf24',white,'#2e1478','#ffcf24','#ffcf24','#2e1478'],
      'vortecks lecount motool freelance alpinescars - birelli mychrony - - - - - - dingdong - kgb - -']
  });
  function resolve(id, swaps={}) {
    const [name,palette,roster]=teams[id], ids=roster.split(' ');
    if(ids.length!==slots.length)throw Error('Incomplete roster for '+id);
    const deals=Object.fromEntries(slots.map((k,i)=>[k,ids[i]==='-'?null:ids[i]]));
    for(const [slot,brand] of Object.entries(swaps)){
      if(!slots.includes(slot))throw Error('Unknown livery placement '+slot);
      deals[slot]=brand;
    }
    for(const key of Object.values(deals)){
      if(key!==null&&!Object.hasOwn(brands,key))throw Error('Unknown partner '+key);
    }
    return {id,name,palette,deals,key:JSON.stringify([id,...Object.values(deals)])};
  }
  // Produce a serialisable override for the next grid without mutating
  // the team, default roster, or another driver's overrides.
  function replacePartner(id,oldKey,newKey,swaps={}){
    const {deals}=resolve(id,swaps);
    if(!oldKey || !Object.values(deals).includes(oldKey))throw Error('Partner is not on this car');
    const next={...swaps};
    for(const slot of slots)if(deals[slot]===oldKey)next[slot]=newKey;
    resolve(id,next);
    return next;
  }
  function box(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function path(g,c,d){g.fillStyle=c;g.fill(new Path2D(d),'evenodd');}
  function place(g,x,y,sx,sy,fn) {
    g.save();g.translate(x,y);g.scale(sx,sy);fn();g.restore();
  }
  function badge(g,id,x,y,h){
    place(g,x,y,h/100,h/100,()=>{
      g.translate(-50,-50);
      for(const [c,d] of badges[id])path(g,c,d);
    });
  }
  function crest(id){
    const parts=badges[id].map(([c,d])=>'<path fill="'+c+'" fill-rule="evenodd" d="'+d+'"/>');
    return '<svg aria-hidden="true" class="crest" viewBox="0 0 100 100">'+parts.join('')+'</svg>';
  }
  // ---------- Lettering ----------
  // The faces are cut down to the letters on the cars and built into the page (fonts/).
  const fonts={wide:'400 100px SignWide,Arial,sans-serif',fast:'italic 800 100px SignFast,Arial,sans-serif',
    sans:'800 100px SignSans,Arial,sans-serif',round:'900 100px SignRound,Arial,sans-serif',script:'400 100px SignScript,Georgia,serif',
    retro:'400 100px SignRetro,Arial,sans-serif',serif:'800 100px SignSerif,Georgia,serif',roman:'800 100px SignRoman,Georgia,serif',
    block:'700 100px SignBlock,"Barlow Condensed",Impact,Arial,sans-serif'};
  // Fit the ink into a box without ever stretching the letters. align: -1 starts at x, 0 centres on it, 1 ends there.
  function lettering(g,str,x,y,w,h,ink,style='sans',align=0,line) {
    g.save();g.font=fonts[style];g.textAlign='left';g.textBaseline='alphabetic';
    const m=g.measureText(str),l=m.actualBoundingBoxLeft,r=m.actualBoundingBoxRight,a=m.actualBoundingBoxAscent,b=m.actualBoundingBoxDescent;
    const k=Math.min(w/Math.max(1,l+r),h/Math.max(1,a+b)), wide=(l+r)*k;
    g.translate(x-wide*(align+1)/2,y);g.scale(k,k);
    if(style==='wide'){g.strokeStyle=ink;g.lineWidth=4;g.strokeText(str,l,(a-b)/2);}   // a light face: hold its own at a distance
    if(line){g.strokeStyle=line;g.lineWidth=9;g.lineJoin='round';g.strokeText(str,l,(a-b)/2);}
    g.fillStyle=ink;g.fillText(str,l,(a-b)/2);g.restore();
    return wide;
  }
  // A partner's mark and wordmark in one ink, as large as fits the panel and no larger.
  function logo(g,key,x,y,w,h,ink=white,align=0){
    if(!key)return;
    const [str,mark,style]=brands[key], own=!['script','roman'].includes(style);
    g.save();g.font=fonts[style];
    const m=g.measureText(str),tw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,th=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
    g.restore();
    const letter=h*(own?.74:1), sign=own?h*1.24:0;
    const k=Math.min(1,w/(sign+tw*letter/Math.max(1,th))), wide=(sign+tw*letter/Math.max(1,th))*k;
    const x0=x-wide*(align+1)/2;
    if(own)place(g,x0,y-h*k*.5,h*k/100,h*k/100,()=>path(g,ink,symbols[mark]));
    lettering(g,str,x0+sign*k,y,wide-sign*k+.01,letter*k,ink,style,-1);
  }

  // ---------- Paint ----------
  // A paint is a colour and how it takes the light: how metallic, how rough.
  const paint=(c,m,r)=>({c,m,r});
  const gloss=c=>paint(c,.12,.2), satin=c=>paint(c,.1,.5), pearl=c=>paint(c,.42,.24), metal=c=>paint(c,.74,.27), chrome=c=>paint(c,1,.085);
  const carbon=paint('#15171b',.34,.44), black=gloss('#0b0d11'), snow=gloss('#f3f5f8');
  const fade=(x0,y0,x1,y1,...stops)=>({line:[x0,y0,x1,y1],stops});
  // Every design is drawn twice, once for its colours and once for its finish (roughness in green, metal in blue).
  function painter(g,finish){
    const ink=p=>{
      if(!p.stops)return finish?'rgb(0,'+Math.round(p.r*255)+','+Math.round(p.m*255)+')':p.c;
      const q=g.createLinearGradient(...p.line);
      p.stops.forEach((s,i)=>q.addColorStop(i/(p.stops.length-1),ink(s)));return q;
    };
    const p={g,finish,flip:1,ink,
      all:c=>box(g,ink(c),-20,-300,900,900),
      box:(c,x,y,w,h)=>box(g,ink(c),x,y,w,h),
      fill:(c,d)=>path(g,ink(c),d),
      line:(c,w,d)=>{g.strokeStyle=ink(c);g.lineWidth=w;g.lineJoin='round';g.lineCap='butt';g.stroke(new Path2D(d));},
      dot:(c,x,y,r)=>{g.fillStyle=ink(c);g.beginPath();g.arc(x,y,r,0,7);g.fill();},
      // artwork that has to read the right way round on both flanks
      upright:(x,y,fn)=>{if(!finish)place(g,x,y,p.flip,1,fn);},
      badge:(id,x,y,h)=>p.upright(x,y,()=>badge(g,id,0,0,h)),
      logo:(key,x,y,w,h,c,align=0)=>p.upright(x,y,()=>logo(g,key,0,0,w,h,c,align)),
      text:(str,x,y,w,h,c,style)=>p.upright(x,y,()=>lettering(g,str,0,0,w,h,c,style)),
      // a staggered field of small shapes; fn gets the centre and how far across the field it is
      field:(x0,y0,x1,y1,dx,dy,fn)=>{
        for(let j=0,y=y0;y<=y1;y+=dy,j++)for(let x=x0+(j%2)*dx/2;x<=x1;x+=dx)fn(x,y,(x-x0)/(x1-x0),(y-y0)/(y1-y0),j);
      },
      shape:(c,sym,x,y,s)=>place(g,x,y,s/100,s/100,()=>{g.translate(-50,-50);path(g,ink(c),sym);})
    };
    return p;
  }
  const hexagon='M50 0 93 25V75L50 100 7 75V25Z', diamond='M50 0 100 50 50 100 0 50Z', chevron='M0 0H46L100 50 46 100H0L54 50Z';

  // ---------- The car sheet ----------
  // One continuous drawing per team, wrapped over the nose, sidepods, engine cover and fin by position, so a line runs on
  // from panel to panel. Units are centimetres on the car.
  //   side(p,s)  X runs from the nose tip (0) to the tail (540), Y from the top of the airbox (0) to the floor (108); s is 1 on
  //              the car's left, -1 on its right. Landmarks: front wheel 67-139, sidepod 228-460 (Y 45-88), airbox 317,
  //              engine cover 317-524, fin 400-510, rear wheel 427-499.
  //   top(p)     the nose from above: X as before, across from -28 to 28 (positive is the car's left)
  // The sidepod decks carry on the colours of the shoulder below them.
  const sheet={w:2048,h:1024,px:3.76,flank:406,deck:1.76};
  const looks={};
  Object.assign(looks,{
    mercedeez:{
      side(p){
        const silver=metal('#aeb8bf'),teal=gloss('#00d9bd');
        p.all(silver);
        p.fill(black,'M306 -2C326 34 366 40 396 74L418 110H560V-2Z');
        p.field(346,24,520,104,11,9.6,(x,y,u)=>{
          const e=366+(y-40)*.62, d=x-e;
          if(d>-16&&d<100&&(y>50||x>396))p.shape(d<0?black:silver,hexagon,x,y,d<0?10+d*.45:Math.max(0,8.6-d*.086));
        });
        p.line(teal,1.7,'M-4 100C80 97 150 104 222 94C262 88 292 92 334 91C420 88 470 62 545 26');
        p.line(teal,.55,'M-4 103C80 100 150 107 222 97.5C262 91.5 292 95 334 94C420 91 474 66 545 30');
      },
      top(p){
        p.all(metal('#aeb8bf'));
        for(const s of [-1,1])p.line(gloss('#00d9bd'),.8,'M252 '+s*15+'L150 '+s*9+' 8 0');
      },
      ink:{pod:'#0c1014',tail:white,cover:white,air:white,fin:white,nose:'#0c1014',top:'#0c1014',deck:'#0c1014'},
      wing:{field:black,ink:'#dfe6ea',tip:metal('#aeb8bf'),flap:metal('#aeb8bf'),flapInk:'#0c1014',edge:gloss('#00d9bd'),vane:'#aeb8bf'},
      spots:{engine:[364,32,32,5.4]}
    },
    ferrarei:{
      side(p){
        const cream=gloss('#f7f4ec'),deep=gloss('#86040f');
        p.all(paint('#d30b1b',.3,.2));
        p.fill(cream,'M296 40 312 -2H352C378 14 424 24 520 40L474 60C420 47 366 46 330 52Z');
        p.line(deep,.9,'M292 43 328 55C366 49 420 50 476 63L526 44');
        p.fill(carbon,'M-4 104 150 103 232 99 272 85 330 90 461 95V112H-4Z');
        p.line(gloss('#ffd21f'),.8,'M-4 101.5 150 100.5 230 96.5 271 82.5 330 87.5 462 92.5');
        p.badge('ferrarei',222,60,13);
      },
      top(p){
        p.all(paint('#d30b1b',.3,.2));
        [['#008f4c',3.4],['#f7f4ec',0],['#ffd21f',-3.4]].forEach(([c,y])=>p.box(gloss(c),6,y-.7,18,1.4));
        p.fill(gloss('#f7f4ec'),'M250 -14 206 -5 206 5 250 14Z');
      },
      ink:{pod:white,tail:white,cover:'#b30415',air:'#b30415',fin:'#b30415',nose:white,top:white,deck:white},
      wing:{field:paint('#d30b1b',.3,.2),ink:white,tip:gloss('#f7f4ec'),flap:paint('#d30b1b',.3,.2),flapInk:white,edge:gloss('#ffd21f'),vane:'#f1ede2'}
    },
    redbulb:{
      side(p){
        const navy=pearl('#13235c'),weave=pearl('#1c3280'),yellow=gloss('#ffc40c'),scarlet=gloss('#e0142e');
        p.all(navy);
        p.field(-6,0,540,108,7,3.5,(x,y)=>p.shape(weave,diamond,x,y,2.6));
        p.fill(yellow,'M-4 60H37L22 112H-4Z');p.fill(scarlet,'M37 60H42L27 112H22Z');
        // the bolt off the crest, drawn the length of the engine cover
        p.fill(scarlet,'M322 58 398 30 390 42 470 22 520 30 424 58 440 44 352 72Z');
        p.fill(yellow,'M340 55 398 34 391 46 476 27 503 31 432 51 445 38Z');
        p.fill(scarlet,'M228 92 300 88 470 96 V112H228Z');p.line(yellow,.9,'M228 90.5 300 86.5 470 94.5');
        p.badge('redbulb',352,31,40);
      },
      top(p){
        p.all(pearl('#13235c'));
        p.field(-6,-28,252,28,7,3.5,(x,y)=>p.shape(pearl('#1c3280'),diamond,x,y,2.6));
        p.fill(gloss('#ffc40c'),'M-4 -30H37L46 0 37 30H-4Z');p.line(gloss('#e0142e'),3,'M39 -30 48 0 39 30');
      },
      ink:{pod:white,tail:white,cover:white,air:white,fin:white,nose:white,top:white,deck:white},
      spots:{engine:[412,63,34,5],phone:null},
      wing:{field:pearl('#13235c'),ink:white,tip:gloss('#e0142e'),flap:pearl('#13235c'),flapInk:white,edge:gloss('#ffc40c'),vane:'#ffc40c'}
    },
    mclaran:{
      side(p){
        const papaya=paint('#ff7a00',.16,.27),slate=paint('#1a1d22',.42,.36),aqua=gloss('#53d3e6');
        p.all(papaya);
        p.fill(slate,'M-4 98C70 95 150 98 206 88C246 80 262 76 288 86C334 103 382 86 420 58C450 36 486 26 545 20V112H-4Z');
        p.fill(papaya,'M470 48C486 42 506 38 545 34V46C510 50 480 58 452 78Z');
        // the edge breaks into slices, longest at the back
        for(let i=0;i<9;i++){const x=300+i*14,y=95-i*1.5-Math.max(0,i-4)*5.4;p.fill(papaya,'M'+x+' '+y+'l'+(5+i)+' '+(-2-i*.4)+' '+(5-i*.35)+' 4.2 '+(-5-i)+' '+(2+i*.4)+'Z');}
        p.line(aqua,.8,'M-4 95.5C70 92.5 150 95.5 206 85.5C246 77.5 262 73.5 288 83.5');
      },
      top(p){
        p.all(paint('#ff7a00',.16,.27));
        for(const s of [-1,1])p.fill(paint('#1a1d22',.42,.36),'M250 '+s*30+'V'+s*11+'L176 '+s*15+' 96 '+s*30+'Z');
        p.line(gloss('#53d3e6'),.7,'M250 -9.5 172 -13.5 88 -30M250 9.5 172 13.5 88 30');
      },
      ink:{pod:'#121417',tail:white,cover:'#121417',air:'#121417',fin:'#ff8a1c',nose:'#121417',top:'#121417',deck:'#121417'},
      spots:{title:[312,64,70,10],airline:[452,36,24,4.4]},
      wing:{field:paint('#1a1d22',.42,.36),ink:'#ff7a00',tip:paint('#ff7a00',.16,.27),flap:paint('#ff7a00',.16,.27),flapInk:'#121417',edge:gloss('#53d3e6'),vane:'#ff7a00'}
    },
    racingbulbs:{
      side(p){
        const blue=pearl('#1a3edc'),flame=gloss('#e4152d');
        p.all(pearl('#eef2f8'));
        // contour lines that follow the body and close up towards the tail
        for(let i=0;i<9;i++)p.line(blue,.5+i*.2,'M-4 '+(103-i*.4)+'C90 '+(100-i*2)+' 170 '+(104-i*3.2)+' 226 '+(94-i*2.4)+'S330 '+(97-i*1.1)+' 390 '+(88-i*2.6)+'S480 '+(56-i*4.5)+' 545 '+(44-i*7));
        p.fill(black,'M306 40 322 -2H358L394 26 338 45Z');p.fill(flame,'M312 37.5 325 -2H354L386 25 338 42Z');
        p.fill(blue,'M462 -2H560V112H436L452 66Z');p.line(flame,1.6,'M458.5 -2 448.5 66 432.5 112');
        p.badge('racingbulbs',344,21,21);
      },
      top(p){
        p.all(pearl('#eef2f8'));
        for(const s of [-1,1])for(let i=0;i<5;i++)p.line(pearl('#1a3edc'),.4+i*.18,'M-4 '+s*(4+i)+'C80 '+s*(6+i*2.6)+' 150 '+s*(8+i*4)+' 252 '+s*(11+i*4.4));
      },
      ink:{pod:'#1431b8',tail:'#1431b8',cover:'#1431b8',air:white,fin:'#1431b8',nose:'#1431b8',top:'#1431b8',deck:'#1431b8'},
      spots:{title:[318,63,72,10],engine:[414,51,34,5.4],phone:[404,40,18,3.6,'cover'],oil:[400,71,22,4.4],airline:[396,31,22,4,'cover']},
      wing:{field:pearl('#1a3edc'),ink:white,tip:gloss('#e4152d'),flap:pearl('#eef2f8'),flapInk:'#1431b8',edge:pearl('#1a3edc'),vane:'#1a3edc'}
    },
    alpain:{
      side(p){
        const rose=pearl('#ff74b4'),mid=pearl('#1d68f0'),deep=pearl('#0a2c9e');
        p.all(rose);
        // an Alpine skyline: a far ridge, a near ridge and snow on the tops
        p.fill(mid,'M96 112 150 86 172 94 206 66 226 78 262 44 282 57 318 22 336 35 376 6 396 20 430 -2H560V112Z');
        p.fill(deep,'M150 112 196 90 214 98 252 70 272 84 316 56 342 74 392 30 414 48 452 18 474 34 528 2H560V112Z');
        for(const [x,y,k] of [[262,44,1],[318,22,1.1],[376,6,1.2],[206,66,.8]])
          p.fill(snow,'M'+x+' '+y+'l'+9*k+' '+6.2*k+' '+(-4*k)+' '+(.6*k)+' '+(-2*k)+' '+(4*k)+' '+(-4*k)+' '+(-3*k)+' '+(-5*k)+' '+(3.6*k)+' '+(-4*k)+' '+(-1.6*k)+'Z');
        p.badge('alpain',224,58,11);
      },
      top(p){
        p.all(pearl('#ff74b4'));
        p.fill(pearl('#0a2c9e'),'M-4 -30H12L30 0 12 30H-4Z');p.line(snow,1.1,'M15 -30 33 0 15 30');
        for(const s of [-1,1])p.fill(pearl('#1d68f0'),'M250 '+s*30+'V'+s*13+'L214 '+s*19+' 200 '+s*16+' 160 '+s*30+'Z');
      },
      ink:{pod:white,tail:white,cover:white,air:white,fin:white,nose:'#0a2c9e',top:'#0a2c9e',deck:white},
      spots:{engine:[384,47,42,6.4],freight:[166,62,28,5],drink:[158,72,20,4]},
      wing:{field:pearl('#0a2c9e'),ink:white,tip:pearl('#ff74b4'),flap:pearl('#ff74b4'),flapInk:'#0a2c9e',edge:pearl('#1d68f0'),vane:'#1d68f0'}
    },
    haaz:{
      side(p){
        const scarlet=gloss('#db1026');
        p.all(snow);
        p.fill(black,'M392 -2H560V112H346Z');
        p.fill(scarlet,'M346 -2H386L340 112H300Z');
        p.fill(scarlet,'M402 -2H412L366 112H356Z');p.fill(scarlet,'M420 -2H424L378 112H374Z');
        p.fill(black,'M-4 103 210 104 236 96V112H-4Z');p.line(scarlet,1.2,'M-4 101 210 102 236 93.5');
        p.fill(scarlet,'M-4 60H26L10 112H-4Z');
      },
      top(p){
        p.all(snow);p.fill(gloss('#db1026'),'M-4 -30H26V30H-4Z');p.box(black,29,-30,3,60);
        for(const s of [-1,1])p.line(gloss('#db1026'),1.3,'M252 '+s*15+'L104 '+s*13+' 78 '+s*30);
      },
      ink:{pod:'#111318',tail:white,cover:white,air:'#111318',fin:white,nose:'#111318',top:'#111318',deck:'#111318'},
      spots:{title:[279,63,62,9.4],engine:[430,49,34,5.6],oil:[412,74,20,4.4],phone:[178,87,20,3.6,'nose'],tools:[404,83,20,3.4]},
      wing:{field:black,ink:white,tip:gloss('#db1026'),flap:snow,flapInk:'#111318',edge:gloss('#db1026'),vane:'#db1026'}
    },
    oddi:{
      side(p){
        const plate=chrome('#e6eaee'),lava=paint('#e8092c',.34,.24);
        // titanium to the airbox, red sidepods, bare carbon behind, all cut on one angle
        p.all(plate);
        p.fill(carbon,'M344 -2H560V112H296Z');
        p.fill(lava,'M279 42H474L444 112H249Z');
        p.fill(plate,'M273.5 42H276L246 112H243.5Z');
        p.fill(lava,'M452 -2H478L452 60H426Z');p.fill(plate,'M484 -2H487L461 60H458Z');
        p.fill(carbon,'M-4 105 210 105 232 100V112H-4Z');
        p.badge('oddi',213,59,10);
      },
      top(p){
        p.all(chrome('#e6eaee'));p.box(paint('#e8092c',.34,.24),-4,-30,17,60);p.box(carbon,15,-30,2,60);
      },
      ink:{pod:white,tail:white,cover:white,air:white,fin:white,nose:white,top:'#0d0f13',deck:white},
      spots:{title:[338,66,66,9.4],engine:[372,33,32,4.8],airline:null,phone:[178,87,20,3.6,'nose'],oil:[420,76,20,4.2]},
      wing:{field:carbon,ink:white,tip:paint('#e8092c',.34,.24),flap:chrome('#e6eaee'),flapInk:'#0d0f13',edge:paint('#e8092c',.34,.24),vane:'#e8092c',finish:{metalness:.7,roughness:.2}}
    },
    willyams:{
      side(p){
        const royal=paint('#0a34d6',.34,.14),sky=gloss('#2eb4ff'),navy=gloss('#061a66');
        p.all(royal);
        p.fill(navy,'M-4 98C90 92 160 102 230 92L268 82C330 92 400 92 461 96V112H-4Z');
        p.fill(sky,'M228 88 268 77C330 87 400 86 470 78L440 91C390 94 320 92 268 83L228 94Z');
        p.fill(snow,'M314 -2H354C392 13 446 26 545 34V48C470 44 396 38 330 34L304 32Z');
        // three bars, cut to the angle of the W
        for(const x of [408,424,440])p.fill(royal,'M'+x+' 10h7l-14 40h-7Z');
        p.line(snow,.8,'M-4 95C90 89 160 99 230 89');
      },
      top(p){
        p.all(paint('#0a34d6',.34,.14));
        p.fill(snow,'M-4 -30H18L34 0 18 30H-4Z');p.fill(paint('#0a34d6',.34,.14),'M-4 -7 14 0 -4 7Z');
        for(const s of [-1,1])p.line(gloss('#2eb4ff'),1.6,'M40 '+s*30+'L70 '+s*9+' 250 '+s*13);
      },
      ink:{pod:white,tail:white,cover:white,air:'#0a2cb4',fin:'#0a2cb4',nose:white,top:white,deck:white},
      spots:{engine:[380,51,44,6.4],airline:[470,42,20,4],title:[318,66,74,10]},
      wing:{field:snow,ink:'#0a2cb4',tip:gloss('#2eb4ff'),flap:snow,flapInk:'#0a2cb4',edge:gloss('#2eb4ff'),vane:'#2eb4ff'}
    },
    faston:{
      side(p){
        const green=paint('#005c49',.62,.27),deep=paint('#00302a',.5,.3),lime=gloss('#c9f21a');
        p.all(green);
        p.fill(deep,'M-4 100C80 96 150 103 224 95C300 87 350 104 420 82C460 69 500 44 545 34V112H-4Z');
        p.line(lime,1.3,'M-4 98C80 94 150 101 224 93C300 85 350 102 420 80C460 67 500 42 545 32');
        // a feathered wing over the engine cover, only just lighter than the paint
        for(let i=0;i<7;i++)p.fill(paint('#0a7a61',.66,.24),'M'+(330+i*7)+' '+(20+i*4.4)+'C'+(380+i*8)+' '+(14+i*4.8)+' '+(430+i*5)+' '+(20+i*4.6)+' '+(500-i*7)+' '+(30+i*4)+'C'+(440+i*3)+' '+(25+i*4.6)+' '+(390+i*6)+' '+(22+i*4.7)+' '+(330+i*7)+' '+(20+i*4.4)+'Z');
      },
      top(p){
        p.all(paint('#005c49',.62,.27));p.line(gloss('#c9f21a'),1,'M250 -13C160 -10 60 -9 8 0C60 9 160 10 250 13');
      },
      ink:{pod:white,tail:white,cover:white,air:white,fin:white,nose:white,top:white,deck:white},
      wing:{field:paint('#005c49',.62,.27),ink:white,tip:paint('#00302a',.5,.3),flap:paint('#005c49',.62,.27),flapInk:white,edge:gloss('#c9f21a'),vane:'#c9f21a'}
    },
    calidac:{
      // white on the car's left, black on its right; each side fades into the other through the chevrons
      side(p,s){
        const a=s>0?pearl('#f2f2ee'):black,b=s>0?black:pearl('#f2f2ee'),gold=metal('#c7a261');
        p.all(a);
        p.field(338,0,545,108,9,9,(x,y,u)=>{const k=clamp01((x-368+(y-54)*.5)/140);if(k>0)p.shape(b,chevron,x,y,3+k*9.4);});
        p.line(gold,.9,'M-4 101 150 102 232 96 262 86 300 88');
        p.badge('calidac',222,60,12);
      },
      top(p){
        p.box(pearl('#f2f2ee'),-4,0,260,30);p.box(black,-4,-30,260,30);p.box(metal('#c7a261'),-4,-.45,260,.9);
      },
      ink:s=>{const c=s>0?'#101216':white,d=s>0?white:'#101216';return {pod:c,tail:c,cover:c,air:c,fin:d,nose:c,top:c,deck:c};},
      spots:{title:[304,66,72,10],engine:[346,42,30,5.4],phone:[290,81,19,3.6,'pod'],oil:[178,87,20,3.6,'nose'],airline:null,tools:[262,81,20,3.6,'pod']},
      splitTop:true,
      wing:{field:black,ink:white,tip:pearl('#f2f2ee'),flap:s=>s>0?pearl('#f2f2ee'):black,flapInk:s=>s>0?'#101216':white,edge:metal('#c7a261'),vane:'#f2f2ee'}
    }
  });
  const clamp01=v=>Math.max(0,Math.min(1,v));

  // Formula 2 and Formula 3 cars carry a tall fin back to the rear wing (Y 3-60, X 345-533), so their designs climb it.
  Object.assign(looks,{
    invincta:{ // art deco: a gold sunburst behind the engine, and pinstripes into it
      side(p){
        const gold=metal('#d9ac45');
        p.all(paint('#0f0f11',.2,.42));
        for(let i=0;i<9;i++){const a=-.12-i*.17,b=a-.075,R=190;
          p.fill(gold,'M430 70L'+(430+R*Math.cos(a))+' '+(70+R*Math.sin(a))+' '+(430+R*Math.cos(b))+' '+(70+R*Math.sin(b))+'Z');}
        p.dot(paint('#0f0f11',.2,.42),430,70,25);p.g.lineWidth=1.4;p.g.strokeStyle=p.ink(gold);p.g.beginPath();p.g.arc(430,70,28,0,7);p.g.stroke();
        for(const y of [0,2.6,5.2])p.line(gold,.8,'M-4 '+(98+y*.7)+'L226 '+(92+y)+' 262 '+(84+y)+' 402 '+(78+y));
      },
      top(p){p.all(paint('#0f0f11',.2,.42));for(const y of [4,6.2,8.4])for(const s of [-1,1])p.line(metal('#d9ac45'),.7,'M250 '+s*(y+6)+'L-4 '+s*(y-3));},
      ink:{pod:'#e3bb5c',tail:'#e3bb5c',cover:'#e3bb5c',air:'#e3bb5c',fin:'#0f0f11',nose:'#e3bb5c',top:'#e3bb5c',deck:'#e3bb5c'},
      spots:{engine:[368,20,38,6],title:[316,64,72,10]},
      wing:{field:paint('#0f0f11',.2,.42),ink:'#e3bb5c',tip:metal('#d9ac45'),flap:paint('#0f0f11',.2,.42),flapInk:'#e3bb5c',edge:metal('#d9ac45'),vane:'#d9ac45'}
    },
    hytech:{ // a circuit board: traces run back from the nose to a navy tail
      side(p){
        const scarlet=gloss('#d51f2e'),navy=gloss('#14213d');
        p.all(snow);p.fill(navy,'M412 -2H560V112H384V74L398 60V30L412 16Z');
        [[56,300,20],[62,318,34],[68,300,52],[94,340,66],[100,366,80]].forEach(([y,x,to],i)=>{
          const c=i%2?navy:scarlet,run=x+Math.abs(y-to);
          p.line(c,1.1,'M'+(30+i*22)+' '+y+'H'+x+'L'+run+' '+to+'H'+(run+22));p.dot(c,run+24,to,2.3);p.dot(c,30+i*22,y,1.8);
        });
        p.fill(scarlet,'M-4 60H22V112H-4Z');p.line(scarlet,2,'M416 -2V17L402 31V61L388 75V112');
      },
      top(p){p.all(snow);p.box(gloss('#d51f2e'),-4,-30,26,60);for(const s of [-1,1]){p.line(gloss('#14213d'),1,'M40 '+s*7+'H150L160 '+s*13+'H250');p.dot(gloss('#14213d'),40,s*7,1.7);}},
      ink:{pod:'#14213d',tail:white,cover:'#14213d',air:'#14213d',fin:white,nose:'#14213d',top:'#14213d',deck:'#14213d'},
      spots:{engine:[370,11,34,5.4],airline:null},
      wing:{field:gloss('#14213d'),ink:white,tip:gloss('#d51f2e'),flap:snow,flapInk:'#14213d',edge:gloss('#d51f2e'),vane:'#d51f2e'}
    },
    kampos:{ // fiesta bunting along the flank and up the fin
      side(p){
        const sun=gloss('#ffcc2e'),wine=gloss('#8e0d12');
        p.all(gloss('#d5161f'));
        p.fill(sun,'M356 -2H560V112H438C404 90 372 50 356 -2Z');
        const flags=[sun,snow,wine],string=(x,y,n,dx,dy,k)=>{for(let i=0;i<n;i++)p.fill(flags[i%3],'M'+(x+i*dx)+' '+(y+i*dy+Math.sin(i*.9)*1.4)+'h'+k+'l'+(-k/2)+' '+k*1.05+'Z');};
        string(8,94,34,11.4,-.26,9.4);string(150,60,20,9,-1.6,7);
        const back=[gloss('#d5161f'),snow,wine];for(let j=0;j<3;j++)for(let i=0;i<(j<2?7-j*2:9);i++)p.fill(back[(i+j)%3],'M'+(392+j*18+i*11)+' '+(9+j*20)+'h9l-4.5 10Z');
      },
      top(p){p.all(gloss('#d5161f'));for(let i=0;i<14;i++)for(const s of [-1,1])p.fill([gloss('#ffcc2e'),snow,gloss('#8e0d12')][i%3],'M'+(10+i*17)+' '+s*(6+i*.75)+'h12l-6 '+s*8+'Z');},
      ink:{pod:white,tail:'#8e0d12',cover:white,air:white,fin:'#8e0d12',nose:white,top:white,deck:white},
      spots:{engine:[345,36,30,5],title:[312,66,70,10],airline:null},
      wing:{field:gloss('#ffcc2e'),ink:'#8e0d12',tip:gloss('#d5161f'),flap:gloss('#d5161f'),flapInk:white,edge:gloss('#ffcc2e'),vane:'#ffcc2e'}
    },
    damms:{ // Riviera swell: layered waves, breaking on the fin
      side(p){
        p.all(pearl('#0b2560'));
        ['#0f4a9c','#1576cf','#26b8ff','#a9e4ff'].forEach((c,i)=>{
          let d='M-4 '+(101+i*3);for(let x=-4;x<=545;x+=6){const lift=Math.max(0,x-215)*.00074*Math.max(0,x-215);d+='L'+x+' '+(97+i*4.2-lift*(1.02-i*.18)+Math.sin(x*.042+i*1.3)*(3+x*.008)).toFixed(1);}
          p.fill(pearl(c),d+'V112H-4Z');
        });
        p.line(snow,.8,'M'+Array.from({length:92},(_,k)=>{const x=-4+k*6,l=Math.max(0,x-215)*.00074*Math.max(0,x-215);return x+' '+(95.5-l*1.02+Math.sin(x*.042)*(3+x*.008)).toFixed(1);}).join('L'));
      },
      top(p){p.all(pearl('#0b2560'));['#1576cf','#26b8ff'].forEach((c,i)=>{for(const s of [-1,1])p.fill(pearl(c),'M-4 '+s*30+'V'+s*(9+i*6)+'C60 '+s*(5+i*6)+' 110 '+s*(20+i*4)+' 170 '+s*(15+i*6)+'S230 '+s*(14+i*7)+' 252 '+s*(20+i*5)+'V'+s*30+'Z');});},
      ink:{pod:white,tail:'#0b2560',cover:white,air:white,fin:white,nose:white,top:white,deck:white},
      spots:{title:[314,64,70,10],engine:[404,23,50,8]},
      wing:{field:pearl('#0b2560'),ink:white,tip:pearl('#26b8ff'),flap:pearl('#26b8ff'),flapInk:'#0b2560',edge:snow,vane:'#26b8ff'}
    },
    mph:{ // hazard tape, wider with speed
      side(p){
        const night=gloss('#15171c');
        p.all(gloss('#ff6410'));
        for(let i=0;i<9;i++){const x=296+i*28,w=4+i*2.6;p.fill(night,'M'+(x+34)+' -2h'+w+'L'+(x+w)+' 52 '+(x+34+w)+' 112h'+-w+'L'+x+' 52Z');}
        p.fill(night,'M-4 101 226 100 262 86 294 92V112H-4Z');p.fill(night,'M250 44H362V88H250Z');
      },
      top(p){p.all(gloss('#ff6410'));for(let i=0;i<5;i++)p.fill(gloss('#15171c'),'M'+(20+i*46)+' -30h'+(4+i*2.4)+'l-13 30 13 30h'+-(4+i*2.4)+'l-13 -30Z');},
      ink:{pod:'#ff7a2a',tail:white,cover:'#15171c',air:'#15171c',fin:white,nose:'#15171c',top:'#15171c',deck:'#ff7a2a'},
      spots:{title:[306,66,72,10],engine:null,airline:null,app:null,oil:[306,81,24,4.2,'pod'],nose:null},bareNose:true,
      wing:{field:gloss('#15171c'),ink:'#ff7a2a',tip:gloss('#ff6410'),flap:gloss('#ff6410'),flapInk:'#15171c',edge:gloss('#15171c'),vane:'#15171c'}
    },
    prima:{ // the tricolour as one long ribbon that turns over behind the airbox
      side(p){
        p.all(gloss('#c80f24'));
        [['#0c8a45',0],['#f4f4f4',9],['#c80f24',18]].forEach(([c,o])=>p.fill(gloss(c),'M-4 '+(86+o*.6)+'C110 '+(82+o*.6)+' 190 '+(98+o*.4)+' 262 '+(88+o*.5)+'S392 '+(62+o)+' 420 '+(46+o)+'S480 '+(31+o)+' 560 '+(33+o)+'V'+(42+o)+'C486 '+(41+o)+' 452 '+(46+o)+' 428 '+(60+o)+'S340 '+(96+o*.5)+' 262 '+(97+o*.4)+'S110 '+(90+o*.6)+' -4 '+(95+o*.4)+'Z'));
      },
      top(p){p.all(gloss('#c80f24'));p.fill(snow,'M-4 -5H250V5H-4Z');p.fill(gloss('#0c8a45'),'M-4 -5H250V-1.7H-4Z');p.fill(gloss('#c80f24'),'M-4 1.7H250V5H-4Z');},
      ink:{pod:white,tail:white,cover:white,air:white,fin:white,nose:white,top:white,deck:white},
      spots:{engine:[368,17,40,6.4],title:[306,64,70,10],airline:null,app:null,oil:null,nose:null},
      wing:{field:snow,ink:'#c80f24',tip:gloss('#0c8a45'),flap:gloss('#c80f24'),flapInk:white,edge:snow,vane:'#f4f4f4'}
    },
    rodent:{ // a long glowing tail curling up the fin, breaking into squares
      side(p){
        const glow=gloss('#2ff2c6');
        p.all(paint('#15171d',.3,.4));
        p.field(300,0,540,108,8,8,(x,y,u,v,j)=>{const k=((x*7.3+j*5.1)%11)/11;if(k<u*.75&&y>58)p.box(k<u*.18?glow:paint(k<.3?'#2b3240':'#20242e',.3,.4),x-3.6,y-3.6,7.2,7.2);});
        p.line(glow,3.4,'M-4 99C90 95 170 104 232 95S330 100 392 84 454 26 494 24 520 48 502 52 486 40 494 36');
        p.line(paint('#ff8fb0',.1,.3),.9,'M-4 102C90 98 170 107 232 98S330 103 392 87');
      },
      top(p){p.all(paint('#15171d',.3,.4));for(const s of [-1,1]){p.line(gloss('#2ff2c6'),1.6,'M6 '+s*2+'C50 '+s*12+' 150 '+s*6+' 250 '+s*16);for(let i=0;i<3;i++)p.line(paint('#8c95a6',.4,.3),.35,'M10 '+s*3+'L'+(30+i*5)+' '+s*(16-i*3));}},
      ink:{pod:white,tail:white,cover:white,air:white,fin:white,nose:'#2ff2c6',top:white,deck:white},
      spots:{title:[312,66,72,10],engine:[392,18,42,6.6],airline:null},
      wing:{field:paint('#15171d',.3,.4),ink:'#2ff2c6',tip:gloss('#2ff2c6'),flap:paint('#15171d',.3,.4),flapInk:'#2ff2c6',edge:gloss('#2ff2c6'),vane:'#2ff2c6'}
    },
    part:{ // clean two-tone with a gold line, and a club tie on the fin
      side(p){
        const navy=pearl('#14213d'),gold=metal('#e0b03a');
        p.all(snow);p.fill(navy,'M-4 84 226 80 262 74 470 78 560 74V112H-4Z');p.line(gold,1.3,'M-4 82 226 78 262 72 470 76 560 72');
        p.g.save();p.g.beginPath();p.g.rect(426,-2,140,72);p.g.clip();p.fill(navy,'M452 -2H560V72H426Z');
        for(let i=0;i<2;i++){const x=438+i*18;p.fill(gold,'M'+(x+26)+' -2h2.6l-26 74h-2.6Z');p.fill(snow,'M'+(x+32)+' -2h4.6l-26 74h-4.6Z');}
        p.g.restore();
      },
      top(p){p.all(snow);for(const s of [-1,1]){p.fill(pearl('#14213d'),'M-4 '+s*30+'V'+s*6+'L250 '+s*18+'V'+s*30+'Z');p.line(metal('#e0b03a'),.9,'M-4 '+s*5.2+'L250 '+s*17.2);}},
      ink:{pod:'#14213d',tail:white,cover:'#14213d',air:'#14213d',fin:white,nose:'#14213d',top:'#14213d',deck:'#14213d'},
      spots:{title:[312,58,70,9.4],engine:[388,20,48,7.6],tools:[304,84,26,4],airline:null,freight:[176,66,30,5.4],drink:null},
      wing:{field:pearl('#14213d'),ink:white,tip:metal('#e0b03a'),flap:snow,flapInk:'#14213d',edge:metal('#e0b03a'),vane:'#14213d'}
    },
    trydent:{ // three tines the length of the car
      side(p){
        const deep=pearl('#122a78'),steel=metal('#dfe5f0');
        p.all(pearl('#2350d8'));p.fill(deep,'M560 -2V112H-4V103L230 99 300 95 452 104V-2Z');
        [[14,322,1],[40,300,1.15],[93,150,1]].forEach(([y,x,k])=>p.fill(steel,'M'+x+' '+y+'l22 '+-5*k+' -4 '+3.4*k+'H560v'+3.4*k+'H'+(x+18)+'l4 '+3.4*k+'Z'));
        p.fill(deep,'M462 -2H560V60H462Z');p.fill(steel,'M456 8H463V100H456Z');
      },
      top(p){p.all(pearl('#2350d8'));p.fill(metal('#dfe5f0'),'M4 0 26 -5 22 -1.4H250V1.4H22L26 5Z');for(const s of [-1,1])p.fill(metal('#dfe5f0'),'M70 '+s*9+'l18 -3.4 -3 2.4H250v2H85l3 2.4Z');},
      ink:{pod:white,tail:white,cover:white,air:white,fin:white,nose:white,top:white,deck:white},
      spots:{title:[312,66,72,10],engine:[402,28,42,6.4],airline:null,app:null,oil:[300,81,24,4.2,'pod'],nose:null},bareNose:true,
      wing:{field:pearl('#122a78'),ink:white,tip:metal('#dfe5f0'),flap:pearl('#2350d8'),flapInk:white,edge:metal('#dfe5f0'),vane:'#dfe5f0'}
    },
    ayex:{ // violet to pink, shattering into shards
      side(p){
        p.all(fade(120,0,520,40,pearl('#4b14a8'),pearl('#7a22e0'),pearl('#ff3fa4')));
        const shard=[gloss('#1c0b3a'),pearl('#ff3fa4'),pearl('#b14bff'),snow];
        for(let i=0;i<34;i++){const a=(i*47%97)/97,b=(i*29%89)/89,x=236+a*300,y=2+b*102,k=6+(i*13%17)+a*10,t=i*2.4;
          if(x<372&&y>48&&y<86)continue;
          p.fill(shard[i%4],'M'+x+' '+y+'l'+(k*Math.cos(t)*1.5)+' '+k*Math.sin(t)*.8+' '+(-k*.5)+' '+k*.7+'Z');}
        p.fill(gloss('#1c0b3a'),'M-4 102 226 100 262 90 300 96V112H-4Z');
      },
      top(p){p.all(pearl('#4b14a8'));p.fill(pearl('#ff3fa4'),'M-4 -30 60 0 -4 30Z');p.fill(gloss('#1c0b3a'),'M-4 -14 30 0 -4 14Z');p.fill(pearl('#7a22e0'),'M250 -30 150 -4 250 4Z');},
      ink:{pod:white,tail:white,cover:white,air:white,fin:white,nose:white,top:white,deck:white},
      spots:{title:[304,67,72,10],engine:[364,20,34,6],airline:null},
      wing:{field:gloss('#1c0b3a'),ink:'#ff6fbb',tip:pearl('#ff3fa4'),flap:pearl('#7a22e0'),flapInk:white,edge:pearl('#ff3fa4'),vane:'#ff3fa4'}
    },
    vanam:{ // lagoon: teal over navy through a halftone, with a yellow waterline
      side(p){
        const navy=pearl('#0f1c2e');
        p.all(pearl('#13a79e'));p.fill(navy,'M560 -2V112H-4V100C120 96 200 104 262 92 350 78 420 60 452 -2Z');
        p.field(330,0,470,100,8,7,(x,y)=>{const e=262+190*Math.sqrt(Math.max(0,1-y/92)),r=3.6-Math.abs(e-x-6)*.085;if(r>.4&&x<e)p.dot(navy,x,y,r);});
        p.line(gloss('#f2c84b'),1.6,'M-4 97.6C120 93.6 200 101.6 262 89.6 350 75.6 417 58 449 -2');
      },
      top(p){p.all(pearl('#13a79e'));for(const s of [-1,1]){p.fill(pearl('#0f1c2e'),'M-4 '+s*30+'V'+s*7+'C90 '+s*8+' 180 '+s*12+' 250 '+s*19+'V'+s*30+'Z');p.line(gloss('#f2c84b'),1,'M-4 '+s*6+'C90 '+s*7+' 180 '+s*11+' 250 '+s*18);}},
      ink:{pod:white,tail:white,cover:white,air:white,fin:white,nose:white,top:white,deck:white},
      spots:{title:[306,64,70,10],engine:[380,20,38,6.4],airline:[494,42,34,5]},
      wing:{field:pearl('#0f1c2e'),ink:'#5fe0d8',tip:pearl('#13a79e'),flap:pearl('#13a79e'),flapInk:white,edge:gloss('#f2c84b'),vane:'#f2c84b'}
    }
  });
  for(const id of ['invincta','hytech','kampos','damms','mph','prima','rodent','part','trydent','ayex','vanam'])looks[id].tall=true;
  const lookOf=l=>looks[l.id]||looks[l.id.replace(/3$/,'')];
  const facing=(v,s)=>typeof v==='function'&&!v.stops?v(s):v;
  // Where each partner goes: centre X and Y, then the largest width and height it may take, in centimetres.
  const spots={title:[318,67,74,10.4,'pod'],oil:[398,75,24,4.6,'tail'],tools:[402,84,22,3.6,'tail'],engine:[376,45,44,6.6,'cover'],
    phone:[338,17,16,3.8,'air'],airline:[442,31,28,4.6,'fin'],freight:[178,66,30,5.2,'nose'],drink:[178,77,24,4.4,'nose']};
  const tall={engine:[402,20,50,7.6,'cover'],airline:[488,40,34,5,'fin']};
  function skin(g,l,finish){
    const look=lookOf(l),p=painter(g,finish),d=l.deals,{w,px,flank,deck}=sheet,k=g.canvas.width/w;
    const area=(x,y,ww,hh,fn)=>{g.save();g.setTransform(k,0,0,k,0,0);g.beginPath();g.rect(x,y,ww,hh);g.clip();fn();g.restore();};
    for(const s of [1,-1]){
      const row=s>0?0:flank, inks=facing(look.ink,s);
      p.flip=s;
      area(0,row,w,flank,()=>{
        g.translate(0,row);g.scale(px,px);look.side(p,s);
        for(const slot of Object.keys(spots)){
          const own=look.spots?.[slot];if(own===null)continue;
          const [x,y,ww,hh,zone]=[...(own||look.tall&&tall[slot]||spots[slot]),spots[slot][4]].slice(0,5);
          p.logo(d[slot],x,y,ww,hh,inks[zone]);
        }
      });
      // the deck takes the colour of the shoulder under it, straight across
      const base=2*flank+(s>0?0:106);
      for(const [x0,x1,y,slope] of [[228,310,46,0],[310,545,46,.19]])area(x0*px,base,(x1-x0)*px,106,()=>{
        g.transform(px,-800*slope,0,800,0,base+53+800*(slope*310-y));look.side(p,s);
      });
      area(228*px,base,240*px,106,()=>{
        g.translate(0,base);g.scale(px,deck);
        p.logo(d.finance,272,27,28,5,inks.deck);p.logo(d.tech,330,30,26,4.6,inks.deck);
      });
    }
    // the nose, read from in front of the car
    area(0,2*flank,850,212,()=>{
      g.translate(0,2*flank+106);g.scale(px,px);look.top(p);
      if(finish)return;
      const both=look.splitTop?[1,-1]:[0];
      for(const s of both){
        g.save();if(s){g.beginPath();g.rect(0,s>0?0:-30,250,30);g.clip();}
        const ink=facing(look.ink,s||1).top;
        for(const [slot,x,ww,hh] of [['nose',46,13,3],['app',122,21,4],['oil',134,19,3.6]]){
          if(look.bareNose||look.spots?.[slot]===null)continue;
          g.save();g.translate(x,0);g.rotate(Math.PI/2);logo(g,d[slot],0,0,ww,hh,ink);g.restore();
        }
        g.restore();
      }
      g.save();g.translate(29,0);g.rotate(Math.PI/2);badge(g,l.id,0,0,9);g.restore();
    });
  }
  // Rear flap (top, 1024 x 166), then the right and left front flaps (512 x 90 each).
  function wings(g,l){
    const v=lookOf(l).wing,d=l.deals,p=painter(g,false);
    p.box(v.field,0,0,1024,166);
    for(const s of [1,-1])place(g,512,0,s,1,()=>{p.fill(v.tip,'M432 167 470 0H520V167Z');p.fill(v.edge,'M424 167 462 0H470L432 167Z');});
    logo(g,d.rear,512,80,430,66,v.ink);
    for(const s of [-1,1])place(g,s<0?0:512,166,1,1,()=>{
      g.beginPath();g.rect(0,0,512,90);g.save();g.clip();
      p.box(facing(v.flap,s),0,0,512,90);
      place(g,s<0?0:512,0,s<0?1:-1,1,()=>{p.fill(v.tip,'M0 0H70L54 90H0Z');p.fill(v.edge,'M70 0H78L62 90H54Z');});
      logo(g,d.front,s<0?286:226,46,210,34,facing(v.flapInk,s));
      g.restore();
    });
  }
  // Rear endplates, front endplates, mirror housings and the halo.
  function smallParts(g,l,num){
    const look=lookOf(l),v=look.wing,d=l.deals,p=painter(g,false);
    p.box(v.field,0,0,256,256);
    p.fill(v.tip,'M0 196 256 150V256H0Z');p.fill(v.edge,'M0 188 256 142V150L0 196Z');
    lettering(g,String(num),128,52,70,38,v.ink,'fast');
    logo(g,d.time,128,104,122,17,v.ink);
    p.box(facing(v.flap,1),256,0,256,126);p.box(v.tip,256,0,256,46);p.box(v.edge,256,46,256,5);
    logo(g,d.brake,384,86,96,15,facing(v.flapInk,1));
    p.box(v.tip,256,126,256,31);p.box(v.edge,256,126,256,4);
    logo(g,d.mirror,384,143,96,12,contrast(v.tip));
    box(g,'#101216',256,157,256,99);p.box(v.edge,256,157,256,2);
    logo(g,d.kit,384,173,104,12);logo(g,d.halo,384,206,122,14);logo(g,d.tech,384,239,104,12);
  }
  // Dark or light lettering, whichever shows on this paint.
  function contrast(p){const n=parseInt(p.c.slice(1),16);return (n>>16)*.3+(n>>8&255)*.59+(n&255)*.11>140?'#101216':white;}
  // Race number on a clear ground: the nose above, the fin below.
  function number(g,l,num){
    const look=lookOf(l),ink=facing(look.ink,1),[top,line]=look.num||[];
    lettering(g,String(num),128,64,150,112,top||ink.top,'fast',0,look.splitTop?'#c7a261':line);
    lettering(g,String(num),128,192,220,104,look.splitTop?'#c7a261':ink.fin,'fast');
  }
  // Helmets: every driver has their own. The front is at x 128, the back at x 384 and the crown along the top edge.
  function helmet(g,l,num,player){
    const [,base0,tip0]=suits[l.id]||[],v=base0?{tip:{c:tip0},field:{c:base0}}:lookOf(l).wing,seed=[...l.id].reduce((a,c)=>a*31+c.charCodeAt(0)|0,num*77)>>>0;
    const own=['#f2f4f8','#ffd21a','#ff3b30','#17c3ff','#15171c','#39e08a','#ff7ac3','#ff8a1c','#7a4dff','#e6e2d3'];
    const team=v.tip.c, base=player?'#f6f7fa':own[seed%10], second=player?team:v.field.c===base?team:v.field.c, spark=player?gold:own[(seed>>4)%10]===base?team:own[(seed>>4)%10];
    box(g,base,0,0,512,256);
    // both cheeks mirror each other about the front (x 128)
    const twice=fn=>{for(const s of [1,-1])for(const x of [128,640,-384])place(g,x,0,s,1,()=>fn());};
    switch(seed%6){
      case 0:twice(()=>{path(g,second,'M0 0H260V92C190 96 150 60 96 66 60 70 30 84 0 84Z');path(g,spark,'M0 84C30 84 60 70 96 66 150 60 190 96 260 92V104C186 108 150 74 98 80 62 84 30 96 0 96Z');});break;
      case 1:twice(()=>{for(let i=0;i<4;i++)path(g,i%2?spark:second,'M0 '+i*20+'H260V'+(i*20+(i%2?9:16))+'H0Z');path(g,second,'M150 0H260V256H196Z');});break;
      case 2:twice(()=>{path(g,second,'M40 160 260 74V256H20Z');path(g,spark,'M40 148 260 62V74L40 160Z');path(g,second,'M0 0H34L20 90H0Z');});break;
      case 3:twice(()=>{path(g,second,'M0 0H120L70 96 170 60 150 130 260 96V0Z');path(g,spark,'M150 142 260 108V128L150 160Z');});break;
      case 4:twice(()=>{path(g,second,'M0 0H26V100H0ZM230 0H260V256H230Z');path(g,spark,'M34 0H42V100H34ZM214 0H222V256H214Z');for(let i=0;i<5;i++)path(g,second,'M'+(70+i*30)+' '+(164+i*6)+'h20l-10 20Z');});break;
      default:twice(()=>{for(let i=0;i<6;i++)path(g,i%2?second:spark,'M260 '+(20+i*22)+'C180 '+(34+i*22)+' 120 '+(4+i*16)+' 50 '+(40+i*20)+'V'+(52+i*20)+'C120 '+(18+i*16)+' 180 '+(48+i*22)+' 260 '+(36+i*22)+'Z');});
    }
    box(g,'#101216',0,232,512,24);
    lettering(g,String(num),384,112,50,32,contrast({c:second}),'fast',0,second);
    // the sun strip over the visor carries the title partner
    box(g,'#101216',52,84,152,17);logo(g,l.deals.title,128,91,92,8);
  }
  // ---------- Karts: a 1024 x 512 bodywork sheet and a race suit per team, a small number plate per driver ----------
  // Each panel has its own rectangle: [x, y, width, height]. Pods run nose to tail, inner edge at the top, with the outer face
  // below 72. The nose and the rear bumper are seen from in front and from behind, their upper faces at the top.
  const kartSheet={pod:[[0,0,512,200],[512,0,512,200]],nose:[0,200,640,190],rear:[0,390,640,122],panel:[640,200,220,220],plate:[640,420,220,92],dark:[960,460,40,40]};
  // pod(p) paints a sidepod, 512 x 200. half(p,w,h,k) paints one half of the nose (k 'nose'), rear bumper or front panel, x
  // counting outwards from the middle; the other half mirrors it. ink colours the lettering on each.
  const karts={
    tonnykart:{ // racing green with a white swoosh and an orange keyline
      pod(p){p.all(gloss('#118a3a'));p.fill(gloss('#0a5a27'),'M0 0H512V60C380 52 200 66 0 60Z');
        p.fill(snow,'M0 200V172C150 176 330 150 512 58V200Z');p.line(gloss('#ff8a1c'),7,'M0 166C150 170 330 144 512 50');},
      half(p,w,h){p.all(gloss('#118a3a'));p.fill(snow,'M0 '+h+'V'+h*.62+'C'+w*.4+' '+h*.62+' '+w*.7+' '+h*.4+' '+w+' 0V'+h+'Z');p.line(gloss('#ff8a1c'),6,'M0 '+h*.57+'C'+w*.4+' '+h*.57+' '+w*.7+' '+h*.34+' '+w+' '+-h*.08);},
      ink:{pod:white,nose:'#0b5f26',rear:'#0b5f26',panel:'#0b5f26',deck:white}
    },
    kartrepublik:{ // satin black, a red star bursting into smaller ones
      pod(p){p.all(paint('#131419',.35,.42));const star='M50 2 62 38 99 38 69 60 80 96 50 74 20 96 31 60 1 38 38 38Z',red=gloss('#e5202a');
        p.shape(red,star,506,116,220);p.shape(paint('#131419',.35,.42),star,506,116,120);
        for(let i=0;i<15;i++)p.shape(i%4?red:snow,star,388-i*22-(i%3)*6,96+((i*53)%96),20-i*1.05);
        p.box(red,0,193,512,7);},
      half(p,w,h){p.all(paint('#131419',.35,.42));const star='M50 2 62 38 99 38 69 60 80 96 50 74 20 96 31 60 1 38 38 38Z',red=gloss('#e5202a');
        p.shape(red,star,w*.98,h*.5,h*1.15);p.shape(paint('#131419',.35,.42),star,w*.98,h*.5,h*.62);p.box(red,0,h-7,w,7);},
      ink:{pod:white,nose:white,rear:white,panel:white,deck:'#e5202a'}
    },
    crj:{ // classic red, cut by one black wedge and three white hairlines
      pod(p){p.all(gloss('#cf1426'));p.fill(black,'M512 0V200H226L396 0Z');for(let i=0;i<3;i++)p.line(snow,2.4,'M'+(214-i*11)+' 200 '+(384-i*11)+' 0');p.box(gloss('#ffc91f'),0,192,214,8);},
      half(p,w,h){p.all(gloss('#cf1426'));p.fill(black,'M'+w+' 0V'+h+'H'+w*.52+'L'+w*.82+' 0Z');for(let i=0;i<3;i++)p.line(snow,2,'M'+(w*.5-i*8)+' '+h+' '+(w*.8-i*8)+' 0');},
      ink:{pod:white,nose:white,rear:white,panel:white,deck:white},title:[138,132,196,35]
    },
    birrel:{ // white, folding into red facets
      pod(p){p.all(snow);const r=['#d3202d','#a5131f','#ee3a45','#7c0c16'];
        [[512,0,360,0,430,90],[512,0,430,90,512,120],[430,90,512,120,420,200],[512,120,512,200,420,200],[430,90,420,200,300,200],[360,0,430,90,336,72],[336,72,430,90,300,200],[300,200,336,72,250,140],[300,200,250,140,214,200]]
          .forEach((q,i)=>p.fill(gloss(r[i%4]),'M'+q[0]+' '+q[1]+'L'+q[2]+' '+q[3]+' '+q[4]+' '+q[5]+'Z'));p.box(black,0,192,512,8);},
      half(p,w,h){p.all(snow);const r=['#d3202d','#a5131f','#ee3a45','#7c0c16'];
        [[1,0,.6,0,.8,.5],[1,0,.8,.5,1,1],[.8,.5,1,1,.62,1],[.6,0,.8,.5,.52,.4],[.52,.4,.8,.5,.62,1],[.52,.4,.62,1,.42,.8]].forEach((q,i)=>p.fill(gloss(r[i%4]),'M'+q[0]*w+' '+q[1]*h+'L'+q[2]*w+' '+q[3]*h+' '+q[4]*w+' '+q[5]*h+'Z'));p.box(black,0,h-6,w,6);},
      ink:{pod:'#141820',nose:'#141820',rear:white,panel:'#141820',deck:'#141820'}
    },
    sodikarte:{ // bleu, blanc, rouge as a ribbon
      pod(p){p.all(pearl('#1546c4'));p.fill(pearl('#0c2a80'),'M0 0H512V34C330 10 180 80 0 52Z');
        const rib=(c,o,t)=>p.fill(gloss(c),'M0 '+(150+o)+'C130 '+(200+o)+' 330 '+(196+o)+' 512 '+(74+o)+'V'+(74+o+t)+'C340 '+(200+o+t)+' 130 '+(204+o+t)+' 0 '+(150+o+t)+'Z');rib('#f3f5f8',0,26);rib('#e32636',28,9);},
      half(p,w,h,k){p.all(pearl('#1546c4'));if(k==='rear'){p.box(snow,0,h-15,w,15);p.box(gloss('#e32636'),0,h-6,w,6);return;}
        p.fill(snow,'M0 '+h*.84+'C'+w*.4+' '+h*.86+' '+w*.75+' '+h*.7+' '+w+' '+h*.1+'V'+h*.42+'C'+w*.8+' '+h*.92+' '+w*.4+' '+h*1.02+' 0 '+h+'Z');p.fill(gloss('#e32636'),'M'+w+' '+h*.46+'V'+h*.6+'C'+w*.86+' '+h*.9+' '+w*.7+' '+h+' '+w*.6+' '+h+'H'+w*.5+'C'+w*.75+' '+h*.96+' '+w*.88+' '+h*.8+' '+w+' '+h*.46+'Z');},
      ink:{pod:white,nose:white,rear:white,panel:white,deck:white}
    },
    parolini:{ // yellow, with a chequered flag breaking up towards the front
      pod(p){p.all(gloss('#ffc914'));for(let i=0;i<9;i++)for(let j=0;j<9;j++){const k=1-i/9;if((i+j)%2===0&&((i*7+j*5)%10)/10<k*1.35)p.box(black,488-i*24,-8+j*24,24,24);}
        p.box(gloss('#e01b2b'),0,186,512,14);},
      half(p,w,h,k){p.all(gloss('#ffc914'));const z=h/6;if(k==='rear'){for(let i=0;i<14;i++)for(let j=0;j<2;j++)if((i+j)%2)p.box(black,w-(i+1)*12,j*12,12.3,12.3);p.box(gloss('#e01b2b'),0,h-9,w,9);return;}
        for(let i=0;i<(k==='panel'?2:7);i++)for(let j=0;j<6;j++){if((i+j)%2===0&&((i*7+j*5)%10)/10<(1-i/7)*1.5)p.box(black,w-(i+1)*z,j*z,z+.4,z+.4);}p.box(gloss('#e01b2b'),0,h-9,w,9);},
      ink:{pod:'#15161a',nose:'#15161a',rear:'#15161a',panel:'#15161a',deck:'#15161a'}
    },
    pragga:{ // honeycomb, teal to midnight
      pod(p){p.all(pearl('#0aa3b5'));const n=pearl('#0a1a45');p.field(180,0,530,210,30,26,(x,y,u)=>p.shape(n,hexagon,x,y,6+u*30));for(const [x,y] of [[210,104],[270,156],[330,104]])p.shape(snow,hexagon,x,y,9);p.box(n,0,192,512,8);},
      half(p,w,h){p.all(pearl('#0aa3b5'));const n=pearl('#0a1a45');p.field(w*.34,0,w+20,h+10,24,21,(x,y,u)=>p.shape(n,hexagon,x,y,3+u*27));},
      ink:{pod:white,nose:white,rear:white,panel:white,deck:white}
    },
    expritt:{ // midnight, slashed with lime
      pod(p){p.all(pearl('#0e1638'));[[250,60],[326,34],[372,22],[404,12],[426,7],[442,4]].forEach(([x,w],i)=>p.fill(gloss(i===3?'#f3f5f8':'#b6ff1c'),'M'+x+' 200 '+(x+110)+' 0H'+(x+110+w)+'L'+(x+w)+' 200Z'));},
      half(p,w,h,k){p.all(pearl('#0e1638'));(k==='rear'?[[.3,.09],[.43,.05],[.51,.03]]:[[.5,.16],[.7,.1],[.83,.06],[.92,.03]]).forEach(([x,k],i)=>p.fill(gloss(i===2?'#f3f5f8':'#b6ff1c'),'M'+x*w+' '+h+' '+(x*w+h*.5)+' 0h'+k*w+'L'+(x+k)*w+' '+h+'Z'));},
      ink:{pod:white,nose:white,rear:white,panel:white,deck:'#b6ff1c'}
    },
    enerjee:{ // orange, struck by lightning
      pod(p){p.all(gloss('#ff6410'));const d='M512 0H300L352 74 262 62 330 124 196 112 268 158 130 200H512Z';p.fill(black,d);p.line(snow,4,'M300 0 352 74 262 62 330 124 196 112 268 158 130 200');},
      half(p,w,h,k){p.all(gloss('#ff6410'));const q=[[.62,0],[.72,.36],[.54,.3],[.68,.66],[.42,.6],[.5,1]].map(([x,y])=>(k==='panel'?.45+x*.55:x)*w+' '+y*h).join(' ');p.fill(black,'M'+w+' 0L'+q+' '+w+' '+h+'Z');p.line(snow,3,'M'+q);},
      ink:{pod:'#15161a',nose:'#15161a',rear:white,panel:'#15161a',deck:'#15161a'},title:[124,124,176,33]
    },
    riccardi:{ // violet, with gold scallops like an old showman's engine
      pod(p){p.all(pearl('#4a1fb8'));const g=metal('#e2b23a');[[0,70],[58,128],[122,182]].forEach(([y0,y1],i)=>p.fill(g,'M512 '+y0+'C440 '+(y0+4)+' 360 '+(y0+18)+' '+(286-i*26)+' '+(y0+y1)/2+' 370 '+(y1-14)+' 440 '+(y1-6)+' 512 '+(y1-4)+'V'+(y1-13)+'C440 '+(y1-17)+' 390 '+(y1-24)+' '+(340-i*20)+' '+(y0+y1)/2+' 390 '+(y0+28)+' 440 '+(y0+14)+' 512 '+(y0+10)+'Z'));
        p.line(g,3,'M0 184C160 190 340 196 512 192');p.fill(pearl('#2b1072'),'M0 0H300C200 30 100 44 0 46Z');},
      half(p,w,h){p.all(pearl('#4a1fb8'));const g=metal('#e2b23a');for(let i=0;i<3;i++){const y=h*(.02+i*.32);p.line(g,5,'M'+w+' '+(y+3)+'C'+w*.8+' '+(y+4)+' '+w*.66+' '+(y+h*.06)+' '+w*(.56-i*.05)+' '+(y+h*.15)+' '+w*.66+' '+(y+h*.24)+' '+w*.8+' '+(y+h*.27)+' '+w+' '+(y+h*.28));}},
      ink:{pod:white,nose:white,rear:white,panel:white,deck:'#e2b23a'}
    }
  };
  function kartBody(g,l,finish){
    const look=karts[l.id],p=painter(g,finish),d=l.deals,k=g.canvas.width/1024;
    const area=([x,y,w,h],fn)=>{g.save();g.setTransform(k,0,0,k,0,0);g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);fn(w,h);g.restore();};
    [1,-1].forEach((s,i)=>area(kartSheet.pod[i],()=>{
      p.flip=s;look.pod(p);
      p.logo(d.title,...(look.title||[176,132,226,38]),look.ink.pod);
      p.logo(d.tech,150,40,96,14,look.ink.deck);p.logo(d.finance,280,40,96,14,look.ink.deck);
    }));
    p.flip=1;
    for(const id of ['nose','rear','panel'])area(kartSheet[id],(w,h)=>{
      for(const s of [1,-1])place(g,w/2,0,s,1,()=>{g.beginPath();g.rect(0,0,w/2+1,h);g.save();g.clip();look.half(p,w/2,h,id);g.restore();});
    });
    area(kartSheet.nose,()=>{p.badge(l.id,320,46,42);p.logo(d.front,320,130,206,30,look.ink.nose);p.logo(d.brake,266,92,74,10,look.ink.nose);p.logo(d.drink,374,92,74,10,look.ink.nose);});
    area(kartSheet.rear,()=>{p.flip=1;for(const x of [74,566])p.logo(d.rear,x,78,104,17,look.ink.rear);});
    area(kartSheet.panel,()=>{p.logo(d.engine,110,160,116,20,look.ink.panel);});
    area(kartSheet.plate,(w,h)=>{p.box(black,0,0,w,h);p.logo(d.oil||d.title,w/2,h/2,150,26,white);});
    area(kartSheet.dark,(w,h)=>p.box(black,0,0,w,h));
  }
  // Yellow plate with black numerals: front panel, sidepod tails and the rear bumper.
  function kartNumber(g,num){
    box(g,'#121418',0,0,256,128);box(g,'#ffd51c',4,4,248,120);
    lettering(g,String(num),128,64,196,92,dark,'fast');
  }
  // Race suit, drawn at twice this scale: body (x 0-256, the chest centred on 64 and the back on 192, collar at the top), left arm
  // (256-320), right arm (320-384), legs (384-448), then boots and gloves.
  const suitCuts={
    // each paints the trunk for one half-turn (x from the middle of the chest or back out to the side), then the sleeve and leg stripe
    yoke:(half,sleeve,leg,a,b)=>{half('M0 0H64V84C44 84 22 72 0 62Z',a);half('M0 62C22 72 44 84 64 84V89C44 89 22 77 0 67Z',b);sleeve('M0 0H64V44L32 62 0 44Z',a);sleeve('M0 44 32 62 64 44V50L32 68 0 50Z',b);leg(22,20,a);leg(18,3,b);leg(43,3,b);},
    panels:(half,sleeve,leg,a,b)=>{half('M64 40C48 84 46 150 52 256H64Z',a);half('M64 32C44 84 42 150 48 256H52C46 150 48 84 64 40Z',b);sleeve('M22 0H42V256H22Z',a);sleeve('M19 0H22V256H19ZM42 0H45V256H42Z',b);leg(20,24,a);},
    sash:(half,sleeve,leg,a,b)=>{half('M0 118 64 78V130L0 176Z',a);half('M0 112 64 72V78L0 118ZM0 176 64 130V136L0 182Z',b);sleeve('M0 74H64V112H0Z',a);sleeve('M0 69H64V74H0ZM0 112H64V117H0Z',b);leg(27,10,a);},
    split:(half,sleeve,leg,a,b)=>{half('M0 150 64 122V256H0Z',a);half('M0 144 64 116V122L0 150Z',b);sleeve('M0 116H64V256H0Z',a);sleeve('M0 110H64V116H0Z',b);leg(0,20,a);leg(44,20,a);leg(20,2.4,b);leg(41.6,2.4,b);}
  };
  const suits={tonnykart:['panels','#118a3a',white,'#ff8a1c'],kartrepublik:['yoke','#17181d','#e5202a',white],crj:['split','#cf1426','#141519',white],birrel:['yoke','#f3f5f8','#d3202d','#141820'],
    sodikarte:['sash','#1546c4','#f3f5f8','#e32636'],parolini:['split','#ffc914','#15161a','#e01b2b'],pragga:['yoke','#0a1a45','#0aa3b5',white],expritt:['panels','#0e1638','#b6ff1c',white],
    enerjee:['sash','#ff6410','#15161a',white],riccardi:['panels','#4a1fb8','#e2b23a','#2b1072']};
  function kartSuit(g,l){
    const [cut,base,a,b]=suits[l.id],d=l.deals,on=contrast({c:base}),onA=contrast({c:a});
    g.save();g.scale(2,2);box(g,base,0,0,512,256);
    const trunk=(d,c)=>{for(const x of [64,192])for(const s of [1,-1])place(g,x,0,s,1,()=>path(g,c,d));};
    const sleeve=(d,c)=>{for(const x of [256,320])place(g,x,0,1,1,()=>path(g,c,d));};
    suitCuts[cut](trunk,sleeve,(x,w,c)=>box(g,c,384+x,0,w,256),a,b);
    // cloth: soft shade down the sides and under the arms, creases at the joints, then the seams
    const shade=(x0,x1,k)=>{const q=g.createLinearGradient(x0,0,x1,0);q.addColorStop(0,'rgba(0,0,0,'+k+')');q.addColorStop(1,'rgba(0,0,0,0)');box(g,q,Math.min(x0,x1),30,Math.abs(x1-x0),226);};
    shade(128,104,.26);shade(128,152,.26);shade(0,22,.26);shade(256,234,.26);
    g.strokeStyle='rgba(0,0,0,.17)';g.lineWidth=.7;
    const seam=d=>g.stroke(new Path2D(d));
    seam('M64 14V212M128 30V256M0 30V256M0 60C20 52 44 50 64 50S108 52 128 60M128 56C150 46 172 44 192 44S234 46 256 56M264 0V256M328 0V256M392 0V256M440 0V256');
    g.setLineDash([1.3,1.1]);g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=.45;seam('M66 14V212M20 0C22 40 14 90 10 212M108 0C106 40 114 90 118 212M148 0C150 40 142 90 138 212M236 0C234 40 242 90 246 212');g.setLineDash([]);
    // stretch panels behind the elbows and knees and across the small of the back
    const ribs=(x,y,w,h)=>{box(g,'rgba(0,0,0,.2)',x,y,w,h);for(let i=0;i<h;i+=2.4)box(g,'rgba(255,255,255,.07)',x,y+i,w,.8);};
    ribs(162,140,60,18);for(const x of [260,324]){ribs(x,122,12,22);ribs(x+44,122,12,22);}ribs(384,96,14,26);ribs(434,96,14,26);
    // collar with its tab, belt with the team's name
    box(g,b,0,0,256,9);box(g,dark,0,8.4,256,.8);box(g,a,58,1.6,20,6);
    box(g,'#15161a',0,166,256,14);box(g,b,0,165,256,1);box(g,b,0,180,256,1);
    box(g,'#c9ccd2',57,168,14,10);
    logo(g,d.title,192,173,60,6,white);
    // small patches: badge and engine over the heart, the title partner lower down, and larger across the shoulders
    const cover=cut==='yoke'?onA:on;
    badge(g,l.id,87,58,15);logo(g,d.engine,41,55,30,6,cut==='yoke'?onA:on);logo(g,d.halo,41,64,28,5.2,cut==='yoke'?onA:on);
    logo(g,d.title,64,cut==='sash'?134:95,66,10.5,cut==='sash'?onA:on);
    logo(g,d.title,192,58,78,12,cover);logo(g,d.front,192,cut==='yoke'?100:78,50,7,on);
    // sleeves read shoulder to cuff on the left, cuff to shoulder on the right, so both are the right way up
    for(const [x,r] of [[288,-1],[352,1]]){g.save();g.translate(x,cut==='yoke'?88:cut==='sash'?40:60);g.rotate(r*Math.PI/2);logo(g,d.kit||d.title,0,0,46,8,cut==='panels'?onA:on);g.restore();}
    box(g,dark,256,250,128,6);box(g,dark,384,249,64,7);
    // boots, gloves
    box(g,cut==='yoke'?a:'#17191e',448,0,64,122);box(g,b,448,30,64,3);for(let i=0;i<6;i++)box(g,'rgba(255,255,255,.55)',472,40+i*8,16,1.6);box(g,a,474,92,12,26);
    box(g,'#eceef0',448,122,64,6);
    box(g,a,448,128,64,84);box(g,'#1a1c20',456,176,48,4);badge(g,l.id,480,152,16);
    box(g,b,448,212,64,16);box(g,'#1a1c20',448,228,64,28);
    g.restore();
  }
  return {resolve,replacePartner,brands,slots,locations,where,crest,badge,logo,lettering,lookOf,sheet,skin,wings,smallParts,number,helmet,kartSheet,kartBody,kartNumber,kartSuit};
})();
