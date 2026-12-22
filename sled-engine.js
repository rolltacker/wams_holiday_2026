(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.SledEngine=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TPS=20,SECONDS=60,TICKS=TPS*SECONDS,SPEED=12,TRACK=5.3,LANES=[-3.5,0,3.5],KINDS=['pine','rock','log','ice','snowman','snowball','snowman','snowball'];
function rng(seed){let a=(seed>>>0)||1;return ()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return a/4294967296}}
function course(seed){let rand=rng(seed),out=[],z=25,id=0;function obstacle(lane,kind){let x=LANES[lane],side=rand()<.5?-1:1;return {id:id++,z,x,kind,side,targetX:x,originX:side*7.3}}
while(z<SPEED*SECONDS-10){let lane=Math.floor(rand()*3),kind=KINDS[Math.floor(rand()*KINDS.length)];out.push(obstacle(lane,kind));if(rand()<.68){let lane2=(lane+1+Math.floor(rand()*2))%3;out.push(obstacle(lane2,KINDS[Math.floor(rand()*KINDS.length)]))}z+=12+rand()*10}return out}
function create(seed){return {seed,course:course(seed),tick:0,distance:0,x:0,velocity:0,jump:0,heldJump:false,hearts:3,hits:0,ice:0,slow:0,snowballs:0,flash:0,done:false,wreck:false,next:0,cleared:0,jumps:0}}
function height(s){return s.jump?2.2*Math.sin(Math.PI*s.jump/18):0}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function hazardX(o,d){if(o.kind==='snowman'){let d0=o.z-23,approach=clamp((d-d0)/23,0,1);if(d<=o.z)return o.originX+(o.targetX-o.originX)*approach;return o.targetX+(-o.originX-o.targetX)*clamp((d-o.z)/14,0,1)}if(o.kind==='snowball'){let p=clamp((d-(o.z-17))/17,0,1);return o.originX+(o.targetX-o.originX)*p}return o.x}
function step(s,mask){if(s.done||s.tick>=TICKS)return s;s.tick++;let d=(mask&1?-1:0)+(mask&2?1:0),jump=!!(mask&4);if(jump&&!s.heldJump&&!s.jump){s.jump=1;s.jumps++}s.heldJump=jump;let grip=s.ice>0?.065:.34;s.velocity+=(d*5.8-s.velocity)*grip;if(s.ice>0)s.ice--;if(s.flash>0)s.flash--;s.x=clamp(s.x+s.velocity/TPS,-TRACK+.55,TRACK-.55);let prior=s.distance;s.distance+=SPEED*(s.slow>0?.9:1)/TPS;if(s.slow>0)s.slow--;
while(s.next<s.course.length&&s.course[s.next].z<=s.distance){let o=s.course[s.next++];if(o.z<prior)continue;let x=hazardX(o,o.z);const widths={pine:1.18,rock:1.03,log:1.48,ice:1.75,snowman:1.22,snowball:.85};if(Math.abs(s.x-x)>widths[o.kind]){s.cleared++;continue}let y=height(s);
if(o.kind==='snowball'){if(y<.95){s.slow=TPS*2;s.snowballs++;s.flash=9}else s.cleared++;continue}
if(o.kind==='ice'){if(y<.45)s.ice=36;else s.cleared++;continue}
if((o.kind==='log'||o.kind==='rock')&&y>(o.kind==='log'?.65:1.1)){s.cleared++;continue}
s.hits++;s.hearts--;s.flash=18;if(s.hearts<=0){s.done=true;s.wreck=true;break}let side=s.x>=x?1:-1;s.x=clamp(s.x+side*.65,-TRACK+.55,TRACK-.55);s.velocity=side*2}
if(s.jump&&++s.jump>=18)s.jump=0;if(s.tick>=TICKS)s.done=true;return s}
function points(s){let base=Math.round(Math.min(1,s.distance/(SPEED*SECONDS))*100),bonus=s.tick>=TICKS&&!s.wreck?Math.max(0,50-15*s.hits):0;return {base,bonus,total:base+bonus}}
function stats(s){return {tick:s.tick,x:s.x,y:height(s),distance:Math.round(s.distance*10)/10,hearts:s.hearts,hits:s.hits,slow:s.slow||0,snowballs:s.snowballs||0,done:s.done,wreck:s.wreck,score:points(s).total,cleared:s.cleared}}
return {TPS,SECONDS,TICKS,SPEED,TRACK,course,create,step,height,points,stats,hazardX}
});