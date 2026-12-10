/* JEMIRO MANAGER — 직접 조종 경기 (이벤트 매치 · 베타)
   index.html?fmplay=1 로 띄운 창 안에서 돈다. 팀 앱의 3D 선수 그리기(P3 · tv* 함수)를 그대로 쓰고, 경기 규칙 · 조작 · AI 는 이 파일에 있다.
   fm.html 이 {t:'fm-play', home, away, opt} 을 보내면 시작하고, 끝나면 {t:'fm-play-end', ...} 를 돌려준다.
   좌표: 미터. X 가로(−34 ~ 34), Y 세로(−52.5 ~ 52.5 · 내 팀은 +Y 로 공격), Z 높이. 방향 hd = atan2(dx, dy) (0 = +Y)
   조작(피파온라인2 · 피파 07 키보드 기본): 방향키 이동 · S 패스/선수 전환 · A 롱패스·크로스/슬라이딩 · D 슛/태클 · W 스루패스/골키퍼 나오기
                                          E 달리기 · Q 동료 압박 · C 천천히(지키기 · 대치) · Z 감아차기(누른 채 D) · Shift 헛다리 */
(function(){
'use strict';
var HX=34, HY=52.5, GW=3.66, G=9.8, DT=1/60, PS=1.5;      /* PS: 선수 그리는 배율(실제보다 조금 크게) */
var GH=2.44*Math.max(1, PS*0.8);
var KEYS={up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight', pass:'KeyS', lob:'KeyA', shoot:'KeyD', thru:'KeyW', sprint:'KeyE', call:'KeyQ', slow:'KeyC', fin:'KeyZ', skill:'ShiftLeft'};
var K={}, KP={}, KR={}, held={};      /* 눌려 있음 · 이번 프레임에 눌림 · 이번 프레임에 뗌 · 누른 시각 */
var S=null, cv=null, ctx=null, R=null, raf=0, acc=0, lastT=0, post=function(){};
function cl(v,a,b){ return v<a?a:(v>b?b:v); }
function hyp(x,y){ return Math.sqrt(x*x+y*y); }
function rnd(){ S.seed=(S.seed*1664525+1013904223)>>>0; return S.seed/4294967296; }
function gauss(){ return (rnd()+rnd()+rnd()+rnd()-2)*0.866; }
function wrap(a){ while(a>Math.PI) a-=2*Math.PI; while(a<-Math.PI) a+=2*Math.PI; return a; }

/* ── 포메이션: 자리 이름 → 기준 위치 (+Y 로 공격하는 팀 기준) ── */
var ROW={GK:-49, CB:-35, LB:-31, RB:-31, DM:-22, CM:-12, AM:0, LW:8, RW:8, ST:15};
function homes(list){ var by={}, out=[]; list.forEach(function(p,i){ (by[p.pos]=by[p.pos]||[]).push(i); });
  list.forEach(function(p,i){ var g=by[p.pos], k=g.indexOf(i), n=g.length, x=0;
    if(p.pos==='LB'||p.pos==='LW') x=-24+(n>1?(k-(n-1)/2)*6:0); else if(p.pos==='RB'||p.pos==='RW') x=24+(n>1?(k-(n-1)/2)*6:0);
    else if(n>1){ var w=(p.pos==='CB'?(n>2?12:8):(p.pos==='ST'?7:11)); x=(k-(n-1)/2)*w*2/Math.max(1,n-1)*(n>2?1:1); if(n===2) x=(k?1:-1)*w; }
    out.push([x, ROW[p.pos]!=null?ROW[p.pos]:-10]); }); return out; }

/* ── 선수 만들기 ── */
function mkPlayer(src, tm, i, home){ var a=src.a||{}, s=(i*0.137+tm*0.41+((src.n||'').length*0.071))%1, T=p3Vary_({seed:s, gk:src.pos==='GK', ht:src.ht||0, bw:src.bw||0});
  var dir=tm?-1:1;
  return {i:tm*11+i, tm:tm, n:src.n||'', num:src.num, pos:src.pos, gk:src.pos==='GK', hx:home[0]*dir, hy:home[1]*dir, x:home[0]*dir, y:home[1]*dir, vx:0, vy:0, hd:tm?Math.PI:0, ph:s, T:T, seed:s,
    look:p3Look_(src.ap, s, {pos:src.pos}), foot:src.foot||'R', wk:src.wk||3, cm:src.cm||180,
    spd:a.spd||12, ac:a.acc||12, sht:a.sht||10, pwr:a.pwr||12, pas:a.pas||12, dri:a.dri||12, def:a.def||10, str:a.str||12, hea:a.hea||10, gkv:a.gk||10, agi:a.agi||12,
    act:null, busy:0, down:0, noBall:0, runTo:null, runT:0, sprint:false, press:false, tk:0, cheer:0 }; }
function vmax(p){ return 4.9+(p.spd-10)*0.21; }

/* ── 경기 시작 ── */
function newGame(d){ var o=d.opt||{}, hs=homes(d.home.players), as=homes(d.away.players), P=[];
  S={seed:(o.seed||Date.now())>>>0, t:0, clock:0, half:1, halfLen:(o.half||3)*60, score:[0,0], P:P, st:'kickoff', stT:1.6, msg:'', msgT:0, ctrl:9, lastTouch:-1, lastTeam:0, poss:-1,
     ball:{x:0,y:0,z:0.14,vx:0,vy:0,vz:0,own:-1,spin:0,ax:1,ay:0,shot:null,air:false}, charge:null, pend:null, restart:null, paused:false, help:true, over:false, diff:o.diff==null?1:o.diff,
     auto:!!o.auto, teams:[d.home, d.away], shots:[0,0], on:[0,0], possT:[0,0], cam:{x:0,y:0}, kick0:0, stats:{sc:[]}};
  d.home.players.forEach(function(p,i){ P.push(mkPlayer(p,0,i,hs[i])); }); d.away.players.forEach(function(p,i){ P.push(mkPlayer(p,1,i,as[i])); });
  if(S.diff!==1) P.forEach(function(p){ if(p.tm===1){ var k=S.diff===0?0.9:1.07; ['spd','ac','sht','pas','dri','def','gkv'].forEach(function(f){ p[f]=cl(p[f]*k,1,22); }); } });
  kits(d); nums(); kickoff(0); }
function kits(d){ var hc=d.home.col||'#C8102E', ac=d.away.col||'#2F6FD0', lum=function(h){ var m=/^#?([0-9a-f]{6})$/i.exec(h||''), n=m?parseInt(m[1],16):0x888888; return (0.299*((n>>16)&255)+0.587*((n>>8)&255)+0.114*(n&255))/255; },
    dist=function(a,b){ var f=function(h){ var m=/^#?([0-9a-f]{6})$/i.exec(h||''), n=m?parseInt(m[1],16):0; return [(n>>16)&255,(n>>8)&255,n&255]; }, x=f(a), y=f(b); return Math.abs(x[0]-y[0])+Math.abs(x[1]-y[1])+Math.abs(x[2]-y[2]); };
  if(dist(hc,ac)<150) ac=lum(hc)>0.5?'#22262E':'#EEF1F4';
  var dark=function(c){ return lum(c)>0.55?'#17181C':'#F2F3F5'; };
  S.kit=[{id:'h', shirt:hc, trim:dark(hc), shorts:lum(hc)>0.55?'#17181C':hc, socks:hc}, {id:'a', shirt:ac, trim:dark(ac), shorts:lum(ac)>0.55?'#2B3039':ac, socks:ac},
         {id:'hg', shirt:'#F2A81C', trim:'#1B1B1F', shorts:'#1B1B1F', socks:'#F2A81C'}, {id:'ag', shirt:'#3FBF7F', trim:'#16181c', shorts:'#16181c', socks:'#3FBF7F'}];
  S.col=[hc, ac]; S.numCol=[dark(hc), dark(ac)]; }
function nums(){ var c=document.createElement('canvas'); c.width=512; c.height=256; var x=c.getContext('2d'); x.textAlign='center'; x.textBaseline='middle'; x.lineJoin='round';
  S.P.forEach(function(p,i){ var lab=String(p.num==null?'':p.num); if(!lab || lab.length>2){ p.cell=-1; return; } var cx=(i%8)*64+32, cy=Math.floor(i/8)*64+34; x.font='700 '+(lab.length>1?44:50)+'px Anton, Pretendard, sans-serif';
    x.fillStyle=p.gk?'#101216':S.numCol[p.tm]; x.fillText(lab,cx,cy); p.cell=i; }); S.numCv=c; }
function place(){ S.P.forEach(function(p){ p.x=p.hx; p.y=p.hy*0.92+(p.tm?1:-1)*1.5; if(!p.gk && (p.tm?p.y<1.2:p.y>-1.2)) p.y=(p.tm?1:-1)*1.5; p.vx=p.vy=0; p.hd=p.tm?Math.PI:0; p.act=null; p.busy=0; p.down=0; p.runTo=null; p.cheer=0; }); }
function kickoff(tm){ place(); var b=S.ball; b.x=0; b.y=0; b.z=0.14; b.vx=b.vy=b.vz=0; b.own=-1; b.shot=null; b.air=false;
  var dr=tm?-1:1, fw=S.P.filter(function(p){ return p.tm===tm && !p.gk; }).sort(function(a,c){ return (a.hy-c.hy)*dr || Math.abs(c.hx)-Math.abs(a.hx); });
  var k=fw[fw.length-1], k2=fw[fw.length-2]; k.x=0; k.y=(tm?1:-1)*0.5; if(k2){ k2.x=tm?-2.5:2.5; k2.y=(tm?1:-1)*1.2; }
  S.P.forEach(function(p){ if(p.tm!==tm && hyp(p.x,p.y)<10){ var a=Math.atan2(p.x, p.y||(p.tm?1:-1)); p.x=Math.sin(a)*10.5; p.y=Math.cos(a)*10.5; if(p.tm?p.y<2:p.y>-2) p.y=(p.tm?1:-1)*10.5; } });
  give(k); if(tm===0) S.ctrl=k.i; else pickDef(); S.st='kickoff'; S.stT=1.4; S.charge=null; S.pend=null; }
function give(p){ var b=S.ball; b.own=p.i; b.vx=b.vy=b.vz=0; b.z=0.14; b.shot=null; b.air=false; S.lastTouch=p.i; S.lastTeam=p.tm; S.poss=p.tm; if(p.tm===0 && !p.gk) S.ctrl=p.i; }
function flash(m, t){ S.msg=m; S.msgT=t||1.6; }

/* ── 입력 ── */
function onKey(e, dn){ var c=e.code; if(c==='ShiftRight') c='ShiftLeft';
  if(dn && c==='Escape'){ S && !S.over && (S.paused=!S.paused); e.preventDefault(); return; }
  if(dn && c==='F1'){ if(S) S.help=!S.help; e.preventDefault(); return; }
  if(dn && S && S.over && (c==='Enter'||c==='Space')){ finish(); e.preventDefault(); return; }
  if(dn && S && S.paused && c==='KeyX'){ S.quit=true; S.over=true; S.paused=false; finish(); e.preventDefault(); return; }
  for(var k in KEYS) if(KEYS[k]===c){ if(dn){ if(!K[k]){ KP[k]=1; held[k]=S?S.t:0; } K[k]=1; } else { if(K[k]) KR[k]=1; K[k]=0; } e.preventDefault(); return; } }
function inDir(){ var ix=(K.right?1:0)-(K.left?1:0), iy=(K.up?1:0)-(K.down?1:0); if(!ix && !iy) return null; var l=hyp(ix,iy);      /* 화면 오른쪽 = +Y, 화면 위 = −X */
  return [-iy/l, ix/l]; }

/* ── 공 다루기 ── */
function mates(p){ return S.P.filter(function(q){ return q.tm===p.tm && q!==p; }); }
function foes(p){ return S.P.filter(function(q){ return q.tm!==p.tm; }); }
function nearest(list, x, y){ var b=null, bd=1e9; list.forEach(function(q){ var d=hyp(q.x-x,q.y-y); if(d<bd){ bd=d; b=q; } }); return b; }
function goalY(tm){ return tm?-HY:HY; }      /* 그 팀이 공격하는 골 */
function setAct(p, clip, lead, type){ var c=P3_CLIP[clip]; if(!c) return; p.act={clip:clip, tc:S.t+(lead||0), mir:(clip==='kick')?(p.foot!=='L'):(p.foot==='L'), type:type||'kick', ts:S.t+(lead||0)-Math.min(c.tc-c.a, 0.22), te:S.t+(lead||0)+Math.min(c.b-c.tc, 0.55)}; }
function release(p, vx, vy, vz, kind){ var b=S.ball; b.own=-1; b.x=p.x+Math.sin(p.hd)*0.5; b.y=p.y+Math.cos(p.hd)*0.5; b.z=0.14; b.vx=vx; b.vy=vy; b.vz=vz||0; b.air=(vz||0)>0.5; b.shot=null; p.noBall=S.t+0.35; S.lastTouch=p.i; S.lastTeam=p.tm; b.kind=kind; b.from=p.i; }
function kick(p, f, lead){ S.pend={p:p.i, t:S.t+(lead||0.08), f:f}; p.busy=S.t+(lead||0.08)+0.16; }
/* 패스 받을 동료: 조준 방향과 가장 잘 맞는 선수 */
function passTarget(p, dir, thru){ var best=null, bs=-1e9; mates(p).forEach(function(q){ if(q.gk && !thru && hyp(q.x-p.x,q.y-p.y)>30) return; var dx=q.x-p.x, dy=q.y-p.y, d=hyp(dx,dy); if(d<3.5 || d>(thru?48:42)) return;
    var an=Math.abs(wrap(Math.atan2(dx,dy)-Math.atan2(dir[0],dir[1]))); if(an>1.15) return; var sc=-an*26-Math.abs(d-18)*0.25, f=nearest(foes(q), q.x, q.y); if(f) sc+=Math.min(6, hyp(f.x-q.x,f.y-q.y))*0.9;
    if(thru) sc+=(p.tm?-1:1)*(q.y-p.y)*0.25; if(sc>bs){ bs=sc; best=q; } }); return best; }
function doPass(p, dir, pw, thru){ var q=passTarget(p, dir, thru), tx, ty; if(q){ tx=q.x+q.vx*0.35; ty=q.y+q.vy*0.35; if(thru){ var fw=p.tm?-1:1, lead=7+hyp(q.x-p.x,q.y-p.y)*0.22; tx=q.x+dir[0]*lead*0.35; ty=q.y+fw*lead; ty=cl(ty,-HY+3,HY-3); q.runTo=[tx,ty]; q.runT=S.t+2.4; } }
  else { tx=p.x+dir[0]*(12+pw*14); ty=p.y+dir[1]*(12+pw*14); }
  var dx=tx-p.x, dy=ty-p.y, d=Math.max(1,hyp(dx,dy)), an=Math.atan2(dx,dy)+gauss()*(22-p.pas)*0.011, sp=cl(Math.sqrt(2*5.2*d)+3.5+(thru?1.5:0), 9, 27)*(0.9+0.2*pw);
  p.hd=an; setAct(p,'pass',0.07); kick(p, function(){ release(p, Math.sin(an)*sp, Math.cos(an)*sp, 0, 'pass'); if(q && q.tm===0){ S.recv=q.i; S.recvT=S.t+3; } }, 0.07); }
function doLob(p, dir, pw){ var fw=p.tm?-1:1, gy=goalY(p.tm), wide=Math.abs(p.x)>14 && Math.abs(gy-p.y)<30, q=null, tx, ty;
  if(wide){ var box=mates(p).filter(function(m){ return !m.gk && Math.abs(gy-m.y)<20 && Math.abs(m.x)<17; }).sort(function(a,b){ return (b.hea+b.cm*0.05)-(a.hea+a.cm*0.05); }); q=box[0]||null; }
  if(!q) q=passTarget(p, dir, false);
  if(q){ tx=q.x+q.vx*0.9; ty=q.y+q.vy*0.9; if(wide){ tx=cl(q.x,-9,9)*0.8+(p.x>0?-1:1)*1.5; ty=gy-fw*(7+rnd()*5); q.runTo=[tx,ty]; q.runT=S.t+2.2; } } else { tx=p.x+dir[0]*(22+pw*18); ty=p.y+dir[1]*(22+pw*18); }
  var dx=tx-p.x, dy=ty-p.y, d=cl(hyp(dx,dy),8,60), an=Math.atan2(dx,dy)+gauss()*(23-p.pas)*0.014, T=cl(0.55+d*0.034,0.7,2.4), hs=d/T, vz=0.5*G*T;
  p.hd=an; setAct(p,'strike',0.1); kick(p, function(){ release(p, Math.sin(an)*hs, Math.cos(an)*hs, vz, wide?'cross':'lob'); if(q && q.tm===0){ S.recv=q.i; S.recvT=S.t+3.5; } }, 0.1); }
function doShot(p, dir, pw, finesse, head){ var gy=goalY(p.tm), dy=gy-p.y, lat=dir?dir[0]:0, tx=Math.abs(lat)>0.35?(lat>0?1:-1)*(GW-0.75):(rnd()<0.5?-1:1)*(1.2+rnd()*1.6), d=hyp(tx-p.x, dy);
  var wkF=(rnd()<0.4)?(5-p.wk)*0.035:0, sig=(0.03+(20-p.sht)*0.0055+wkF)*(1+pw*pw*0.9)*(finesse?0.6:1)*(head?1.5:1)*cl(d/18,0.55,2.2);
  var an=Math.atan2(tx-p.x, dy)+gauss()*sig, sp=head?(13+p.hea*0.35):(17+pw*13+p.pwr*0.22)*(finesse?0.84:1), T=d/sp, vz=head?(0.5+rnd()*2):cl((0.6+pw*5.2+gauss()*1.3*(pw>0.9?2:1))*cl(d/20,0.5,1.4),0,11);
  S.shots[p.tm]++; p.hd=an;
  if(head){ var b=S.ball; b.vx=Math.sin(an)*sp; b.vy=Math.cos(an)*sp; b.vz=vz; b.own=-1; b.air=true; S.lastTouch=p.i; S.lastTeam=p.tm; p.noBall=S.t+0.4; b.shot={tm:p.tm, t:S.t, sp:sp}; setAct(p,'header',0,'head'); return; }
  setAct(p, pw>0.7?'strike':'pass', 0.1); kick(p, function(){ release(p, Math.sin(an)*sp, Math.cos(an)*sp, vz, 'shot'); S.ball.shot={tm:p.tm, t:S.t, sp:sp}; }, 0.1); }
function tackle(p, slide){ var b=S.ball, c=b.own>=0?S.P[b.own]:null; if(p.busy>S.t || p.down>S.t || S.st!=='play') return;
  if(slide){ setAct(p,'tackle',0.32,'slide'); p.busy=S.t+1.25; p.down=S.t+1.2; p.slide={t0:S.t, hd:p.hd, hit:false}; return; }
  setAct(p,'kick',0.08,'poke'); p.busy=S.t+0.42; p.tk=S.t+0.1; }
function resolveTackle(p, slide){ var b=S.ball, c=b.own>=0?S.P[b.own]:null, d=hyp(b.x-p.x,b.y-p.y);
  if(c && c.tm!==p.tm && !c.gk && d<(slide?1.5:1.7)){ var pr=(slide?0.62:0.46)+(p.def-c.dri)*0.03+(c.sprint?0.12:0)-(c.shield?0.16:0)-(c.feint>S.t?0.35:0)+(p.tm===1?-0.07+S.diff*0.04:0.03), behind=Math.abs(wrap(p.hd-c.hd))<1.0;
    if(rnd()<pr){ b.own=-1; b.vx=Math.sin(p.hd)*(slide?7:2.5)+p.vx*0.5; b.vy=Math.cos(p.hd)*(slide?7:2.5)+p.vy*0.5; b.vz=0; c.noBall=S.t+0.7; c.busy=S.t+0.35; S.lastTouch=p.i; S.lastTeam=p.tm; if(slide && behind && rnd()<0.45){ foul(p,c); } return true; }
    if(slide && rnd()<(behind?0.75:0.4)){ foul(p,c); return false; }
    p.busy=Math.max(p.busy, S.t+0.5); }
  return false; }
function foul(p, c){ setAct(c,'trip',0,'fall'); c.down=S.t+1.2; var inBox=Math.abs(c.x)<20.16 && Math.abs(goalY(c.tm)-c.y)<16.5;
  S.restart={type:inBox?'pk':'fk', tm:c.tm, x:c.x, y:c.y, t:S.t+1.4}; S.st='dead'; flash(inBox?'페널티킥!':'반칙 — 프리킥', 1.4); }

/* ── 판정: 골 · 아웃 ── */
function checkOut(){ var b=S.ball; if(S.st!=='play') return;
  if(Math.abs(b.y)>HY){ var top=b.y>0, inGoal=Math.abs(b.x)<GW && b.z<GH;
    if(inGoal){ var tm=top?0:1; S.score[tm]++; S.on[tm]++; var sc=S.P[S.lastTouch]; S.stats.sc.push({tm:tm, n:(sc && sc.tm===tm)?sc.n:'자책골', m:Math.min(90, Math.floor(S.clock))}); S.P.forEach(function(p){ if(p.tm===tm) p.cheer=S.t; });
      flash('GOAL!  '+((sc && sc.tm===tm)?sc.n:'자책골'), 2.6); S.st='dead'; S.restart={type:'ko', tm:1-tm, t:S.t+2.7}; b.vy*=0.2; b.vx*=0.3; return; }
    var atk=top?0:1; if(S.lastTeam===atk){ S.restart={type:'gk', tm:1-atk, t:S.t+1.0}; flash('골킥',1); } else { S.restart={type:'ck', tm:atk, x:(b.x>0?1:-1)*(HX-1.2), y:(top?1:-1)*(HY-1.2), t:S.t+1.2}; flash('코너킥',1.2); }
    S.st='dead'; return; }
  if(Math.abs(b.x)>HX){ S.restart={type:'ti', tm:1-S.lastTeam, x:(b.x>0?1:-1)*(HX-1.1), y:cl(b.y,-HY+2,HY-2), t:S.t+0.9}; S.st='dead'; flash('스로인',0.9); } }
function doRestart(){ var r=S.restart, b=S.ball; S.restart=null; S.charge=null; S.pend=null; b.vx=b.vy=b.vz=0; b.z=0.14; b.shot=null; b.air=false; S.P.forEach(function(p){ p.act=null; p.busy=0; p.down=0; p.slide=null; p.runTo=null; });
  if(r.type==='ko'){ kickoff(r.tm); return; }
  var team=S.P.filter(function(p){ return p.tm===r.tm; }), k;
  if(r.type==='gk'){ k=team.filter(function(p){ return p.gk; })[0]; k.x=(rnd()<0.5?-1:1)*4; k.y=(r.tm?1:-1)*(HY-5.5); S.P.forEach(function(p){ if(p!==k){ p.x=p.hx*0.9; p.y=cl(p.hy*0.75+(r.tm?-6:6)*(p.tm===r.tm?0.3:1), -HY+8, HY-8); } }); }
  else if(r.type==='pk'){ var gy=goalY(r.tm), fw=r.tm?-1:1; k=team.filter(function(p){ return !p.gk; }).sort(function(a,c){ return c.sht-a.sht; })[0]; k.x=0; k.y=gy-fw*11.6; S.P.forEach(function(p){ if(p!==k && !(p.gk && p.tm!==r.tm)){ p.x=p.hx*0.7+(p.tm?2:-2); p.y=gy-fw*(21+Math.abs(p.hx)*0.15); } if(p.gk && p.tm!==r.tm){ p.x=0; p.y=gy-fw*0.4; } }); S.pk={tm:r.tm, k:k.i}; }
  else { k=nearest(team.filter(function(p){ return !p.gk; }), r.x, r.y); k.x=r.x; k.y=r.y; if(r.type==='ck'){ var gy2=goalY(r.tm), fw2=r.tm?-1:1, n=0; S.P.forEach(function(p){ if(p===k || p.gk) return; if(p.tm===r.tm){ if(Math.abs(p.hy-(-gy2))>40 || n>=5) return; n++; p.x=(n-3)*3.2; p.y=gy2-fw2*(6+n*1.4); } else { p.x=cl(p.hx*0.4,-9,9); p.y=gy2-fw2*(3+Math.abs(p.hx)*0.25); } }); }
    else S.P.forEach(function(p){ if(p!==k && p.tm!==r.tm && hyp(p.x-r.x,p.y-r.y)<(r.type==='fk'?9:4)){ var a=Math.atan2(p.x-r.x,p.y-r.y); p.x=r.x+Math.sin(a)*(r.type==='fk'?9.2:4); p.y=r.y+Math.cos(a)*(r.type==='fk'?9.2:4); } }); }
  k.hd=(r.type==='ti'||r.type==='ck')?Math.atan2(-k.x, (r.type==='ck'?-1:0.4)*(goalY(r.tm)>0?1:-1)*Math.abs(k.x)):Math.atan2(-k.x*0.3, goalY(r.tm)-k.y); give(k); if(k.gk) k.holdT=S.t+1.4; if(r.tm===1) pickDef(); S.st='set'; S.stT=r.tm===0?6:1.1; S.setTm=r.tm; }

/* ── 사람이 조종하는 선수 고르기 ── */
function pickDef(excl){ var b=S.ball, best=null, bs=1e9; S.P.forEach(function(p){ if(p.tm!==0 || p.gk || p.down>S.t || (excl!=null && p.i===excl)) return; var tx=b.x+b.vx*0.4, ty=b.y+b.vy*0.4, d=hyp(p.x-tx,p.y-ty)+(p.y>ty?4:0); if(d<bs){ bs=d; best=p; } }); if(best) S.ctrl=best.i; }

/* ── 한 스텝 ── */
function moveTo(p, tx, ty, sp, dt){ var dx=tx-p.x, dy=ty-p.y, d=hyp(dx,dy), want=d<0.25?0:Math.min(sp, d*4), ux=d>1e-6?dx/d:0, uy=d>1e-6?dy/d:0; steer(p, ux*want, uy*want, dt); }
function steer(p, wx, wy, dt){ if(p.down>S.t){ wx=wy=0; } var a=(7+p.ac*0.45)*dt, dx=wx-p.vx, dy=wy-p.vy, d=hyp(dx,dy); if(d>a){ dx*=a/d; dy*=a/d; } p.vx+=dx; p.vy+=dy; }
function userStep(p, dt){ var b=S.ball, has=b.own===p.i, dir=inDir(), now=S.t;
  p.sprint=!!K.sprint && !K.slow; p.shield=has && !!K.slow; var sp=vmax(p)*(p.sprint?1:0.72)*(K.slow?0.5:1)*(has?(p.sprint?0.93:0.9):1);
  if(p.busy>now || p.down>now){ steer(p, p.vx*0.4, p.vy*0.4, dt); }
  else if(dir) steer(p, dir[0]*sp, dir[1]*sp, dt); else if(!has && S.recv===p.i && S.recvT>now && b.own<0){ var T=cl(hyp(b.x-p.x,b.y-p.y)/Math.max(6,hyp(b.vx,b.vy)),0,0.9); moveTo(p, b.x+b.vx*T*0.6, b.y+b.vy*T*0.6, vmax(p)*0.8, dt); } else steer(p, 0, 0, dt);
  var aim=dir||[Math.sin(p.hd), Math.cos(p.hd)];
  if(S.st==='set' && S.setTm===0 && has) steer(p,0,0,dt), p.vx=p.vy=0;
  if(has && p.busy<=now){
    ['pass','thru','lob','shoot'].forEach(function(k){ if(KP[k] && !S.charge) S.charge={k:k, t:now}; });
    if(S.charge && (KR[S.charge.k] || now-S.charge.t>1.0)){ var pw=cl((now-S.charge.t)/0.8,0,1), k=S.charge.k; S.charge=null;
      if(k==='pass') doPass(p, aim, pw, false); else if(k==='thru') doPass(p, aim, pw, true); else if(k==='lob') doLob(p, aim, pw); else doShot(p, dir, cl(0.3+pw*0.9,0.3,1), !!K.fin, false); S.st='play'; }
    if(KP.skill && !S.charge){ p.feint=now+0.45; setAct(p,'step',0.02,'skill'); } }
  else if(!has){ S.charge=null;
    if(b.own>=0 && S.P[b.own].tm===1 || b.own<0){
      if(KP.pass){ pickDef(p.i); }
      if(KP.shoot){ if(b.z>1.25 && hyp(b.x-p.x,b.y-p.y)<1.6 && Math.abs(goalY(0)-p.y)<24){ doShot(p, dir, 0.6, false, true); } else tackle(p, false); }
      if(KP.lob) tackle(p, true);
      if(KP.thru){ var g=S.P[0]; g.rush=now+2.2; }
      if(KP.call){ S.callT=now+3; } } } }
function aiCarrier(p, dt){ var b=S.ball, now=S.t, gy=goalY(p.tm), fw=p.tm?-1:1, dG=hyp(p.x, gy-p.y), f=nearest(foes(p).filter(function(q){ return !q.gk; }), p.x, p.y), fd=f?hyp(f.x-p.x,f.y-p.y):99;
  if(p.gk){ if(now>(p.holdT||0) && p.busy<=now && !S.pend){ var dir=[0,fw], q=passTarget(p,[(rnd()-0.5)*1.2,fw],false); if(q && rnd()<0.75) doPass(p,[q.x-p.x,q.y-p.y].map(function(v,i,a){ return v/Math.max(1,hyp(a[0],a[1])); }),0.5,false); else doLob(p,dir,0.9); S.st='play'; } steer(p,0,0,dt); return; }
  if(S.st==='set'){ if(S.stT<=0){ if(S.pk && S.pk.k===p.i){ doShot(p,[rnd()<0.5?-1:1,0],0.75,false,false); } else if(Math.abs(gy-p.y)<4 && Math.abs(p.x)>28) doLob(p,[0,fw],0.6); else { var q2=passTarget(p,[-p.x*0.02,fw],false); if(q2) doPass(p,[q2.x-p.x,q2.y-p.y].map(function(v,i,a){ return v/Math.max(1,hyp(a[0],a[1])); }),0.4,false); else doLob(p,[0,fw],0.7); } S.st='play'; } p.vx=p.vy=0; return; }
  if(p.busy>now) return;
  p.think=(p.think||0)-dt; var act=null;
  if(p.think<=0){ p.think=0.22+rnd()*0.16-(S.diff*0.04);
    var ang=Math.abs(Math.atan2(p.x, Math.abs(gy-p.y)));
    if(dG<(22+p.sht*0.35) && ang<1.05 && rnd()<(dG<14?0.75:0.32)+(fd<2.5?0.2:0)) act='shoot';
    else if(fd<3.2 && rnd()<0.62 || rnd()<0.07){ act='pass'; }
    else if(Math.abs(p.x)>18 && Math.abs(gy-p.y)<22 && rnd()<0.35) act='cross'; }
  if(act==='shoot'){ doShot(p, [(-p.x*0.1)+(rnd()<0.5?-0.6:0.6),0], cl(0.45+rnd()*0.45,0.3,1), false, false); return; }
  if(act==='cross'){ doLob(p,[0,fw],0.6); return; }
  if(act==='pass'){ var dirp=[(rnd()-0.5)*1.4, fw*(0.3+rnd()*0.9)], l=hyp(dirp[0],dirp[1]); dirp=[dirp[0]/l,dirp[1]/l]; var q3=passTarget(p,dirp,rnd()<0.25); if(q3){ doPass(p,[q3.x-p.x,q3.y-p.y].map(function(v,i,a){ return v/Math.max(1,hyp(a[0],a[1])); }),0.5,rnd()<0.22); return; } }
  var tx=cl(p.x*0.6, -GW*2, GW*2), ty=gy-fw*8, dx=tx-p.x, dy=ty-p.y, d=Math.max(1,hyp(dx,dy)), ux=dx/d, uy=dy/d;
  if(f && fd<6){ var rx=f.x-p.x, ry=f.y-p.y, ahead=(rx*ux+ry*uy)>0; if(ahead){ var side=(ux*ry-uy*rx)>0?-1:1, k=cl((6-fd)/6,0,1)*1.1; if(Math.abs(p.x)>HX-4) side=p.x>0?(ux*0-uy*-1>0?side:side):side; ux+=-uy*side*k; uy+=ux*side*k*0.2; var l2=hyp(ux,uy)||1; ux/=l2; uy/=l2; } }
  if(Math.abs(p.x+ux*3)>HX-1.5) ux=-Math.abs(ux)*(p.x>0?1:-1);
  p.sprint=fd>4; var sp=vmax(p)*(p.sprint?0.96:0.8)*0.92; steer(p, ux*sp, uy*sp, dt); }
function aiOff(p, dt){ var b=S.ball, now=S.t, fw=p.tm?-1:1, atk=S.poss===p.tm, bx=b.x, by=b.y, sh=cl(by*fw,-40,40);
  if(p.runTo && p.runT>now){ moveTo(p, p.runTo[0], p.runTo[1], vmax(p), dt); if(hyp(p.x-p.runTo[0],p.y-p.runTo[1])<1.2) p.runTo=null; return; }
  var hy=p.hy*fw, role=hy, ty=(hy+sh*(role>0?0.62:0.5)+(atk?(role>-5?9:5):-5)), tx=p.hx*(atk?1.0:0.82)+bx*(atk?0.22:0.34);
  ty=cl(ty, -HY+10, HY-(atk?4:14)); if(!atk){ var gyOwn=-HY; ty=Math.min(ty, Math.max(by*fw-2, role)+ (role<-25?0:6)); }
  moveTo(p, cl(tx,-HX+1.5,HX-1.5), ty*fw, vmax(p)*(atk?0.74:0.8), dt); }
function aiDefend(tm, dt){ var b=S.ball, c=b.own>=0?S.P[b.own]:null, now=S.t, fw=tm?-1:1, gyOwn=-goalY(tm), list=S.P.filter(function(p){ return p.tm===tm && !p.gk && p.down<=now && !(tm===0 && p.i===S.ctrl && !S.auto); });
  var tx=b.x+b.vx*0.35, ty=b.y+b.vy*0.35; list.sort(function(a,d){ return hyp(a.x-tx,a.y-ty)-hyp(d.x-tx,d.y-ty); });
  var nPress=(tm===0)?1:1+(S.diff>1?1:0), contain=(tm===0 && !S.auto && !(S.callT>now)); if(tm===0 && c===null) nPress=0;
  list.forEach(function(p,k){ p.press=false;
    if(c===null && k===0 && !(tm===0 && !S.auto)){ moveTo(p, tx, ty, vmax(p), dt); return; }
    if(k<nPress && c){ p.press=true; var gx=0-c.x, gy=gyOwn-c.y, gl=Math.max(1,hyp(gx,gy)), off=contain?3.4:(k===0?0.9:3.2), px=c.x+gx/gl*off+c.vx*0.25, py=c.y+gy/gl*off+c.vy*0.25; moveTo(p, px, py, vmax(p)*0.97, dt);
      if(k===0 && !contain && hyp(c.x-p.x,c.y-p.y)<1.5 && p.busy<=now && now>(p.nextTk||0)){ p.nextTk=now+0.55-S.diff*0.08+rnd()*0.4; if(rnd()<0.55+S.diff*0.12) tackle(p, false); }
      return; }
    aiOff(p, dt); }); }
function gkStep(p, dt){ var b=S.ball, now=S.t, gy=-goalY(p.tm), fw=p.tm?-1:1, has=b.own===p.i;
  if(has) return; if(p.dive && now<p.dive.t1){ var u=cl((now-p.dive.t0)/(p.dive.t1-p.dive.t0),0,1); p.x=p.dive.x0+(p.dive.x1-p.dive.x0)*u; p.vx=p.vy=0; return; } p.dive=null;
  if(p.down>now){ steer(p,0,0,dt); return; }
  var dB=hyp(b.x-p.x,b.y-p.y), c=b.own>=0?S.P[b.own]:null, rush=(p.rush>now) || (c && c.tm!==p.tm && hyp(c.x, c.y-gy)<15 && Math.abs(c.x)<12 && p.tm===1) || (b.own<0 && hyp(b.x,b.y-gy)<13 && hyp(b.vx,b.vy)<9 && !b.shot);
  if(rush && S.st==='play'){ moveTo(p, b.x, b.y, vmax(p)*0.95, dt); if(c && c.tm!==p.tm && dB<1.6 && rnd()<0.12+p.gkv*0.012){ give(p); p.holdT=now+1.3; } return; }
  var ax=cl(b.x*0.42,-GW+0.4,GW-0.4), dd=cl(hyp(b.x,b.y-gy),0,60), out=cl(1.2+dd*0.09,1.2,5.5), ay=gy+fw*out; moveTo(p, ax, ay, vmax(p)*0.8, dt); p.hd=Math.atan2(b.x-p.x,b.y-p.y); }
/* 슛이 골문으로 올 때 골키퍼 판정 */
function gkSave(){ var b=S.ball, sh=b.shot; if(!sh || sh.done) return; var tm=1-sh.tm, g=S.P[tm*11], gy=-goalY(tm), fw=tm?-1:1; if(!g || !g.gk){ g=S.P.filter(function(p){ return p.tm===tm && p.gk; })[0]; if(!g) return; }
  if(!sh.plan){ var vy=b.vy; if(vy*fw>=0){ sh.done=true; return; } var T=(g.y-b.y)/vy; if(T<0 || T>2.5){ return; } var x=b.x+b.vx*T, z=Math.max(0.14, b.z+b.vz*T-0.5*G*T*T); if(Math.abs(x)>GW+1.4 || z>GH+0.8){ sh.plan={miss:1}; sh.done=true; return; }
    var react=0.30-g.gkv*0.007, reach=Math.max(0,T-react)*(3.2+g.gkv*0.12)+1.9, dxg=x-g.x, need=Math.abs(dxg), can=need<reach && z<2.7+g.cm*0.002, corner=cl(need/GW,0,1), pr=can?cl(0.52+g.gkv*0.021-sh.sp*0.007-corner*0.16-(z>1.9?0.08:0)+(T>0.7?0.1:0), 0.08, 0.96):0;
    sh.plan={T:S.t+T, x:x, z:z, ok:rnd()<pr, far:need>0.9}; if(need>0.7){ g.dive={t0:S.t+Math.max(0,T-0.42), t1:S.t+T, x0:g.x, x1:g.x+cl(dxg,-reach,reach)*0.92}; var hi=z>1.2, clip=hi?'gkdive2':'gkdive', right=dxg*fw<0; setAct(g, clip, T, 'dive'); g.act.mir=hi?!right:right; g.act.te=S.t+T+1.5; g.busy=S.t+T+1.0; g.down=S.t+T+0.9; }
    else { setAct(g, z>1.5?'gkjump':(z>0.7?'gkcatchh':'gkcatch'), T, 'dive'); g.act.te=S.t+T+0.7; } }
  if(sh.plan && !sh.plan.miss && S.t>=sh.plan.T-0.02){ sh.done=true; if(sh.plan.ok){ S.on[sh.tm]++; if(!sh.plan.far && sh.sp<26){ give(g); g.holdT=S.t+1.4; flash('선방!',1); } else { b.vy=-b.vy*0.25+fw*(2+rnd()*3); b.vx=(sh.plan.x>g.x?1:-1)*(4+rnd()*5); b.vz=2+rnd()*3; S.lastTouch=g.i; S.lastTeam=g.tm; b.shot=null; flash('선방!',1); } } } }
function ballStep(dt){ var b=S.ball, now=S.t;
  if(S.pend && now>=S.pend.t){ var f=S.pend.f, pp=S.P[S.pend.p]; S.pend=null; if(b.own===pp.i) f(); }
  if(b.own>=0){ var p=S.P[b.own], off=0.48+(p.sprint?0.12:0)+(p.gk?-0.2:0); b.x=p.x+Math.sin(p.hd)*off; b.y=p.y+Math.cos(p.hd)*off; b.z=p.gk?1.0:0.14; b.vx=p.vx; b.vy=p.vy; b.spin+=hyp(p.vx,p.vy)*dt/0.14; S.possT[p.tm]+=dt; return; }
  b.x+=b.vx*dt; b.y+=b.vy*dt; b.z+=b.vz*dt; var sp=hyp(b.vx,b.vy); b.spin+=sp*dt/0.14; if(sp>0.2){ b.ax=b.vy/sp; b.ay=-b.vx/sp; }
  if(b.z>0.14 || b.vz>0){ b.vz-=G*dt; b.vx*=1-0.12*dt; b.vy*=1-0.12*dt; if(b.z<=0.14 && b.vz<0){ b.z=0.14; b.vz=-b.vz*0.52; b.vx*=0.78; b.vy*=0.78; if(b.vz<1.2){ b.vz=0; b.air=false; } } }
  else { b.z=0.14; var dec=5.2*dt; if(sp<=dec){ b.vx=b.vy=0; } else { b.vx-=b.vx/sp*dec; b.vy-=b.vy/sp*dec; } }
  /* 골대 */
  if(Math.abs(b.y)>HY-0.15 && Math.abs(b.y)<HY+0.3){ if((Math.abs(Math.abs(b.x)-GW)<0.16 && b.z<GH) || (Math.abs(b.x)<GW && Math.abs(b.z-GH)<0.16)){ b.vy=-b.vy*0.55; b.vx*=0.7; b.y=(b.y>0?1:-1)*(HY-0.2); flash('골대!',1); b.shot=null; } }
  gkSave();
  /* 공 잡기 */
  if(S.st!=='play' && S.st!=='kickoff') return; var best=null, bd=1e9;
  S.P.forEach(function(p){ if(p.noBall>now || p.down>now) return; var d=hyp(p.x-b.x,p.y-b.y), r=p.gk?(1.3+(b.z<2.4?0.5:0)):0.95; if(b.z>(p.gk?2.6:1.15)) return; if(d<r && d<bd){ bd=d; best=p; } });
  if(best){ var spd=Math.hypot(b.vx,b.vy,b.vz), ctrl=best.gk?26:13+best.dri*0.55; if(b.shot && !b.shot.done && best.tm!==b.shot.tm && !best.gk){ b.vx=-b.vx*0.3+gauss()*3; b.vy=-b.vy*0.3; b.shot=null; S.lastTouch=best.i; S.lastTeam=best.tm; best.noBall=now+0.3; flash('수비 차단',0.8); return; }
    if(spd>ctrl && !best.gk){ b.vx=b.vx*0.35+gauss()*1.5; b.vy=b.vy*0.35+gauss()*1.5; b.vz=0; best.noBall=now+0.25; S.lastTouch=best.i; S.lastTeam=best.tm; return; }
    var was=S.poss; give(best); if(best.gk) best.holdT=now+1.2; if(best.tm===1 && was!==1) pickDef(); } }
function step(dt){ var now=S.t; S.t+=dt; var b=S.ball;
  if(S.st==='kickoff'){ S.stT-=dt; if(S.stT<=0) S.st='play'; }
  if(S.st==='set' && b.own<0 && !S.pend) S.st='play';
  if(S.st==='set'){ S.stT-=dt; if(S.stT<=0 && S.setTm===0 && b.own>=0 && S.P[b.own].tm===0){ var k=S.P[b.own]; doPass(k,[Math.sin(k.hd),Math.cos(k.hd)],0.4,false); S.st='play'; } }
  if(S.st==='dead'){ S.P.forEach(function(p){ if(p.cheer) steer(p,0,0,dt); else steer(p, p.vx*0.6, p.vy*0.6, dt); p.x+=p.vx*dt; p.y+=p.vy*dt; }); ballStep(dt); if(S.restart && S.t>=S.restart.t){ if(S.endHalf){ S.endHalf=false; halfEnd(); } else doRestart(); } return; }
  if(S.st==='play'){ S.clock+=dt*45/S.halfLen; var lim=S.half===1?45:90; if(S.clock>=lim && (b.own<0 || Math.abs(b.y)<30 || S.clock>lim+2)){ S.clock=lim; S.st='dead'; S.endHalf=true; S.restart={type:'half', t:S.t+1.6}; flash(S.half===1?'전반 종료':'경기 종료', 1.6); return; } }
  var c=b.own>=0?S.P[b.own]:null; if(c) S.poss=c.tm;
  if(c && c.tm===0 && !c.gk) S.ctrl=c.i; if(S.recv!=null && S.recvT<S.t) S.recv=null;
  var u=S.P[S.ctrl];
  S.P.forEach(function(p){ p.sprint=false; p.shield=false;
    if(p.slide){ var e=S.t-p.slide.t0; if(e<0.6){ var v=e<0.12?4:10*(1-e/0.6); p.vx=Math.sin(p.slide.hd)*v; p.vy=Math.cos(p.slide.hd)*v; if(!p.slide.hit && e>0.12 && hyp(b.x-p.x,b.y-p.y)<1.5){ p.slide.hit=true; resolveTackle(p,true); } } else { p.vx*=0.8; p.vy*=0.8; if(e>1.2) p.slide=null; } }
    else if(p.tk && S.t>=p.tk){ p.tk=0; resolveTackle(p,false); }
    if(p.slide){ }
    else if(p.gk && !(b.own===p.i)) gkStep(p, dt);
    else if(p.tm===0 && p.i===S.ctrl && !p.gk && !S.auto) userStep(p, dt);
    else if(b.own===p.i){ if(p.tm===0 && p.gk){ if(S.t>(p.holdT||0) && p.busy<=S.t && !S.pend){ var q=passTarget(p,[0,1],false); if(q) doPass(p,[q.x-p.x,q.y-p.y].map(function(v,i,a){ return v/Math.max(1,hyp(a[0],a[1])); }),0.5,false); else doLob(p,[0,1],0.8); S.st='play'; } steer(p,0,0,dt); } else if(p.tm===1 || S.auto) aiCarrier(p, dt); }
  });
  [0,1].forEach(function(tm){ if(S.poss===tm && c){ S.P.forEach(function(p){ if(p.tm===tm && !p.gk && p!==c && !(tm===0 && p.i===S.ctrl && !S.auto) && !p.slide && p.down<=S.t) aiOff(p, dt); }); } else aiDefend(tm, dt); });
  /* 움직임 · 겹침 */
  S.P.forEach(function(p){ var sp=hyp(p.vx,p.vy); p.x+=p.vx*dt; p.y+=p.vy*dt; p.x=cl(p.x,-HX-2,HX+2); p.y=cl(p.y,-HY-2,HY+2);
    if(sp>0.6 && !(p.act && S.t<p.act.te && p.act.type!=='skill') && !p.dive){ var want=Math.atan2(p.vx,p.vy); if(p.tm===0 && p.i===S.ctrl && K.slow && b.own!==p.i) want=Math.atan2(b.x-p.x,b.y-p.y); p.hd+=wrap(want-p.hd)*Math.min(1, dt*(7+p.agi*0.5)); }
    p.ph=(p.ph+dt*cl(sp/2.5,0,2.7)/(52/30))%1; });
  for(var i=0;i<22;i++) for(var j=i+1;j<22;j++){ var a=S.P[i], d2=S.P[j], dx=d2.x-a.x, dy=d2.y-a.y, d=hyp(dx,dy); if(d<0.62 && d>1e-4){ var k2=(0.62-d)/2, wa=a.str/(a.str+d2.str); dx/=d; dy/=d; a.x-=dx*k2*(1-wa)*2*0.5; a.y-=dy*k2*(1-wa)*2*0.5; d2.x+=dx*k2*wa*2*0.5; d2.y+=dy*k2*wa*2*0.5; } }
  ballStep(dt); checkOut(); }
function halfEnd(){ if(S.half===1){ S.half=2; S.clock=45; kickoff(1); flash('후반 시작',1.4); } else { S.over=true; S.st='end'; } }
function finish(){ if(S.sent) return; S.sent=true; post({t:'fm-play-end', quit:!!S.quit, score:S.score, shots:S.shots, on:S.on, poss:Math.round(S.possT[0]/Math.max(1,S.possT[0]+S.possT[1])*100), sc:S.stats.sc}); }

/* ── 그리기 ── */
function pose(p, t){ var A=P3.A, q=A.q0, h=A.h0, b=S.ball, sp=hyp(p.vx,p.vy), al=cl(1-hyp(b.x-p.x,b.y-p.y)/30,0.2,1), mv=cl(sp/2.2,0,1), aw=0;
  p3Idle_(p.T, t, al, q, h);
  if(mv>0.02){ p3Sample_(A.clips.jog, p.ph*P3_CLIP.jog.loop, P3_CLIP.jog.loop, A.q1, A.h1); p3Mix_(q, h, A.q1, A.h1, mv); }
  var e=p.act; if(e && t>=e.ts && t<=e.te){ var c=P3_CLIP[e.clip], fi=c.fi||0.12, fo=c.fo||0.25; aw=Math.min(p3Sm_((t-e.ts)/fi), p3Sm_((e.te-t)/fo)); var ct=Math.max(c.a||0, c.tc+(t-e.tc));
    if(c.proc){ A.q1.set(q); A.h1[0]=h[0]; A.h1[1]=h[1]; A.h1[2]=h[2]; p3Proc_(e.clip, A.q1, A.h1, t-e.tc, e); p3Mix_(q, h, A.q1, A.h1, aw); }
    else { var cc=A.clips[e.clip+(e.mir?'_m':'')]||A.clips[e.clip]; if(cc){ p3Sample_(cc, ct*A.fps, 0, A.q1, A.h1); if(e.type==='dive'||e.type==='slide'||e.type==='fall'){ A.h1[0]*=0.25; A.h1[2]*=0.25; } else { A.h1[0]*=0.2; A.h1[2]*=0.2; } p3Mix_(q, h, A.q1, A.h1, aw); } } }
  var ln=cl(sp/9,0,1)*(1-aw); if(ln){ p3Turn_(q, A.B.hips, 0, ln*0.2); p3Turn_(q, A.B.spine1, 0, ln*0.14); }
  if(p.cheer && t-p.cheer<2.6){ var cw=p3Sm_((t-p.cheer)/0.3)*p3Sm_((p.cheer+2.6-t)/0.4); p3Cheer_(q, 1+Math.floor(p.seed*3), cw*(1-mv*0.5), t, p.seed); }
  if(!aw){ var dx=b.x-p.x, dy=b.y-p.y, d=hyp(dx,dy); if(d>1){ var yaw=cl(-wrap(Math.atan2(dx,dy)-p.hd),-1.1,1.1)*(1-0.5*mv); p3Turn_(q, A.B.neck, 1, yaw*0.34); p3Turn_(q, A.B.head, 1, yaw*0.44); } }
  p3FK_(q, h); }
function camera(){ var b=S.ball, c=S.cam, tx=cl(b.x*0.62,-16,16)+5, ty=cl(b.y,-HY+22,HY-22); c.x+=(tx-c.x)*0.06; c.y+=(ty-c.y)*0.09;
  return tvCam_({tx:c.x, ty:c.y, tz:0, dist:R.dist, elev:0.56, yaw:-Math.PI/2}, R); }
function ring(c, p, col, r){ if(tvPoly_(ctx, c, tvCircle_(p.x, p.y, r, 18))){ ctx.strokeStyle=col; ctx.lineWidth=Math.max(2, R.u*3.2); ctx.stroke(); } }
function draw(){ var W=R.W, H=R.H, c=camera(), t=S.t, b=S.ball, i, p;
  ctx.setTransform(R.dpr,0,0,R.dpr,0,0); tvPitch3_(ctx, c, R);
  var u=S.P[S.ctrl]; if(u && !S.over){ ring(c, u, '#FFD34D', 0.95); if(S.charge && b.own===u.i){ var pw=cl((t-S.charge.t)/0.8,0,1), q=tvP_(c,u.x,u.y,0); if(q){ ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillRect(q.x-26,q.y+14,52,7); ctx.fillStyle=pw>0.9?'#ff5b6e':'#FFD34D'; ctx.fillRect(q.x-25,q.y+15,50*pw,5); } } }
  if(b.own>=0 && S.P[b.own].tm===1) ring(c, S.P[b.own], 'rgba(255,90,110,.8)', 0.8);
  if(b.z>0.6){ var sh=tvP_(c,b.x,b.y,0); if(sh){ ctx.fillStyle='rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(sh.x,sh.y,sh.s*0.22,sh.s*0.1,0,0,Math.PI*2); ctx.fill(); } }
  var pw2=Math.round(W*R.dpr), ph2=Math.round(H*R.dpr), cap=Math.sqrt(2400000/(pw2*ph2)); if(cap<1){ pw2=Math.round(pw2*cap); ph2=Math.round(ph2*cap); }
  if(!S.pool) S.pool=[]; var A=P3.A;
  for(i=0;i<22;i++){ p=S.P[i]; pose(p, t); if(!S.pool[i]) S.pool[i]=new Float32Array(A.nb*12); S.pool[i].set(A.pal); }
  if(p3Begin_(c, W, H, pw2, ph2)){ p3Pass_(0.34);
    for(i=0;i<22;i++){ p=S.P[i]; p3DrawBody_(p.x, p.y, p.hd, PS*p.T.sc, S.pool[i], p.T.wd); }
    var br=0.11*PS*1.18; p3DrawBall_(b.x, b.y, Math.max(br,b.z), br, 1, 0, 0);
    p3Pass_(0); p3NumTex_(S.numCv); var last='';
    for(i=0;i<22;i++){ p=S.P[i]; var kit=S.kit[p.gk?2+p.tm:p.tm]; if(kit.id!==last){ p3SetKit_(kit); last=kit.id; } p3SetNum_(p.cell); p3SetLook_(p.look); p3DrawBody_(p.x, p.y, p.hd, PS*p.T.sc, S.pool[i], p.T.wd); }
    p3SetNum_(-1); p3DrawBall_(b.x, b.y, Math.max(br,b.z), br, b.ax, b.ay, b.spin); p3End_(); ctx.drawImage(P3.cv, 0, 0, W, H); }
  hud(c); }
function txt(s, x, y, f, col, al){ ctx.font=f; ctx.fillStyle=col; ctx.textAlign=al||'left'; ctx.textBaseline='alphabetic'; ctx.fillText(s, x, y); }
function hud(c){ var W=R.W, H=R.H, u=S.P[S.ctrl], b=S.ball, F='Pretendard, "Malgun Gothic", sans-serif';
  /* 조종하는 선수 이름 */
  if(u && !S.over){ var q=tvP_(c,u.x,u.y,2.15*PS); if(q){ ctx.font='700 13px '+F; var w=ctx.measureText(u.n).width+14; ctx.fillStyle='rgba(10,12,16,.72)'; ctx.fillRect(q.x-w/2,q.y-20,w,18); txt(u.n, q.x, q.y-7, '700 13px '+F, '#FFD34D', 'center'); } }
  if(b.own>=0 && S.P[b.own].tm===1){ var o=S.P[b.own], q2=tvP_(c,o.x,o.y,2.15*PS); if(q2) txt(o.n, q2.x, q2.y-7, '600 12px '+F, 'rgba(255,255,255,.85)', 'center'); }
  /* 점수판 */
  var x=18, y=16; ctx.fillStyle='rgba(10,12,16,.82)'; ctx.fillRect(x,y,330,44); ctx.fillStyle=S.col[0]; ctx.fillRect(x,y,6,44); ctx.fillStyle=S.col[1]; ctx.fillRect(x+324,y,6,44);
  var mm=Math.floor(S.clock), ss=Math.floor((S.clock-mm)*60); txt((mm<10?'0':'')+mm+':'+(ss<10?'0':'')+ss, x+165, y+15, '600 11px '+F, '#9FA6B2', 'center'); txt(S.score[0]+' - '+S.score[1], x+165, y+37, '800 20px '+F, '#fff', 'center');
  txt(String(S.teams[0].name||'').slice(0,8), x+16, y+29, '700 14px '+F, '#fff', 'left'); txt(String(S.teams[1].name||'').slice(0,8), x+314, y+29, '700 14px '+F, '#fff', 'right');
  txt(S.half===1?'전반':'후반', x+165, y+58, '600 11px '+F, 'rgba(255,255,255,.7)', 'center');
  /* 레이더 */
  var rw=190, rh=rw*HX/HY, rx=(W-rw)/2, ry=H-rh-14; ctx.fillStyle='rgba(8,30,14,.62)'; ctx.fillRect(rx,ry,rw,rh); ctx.strokeStyle='rgba(255,255,255,.5)'; ctx.lineWidth=1; ctx.strokeRect(rx+.5,ry+.5,rw-1,rh-1); ctx.beginPath(); ctx.moveTo(rx+rw/2,ry); ctx.lineTo(rx+rw/2,ry+rh); ctx.stroke();
  var px=function(p){ return [rx+(p.y+HY)/(2*HY)*rw, ry+(p.x+HX)/(2*HX)*rh]; };
  S.P.forEach(function(p){ var a=px(p); ctx.fillStyle=p.i===S.ctrl?'#FFD34D':(p.tm?S.col[1]:S.col[0]); ctx.strokeStyle='rgba(0,0,0,.6)'; ctx.beginPath(); ctx.arc(a[0],a[1],p.i===S.ctrl?4:3,0,Math.PI*2); ctx.fill(); ctx.stroke(); });
  var ba=px(b); ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(ba[0],ba[1],2.2,0,Math.PI*2); ctx.fill();
  if(S.msgT>0){ ctx.globalAlpha=cl(S.msgT/0.3,0,1); txt(S.msg, W/2, H*0.3, '900 '+(S.msg.indexOf('GOAL')===0?54:34)+'px '+F, '#fff', 'center'); ctx.globalAlpha=1; }
  if(S.st==='set' && S.setTm===0) txt('S 패스 · A 크로스 · D 슛  ('+Math.ceil(S.stT)+')', W/2, H*0.2, '700 16px '+F, '#FFD34D', 'center');
  if(S.help && !S.over){ var L=['방향키  이동', 'S  패스 / 선수 전환', 'A  롱패스·크로스 / 슬라이딩', 'D  슛 / 태클 (길게 누르면 세게)', 'W  스루패스 / 골키퍼 나오기', 'E  달리기      C  천천히(지키기)', 'Z+D  감아차기      Shift  헛다리', 'Q  동료 압박      Esc  일시정지', 'F1  도움말 숨기기'], hx2=W-262, hy2=16; ctx.fillStyle='rgba(10,12,16,.78)'; ctx.fillRect(hx2,hy2,246,L.length*19+14); L.forEach(function(s,i){ txt(s, hx2+12, hy2+22+i*19, '500 12.5px '+F, i===L.length-1?'#9FA6B2':'#E8EAEE', 'left'); }); }
  if(S.paused){ ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillRect(0,0,W,H); txt('일시정지', W/2, H/2-10, '900 40px '+F, '#fff', 'center'); txt('Esc 계속하기  ·  X 경기 그만두기', W/2, H/2+26, '600 16px '+F, '#C9CED6', 'center'); }
  if(S.over && !S.quit){ ctx.fillStyle='rgba(0,0,0,.66)'; ctx.fillRect(0,0,W,H); var r=S.score[0]>S.score[1]?'승리':(S.score[0]<S.score[1]?'패배':'무승부'); txt('경기 종료', W/2, H/2-70, '700 20px '+F, '#C9CED6', 'center'); txt(S.score[0]+' - '+S.score[1], W/2, H/2-6, '900 64px '+F, '#fff', 'center'); txt(r, W/2, H/2+34, '800 24px '+F, '#FFD34D', 'center');
    txt('슈팅 '+S.shots[0]+' : '+S.shots[1]+'   ·   유효 '+S.on[0]+' : '+S.on[1], W/2, H/2+66, '500 14px '+F, '#C9CED6', 'center'); txt('Enter — 돌아가기', W/2, H/2+100, '600 15px '+F, '#fff', 'center'); } }
function size(){ var W=window.innerWidth, H=window.innerHeight, dpr=Math.min(1.5, window.devicePixelRatio||1); cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); cv.style.width=W+'px'; cv.style.height=H+'px';
  R={W:W, H:H, dpr:dpr, u:Math.max(0.6, Math.min(W,H)/1080), foc:W*0.92, dist:60, _p3on:PS, team:(S&&S.teams[0].name)||'JEMIRO', accent:(S&&S.col&&S.col[0])||'#C8102E', o:{overlay:'stage'}}; }
function loop(ts){ raf=requestAnimationFrame(loop); if(!S) return; if(!lastT) lastT=ts; var d=Math.min(0.1,(ts-lastT)/1000); lastT=ts;
  if(!S.paused && !S.over){ acc+=d; var n=0; while(acc>=DT && n<6){ step(DT); KP={}; KR={}; acc-=DT; n++; } if(S.msgT>0) S.msgT-=d; } else { KP={}; KR={}; }
  try{ draw(); }catch(e){ if(!S.err){ S.err=1; post({t:'fm-play-err', m:String(e && e.message||e)}); } } }
function start(d){ cancelAnimationFrame(raf); K={}; KP={}; KR={}; acc=0; lastT=0; newGame(d); size(); raf=requestAnimationFrame(loop); post({t:'fm-play-on'}); }
function boot(){ post=function(m){ try{ window.parent.postMessage(m, location.origin); }catch(e){} };
  var box=document.createElement('div'); box.id='fmPlay'; box.style.cssText='position:fixed;inset:0;z-index:99999;background:#06080b;overflow:hidden'; cv=document.createElement('canvas'); cv.style.cssText='display:block;width:100%;height:100%'; box.appendChild(cv); document.body.appendChild(box); ctx=cv.getContext('2d');
  window.addEventListener('keydown', function(e){ onKey(e, true); }); window.addEventListener('keyup', function(e){ onKey(e, false); }); window.addEventListener('blur', function(){ K={}; if(S && !S.over) S.paused=true; }); window.addEventListener('resize', function(){ if(S) size(); });
  window.addEventListener('message', function(ev){ if(ev.origin!==location.origin) return; var d=ev.data||{}; if(d.t==='fm-play' && d.home && d.away){ p3Load_(function(ok){ if(!ok || !p3GL_()){ post({t:'fm-play-err', m:'3D 선수를 불러오지 못했습니다'}); return; } try{ start(d); }catch(e){ post({t:'fm-play-err', m:String(e && e.message||e)}); } }); } });
  p3Load_(function(){}); post({t:'fm-play-ready', v:1}); }
window.FMPLAY={boot:boot, _s:function(){ return S; }, _step:function(n){ for(var i=0;i<n;i++){ step(DT); KP={}; KR={}; } }, _key:function(k, dn){ if(dn){ if(!K[k]){ KP[k]=1; } K[k]=1; } else { if(K[k]) KR[k]=1; K[k]=0; } }};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
