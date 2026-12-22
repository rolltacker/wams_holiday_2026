'use strict';
const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const HOST_PASSWORD=process.env.HOST_PASSWORD;
const rooms=new Map(),hostTokens=new Map(),attempts=new Map();
const rnd=()=>crypto.randomBytes(24).toString('hex'),norm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=crypto.randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const memorySymbols=['diya','rangoli','menorah','dreidel','tree','envelope','lantern','kinara','moon','snowflake'];
const deck={
memory:[{q:'Holiday Memory Match'}],
price:[
['🦖 Dinosaur taco holder','A T. rex that holds two tacos.',14.99],['🦆 30 miniature rubber ducks','A parade of desk-sized ducks.',19.95],['🍕 Pizza blanket','A round fleece blanket printed like pepperoni pizza.',24.99],['🧦 Emergency socks','Socks in a break-glass-style gift tin.',12.50],['🖱️ Desk vacuum','A miniature keyboard crumb vacuum.',16.99],['🦥 Sloth mug','A ceramic mug with a sloth hanging from its handle.',18.50]
].map(([q,detail,answer])=>({q,detail,answer})),
higher:[
['There are 2,000 seconds in 30 minutes.','Lower','1,800 seconds'],['There are 300 gifts in all verses of The Twelve Days of Christmas.','Higher','364 gifts'],['A standard full-size US Windows keyboard has 40 keys.','Higher','104 keys'],['A standard deck without jokers has 60 cards.','Lower','52 cards'],['A byte contains 10 bits.','Lower','8 bits'],['A leap year has 360 days.','Higher','366 days'],['A triangle in flat geometry has 200 total interior degrees.','Lower','180 degrees']
].map(([q,answer,detail])=>({q,answer,detail,options:['Higher','Lower']})),
tune:[
['Jingle Bells','E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4 D4 E4:4',250],
['Deck the Halls','G4:2 F4 E4 D4:2 C4 D4 E4 C4 D4 E4 F4 D4 E4:3 D4 C4:3',290],
['Joy to the World','C5:2 B4 A4 G4:3 F4 E4:2 D4:2 C4:3',260],
['Silent Night','G4:3 A4 G4:2 E4:6 G4:3 A4 G4:2 E4:6',300],
['We Wish You a Merry Christmas','G4 C5 C5 D5 C5 B4 A4:2 A4 D5 D5 E5 D5 C5 B4:2',250],
['O Christmas Tree','G4 C5 C5 C5 D5 E5 E5:2 E5 D5 E5 F5 B4 D5 C5:3',270],
['Auld Lang Syne','G4 C5 C5 C5 E5 D5 C5 D5 E5:2 C5 C5 E5 G5 A5:3',260]
].map(([answer,notes,beat])=>({q:'Name that holiday tune!',answer,notes,beat})),
feud:[
['Name something people do when their computer stops working.',[['Restart it',35,['restart','reboot','turn it off and on']],['Call IT',25,['it','help desk','helpdesk','call support','tech support']],['Check power or cables',15,['power','cables','plug']],['Search the internet',10,['google','search','internet']],['Blame an update',9,['update']],['Stare at it hopefully',6,['stare','wait']]]],
['Name something you might find at an office holiday party.',[['Cookies / sweets',30,['cookies','cookie','sweets','dessert','candy']],['Ugly sweaters',24,['sweater','ugly sweaters']],['Gift exchange',18,['gifts','presents','white elephant','secret santa']],['Holiday music',12,['music','songs']],['Hot cocoa / drinks',10,['cocoa','hot chocolate','drinks']],['Awkward small talk',6,['small talk','conversation']]]],
['Name a reason someone might say “You’re on mute!”',[['Forgot to unmute',36,['forgot','muted','mute']],['Wrong microphone',21,['microphone','mic']],['Headset disconnected',17,['headset','bluetooth']],['Wrong meeting',12,['wrong meeting']],['Teams glitch',8,['teams','glitch']],['Talking to a pet',6,['pet','dog','cat']]]],
['Name something people forget when doing holiday shopping.',[['Gift wrap',29,['wrapping paper','wrap']],['Someone on the list',24,['person','someone','family']],['Batteries',18,['battery','batteries']],['Gift receipts',13,['receipt','receipts']],['Tape',10,['tape']],['Where they hid the gifts',6,['hide','hidden','where']]]]
].map(([q,board])=>({q,board})),
};
function fail(msg,status=400){const e=new Error(msg);e.status=status;throw e}
function token(req){return String(req.headers.authorization||'').replace(/^Bearer /,'')}
function roomFor(code){const r=rooms.get(String(code));if(!r)fail('Game not found. Ask your host for the code.',404);r.touched=Date.now();return r}
function playerFor(r,t){const p=r.players.find(x=>x.token===t);if(!p)fail('Join the game first.',401);return p}
function hostFor(r,t){if(r.host!==t)fail('Host access required.',403)}
function current(r){return r.question}
function update(r){if(r.phase==='question'&&r.mode==='memory')for(const p of r.players)settleMemory(p);if(r.phase==='question'&&Date.now()>=r.deadline)reveal(r)}
function settleMemory(p){const m=p.memory;if(m&&m.hideAt&&Date.now()>=m.hideAt){m.open=[];m.hideAt=0}}
function memoryFlip(r,p,b){update(r);if(r.phase!=='question'||r.mode!=='memory'||Date.now()>=r.deadline)fail('The memory round is closed.');if(b.questionId!==r.questionId)fail('The question has changed.');let m=p.memory,i=Number(b.tile);if(!m||!Number.isInteger(i)||i<0||i>=m.tiles.length)fail('Invalid tile.');if(m.matched.includes(i)||m.open.includes(i))return;if(m.open.length===2||m.hideAt)fail('Wait for the unmatched tiles to turn over.');m.open.push(i);if(m.open.length===2){let [a,c]=m.open;if(m.tiles[a]===m.tiles[c]){m.matched.push(a,c);m.open=[];m.hideAt=0;if(m.matched.length===m.tiles.length){p.response='All pairs matched';p.submitted=Date.now()}}else m.hideAt=Date.now()+1300}}
function memoryPublic(p,show){let m=p.memory;if(!m)return null;settleMemory(p);return {pairs:m.matched.length/2,total:m.tiles.length/2,open:m.open.length,hideAt:m.hideAt,tiles:m.tiles.map((v,i)=>({matched:m.matched.includes(i),faceUp:show||m.matched.includes(i)||m.open.includes(i),symbol:show||m.matched.includes(i)||m.open.includes(i)?v:null}))}}
function ranked(r){return [...r.players].sort((a,b)=>b.score-a.score||a.joined-b.joined)}
function reveal(r){if(r.phase!=='question')return;const q=current(r),p=r.players;let wins=[];
if(r.mode==='memory'){for(const x of p){let pairs=(x.memory?.matched.length||0)/2;x.earned=pairs*8+(pairs===memorySymbols.length?20:0);x.response=pairs+' / '+memorySymbols.length+' pairs'}}
else if(r.mode==='price'){const correct=p.filter(x=>x.response!==null&&Number(x.response)<=q.answer).sort((a,b)=>Number(b.response)-Number(a.response)||a.submitted-b.submitted);if(correct.length){let best=Number(correct[0].response);wins=correct.filter(x=>Number(x.response)===best);for(const x of wins)x.earned=100}}
else if(r.mode==='feud'){for(const x of p){const a=norm(x.response);const hit=a&&q.board.find(([label,pts,aliases])=>[label,...aliases].some(k=>{const n=norm(k);return n===a||(n.length>=4&&(' '+a+' ').includes(' '+n+' '))}));x.earned=hit?hit[1]:0}}
else {for(const x of p)x.earned=norm(x.response)===norm(q.answer)?100:0}
for(const x of p)x.score+=x.earned;r.phase='revealed';r.deadline=0}
function state(r,t){update(r);let h=r.host===t,p=r.players.find(x=>x.token===t);if(!h&&!p)fail('Join the game first.',401);let q=current(r),show=r.phase==='revealed';return {code:r.code,role:h?'host':'player',practice:!!r.practice,phase:r.phase,mode:r.mode,question:q?{q:q.q,detail:r.mode==='price'||show?q.detail:undefined,options:q.options,notes:q.notes,beat:q.beat,answer:show?q.answer:undefined,board:show&&q.board?q.board.map(([a,b])=>[a,b]):undefined}:null,questionId:r.questionId,deadline:r.deadline,serverNow:Date.now(),counts:Object.fromEntries(Object.entries(deck).map(([k,v])=>[k,v.length]).concat([['coworker',r.facts.length]])),indexes:r.indexes,submitted:r.players.filter(x=>x.response!==null).length,players:ranked(r).map(x=>({id:x.id,name:x.name,bot:!!x.bot,score:x.score,matches:r.mode==='memory'?(x.memory?.matched.length||0)/2:undefined,submitted:x.response!==null,earned:show?x.earned:undefined,guessed:show&&h?x.response:undefined,hasGift:x.gift!==null,gift:h?x.gift:undefined})),me:p?{id:p.id,name:p.name,score:p.score,response:p.response,earned:show?p.earned:null,gift:p.gift,memory:r.mode==='memory'?memoryPublic(p,show):null}:null,prizes:r.prizes.map((x,i)=>({id:i+1,claimed:!!x.owner,value:h&&x.owner?x.value:undefined})),selecting:r.selecting,prizeCount:r.prizes.length,prizeTotal:h?r.prizes.reduce((a,x)=>a+x.value,0):undefined}}
function lobby(host,values,facts,practiceCount=0){let code;do{code=String(crypto.randomInt(100000,1000000))}while(rooms.has(code));let room={code,host,phase:'lobby',mode:'',index:0,indexes:{price:0,higher:0,tune:0,feud:0,coworker:0},players:[],facts,practice:practiceCount>0,prizes:shuffle(values).map(value=>({value,owner:null})),selecting:null,deadline:0,question:null,questionId:0,touched:Date.now()};rooms.set(code,room);
if(practiceCount){let names=['Alex','Jordan','Casey','Taylor','Morgan','Riley','Jamie','Sam','Cameron','Drew','Robin','Avery','Skyler','Quinn','Parker','Kendall','Charlie','Blake','Reese','Sage','Dakota','Rowan','Emerson','Finley','Hayden','Logan','River','Sasha','Tatum','Jules'];let clues=['Has visited all 50 states.','Once won a pie-eating contest.','Can solve a Rubik’s Cube in under a minute.','Has a pet named after a computer program.','Collects vintage holiday ornaments.','Once performed in a community theater musical.','Can juggle four oranges.','Makes homemade gingerbread houses every December.'];
for(let i=0;i<practiceCount;i++){let name=names[i]+' (Simulated)';room.players.push({id:rnd().slice(0,12),token:rnd(),name,bot:true,joined:Date.now()+i,score:0,response:null,submitted:0,earned:0,gift:null})}
if(!room.facts.length)room.facts=room.players.slice(0,clues.length).map((p,i)=>({name:p.name,fact:clues[i]}))}
return room}
function botAnswer(r,p){let q=r.question,skill=.38+(parseInt(p.id.slice(0,2),16)/255)*.45,correct=Math.random()<skill;let pick=a=>a[Math.floor(Math.random()*a.length)];
if(r.mode==='price')return String(Math.max(.01,q.answer*(.60+Math.random()*.80)).toFixed(2));
if(r.mode==='higher')return correct?q.answer:q.options.find(x=>x!==q.answer);
if(r.mode==='tune')return correct?q.answer:pick(deck.tune.map(x=>x.answer).filter(x=>x!==q.answer));
if(r.mode==='coworker')return correct?q.answer:pick(r.players.map(x=>x.name).filter(x=>x!==q.answer).concat(['Not sure']));
if(r.mode==='feud'){let chosen=pick(q.board);return correct?pick(chosen[2].concat([chosen[0]])):pick(['Make coffee','Ask a friend','Take a break','Nothing','Not sure'])}
return 'Not sure'}
function runBots(r){if(!r.practice)return;if(r.mode==='memory'){for(const p of r.players.filter(x=>x.bot))botMemory(r,p,r.questionId);return}let qid=r.questionId;let maxDelay=Math.max(1200,Math.min(8000,r.deadline-Date.now()-1000));for(let p of r.players.filter(x=>x.bot)){let delay=750+Math.random()*(maxDelay-750);setTimeout(()=>{if(!rooms.has(r.code)||r.phase!=='question'||r.questionId!==qid||p.response!==null||Date.now()>=r.deadline)return;try{submit(r,p,{questionId:qid,answer:botAnswer(r,p)})}catch(e){console.error('Practice answer:',e.message)}},delay).unref()}}
function botMemory(r,p,qid){let delay=450+Math.random()*900;setTimeout(()=>{if(!rooms.has(r.code)||r.phase!=='question'||r.questionId!==qid||Date.now()>=r.deadline||p.response!==null)return;settleMemory(p);const m=p.memory;if(!m||m.hideAt){botMemory(r,p,qid);return}let viable=m.tiles.map((v,i)=>!m.matched.includes(i)&&!m.open.includes(i)?i:null).filter(i=>i!==null);if(!viable.length)return;let choice=viable[crypto.randomInt(viable.length)];if(m.open.length===1&&Math.random()<.76){let target=viable.find(i=>m.tiles[i]===m.tiles[m.open[0]]);if(target!==undefined)choice=target}try{memoryFlip(r,p,{questionId:qid,tile:choice})}catch(e){console.error('Practice memory:',e.message)}botMemory(r,p,qid)},delay).unref()}
function botGift(r,p){if(!r.practice||!p.bot)return;setTimeout(()=>{if(!rooms.has(r.code)||r.phase!=='gifts'||r.selecting!==p.id||p.gift!==null)return;let available=r.prizes.map((x,i)=>!x.owner?i+1:null).filter(Boolean);if(available.length){try{claim(r,p,available[crypto.randomInt(available.length)])}catch(e){console.error('Practice gift:',e.message)}}},1200+Math.random()*1200).unref()}
function submit(r,p,b){update(r);if(r.phase!=='question'||Date.now()>=r.deadline)fail('This question is closed.');if(p.response!==null)fail('Your answer has already been submitted.');if(b.questionId!==r.questionId)fail('This question has changed.');let v=String(b.answer??'').trim();if(!v||v.length>150)fail('Enter an answer.');if(r.mode==='price'&&(!Number.isFinite(Number(v))||Number(v)<0||Number(v)>100000))fail('Enter a valid dollar amount.');if(r.question.options&&!r.question.options.includes(v))fail('Choose one of the listed answers.');p.response=v;p.submitted=Date.now()}
function claim(r,p,id){if(r.phase!=='gifts'||r.selecting!==p.id||p.gift!==null)fail('It is not your gift turn.');const box=r.prizes[id-1];if(!box||box.owner)fail('Choose an unopened gift.');box.owner=p.id;p.gift=box.value;r.selecting=null;if(r.players.every(x=>x.gift!==null))r.phase='finished'}
async function body(req){let chunks=[],n=0;for await(const c of req){n+=c.length;if(n>25000)fail('Request too large.',413);chunks.push(c)}try{return JSON.parse(Buffer.concat(chunks).toString()||'{}')}catch{fail('Invalid JSON')}}
function json(res,data,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
function secureEqual(a,b){let x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y)}
const page=fs.readFileSync(path.join(__dirname,'index.html'));
const server=http.createServer(async(req,res)=>{try{
let u=new URL(req.url,'http://localhost'),route=u.pathname,t=token(req);
if(req.method==='GET'&&route==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'"});return res.end(page)}
if(req.method==='GET'&&route==='/health')return json(res,{ok:true});
if(req.method==='GET'&&route==='/api/state')return json(res,state(roomFor(u.searchParams.get('code')),t));
if(req.method!=='POST')return json(res,{error:'Not found.'},404);
let b=await body(req);
if(route==='/api/login'){if(!HOST_PASSWORD)fail('HOST_PASSWORD is not configured on the server.',503);let ip=req.socket.remoteAddress||'unknown',a=attempts.get(ip)||{count:0,until:Date.now()+60000};if(a.until<Date.now())a={count:0,until:Date.now()+60000};if(a.count>=15)fail('Too many login attempts. Wait one minute.',429);a.count++;attempts.set(ip,a);if(!secureEqual(b.password,HOST_PASSWORD))fail('Incorrect host password.',401);let k=rnd();hostTokens.set(k,Date.now()+12*3600000);return json(res,{token:k})}
if(route==='/api/create'){if((hostTokens.get(t)||0)<Date.now())fail('Host sign-in required.',401);let values=b.values,facts=b.facts||[];if(!Array.isArray(values)||values.length<1||values.length>100||values.some(v=>typeof v!=='number'||!Number.isFinite(v)||v<=0||v>1000))fail('Enter 1–100 gift card amounts between $0.01 and $1,000.');if(!Array.isArray(facts)||facts.length>50||facts.some(x=>!x||typeof x.fact!=='string'||typeof x.name!=='string'||!x.fact.trim()||!x.name.trim()||x.fact.length>300||x.name.length>60))fail('Invalid co-worker clues.');let practiceCount=b.practice===true?Number(b.botCount):0;if(b.practice===true&&(!Number.isInteger(practiceCount)||practiceCount<1||practiceCount>30||practiceCount>values.length))fail('Practice mode needs 1–30 simulated players and at least one gift per player.');let r=lobby(t,values,facts,practiceCount);return json(res,{code:r.code,token:t})}
if(route==='/api/join'){let r=roomFor(b.code);if(r.practice)fail('This is a private practice session. Ask your host for a real game code.');if(r.phase!=='lobby')fail('The game has already started.');let name=String(b.name||'').trim();if(!name||name.length>40)fail('Enter a name of 1–40 characters.');if(r.players.some(x=>x.name.toLowerCase()===name.toLowerCase()))fail('That name is already in use.');if(r.players.length>=r.prizes.length)fail('The lobby has reached its gift-card capacity.');let p={id:rnd().slice(0,12),token:rnd(),name,joined:Date.now(),score:0,response:null,submitted:0,earned:0,gift:null};r.players.push(p);return json(res,{code:r.code,token:p.token})}
let r=roomFor(b.code);update(r);
if(route==='/api/memory-flip'){memoryFlip(r,playerFor(r,t),b);return json(res,{ok:true})}
if(route==='/api/answer'){if(r.mode==='memory')fail('Use the memory tiles to play this round.');submit(r,playerFor(r,t),b);return json(res,{ok:true})}
if(route==='/api/claim'){claim(r,playerFor(r,t),Number(b.id));return json(res,{ok:true})}
hostFor(r,t);
if(route==='/api/start'){if(!r.players.length)fail('Wait for at least one player.');if(r.phase==='question')fail('Reveal the current question first.');if(r.phase==='finished')fail('This game is finished.');let m=b.mode,qs=m==='coworker'?r.facts.map(x=>({q:x.fact,answer:x.name})):deck[m];if(!qs||!qs.length)fail('No questions in this mode. Add clues in setup.');let idx=r.indexes[m]%qs.length;r.question={...qs[idx]};r.mode=m;r.indexes[m]++;r.questionId++;r.phase='question';r.selecting=null;r.deadline=Date.now()+Math.min(90,Math.max(10,Number(b.seconds)||30))*1000;for(const x of r.players){x.response=null;x.earned=0;x.submitted=0;x.memory=m==='memory'?{tiles:shuffle(memorySymbols.flatMap(x=>[x,x])),matched:[],open:[],hideAt:0}:null}runBots(r);return json(res,{ok:true})}
if(route==='/api/reveal'){reveal(r);return json(res,{ok:true})}
if(route==='/api/gifts'){if(r.phase==='question')reveal(r);if(!r.players.length)fail('No players yet.');r.phase=r.players.every(x=>x.gift!==null)?'finished':'gifts';r.selecting=null;return json(res,{ok:true})}
if(route==='/api/select'){if(r.phase!=='gifts')fail('Open the gift round first.');let p=b.id? r.players.find(x=>x.id===b.id):ranked(r).find(x=>x.gift===null);if(!p||p.gift!==null)fail('Choose an attendee without a gift.');r.selecting=p.id;botGift(r,p);return json(res,{ok:true})}
if(route==='/api/practice-preview'){if(!r.practice)fail('Only available in practice mode.',403);const p=r.players.find(x=>x.bot&&x.id===b.id)||r.players.find(x=>x.bot);if(!p)fail('No simulated player.');return json(res,{code:r.code,token:p.token,role:'player'})}
if(route==='/api/host-claim'){let p=r.players.find(x=>x.id===r.selecting);if(!p)fail('Select a player first.');claim(r,p,Number(b.id));return json(res,{ok:true})}
return json(res,{error:'Not found.'},404)
}catch(e){if(!e.status)console.error(e);return json(res,{error:e.status?e.message:'Unexpected server error.'},e.status||500)}});
setInterval(()=>{let now=Date.now();for(const [k,r] of rooms)if(now-r.touched>4*3600000)rooms.delete(k);for(const [k,v] of hostTokens)if(v<now)hostTokens.delete(k);for(const [k,v] of attempts)if(v.until<now)attempts.delete(k)},60000).unref();
server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('WAMS Holiday Game Show listening'));
