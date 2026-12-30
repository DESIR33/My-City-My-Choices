import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
const economyUrl=['../assets/economy.js','../dist/assets/economy.js'].map(p=>new URL(p,import.meta.url)).find(u=>existsSync(u)),withEconomy=s=>s.replace(/(from\s*['"])\.\/([\w-]+\.js)(['"])/g,(_,from,file,end)=>from+new URL(file,economyUrl).href+end);
const html=await readFile(new URL('../index.html',import.meta.url),'utf8').catch(()=>readFile(new URL('../index.html',import.meta.url),'utf8'));
const loadModule=async name=>{const s=await readFile(new URL('../assets/'+name,import.meta.url),'utf8').catch(()=>readFile(new URL('../assets/'+name,import.meta.url),'utf8'));return import('data:text/javascript;base64,'+Buffer.from(withEconomy(s)).toString('base64'))};
const ownership=await loadModule('vehicle-ownership.js'),physics=await loadModule('vehicle-physics.js'),planner=await loadModule('money-planner.js'),days=await loadModule('business-days.js'),city=await loadModule('city-rules.js'),walking=await loadModule('character-controls.js'),world=await loadModule('world-rules.js'),clothes=await loadModule('wardrobe.js');
class Position{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}set(x,y,z){Object.assign(this,{x,y,z});return this}copy(p){return this.set(p.x,p.y,p.z)}}
class Element{constructor(){this.dataset={};this.style={};this.children=[];this.value='';this.textContent='';this.innerHTML='';this.hidden=false;this.disabled=false;const flags=new Set();this.classList={add:c=>flags.add(c),remove:c=>flags.delete(c),toggle:(c,on)=>on?flags.add(c):flags.delete(c),contains:c=>flags.has(c)}}appendChild(e){this.children.push(e)}before(){}addEventListener(){}querySelectorAll(){return []}remove(){this.removed=true}}
const elements=new Map(),storage=new Map();const doc={querySelector:id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)},querySelectorAll:()=>[],createElement:()=>new Element(),addEventListener(){},exitPointerLock(){}};
doc.body=new Element();
const actor=(x,z)=>({position:new Position(x,0,z),rotation:{y:0},visible:true});
const garage=actor(-86,115);garage.rotation.y=Math.PI/2;garage.userData={vehicleId:"garage",obstacle:{minX:-88.4,maxX:-83.6,minZ:114,maxZ:116},vehicleVisual:{paint:{color:{set(){}}}}};const loaner=actor(-65,-28);loaner.userData={vehicleId:"loaner",obstacle:{minX:-66,maxX:-64,minZ:-31,maxZ:-25}};
const nav=await import('../assets/city-navigation.js'),courierRules=await import('../assets/courier-jobs.js');
const roads=await import('../assets/road-surfaces.js');
const errands=await loadModule('city-errands.js');
const twoWheelPhysics=await loadModule('two-wheel-physics.js');
const {createCityAudio}=await import('../assets/city-audio.js');
const cameraRules=await import('../assets/city-camera.js');
const trafficRhythm=await import('../assets/traffic-rhythm.js');
const backups=await import('../assets/save-backups.js');
const grounding=await import('../assets/character-grounding.js');
const weatherRules=await import('../assets/city-weather.js');
const sirenRules=await import('../assets/emergency-audio.js');
const houseRules=await loadModule('house-rules.js');
const homeLifeRules=await import('../assets/home-life.js');
const communityAddresses=await import('../assets/community-addresses.js');
const learnMastery=await import('../assets/learning/mastery.js'),learnSkills=await import('../assets/learning/skills.js'),learnSession=await import('../assets/learning/session.js'),learnMoney=await import('../assets/learning/generators/money-basics.js'),learnGarden=await import('../assets/learning/garden-sim.js'),learnParent=await import('../assets/learning/parent-view.js'),learnTiers=await import('../assets/learning/tiers.js');
const houseGuideRules=await import('../assets/house-guide.js');
const firstStepRules=await import('../assets/first-steps.js');
const economyRules=await import('../assets/economy.js'),moneyLifeRules=await import('../assets/money-life.js');
// Detailed metro construction/order is covered by startup-player-metro and metro tests.
const c={scene:{},mobileGraphics:true,createMetroWorld:()=>({boardable:()=>null,nearestLandmark:()=>null,floorAt:()=>null,walk:()=>null,update(){},mapSvg:()=>'',drawMinimap(){},isRiding:()=>false,safePoint:p=>({x:p.x,z:p.z})}),neighborhoodLife:{bells:[],nearestBell:()=>null,kitchen:{heldFood:null,nearest:()=>null},serialize:()=>({}),restore(){}},...economyRules,...moneyLifeRules,core:undefined,systems:undefined,coreCents:economyRules.core,moneySystems:economyRules.systems,tierChange:economyRules.changeDenominations,changeDenominations:undefined,...learnMastery,...learnSkills,...learnSession,marketPayment:learnMoney.marketPayment,...learnGarden,...learnParent,...learnTiers,...communityAddresses,...homeLifeRules,...houseRules,emergencyAudio:sirenRules.createEmergencyAudioTracker(),...weatherRules,weather:weatherRules.restoreWeather(),...grounding,...backups,...trafficRhythm,trafficPreferences:trafficRhythm.restoreTraffic(),...cameraRules,cameraPreferences:cameraRules.restoreCamera(),cityAudio:createCityAudio({Context:null}),...nav,...courierRules,cityNavigation:nav.createCityNavigator(),coastWorld:{},...roads,graphics:{quality:"basic",wetness:0},GRAPHICS_STORAGE:"mapleStreetGraphicsV1",cinema:{setQuality:q=>q},visualKit:{pbr:{setWetness(){}}},...errands,...twoWheelPhysics,twoWheelWorld:{vehicles:[],serialize:()=>({poses:[]}),restore:()=>null,park(){},unpark(){}},...ownership,...physics,...planner,...days,...city,...walking,...world,...clothes,clothingWorld:{inside:p=>p.x>35.5&&p.x<48.5&&p.z>20.5&&p.z<40,interior:()=>null},document:doc,console,window:null,location:{reload(){c.reloaded=true}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout:()=>0,performance:{now:()=>0},renderer:{domElement:{requestPointerLock(){},addEventListener(){}}},createTouchControls:()=>({enabled:true,state:{x:0,forward:0},clear(){},update(){}}),THREE:{MathUtils:{clamp:(n,a,b)=>Math.max(a,Math.min(n,b))}},person:(x,z)=>actor(x,z),characters:{setAppearance(a,look){a.appearance=look},setSeated(a,seat){a.seated=seat}},civicWorld:{seats:[],bakeryInside:p=>p.x>-48.5&&p.x<-35.5&&p.z>-99.5&&p.z<-80,cafeInside:p=>p.x>-41&&p.x<-19&&p.z>-41&&p.z<-27},policeCars:[],policePatrols:[],garageCar:garage,cars:[garage,loaner],vehicleRefs:[{group:garage,color:0},{group:loaner,color:0}],obstacles:[garage.userData.obstacle,loaner.userData.obstacle],streets:[-120,-60,0,60,120],traffic:[],policeStation:{x:150,z:-30,entrance:{x:138.8,z:-30}},playerStopDwell:new Map(),playerStopReady:new Set(),drivingLastDirection:1,updateVehicleVisual(){},checkPlayerTrafficRules(){},addEventListener(){},keys:{},groundHeight:()=>0};
for(const key of ['standMarker','restaurantMarker','goodsMarker','serviceMarker','upgradeSign','restaurantUpgradeSign','storeUpgradeSign','serviceUpgradeSign','clothingMarker','homeListingsMarker','garageMarker'])c[key]={visible:false};
Object.assign(c,houseGuideRules,firstStepRules);
const partyRules=await import('../assets/party-quest.js'),{PARTY_HALL,partyGuests}=await import('../assets/party-hall.js');
Object.assign(c,partyRules,{PARTY_HALL,partyMarker:{visible:false},partyHall:{guests:partyGuests(false).map(g=>({...g,x:PARTY_HALL.x+g.x,z:PARTY_HALL.z+g.z})),contains:p=>Math.abs(p.x-PARTY_HALL.x)<8&&Math.abs(p.z-PARTY_HALL.z)<6.5,interior:()=>null,blocked:()=>false,update(){},safePoint(p){return this.contains(p)?{...PARTY_HALL.door}:null;}}});
c.window=c;c.mom=actor(-83,-27);c.maya=actor(10,-11);vm.createContext(c);vm.runInContext(html.split("\n").find(line=>line.startsWith("function parkedObstacle(")),c);
const script=html.slice(html.indexOf('const player=person('),html.indexOf('const mapCtx='));vm.runInContext('(()=>{'+script+';window.__storyEval=(s)=>eval(s)})()',c);
const run=s=>c.__storyEval(s);
// Light controls share the real story modal, but keep their clock in a separate
// preference. Include their shipped handlers when checking every inline button.
Object.assign(c,await loadModule('city-time.js'),{visualKit:{atmosphere:{finalizeStreetLights(){},update(){}}}});
const cityClockStart=html.indexOf('const cityTime=(()=>');run(html.slice(cityClockStart,html.indexOf('\n',cityClockStart))+'\n'+html.slice(html.indexOf('function persistCityLight('),html.indexOf('sessionLifecycle=createSessionLifecycle('))+';window.cityTime=cityTime;');
assert.equal(typeof c.closeGamePanel,'function');assert.equal(typeof c.newStory,'function');assert.equal(typeof c.launchNextBusinessDay,'function');
// A street-level car must not offer an interaction from an elevated platform.
const beforeLevelProbe=run('({x:player.position.x,y:player.position.y,z:player.position.z})');
run('player.position.copy(cars[1].position);findNear();');assert.equal(run('near?.kind'),'car');
run('player.position.y=8.72;findNear();');assert.notEqual(run('near?.kind'),'car');
run('player.position.set('+beforeLevelProbe.x+','+beforeLevelProbe.y+','+beforeLevelProbe.z+');findNear();');

// Use the real prompt/interaction/modal handlers for a platform waiting, boarding,
// choosing a destination and boarding on touch. Native physical checks live in metro.test.
const metroStub=run('metroWorld'),oldBoardable=metroStub.boardable;
c.metroStation=(await import('../assets/metro-line.js')).stationById;
c.METRO_FARE=(await import('../assets/metro-world.js')).METRO_FARE;
const platform={station:{id:'rivergate',name:'Rivergate'},platform:1,departurePlatform:1,terminates:false,towards:{id:'airport',name:'Northstar Airport'},wait:90};
metroStub.platformAt=()=>platform;run('player.position.set(54,8.72,-1210);findNear();');assert.equal(run('near.kind'),'metroPlatform');
c.openMetroPlatform();assert.ok(doc.querySelector('#panel').innerHTML.includes('tap Board'));c.closeGamePanel();
platform.terminates=true;platform.platform=2;run('findNear();interactNow();');assert.ok(doc.querySelector('#panel').innerHTML.includes('west side of the station greenway'));assert.ok(doc.querySelector('#panel').innerHTML.includes('platform 1'));c.closeGamePanel();
platform.terminates=false;platform.platform=1;
metroStub.boardable=()=>({train:0,station:platform.station,terminates:false,towards:platform.towards,stops:[{id:'midtown',minutes:1}],departsIn:12});
run('findNear();');assert.equal(run('near.kind'),'metroBoard');run('interactNow();');assert.ok(doc.querySelector('#panel').innerHTML.includes("boardMetro(0,'midtown')"));
let boarded=false;metroStub.board=(train,destination,actor)=>{boarded=train===0&&destination==='midtown'&&!!actor;return boarded;};c.boardMetro(0,'midtown');assert.ok(boarded,'destination button reaches actual boarding handler');
metroStub.boardable=oldBoardable;delete metroStub.platformAt;delete metroStub.board;run('player.position.set('+beforeLevelProbe.x+','+beforeLevelProbe.y+','+beforeLevelProbe.z+');findNear();');

// Airport entrance uses the actual proximity prompt and interaction dispatcher.
c.airportWorld={nearestAction:()=>({id:'entrance',name:'Terminal entrance'}),nearestLandmark:()=>null,visit:{},flights:()=>[]};
run('player.position.set(1150,0,-1979);findNear();');assert.equal(run('near.kind'),'airportService');run('interactNow();');assert.ok(doc.querySelector('#panel').innerHTML.includes('Guide me to check-in'));c.closeGamePanel();delete c.airportWorld;
run('player.position.set('+beforeLevelProbe.x+','+beforeLevelProbe.y+','+beforeLevelProbe.z+');findNear();');

// Play through the story using the same public handlers as its buttons.
// The main playthrough is a 6-year-old's Sprout story: the original story money.
doc.querySelector('#onboardingGoal').value='0';doc.querySelector('#replaceStory').checked=true;
run('goal=0');doc.querySelector('#childAge').value='6';doc.querySelector('#begin').onclick();assert.equal(run('economyTier()'),'sprout');assert.equal(run('stage'),'parent');run('player.position.set(-83,0,-22);near=null');run('interactNow()');assert.equal(doc.querySelector('#panel').innerHTML.includes('At home · Your wallet'),true,'Mom interaction is available from the initial spawn and opens her lesson');c.closeGamePanel();c.walletQuiz(true);assert.equal(run('stage'),'maya');assert.equal(run('cash'),5);c.closeGamePanel();assert.equal(doc.querySelector('#modal').classList.contains('show'),false);
c.transferGoal(100,'save');assert.equal(run('cash'),4);c.walletQuiz(true);assert.equal(run('cash'),4,'The lesson cannot award startup cash twice');c.chooseBusiness(0);c.buyKit(false);assert.equal(run('cash'),1,'Supplies use actual wallet cash after savings');assert.equal(run('saved'),1);c.transferGoal(100,'withdraw');assert.equal(run('cash'),2);
function finishDay(){while(run('customers<salesTarget')){run('customerPanel()');if(run('businessType>0&&!completedOrder')){const wrong=run('(learnSession.p.correctIndex+1)%learnSession.p.options.length');c.chooseBusinessTask(wrong);assert.equal(run('completedOrder'),false,'A wrong answer gives a hint, not progress');c.chooseBusinessTask(run('learnSession.p.correctIndex'));assert.equal(run('completedOrder'),true)}const due=run('currentChangeDue()');assert.ok(due>=0);run('changePieces=['+due+']');c.serve();const paid=run('cash');c.serve();assert.equal(run('cash'),paid,'Serving a stale customer cannot pay twice');const feedback=doc.querySelector('#feedback');feedback.children.at(-1).onclick();}}
finishDay();assert.equal(run('stage'),'choice');c.endGame('grow');assert.equal(run('stage'),'done');assert.equal(run('cash'),3);
c.startNextMarketDay();c.launchNextBusinessDay();assert.equal(run('marketDay'),2);assert.equal(run('cash'),1);c.launchNextBusinessDay();assert.equal(run('cash'),1,'Reopen cannot charge twice');finishDay();assert.equal(run('stage'),'done');assert.equal(run('cash'),6);
// Plan, save, reconsider a purchase, and experience the cost of changing a plan.
c.openPlanner();c.adjustReserve('home',200);c.adjustReserve('transport',100);assert.equal(run('planTotals(moneyPlan,centsInWallet()).unplanned'),300);
c.saveUnplanned();assert.equal(run('cash'),3);assert.equal(run('saved'),3);c.transferGoal(100,'withdraw');assert.equal(run('cash'),4);assert.equal(run('saved'),2);
c.changeSavingsGoal(1);assert.equal(run('goal'),1);assert.equal(run('saved'),2,'Changing the goal preserves money');
run('player.position.set(42,0,44)');c.toggleBasket('shirt');c.checkoutBasket();assert.ok(doc.querySelector('#panel').innerHTML.includes('Use money planned'));assert.equal(run('cash'),4);assert.equal(run('wardrobeOwned.shirt'),false);c.cancelPlanSpend();assert.equal(run('cash'),4);assert.ok(run('shoppingBasket.includes("shirt")'));
c.checkoutBasket();c.confirmPlanSpend();assert.equal(run('cash'),2);assert.ok(run('wardrobeOwned.shirt'));assert.equal(run('planTotals(moneyPlan,centsInWallet()).shortfall'),100);c.confirmPlanSpend();assert.equal(run('cash'),2,'Confirmation cannot charge twice');
c.adjustReserve('home',-100);assert.equal(run('planTotals(moneyPlan,centsInWallet()).shortfall'),0);c.adjustReserve('buffer',25);assert.equal(run('moneyPlan.reserves.buffer'),0,'Cannot reserve nonexistent money');
c.transferGoal(100,'save');assert.equal(run('saved'),2);c.cancelPlanSpend();assert.equal(run('cash'),2,'Canceling a savings transfer protects the plan');
c.transferGoal(100,'save');run('cash+=.25');c.confirmPlanSpend();assert.equal(run('saved'),2,'A stale review cannot spend a changed balance');run('cash-=.25');
run('housingChoice="owner";housingLoanBalance=2');c.payHomeInstallment();assert.equal(run('cash'),1);assert.equal(run('moneyPlan.reserves.home'),0);assert.equal(run('moneyPlan.reserves.transport'),100);assert.equal(run('pendingMoneyDecision'),null,'Planned bill is paid without taking another reserve');
run('saveGame();moneyPlan=freshMoneyPlan();restoreGame()');assert.equal(run('moneyPlan.reserves.transport'),100,'Plan survives restore');assert.equal(run('saved'),2);
// Restore the story checkpoint for the ownership scenario below.
run('cash=6;saved=0;moneyPlan=freshMoneyPlan();goal=0;housingChoice="none";housingLoanBalance=0;housingSpent=0;shoppingSpent=0;shoppingBasket=[];wardrobeOwned.shirt=false');
assert.equal(doc.querySelector('#garageButton').style.display,'block');run('player.position.set(-90,0,105)');c.openGarage();assert.ok(doc.querySelector('#panel').innerHTML.includes('$6.75'));c.quoteCar('used');assert.ok(doc.querySelector('#panel').innerHTML.includes('$2.00'));
const savings=run('saved'),businessCost=run('spent');c.purchaseCar('used');assert.equal(run('cash'),2);assert.equal(run('carLife.offerId'),'used');assert.equal(run('saved'),savings);assert.equal(run('spent'),businessCost,'Ownership is separate from business profit');c.purchaseCar('refreshed');assert.equal(run('cash'),2,'Repeated buy does not charge');
run('carLife.fuel=6');c.carUpkeep('fuel');assert.equal(run('cash'),1.5);assert.equal(run('carLife.fuel'),8);run('carLife.condition=25');c.carUpkeep('service');assert.equal(run('cash'),.75);assert.equal(run('carLife.condition'),100);
run('player.position.set(-83,0,-22);carLife.fuel=4');c.carUpkeep('fuel');assert.equal(run('cash'),.75,'Cannot buy fuel remotely');
run('player.position.copy(garageCar.position);findNear()');assert.equal(run('near.car===garageCar'),true);c.closeGamePanel();run('keys.KeyW=true;interactNow()');assert.equal(run('driving===garageCar'),true);assert.equal(run('keys.KeyW'),false,'Car entry releases held keyboard input');const carEntryCheckpoint=JSON.parse(storage.get('mapleStreetChapter1'));assert.equal(carEntryCheckpoint.wasDrivingOwned,false,'The real save records progress before entering');assert.equal(carEntryCheckpoint.cash,run('cash'));assert.equal(carEntryCheckpoint.saved,run('saved'));run('carLife.fuel=.0001;vehicleState.speed=2');for(let i=0;i<120;i++)run('updateMove(1/60)');assert.equal(run('carLife.fuel'),0,'Driving consumes the remaining fuel');assert.equal(run('carSpeed'),0,'Empty tank brings the car to rest');run('carLife.fuel=3;saveGame()');assert.equal(JSON.parse(storage.get('mapleStreetChapter1')).wasDrivingOwned,true);
// Reload the saved car at rest with ownership, fuel, and cash preserved.
run('driving=null;vehicleState=null;carLife=freshCarOwnership();restoreGame()');assert.equal(run('carLife.fuel'),3);assert.equal(run('cash'),.75);assert.equal(run('driving===garageCar'),true);assert.equal(run('carSpeed'),0);
const conditionBeforeReturn=run('carLife.condition');c.roadsideReturn();assert.equal(run('driving'),null);assert.equal(run('carLife.fuel'),3);assert.equal(run('carLife.condition'),conditionBeforeReturn);assert.equal(run('cash'),.75);assert.equal(run('player.position.z'),105);
run('openStoryJournal()');assert.ok(doc.querySelector('#panel').innerHTML.includes('Transport budget'));
// Every inline action in this app must be reachable from a browser event handler.
const calls=[...html.matchAll(/onclick=\\?['"][^'"\n]*?([A-Za-z_$][\w$]*)\(/g)].map(m=>m[1]);
for(const name of new Set(calls))assert.equal(typeof c[name],'function','Inline button handler '+name+' is wired');
run('stage="done";marketDay=1;cash=.5;saved=1.5;moneyPlan=freshMoneyPlan();moneyPlan.reserves.buffer=50');c.startNextMarketDay();assert.ok(doc.querySelector('#panel').innerHTML.includes('wallet would be $0.50 short'),'Savings-funded restock previews remaining plan shortfall');c.useSavingsForRestock(1.5);assert.equal(run('cash'),0);assert.equal(run('saved'),0);assert.equal(run('stage'),'customers');assert.equal(run('planTotals(moneyPlan,centsInWallet()).shortfall'),50);
// Continue well beyond the tutorial, including queues longer than the five resident templates.
run('stage="done";marketDay=2;cash=20;saved=0;business=0;businessType=0;businessUpgraded=true;moneyPlan=freshMoneyPlan();businessStory=freshBusinessStory()');
c.startNextMarketDay();c.chooseMorningPlan(0);c.openBusinessMorning(3,0);assert.equal(run('marketDay'),3);assert.equal(run('salesTarget'),8);assert.equal(run('cash'),17);c.openBusinessMorning(3,0);assert.equal(run('cash'),17,'An opening cannot charge twice');finishDay();assert.equal(run('cash'),25);assert.equal(run('businessStory.history.at(-1).profit'),500);
c.startNextMarketDay();c.chooseMorningPlan(1);c.openBusinessMorning(4,1);assert.equal(run('sellPrice'),.75);finishDay();assert.equal(run('cash'),27.25);
c.startNextMarketDay();c.chooseMorningPlan(0);c.openBusinessMorning(5,0);assert.equal(run('businessStory.equipmentRepaired'),true);assert.equal(run('salesTarget'),7);finishDay();
for(let type=1;type<=3;type++){run('businessType='+type);const day=run('marketDay+1');c.startNextMarketDay();c.chooseMorningPlan(0);c.openBusinessMorning(day,0);finishDay();assert.equal(run('stage'),'done');}
assert.equal(run('marketDay'),8);assert.ok(run('salesTarget>5'));run('saveGame();businessStory=freshBusinessStory();restoreGame()');assert.ok(run('businessStory.equipmentRepaired'));assert.equal(run('businessStory.history.at(-1).day'),8);
// A neighbor job gives a real route back from an empty wallet, with payment once per completed day.
run('cash=0;saved=0;moneyPlan=freshMoneyPlan();businessStory.jobStamp=null');c.neighborJob();c.answerNeighborJob(1);assert.equal(run('cash'),0);c.answerNeighborJob(0);c.answerNeighborJob(0);assert.equal(run('cash'),0);c.answerNeighborJob(1);assert.equal(run('cash'),2);const sales=run('earned');c.answerNeighborJob(1);c.neighborJob();c.answerNeighborJob(1);assert.equal(run('cash'),2);assert.equal(run('earned'),sales,'Neighbor wages are separate from business revenue');
c.startNextMarketDay();c.chooseMorningPlan(1);c.openBusinessMorning(9,1);assert.equal(run('marketDay'),9);finishDay();assert.ok(run('cash>0'));
// Garden returns arrive on the business day they promise, then cannot pay again.
run('gardenInvestment={plan:"patient",principal:1,dueDay:10};cash=10');c.startNextMarketDay();assert.equal(run('gardenInvestment!==null'),true,'Previewing does not settle an investment');c.chooseMorningPlan(0);c.openBusinessMorning(10,0);assert.equal(run('gardenInvestment'),null);assert.equal(run('investment'),1.1);const afterGarden=run('cash');run('settleGardenInvestment()');assert.equal(run('cash'),afterGarden);finishDay();
run('businessUpgraded=false;cash=4;moneyPlan=freshMoneyPlan()');c.upgradeOngoingBusiness();assert.equal(run('cash'),2);assert.ok(run('businessUpgraded'));c.upgradeOngoingBusiness();assert.equal(run('cash'),2,'Ongoing upgrade cannot charge twice');
run('stage="done";marketDay=1;cash=3;saved=0;businessStory=freshBusinessStory();gardenInvestment={plan:"patient",principal:1,dueDay:2}');c.launchNextBusinessDay();assert.equal(run('marketDay'),2);assert.equal(run('cash'),2.1,'First garden pays on day two');assert.equal(run('gardenInvestment'),null);
run('stage="done";marketDay=1;businessStory=freshBusinessStory();earned=4;spent=3;customers=4;salesTarget=4');c.finishWithoutRestock();assert.equal(run('businessStory.history.at(-1).revenue'),0);assert.equal(run('earned'),0,'A day off does not reuse yesterday’s sales');
// Use the actual café, seating and crash handlers alongside the existing story state.
run('cash=0;cityLife=freshCityLife();moneyPlan=freshMoneyPlan();player.position.set(-25,0,-38)');c.openCafeMenu();c.quoteCafeOrder('fruit');c.buyCafeItem('fruit');assert.equal(run('cash'),0);assert.equal(run('cityLife.cafeReceipts.length'),0,'Empty wallets cannot receive a café order');
run('cash=.75');c.quoteCafeOrder('fruit');c.buyCafeItem('fruit');assert.equal(run('cash'),0);assert.equal(run('cityLife.cafeReceipts.length'),1);c.buyCafeItem('fruit');assert.equal(run('cityLife.cafeReceipts.length'),1,'A stale pay button cannot deliver twice');c.closeGamePanel();
assert.equal(run('cityLife.cafeService.pending.status'),'queued');c.collectCafeItem();assert.equal(run('cityLife.cafeService.pending.status'),'queued','Pickup refuses unfinished orders');run('progressCafeOrder(cityLife,20)');c.openCafeMenu();assert.ok(elements.get('#panel').innerHTML.includes('Collect Fresh fruit bowl')||[...elements.values()].some(e=>e.innerHTML.includes('Collect Fresh fruit bowl')));c.collectCafeItem();assert.equal(run('cityLife.cafeService.pending'),null);assert.equal(run('cityLife.cafeReceipts[0].collected'),true);c.collectCafeItem();assert.equal(run('cityLife.cafeReceipts.length'),1,'Pickup cannot replay the payment');
run('cash=0;player.position.set(-38,0,-95);moneyPlan=freshMoneyPlan()');c.openBakeryMenu();c.quoteBakeryOrder('roll');c.buyBakeryItem('roll');assert.equal(run('cityLife.bakeryReceipts.length'),0);run('cash=.50');c.quoteBakeryOrder('roll');c.buyBakeryItem('roll');assert.equal(run('cash'),0);assert.equal(run('cityLife.bakeryReceipts.length'),1);c.buyBakeryItem('roll');assert.equal(run('cityLife.bakeryReceipts.length'),1,'Bakery orders cannot charge or deliver twice');run('cash=2');c.openBakeryMenu();c.quoteBakeryOrder('muffin');c.buyCafeItem('muffin');assert.equal(run('cash'),2,'A café pay handler cannot use a bakery ticket');run('player.position.set(0,0,0)');c.buyBakeryItem('muffin');assert.equal(run('cash'),2,'Cannot buy after leaving the bakery');c.closeGamePanel();
run('driving=null;garageCar.position.set(-62,0,-1500);garageCar.rotation.y=Math.PI;carLife.pose={x:-62,z:-1500,heading:Math.PI};player.position.set(-58,0,-1500);saveGame();garageCar.position.set(-86,0,115);restoreGame()');assert.equal(run('garageCar.position.z'),-1500,'Owned car retains its northern saved location');assert.equal(run('player.position.z'),-1500,'Player retains their northern saved location');c.closeGamePanel();
run('garageCar.position.set(182,0,-1177);player.position.set(189,0,-1177);carLife.fuel=0;cash=1;moneyPlan=freshMoneyPlan()');c.openNorthMotors();c.carUpkeep('fuel',true);assert.ok(run('carLife.fuel>0'),'Northstar has a working fuel stop for the return trip');run('garageCar.position.set(-86,0,115)');c.closeGamePanel();
c.civicWorld.seats.push({id:'test-seat',type:'chair',x:-35,z:-35,height:.6,heading:0,stand:{x:-35,z:-33.7}});run('sitOnSeat(civicWorld.seats[0])');assert.equal(run('seatedAt.id'),'test-seat');assert.ok(run('player.seated'));run('standFromSeat()');assert.equal(run('seatedAt'),null);assert.equal(run('player.seated'),null);
const responder=actor(136.4,-39);responder.userData={vehicleId:'responder',policeVehicle:{active:false}};c.policeCars.push(responder);c.vehicleRefs.push({group:responder,color:0});const responseOfficer=actor(129,90);responseOfficer.userData={patrolOrigin:{x:129,z:90}};c.policePatrols.push({actor:responseOfficer,z:90});
// The actual input, collision callback, crash handler, and police dispatch must
// leave the car able to reverse, then drive forward, without any repair payment.
run('closeGamePanel();cityLife=freshCityLife();driving=cars[1];driving.userData.disabled=false;removeVehicleObstacle(driving);driving.position.set(0,0,-30);driving.rotation.y=0;vehicleState=createVehicleState(0,-30,0);vehicleState.speed=6;obstacles.push({minX:-4,maxX:4,minZ:-20,maxZ:-19,crashTest:true});keys.KeyW=true;stage="done"');
for(let i=0;i<120&&!run('cityLife.incidents.length');i++)run('updateMove(.04)');
assert.equal(run('cityLife.incidents.length'),1);assert.equal(loaner.userData.disabled,false);assert.equal(run('vehicleState.disabled'),false);assert.equal(run('cityLife.disabledVehicles.length'),0);const hitZ=run('vehicleState.z'),cashAtHit=run('cash');
run('keys.KeyW=false;keys.KeyS=true');for(let i=0;i<70;i++)run('updateMove(.04)');assert.ok(run('vehicleState.z')<hitZ-2,'Keyboard reverse works immediately after impact');assert.equal(run('vehicleState.gear'),'R');assert.equal(run('cash'),cashAtHit,'Reversing does not require a repair fee');
run('keys.KeyS=false;mobileControls.state.forward=1');for(let i=0;i<130;i++)run('updateMove(.04)');assert.ok(run('vehicleState.z')>hitZ-1,'Touch input can drive forward after reversing');assert.equal(run('cityLife.incidents.length'),1,'Repeated contact does not flood police dispatch');
run('mobileControls.state.forward=-1');for(let i=0;i<70;i++)run('updateMove(.04)');assert.ok(run('vehicleState.z')<hitZ-2,'Touch reverse also escapes a repeated impact');run('mobileControls.state.forward=0;keys.KeyW=true');for(let i=0;i<130;i++)run('updateMove(.04)');assert.ok(run('vehicleState.z')>hitZ-1,'Keyboard forward works after mobile reverse');
run('keys.KeyW=false;mobileControls.state.forward=0;obstacles.splice(obstacles.findIndex(o=>o.crashTest),1);vehicleAction()');assert.equal(run('driving'),null);
run('updateEmergencyResponse(.1)');assert(run('emergencyAudio.sample(response,player.position,yaw,.04).level')>0,'Dispatched responder has a nearby siren source');for(let i=0;i<1400&&!run('response?.arrived');i++)run('updateEmergencyResponse(.1)');assert.ok(run('response.arrived'),'Police still travel to the recorded collision');assert.equal(run('emergencyAudio.sample(response,player.position,yaw,.04).level'),0,'Arrival silences the responder');assert.ok(responseOfficer.visible);c.openCrashHelp('loaner');assert.ok([...elements.values()].some(e=>e.innerHTML.includes('You can keep driving')));c.closeGamePanel();for(let i=0;i<125;i++)run('updateEmergencyResponse(.1)');assert.equal(run('response.returning'),true,'The cruiser returns automatically without demanding a repair');assert.equal(run('emergencyAudio.sample(response,player.position,yaw,.04).level'),0,'Returning cruiser stays silent');assert.equal(run('cityLife.incidents[0].status'),'cleared');
// Older saved crash flags are recovered for free, including zero-condition owned cars.
run('cityLife.disabledVehicles=[{id:"loaner",x:0,z:-30,heading:0},{id:"garage",x:-86,z:115,heading:0}];cars[1].userData.disabled=true;garageCar.userData.disabled=true;carLife.condition=0;restoreCityVehicles()');assert.equal(loaner.userData.disabled,false);assert.equal(garage.userData.disabled,false);assert.ok(run('carLife.condition')>=35);assert.equal(run('cityLife.disabledVehicles.length'),0);run('cityLife.disabledVehicles=[{id:"garage",x:-86,z:115,heading:0}];garageCar.userData.disabled=true;carLife.condition=0;saveGame();restoreGame()');assert.equal(garage.userData.disabled,false);assert.ok(run('carLife.condition')>=35,'Loading an old crash save restores condition after reading saved ownership');run('removeVehicleObstacle(cars[1])');c.closeGamePanel();
run('driving=cars[1];driving.position.set(0,0,-30);driving.rotation.y=0;vehicleState=createVehicleState(0,-30,0);vehicleState.speed=5;keys.KeyD=true;updateMove(.1)');assert.ok(run('vehicleState.heading<0'),'Desktop right steering turns toward screen right from behind');run('keys.KeyD=false;vehicleState=createVehicleState(0,-30,0);vehicleState.speed=5;mobileControls.state.x=1;updateMove(.1)');assert.ok(run('vehicleState.heading<0'),'Mobile right steering matches desktop');run('mobileControls.state.x=0;driving=null;vehicleState=null');
c.closeGamePanel();
// Exiting a rotated car must leave a clear pedestrian position and working controls.
function parkForExit(heading){
  run(`removeVehicleObstacle(cars[1]);driving=cars[1];driving.position.set(0,0,-30);driving.rotation.y=${heading};driving.userData.disabled=false;carSpeed=0;vehicleState=createVehicleState(0,-30,${heading});player.position.copy(driving.position);player.visible=false;keys.KeyW=false;keys.KeyD=false;mobileControls.state.forward=0;mobileControls.state.x=0;stage="done"`);
}
for(const input of ['keyboard','touch'])for(const heading of [0,Math.PI/4,-Math.PI/4,.23,1.1,Math.PI/2,2.36,Math.PI,-2.6]){
  parkForExit(heading);run('vehicleAction()');
  assert.equal(run('driving'),null,'Exit returns control to the pedestrian');
  assert.ok(run('player.visible'),'The character is visible after exiting');
  assert.equal(run('blocked(player.position.x,player.position.z)'),false,`Exit is clear at heading ${heading}`);
  assert.ok(run('blocked(cars[1].position.x,cars[1].position.z)'),'The parked car still blocks walking through its body');
  const start={x:run('player.position.x'),z:run('player.position.z')};
  run(`yaw=${-heading-Math.PI/2};${input==='keyboard'?'keys.KeyW=true':'mobileControls.state.forward=1'}`);
  for(let i=0;i<6;i++)run('updateMove(.1)');
  assert.ok(Math.hypot(run('player.position.x')-start.x,run('player.position.z')-start.z)>1,`${input} walking works immediately after exit at heading ${heading}`);
  run('keys.KeyW=false;mobileControls.state.forward=0');
}
// A blocked door uses the other side; two blocked doors keep the driver safely inside.
parkForExit(Math.PI/4);
const doorWall={minX:1,maxX:1.6,minZ:-31.6,maxZ:-31};c.obstacles.push(doorWall);
run('vehicleAction()');assert.equal(run('driving'),null);assert.ok(run('player.position.x<0'),'Exit uses the unobstructed door');
c.obstacles.splice(c.obstacles.indexOf(doorWall),1);
parkForExit(Math.PI/4);
const enclosure={minX:-3,maxX:3,minZ:-33,maxZ:-27};c.obstacles.push(enclosure);
const beforeExit=c.obstacles.length;
run('vehicleAction()');assert.equal(run('driving===cars[1]'),true);assert.equal(run('player.visible'),false);assert.ok(run('vehicleState'),'A failed exit preserves driving controls');assert.equal(c.obstacles.length,beforeExit,'A failed exit does not add a parked collider');
c.obstacles.splice(c.obstacles.indexOf(enclosure),1);
run('vehicleAction();findNear();interactNow()');assert.equal(run('driving===cars[1]'),true,'The parked car can be entered again');
assert.equal(run('obstacles.includes(driving.userData.obstacle)'),false,'Entering removes the parked collider');
run('vehicleAction()');assert.equal(c.obstacles.filter(o=>o===loaner.userData.obstacle).length,1,'Repeated exits register one parked collider');
// New southern destinations use the same real story handlers and wallet.
run('stage="done";marketDay=2;goal=0;cash=1;saved=2;moneyPlan=freshMoneyPlan();carLife=transactCar(freshCarOwnership(),1000,"buy","used").car;carLife.fuel=2;garageCar.userData.disabled=false;garageCar.position.set(-2.4,0,1114);player.position.set(-10,0,1114);driving=null;response=null');
c.openCoastMotors();assert.ok(doc.querySelector('#panel').innerHTML.includes('Sunshore Motors'));
c.carUpkeep('fuel');assert.equal(run('carLife.fuel'),4);assert.equal(run('cash'),.5);assert.equal(run('saved'),2,'Southern refills cannot use protected savings');
run('cash=0');const coastalFuel=run('carLife.fuel');c.carUpkeep('fuel');assert.equal(run('carLife.fuel'),coastalFuel,'An empty wallet cannot buy coastal fuel');
run('saveGame();player.position.set(-83,0,-22);garageCar.position.set(-86,0,115);carLife=freshCarOwnership();restoreGame()');
assert.equal(run('player.position.z'),1114);assert.equal(run('garageCar.position.z'),1114);assert.equal(run('carLife.fuel'),4,'Coastal car, player, and fuel state survive save/restore');
c.openWorldMap();assert.ok(doc.querySelector('#panel').innerHTML.includes('Sunshore City'));assert.ok(doc.querySelector('#panel').innerHTML.includes('Four connected districts')&&doc.querySelector('#panel').innerHTML.includes('Ronda · Puente Nuevo'));
c.setCityDestination('coast');assert.equal(run('navigationTarget.z'),1080);c.setCityDestination('beach');assert.equal(run('navigationTarget.x'),48);
run('player.position.set(25,0,1090);near=null;interactNow()');assert.ok(doc.querySelector('#panel').innerHTML.includes('Welcome to the coast'),'The beach information board is reachable through the actual interaction system');
c.newStory();assert.equal(storage.has('mapleStreetChapter1'),false);assert.ok(c.reloaded);
run('progressWritesSuppressed=false'); // Simulate the fresh document after the mocked reload.
// The shop is usable from day one, and owned clothing can be changed elsewhere.
run('driving=null;marketDay=1;stage="parent";cash=12;saved=5;moneyPlan=freshMoneyPlan();wardrobe=freshWardrobe();syncWardrobeFlags();shoppingBasket=[];player.position.set(42,0,44)');c.openClothingShop();c.toggleBasket('shirt-stripe');c.toggleBasket('pants-sand');c.toggleBasket('shoes-white');c.checkoutBasket(true);assert.equal(run('cash'),3.5);assert.equal(run('saved'),5);assert.equal(run('wardrobe.receipts.length'),1);assert.equal(run('wardrobe.equipped.top'),'shirt-stripe');assert.equal(run('player.appearance.pants'),0xb8a381);const clothesCash=run('cash');c.checkoutBasket(true);assert.equal(run('cash'),clothesCash,'A stale clothing checkout cannot charge twice');
run('player.position.set(-83,0,-22)');c.openWardrobe();c.equipClothes('starter-top');assert.equal(run('player.appearance.topPattern'),0);c.equipClothes('shirt-stripe');assert.equal(run('player.appearance.topPattern'),1);c.equipClothes('hat');assert.equal(run('wardrobe.equipped.hat'),'none-hat','Unbought clothing cannot be worn');assert.equal(run('cash'),clothesCash,'Changing owned clothes is free');c.resetOutfit();assert.equal(run('wardrobe.equipped.bottom'),'starter-bottom');assert.ok(run('wardrobe.owned.includes("pants-sand")'));c.equipClothes('pants-sand');run('saveGame();wardrobe=freshWardrobe();restoreGame()');assert.equal(run('wardrobe.equipped.bottom'),'pants-sand');assert.equal(run('player.appearance.pants'),0xb8a381);assert.equal(run('wardrobe.receipts.length'),1);c.closeGamePanel();
c.toggleBasket('hat');c.checkoutBasket(true);assert.equal(run('cash'),clothesCash,'Shop purchases require being at the shop');run('player.position.set(42,0,44);cash=0');c.toggleBasket('hat');c.checkoutBasket(true);assert.equal(run('wardrobe.owned.includes("hat")'),false);assert.equal(run('saved'),5);run('shoppingBasket=[];cash='+clothesCash);c.closeGamePanel();
// Learning layer: change attempts are recorded, placement runs once, Garden Club plans settle once, and parents see progress.
assert.ok(run('skillState(learning,"change.make").attempts.length')>0,'Counting change records mastery attempts');
run('learning={...learning,placementDone:false,tier:"builder",tierSuggestion:null};stage="parent";cash=0');run('walletWarmup(0)');
for(let i=0;i<3;i++){assert.equal(run('learnContext.kind'),'wallet');c.learnAnswer(run('learnSession.p.correctIndex'))}
assert.equal(run('stage'),'maya');assert.equal(run('cash'),5);assert.equal(run('learning.placementDone'),true);assert.equal(run('learning.tierSuggestion'),'planner','All warm-ups right suggests a harder tier');assert.equal(run('learning.tier'),'builder','Placement only suggests; the parent decides');
run('stage="done";marketDay=1;cash=5;business=0;gardenInvestment=null;gardenReflectionDue=null');c.chooseGardenPlan('steady',true);assert.equal(run('gardenInvestment.v'),2);assert.equal(run('cash'),4);c.chooseGardenPlan('weather',true);assert.equal(run('cash'),4,'Only one garden plan at a time');
run('marketDay=2');const gardenMsg=run('settleGardenInvestment()');assert.match(gardenMsg,/Steady Garden grew through 5 seasons/);assert.equal(run('gardenInvestment'),null);assert.equal(run('settleGardenInvestment()'),'');
assert.ok(run('cash')>4.9&&run('cash')<5.4);run('stage="done"');c.gardenInvestmentPanel();assert.match(doc.querySelector('#panel').innerHTML,/How did your plan fit/);c.answerGardenReflection(1);assert.equal(run('learning.garden.reflections.length'),1);assert.equal(run('gardenReflectionDue'),null);
run('learning={...learning,parentPinHash:null}');c.openParentView();assert.match(doc.querySelector('#panel').innerHTML,/Parent progress/);assert.match(doc.querySelector('#panel').innerHTML,/Making change/);
const savedLearning=JSON.parse(run('serializeGame()')).learning;assert.equal(savedLearning.placementDone,true);assert.ok(savedLearning.skills['change.make']);
// The placement check above set Builder directly; the rest of this playthrough is the Sprout story.
run('learning={...learning,tier:"sprout"}');
console.log('Story flow passed: business days 1–10 across four businesses, long customer queues, persistent repairs, neighbor-job recovery, garden timing, planner decisions, car ownership, save/restore, café purchases, seating, driveable crashes, police clearance and legacy recovery, steering direction, keyboard/touch walking after angled vehicle exits, blocked doors, repeated entry/exit, and duplicate-payment prevention.');
// Exercise the actual mount/update/dismount/save handlers with real Three bike models.
const THREE=await import('three'),rides=await import('../assets/two-wheel-models.js');
c.THREE.Vector3=THREE.Vector3;Object.assign(c,{updateTwoWheelVisual:rides.updateTwoWheelVisual,riderTargets:rides.riderTargets});c.characters.setRiding=(a,value)=>a.riderPose=value;
c.twoWheelWorld=rides.createTwoWheelWorld({scene:new THREE.Scene(),obstacles:c.obstacles,groundHeight:c.groundHeight});
run('hide();document.querySelector("#intro").classList.remove("show");stage="parent";driving=null;seatedAt=null;');
for(const kind of ['bicycle','motorcycle']){c.testRide=c.twoWheelWorld.vehicles.find(b=>b.userData.twoWheeler.kind===kind);c.twoWheelWorld.unpark(c.testRide);c.testRide.position.set(5,0,kind==='bicycle'?30:80);c.testRide.rotation.y=0;c.twoWheelWorld.park(c.testRide);run('player.position.copy(testRide.position);findNear();');assert.equal(run('near.kind'),'ride');run('vehicleAction()');assert.equal(run('riding'),c.testRide);assert.equal(run('player.visible'),true);assert.ok(run('player.riderPose'));assert.equal(c.testRide.userData.obstacle,null);run('keys.KeyW=true;for(let i=0;i<60;i++)updateMove(1/60);keys.KeyW=false;');assert.ok(run('rideState.speed')>0);const h=run('rideState.heading');run('keys.KeyA=true;updateMove(.1);keys.KeyA=false;');assert.ok(run('rideState.heading')>h,'A follows the camera-left axis, matching cars and walking');run('dismountRide()');assert.equal(run('riding'),c.testRide,'Cannot dismount while moving');run('keys.KeyS=true;for(let i=0;i<300;i++)updateMove(1/60);keys.KeyS=false;saveGame();');assert.equal(run('rideState.speed'),0);const z=run('riding.position.z');run('restoreGame()');assert.equal(run('riding'),c.testRide);assert.equal(run('riding.position.z'),z);assert.equal(run('player.visible'),true);run('dismountRide()');assert.equal(run('riding'),null);assert.equal(run('player.riderPose'),null);assert.ok(c.testRide.userData.obstacle);}
console.log('Riding flow passed: keyboard mounting, visible rider, acceleration, left steering, stopped-only dismount, saved active ride and parked obstacles.');
c.visualKit.pbr={setWetness(value){c.appliedWetness=value}};const priorCash=run('cash'),priorSaved=run('saved');run('openGraphics()');assert.ok(doc.querySelector('#panel').innerHTML.includes('Cinematic'));run('chooseRoadCondition(1)');assert.equal(c.graphics.wetness,1);assert.equal(JSON.parse(storage.get('mapleStreetGraphicsV1')).wetness,1);run('chooseGraphics("smooth")');assert.equal(c.graphics.quality,'smooth');assert.equal(run('cash'),priorCash);assert.equal(run('saved'),priorSaved);run('chooseRoadCondition(0);hide()');
console.log('Picture controls passed: quality modes, persisted road conditions and unchanged wallet/savings.');
run('hide();driving=null;riding=null;seatedAt=null;courier=freshCourier();cash=7;saved=5;sideJobEarned=0;marketDay=1;stage="parent";player.position.set(-83,0,-22)');c.openCourierJobs();assert.ok(doc.querySelector('#panel').innerHTML.includes('The morning pastry run'));c.takeCourierJob('bakery-cafe');assert.equal(run('courier.active.phase'),'pickup');assert.equal(run('navigationTarget.id'),'courier:bakery-cafe:pickup');const beforePay=run('cash');run('performCourierHandoff()');assert.equal(run('courier.active.phase'),'pickup','Remote pickup refused');run('player.position.set(-42,0,-78);findNear()');assert.equal(run('near.kind'),'courier');run('interactNow()');assert.equal(run('courier.active.phase'),'delivery');assert.equal(run('cash'),beforePay);run('saveGame();courier=freshCourier();navigationTarget=null;restoreGame()');assert.equal(run('courier.active.phase'),'delivery');assert.equal(run('navigationTarget.id'),'courier:bakery-cafe:delivery');run('hide();player.position.set(-30,0,-25);driving=garageCar;performCourierHandoff()');assert.equal(run('cash'),beforePay,'Cannot hand over from a vehicle');run('driving=null;findNear();interactNow()');assert.equal(run('cash'),beforePay+1.25);assert.equal(run('saved'),5);assert.equal(run('courier.receipts.length'),1);assert.equal(run('sideJobEarned'),1.25);run('performCourierHandoff();saveGame();restoreGame();hide();performCourierHandoff()');assert.equal(run('cash'),beforePay+1.25,'Duplicate and reloaded handoffs do not pay again');c.takeCourierJob('bakery-cafe');assert.equal(run('courier.active'),null);run('hide();marketDay=2');c.takeCourierJob('bakery-cafe');assert.equal(run('courier.active.day'),2);c.cancelCurrentCourier();assert.equal(run('courier.active'),null);assert.equal(run('cash'),beforePay+1.25);c.setCityDestination('clothes');run('saveGame();navigationTarget=null;restoreGame()');assert.equal(run('navigationTarget'),run('destinations.clothes'));assert.equal(run('navigationTarget.parking.x'),55);c.closeGamePanel();
console.log('Courier integration passed: real E interactions, remote/vehicle refusal, collection, saved active route/parcel, exact wallet pay, protected savings, receipts, duplicate rejection, new-day availability and cancellation.');

if(process.env.NAVIGATION_QA_DIR){const css=html.split('<style>')[1].split('</style>')[0],wrap=content=>'<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body style="background:#152b2b"><div class="backdrop show" id="modal"><div class="panel" id="panel">'+content+'</div></div></body></html>';c.setCityDestination('beach');c.openWorldMap();await writeFile(process.env.NAVIGATION_QA_DIR+'/map.html',wrap(doc.querySelector('#panel').innerHTML));run('courier=freshCourier();hide()');c.takeCourierJob('coastal-bakery');c.openCourierJobs();await writeFile(process.env.NAVIGATION_QA_DIR+'/jobs.html',wrap(doc.querySelector('#panel').innerHTML));}

c.openSound();assert.match(elements.get('#panel').innerHTML,/Master volume/);c.setCityVolume('master','25');assert.equal(c.cityAudio.settings.master,.25);c.toggleCitySound();assert.equal(c.cityAudio.settings.muted,true);assert.match(elements.get('#panel').innerHTML,/Unmute sound/);

// The compact HUD keeps the complete city features in a single reachable menu.
run('stage="parent";cash=4.5;saved=2;objectiveSet("Meet Mom by the front door","Walk up to Mom and interact.");moneySet()');c.openCityMenu();assert.match(doc.querySelector('#panel').innerHTML,/World map/);assert.match(doc.querySelector('#panel').innerHTML,/Time & traffic/);assert.match(doc.querySelector('#panel').innerHTML,/Story journal/);assert.ok(doc.querySelector('#panel').innerHTML.includes('$4.50'));assert(doc.body.classList.contains('panel-open'));c.toggleFocusView();assert(doc.body.classList.contains('focus-view'));assert.equal(JSON.parse(storage.get('mapleStreetHudV1')).focus,true);c.closeGamePanel();assert(!doc.body.classList.contains('panel-open'));assert(doc.body.classList.contains('focus-view'),'Closing the menu retains the chosen focus view');assert.equal(run('cash'),4.5);assert.equal(run('saved'),2);run('objectiveSet("<img src=x>","A & B")');c.openCityMenu();assert.match(doc.querySelector('#panel').innerHTML,/&lt;img src=x&gt;/);assert.match(doc.querySelector('#panel').innerHTML,/A &amp; B/);c.toggleFocusView();assert(!doc.body.classList.contains('focus-view'));c.closeGamePanel();
console.log('Compact HUD passed: consolidated features, full objective details, safe text, persistent Focus view, unchanged money and panel visibility recovery.');
c.openCameraSettings();assert.match(doc.querySelector('#panel').innerHTML,/Keep the city in sight/);c.chooseCamera('motion','cinematic');assert.equal(c.cameraPreferences.motion,'cinematic');c.chooseCamera('distance','wide');assert.equal(JSON.parse(storage.get('mapleStreetCameraV1')).distance,'wide');const cameraCash=run('cash');c.chooseCamera('motion','unknown');assert.equal(c.cameraPreferences.motion,'steady');assert.equal(run('cash'),cameraCash);c.closeGamePanel();
c.openTrafficSettings();assert.match(doc.querySelector('#panel').innerHTML,/Preview rush hour/);c.chooseTraffic('busy');assert.equal(c.trafficPreferences.mode,'busy');c.toggleTrafficHorns();assert.equal(c.trafficPreferences.horns,false);assert.equal(JSON.parse(storage.get('mapleStreetTrafficV1')).mode,'busy');assert.equal(JSON.parse(storage.get('mapleStreetTrafficV1')).horns,false);c.chooseTraffic('invalid');assert.equal(c.trafficPreferences.mode,'busy');c.closeGamePanel();
run('stage="parent";cash=4.5;saved=2;saveGame()');const beforeBackup=storage.get('mapleStreetChapter1'),portable=c.exportSave(beforeBackup);run('cash=9;saveGame()');c.openSaveBackups();assert.match(doc.querySelector('#panel').innerHTML,/Recent checkpoint/);assert.equal(c.previewCitySave(portable),true);assert.match(doc.querySelector('#panel').innerHTML,/Restore this story/);assert.equal(run('cash'),9,'Preview does not replace active progress');assert.equal(JSON.parse(storage.get('mapleStreetChapter1')).cash,9);c.openSaveBackups();c.confirmCityRestore();assert.equal(JSON.parse(storage.get('mapleStreetChapter1')).cash,9,'Cancel invalidates the pending import');assert.equal(c.previewCitySave('broken'),false);assert.equal(JSON.parse(storage.get('mapleStreetChapter1')).cash,9);c.previewCitySave(portable);c.reloaded=false;c.confirmCityRestore();assert.equal(JSON.parse(storage.get('mapleStreetChapter1')).cash,4.5);assert.equal(JSON.parse(storage.get('mapleStreetRecoveryV1')).cash,9);assert.equal(c.reloaded,true);assert.equal(run('cash'),9,'Restoring reloads before applying the new world state');

// Returning from another app uses the shared modal and preserves existing work.
run('progressWritesSuppressed=false;hide();document.querySelector("#intro").classList.remove("show");stage="parent";showReturnPause()');
assert.match(doc.querySelector('#panel').innerHTML,/Welcome back/);assert(doc.body.classList.contains('panel-open'));
c.closeGamePanel();assert.equal(run('gameplayBlocked()'),false);
c.openPlanner();const existingPanel=doc.querySelector('#panel').innerHTML;run('showReturnPause()');assert.equal(doc.querySelector('#panel').innerHTML,existingPanel,'Returning preserves an open transaction/menu');c.closeGamePanel();
run('stage="goal";showReturnPause()');assert.equal(doc.querySelector('#modal').classList.contains('show'),false,'Welcome screen is not replaced by pause UI');
// Pagehide/periodic autosave after an intentional restore must not resurrect the old world.
run('stage="parent";progressWritesSuppressed=false;cash=9');c.previewCitySave(portable);c.confirmCityRestore();run('saveGame()');assert.equal(JSON.parse(storage.get('mapleStreetChapter1')).cash,4.5,'Post-restore autosave cannot overwrite imported progress');
run('progressWritesSuppressed=false');c.newStory();run('saveGame()');assert.equal(storage.has('mapleStreetChapter1'),false,'Post-reset autosave cannot resurrect the previous story');
console.log('Resume modal, preserved transaction panels and import/reset unload protection pass');
// Real public on-foot jump/footing handlers; vehicles and seated/modal contexts retain their controls.
run('stage="parent";hide();driving=null;riding=null;seatedAt=null;player.position.set(0,0,0);Object.assign(playerVertical,createVerticalState(0,0,0))');assert.equal(run('jumpNow()'),true);run('updatePlayerFooting(.1)');assert(run('player.position.y')>.4);assert.equal(run('jumpNow()'),false);for(let i=0;i<60;i++)run('updatePlayerFooting(1/60)');assert.equal(run('playerVertical.grounded'),true);assert.equal(run('player.position.y'),0);run('driving=garageCar');assert.equal(run('jumpNow()'),false);run('driving=null;seatedAt={}');assert.equal(run('jumpNow()'),false);run('seatedAt=null');c.openCityMenu();assert.equal(run('jumpNow()'),false);c.closeGamePanel();
// Actual gameplay signal handler: only the mounted source may sound after audio unlock.
const savedAudio=c.cityAudio;let signals=[];c.cityAudio={unlock:async()=>true,vehicleSignal:kind=>{signals.push(kind);return true}};
run('hide();driving=null;riding=null');assert.equal(await run('soundVehicleSignal()'),false);run('driving=garageCar');assert.equal(await run('soundVehicleSignal()'),true);assert.deepEqual(signals,['car']);c.openCityMenu();assert.equal(await run('soundVehicleSignal()'),false);c.closeGamePanel();run('driving=null;riding=twoWheelWorld.vehicles.find(b=>b.userData.twoWheeler.kind==="bicycle")');assert.equal(await run('soundVehicleSignal()'),true);assert.equal(signals.at(-1),'bicycle');run('riding=twoWheelWorld.vehicles.find(b=>b.userData.twoWheeler.kind==="motorcycle")');assert.equal(await run('soundVehicleSignal()'),true);assert.equal(signals.at(-1),'motorcycle');
let completeUnlock;c.cityAudio.unlock=()=>new Promise(resolve=>completeUnlock=resolve);const pendingSignal=run('soundVehicleSignal()');run('riding=null');completeUnlock(true);assert.equal(await pendingSignal,false,'Unmounting during audio unlock cancels the stale sound');assert.equal(signals.length,3);c.cityAudio=savedAudio;
// Actual weather menu selects only known modes and preserves story finances.
run('driving=null;riding=null;hide()');const weatherCash=run('cash'),weatherSaved=run('saved');c.openWeather();assert.match(doc.querySelector('#panel').innerHTML,/Heavy rain/);assert(doc.querySelector('#panel').innerHTML.includes("chooseWeather('heavy')"));c.chooseWeather('heavy');assert.equal(c.weather.mode,'heavy');assert.equal(JSON.parse(storage.get(c.WEATHER_STORAGE)).mode,'heavy');c.toggleRainStreaks();assert.equal(c.weather.streaks,false);c.chooseWeather('unknown');assert.equal(c.weather.mode,'heavy');run('updateCityWeather(.1)');assert.equal(c.weather.wetness,0,'Weather freezes in menus');c.closeGamePanel();for(let i=0;i<600;i++)run('updateCityWeather(.1)');assert(c.graphics.wetness>.9);c.chooseWeather('clear');c.closeGamePanel();const beforeDry=c.weather.wetness;for(let i=0;i<100;i++)run('updateCityWeather(.1)');assert(c.weather.wetness<beforeDry);c.chooseRoadCondition(1);assert.equal(c.weather.mode,'manual');assert.equal(c.weather.wetness,1);assert.equal(c.graphics.wetness,1);assert.equal(run('cash'),weatherCash);assert.equal(run('saved'),weatherSaved);

c.openSound();assert.match(doc.querySelector('#panel').innerHTML,/Emergency sirens: on/);c.toggleCitySirens();assert.equal(c.cityAudio.settings.sirens,false);assert.match(doc.querySelector('#panel').innerHTML,/Emergency sirens: off/);c.toggleCitySirens();assert.equal(c.cityAudio.settings.sirens,true);c.closeGamePanel();
// Actual homecoming hooks connect the optional guide to physical interactions.
run('progressWritesSuppressed=false;stage="done";marketDay=9;business=0;cash=12;saved=3;housingChoice="owner";housingLoanBalance=2;homeLife=restoreHomeLife(null,{choice:"owner",day:9});carLife=freshCarOwnership();driving=null;riding=null;seatedAt=null;player.position.set(0,0,0)');
const homeWallet=run('cash'),homeSavings=run('saved');
c.startSettling();assert.equal(run('homeLife.settling'),'arrive');assert.equal(run('navigationTarget===destinations.modelHome'),true);
run("updateSettling('wardrobe')");assert.equal(run('homeLife.settling'),'arrive','A remote interaction cannot skip arrival');
run('player.position.set(MODEL_HOME.x+2.68,MODEL_HOME.ground,MODEL_HOME.z+3.7);updateSettling()');assert.equal(run('homeLife.settling'),'wardrobe');assert.equal(run('navigationTarget'),null,'Arrival clears only the home route');
c.pauseSettling();assert.equal(run('homeLife.settling'),'wardrobe');assert.equal(run('homeLife.settlingPaused'),true);run("updateSettling('wardrobe')");assert.equal(run('homeLife.settling'),'wardrobe','Paused guidance cannot advance');
run('saveGame();homeLife=freshHomeLife();restoreGame()');assert.equal(run('homeLife.settling'),'wardrobe');assert.equal(run('homeLife.settlingPaused'),true);c.startSettling();assert.equal(run('homeLife.settlingPaused'),false);
const bedroom={x:houseRules.MODEL_HOME.x-1.65,z:houseRules.MODEL_HOME.z+4.1,y:houseRules.MODEL_HOME.upper};
const bedSeat={id:'bed1',type:'bed',x:bedroom.x-.8,z:bedroom.z,floor:bedroom.y,height:.64,heading:0,rest:true,stand:{x:bedroom.x,z:bedroom.z}};
c.landmarkHome={serialize:()=>null,restore:()=>null,act:(id,p)=>Math.hypot(p.x-bedroom.x,p.z-bedroom.z)<2&&p.y>3?{ok:true,...(id==='wardrobe'?{wardrobe:true}:{bed:true,seat:bedSeat})}:{ok:false}};
c.useHouseObject('wardrobe');assert.equal(run('homeLife.settling'),'wardrobe','The ground-floor player cannot use the upstairs wardrobe remotely');
run('player.position.set('+bedroom.x+','+bedroom.y+','+bedroom.z+')');c.useHouseObject('wardrobe');assert.equal(run('homeLife.settling'),'rest');c.closeGamePanel();
c.restInHouse('bed1');assert.equal(run('seatedAt===null'),false);assert.equal(run('homeLife.settling'),'review');run('standFromSeat()');assert.equal(run('seatedAt'),null);
// Already reviewing earlier today must not make the last guidance step impossible.
run('homeLife.reviewedDay=marketDay');const countBefore=run('decisionLog.length');c.finishHomeReview();assert.equal(run('homeLife.settling'),'done');assert.equal(run('decisionLog.length'),countBefore);c.finishHomeReview();assert.equal(run('cash'),homeWallet);assert.equal(run('saved'),homeSavings);
run('saveGame();homeLife=freshHomeLife();restoreGame()');assert.equal(run('homeLife.settling'),'done');delete c.landmarkHome;
console.log('Homecoming passed: actual route/arrival/wardrobe/bed/review hooks, paused saves, same-day review completion, no remote or out-of-order progress and unchanged money.');
let doorUses=0,doorOpen=false;
c.residentialCommunity={nearestDoor:p=>({id:'maple-grove-2:front',x:p.x,z:p.z+1,y:.3,radius:3.2,title:(doorOpen?'Close':'Open')+' front door · 103 Maple Grove Lane',actionLabel:doorOpen?'Close door':'Open door'}),actDoor:id=>{assert.equal(id,'maple-grove-2:front');doorUses++;doorOpen=!doorOpen;return {ok:true,message:'Door opened.'};}};
run('hide();driving=null;riding=null;seatedAt=null;stage="parent";player.position.set(-237,.3,-107);findNear()');assert.equal(run('near.kind'),'communityDoor');assert.match(doc.querySelector('#promptText').textContent,/Tap Open door/);
run('interactNow()');assert.equal(doorUses,1);assert.match(doc.querySelector('#promptText').textContent,/Tap Close door/);assert.equal(run('near.actionLabel'),'Close door');delete c.residentialCommunity;
assert.ok(!html.includes('.touch-mode .hud .prompt{display:none!important}'),'Mobile contextual interaction guidance remains visible');
console.log('House door UI passed: actual proximity discovery, addressed mobile guidance, interaction dispatch, and open/close labels.');
// Exercise the real furnished scene through the shipped prompt and modal handlers.
const {createLandmarkHouse}=await import('../assets/landmark-house.js');
const drawing=new Proxy({},{get:()=>()=>{}});globalThis.document={createElement:()=>({getContext:()=>drawing})};
const houseScene=new THREE.Scene(),houseKit=Object.fromEntries(['wood','brick','siding','roofing','masonry'].map(key=>[key,color=>new THREE.MeshStandardMaterial({color})]));
const actualHome=createLandmarkHouse({scene:houseScene,visualKit:houseKit,obstacles:[],groundSurfaces:[]});c.landmarkHome=actualHome;
const houseSoundEvents=[],originalHouseEffect=c.cityAudio.householdEffect;c.cityAudio.householdEffect=(id,state)=>{houseSoundEvents.push(id);return originalHouseEffect(id,state);};
actualHome.restore({...actualHome.state,front:true,bedroom1:true,bedroom2:true,bathroom:true});
const bedApproach=actualHome.actions.find(a=>a.id==='bed1'),houseCash=run('cash'),houseSaved=run('saved');
run('hide();driving=null;riding=null;seatedAt=null;player.position.set('+bedApproach.x+','+bedApproach.y+','+bedApproach.z+');findNear()');
assert.equal(run('near.actionLabel'),'Choose object');assert.match(doc.querySelector('#promptText').textContent,/2 objects nearby.*Tap Choose object/);
run('interactNow()');assert.match(doc.querySelector('#panel').innerHTML,/Main bed/);assert.match(doc.querySelector('#panel').innerHTML,/Bedroom curtains/);assert.ok(run('gameplayBlocked()'),'Object chooser pauses normal gameplay');
c.chooseHouseObject('curtains');assert.equal(actualHome.state.curtains,false);assert.match(doc.querySelector('#panel').innerHTML,/Closed · Open/);
assert.deepEqual(houseSoundEvents,['curtains'],'Successful chooser action requests its actual household sound');
assert.equal(JSON.parse(storage.get('mapleStreetChapter1')).house.curtains,false,'Chooser changes use normal story saves');
c.chooseHouseObject('tv');assert.equal(actualHome.state.tv,false,'A stale or remote choice cannot act');assert.equal(houseSoundEvents.length,1,'Rejected actions are silent');
c.chooseHouseObject('bed1');assert.match(doc.querySelector('#panel').innerHTML,/A quiet place to rest/);assert.equal(houseSoundEvents.length,1,'Opening the bed menu is silent');c.restInHouse('bed1');assert.equal(houseSoundEvents.at(-1),'rest');assert.ok(run('seatedAt'));assert.equal(run('gameplayBlocked()'),false,'Resting closes the chooser');run('standFromSeat()');
const chairApproach=actualHome.actions.find(a=>a.id==='desk-chair');run('player.position.set('+chairApproach.x+','+chairApproach.y+','+chairApproach.z+')');c.openNearbyHouseObjects();c.chooseHouseObject('desk-chair');assert.ok(run('seatedAt'));assert.equal(run('gameplayBlocked()'),false,'Sitting from the chooser releases the modal');run('standFromSeat()');
assert.equal(houseSoundEvents.at(-1),'seat');
run('player.position.set('+houseRules.MODEL_HOME.entry.x+',.3,'+houseRules.MODEL_HOME.entry.z+');hide();findNear();interactNow()');assert.equal(doc.querySelector('#modal').classList.contains('show'),false,'Front doors remain direct interactions');
assert.equal(run('cash'),houseCash);assert.equal(run('saved'),houseSaved);
c.openHouseGuide(1);assert.match(doc.querySelector('#panel').innerHTML,/Upstairs plan of 101 Maple Grove Lane/);assert.match(doc.querySelector('#panel').innerHTML,/Wardrobe/);
c.findHouseObject('wardrobe');assert.equal(run('houseGuide.targetId'),'wardrobe');assert.equal(doc.querySelector('#modal').classList.contains('show'),false);assert.equal(JSON.parse(storage.get('mapleStreetChapter1')).houseGuide.targetId,'wardrobe');
run('driving=garageCar');c.findHouseObject('bed2');assert.equal(run('houseGuide.targetId'),'wardrobe','Mounted selection cannot replace an indoor target');run('driving=null');
assert.match(run('houseGuideCue(landmarkHome,houseGuide,player.position).message'),/Enter 101 Maple Grove Lane/);
run('player.position.set('+(houseRules.MODEL_HOME.x+2.65)+',.3,'+(houseRules.MODEL_HOME.z+3.6)+')');assert.match(run('houseGuideCue(landmarkHome,houseGuide,player.position).message'),/Upstairs.*stairs/);
c.findHouseObject('unknown');assert.equal(run('houseGuide.targetId'),'wardrobe');c.useHouseObject('wardrobe');assert.equal(run('houseGuide.targetId'),'wardrobe','Remote use cannot complete house guidance');
run('houseGuide={targetId:null};restoreGame()');assert.equal(run('houseGuide.targetId'),'wardrobe','Selected house object survives restore');c.closeGamePanel();
const actualWardrobe=actualHome.actions.find(a=>a.id==='wardrobe');run('player.position.set('+actualWardrobe.x+','+actualWardrobe.y+','+actualWardrobe.z+')');c.useHouseObject('wardrobe');assert.equal(run('houseGuide.targetId'),null,'Successful real interaction completes selected guidance');
assert.ok(run('wardrobePreview!==null'),'The upstairs wardrobe opens a live view');
c.closeGamePanel();
const wardrobeBefore=run('serializeGame()');
run('player.position.set(43,0,35.2);cash=50;wardrobe=freshWardrobe();syncWardrobeFlags();shoppingBasket=[];findNear();');
assert.match(run('near.name'),/Browse Bags/);
run('interactNow()');assert.equal(run('clothesTab'),'backpack');
c.toggleBasket('backpack-olive');
c.changeClothesTab('top');c.previewClothing('shirt-stripe');
assert.equal(run('player.appearance.topPattern'),1);
assert.equal(run('player.appearance.wardrobe.backpack'),true);
c.toggleBasket('shirt-stripe');
c.toggleBasket('shirt-sage');
assert.equal(run('player.appearance.topPattern'),0);
c.toggleBasket('shirt-sage');
assert.equal(run('player.appearance.topPattern'),1,'Removing a second shirt reveals the earlier choice');
c.closeGamePanel();
assert.equal(run('player.appearance.wardrobe.backpack'),false);
assert.equal(run('player.appearance.topPattern'),0);
assert.equal(run('cash'),50);assert.equal(run('wardrobe.receipts.length'),0);
run('player.position.set(45,0,23.6);findNear()');
assert.match(run('near.name'),/Review basket/);run('interactNow()');
assert.equal(run('player.appearance.topPattern'),1);
assert.equal(run('player.appearance.wardrobe.backpack'),true);
c.clearBasket();c.closeGamePanel();
run('player.position.set(42,0,44);cash=50;wardrobe=freshWardrobe();syncWardrobeFlags();shoppingBasket=[]');
c.openClothingShop();
for(const id of ['shirt-stripe','pants-sand','shoes-white','hat-rose','backpack-olive'])c.toggleBasket(id);
c.checkoutBasket(true);
const purchaseBalance=run('cash');
assert.ok(purchaseBalance<50);
c.closeGamePanel();
run('player.position.set('+actualWardrobe.x+','+actualWardrobe.y+','+actualWardrobe.z+')');
c.useHouseObject('wardrobe');
c.resetOutfit();
for(const id of ['shirt-stripe','pants-sand','shoes-white','hat-rose','backpack-olive'])c.equipClothes(id);
assert.equal(run('wardrobePreview.angle'),Math.PI);
c.equipClothes('none-hat');
assert.equal(run('player.appearance.wardrobe.hat'),false);
c.previewClothing('hat-navy');
assert.equal(run('player.appearance.wardrobe.hat'),true);
c.closeGamePanel();
assert.equal(run('player.appearance.wardrobe.hat'),false);
const wornLook=run('JSON.stringify(wardrobeAppearance(wardrobe))');
run('wardrobe=freshWardrobe();setAvatarAppearance();restoreGame()');
assert.equal(run('JSON.stringify(wardrobeAppearance(wardrobe))'),wornLook);
assert.equal(run('player.appearance.topPattern'),1);
assert.equal(run('player.appearance.wardrobe.backpack'),true);
assert.equal(run('player.appearance.wardrobe.hat'),false);
assert.equal(run('cash'),purchaseBalance);
assert.equal(run('wardrobe.receipts.length'),1);
// Try the new collection on the shop floor, then change back at home.
run('player.position.set(38.1,0,27);cash=100;shoppingBasket=[];findNear()');
assert.match(run('near.name'),/Browse Dresses/);
run('interactNow()');
assert.equal(run('clothesTab'),'dress');
c.toggleBasket('skirt-rose');
c.toggleBasket('gown-emerald');
c.toggleBasket('heels-cherry');
assert.match(doc.querySelector('#panel').innerHTML,/Rose tiered skirt · For later/);
assert.equal(run('player.appearance.garment.id'),'gown-emerald');
assert.equal(run('player.appearance.heel'),'strap');
assert.match(doc.querySelector('#panel').innerHTML,/Walk &amp; turn/);
c.walkClothingPreview({setAttribute(){}});
run('wardrobePreview.yaw=0;wardrobePreview.gesture.turn=1.7');
c.changeClothesTab('skirt');
assert.ok(Math.abs(run('wardrobePreview.yaw')+1.7)<1e-6,'Switch from the current side of the gown');
c.previewClothing('skirt-pleat');
assert.doesNotMatch(doc.querySelector('#panel').innerHTML,/walkPreview/);
assert.equal(run('player.appearance.garment.id'),'skirt-pleat');
assert.equal(run('wardrobe.equipped.dress'),undefined);
c.closeGamePanel();
assert.equal(run('player.appearance.garment'),null);
assert.equal(run('player.appearance.heel'),null);
c.openClothingShop();c.checkoutBasket(true);c.closeGamePanel();
const dressedBalance=run('cash');
run('wardrobe=freshWardrobe();setAvatarAppearance();restoreGame()');
assert.equal(run('player.appearance.garment.id'),'gown-emerald');
assert.equal(run('player.appearance.heel'),'strap');
run('player.position.set('+actualWardrobe.x+','+actualWardrobe.y+','+actualWardrobe.z+')');
c.useHouseObject('wardrobe');c.changeClothesTab('skirt');
assert.match(doc.querySelector('#panel').innerHTML,/Wear Rose tiered skirt/);
assert.match(doc.querySelector('#panel').innerHTML,/Walk &amp; turn/,'The saved gown can be previewed at home');
c.equipClothes('skirt-rose');
assert.equal(run('clothesTab'),'skirt');
assert.equal(run('player.appearance.topPattern'),1);
c.equipClothes('gown-emerald');c.equipClothes('shirt-stripe');
assert.equal(run('player.appearance.garment.id'),'skirt-rose');
c.equipClothes('shoes-white');c.closeGamePanel();
run('wardrobe=freshWardrobe();setAvatarAppearance();restoreGame()');
assert.equal(run('player.appearance.heel'),null);
assert.equal(run('player.appearance.garment.id'),'skirt-rose');
assert.equal(run('cash'),dressedBalance);
storage.set('mapleStreetChapter1',wardrobeBefore);run('restoreGame()');
c.findHouseObject('bed2');c.clearHouseGuide();assert.equal(run('houseGuide.targetId'),null);assert.match(doc.querySelector('#panel').innerHTML,/Make yourself at home/);c.closeGamePanel();
const soundCount=houseSoundEvents.length;run('player.position.set(0,0,0)');c.useHouseObject('tap');assert.equal(houseSoundEvents.length,soundCount,'Remote use never requests sound');
actualHome.restore({...actualHome.state,front:false});run('player.position.set('+houseRules.MODEL_HOME.entry.x+',.3,'+houseRules.MODEL_HOME.entry.z+')');c.useHouseObject('front');assert.equal(houseSoundEvents.at(-1),'front','Successful physical doors request hinge/latch feedback');
c.toggleHouseholdSound();assert.equal(c.cityAudio.settings.household,false);assert.match(doc.querySelector('#panel').innerHTML,/Household sounds: off/);c.toggleHouseholdSound();assert.equal(c.cityAudio.settings.household,true);c.closeGamePanel();
assert.equal(run('cash'),houseCash);assert.equal(run('saved'),houseSaved);c.cityAudio.householdEffect=originalHouseEffect;delete c.landmarkHome;delete globalThis.document;
console.log('Household sound dispatch passes: successful objects/doors/seats, silent menus/remote refusal and settings toggle without money changes.');
console.log('House map UI passes: actual floor plans, target selection, save/restore, invalid/remote refusal, completion, cancellation and unchanged money.');
console.log('Furnished-object UI passed: overlapping choices, current states, actual execution/save, remote refusal, pause, seating/bed transitions, direct doors and unchanged money.');
const directoryWallet=run('cash'),directorySavings=run('saved');
c.openNeighborhoodAddresses();assert.ok(doc.querySelector('#panel').innerHTML.includes('Maple Grove')||run('modal.innerHTML').includes('Maple Grove'));
for(const address of communityAddresses.COMMUNITY_ADDRESSES){c.setCityDestination(address.id);assert.equal(run('navigationTarget.name'),address.address);assert.equal(JSON.parse(run('serializeGame()')).navigation.targetId,address.id);}
run('saveGame();applyNavigationTarget(null);restoreGame()');assert.equal(run('navigationTarget.name'),communityAddresses.COMMUNITY_ADDRESSES.at(-1).address);assert.equal(run('cash'),directoryWallet);assert.equal(run('saved'),directorySavings);
console.log('Directory handlers preserve all 27 addressed route choices through save/restore without changing wallet or savings.');
run('houseGuide={targetId:"tv"};goal=0;stage="goal"');doc.querySelector('#begin').onclick();assert.equal(run('houseGuide.targetId'),null,'A fresh story clears old house guidance');

// Tier-scaled story money. The same public handlers run with an 11-year-old's
// Planner money: bigger amounts, payday with taxes, loans with interest and bills.
run('hide();driving=null;riding=null;seatedAt=null;goal=0;stage="goal"');doc.querySelector('#childAge').value='11';doc.querySelector('#begin').onclick();
assert.equal(run('learning.tier'),'planner');assert.equal(run('economyTier()'),'planner');assert.equal(run('openingCash'),500);assert.equal(run('sellPrice'),100);
c.walletQuiz(true);assert.equal(run('cash'),500,'Mom gives a Planner $500');
run('stage="maya";businessType=0');c.prepPanel();let tierPanel=doc.querySelector('#panel').innerHTML;
assert.ok(tierPanel.includes('$300.00')&&tierPanel.includes('3 sales at $100 each')&&tierPanel.includes('$1.25')===false,'Supply plans use Planner prices');
c.buyKit(false,true);assert.equal(run('cash'),200);assert.equal(run('sellPrice'),100);
assert.deepEqual(run('changeDenominations.map(d=>d.value)'),[100,500,1000,2000,5000,10000],'The change tray holds bills');
const plannerPay=run('currentCustomer().payment');assert.ok(plannerPay>100&&plannerPay%25===0,'Customers pay in Planner-sized steps');
run('stage="done";marketDay=1;business=0;moneyPlan=freshMoneyPlan();cash=250');run('launchNextBusinessDay(0,true)');assert.equal(run('cash'),50,'Restocking costs $200');assert.equal(run('marketDay'),2);assert.equal(run('sellPrice'),100);
// Housing: rent and a loan-backed purchase
run('stage="done";marketDay=2;cash=2000;housingChoice="none";homeLife=freshHomeLife();housingLoanBalance=0;moneyPlan=freshMoneyPlan()');
run('housingPanel()');tierPanel=doc.querySelector('#panel').innerHTML;assert.ok(tierPanel.includes('$300.00')&&tierPanel.includes('$25,000.00')&&tierPanel.includes('interest'),'Planner housing shows rent, price and interest');
c.buyHome(true);assert.equal(run('cash'),1000);assert.equal(run('housingLoanBalance'),24000);c.payHomeInstallment(true);assert.equal(run('cash'),500);assert.equal(run('housingLoanBalance'),23500);
// A week passes: savings interest, home loan interest and the first monthly bills
run('saved=1000;marketDay=8;moneyLife={...moneyLife,lastWeek:0}');const week=run('runMoneyWeek()');
assert.match(week,/interest to your savings/);assert.equal(run('saved'),1010);assert.equal(run('housingLoanBalance'),23617.5);assert.deepEqual(run('moneyLife.bills.map(b=>b.id)'),['phone','utilities']);
assert.equal(run('runMoneyWeek()'),'','A week is only processed once');
c.openPlanner();tierPanel=doc.querySelector('#panel').innerHTML;assert.ok(tierPanel.includes('This week’s money')&&tierPanel.includes('Bills to pay · $200.00'));
c.payBillAt(0,true);assert.equal(run('cash'),450);assert.equal(run('moneyLife.bills.length'),1);
// Courier pay waits for payday and has tax withheld
run('hide();courier=freshCourier();stage="parent";player.position.set(-83,0,-22)');c.takeCourierJob('bakery-cafe');run('player.position.set(-42,0,-78);findNear()');run('interactNow()');
const beforeDelivery=run('cash');run('hide();player.position.set(-30,0,-25);driving=null;findNear();interactNow()');
assert.equal(run('cash'),beforeDelivery,'Planner delivery pay waits for payday');assert.equal(run('pendingPay(moneyLife)'),2500);
run('marketDay=15');run('runMoneyWeek()');assert.equal(run('cash'),beforeDelivery+22.5,'Paycheck: $25 earned, $2.50 tax, $22.50 take-home');assert.equal(run('moneyLife.payroll.stubs.at(-1).tax'),250);
// A financed car with interest-bearing payments
run('stage="done";marketDay=15;cash=5000;carLife=freshCarOwnership();moneyPlan=freshMoneyPlan();player.position.set(-90,0,105)');c.openGarage();
assert.ok(doc.querySelector('#panel').innerHTML.includes('$4,000.00'),'Planner car prices');c.quoteCar('used');assert.match(doc.querySelector('#panel').innerHTML,/borrow/);
c.purchaseCar('used',true,true);assert.equal(run('cash'),4200);assert.equal(run('moneyLife.carLoan.balance'),320000);
c.payCarLoanAmount(40000,true);assert.equal(run('moneyLife.carLoan.balance'),280000);assert.equal(run('cash'),3800);
// A parent moves the story to Sprout: every amount converts and progress carries over
run('saved=1010;housingLoanBalance=23617.5');doc.querySelector('#parentTier').value='sprout';doc.querySelector('#parentAge').value='';doc.querySelector('#parentResetSkill').value='';doc.querySelector('#parentNewPin').value='';
await c.saveParentSettings();
assert.equal(run('economyTier()'),'sprout');assert.equal(run('cash'),38);assert.equal(run('saved'),10.1);assert.equal(run('housingLoanBalance'),9.45);assert.equal(run('moneyLife.carLoan.balance'),280);assert.equal(run('sellPrice'),1);
assert.deepEqual(run('changeDenominations.map(d=>d.value)').slice(0,3),[1,5,10]);
assert.equal(JSON.parse(run('serializeGame()')).economy.tier,'sprout');
// Saves from before tier money were Sprout amounts; they convert to the child's tier on load
run('saveGame();const s=JSON.parse(localStorage.getItem(SAVE_KEY));delete s.economy;s.cash=5;s.saved=2;s.learning.tier="builder";localStorage.setItem(SAVE_KEY,JSON.stringify(s));restoreGame()');
assert.equal(run('economyTier()'),'builder');assert.equal(run('cash'),50);assert.equal(run('saved'),20);
console.log('Tier money passed: Planner wallet, supplies, change tray, restock, rent/buy loan, weekly interest and bills, payday tax, financed car, parent conversion and legacy save migration.');
// Builder: bigger numbers plus weekly savings interest; no payday, taxes, loans or bills.
run('hide();driving=null;riding=null;seatedAt=null;goal=0;stage="goal"');doc.querySelector('#childAge').value='8';doc.querySelector('#begin').onclick();
assert.equal(run('economyTier()'),'builder');c.walletQuiz(true);assert.equal(run('cash'),50);
run('stage="done";marketDay=1;business=0;moneyPlan=freshMoneyPlan();cash=25');run('launchNextBusinessDay(0,true)');assert.equal(run('cash'),5,'Builder restock costs $20');
run('saved=100;housingLoanBalance=0;marketDay=8;moneyLife={...moneyLife,lastWeek:0}');assert.match(run('runMoneyWeek()'),/interest to your savings/);assert.equal(run('saved'),102);assert.equal(run('moneyLife.bills.length'),0);
run('hide();courier=freshCourier();stage="parent";player.position.set(-83,0,-22)');c.takeCourierJob('bakery-cafe');run('player.position.set(-42,0,-78);findNear()');run('interactNow()');
const builderCash=run('cash');run('hide();player.position.set(-30,0,-25);driving=null;findNear();interactNow()');assert.equal(run('cash'),builderCash+12.5,'Builder deliveries pay right away');
run('stage="done";marketDay=8;cash=100;carLife=freshCarOwnership();player.position.set(-90,0,105)');c.quoteCar('used');assert.doesNotMatch(doc.querySelector('#panel').innerHTML,/borrow the rest/);assert.match(doc.querySelector('#panel').innerHTML,/\$40\.00/);
console.log('Builder money passed: $50 start, $20 restock, weekly savings interest, immediate delivery pay and no car loans.');
// The shipped start handler reads the early, renderer-independent goal draft.
const priorStory=run('serializeGame()');storage.set('mapleStreetChapter1',priorStory);run('stage="goal"');doc.querySelector('#replaceStory').checked=false;doc.querySelector('#onboardingGoal').value='2';
doc.querySelector('#begin').onclick();assert.equal(run('stage'),'goal');assert.equal(storage.get('mapleStreetChapter1'),priorStory,'Unconfirmed replacement preserves the old story');
doc.querySelector('#replaceStory').checked=true;doc.querySelector('#onboardingGoal').value='-1';doc.querySelector('#begin').onclick();assert.equal(run('stage'),'goal','No goal cannot start');
doc.querySelector('#onboardingGoal').value='2';doc.querySelector('#parentPinSetup').value='abc';doc.querySelector('#begin').onclick();assert.equal(storage.get('mapleStreetChapter1'),priorStory);doc.querySelector('#parentPinSetup').value='';
const writeProgress=c.localStorage.setItem;c.localStorage.setItem=(key,value)=>{if(key===backups.RECOVERY_KEY)throw Error('quota');writeProgress(key,value);};doc.querySelector('#begin').onclick();assert.equal(run('stage'),'goal');assert.equal(storage.get('mapleStreetChapter1'),priorStory,'Failed recovery protection blocks replacement');c.localStorage.setItem=writeProgress;
doc.querySelector('#avatarName').value='New Player';doc.querySelector('#skinChoices .selected').dataset={value:'75452f'};doc.querySelector('#hairChoices .selected').dataset={value:'bun'};
doc.querySelector('#begin').onclick();assert.equal(run('goal'),2);assert.equal(run('stage'),'parent');assert.equal(run('avatarSkin'),0x75452f);assert.equal(run('avatarStyle'),'bun');assert.equal(JSON.parse(storage.get('mapleStreetChapter1')).goal,2);assert.equal(storage.get(backups.RECOVERY_KEY),priorStory,'An explicit new story keeps the prior story for recovery');
run('cash=123');doc.querySelector('#begin').onclick();assert.equal(run('cash'),123,'Duplicate start cannot reset active progress');
console.log('Onboarding start passes: chosen draft/appearance, no-goal and PIN refusal, explicit replacement, recovery-write failure, old-story preservation and duplicate-start rejection.');
// First steps reflect the real nearby selection, not a guessed radius.
run('stage="parent";driving=null;riding=null;seatedAt=null;mobileControls.enabled=false;player.position.set(-83,0,-22);findNear();updateFirstSteps(.25)');assert.equal(run('near.kind'),'parent');assert.equal(run('near.actionLabel'),'Talk to Mom');assert.match(doc.querySelector('#objective').textContent,/Press E · Talk to Mom/);
const guideMoney=[run('cash'),run('saved')],beforeGuide=run('serializeGame()');run('updateFirstSteps(0)');assert.equal(run('serializeGame()'),beforeGuide,'Guidance never writes progress or changes save shape');
run('mobileControls.enabled=true;updateFirstSteps(.25)');assert.equal(doc.querySelector('#objective').textContent,'Tap Talk to Mom');
run('near={kind:"communityDoor"};updateFirstSteps(.25)');assert.equal(doc.querySelector('#objective').textContent,'Meet Mom · nearby');assert.match(doc.querySelector('#objectiveSub').textContent,/Move clear/);
run('stage="maya";player.position.set(-83,0,-22);findNear();updateFirstSteps(.25)');assert.match(doc.querySelector('#objective').textContent,/Find Maya · 95 m east/);
run('player.position.set(10,0,-9);findNear();updateFirstSteps(.25)');assert.equal(run('near.kind'),'maya');assert.equal(run('near.actionLabel'),'Talk to Maya');assert.equal(doc.querySelector('#objective').textContent,'Tap Talk to Maya');
run('stage="customers";objectiveSet("Serve a customer","Business task");updateFirstSteps(.25)');assert.equal(doc.querySelector('#objective').textContent,'Serve a customer');assert.deepEqual([run('cash'),run('saved')],guideMoney);
assert.match(html,/findNear\(\);updateFirstSteps\(dt\);/,'The actual frame updates guidance after finding the nearby target');
console.log('First steps integration passes: real starting position, named touch actions, doorway precedence, Maya transition/readiness, pause, existing frame and unchanged money/save contracts.');

// The school dance, through the shipped prompts, panels, wallet and save.
{
 const html=()=>doc.querySelector('#panel').innerHTML,at=p=>run('player.position.set('+p.x+',0,'+p.z+');findNear();'),kind=()=>run('near?.kind'),guest=id=>c.partyHall.guests.find(g=>g.id===id);
 c.camera={far:1000,position:{clone:()=>null},quaternion:{clone:()=>null},updateProjectionMatrix(){}};run("stage='done';business=0;driving=null;riding=null;seatedAt=null;marketDay=3;cash=20;wardrobe=freshWardrobe();errand=freshErrand();");c.closeGamePanel();
 run('updateParty()');assert.equal(run('errand.party.invited'),false);
 run("wardrobe={...wardrobe,owned:[...wardrobe.owned,'gown-ice']};updateParty()");assert.equal(run('errand.party.invited'),true);assert.ok(html().includes('Maple Hall')&&html().includes('a gown is required'));
 c.setCityDestination('party');assert.equal(run('navigationTarget.name'),'Maple Hall');
 at(PARTY_HALL.door);assert.equal(kind(),'partyDoor');run('interactNow()');assert.ok(html().includes('Go to Thread & Sole'));assert.equal(run('errand.party.active'),null);c.closeGamePanel();
 run("wardrobe=wearClothing(wardrobe,'gown-ice').state;");at(PARTY_HALL.door);run('interactNow()');assert.equal(run('partyHall.contains(player.position)'),true);
 at(PARTY_HALL.photo);run('interactNow()');assert.equal(html().includes('Take the photo'),false,'the photo waits for the guests');
 const talk=(id,reply)=>{at(guest(id));assert.equal(run('near.talk'),id);run('interactNow()');assert.ok(html().includes('partyReply'));c.answerPartyTalk(id,reply);c.answerPartyTalk(id,'keep');c.closeGamePanel();};
 talk('clara','help');talk('ivy','walk');
 // Reload in the middle.
 run('saveGame()');const half=JSON.parse(storage.get(run('SAVE_KEY')));assert.deepEqual([half.x,half.z],[PARTY_HALL.door.x,PARTY_HALL.door.z],'saved at the door');assert.deepEqual(half.errand.party.active,{day:3,choices:{clara:'help',ivy:'walk'}});
 run("errand=freshErrand();cash=0");run('restoreGame()');c.closeGamePanel();assert.equal(run('cash'),20);assert.equal(run('partyHall.contains(player.position)'),false);
 at(PARTY_HALL.door);assert.equal(kind(),'partyDoor');run('interactNow()');talk('theo','choose');talk('bell','keep');
 // A gown is still needed for the picture.
 run("wardrobe=wearClothing(wardrobe,'starter-top').state;");at(PARTY_HALL.photo);assert.equal(kind(),'partyPhoto');run('interactNow()');assert.ok(html().includes('Open my wardrobe'));c.takePartyPhoto();assert.equal(run('cash'),20);
 run("wardrobe=wearClothing(wardrobe,'gown-ice').state;interactNow()");assert.ok(html().includes('Take the photo'));const warn=console.warn;console.warn=()=>{};c.takePartyPhoto();c.takePartyPhoto();console.warn=warn;
 const pay=economyRules.scaled(150,'courier',run('economyTier()'))/100;assert.equal(run('cash'),20+pay,'paid once');assert.equal(run("wardrobe.owned.filter(i=>i==='ribbon-rose').length"),1);assert.ok(html().includes('Rose satin hair ribbon')&&html().includes('You helped Theo choose the songs.'));
 const done=JSON.parse(storage.get(run('SAVE_KEY')));assert.equal(done.cash,20+pay);assert.equal(done.errand.party.active,null);assert.equal(done.errand.party.receipts.length,1);
 c.closeGamePanel();run('updateParty()');assert.equal(run('errand.party.invited'),false,'not twice in a day');run('marketDay=4;updateParty()');assert.equal(run('errand.party.invited'),true,'back on a later day');assert.ok(html().includes('Another dance'));c.closeGamePanel();
 console.log('School dance passed: invitation, gown redirect, talks, reload, one payment, ribbon and a later return.');
}
