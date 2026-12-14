;(()=>{
'use strict';
const by=id=>document.getElementById(id);
const observe=(el,fn,opts={childList:true})=>{if(el)new MutationObserver(fn).observe(el,opts)};
const listen=(name,f)=>window.addEventListener(name,f,{passive:true,capture:true});
let C,master,effects,music,buf,next=0,key=0,armed=false;
const original=ac;
ac=function(){return armed?original():null};
function setup(){
 if(!armed||!state.sound||document.hidden)return false;
 if(C){if(C.state==='suspended'||C.state==='interrupted')C.resume().catch(()=>{});return true}
 C=ac();if(!C)return false;
 master=C.createGain();master.gain.value=.52;master.connect(C.destination);
 effects=C.createGain();effects.connect(master);
 music=C.createGain();music.gain.value=.16;music.connect(master);
 buf=C.createBuffer(1,Math.ceil(C.sampleRate*.9),C.sampleRate);
 const a=buf.getChannelData(0);let seed=171;
 for(let i=0;i<a.length;i++){seed=(1664525*seed+1013904223)>>>0;a[i]=seed/2147483648-1}
 return true
}
function voice(kind,t,f,h,d,v,to=effects){
 const g=C.createGain(),n=kind==='noise'?C.createBufferSource():C.createOscillator();
 if(kind==='noise'){
  n.buffer=buf;const b=C.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=h;n.connect(b);b.connect(g)
 }else{
  n.type=kind;n.frequency.setValueAtTime(f,t);if(f!==h)n.frequency.exponentialRampToValueAtTime(h,t+d*.8);n.connect(g)
 }
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+d);g.connect(to);n.start(t);n.stop(t+d+.012)
}
const hz=n=>440*2**((n-69)/12);
const tune=[
 [62,0,0,69,0,0,65,0,60,0,64,67,0,0,0,0],
 [62,65,69,72,74,0,72,69,65,67,69,65,64,62,60,0],
 [74,69,77,76,74,72,69,67,70,69,65,67,69,73,76,81]
];
function score(t,step){
 const part=step<32?0:1+(Math.floor(step/32)-1)%2,s=step%32,j=s>>3;
 const chord=[[38,34,41,36],[38,34,41,36],[38,34,36,33]][part][j];
 function play(n,d,v,k='triangle',u=0){
  const f=hz(n+key);voice(k,t+u,f,f,d,v,music)
 }
 if(s%8===0){play(chord,1.14,.28);play(chord+19,.73,.073,'sine')}
 if(s%8===4&&part)play(chord+12,.46,.15);
 const note=tune[part][s>>1];
 if(!(s%2)&&note){play(note,.39,.145);play(note+12,.2,.035,'sine',.008)}
 if(part&&s%4===0)voice('sine',t,116,43,.25,.27,music);
 if(part===2){
  if(s%4===2)voice('noise',t,1420,.8,.155,.135,music);
  if(s%2)play(chord+[24,31,36,31][(s>>1)%4],.21,.085,'sine')
 }
}
bgmStep=function(){
 if(!C||!bgm.playing||!state.sound||document.hidden)return;
 const now=C.currentTime;if(next<now)next=now+.012;
 while(next<now+.11){score(next,bgm.step++);next+=.26}
};
stopBgm=function(){
 clearInterval(bgm.timer);bgm.timer=null;bgm.wanted=bgm.playing=false;
 if(C)master.gain.setTargetAtTime(0,C.currentTime,.004)
};
startBgm=function(){
 if(!state.sound||!setup())return;
 master.gain.setTargetAtTime(.52,C.currentTime,.005);
 if(bgm.playing)return;
 bgm.playing=bgm.wanted=true;bgm.step=0;next=0;bgmStep();bgm.timer=setInterval(bgmStep,45)
};
function unlock(e){
 if(!e.isTrusted)return;
 const first=!armed;armed=true;
 if(!state.sound)return;
 if(first||!C||C.state!=='running'||!bgm.playing)startBgm()
}
for(const event of ['pointerdown','touchend','click'])listen(event,unlock);
listen('visibilitychange',()=>{if(document.hidden)stopBgm();else if(armed&&state.sound)startBgm()});
const recent=Object.create(null);
function sound(id,limit=0){
 if(!state.sound||!armed||document.hidden||!setup())return;
 const t=C.currentTime;if(limit&&t-(recent[id]??-1)<limit)return;recent[id]=t;
 const note=(f,d,v,u=0,h=f,k='triangle')=>voice(k,t+u,f,h,d,v);
 const noise=(f,d,v,u=0,q=.9)=>voice('noise',t+u,f,q,d,v);
 const bell=(f,u=0,v=.16)=>{note(f,.33,v,u);note(f*2,.17,v*.4,u,f*2,'sine')};
 if(id==='step'){note(183,.12,.23,0,75);noise(540,.1,.18);note(231,.14,.18,.085,90);bell(392,.09,.085)}
 if(id==='hit'){note(200,.116,.23,0,62,'sine');noise(1400,.12,.21);noise(3350,.067,.094,.009)}
 if(id==='castle'){note(127,.52,.39,0,37,'sine');noise(400,.46,.4);noise(1720,.24,.16,.085);note(92,.32,.18,.12,52)}
 if(id==='storm'){noise(4350,.15,.29);noise(980,.39,.36,.048);note(185,.68,.4,0,38,'sine');noise(246,.81,.41,.105);noise(392,.48,.21,.31)}
 if(id==='ok'){bell(587);bell(880,.072)}
 if(id==='bad'){note(294,.145,.22,0,207);note(196,.22,.2,.087,123);noise(980,.13,.07,.075)}
 if(id==='time'){note(119,.215,.31,0,52,'sine');note(100,.144,.22,.138,51,'sine');note(880,.07,.065)}
 if(id==='tap')note(1174,.06,.08,0,810,'sine');
 if(id==='start'||id==='win'||id==='lose'){
  const notes=id==='lose'?[69,65,62]:id==='win'?[62,66,69,74,78]:[62,69,74];
  notes.forEach((n,i)=>bell(hz(n+key),i*.113))
 }
}
function breach(){
 if(key)return;
 const fallen=[1,2].some(i=>parseFloat(by('hpFill'+i)?.style.width)===0);
 if(fallen){key=2;bgm.step=64;next=0}
}
Object.assign(sfx,{
 click(){startBgm();sound('tap',.04)},start(){key=0;startBgm();sound('start')},
 hit(){sound('hit',.055)},wrong(){sound('bad')},castle(){breach();sound('castle',.095)},
 thunder(){sound('storm',.12)},win(){breach();sound('win')},lose(){breach();sound('lose')}
});
function mount(){
 const field=by('battlefield');
 if(!field)return;
 function decor(cls,parent,tag='div'){
  const d=document.createElement(tag);d.className=cls;d.setAttribute('aria-hidden','true');parent.appendChild(d);return d
 }
 decor('wa-sky',field);decor('wa-land',field);
 const sparks=decor('wa-motes',field);
 for(let i=0;i<22;i++){
  const n=decor('',sparks,'i'),sz=1+i%3;
  n.style.cssText='left:'+(2+(i*37)%96)+'%;bottom:'+(3+(i*13)%23)+'%;width:'+sz+'px;height:'+sz+'px;animation-delay:-'+(i*.37)+'s;animation-duration:'+(1.5+i%5*.29)+'s;--dx:'+(i%2?9:-8)+'px;--dy:-26px'
 }
 observe(by('unitsLayer'),rows=>{for(const r of rows)for(const n of r.addedNodes)if(n.matches?.('.unit'))sound('step',.06)});
 for(let i=1;i<=2;i++){
  const bar=by('hpBar'+i),fill=by('hpFill'+i),panel=by('panel'+i);
  if(bar){decor('wa-fracture a',bar,'i');decor('wa-fracture b',bar,'i')}
  observe(fill,()=>{
   const w=parseFloat(fill.style.width);bar.classList.toggle('wa-scar',w<=60);
   if(w===0)breach();else if(w>=100)key=0
  },{attributes:true,attributeFilter:['style']});
  let locked=false;
  observe(panel,()=>{
   const now=panel.classList.contains('locked');
   if(now&&!locked&&Number(by('combo'+i)?.querySelector('b')?.textContent)>0)sound('ok');
   locked=now
  },{attributes:true,attributeFilter:['class']})
 }
 let prev=-1;
 observe(by('timerNum'),()=>{
  const str=by('timerNum').textContent.trim(),a=str.split(':').map(Number);
  const t=a.length===2?a[0]*60+a[1]:a[0];
  if(prev!==t&&t>0&&(t<=10||t===20||t===30))sound('time');
  prev=t
 },{childList:true,characterData:true,subtree:true});
 observe(by('homeSound'),()=>{if(!state.sound)stopBgm();else if(armed)startBgm()},{attributes:true,attributeFilter:['aria-pressed'],childList:true})
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount()
})()