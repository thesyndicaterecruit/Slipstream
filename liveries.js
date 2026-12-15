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
    buck:['BuckMe','horn','heavy','Vehicle rental. Bring it back in one piece.'],
    soda:['Sod Off!','fizz','pop','The aggressively refreshing soda.'],
    shart:['SHARTLINK','orbit','fast','High-speed internet. Occasional brownouts.'],
    skids:['SkidMarx','peak','pop','Performance underwear. Tested under pressure.'],
    faux:['FAUXLEX','crown','serif','Correct twice a day.'],
    pits:['PITSUBISHI','gem','block'], sheld:['Shellfish','shell','heavy','Premium oil. For cars with expensive tastes.'],
    fuel:['PetrOlé','drop','pop'], drips:['DRIPCO','drop','wide'], slick:['SLICK 50/50','drop','fast'],
    gassy:['GASOLINA','sun','fast'], gloss:['LUBE JOB','boltNut','block','We get into tight spaces.'],
    oracle:['ORIFICE','eye','wide','Enterprise software. Pay through the nose.'],
    soft:['MacroHard','box','heavy','Productivity software. Updates during qualifying.'],
    nvid:['inVYDIA','eye','fast'], doodle:['Gaggle','orbit','heavy'], cloud:['Cloud Nein','cloud','heavy'],
    gpus:['OVERCLOCK','chip','wide'], data:['DataLeak','link','heavy','Your data is our business. And everyone else’s.'],
    sped:['DreadEx','fast','block','When it absolutely has to be late.'],
    parcel:['DHLATER','wind','fast'], post:['OOPS','box','block','Worldwide parcel misplacement.'],
    ship:['Ship Happens','box','pop'], move:['YEET','fast','fast','Same day. Wrong address.'],
    watch:['TAG HOURS','ring','block'], tock:['TIKK','ring','wide'], clock:['LAST MINUTE','ring','fast'],
    pay:['PayFoul','pay','heavy'], cash:['Crapital One','arc','pop','What’s left in your wallet?'],
    overdraft:['Overdraft','gem','serif'], debt:['DEBT DIRECT','fast','block'], visa:['VISTA','wing','fast'],
    drink:['Piston Pop','fizz','pop'], juice:['TURBO JUICE','bolt','fast'], milk:['MooD','horn','heavy'],
    cola:['Choke Cola','fizz','pop','Best served under pressure.'], water:['WET.','drop','block'],
    lemon:['Bitter Lemon','leaf','pop'], chips:['Crispy Bits','sun','heavy'], bun:['Bun Intended','sun','pop'],
    nuts:['DEEZ NUTS','boltNut','block','Precision fasteners. Always check your torque.'],
    tools:['Snap-Off','key','fast','Tools with a built-in breaking point.'],
    spanner:['SPANNER','key','block'], fix:['BODGIT','boltNut','fast'], grip:['GRIPTEK','claw','wide'],
    lens:['RayBanned','sun','pop'], cloth:['PÜFFA','mountain','block'], shoe:['Reboot','fast','heavy'],
    kit:['TRIP STRIPE','peak','fast'], laces:['LACELESS','link','wide'], bag:['Excess','mountain','serif'],
    air:['AIR FARES','wing','fast'], jet:['EASYDEBT','bird','block'], fly:['Ryanairball','avian','heavy'],
    delays:['DELAYWAYS','wing','serif'], first:['LAST CLASS','bird','wide'],
    tel:['No Signal','wifi','heavy'], bar:['onebar','wifi','wide'], roam:['ROAMING','orbit','wide'],
    fibre:['LagMobile','link','heavy'], ping:['PING!','wifi','block'], stream:['Buffering','cloud','heavy'],
    app:['OnlyFins','leaf','pop','Social networking for fish.'], song:['Splatify','globe','heavy'],
    ride:['Ünder','arc','block'], swipe:['Fumble','fizz','heavy'], click:['ClickBait','eye','pop'],
    bulb:['Red Bulb','bolt','heavy'], torque:['TORQUÉ','boltNut','serif'], crash:['Crash Test','star','block'],
    brake:['BREMBRO','ring','fast'], brake2:['STOPIT','pill','block'], brake3:['NOPE','star','wide'],
    // Formula 2 partners: team backers and the drivers' home-market money
    invwatch:['INVINCTA','ring','serif','Watches. Always running slightly fast.'],
    pumba:['PUMBA','fast','heavy','Racewear. No worries.'],
    gazebo:['GAZEBO RACING','arc','fast','Garden structures, built for the Nürburgring.'],
    painbridge:['Painbridge','link','heavy','Annuities with a bit of a sting.'],
    dammit:['Estrella Dammit','star','serif','Brewed in Barcelona. Swearing optional.'],
    tellsell:['TELLSELL','wifi','block','Mexico’s loudest phone network.'],
    looseoil:['Loose Oil','drop','heavy','Engine additives. Mostly ends up on the track.'],
    dumbo:['DUMBO','leaf','pop','Dutch supermarkets. Mind the cheese aisle.'],
    stroop:['Stroopwaffle','ring','pop','Fuel for the Dutch.'],
    ironminx:['IRON MINX','claw','wide','GT racing, slightly feral.'],
    juanv:['Juan Valdull','mountain','serif','Colombian coffee. Smooth, mostly.'],
    rodentcars:['RODENT CARS','fast','wide','Hypercars from the bottom of the world.'],
    gunness:['Gunness','fizz','serif','Good things come to those who pit.'],
    pavlova:['PAVLOVA','bird','pop','New Zealand dessert power.'],
    totally:['TotallyEnergies','sun','heavy','Energy, totally.'],
    tata:['TA-TA','arc','block','Trucks, tea and goodbyes.'],
    ppt:['PPT','drop','block','Thai petroleum, presented in slides.'],
    monstar:['MONSTAR','claw','fast','Energy drink with claws.'],
    grappah:['GRAPPAH','drop','serif','Italian spirit. Not a fuel.'],
    ponzi:['Ponzi Partners','pay','serif','Returns guaranteed. By the next investor.'],
    petrobrass:['PETROBRASS','drop','fast','Brazilian oil, polished.'],
    heinekeg:['HEINEKEG','star','serif','When you drive, never drink. When you sponsor, always.'],
    hondo:['HONDO','wing','block','The power of daydreams.'],
    aramcon:['ARAMCON','sun','block','Series energy partner. Terms and conditions apply.'],
    // Formula 3 partners
    estrella:['Estrella Galaxia','star','serif','Spanish lager from a galaxy far, far away.'],
    mapfry:['MAPFRY','shell','block','Insurance for everything except racing incidents.'],
    santandy:['Santandy','ring','heavy','Banking with a beach view.'],
    lavazzle:['LAVAZZLE','drop','serif','Italian espresso. Wakes up the whole garage.'],
    pepperoni:['Pepperoni','star','serif','Italian beer. Best served with pizza.'],
    ziggo:['ZiggoGo','wifi','pop','Dutch broadband. Buffering since 1999.'],
    sparko:['SPARKO','bolt','fast','Race suits, very nearly fireproof.'],
    alpinescars:['ALPINESCARS','star','wide','Racing boots for the scrapes you will collect.'],
    omg:['OMG','ring','block','Steering wheels and seats. Oh my gosh.'],
    wobble:['Wobble 1','pill','heavy','Synthetic oil. Keeps it running, mostly.'],
    castroll:['CASTROLL','drop','fast','Liquid engineering. Liquid accounting.'],
    bybyte:['BYBYTE','chip','wide','Crypto exchange. Bye bye, savings.'],
    taghour:['TAG HOUR','crown','serif','Swiss watches. Always on time, rarely on pole.'],
    kingspam:['KINGSPAM','box','block','Insulation panels and unsolicited email.'],
    cognisnot:['cognisnot','eye','pop','IT consulting. Have you tried turning it off and on?'],
    lenoovo:['Lenoovo','chip','pop','Laptops that crash less than the drivers.'],
    dingdong:['DingDong','ring','heavy','Helmets. Knock knock.'],
    // Karting partners
    lecount:['LeCOUNT','claw','fast','Control slicks. Count the laps, not the sets.'],
    vegan:['VEGAN','leaf','wide','Kart tyres. 100% plant-based grip, allegedly.'],
    mychrony:['MyCRONY','chip','block','Data loggers that tell your dad where you lost time.'],
    motool:['MOTOOL','drop','fast','Two-stroke oil. Smells like Sunday morning.'],
    rotaxi:['ROTAXI','orbit','wide','Engines. And a lift home.'],
    freelance:['FREELANCE','wing','block','Kart parts, invoiced eventually.'],
    kgb:['KGB','star','block','Bumpers, nassau panels and secrets.'],
    aray:['ARAY','crown','serif','Hand-made helmets for small, valuable heads.'],
    stealo:['STEALO','eye','wide','Helmets with radios. Hear your engineer, finally.'],
    birelli:['BIRELLI','peak','fast','Chains and sprockets. Never the weak link.'],
    otk:['OTKAY','gem','heavy','Frames, axles and an attitude.'],
    sniffer:['SNIFFER','fizz','pop','Energy drink for paddock all-nighters.'],
    tilly:['TILLYTSON','boltNut','block','Carburettors. Mixing it since 1914.'],
    pinkie:['PINKIE','ring','pop','Junior racing gloves. Pinky promise.'],
    vortecks:['VORTECKS','wind','fast','Two-stroke engines. Spins right round.'],
    iamehk:['IAMEH','gem','wide','Engines from Bergamo. I am, eh?'],
    tn:['TN RACING','boltNut','block','Engines. Not TM. Definitely not TM.'],
    birrelli:['BIRREL','bird','serif','Chassis. Beer not included.']
  };
  // Repeating one ID buys several panels. Null means the slot is left as bare paint.
  const locations={
    title:'Sidepod & helmet',rear:'Rear wing',engine:'Engine cover',front:'Front wing',
    halo:'Halo',finance:'Sidepod deck',oil:'Nose & sidepod',tech:'Deck & halo',
    freight:'Chassis',time:'Nose & rear endplate',drink:'Chassis',tools:'Lower sidepod',
    phone:'Engine cover',app:'Nose',kit:'Skirt & halo',airline:'Shark fin',
    brake:'Wing & skirt',nose:'Nose tip',mirror:'Mirrors'
  };
  const slots=Object.keys(locations);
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
    alpain:['Bubblegum Rally',['#ff70ac','#0844bd','#79e2ff','#091a51','#0a40b8',white,'#ff69ad','#091954'],
      'soda halcyon shart skids fibre meridian fuel soft ship watch soda tools fibre app bag halcyon brake water ping'],
    haaz:['Stars & Spanners',['#f2f4f8','#182130','#ef142b','#151b28','#e0162a',white,'#e21830',white],
      'pits meridian fix buck post meridian gloss data post clock milk nuts bar click cloth air brake spanner -'],
    oddi:['Signal Red',['#949ca8','#1c1c23','#ff1436','#0a101f','#21232c',white,'#ff1534',white],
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
    calidac:['Black Tie',['#11151d','#fcfaf1','#e2ba78',white,'#f9f7ef','#15171d','#11151d','#efd69c'],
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
  // Karting teams: [name, palette, roster]. Slots map onto the kart as title (sidepods & suit), rear (rear bumper),
  // engine (front panel), front (nose cone), kit (suit arms), oil (seat back), tech/finance (side panels), brake (nassau panel lip).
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
  // Fit the actual ink, including italic overhang, into the reserved print area.
  const fonts={serif:'bold 100px Georgia,serif',pop:'italic 900 100px Georgia,serif',wide:'700 100px GridWide,Arial,sans-serif',
    fast:'italic 900 100px Arial,sans-serif',block:'700 100px "Barlow Condensed",Impact,Arial,sans-serif',
    heavy:'900 100px Arial,sans-serif',number:'italic 900 100px Grid,Arial,sans-serif'};
  function lettering(g,str,x,y,w,h,ink,style='heavy',line) {
    g.save();g.font=fonts[style];g.textAlign='left';g.textBaseline='alphabetic';
    const m=g.measureText(str),l=m.actualBoundingBoxLeft,r=m.actualBoundingBoxRight,a=m.actualBoundingBoxAscent,b=m.actualBoundingBoxDescent;
    g.translate(x,y);g.scale(w/Math.max(1,l+r),h/Math.max(1,a+b));
    if(line){g.strokeStyle=line;g.lineWidth=7;g.lineJoin='round';g.strokeText(str,(l-r)/2,(a-b)/2);}
    g.fillStyle=ink;g.fillText(str,(l-r)/2,(a-b)/2);g.restore();
  }
  function logo(g,key,x,y,w,h,ink=white){
    if(!key)return;
    const [str,mark,style]=brands[key],s=Math.min(h,w*.26),t=Math.min(h*.79,(w-s)*1.85/str.length);
    const width=Math.min(w,s*1.23+t*str.length*1.34);
    place(g,x,y,1,1,()=>{
      if(style==='fast')g.transform(1,0,-.085,1,0,0);
      const useMark=width>2.35*s;
      const gap=useMark?s*1.18:0;
      if(useMark)place(g,-width*.5,-s*.5,s/100,s/100,()=>path(g,ink,symbols[mark]));
      lettering(g,str,gap*.5,0,width-gap,t,ink,style);
    });
  }
  // Reflection applies to the paint only. Keep the lettering readable on both flanks.
  function both(g,fn) {
    for(const sign of [1,-1]){
      g.save();if(sign<0){g.translate(1024,256);g.scale(-1,1);}
      g.beginPath();g.rect(0,0,1024,256);g.clip();
      const upright=(x,y,fn)=>place(g,x,y,sign,1,fn);
      fn((key,x,y,w,h,c)=>upright(x,y,()=>logo(g,key,0,0,w,h,c)),upright);
      g.restore();
    }
  }

  // Design in vehicle coordinates. X runs from intake to tail.
  function paintField(g,l,upper) {
    const [base,shade,edge,,engine]=l.palette;
    const fill=(c,d)=>path(g,c,d);
    box(g,upper?engine:base,0,0,1024,256);
    switch(l.id){
      case 'mercedeez': {
        const fade=g.createLinearGradient(260,0,835,110);
        fade.addColorStop(0,upper?engine:base);fade.addColorStop(1,upper?base:shade);
        box(g,fade,0,0,1024,256);
        for(let j=0;j<6;j++)for(let i=0;i<12;i++){
          const x=580+38*i+13*j,y=12+j*42;
          g.globalAlpha=.16+.025*i;
          fill(upper?dark:base,'M'+x+' '+y+'l12 -7 12 7v12l-12 7 -12 -7Z');
        }
        g.globalAlpha=1;
        fill(shade,'M0 208Q285 250 615 126T1040 55V260H0Z');
        fill(edge,'M0 202Q285 244 615 120T1040 49V59Q900 20 618 136T0 215Z');
        fill(white,'M0 96Q159 89 411 99Q157 80 0 83Z');
        break;
      }
      case 'ferrarei':
        fill(upper?'#fff5de':'#9b000c','M-5 9H310L509 34Q690 68 1030 38V-5H-5Z');
        fill(shade,'M0 221L600 202 1050 91V260H0Z');
        fill(white,'M0 209L600 193 1050 82 1050 118 622 208 0 218Z');
        fill(edge,'M0 225L603 213 1030 123 1030 133 600 218Z');
        for(const [k,c] of ['#00783d',white,'#ff2546'].entries())box(g,c,0,88+k*4,370-k*7,4);
        break;
      case 'redbulb':
        fill(shade,'M0 22 1024 80V260H0V225L500 211 386 64Z');
        fill(red,'M-20 233 603 186 475 180 851 44 724 44 1050 -52 1050 64 651 153 814 154 599 213Z');
        fill(edge,'M-10 245 630 205 559 183 903 62 750 75 1050 -13 1050 53 950 105 965 73 688 175 781 191Z');
        fill('#ef1034','M0 0H501L377 28 469 28 0 83Z');
        break;
      case 'mclaran':
        fill(upper?base:shade,'M0 12C160 45 553 -46 762 53L1067 161V260H-5V221Q685 217 566 120C497 65 65 93 0 91Z');
        fill(edge,'M345 209Q785 175 519 107Q642 137 597 166Q548 202 345 209Z');
        for(let i=0;i<10;i++)for(let j=0;j<6;j++){
          const r=(11-i)*.92;
          g.beginPath();g.arc(625+i*36+j*11,69+j*26,r,0,7);g.fillStyle=(upper?shade:base)+'ae';g.fill();
        }
        break;
      case 'racingbulbs':
        fill(upper?white:shade,'M0 0H1024V239L683 163 814 155 355 58 452 116 0 65Z');
        fill(upper?red:shade,'M0 208L590 177 847 263H0Z');
        fill(edge,'M0 84L400 110 341 73 707 142 580 137 140 103Z');
        fill(edge,'M0 203L522 192 307 209 420 209 0 218Z');
        break;
      case 'alpain':
        fill(upper?base:shade,'M0 0H753L572 86 731 96 291 106 443 76 0 98ZM-5 244L413 211 586 172 730 60 1024 23V256H0Z');
        fill(edge,'M0 232 514 194 762 33 863 14 552 192 769 150 399 226 530 209Z');
        fill(white,'M298 104 450 57 478 69 556 28 603 57 541 46 472 85 446 71Z');
        for(let i=0;i<4;i++)fill(upper?shade:base,'M'+(698+i*37)+' 205l64 -42 -16 42Z');
        break;
      case 'haaz':
        fill(upper?shade:edge,'M0 0H412L364 27H728L899 0H1024V240L475 52 275 99 0 87Z');
        fill(shade,'M0 210H520L820 77H1024V260H0Z');
        fill(edge,'M0 200H529L826 57 962 1 544 212H0Z');
        for(let i=0;i<7;i++)place(g,647+i*53,174-i*19,.34,.34,()=>path(g,white,symbols.star));
        break;
      case 'oddi':
        fill(upper?base:shade,'M0 12H212L96 92H0ZM567 0H1024V260H255Z');
        fill(edge,'M473 0H728L511 260H397Z');
        fill(dark,'M812 0H839L637 260H608Z');
        for(let i=0;i<5;i++)box(g,upper?edge:dark,41+i*57,208,48,8);
        break;
      case 'willyams':
        fill(upper?base:shade,'M0 0H620L477 78 602 79 295 115 0 93ZM0 240L640 155 746 0H1024V256H0Z');
        for(let i=0;i<8;i++){
          g.strokeStyle=i===2?white:edge;g.lineWidth=i===2?8:3;
          g.beginPath();g.moveTo(0,220+7*i);g.bezierCurveTo(640,224,492+i*40,96,1050,14+18*i);g.stroke();
        }
        break;
      case 'faston':
        fill(shade,'M0 210C526 273 381 31 1030 96V260H0Z');
        fill(edge,'M-5 199C514 264 405 20 1040 83V94C412 34 527 284 -5 207Z');
        fill(white,'M-5 213Q200 251 415 176Q219 249 -5 219Z');
        fill('#d5edbd','M0 86Q159 86 343 64Q207 89 0 89Z');
        for(let i=0;i<6;i++)fill('#428f78','M'+(640+56*i)+' 133h42l-48 43h-40Z');
        break;
      case 'calidac':
        fill(upper?base:shade,'M0 0H1024V34L528 226H0V210L514 201 640 79 0 91Z');
        fill(edge,'M0 95L697 74 545 198 1034 19 1034 31 515 221 639 84Z');
        for(let i=0;i<5;i++)fill(edge,'M'+(581+15*i)+' 239l371 -143 -347 143Z');
        break;
      default: {
        // Formula 2 house style: a rising sweep with a keyline, then team-specific trim
        const seed=[...l.id].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)>>>0, k=seed%4;
        fill(shade,k===1?'M0 230L420 190 1040 40V260H0Z':k===2?'M0 0H560L420 96H0ZM0 210H1024V260H0Z':k===3?'M0 260 520 120 1040 140V260Z':'M0 200Q420 230 700 120T1040 30V260H0Z');
        fill(edge,k===1?'M0 220L420 180 1040 28V40L420 192 0 232Z':k===2?'M0 200H1024V212H0ZM560 0H592L452 96H420Z':k===3?'M0 252 520 112 1040 132V142L520 124 0 262Z':'M0 192Q420 222 700 112T1040 22V34Q900 50 700 126T0 204Z');
        if(seed%3===0)for(let i=0;i<6;i++)fill(upper?shade:edge,'M'+(660+i*48)+' 150l40 -30 -10 30Z');
        break;
      }
    }
  }
  function sidepods(g,l,team){
    const [base,,edge,ink]=l.palette, d=l.deals;
    both(g,(print,up)=>{
      paintField(g,l,false);
      // Title billboards sit on the vertical shoulder, away from the air inlet.
      const finish=({oddi:372,faston:384,mercedeez:417,willyams:435,haaz:429})[l.id]||449;
      const pre=({redbulb:77,calidac:65,mclaran:66})[l.id]||41;
      print(d.title,(finish+pre)/2,151,finish-pre,73,ink);
      const rail=l.id==='calidac'?base:dark;
      const printed=({ferrarei:'#8c0305',racingbulbs:'#1628af',alpain:'#142fad',willyams:'#001644',faston:'#003929'})[l.id]||rail;
      path(g,printed,l.id==='mercedeez'||l.id==='faston'?'M461 174Q648 97 859 127L724 212H447Z':
        l.id==='redbulb'?'M478 137L728 130 786 197 473 195Z':
        l.id==='ferrarei'||l.id==='alpain'?'M430 219L515 114 792 119 712 190Z':'M457 152 618 111 835 133 748 210H488Z');
      print(d.oil,620,148,154,37);
      print(d.tools,612,181,142,24,l.id==='haaz'?white:edge);
      path(g,printed,'M31 40H533L493 90H13Z');
      print(d.finance,159,64,165,24);print(d.tech,368,64,178,24);
      if(['haaz','ferrarei','calidac','alpain'].includes(l.id)){
        up(220,109,()=>lettering(g,team.toUpperCase(),0,0,164,11,ink,'wide'));
      }
      path(g,dark,'M0 221H447L404 260H0Z');
      print(d.kit,96,231,137,17); print(d.brake,284,231,137,17);
    });
  }
  function cowling(g,l,team){
    const [,,edge,,engine,ink]=l.palette,d=l.deals;
    both(g,(print,up)=>{
      paintField(g,l,true);
      // Put the engine partner above the crease and the team on the haunch.
      path(g,engine,'M84 18 304 48 588 85 514 185 182 145 80 102Z');
      up(157,92,()=>badge(g,l.id,0,0,91));
      g.save();g.translate(223,92);g.rotate(.29);
      up(114,0,()=>lettering(g,team.toUpperCase(),0,0,219,29,ink,'wide'));
      print(d.phone,86,31,152,23,ink);g.restore();
      g.save();g.translate(472,87);g.rotate(.143);
      box(g,engine,-95,-16,190,32);print(d.engine,0,0,172,24,ink);g.restore();
      if(d.airline){
        path(g,dark,'M585 102L769 129 726 168 551 147Z');
        g.save();g.translate(657,135);g.rotate(.135);print(d.airline,0,0,146,25);g.restore();
      }
      if(l.id==='redbulb')path(g,edge,'M0 57L139 22 76 29 276 4 104 42 162 39 0 103Z');
    });
  }
  function nose(g,l,num){
    const [base,shade,edge,ink]=l.palette,d=l.deals;
    box(g,base,0,0,512,512);
    for(const s of [-1,1]){
      place(g,256,0,s,1,()=>{
        path(g,shade,'M72 0L127 308 82 510H260V0Z');
        path(g,edge,'M67 0L112 296 106 368 143 292Z');
        if(['willyams','mercedeez','redbulb','calidac'].includes(l.id))
          path(g,edge,'M0 0H21L2 58 9 320 0 424Z');
        if(['haaz','ferrarei','racingbulbs'].includes(l.id))
          path(g,white,'M64 7L56 192 85 269Z');
        if(['alpain','mclaran','faston','oddi'].includes(l.id))
          path(g,shade,'M6 0H90L105 114Z');
      });
      g.save();g.translate(256-s*132,306);g.rotate(s*Math.PI/2);
      const panel=({ferrarei:base,haaz:base,mclaran:base,redbulb:base,alpain:shade,oddi:shade,willyams:shade,racingbulbs:shade,faston:base})[l.id]||dark;
      const ink2=panel===base?ink:white;
      path(g,panel,'M-111 -39H120L87 33H-129Z');
      logo(g,d.freight,-39,0,69,28,ink2);logo(g,d.drink,33,0,57,26,ink2);
      box(g,edge,-95,29,164,4);g.restore();
    }
    g.save();g.translate(256,0);g.rotate(Math.PI);
    badge(g,l.id,0,-82,67);
    lettering(g,String(num),0,-166,num<10?65:128,71,ink,'number',base);
    for(const [k,y,w,h] of [[d.nose,233,150,27],[d.time,289,160,32],[d.app,345,161,30],[d.oil,393,148,26]]){
      if(!k)continue;
      box(g,base,-w/2,-y-h/2,w,h);logo(g,k,0,-y,w,h,ink);
    }
    g.restore();
  }
  function wings(g,l){
    const [base,shade,edge,,,,field,ink]=l.palette,d=l.deals;
    box(g,field,0,0,1024,166);
    for(const s of [1,-1])place(g,512,0,s,1,()=>{
      path(g,shade,'M369 167 465 0H520V167Z');
      path(g,edge,'M359 167 433 0H454L381 167Z');
    });
    logo(g,d.rear,512,83,730,139,ink);
    box(g,base,0,166,1024,90);
    for(let i=0;i<2;i++){
      const x=i*512;
      const wingInk=['haaz','mclaran','mercedeez','racingbulbs','oddi'].includes(l.id)?dark:white;
      const stripe=wingInk===dark?base:['alpain','willyams','faston','ferrarei'].includes(l.id)?shade:dark;
      box(g,stripe,x+20,170,471,80);
      box(g,edge,x+22,170,11,81);box(g,edge,x+479,170,11,81);
      logo(g,d.front,x+256,210,401,65,wingInk);
    }
  }
  function smallParts(g,l,num){
    const [base,shade,edge,ink]=l.palette,d=l.deals;
    box(g,base,0,0,512,256);
    // The number panel stays clear of the cut-outs on either endplate.
    const flag=(c,d)=>path(g,c,d);
    switch(l.id){
      case 'mercedeez':
        flag(shade,'M0 254Q123 35 256 112V256Z');
        flag(edge,'M0 253Q121 32 256 108V126Q120 62 0 253Z');break;
      case 'ferrarei':
        box(g,white,0,97,255,13);box(g,edge,0,111,255,4);break;
      case 'redbulb':
        flag(red,'M0 121 254 74 128 158 249 135 0 241 64 167Z');
        flag(edge,'M0 108 254 88 161 148 232 137 83 201 180 131 98 148 151 114Z');break;
      case 'mclaran':
        flag(shade,'M0 22Q55 165 256 73V256H0Z');
        for(let i=0;i<5;i++)box(g,edge,14+i*12,118,7,7);break;
      case 'racingbulbs':
        flag(shade,'M0 148 256 65V256H0Z');flag(edge,'M0 100 256 96 67 121Z');break;
      case 'alpain':
        flag(shade,'M0 183 90 93 144 118 252 34V256H0Z');
        flag(edge,'M0 193 90 81 135 111 256 31 150 130 92 103Z');break;
      case 'haaz':
        flag(edge,'M0 26 257 144V256H0Z');flag(shade,'M0 100 257 161V256H0Z');
        place(g,32,101,.42,.42,()=>path(g,white,symbols.star));break;
      case 'oddi':
        flag(shade,'M0 195 65 97 256 111V256H0Z');flag(edge,'M120 97H256L137 256H0Z');break;
      case 'willyams':
        for(let j=0;j<7;j++)flag(j===5?white:edge,'M0 '+(87+j*16)+'l256 14 -256 -9Z');break;
      case 'faston':
        flag(shade,'M0 73Q69 143 256 82V256H0Z');flag(edge,'M0 60Q70 128 256 79Q80 145 0 81Z');break;
      case 'calidac':
        flag(shade,'M0 85 128 153 256 85V256H0Z');flag(edge,'M0 74 128 142 256 74V88L128 156 0 88Z');break;
    }
    lettering(g,String(num),128,50,num<10?49:99,62,ink,'number',base);
    if(d.time){box(g,dark,67,120,140,46);logo(g,d.time,137,143,124,37);}
    badge(g,l.id,128,196,46);
    // Front endplate, mirror housings and halo.
    box(g,dark,256,0,256,126);
    path(g,base,'M256 0H512V27L384 63 256 27Z');
    box(g,edge,256,115,256,5);
    logo(g,d.brake,384,94,150,29);
    box(g,edge,256,126,256,31);logo(g,d.mirror,384,141,151,17,dark);
    box(g,dark,256,157,256,99);
    logo(g,d.kit,384,173,149,18);
    logo(g,d.halo,384,206,172,20);
    logo(g,d.tech,384,239,149,18);
  }
  function helmet(g,l,num,player){
    const [base,shade,edge,ink]=l.palette;
    box(g,base,0,0,256,128);
    for(const y of [0,21,78,98]){
      box(g,y===21||y===78?edge:shade,0,y,256,10);
      box(g,ink,0,y+12,256,2);
    }
    path(g,player?gold:shade,'M0 40 124 63 256 37V56L124 75 0 55Z');
    box(g,dark,0,40,256,24);
    lettering(g,String(num),192,52,28,15,white,'number');
    logo(g,l.deals.title,60,52,93,17);
  }
  // ---------- Karts: a 1024 x 512 bodywork atlas and a 512 x 256 race suit per team, a small number plate per driver ----------
  // Bodywork atlas: sidepods along the top (left, right; x = nose to tail, y = top to bottom),
  // then the nose cone (seen from above), the front panel, the rear bumper and the seat back.
  function kartBody(g,l){
    const [base,shade,edge,ink,,,rear,rearInk]=l.palette,d=l.deals;
    for(const s of [0,1]){
      g.save();g.beginPath();g.rect(s*512,0,512,256);g.clip();g.translate(s*512,0);
      // the right pod is mirrored so that lettering reads nose to tail on both sides
      if(s){g.translate(512,0);g.scale(-1,1);}
      box(g,base,0,0,512,256);
      path(g,shade,'M0 176L512 124V256H0Z');
      path(g,edge,'M0 164L512 110V124L0 178Z');
      path(g,shade,'M392 0H512V70Z');path(g,edge,'M380 0H392L512 76V70Z');
      const up=(x,y,fn)=>place(g,x,y,s?-1:1,1,fn);
      up(210,92,()=>logo(g,d.title,0,0,300,66,ink));
      up(210,146,()=>logo(g,d.tech||d.engine,0,0,170,24,ink));
      up(230,214,()=>logo(g,d.finance||d.oil||d.front,0,0,210,30,white));
      g.restore();
    }
    // nose cone from above: x across the kart, y from the leading edge back
    box(g,base,0,256,512,256);
    path(g,shade,'M0 256H118L58 512H0ZM512 256H394L454 512H512Z');
    path(g,edge,'M118 256H138L78 512H58ZM394 256H374L434 512H454Z');
    logo(g,d.front,256,334,250,54,ink);
    badge(g,l.id,256,432,62);
    box(g,dark,0,494,512,18);
    // front panel: the number plate is a decal on its upper half
    box(g,base,512,256,256,256);
    path(g,shade,'M512 404 768 376V512H512Z');path(g,edge,'M512 396 768 368V376L512 404Z');
    logo(g,d.engine,640,444,196,44,ink);
    // rear bumper, then the seat back
    box(g,rear,768,256,256,128);box(g,edge,768,256,256,10);
    logo(g,d.rear,896,322,220,52,rearInk);
    box(g,'#16181d',768,384,256,128);logo(g,d.oil||d.title,896,470,170,30,'#d8dbe0');
  }
  // Yellow plate with black numerals: front panel, sidepod roundels and the rear plate.
  function kartNumber(g,num){
    box(g,'#121418',0,0,256,128);box(g,'#ffd51c',5,5,246,118);
    box(g,dark,14,13,228,3);box(g,dark,14,112,228,3);
    lettering(g,String(num),128,64,num<10?56:116,76,dark,'heavy');
  }
  // Race suit: chest and back (x 0-256), arms (256-384), legs (384-512).
  function kartSuit(g,l){
    const [base,shade,edge,ink]=l.palette,d=l.deals;
    box(g,base,0,0,512,256);
    path(g,shade,'M0 150 128 122V256H0ZM128 122 256 150V256H128Z');
    box(g,edge,0,112,256,8);
    logo(g,d.title,64,70,104,30,ink);logo(g,d.title,192,64,110,34,ink);
    badge(g,l.id,36,34,28);logo(g,d.kit||d.engine,92,34,60,14,ink);
    logo(g,d.oil||d.front,192,104,90,16,ink);
    box(g,dark,0,236,256,20);
    box(g,shade,256,0,128,256);box(g,base,272,0,96,256);box(g,edge,316,0,8,256);
    g.save();g.translate(296,120);g.rotate(-Math.PI/2);logo(g,d.kit||d.title,0,0,150,22,ink);g.restore();
    box(g,dark,256,232,128,24);
    box(g,base,384,0,128,256);box(g,shade,384,0,30,256);box(g,shade,482,0,30,256);box(g,edge,414,0,6,256);
    g.save();g.translate(448,110);g.rotate(-Math.PI/2);logo(g,d.engine||d.title,0,0,130,24,ink);g.restore();
    box(g,dark,384,226,128,30);
  }
  return {resolve,replacePartner,brands,slots,locations,crest,badge,logo,sidepods,cowling,nose,wings,smallParts,helmet,kartBody,kartNumber,kartSuit};
})();
