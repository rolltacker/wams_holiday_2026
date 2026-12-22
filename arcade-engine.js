(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ArcadeEngine=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TPS=20,MODES={present:45,stack:45,hockey:45,dash:60};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rng=seed=>{let x=seed>>>0||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}};
function course(mode,seed){const r=rng(seed),out=[];if(mode==='present'){for(let t=46;t<MODES.present*TPS;t+=10+Math.floor(r()*9)){let k=r(),kind=k<.264?'coal':k<.384?'gold':'gift';out.push({at:t,x:.075+r()*.85,kind})}}if(mode==='dash'){for(let z=16;z<500;z+=9.8+r()*7.7)out.push({z,kind:r()<.5?'log':r()<.5?'snowman':'rock'})}return out}
function create(mode,seed){return {mode,seed,tick:0,score:0,x:.5,held:false,cooldown:0,flash:0,flashGood:false,course:course(mode,seed),next:0,caught:0,coal:0,misses:0,stack:[],best:0,drops:0,shot:null,goals:0,shots:0,distance:0,jump:0,slow:0,hits:0,cleared:0,done:false}}
const ticks=mode=>MODES[mode]*TPS;
const cookieX=t=>.5+.37*Math.sin(t*.0996);
const HOCKEY={left:.32,right:.68,goalieRadius:.09,defenderRadius:.085,defenderTick:8,flightTicks:14};
const goalieX=t=>.5+.16*Math.sin(t*.097)+.025*Math.sin(t*.23);
const defenderX=t=>.5+.245*Math.sin(t*.063+1.8)+.035*Math.sin(t*.17);
const shotY=s=>s.shot?clamp((s.tick-s.shot.at)/HOCKEY.flightTicks,0,1):0;
function shotClearance(x,t){return Math.min(x-HOCKEY.left,HOCKEY.right-x,Math.abs(x-defenderX(t+HOCKEY.defenderTick))-HOCKEY.defenderRadius,Math.abs(x-goalieX(t+HOCKEY.flightTicks))-HOCKEY.goalieRadius)}
function finishShot(s,result){if(result==='goal'){s.goals++;s.score+=5;message(s,true)}else{s.misses++;message(s,false)}s.shotResult=result;s.shot=null}
function message(s,good){s.flash=12;s.flashGood=good}
function step(s,mask){if(s.done)return;const action=!!(mask&4)&&!s.held;s.held=!!(mask&4);s.tick++;if(s.cooldown)s.cooldown--;if(s.flash)s.flash--;
let dir=(mask&2?1:0)-(mask&1?1:0);
if(s.mode==='present'){
s.x=clamp(s.x+dir*.024,.08,.92);
while(s.next<s.course.length&&s.course[s.next].at<=s.tick){let o=s.course[s.next++];if(Math.abs(o.x-s.x)>.105){if(o.kind!=='coal')s.misses++;continue}if(o.kind==='coal'){s.coal++;s.score=Math.max(0,s.score-4);message(s,false)}else{s.caught++;s.score+=o.kind==='gold'?5:3;message(s,true)}}
}else if(s.mode==='stack'){
if(action&&!s.cooldown){s.cooldown=13;s.drops++;let x=cookieX(s.tick),last=s.stack.at(-1)||{x:.5,w:.28},w=.28,left=Math.max(x-w/2,last.x-last.w/2),right=Math.min(x+w/2,last.x+last.w/2),overlap=right-left;
if(overlap<.035){s.misses++;s.stack=[];message(s,false)}else{let perfect=Math.abs(x-last.x)<.033,block={x:perfect?last.x:(left+right)/2,w:perfect?Math.min(.28,last.w+.025):Math.max(.055,overlap)};s.stack.push(block);s.best=Math.max(s.best,s.stack.length);s.score+=perfect?5:3;message(s,true)}}
}else if(s.mode==='hockey'){
s.x=clamp(s.x+dir*.023,.11,.89);
if(action&&!s.cooldown&&!s.shot){s.shot={x:s.x,at:s.tick};s.shots++;s.cooldown=21}
if(s.shot){let elapsed=s.tick-s.shot.at;if(elapsed===HOCKEY.defenderTick&&Math.abs(s.shot.x-defenderX(s.tick))<=HOCKEY.defenderRadius)finishShot(s,'saved');else if(elapsed>=HOCKEY.flightTicks){let x=s.shot.x;if(x<HOCKEY.left||x>HOCKEY.right)finishShot(s,'wide');else if(Math.abs(x-goalieX(s.tick))<=HOCKEY.goalieRadius)finishShot(s,'saved');else finishShot(s,'goal')}}
}else if(s.mode==='dash'){
if(action&&!s.jump)s.jump=23;
let before=s.distance;s.distance+=.40*(s.slow?.58:1);if(s.slow)s.slow--;
while(s.next<s.course.length&&s.course[s.next].z<=s.distance){let o=s.course[s.next++];if(o.z<before)continue;let height=jumpHeight(s);if(height>(o.kind==='snowman'?.53:.32)){s.cleared++;message(s,true)}else{s.hits++;s.slow=32;message(s,false)}}if(s.jump)s.jump--;s.score=Math.floor(s.distance/3)+s.cleared*3;
}
if(s.tick>=ticks(s.mode))s.done=true;return s}
function jumpHeight(s){return s.jump?Math.sin(Math.PI*(23-s.jump)/23):0}
function snapshot(s){let {course,...rest}=s;return rest}
function stats(s){return {tick:s.tick,score:s.score,x:s.x,distance:Math.round(s.distance*10)/10,jump:s.jump,slow:s.slow,hits:s.hits,cleared:s.cleared,caught:s.caught,coal:s.coal,best:s.best,goals:s.goals,shots:s.shots,misses:s.misses,flash:s.flash,flashGood:s.flashGood,stack:s.stack.slice(-10),stackCount:s.stack.length,shot:s.shot,shotResult:s.shotResult,done:s.done}}
function summary(s){return s.mode==='present'?s.caught+' presents · '+s.coal+' coal':s.mode==='stack'?s.best+' highest stack · '+s.drops+' drops':s.mode==='hockey'?s.goals+' goals · '+s.shots+' shots':Math.round(s.distance)+' m · '+s.cleared+' jumps cleared · '+s.hits+' bumps'}
function botMask(s,id){let skill=.65+(parseInt(id.slice(0,2),16)||0)/750,noise=Math.sin(s.tick*.16+parseInt(id.slice(2,4),16));
if(s.mode==='present'){let next=s.course.slice(s.next).find(o=>o.kind!=='coal'&&o.at-s.tick<70),target=next?next.x+noise*(1-skill)*.24:.5;return Math.abs(target-s.x)<.016?0:target<s.x?1:2}
if(s.mode==='stack'){let last=s.stack.at(-1)||{x:.5,w:.28};return !s.held&&!s.cooldown&&Math.abs(cookieX(s.tick+1)-last.x)<.018+(1-skill)*.27?4:0}
if(s.mode==='hockey'){let chance=Math.sin((s.shots+1)*17.731+parseInt(id.slice(0,6),16)*.001)*43758.5453;let good=chance-Math.floor(chance)<skill;if(s.cooldown)return 0;let current=shotClearance(s.x,s.tick+1);if(!s.held&&good&&current>.015+(1-skill)*.03&&Math.abs(noise)<skill*.7)return 4;let target=.5,best=-Infinity;for(let i=0;i<=10;i++){let x=HOCKEY.left+.025+i*(HOCKEY.right-HOCKEY.left-.05)/10,travel=Math.ceil(Math.abs(s.x-x)/.023);let value=shotClearance(x,s.tick+travel+1)-travel*.002;if(value>best){best=value;target=x}}if(!good)target=clamp(goalieX(s.tick+14),HOCKEY.left+.015,HOCKEY.right-.015);if(Math.abs(target-s.x)>.017)return target<s.x?1:2;return !s.held&&Math.abs(noise)<skill*.7?4:0}
let o=s.course[s.next],gap=o?o.z-s.distance:100,chance=Math.sin((s.next+1)*12.9898+parseInt(id.slice(0,6),16)*.001)*43758.5453;if(chance-Math.floor(chance)>skill)return 0;return !s.held&&!s.jump&&gap<4.4+noise*(1-skill)*3&&gap>1?4:0
}
return {TPS,MODES,course,create,step,ticks,cookieX,goalieX,defenderX,HOCKEY,shotClearance,shotY,jumpHeight,snapshot,stats,summary,botMask}
});
