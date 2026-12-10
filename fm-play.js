/* JEMIRO MANAGER — 직접 조종 경기 (이벤트 매치 · 베타 2)
   index.html?fmplay=1 로 띄운 창 안에서 돈다. 팀 앱의 3D 선수 그리기(P3 · tv* 함수)를 쓰고, 경기 규칙 · 조작 · AI · 경기장 그림은 이 파일에 있다.
   fm.html 이 {t:'fm-play', home, away, opt} 을 보내면 시작하고, 끝나면 {t:'fm-play-end', ...} 를 돌려준다.
   좌표: 미터. X 가로(−34 ~ 34), Y 세로(−52.5 ~ 52.5 · 내 팀은 +Y 로 공격), Z 높이. 방향 hd = atan2(dx, dy) (0 = +Y)
   기본 키(피파온라인2 키보드 · 설정에서 바꿀 수 있다): 방향키 이동 · S 패스/선수 전환 · A 롱패스·크로스/슬라이딩 · D 슛/태클 · W 스루패스/골키퍼 나오기
     E 달리기 · Q 보조(협력수비 / Q+A 얼리 크로스 · Q+W 로빙 스루 · Q+S 2대1 · Q+D 칩슛) · Z 정교하게(Z+D 감아차기 · Z+S 인사이드 패스)
     Shift 개인기(단독 헛다리 · +앞 힐 플릭 · +옆 사이드 스텝 · +뒤 마르세유 턴) · C 천천히(+뒤 드래그백 · +옆 볼 롤) */
(function(){
'use strict';
var HX=34, HY=52.5, GW=3.66, G=9.8, DT=1/60, PS=1.5;      /* PS: 선수 그리는 배율(실제보다 조금 크게) */
var GH=2.44*Math.max(1, PS*0.8);
var KEYS0={up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight', pass:'KeyS', lob:'KeyA', shoot:'KeyD', thru:'KeyW', sprint:'KeyE', call:'KeyQ', slow:'KeyC', fin:'KeyZ', skill:'ShiftLeft'}, KEYS={};
var K={}, KP={}, KR={};      /* 눌려 있음 · 이번 프레임에 눌림 · 이번 프레임에 뗌 */
var S=null, cv=null, ctx=null, R=null, raf=0, acc=0, lastT=0, post=function(){};
function cl(v,a,b){ return v<a?a:(v>b?b:v); }
function hyp(x,y){ return Math.sqrt(x*x+y*y); }
function rnd(){ S.seed=(S.seed*1664525+1013904223)>>>0; return S.seed/4294967296; }
function gauss(){ return (rnd()+rnd()+rnd()+rnd()-2)*0.866; }
function wrap(a){ while(a>Math.PI) a-=2*Math.PI; while(a<-Math.PI) a+=2*Math.PI; return a; }
function unit(x,y){ var l=hyp(x,y)||1; return [x/l,y/l]; }

/* ── 포메이션: 자리 이름 → 기준 위치 (+Y 로 공격하는 팀 기준) ── */
var ROW={GK:-49, CB:-35, LB:-31, RB:-31, DM:-22, CM:-12, AM:0, LW:8, RW:8, ST:15};
function homes(list){ var by={}, out=[]; list.forEach(function(p,i){ (by[p.pos]=by[p.pos]||[]).push(i); });
  list.forEach(function(p,i){ var g=by[p.pos], k=g.indexOf(i), n=g.length, x=0;
    if(p.pos==='LB'||p.pos==='LW') x=-24+(n>1?(k-(n-1)/2)*6:0); else if(p.pos==='RB'||p.pos==='RW') x=24+(n>1?(k-(n-1)/2)*6:0);
    else if(n===2) x=(k?1:-1)*(p.pos==='CB'?8:(p.pos==='ST'?7:11)); else if(n>2) x=(k-(n-1)/2)*(p.pos==='CB'?12:14);
    out.push([x, ROW[p.pos]!=null?ROW[p.pos]:-10]); }); return out; }
function mkPlayer(src, tm, i, home){ var a=src.a||{}, s=(i*0.137+tm*0.41+((src.n||'').length*0.071))%1, T=p3Vary_({seed:s, gk:src.pos==='GK', ht:src.ht||0, bw:src.bw||0}), dir=tm?-1:1;
  return {i:tm*11+i, tm:tm, n:src.n||'', num:src.num, pos:src.pos, gk:src.pos==='GK', hx:home[0]*dir, hy:home[1]*dir, x:home[0]*dir, y:home[1]*dir, vx:0, vy:0, hd:tm?Math.PI:0, ph:s, T:T, seed:s,
    look:p3Look_(src.ap, s, {pos:src.pos}), foot:src.foot||'R', wk:src.wk||3, cm:src.cm||180,
    spd:a.spd||12, ac:a.acc||12, sht:a.sht||10, pwr:a.pwr||12, pas:a.pas||12, dri:a.dri||12, def:a.def||10, str:a.str||12, hea:a.hea||10, gkv:a.gk||10, agi:a.agi||12, stm:a.sta||12,
    sta:100, yc:0, out:false, act:null, busy:0, down:0, noBall:0, runTo:null, runT:0, sprint:false, tk:0, cheer:0, feint:0, jump:0, turnLock:0 }; }
function vmax(p){ return (4.9+(p.spd-10)*0.21)*(0.82+0.18*p.sta/100); }      /* 지치면 최고 속도가 18% 까지 떨어진다 */
function live(){ return S.P.filter(function(p){ return !p.out; }); }

/* ── 경기 시작 ── */
function newGame(d){ var o=d.opt||{}, hs=homes(d.home.players), as=homes(d.away.players), P=[], k;
  K={}; KP={}; KR={}; KEYS={}; for(k in KEYS0) KEYS[k]=(o.keys && typeof o.keys[k]==='string' && o.keys[k])||KEYS0[k];
  S={seed:(o.seed||Date.now())>>>0, t:0, clock:0, half:1, halfLen:(o.half||3)*60, score:[0,0], P:P, st:'kickoff', stT:1.6, msg:'', msgT:0, ctrl:9, lastTouch:-1, lastTeam:0, poss:-1,
     ball:{x:0,y:0,z:0.14,vx:0,vy:0,vz:0,own:-1,spin:0,ax:1,ay:0,shot:null,air:false,tgt:-1}, charge:null, pend:null, restart:null, paused:false, help:true, over:false, diff:o.diff==null?1:o.diff,
     auto:!!o.auto, teams:[d.home, d.away], shots:[0,0], on:[0,0], possT:[0,0], cam:{x:0,y:0}, stats:{sc:[], yc:[0,0], rc:[0,0], off:[0,0], fouls:[0,0]}, bench:[(d.home.bench||[]).slice(0,7), (d.away.bench||[]).slice(0,7)], subs:[0,0], subMax:5,
     off:null, buf:null, menu:{col:0, a:0, b:0}, fromSet:false, skillN:0};
  d.home.players.forEach(function(p,i){ P.push(mkPlayer(p,0,i,hs[i])); }); d.away.players.forEach(function(p,i){ P.push(mkPlayer(p,1,i,as[i])); });
  if(S.diff!==1) P.forEach(function(p){ if(p.tm===1){ var m=S.diff===0?0.9:1.07; ['spd','ac','sht','pas','dri','def','gkv'].forEach(function(f){ p[f]=cl(p[f]*m,1,22); }); } });
  kits(d); nums(); kickoff(0); }
function kits(d){ var hc=d.home.col||'#C8102E', ac=d.away.col||'#2F6FD0', rgb=function(h){ var m=/^#?([0-9a-f]{6})$/i.exec(h||''), n=m?parseInt(m[1],16):0x888888; return [(n>>16)&255,(n>>8)&255,n&255]; },
    lum=function(h){ var c=rgb(h); return (0.299*c[0]+0.587*c[1]+0.114*c[2])/255; }, dist=function(a,b){ var x=rgb(a), y=rgb(b); return Math.abs(x[0]-y[0])+Math.abs(x[1]-y[1])+Math.abs(x[2]-y[2]); };
  if(dist(hc,ac)<150) ac=lum(hc)>0.5?'#22262E':'#EEF1F4';
  var dark=function(c){ return lum(c)>0.55?'#17181C':'#F2F3F5'; };
  S.kit=[{id:'h', shirt:hc, trim:dark(hc), shorts:lum(hc)>0.55?'#17181C':hc, socks:hc}, {id:'a', shirt:ac, trim:dark(ac), shorts:lum(ac)>0.55?'#2B3039':ac, socks:ac},
         {id:'hg', shirt:'#F2A81C', trim:'#1B1B1F', shorts:'#1B1B1F', socks:'#F2A81C'}, {id:'ag', shirt:'#3FBF7F', trim:'#16181c', shorts:'#16181c', socks:'#3FBF7F'}];
  S.col=[hc, ac]; S.numCol=[dark(hc), dark(ac)]; S.rgb=[rgb(hc), rgb(ac)]; }
function nums(){ var c=document.createElement('canvas'); c.width=512; c.height=256; var x=c.getContext('2d'); x.textAlign='center'; x.textBaseline='middle'; x.lineJoin='round';
  S.P.forEach(function(p,i){ var lab=String(p.num==null?'':p.num); if(!lab || lab.length>2){ p.cell=-1; return; } var cx=(i%8)*64+32, cy=Math.floor(i/8)*64+34; x.font='700 '+(lab.length>1?44:50)+'px Anton, Pretendard, sans-serif';
    x.fillStyle=p.gk?'#101216':S.numCol[p.tm]; x.fillText(lab,cx,cy); p.cell=i; }); S.numCv=c; }
function place(){ S.P.forEach(function(p){ if(p.out) return; p.x=p.hx; p.y=p.hy*0.92+(p.tm?1:-1)*1.5; if(!p.gk && (p.tm?p.y<1.2:p.y>-1.2)) p.y=(p.tm?1:-1)*1.5; p.vx=p.vy=0; p.hd=p.tm?Math.PI:0; p.act=null; p.busy=0; p.down=0; p.runTo=null; p.cheer=0; p.slide=null; p.jump=0; }); }
function kickoff(tm){ place(); var b=S.ball; b.x=0; b.y=0; b.z=0.14; b.vx=b.vy=b.vz=0; b.own=-1; b.shot=null; b.air=false; b.tgt=-1;
  var dr=tm?-1:1, fw=live().filter(function(p){ return p.tm===tm && !p.gk; }).sort(function(a,c){ return (a.hy-c.hy)*dr || Math.abs(c.hx)-Math.abs(a.hx); });
  var k=fw[fw.length-1], k2=fw[fw.length-2]; k.x=0; k.y=(tm?1:-1)*0.5; if(k2){ k2.x=tm?-2.5:2.5; k2.y=(tm?1:-1)*1.2; }
  live().forEach(function(p){ if(p.tm!==tm && hyp(p.x,p.y)<10){ var a=Math.atan2(p.x, p.y||(p.tm?1:-1)); p.x=Math.sin(a)*10.5; p.y=Math.cos(a)*10.5; if(p.tm?p.y<2:p.y>-2) p.y=(p.tm?1:-1)*10.5; } });
  give(k); if(tm===0) S.ctrl=k.i; else pickDef(); S.st='kickoff'; S.stT=1.4; S.charge=null; S.pend=null; S.off=null; S.buf=null; S.fromSet=true; }
function give(p){ var b=S.ball; b.own=p.i; b.vx=b.vy=b.vz=0; b.z=0.14; b.shot=null; b.air=false; b.tgt=-1; S.lastTouch=p.i; S.lastTeam=p.tm; S.poss=p.tm; if(p.tm===0 && !p.gk) S.ctrl=p.i; }
function flash(m, t){ S.msg=m; S.msgT=t||1.6; }

/* ── 입력 ── */
function onKey(e, dn){ var c=e.code; if(c==='ShiftRight') c='ShiftLeft'; if(!S) return;
  if(S.paused){ if(dn) menuKey(c); e.preventDefault(); return; }
  if(dn && c==='Escape'){ if(!S.over){ S.paused=true; S.menu={col:0, a:0, b:0}; K={}; } e.preventDefault(); return; }
  if(dn && c==='F1'){ S.help=!S.help; e.preventDefault(); return; }
  if(dn && S.over && (c==='Enter'||c==='Space')){ finish(); e.preventDefault(); return; }
  for(var k in KEYS) if(KEYS[k]===c){ if(dn){ if(!K[k]) KP[k]=1; K[k]=1; } else { if(K[k]) KR[k]=1; K[k]=0; } e.preventDefault(); return; } }
function inDir(){ var ix=(K.right?1:0)-(K.left?1:0), iy=(K.up?1:0)-(K.down?1:0); if(!ix && !iy) return null; var l=hyp(ix,iy); return [-iy/l, ix/l]; }      /* 화면 오른쪽 = +Y, 화면 위 = −X */

/* ── 교체 (일시정지 화면) ── */
function onField(tm){ return S.P.filter(function(p){ return p.tm===tm && !p.out; }); }
function menuKey(c){ var m=S.menu, A=onField(0), B=S.bench[0];
  if(c==='Escape'){ S.paused=false; K={}; return; } if(c==='KeyX'){ S.quit=true; S.over=true; S.paused=false; finish(); return; }
  if(c==='ArrowUp'){ if(m.col) m.b=(m.b+B.length-1)%Math.max(1,B.length); else m.a=(m.a+A.length-1)%A.length; }
  else if(c==='ArrowDown'){ if(m.col) m.b=(m.b+1)%Math.max(1,B.length); else m.a=(m.a+1)%A.length; }
  else if(c==='ArrowLeft' || c==='ArrowRight'){ if(B.length) m.col=m.col?0:1; }
  else if(c==='Enter' || c==='Space'){ if(!B.length) return; if(!m.col){ m.col=1; return; } if(S.subs[0]>=S.subMax){ flash('교체는 '+S.subMax+'번까지입니다',1.5); return; } var out=A[m.a]; if(out && doSub(0, out, m.b)){ m.col=0; m.b=0; } } }
function doSub(tm, out, bi){ var src=S.bench[tm][bi]; if(!src || !out || out.out) return false; if((src.pos==='GK')!==!!out.gk){ if(tm===0) flash('골키퍼는 골키퍼끼리만 바꿀 수 있습니다',1.6); return false; }
  var np=mkPlayer(src, tm, out.i-tm*11, [out.hx*(tm?-1:1), out.hy*(tm?-1:1)]); np.pos=out.pos; np.gk=out.gk; np.x=out.x; np.y=out.y; np.hd=out.hd; S.P[out.i]=np; S.bench[tm].splice(bi,1); S.subs[tm]++;
  nums(); S.pool=null; if(tm===0) flash('교체 — '+out.n+' → '+np.n,1.8); return true; }
function aiSubs(){ var tm=1; if(S.subs[tm]>=3 || !S.bench[tm].length) return; var tired=onField(tm).filter(function(p){ return !p.gk; }).sort(function(a,b){ return a.sta-b.sta; })[0]; if(!tired || tired.sta>62) return;
  var grp=function(pos){ return pos==='GK'?0:(['CB','LB','RB'].indexOf(pos)>=0?1:(['DM','CM','AM'].indexOf(pos)>=0?2:3)); }, bi=-1; S.bench[tm].forEach(function(b,i){ if(bi<0 && b.pos!=='GK' && grp(b.pos)===grp(tired.pos)) bi=i; }); if(bi<0) S.bench[tm].forEach(function(b,i){ if(bi<0 && b.pos!=='GK') bi=i; });
  if(bi>=0) doSub(tm, tired, bi); }

/* ── 공 다루기 ── */
function mates(p){ return S.P.filter(function(q){ return q.tm===p.tm && q!==p && !q.out; }); }
function foes(p){ return S.P.filter(function(q){ return q.tm!==p.tm && !q.out; }); }
function nearest(list, x, y){ var b=null, bd=1e9; list.forEach(function(q){ var d=hyp(q.x-x,q.y-y); if(d<bd){ bd=d; b=q; } }); return b; }
function goalY(tm){ return tm?-HY:HY; }      /* 그 팀이 공격하는 골 */
function setAct(p, clip, lead, type){ var c=P3_CLIP[clip]; if(!c) return; p.act={clip:clip, tc:S.t+(lead||0), mir:(clip==='kick')?(p.foot!=='L'):(p.foot==='L'), type:type||'kick', ts:S.t+(lead||0)-Math.min(c.tc-(c.a||0), 0.24), te:S.t+(lead||0)+Math.min(c.b-c.tc, 0.6)}; }
/* 오프사이드: 패스가 발을 떠나는 순간 — 상대 진영에서 공보다 앞에 있고, 뒤에서 두 번째 수비보다 골에 가까운 동료를 적어 둔다 */
function markOff(p){ S.off=null; if(S.fromSet) return; var fw=p.tm?-1:1, ds=foes(p).map(function(q){ return q.y*fw; }).sort(function(a,b){ return b-a; }), line=Math.max(ds.length>1?ds[1]:0, S.ball.y*fw, 0), ids={}, n=0;
  mates(p).forEach(function(q){ if(q.y*fw>line+0.35){ ids[q.i]=[q.x,q.y]; n++; } }); if(n) S.off={tm:p.tm, ids:ids, t:S.t}; }
function release(p, vx, vy, vz, kind, tgt){ var b=S.ball; b.own=-1; b.x=p.x+Math.sin(p.hd)*0.5; b.y=p.y+Math.cos(p.hd)*0.5; b.z=0.14; b.vx=vx; b.vy=vy; b.vz=vz||0; b.air=(vz||0)>0.5; b.shot=null; p.noBall=S.t+0.35; S.lastTouch=p.i; S.lastTeam=p.tm; b.kind=kind; b.tgt=tgt==null?-1:tgt;
  if(kind!=='shot') markOff(p); else S.off=null; S.fromSet=false; }
function kick(p, f, lead){ S.pend={p:p.i, t:S.t+(lead||0.08), f:f}; p.busy=S.t+(lead||0.08)+0.16; }
/* 패스 받을 동료: 조준 방향과 가장 잘 맞는 선수. 힘(pw)이 셀수록 먼 선수 */
function passTarget(p, dir, thru, pw){ var best=null, bs=-1e9, want=pw==null?18:7+pw*30; mates(p).forEach(function(q){ var dx=q.x-p.x, dy=q.y-p.y, d=hyp(dx,dy); if(d<3.5 || d>(thru?50:44)) return;
    var an=Math.abs(wrap(Math.atan2(dx,dy)-Math.atan2(dir[0],dir[1]))); if(an>1.15) return; var sc=-an*26-Math.abs(d-want)*0.3, f=nearest(foes(q), q.x, q.y); if(f) sc+=Math.min(6, hyp(f.x-q.x,f.y-q.y))*0.9;
    if(thru) sc+=(p.tm?-1:1)*(q.y-p.y)*0.25; if(sc>bs){ bs=sc; best=q; } }); return best; }
/* o: thru 스루 · loft 띄워서(로빙 스루) · inside 정확하게(Z) · wall 2대1(Q) · first 논스톱 */
function doPass(p, dir, pw, o){ o=o||{}; var q=passTarget(p, dir, o.thru, pw), tx, ty, fw=p.tm?-1:1; if(q){ tx=q.x+q.vx*0.35; ty=q.y+q.vy*0.35; if(o.thru){ var lead=7+hyp(q.x-p.x,q.y-p.y)*0.22; tx=q.x+dir[0]*lead*0.35; ty=cl(q.y+fw*lead,-HY+3,HY-3); q.runTo=[tx,ty]; q.runT=S.t+2.6; } }
  else { tx=p.x+dir[0]*(10+pw*20); ty=p.y+dir[1]*(10+pw*20); }
  var dx=tx-p.x, dy=ty-p.y, d=Math.max(1,hyp(dx,dy)), err=(22-p.pas)*0.011*(o.inside?0.4:1)*(o.first?1.5:1), an=Math.atan2(dx,dy)+gauss()*err, tid=q?q.i:-1;
  p.hd=an;
  if(o.loft){ var T=cl(0.5+d*0.03,0.7,2.0), hs=d/T; setAct(p,'strike',0.1); kick(p, function(){ release(p, Math.sin(an)*hs, Math.cos(an)*hs, 0.5*G*T, 'lob', tid); if(q && q.tm===0 && !S.auto){ S.recv=q.i; S.recvT=S.t+3.5; } }, 0.1); return; }
  var sp=cl(Math.sqrt(2*5.2*d)+3.5+(o.thru?1.5:0), 9, 27)*(0.88+0.26*pw)*(o.inside?0.9:1);
  setAct(p,'pass',0.07); kick(p, function(){ release(p, Math.sin(an)*sp, Math.cos(an)*sp, 0, 'pass', tid); if(q && q.tm===0 && !S.auto){ S.recv=q.i; S.recvT=S.t+3; } if(o.wall){ p.runTo=[cl(p.x+dir[0]*4,-HX+2,HX-2), cl(p.y+fw*16,-HY+4,HY-4)]; p.runT=S.t+2.6; } }, 0.07); }
/* o.early: 얼리 크로스 (Q+A) — 더 멀리서, 더 낮고 빠르게 */
function doLob(p, dir, pw, o){ o=o||{}; var fw=p.tm?-1:1, gy=goalY(p.tm), wide=(Math.abs(p.x)>14 && Math.abs(gy-p.y)<30) || (o.early && (gy-p.y)*fw<55 && Math.abs(p.x)>9), q=null, tx, ty;
  if(wide){ var bx=mates(p).filter(function(m){ return !m.gk && Math.abs(gy-m.y)<(o.early?34:22) && Math.abs(m.x)<19; }).sort(function(a,b){ return (b.hea+b.cm*0.05)-(a.hea+a.cm*0.05); }); q=bx[0]||null; }
  if(!q){ q=passTarget(p, dir, false, 0.5+pw*0.5); wide=false; }
  if(q){ tx=q.x+q.vx*0.9; ty=q.y+q.vy*0.9; if(wide){ tx=cl(q.x,-9,9)*0.8+(p.x>0?-1:1)*1.5; ty=gy-fw*(7+rnd()*5+(o.early?3:0)); } } else { tx=p.x+dir[0]*(20+pw*22); ty=p.y+dir[1]*(20+pw*22); }
  var dx=tx-p.x, dy=ty-p.y, d=cl(hyp(dx,dy),8,62), an=Math.atan2(dx,dy)+gauss()*(23-p.pas)*0.013, T=cl((0.55+d*0.034)*(o.early?0.82:1)*(1.1-0.2*pw),0.7,2.4), hs=d/T, vz=0.5*G*T+(wide?1.55/T:0), tid=q?q.i:-1;      /* 크로스는 받는 선수 머리 높이로 떨어진다 */
  p.hd=an; setAct(p,'strike',0.1); kick(p, function(){ release(p, Math.sin(an)*hs, Math.cos(an)*hs, vz, wide?'cross':'lob', tid); if(q){ q.runTo=[tx,ty]; q.runT=S.t+T+0.4; if(q.tm===0 && !S.auto){ S.recv=q.i; S.recvT=S.t+T+1; } } }, 0.1); }
/* o: fin 감아차기 · chip 칩슛 · head 헤더 · volley 발리 · first 논스톱 */
function doShot(p, dir, pw, o){ o=o||{}; var gy=goalY(p.tm), dy=gy-p.y, lat=dir?dir[0]:0, tx=Math.abs(lat)>0.35?(lat>0?1:-1)*(GW-0.75):(rnd()<0.5?-1:1)*(1.2+rnd()*1.6), d=hyp(tx-p.x, dy), b=S.ball, air=o.head||o.volley;
  var wkF=(rnd()<0.4)?(5-p.wk)*0.035:0, sig=(0.03+(20-p.sht)*0.0055+wkF)*(1+pw*pw*0.9)*(o.fin?0.6:1)*(o.head?1.45:1)*(o.volley?1.6:1)*(o.first?1.25:1)*cl(d/18,0.55,2.2);
  var an=Math.atan2(tx-p.x, dy)+gauss()*sig, sp=o.head?(13+p.hea*0.36):(17+pw*13+p.pwr*0.22)*(o.fin?0.84:1)*(o.volley?1.05:1), vz;
  if(o.chip){ sp=11+d*0.42; vz=5.5+d*0.16; } else vz=o.head?(0.4+rnd()*2):cl((0.6+pw*5.2+gauss()*1.3*(pw>0.9?2:1))*cl(d/20,0.5,1.4),0,11);
  S.shots[p.tm]++; p.hd=an; S.off=null;
  if(air){ b.vx=Math.sin(an)*sp; b.vy=Math.cos(an)*sp; b.vz=vz; b.own=-1; b.air=true; b.tgt=-1; S.lastTouch=p.i; S.lastTeam=p.tm; p.noBall=S.t+0.45; b.shot={tm:p.tm, t:S.t, sp:sp}; setAct(p, o.head?'header':'volley', 0, o.head?'head':'volley'); if(o.head) p.jump=S.t; p.busy=S.t+0.5; return; }
  setAct(p, pw>0.7?'strike':'pass', 0.1); kick(p, function(){ release(p, Math.sin(an)*sp, Math.cos(an)*sp, vz, 'shot'); S.ball.shot={tm:p.tm, t:S.t, sp:sp}; }, 0.1); }
function tackle(p, slide){ if(p.busy>S.t || p.down>S.t || S.st!=='play') return;
  if(slide){ setAct(p,'tackle',0.32,'slide'); p.busy=S.t+1.25; p.down=S.t+1.2; p.slide={t0:S.t, hd:p.hd, hit:false}; return; }
  setAct(p,'kick',0.08,'poke'); p.busy=S.t+0.42; p.tk=S.t+0.1; }
function resolveTackle(p, slide){ var b=S.ball, c=b.own>=0?S.P[b.own]:null, d=hyp(b.x-p.x,b.y-p.y);
  if(c && c.tm!==p.tm && !c.gk && d<(slide?1.5:1.7)){ var pr=(slide?0.62:0.46)+(p.def-c.dri)*0.03+(c.sprint?0.12:0)-(c.shield?0.16:0)-(c.feint>S.t?0.38:0)+(p.tm===1?-0.07+S.diff*0.04:0.03), behind=Math.abs(wrap(p.hd-c.hd))<1.0;
    if(rnd()<pr){ b.own=-1; b.vx=Math.sin(p.hd)*(slide?7:2.5)+p.vx*0.5; b.vy=Math.cos(p.hd)*(slide?7:2.5)+p.vy*0.5; b.vz=0; b.tgt=-1; c.noBall=S.t+0.7; c.busy=S.t+0.35; S.lastTouch=p.i; S.lastTeam=p.tm; S.off=null; if(slide && behind && rnd()<0.45) foul(p,c,true); return true; }
    if(slide && rnd()<(behind?0.75:0.4)){ foul(p,c,behind); return false; }
    if(!slide && rnd()<0.05){ foul(p,c,false); return false; }
    p.busy=Math.max(p.busy, S.t+0.5); }
  return false; }
/* 반칙 · 카드: 거친 태클(뒤에서 들어간 슬라이딩)은 경고가 잦고, 마지막 수비의 거친 반칙은 바로 퇴장일 수 있다 */
function foul(p, c, hard){ setAct(c,'trip',0,'fall'); c.down=S.t+1.2; S.stats.fouls[p.tm]++; var gy=goalY(c.tm), inBox=Math.abs(c.x)<20.16 && Math.abs(gy-c.y)<16.5, last=foes(c).filter(function(q){ return !q.gk && q!==p && Math.abs(gy-q.y)<Math.abs(gy-c.y); }).length===0;
  var msg=inBox?'페널티킥!':'반칙 — 프리킥', r=rnd(); S.cardMsg='';
  if(hard && last && Math.abs(gy-c.y)<32 && r<0.35) card(p, true); else if(r<(hard?0.5:0.14)) card(p, false);
  if(S.cardMsg){ msg=S.cardMsg+' · '+msg; S.cardMsg=''; }
  S.restart={type:inBox?'pk':'fk', tm:c.tm, x:c.x, y:c.y, t:S.t+1.7}; S.st='dead'; flash(msg, 1.7); }
function card(p, red){ if(red || p.yc>=1){ if(!red){ p.yc=2; S.stats.yc[p.tm]++; } p.red=true; S.stats.rc[p.tm]++; S.cardMsg=(red?'퇴장':'경고 누적 퇴장')+' — '+p.n; S.sendOff=p.i; } else { p.yc=1; S.stats.yc[p.tm]++; S.cardMsg='경고 — '+p.n; } }

/* ── 판정: 골 · 아웃 ── */
function checkOut(){ var b=S.ball; if(S.st!=='play') return;
  if(Math.abs(b.y)>HY){ var top=b.y>0, inGoal=Math.abs(b.x)<GW && b.z<GH;
    if(inGoal){ var tm=top?0:1; S.score[tm]++; if(!(b.shot && b.shot.counted)) S.on[tm]++; var sc=S.P[S.lastTouch]; S.stats.sc.push({tm:tm, n:(sc && sc.tm===tm)?sc.n:'자책골', m:Math.min(90, Math.floor(S.clock))}); S.P.forEach(function(p){ if(p.tm===tm) p.cheer=S.t; });
      flash('GOAL!  '+((sc && sc.tm===tm)?sc.n:'자책골'), 2.6); S.st='dead'; S.restart={type:'ko', tm:1-tm, t:S.t+2.7}; b.vy*=0.2; b.vx*=0.3; S.crowd=S.t; return; }
    var atk=top?0:1; if(S.lastTeam===atk){ S.restart={type:'gk', tm:1-atk, t:S.t+1.0}; flash('골킥',1); } else { S.restart={type:'ck', tm:atk, x:(b.x>0?1:-1)*(HX-1.2), y:(top?1:-1)*(HY-1.2), t:S.t+1.2}; flash('코너킥',1.2); }
    S.st='dead'; return; }
  if(Math.abs(b.x)>HX){ S.restart={type:'ti', tm:1-S.lastTeam, x:(b.x>0?1:-1)*(HX-1.1), y:cl(b.y,-HY+2,HY-2), t:S.t+0.9}; S.st='dead'; flash('스로인',0.9); } }
function doRestart(){ var r=S.restart, b=S.ball; S.restart=null; S.charge=null; S.pend=null; S.buf=null; S.off=null; b.vx=b.vy=b.vz=0; b.z=0.14; b.shot=null; b.air=false; b.tgt=-1;
  if(S.sendOff!=null){ var so=S.P[S.sendOff]; so.out=true; so.x=HX+9; so.y=(so.tm?6:-6); so.vx=so.vy=0; if(S.ctrl===so.i) pickDef(so.i); S.sendOff=null; }
  S.P.forEach(function(p){ p.act=null; p.busy=0; p.down=0; p.slide=null; p.runTo=null; p.jump=0; });
  if(r.type==='ko'){ kickoff(r.tm); return; }
  var team=live().filter(function(p){ return p.tm===r.tm; }), k, free=(r.type==='fk'||r.type==='of');
  if(r.type==='gk'){ k=team.filter(function(p){ return p.gk; })[0]||team[0]; k.x=(rnd()<0.5?-1:1)*4; k.y=(r.tm?1:-1)*(HY-5.5); live().forEach(function(p){ if(p!==k){ p.x=p.hx*0.9; p.y=cl(p.hy*0.75+(r.tm?-6:6)*(p.tm===r.tm?0.3:1), -HY+8, HY-8); } }); }
  else if(r.type==='pk'){ var gy=goalY(r.tm), fw=r.tm?-1:1; k=team.filter(function(p){ return !p.gk; }).sort(function(a,c){ return c.sht-a.sht; })[0]; k.x=0; k.y=gy-fw*11.6; live().forEach(function(p){ if(p!==k && !(p.gk && p.tm!==r.tm)){ p.x=p.hx*0.7+(p.tm?2:-2); p.y=gy-fw*(21+Math.abs(p.hx)*0.15); } if(p.gk && p.tm!==r.tm){ p.x=0; p.y=gy-fw*0.4; } }); S.pk={tm:r.tm, k:k.i}; }
  else { k=nearest(team.filter(function(p){ return !p.gk; }), r.x, r.y); k.x=r.x; k.y=r.y; if(r.type==='ck'){ var gy2=goalY(r.tm), fw2=r.tm?-1:1, n=0; live().forEach(function(p){ if(p===k || p.gk) return; if(p.tm===r.tm){ if(Math.abs(p.hy-(-gy2))>40 || n>=5) return; n++; p.x=(n-3)*3.2; p.y=gy2-fw2*(6+n*1.4); } else { p.x=cl(p.hx*0.4,-9,9); p.y=gy2-fw2*(3+Math.abs(p.hx)*0.25); } }); }
    else live().forEach(function(p){ if(p!==k && p.tm!==r.tm && hyp(p.x-r.x,p.y-r.y)<(free?9:4)){ var a=Math.atan2(p.x-r.x,p.y-r.y), rr=free?9.2:4; p.x=cl(r.x+Math.sin(a)*rr,-HX,HX); p.y=cl(r.y+Math.cos(a)*rr,-HY,HY); } }); }
  k.hd=(r.type==='ti'||r.type==='ck')?Math.atan2(-k.x, (r.type==='ck'?-1:0.4)*(goalY(r.tm)>0?1:-1)*Math.abs(k.x)):Math.atan2(-k.x*0.3, goalY(r.tm)-k.y); give(k); if(k.gk) k.holdT=S.t+1.4;
  if(r.tm===1) pickDef(); S.st='set'; S.stT=(r.tm===0 && !S.auto)?6:1.1; S.setTm=r.tm; S.fromSet=(r.type==='ti'||r.type==='gk'||r.type==='ck'); }
/* 사람이 조종할 선수 고르기 */
function pickDef(excl){ var b=S.ball, best=null, bs=1e9; S.P.forEach(function(p){ if(p.tm!==0 || p.gk || p.out || p.down>S.t || (excl!=null && p.i===excl)) return; var tx=b.x+b.vx*0.4, ty=b.y+b.vy*0.4, d=hyp(p.x-tx,p.y-ty)+(p.y>ty?4:0); if(d<bs){ bs=d; best=p; } }); if(best) S.ctrl=best.i; }

/* ── 움직임 ── */
function moveTo(p, tx, ty, sp, dt){ var dx=tx-p.x, dy=ty-p.y, d=hyp(dx,dy), want=d<0.25?0:Math.min(sp, d*4), ux=d>1e-6?dx/d:0, uy=d>1e-6?dy/d:0; steer(p, ux*want, uy*want, dt); }
/* 관성: 달리다 크게 꺾으면 먼저 속도가 줄고, 민첩한 선수일수록 덜 준다. 멈출 때가 출발할 때보다 빠르다 */
function steer(p, wx, wy, dt){ if(p.down>S.t){ wx=wy=0; } var sp=hyp(p.vx,p.vy), ws=hyp(wx,wy);
  if(sp>3 && ws>0.5){ var da=Math.abs(wrap(Math.atan2(wx,wy)-Math.atan2(p.vx,p.vy))); if(da>0.7){ var k=cl(1-(da-0.7)*(0.62-p.agi*0.012),0.25,1); wx*=k; wy*=k; } }
  var a=((ws<sp)?(12+p.agi*0.3):(6.5+p.ac*0.42))*dt, dx=wx-p.vx, dy=wy-p.vy, d=hyp(dx,dy); if(d>a){ dx*=a/d; dy*=a/d; } p.vx+=dx; p.vy+=dy; }
/* 개인기: step 헛다리 · side 사이드 스텝 · flick 힐 플릭(앞으로 툭) · spin 마르세유 턴 · drag 드래그백 · roll 볼 롤 */
function skill(p, kind, side){ var now=S.t, b=S.ball, f=[Math.sin(p.hd), Math.cos(p.hd)], r=[f[1], -f[0]], ok=rnd()<0.72+p.dri*0.014, sp=hyp(p.vx,p.vy);
  if(p.busy>now || b.own!==p.i) return; p.sta=Math.max(0,p.sta-1.2); S.skillN++; S.lastSkill=kind;
  if(kind==='step'){ p.feint=now+0.5; setAct(p,'step',0.02,'skill'); return; }
  if(!ok){ b.own=-1; b.vx=p.vx*0.6+gauss()*2; b.vy=p.vy*0.6+gauss()*2; b.vz=0; b.tgt=-1; p.noBall=now+0.4; p.busy=now+0.3; return; }      /* 실패: 공이 발에서 떨어진다 */
  if(kind==='side'){ p.feint=now+0.42; p.vx=r[0]*side*5.2+f[0]*sp*0.55; p.vy=r[1]*side*5.2+f[1]*sp*0.55; p.hd=wrap(p.hd+side*0.35); setAct(p,'step',0,'skill'); p.busy=now+0.16; }
  else if(kind==='flick'){ p.feint=now+0.25; b.own=-1; b.vx=f[0]*(8.5+sp*0.5); b.vy=f[1]*(8.5+sp*0.5); b.vz=0; b.tgt=p.i; p.noBall=now+0.22; p.runTo=[p.x+f[0]*7,p.y+f[1]*7]; p.runT=now+0.9; if(p.tm===0){ S.recv=p.i; S.recvT=now+1.6; } p.vx+=f[0]*2; p.vy+=f[1]*2; p.busy=now+0.12; }
  else if(kind==='spin'){ p.feint=now+0.62; setAct(p,'spin',0.3,'skill'); p.busy=now+0.5; p.spinT=now; }
  else if(kind==='drag'){ p.feint=now+0.5; p.vx=-f[0]*3.2; p.vy=-f[1]*3.2; p.hd=wrap(p.hd+Math.PI); p.busy=now+0.3; p.turnLock=now+0.3; }
  else if(kind==='roll'){ p.feint=now+0.36; p.vx=r[0]*side*3.6+f[0]*sp*0.3; p.vy=r[1]*side*3.6+f[1]*sp*0.3; p.busy=now+0.22; p.turnLock=now+0.22; } }
function relDir(p, dir){ var f=[Math.sin(p.hd), Math.cos(p.hd)], fw=dir[0]*f[0]+dir[1]*f[1], sd=dir[0]*f[1]-dir[1]*f[0]; return Math.abs(fw)>=Math.abs(sd)?(fw>0?'f':'b'):(sd>0?'r':'l'); }
function fireCharge(p, k, pw, mods, dir, aim, first){ if(k==='pass') doPass(p, aim, pw, {inside:mods.fin, wall:mods.call, first:first}); else if(k==='thru') doPass(p, aim, pw, {thru:true, loft:mods.call, first:first});
  else if(k==='lob') doLob(p, aim, pw, {early:mods.call}); else doShot(p, dir, cl(0.3+pw*0.9,0.3,1), {fin:mods.fin, chip:mods.call, first:first}); S.st='play'; }
var ACT=['pass','thru','lob','shoot'];
function userStep(p, dt){ var b=S.ball, has=b.own===p.i, dir=inDir(), now=S.t;
  p.sprint=!!K.sprint && !K.slow && p.sta>=4; p.shield=has && !!K.slow; var sp=vmax(p)*(p.sprint?1:0.72)*(K.slow?0.5:1)*(has?(p.sprint?0.93:0.9):1);
  var land=(!has && b.own<0 && b.z>0.5 && (b.tgt===p.i || S.recv===p.i))?landing():null;
  if(p.busy>now || p.down>now){ steer(p, p.vx*0.5, p.vy*0.5, dt); }
  else if(dir){ p.runTo=null; steer(p, dir[0]*sp, dir[1]*sp, dt); }
  else if(land){ moveTo(p, land.x, land.y, vmax(p), dt); }      /* 뜬 공: 떨어질 자리로 알아서 간다 */
  else if(p.runTo && p.runT>now){ moveTo(p, p.runTo[0], p.runTo[1], vmax(p), dt); }
  else if(!has && S.recv===p.i && S.recvT>now && b.own<0){ var T=cl(hyp(b.x-p.x,b.y-p.y)/Math.max(6,hyp(b.vx,b.vy)),0,0.9); moveTo(p, b.x+b.vx*T*0.6, b.y+b.vy*T*0.6, vmax(p)*0.8, dt); } else steer(p, 0, 0, dt);
  var aim=dir||[Math.sin(p.hd), Math.cos(p.hd)];
  if(S.st==='set' && S.setTm===0 && has){ p.vx=p.vy=0; }
  if(has && p.busy<=now){
    ACT.forEach(function(k){ if(KP[k] && !S.charge) S.charge={k:k, t:now, fin:!!K.fin, call:!!K.call}; });
    if(S.charge){ S.charge.fin=S.charge.fin||!!K.fin; S.charge.call=S.charge.call||!!K.call; }
    if(S.charge && (KR[S.charge.k] || !K[S.charge.k] || now-S.charge.t>1.05)){ var c=S.charge; S.charge=null; fireCharge(p, c.k, cl((now-c.t)/0.9,0,1), c, dir, aim, false); }
    else if(!S.charge && S.st==='play'){
      if(KP.skill){ if(!dir) skill(p,'step',0); else { var rd=relDir(p,dir); if(rd==='f') skill(p,'flick',0); else if(rd==='b') skill(p,'spin',0); else skill(p,'side',rd==='r'?1:-1); } }
      else if(K.slow && dir && (KP.up||KP.down||KP.left||KP.right)){ var rd2=relDir(p,dir); if(rd2==='b') skill(p,'drag',0); else if(rd2!=='f') skill(p,'roll',rd2==='r'?1:-1); } } }
  else if(!has){
    var mine=S.poss===0 && b.own<0 && S.lastTeam===0;
    /* 공이 오는 동안 미리 누르면: 닿는 순간 논스톱 슛 · 패스 · 헤더 · 발리 */
    if(S.charge && mine){ if(KR[S.charge.k] || !K[S.charge.k] || now-S.charge.t>1.05){ S.buf={k:S.charge.k, pw:cl((now-S.charge.t)/0.9,0,1), fin:S.charge.fin, call:S.charge.call, t:now, dir:dir}; S.charge=null; } }
    else S.charge=null;
    if(mine){ ACT.forEach(function(k){ if(KP[k] && !S.charge) S.charge={k:k, t:now, fin:!!K.fin, call:!!K.call}; }); }
    else {
      if(KP.pass) pickDef(p.i);
      if(KP.shoot){ if(b.own<0 && b.z>1.2 && hyp(b.x-p.x,b.y-p.y)<3) S.buf={k:'shoot', pw:0.6, t:now, dir:dir}; else tackle(p, false); }
      if(KP.lob) tackle(p, true);
      if(KP.thru){ var g=S.P[0]; if(g && g.gk && !g.out) g.rush=now+2.2; }
      if(K.call) S.callT=now+0.4; } } }      /* Q 를 누르고 있는 동안 동료가 같이 압박한다 */
/* 뜬 공이 머리 높이(안 되면 땅)에 닿을 자리 */
function landing(){ var b=S.ball; if(b.own>=0) return null; var top=b.z+(b.vz>0?b.vz*b.vz/(2*G):0), h=top>1.9?1.75:0.14, D=b.vz*b.vz+2*G*(b.z-h); if(D<0) return null; var t=(b.vz+Math.sqrt(D))/G; if(!(t>0.02)) return null;
  var k=1-0.06*t; return {x:cl(b.x+b.vx*t*k,-HX,HX), y:cl(b.y+b.vy*t*k,-HY,HY), t:t}; }
function aiCarrier(p, dt){ var now=S.t, gy=goalY(p.tm), fw=p.tm?-1:1, dG=hyp(p.x, gy-p.y), f=nearest(foes(p).filter(function(q){ return !q.gk; }), p.x, p.y), fd=f?hyp(f.x-p.x,f.y-p.y):99, q, dd;
  if(p.gk){ if(now>(p.holdT||0) && p.busy<=now && !S.pend){ q=passTarget(p,[(rnd()-0.5)*1.2,fw],false); if(q && rnd()<0.75) doPass(p,unit(q.x-p.x,q.y-p.y),0.5); else doLob(p,[0,fw],0.9); S.st='play'; } steer(p,0,0,dt); return; }
  if(S.st==='set'){ if(S.stT<=0 && p.busy<=now && !S.pend){ if(S.pk && S.pk.k===p.i){ doShot(p,[rnd()<0.5?-1:1,0],0.75); S.pk=null; } else if(Math.abs(gy-p.y)<4 && Math.abs(p.x)>28) doLob(p,[0,fw],0.6); else { q=passTarget(p,[-p.x*0.02,fw],false); if(q) doPass(p,unit(q.x-p.x,q.y-p.y),0.4); else doLob(p,[0,fw],0.7); } S.st='play'; } p.vx=p.vy=0; return; }
  if(p.busy>now) return;
  p.think=(p.think||0)-dt; var act=null;
  if(p.think<=0){ p.think=0.22+rnd()*0.16-(S.diff*0.04); var ang=Math.abs(Math.atan2(p.x, Math.abs(gy-p.y)));
    if(dG<(22+p.sht*0.35) && ang<1.05 && rnd()<(dG<14?0.75:0.32)+(fd<2.5?0.2:0)) act='shoot';
    else if(fd<3.2 && rnd()<0.62 || rnd()<0.07) act='pass';
    else if(Math.abs(p.x)>18 && Math.abs(gy-p.y)<22 && rnd()<0.35) act='cross';
    else if(fd<2.6 && rnd()<0.1+S.diff*0.07) act='skill'; }
  if(act==='shoot'){ doShot(p, [(-p.x*0.1)+(rnd()<0.5?-0.6:0.6),0], cl(0.45+rnd()*0.45,0.3,1), {fin:rnd()<0.2}); return; }
  if(act==='cross'){ doLob(p,[0,fw],0.6); return; }
  if(act==='skill'){ skill(p, rnd()<0.5?'side':'step', rnd()<0.5?1:-1); return; }
  if(act==='pass'){ dd=unit((rnd()-0.5)*1.4, fw*(0.3+rnd()*0.9)); var th=rnd()<0.22; q=passTarget(p,dd,th); if(q){ doPass(p,unit(q.x-p.x,q.y-p.y),0.5,{thru:th}); return; } }
  var tx=cl(p.x*0.6, -GW*2, GW*2), ty=gy-fw*8, u=unit(tx-p.x, ty-p.y), ux=u[0], uy=u[1];
  if(f && fd<6){ var rx=f.x-p.x, ry=f.y-p.y; if(rx*ux+ry*uy>0){ var side=(ux*ry-uy*rx)>0?-1:1, k=cl((6-fd)/6,0,1)*1.1; u=unit(ux-uy*side*k, uy+ux*side*k*0.2); ux=u[0]; uy=u[1]; } }
  if(Math.abs(p.x+ux*3)>HX-1.5) ux=-Math.abs(ux)*(p.x>0?1:-1);
  p.sprint=fd>4 && p.sta>15; var sp=vmax(p)*(p.sprint?0.96:0.8)*0.92; steer(p, ux*sp, uy*sp, dt); }
function aiOff(p, dt){ var b=S.ball, now=S.t, fw=p.tm?-1:1, atk=S.poss===p.tm, sh=cl(b.y*fw,-40,40), land;
  if(b.own<0 && b.tgt===p.i){ land=b.z>0.5?landing():null; if(land) moveTo(p, land.x, land.y, vmax(p), dt); else if(p.runTo && p.runT>now) moveTo(p, p.runTo[0], p.runTo[1], vmax(p), dt); else moveTo(p, b.x+b.vx*0.3, b.y+b.vy*0.3, vmax(p), dt); return; }      /* 나한테 오는 공 */
  if(p.runTo && p.runT>now){ moveTo(p, p.runTo[0], p.runTo[1], vmax(p), dt); if(hyp(p.x-p.runTo[0],p.y-p.runTo[1])<1.2) p.runTo=null; return; }
  var hy=p.hy*fw, ty=(hy+sh*(hy>0?0.62:0.5)+(atk?(hy>-5?9:5):-5)), tx=p.hx*(atk?1.0:0.82)+b.x*(atk?0.22:0.34);
  ty=cl(ty, -HY+10, HY-(atk?4:14)); if(!atk) ty=Math.min(ty, Math.max(b.y*fw-2, hy)+(hy<-25?0:6));
  if(atk && hy>0){ var ds=foes(p).map(function(q){ return q.y*fw; }).sort(function(a,c){ return c-a; }), line=Math.max(ds.length>1?ds[1]:0, b.y*fw, 0); ty=Math.min(ty, line-0.5); }      /* 오프사이드 선에 걸치지 않게 선다 */
  moveTo(p, cl(tx,-HX+1.5,HX-1.5), ty*fw, vmax(p)*(atk?0.74:0.8), dt); }
function aiDefend(tm, dt){ var b=S.ball, c=b.own>=0?S.P[b.own]:null, now=S.t, gyOwn=-goalY(tm), human=(tm===0 && !S.auto), list=S.P.filter(function(p){ return p.tm===tm && !p.gk && !p.out && p.down<=now && !(human && p.i===S.ctrl); });
  var tx=b.x+b.vx*0.35, ty=b.y+b.vy*0.35, land=(b.own<0 && b.z>0.8)?landing():null; if(land){ tx=land.x; ty=land.y; } list.sort(function(a,d){ return hyp(a.x-tx,a.y-ty)-hyp(d.x-tx,d.y-ty); });
  var help=human && S.callT>now, contain=human && !help, nPress=1+((!human && S.diff>1)?1:0);      /* 사람 팀: 평소엔 가까운 동료가 거리를 두고 길만 막고, Q 를 누르면 달라붙어 뺏는다 */
  list.forEach(function(p,k){
    if(c===null && k===0 && (!human || land)){ moveTo(p, tx, ty, vmax(p), dt); return; }
    if(k<nPress && c){ var g=unit(0-c.x, gyOwn-c.y), off=contain?2.4:(k===0?0.9:3.2), px=c.x+g[0]*off+c.vx*0.25, py=c.y+g[1]*off+c.vy*0.25; p.sprint=p.sta>20; moveTo(p, px, py, vmax(p)*0.97, dt);
      if(k===0 && hyp(c.x-p.x,c.y-p.y)<1.5 && p.busy<=now && now>(p.nextTk||0)){ p.nextTk=now+0.55-S.diff*0.08+rnd()*0.4+(contain?0.5:0); if(rnd()<(contain?0.35:0.55+S.diff*0.12)) tackle(p, !human && rnd()<0.07); }      /* 길만 막던 동료도 상대가 코앞까지 오면 발을 뻗는다 */
      return; }
    aiOff(p, dt); }); }
function gkStep(p, dt){ var b=S.ball, now=S.t, gy=-goalY(p.tm), fw=p.tm?-1:1;
  if(p.dive && now<p.dive.t1){ var u=cl((now-p.dive.t0)/(p.dive.t1-p.dive.t0),0,1); p.x=p.dive.x0+(p.dive.x1-p.dive.x0)*u; p.vx=p.vy=0; return; } p.dive=null; p.face=null;
  if(p.down>now){ steer(p,0,0,dt); return; }
  var dB=hyp(b.x-p.x,b.y-p.y), c=b.own>=0?S.P[b.own]:null, rush=(p.rush>now) || (c && c.tm!==p.tm && hyp(c.x, c.y-gy)<15 && Math.abs(c.x)<12 && (p.tm===1 || S.auto)) || (b.own<0 && hyp(b.x,b.y-gy)<13 && hyp(b.vx,b.vy)<9 && !b.shot);
  if(S.pk){ steer(p,0,0,dt); p.face=Math.atan2(b.x-p.x,b.y-p.y); return; }
  if(rush && S.st==='play'){ moveTo(p, b.x, b.y, vmax(p)*0.95, dt); if(c && c.tm!==p.tm && dB<1.6 && rnd()<0.12+p.gkv*0.012){ give(p); p.holdT=now+1.3; } return; }
  var ax=cl(b.x*0.42,-GW+0.4,GW-0.4), dd=cl(hyp(b.x,b.y-gy),0,60), out=cl(1.2+dd*0.09,1.2,5.5); moveTo(p, ax, gy+fw*out, vmax(p)*0.8, dt); p.face=Math.atan2(b.x-p.x,b.y-p.y); }
/* 슛이 골문으로 올 때 골키퍼 판정 */
function gkSave(){ var b=S.ball, sh=b.shot; if(!sh || sh.done) return; var tm=1-sh.tm, g=S.P.filter(function(p){ return p.tm===tm && p.gk && !p.out; })[0], fw=tm?-1:1; if(!g){ sh.done=true; return; }
  if(!sh.plan){ var vy=b.vy; if(vy*fw>=0){ sh.done=true; return; } var T=(g.y-b.y)/vy; if(T<0 || T>2.5) return; var x=b.x+b.vx*T, z=Math.max(0.14, b.z+b.vz*T-0.5*G*T*T); if(Math.abs(x)>GW+1.4 || z>GH+0.8){ sh.plan={miss:1}; sh.done=true; return; }
    var react=0.30-g.gkv*0.007, reach=Math.max(0,T-react)*(3.2+g.gkv*0.12)+1.9, dxg=x-g.x, need=Math.abs(dxg), can=need<reach && z<2.7+g.cm*0.002, corner=cl(need/GW,0,1), pr=can?cl(0.52+g.gkv*0.021-sh.sp*0.007-corner*0.16-(z>1.9?0.08:0)+(T>0.7?0.1:0), 0.08, 0.96):0;
    sh.plan={T:S.t+T, x:x, z:z, ok:rnd()<pr, far:need>0.9}; if(need>0.7){ g.dive={t0:S.t+Math.max(0,T-0.42), t1:S.t+T, x0:g.x, x1:g.x+cl(dxg,-reach,reach)*0.92}; var hi=z>1.2, right=dxg*fw<0; setAct(g, hi?'gkdive2':'gkdive', T, 'dive'); g.act.mir=hi?!right:right; g.act.te=S.t+T+1.5; g.busy=S.t+T+1.0; g.down=S.t+T+0.9; }
    else { setAct(g, z>1.5?'gkjump':(z>0.7?'gkcatchh':'gkcatch'), T, 'dive'); g.act.te=S.t+T+0.7; } }
  if(sh.plan && !sh.plan.miss && S.t>=sh.plan.T-0.02){ sh.done=true; if(sh.plan.ok){ S.on[sh.tm]++; sh.counted=1; if(!sh.plan.far && sh.sp<26){ give(g); g.holdT=S.t+1.4; flash('선방!',1); } else { b.vy=-b.vy*0.25+fw*(2+rnd()*3); b.vx=(sh.plan.x>g.x?1:-1)*(4+rnd()*5); b.vz=2+rnd()*3; S.lastTouch=g.i; S.lastTeam=g.tm; b.shot=null; b.tgt=-1; flash('선방!',1); } } } }
/* 오프사이드 자리에 있던 선수가 공을 받으면 */
function offCheck(p){ var o=S.off; if(!o) return false; S.off=null; if(p.tm!==o.tm || !o.ids[p.i]) return false; var at=o.ids[p.i], b=S.ball; S.stats.off[p.tm]++; b.own=-1; b.vx=b.vy=b.vz=0; b.shot=null; b.tgt=-1; S.restart={type:'of', tm:1-p.tm, x:at[0], y:at[1], t:S.t+1.3}; S.st='dead'; flash('오프사이드',1.3); return true; }
/* 뜬 공 다툼: 머리 높이면 헤더, 허리 높이면 발리. 미리 눌러 둔 키가 있으면 그 동작으로 이어진다 */
function aerial(){ var b=S.ball, now=S.t, cand=[]; if(b.z<1.05 || b.z>2.75 || b.vz>2.5) return false;
  S.P.forEach(function(p){ if(p.out || p.gk || p.noBall>now || p.down>now) return; var d=hyp(p.x-b.x,p.y-b.y); if(d<1.25 && b.z<2.65+(p.cm-180)*0.011) cand.push(p); }); if(!cand.length) return false;
  cand.forEach(function(p){ p.as=p.hea*0.6+(p.cm-170)*0.14+p.str*0.15+rnd()*6-hyp(p.x-b.x,p.y-b.y)*2.5; }); cand.sort(function(a,c){ return c.as-a.as; });
  var p=cand[0], fw=p.tm?-1:1, gy=goalY(p.tm), dG=hyp(p.x, gy-p.y), user=(p.tm===0 && !S.auto && p.i===S.ctrl), buf=(user && S.buf && now-S.buf.t<3)?S.buf:null, head=b.z>1.3, mine=p.tm===S.lastTeam;
  if(offCheck(p)) return true; S.lastTouch=p.i; S.lastTeam=p.tm; cand.slice(1).forEach(function(q){ q.jump=now; setAct(q,'header',0,'head'); q.busy=now+0.4; }); if(buf) S.buf=null;
  var shoot=buf?(buf.k==='shoot' && dG<32):(!user && mine && dG<17 && Math.abs(p.x)<14), clear=buf?(buf.k==='shoot' && dG>=32):!mine, passOn=buf?(buf.k!=='shoot'):(!user && mine && rnd()<0.3);
  if(shoot){ doShot(p, buf?buf.dir:null, 0.6, head?{head:true}:{volley:true}); return true; }
  p.noBall=now+0.35; p.busy=now+0.35; b.tgt=-1; b.shot=null; b.own=-1; var q=passOn?passTarget(p, (buf && buf.dir)?buf.dir:[0,fw], false, 0.3):null;
  if(q){ var u=unit(q.x-p.x,q.y-p.y), sp=cl(hyp(q.x-p.x,q.y-p.y)*1.1,7,15); b.vx=u[0]*sp; b.vy=u[1]*sp; b.vz=head?1.5:0.5; b.tgt=q.i; if(q.tm===0 && !S.auto){ S.recv=q.i; S.recvT=now+2.5; } markOff(p); }      /* 머리로 떨궈 주기 */
  else if(clear){ var aw=unit((p.x>0?1:-1)*(0.4+rnd()), fw*1.2); b.vx=aw[0]*12; b.vy=aw[1]*12; b.vz=5+rnd()*2; }      /* 수비: 걷어내기 */
  else { b.vx=p.vx*0.7+Math.sin(p.hd)*1.5; b.vy=p.vy*0.7+Math.cos(p.hd)*1.5; b.vz=head?-1:0; b.tgt=p.i; if(user){ S.recv=p.i; S.recvT=now+1.5; } p.noBall=now+0.2; }      /* 머리 · 가슴으로 받아 놓기 */
  if(q || clear) p.hd=Math.atan2(b.vx,b.vy);
  if(head){ setAct(p,'header',0,'head'); p.jump=now; } else setAct(p,'volley',0,'volley'); return true; }
function ballStep(dt){ var b=S.ball, now=S.t;
  if(S.pend && now>=S.pend.t){ var f=S.pend.f, pp=S.P[S.pend.p]; S.pend=null; if(b.own===pp.i) f(); }
  if(b.own>=0){ var p=S.P[b.own], sp0=hyp(p.vx,p.vy), tch=Math.max(0, Math.sin(p.ph*Math.PI*4)), off=0.42+(p.gk?-0.15:0)+tch*cl(sp0/7,0,1)*(p.sprint?0.55:0.3);      /* 드리블: 발걸음에 맞춰 공이 발에서 떨어졌다 붙는다 */
    b.x=p.x+Math.sin(p.hd)*off; b.y=p.y+Math.cos(p.hd)*off; b.z=p.gk?1.0:0.14; b.vx=p.vx; b.vy=p.vy; b.spin+=sp0*dt/0.14; if(sp0>0.3){ b.ax=p.vy/sp0; b.ay=-p.vx/sp0; } S.possT[p.tm]+=dt; return; }
  b.x+=b.vx*dt; b.y+=b.vy*dt; b.z+=b.vz*dt; var sp=hyp(b.vx,b.vy); b.spin+=sp*dt/0.14; if(sp>0.2){ b.ax=b.vy/sp; b.ay=-b.vx/sp; }
  if(b.z>0.14 || b.vz!==0){ b.vz-=G*dt; b.vx*=1-0.12*dt; b.vy*=1-0.12*dt; if(b.z<=0.14 && b.vz<0){ b.z=0.14; b.vz=-b.vz*0.52; b.vx*=0.78; b.vy*=0.78; if(b.vz<1.2){ b.vz=0; b.air=false; } } }      /* 땅에 닿으면 튄다 */
  else { b.z=0.14; var dec=5.2*dt; if(sp<=dec){ b.vx=b.vy=0; } else { b.vx-=b.vx/sp*dec; b.vy-=b.vy/sp*dec; } }
  if(Math.abs(b.y)>HY-0.15 && Math.abs(b.y)<HY+0.3){ if((Math.abs(Math.abs(b.x)-GW)<0.16 && b.z<GH) || (Math.abs(b.x)<GW && Math.abs(b.z-GH)<0.16)){ b.vy=-b.vy*0.55; b.vx*=0.7; b.y=(b.y>0?1:-1)*(HY-0.2); flash('골대!',1); b.shot=null; } }
  gkSave();
  if(S.st!=='play' && S.st!=='kickoff') return;
  if(!(b.shot && !b.shot.done) && aerial()) return;
  var best=null, bd=1e9;
  S.P.forEach(function(p){ if(p.out || p.noBall>now || p.down>now) return; var d=hyp(p.x-b.x,p.y-b.y), r=p.gk?(1.3+(b.z<2.4?0.5:0)):0.95; if(b.z>(p.gk?2.6:1.05)) return; if(d<r && d<bd){ bd=d; best=p; } });
  if(best){ var spd=Math.sqrt(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz), ctrl=best.gk?26:13+best.dri*0.55; if(b.shot && !b.shot.done && best.tm!==b.shot.tm && !best.gk){ b.vx=-b.vx*0.3+gauss()*3; b.vy=-b.vy*0.3; b.shot=null; S.lastTouch=best.i; S.lastTeam=best.tm; best.noBall=now+0.3; flash('수비 차단',0.8); return; }
    if(offCheck(best)) return;
    var bf=(best.tm===0 && !S.auto && best.i===S.ctrl && S.buf && now-S.buf.t<3 && !best.gk)?S.buf:null;
    if(spd>ctrl && !best.gk && !bf){ b.vx=b.vx*0.35+gauss()*1.5; b.vy=b.vy*0.35+gauss()*1.5; b.vz=0; b.tgt=-1; best.noBall=now+0.25; S.lastTouch=best.i; S.lastTeam=best.tm; return; }
    var was=S.poss; give(best); if(best.gk) best.holdT=now+1.2; if(best.tm===1 && was!==1) pickDef();
    if(bf){ S.buf=null; fireCharge(best, bf.k, bf.pw, bf, bf.dir, bf.dir||[Math.sin(best.hd),Math.cos(best.hd)], true); } } }      /* 미리 눌러 둔 논스톱 동작 */
function step(dt){ S.t+=dt; var b=S.ball, now=S.t;
  if(S.st==='kickoff'){ S.stT-=dt; if(S.stT<=0) S.st='play'; }
  if(S.st==='set' && b.own<0 && !S.pend) S.st='play';
  if(S.st==='set'){ S.stT-=dt; if(S.stT<=0 && S.setTm===0 && !S.auto && b.own>=0 && S.P[b.own].tm===0 && !S.pend){ var k=S.P[b.own]; if(S.pk && S.pk.k===k.i){ doShot(k,null,0.7); S.pk=null; } else doPass(k,[Math.sin(k.hd),Math.cos(k.hd)],0.4); S.st='play'; } }
  if(S.st==='dead'){ S.P.forEach(function(p){ if(p.out) return; steer(p, p.cheer?0:p.vx*0.6, p.cheer?0:p.vy*0.6, dt); p.x+=p.vx*dt; p.y+=p.vy*dt; p.ph=(p.ph+dt*cl(hyp(p.vx,p.vy)/2.5,0,2.7)/(52/30))%1; }); ballStep(dt); if(S.restart && now>=S.restart.t){ if(S.endHalf){ S.endHalf=false; halfEnd(); } else doRestart(); } return; }
  if(S.st==='play'){ S.clock+=dt*45/S.halfLen; var lim=S.half===1?45:90; if(S.clock>=lim && (b.own<0 || Math.abs(b.y)<30 || S.clock>lim+2)){ S.clock=lim; S.st='dead'; S.endHalf=true; S.restart={type:'half', t:now+1.6}; flash(S.half===1?'전반 종료':'경기 종료', 1.6); return; }
    if(S.clock>60 && !S.aiSub1){ S.aiSub1=1; aiSubs(); } if(S.clock>75 && !S.aiSub2){ S.aiSub2=1; aiSubs(); } }
  if(S.pk && S.st==='play') S.pk=null;
  var c=b.own>=0?S.P[b.own]:null; if(c) S.poss=c.tm;
  if(c && c.tm===0 && !c.gk) S.ctrl=c.i; if(S.recv!=null && S.recvT<now) S.recv=null; if(S.buf && (now-S.buf.t>3 || (c && c.tm===1))) S.buf=null;
  if(S.P[S.ctrl].out) pickDef(S.ctrl);
  if(b.own<0 && S.recv!=null && !S.auto && S.ctrl!==S.recv && !S.P[S.recv].gk && !S.P[S.recv].out && S.lastTeam===0) S.ctrl=S.recv;      /* 패스를 받을 선수로 조종이 넘어간다 */
  S.P.forEach(function(p){ if(p.out) return; p.sprint=false; p.shield=false;
    if(p.slide){ var e=now-p.slide.t0; if(e<0.6){ var v=e<0.12?4:10*(1-e/0.6); p.vx=Math.sin(p.slide.hd)*v; p.vy=Math.cos(p.slide.hd)*v; if(!p.slide.hit && e>0.12 && hyp(b.x-p.x,b.y-p.y)<1.5){ p.slide.hit=true; resolveTackle(p,true); } } else { p.vx*=0.8; p.vy*=0.8; if(e>1.2) p.slide=null; } return; }
    if(p.tk && now>=p.tk){ p.tk=0; resolveTackle(p,false); if(S.st!=='play') return; }
    if(p.gk && b.own!==p.i) gkStep(p, dt);
    else if(p.tm===0 && p.i===S.ctrl && !p.gk && !S.auto) userStep(p, dt);
    else if(b.own===p.i){ if(p.tm===0 && p.gk && !S.auto){ if(now>(p.holdT||0) && p.busy<=now && !S.pend){ var q=passTarget(p,[0,1],false); if(q) doPass(p,unit(q.x-p.x,q.y-p.y),0.5); else doLob(p,[0,1],0.8); S.st='play'; } steer(p,0,0,dt); } else aiCarrier(p, dt); } });
  c=b.own>=0?S.P[b.own]:null;
  [0,1].forEach(function(tm){ if(S.poss===tm && (c || (b.own<0 && S.lastTeam===tm && b.tgt>=0))){ S.P.forEach(function(p){ if(p.tm===tm && !p.out && !p.gk && p!==c && !(tm===0 && p.i===S.ctrl && !S.auto) && !p.slide && p.down<=now) aiOff(p, dt); }); } else aiDefend(tm, dt); });
  /* 움직임 · 체력 · 겹침 */
  S.P.forEach(function(p){ if(p.out) return; var sp=hyp(p.vx,p.vy); p.x+=p.vx*dt; p.y+=p.vy*dt; p.x=cl(p.x,-HX-2,HX+2); p.y=cl(p.y,-HY-2,HY+2);
    var drain=(p.sprint && sp>4)?5.2*(1.3-p.stm/40):(sp>4.2?0.7:(sp>1.5?-0.9:-2.2)); p.sta=cl(p.sta-drain*dt*(180/S.halfLen),0,100);      /* 달리기 키를 누르고 뛸 때 많이 닳고, 걷거나 서 있으면 찬다 */
    var lock=(p.act && now<p.act.te && p.act.type!=='skill') || p.dive || p.turnLock>now;
    if(p.spinT && now-p.spinT<0.55){ p.hd=wrap(p.hd+dt*Math.PI*2/0.55); }
    else if(!lock){ var want=null, jock=(p.tm===0 && p.i===S.ctrl && K.slow && b.own!==p.i && !S.auto); if(jock) want=Math.atan2(b.x-p.x,b.y-p.y); else if(p.gk && p.face!=null && b.own!==p.i) want=p.face; else if(sp>0.6) want=Math.atan2(p.vx,p.vy); else if(b.own!==p.i && hyp(b.x-p.x,b.y-p.y)<25) want=Math.atan2(b.x-p.x,b.y-p.y);
      if(want!=null) p.hd=wrap(p.hd+wrap(want-p.hd)*Math.min(1, dt*(sp>0.6?(6+p.agi*0.45):3))); }
    p.ph=(p.ph+dt*cl(sp/2.5,0,2.7)/(52/30))%1; });
  var A=live(); for(var i=0;i<A.length;i++) for(var j=i+1;j<A.length;j++){ var a=A[i], d2=A[j], dx=d2.x-a.x, dy=d2.y-a.y, d=hyp(dx,dy); if(d<0.62 && d>1e-4){ var k2=(0.62-d)/2, wa=a.str/(a.str+d2.str); dx/=d; dy/=d; a.x-=dx*k2*(1-wa); a.y-=dy*k2*(1-wa); d2.x+=dx*k2*wa; d2.y+=dy*k2*wa; } }
  ballStep(dt); checkOut(); }
function halfEnd(){ if(S.half===1){ S.half=2; S.clock=45; S.P.forEach(function(p){ p.sta=Math.min(100,p.sta+28); }); kickoff(1); flash('후반 시작',1.4); } else { S.over=true; S.st='end'; } }
function finish(){ if(S.sent) return; S.sent=true; post({t:'fm-play-end', quit:!!S.quit, score:S.score, shots:S.shots, on:S.on, poss:Math.round(S.possT[0]/Math.max(1,S.possT[0]+S.possT[1])*100), sc:S.stats.sc, yc:S.stats.yc, rc:S.stats.rc, off:S.stats.off, fouls:S.stats.fouls, subs:S.subs}); }

/* ── 자세: 서 있기 + 앞으로 달리기 · 뒷걸음 · 옆걸음 섞기 + 동작(킥 · 헤더 · 발리 …) ── */
function pose(p, t){ var A=P3.A, q=A.q0, h=A.h0, b=S.ball, al=cl(1-hyp(b.x-p.x,b.y-p.y)/30,0.2,1), aw=0, f0=Math.sin(p.hd), f1=Math.cos(p.hd), vf=p.vx*f0+p.vy*f1, vs=p.vx*f1-p.vy*f0;
  p3Idle_(p.T, t, al, q, h);
  var hasB=!!(A.clips.back && A.clips.strafe && A.q3), mv=hasB?cl(Math.max(0,vf)/2.2,0,1):cl(hyp(p.vx,p.vy)/2.2,0,1), bk=hasB?cl(-vf/1.8,0,1):0, ss=hasB?cl((Math.abs(vs)-Math.abs(vf)*0.6)/1.6,0,1):0, lac=0;
  if(mv>0.02){ p3Sample_(A.clips.jog, p.ph*P3_CLIP.jog.loop, P3_CLIP.jog.loop, A.q1, A.h1); lac=mv; }
  if(bk>0.02){ var cb=P3_CLIP.back; p3Sample_(A.clips.back, p.ph*cb.loop, cb.loop, lac?A.q3:A.q1, lac?A.h3:A.h1); if(lac) p3Mix_(A.q1, A.h1, A.q3, A.h3, bk/(lac+bk)); lac+=bk; }
  if(ss>0.02){ var cs=P3_CLIP.strafe; p3Sample_(A.clips[vs>0?'strafe_m':'strafe']||A.clips.strafe, p.ph*cs.loop, cs.loop, lac?A.q3:A.q1, lac?A.h3:A.h1); if(lac) p3Mix_(A.q1, A.h1, A.q3, A.h3, ss/(lac+ss)); lac+=ss; }
  if(lac>0.02) p3Mix_(q, h, A.q1, A.h1, Math.min(1, lac));
  var e=p.act; if(e && t>=e.ts && t<=e.te){ var c=P3_CLIP[e.clip], fi=c.fi||0.12, fo=c.fo||0.25; aw=Math.min(p3Sm_((t-e.ts)/fi), p3Sm_((e.te-t)/fo)); var ct=Math.max(c.a||0, c.tc+(t-e.tc));
    if(c.proc){ A.q1.set(q); A.h1[0]=h[0]; A.h1[1]=h[1]; A.h1[2]=h[2]; p3Proc_(e.clip, A.q1, A.h1, t-e.tc, e); p3Mix_(q, h, A.q1, A.h1, aw); }
    else { var cc=A.clips[e.clip+(e.mir?'_m':'')]||A.clips[e.clip]; if(cc){ p3Sample_(cc, ct*A.fps, 0, A.q1, A.h1); var hk=(e.type==='dive'||e.type==='slide'||e.type==='fall')?0.25:0.15; A.h1[0]*=hk; A.h1[2]*=hk; p3Mix_(q, h, A.q1, A.h1, aw); } } }
  if(p.jump && t-p.jump<0.5 && t>=p.jump-0.2){ var uj=(t-p.jump+0.2)/0.7; h[1]+=0.45*Math.sin(Math.PI*cl(uj,0,1)); }      /* 헤더: 뛰어오른다 */
  var ln=cl(Math.max(0,vf)/9,0,1)*(1-aw); if(ln){ p3Turn_(q, A.B.hips, 0, ln*0.22); p3Turn_(q, A.B.spine1, 0, ln*0.15); }
  if(p.cheer && t-p.cheer<2.6){ var cw=p3Sm_((t-p.cheer)/0.3)*p3Sm_((p.cheer+2.6-t)/0.4); p3Cheer_(q, 1+Math.floor(p.seed*3), cw*(1-mv*0.5), t, p.seed); }
  if(!aw){ var dx=b.x-p.x, dy=b.y-p.y, d=hyp(dx,dy); if(d>1){ var yaw=cl(-wrap(Math.atan2(dx,dy)-p.hd),-1.1,1.1)*(1-0.5*mv); p3Turn_(q, A.B.neck, 1, yaw*0.34); p3Turn_(q, A.B.head, 1, yaw*0.44); } }      /* 공을 본다 */
  p3FK_(q, h); }

/* ── 경기장: 2층 관중석 · 지붕 · 조명 · 잔디 무늬 · 광고판 · 골망 ── */
function crowdPat(){ if(S.crowdPat) return S.crowdPat; var c=document.createElement('canvas'); c.width=160; c.height=96; var x=c.getContext('2d'); x.fillStyle='#10141b'; x.fillRect(0,0,160,96); var h=S.rgb[0], a=S.rgb[1], s=1234567;
  var r=function(){ s=(s*1664525+1013904223)>>>0; return s/4294967296; };
  for(var row=0;row<12;row++) for(var i=0;i<40;i++){ var v=r(), col=v<0.36?h:(v<0.44?a:(v<0.7?[200,205,214]:(v<0.86?[70,78,92]:[226,190,150]))), k=0.55+r()*0.45, px=i*4+(row%2?2:0)+r()*1.2, py=row*8+2+r()*1.5; x.fillStyle='rgb('+Math.round(col[0]*k)+','+Math.round(col[1]*k)+','+Math.round(col[2]*k)+')'; x.fillRect(px,py+2.4,2.6,3.6); x.fillStyle='rgb('+Math.round(220*k)+','+Math.round(184*k)+','+Math.round(150*k)+')'; x.fillRect(px+0.5,py,1.7,2.2); }
  S.crowdPat=ctx.createPattern(c,'repeat'); return S.crowdPat; }
function quad(c, pts, fill){ if(tvPoly_(ctx,c,pts)){ ctx.fillStyle=fill; ctx.fill(); return true; } return false; }
function stadium(c){ var W=R.W, H=R.H, hx=HX, hy=HY, i, t=S.t;
  var sky=ctx.createLinearGradient(0,0,0,H*0.5); sky.addColorStop(0,'#04060c'); sky.addColorStop(0.55,'#0a1322'); sky.addColorStop(1,'#122036'); ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
  var pat=crowdPat(), bob=(S.crowd && t-S.crowd<3)?Math.sin(t*14)*1.5:0;      /* 골이 들어가면 관중이 들썩인다 */
  var tier=function(p0, p1, o0, o1, z0, z1){ if(tvPoly_(ctx,c,[[p0[0],p0[1],z0],[p1[0],p1[1],z0],[o1[0],o1[1],z1],[o0[0],o0[1],z1]])){ ctx.save(); ctx.clip(); ctx.fillStyle=pat; ctx.translate(0,bob); ctx.fillRect(0,-4,W,H+8); ctx.translate(0,-bob); var g=ctx.createLinearGradient(0,0,0,H*0.45); g.addColorStop(0,'rgba(4,6,12,.6)'); g.addColorStop(1,'rgba(4,6,12,.08)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); ctx.restore(); } };
  var B=9, D1=20, D2=36;
  [[[-hx-B,-hy-B],[-hx-B,hy+B],[-hx-D1,-hy-D1],[-hx-D1,hy+D1],[-hx-D1-2,-hy-D1-2],[-hx-D1-2,hy+D1+2],[-hx-D2,-hy-D2],[-hx-D2,hy+D2]],
   [[-hx-B,hy+B],[hx+B,hy+B],[-hx-D1,hy+D1],[hx+D1,hy+D1],[-hx-D1-2,hy+D1+2],[hx+D1+2,hy+D1+2],[-hx-D2,hy+D2],[hx+D2,hy+D2]],
   [[hx+B,-hy-B],[-hx-B,-hy-B],[hx+D1,-hy-D1],[-hx-D1,-hy-D1],[hx+D1+2,-hy-D1-2],[-hx-D1-2,-hy-D1-2],[hx+D2,-hy-D2],[-hx-D2,-hy-D2]]].forEach(function(s){
    quad(c, [[s[0][0],s[0][1],0],[s[1][0],s[1][1],0],[s[1][0],s[1][1],1.6],[s[0][0],s[0][1],1.6]], '#0c1016');
    tier(s[0], s[1], s[2], s[3], 1.6, 9); quad(c, [[s[2][0],s[2][1],9],[s[3][0],s[3][1],9],[s[5][0],s[5][1],11.5],[s[4][0],s[4][1],11.5]], '#141a24');
    tier(s[4], s[5], s[6], s[7], 11.5, 24); quad(c, [[s[6][0],s[6][1],24],[s[7][0],s[7][1],24],[s[7][0],s[7][1],27],[s[6][0],s[6][1],27]], '#1b2230');
    if(tvLine_(ctx,c,[[s[6][0],s[6][1],27],[s[7][0],s[7][1],27]])){ ctx.strokeStyle='rgba(180,200,235,.55)'; ctx.lineWidth=Math.max(1.5,R.u*2.5); ctx.stroke(); } });
  [[-hx-D2,-hy-D2],[-hx-D2,hy+D2],[-hx-D2,-18],[-hx-D2,18]].forEach(function(l){ var p=tvP_(c,l[0],l[1],33); if(!p) return; var rr=Math.max(50, p.s*14), g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,rr); g.addColorStop(0,'rgba(235,242,255,.85)'); g.addColorStop(0.12,'rgba(200,220,255,.32)'); g.addColorStop(1,'rgba(160,190,255,0)'); ctx.fillStyle=g; ctx.fillRect(p.x-rr,p.y-rr,rr*2,rr*2); });
  quad(c, [[-hx-B,-hy-B],[hx+B+14,-hy-B],[hx+B+14,hy+B],[-hx-B,hy+B]], '#12331f');
  quad(c, [[-hx-3,-hy-3],[hx+3,-hy-3],[hx+3,hy+3],[-hx-3,hy+3]], '#1c5a16');
  var NB=14; for(i=0;i<NB;i++){ var a0=-hy+i*105/NB, a1=a0+105/NB; quad(c, [[-hx,a0],[hx,a0],[hx,a1],[-hx,a1]], (i%2)?'#1a5714':'#226a1b'); }
  for(i=1;i<8;i+=2){ var b0=-hx+i*68/8, b1=b0+68/8; quad(c, [[b0,-hy],[b1,-hy],[b1,hy],[b0,hy]], 'rgba(255,255,255,.03)'); }
  var cp=tvP_(c,S.cam.x-6,S.cam.y,0); if(cp){ var lg=ctx.createRadialGradient(cp.x,cp.y,0,cp.x,cp.y,W*0.62); lg.addColorStop(0,'rgba(255,255,220,.10)'); lg.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=lg; ctx.fillRect(0,0,W,H); }
  ctx.lineJoin='round'; ctx.lineCap='round';
  var stroke=function(pts, cx2, cy2){ var p=tvP_(c,cx2,cy2,0), lw=cl((p?p.s:6)*0.13, 1.1, 4.4); if(tvLine_(ctx,c,pts)){ ctx.lineWidth=lw; ctx.strokeStyle='rgba(244,247,250,.92)'; ctx.stroke(); } };
  stroke(tvRect_(-hx,-hy,hx,hy,14), 0, 0); stroke(tvSeg_([-hx,0],[hx,0],14), 0, 0); stroke(tvArc_(0,0,9.15,0,Math.PI*2,56), 0, 0);
  [-1,1].forEach(function(s){ var gy=s*hy; stroke(tvRect_(-20.16, gy, 20.16, gy-s*16.5, 8), 0, gy-s*8); stroke(tvRect_(-9.16, gy, 9.16, gy-s*5.5, 4), 0, gy-s*3);
    var an=Math.acos(5.5/9.15), pc=gy-s*11, mid=(s>0)?-Math.PI/2:Math.PI/2; stroke(tvArc_(0,pc,9.15,mid-an,mid+an,20), 0, pc-s*7);
    [-1,1].forEach(function(sx){ var cxn=sx*hx, ac=Math.atan2(-s,-sx); stroke(tvArc_(cxn,gy,1,ac-Math.PI/4,ac+Math.PI/4,8), cxn, gy);
      if(tvLine_(ctx,c,[[cxn,gy,0],[cxn,gy,1.6]])){ ctx.strokeStyle='rgba(240,240,240,.9)'; ctx.lineWidth=1.5; ctx.stroke(); } quad(c, [[cxn,gy,1.6],[cxn,gy-s*0.55,1.42],[cxn,gy,1.22]], '#ffd34d'); }); });
  [[0,0],[0,hy-11],[0,-hy+11]].forEach(function(sp){ quad(c, tvCircle_(sp[0],sp[1],0.28,10), 'rgba(255,255,255,.92)'); });
  var L=8, n=0, nm=String(S.teams[0].name||'').slice(0,8); for(var y=-hy-2;y<hy+2;y+=L){ n++; quad(c, [[-hx-5,y,0],[-hx-5,y+L,0],[-hx-5,y+L,1.0],[-hx-5,y,1.0]], (n%2)?S.col[0]:'#0d1118'); var mp=tvP_(c,-hx-5,y+L/2,0.5); if(mp && !(n%2)){ ctx.font='800 '+Math.round(cl(mp.s*0.62,7,16))+'px Pretendard, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='rgba(255,255,255,.8)'; ctx.fillText(nm, mp.x, mp.y); } }
  [-1,1].forEach(function(s){ var m=0; for(var x=-hx-4;x<hx+4;x+=L){ m++; quad(c, [[x,s*(hy+5),0],[x+L,s*(hy+5),0],[x+L,s*(hy+5),1.0],[x,s*(hy+5),1.0]], (m%2)?'#0d1118':S.col[s>0?1:0]); } }); }
function goals(c){ [-1,1].forEach(function(s){ var gy=s*HY, dep=s*2.3, gb=GH*0.72, gp=tvP_(c,0,gy,0), lw=cl((gp?gp.s:6)*0.16, 1.4, 5);
    ctx.strokeStyle='rgba(255,255,255,.22)'; ctx.lineWidth=Math.max(0.6,lw*0.22);
    for(var nx=-GW;nx<=GW+0.01;nx+=0.61){ if(tvLine_(ctx,c,[[nx,gy,GH],[nx,gy+dep,gb],[nx,gy+dep,0]])) ctx.stroke(); }
    for(var nz=0.4;nz<gb;nz+=0.5){ if(tvLine_(ctx,c,[[-GW,gy+dep,nz],[GW,gy+dep,nz]])) ctx.stroke(); if(tvLine_(ctx,c,[[-GW,gy,nz*GH/gb],[-GW,gy+dep,nz]])) ctx.stroke(); if(tvLine_(ctx,c,[[GW,gy,nz*GH/gb],[GW,gy+dep,nz]])) ctx.stroke(); }
    ctx.strokeStyle='rgba(255,255,255,.97)'; ctx.lineWidth=lw; if(tvLine_(ctx,c,[[-GW,gy,0],[-GW,gy,GH],[GW,gy,GH],[GW,gy,0]])) ctx.stroke(); }); }

/* ── 그리기 ── */
function camera(){ var b=S.ball, c=S.cam, tx=cl(b.x*0.62,-16,16)+5, ty=cl(b.y+b.vy*0.25,-HY+22,HY-22); c.x+=(tx-c.x)*0.06; c.y+=(ty-c.y)*0.08;
  return tvCam_({tx:c.x, ty:c.y, tz:0, dist:R.dist, elev:0.56, yaw:-Math.PI/2}, R); }
function ring(c, p, col, r, w){ if(tvPoly_(ctx, c, tvCircle_(p.x, p.y, r, 18))){ ctx.strokeStyle=col; ctx.lineWidth=w||Math.max(2, R.u*3.2); ctx.stroke(); } }
function draw(){ var W=R.W, H=R.H, c=camera(), t=S.t, b=S.ball, i, p, u=S.P[S.ctrl];
  ctx.setTransform(R.dpr,0,0,R.dpr,0,0); stadium(c);
  if(u && !S.over && !S.auto){ ring(c, u, '#FFD34D', 0.95); var hd=u.hd; if(tvPoly_(ctx,c,[[u.x+Math.sin(hd)*1.5,u.y+Math.cos(hd)*1.5],[u.x+Math.sin(hd+0.5)*1.05,u.y+Math.cos(hd+0.5)*1.05],[u.x+Math.sin(hd-0.5)*1.05,u.y+Math.cos(hd-0.5)*1.05]])){ ctx.fillStyle='#FFD34D'; ctx.fill(); } }
  if(b.own>=0 && S.P[b.own].tm===1) ring(c, S.P[b.own], 'rgba(255,90,110,.8)', 0.8);
  if(S.recv!=null && b.own<0 && !S.auto && S.recv!==S.ctrl) ring(c, S.P[S.recv], 'rgba(255,255,255,.55)', 0.7, 1.5);
  var land=(b.own<0 && b.z>1)?landing():null; if(land) ring(c, land, 'rgba(255,255,255,.8)', 0.6, 1.5);      /* 뜬 공이 떨어질 자리 */
  if(b.z>0.5){ var sh=tvP_(c,b.x,b.y,0); if(sh){ ctx.fillStyle='rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(sh.x,sh.y,sh.s*0.24,sh.s*0.11,0,0,Math.PI*2); ctx.fill(); } }
  goals(c);
  var pw2=Math.round(W*R.dpr), ph2=Math.round(H*R.dpr), cap=Math.sqrt(2400000/(pw2*ph2)); if(cap<1){ pw2=Math.round(pw2*cap); ph2=Math.round(ph2*cap); }
  if(!S.pool) S.pool=[]; var A=P3.A, L=live();
  for(i=0;i<L.length;i++){ p=L[i]; pose(p, t); if(!S.pool[p.i]) S.pool[p.i]=new Float32Array(A.nb*12); S.pool[p.i].set(A.pal); }
  if(p3Begin_(c, W, H, pw2, ph2)){ p3Pass_(0.34);
    for(i=0;i<L.length;i++){ p=L[i]; p3DrawBody_(p.x, p.y, p.hd, PS*p.T.sc, S.pool[p.i], p.T.wd); }
    var br=0.11*PS*1.18; p3DrawBall_(b.x, b.y, Math.max(br,b.z), br, 1, 0, 0);
    p3Pass_(0); p3NumTex_(S.numCv); var last='';
    for(i=0;i<L.length;i++){ p=L[i]; var kit=S.kit[p.gk?2+p.tm:p.tm]; if(kit.id!==last){ p3SetKit_(kit); last=kit.id; } p3SetNum_(p.cell); p3SetLook_(p.look); p3DrawBody_(p.x, p.y, p.hd, PS*p.T.sc, S.pool[p.i], p.T.wd); }
    p3SetNum_(-1); p3DrawBall_(b.x, b.y, Math.max(br,b.z), br, b.ax, b.ay, b.spin); p3End_(); ctx.drawImage(P3.cv, 0, 0, W, H); }
  var vg=ctx.createRadialGradient(W/2,H*0.52,H*0.35,W/2,H*0.52,W*0.78); vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.4)'); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
  hud(c); }
function txt(s, x, y, f, col, al){ ctx.font=f; ctx.fillStyle=col; ctx.textAlign=al||'left'; ctx.textBaseline='alphabetic'; ctx.fillText(s, x, y); }
function box(x,y,w,h,col){ ctx.fillStyle=col; ctx.fillRect(x,y,w,h); }
var F='Pretendard, "Malgun Gothic", sans-serif', CH={pass:'패스', thru:'스루패스', lob:'롱패스 · 크로스', shoot:'슛'};
function keyName(c){ return String(c||'').replace(/^Key/,'').replace(/^Digit/,'').replace('ArrowUp','↑').replace('ArrowDown','↓').replace('ArrowLeft','←').replace('ArrowRight','→').replace('ShiftLeft','Shift').replace('ControlLeft','Ctrl').replace('AltLeft','Alt'); }
function staCol(v){ return v>50?'#3FD08A':(v>22?'#FFD34D':'#ff5b6e'); }
function hud(c){ var W=R.W, H=R.H, u=S.P[S.ctrl], b=S.ball;
  if(u && !S.over && !S.auto){ var q=tvP_(c,u.x,u.y,2.15*PS); if(q){ ctx.font='700 13px '+F; var w=Math.max(54, ctx.measureText(u.n).width+14); box(q.x-w/2,q.y-20,w,18,'rgba(10,12,16,.72)'); txt(u.n, q.x, q.y-7, '700 13px '+F, '#FFD34D', 'center'); box(q.x-w/2,q.y-2,w,4,'rgba(0,0,0,.65)'); box(q.x-w/2,q.y-2,w*u.sta/100,4,staCol(u.sta)); if(u.yc) box(q.x+w/2+3,q.y-19,7,10,'#FFD34D'); } }
  if(b.own>=0 && S.P[b.own].tm===1){ var o=S.P[b.own], q2=tvP_(c,o.x,o.y,2.15*PS); if(q2) txt(o.n, q2.x, q2.y-7, '600 12px '+F, 'rgba(255,255,255,.85)', 'center'); }
  /* 점수판 */
  var x=18, y=16; box(x,y,330,44,'rgba(10,12,16,.82)'); box(x,y,6,44,S.col[0]); box(x+324,y,6,44,S.col[1]);
  var mm=Math.floor(S.clock), ss=Math.floor((S.clock-mm)*60); txt((mm<10?'0':'')+mm+':'+(ss<10?'0':'')+ss, x+165, y+15, '600 11px '+F, '#9FA6B2', 'center'); txt(S.score[0]+' - '+S.score[1], x+165, y+37, '800 20px '+F, '#fff', 'center');
  txt(String(S.teams[0].name||'').slice(0,8), x+16, y+29, '700 14px '+F, '#fff', 'left'); txt(String(S.teams[1].name||'').slice(0,8), x+314, y+29, '700 14px '+F, '#fff', 'right');
  txt((S.half===1?'전반':'후반')+((S.stats.rc[0]||S.stats.rc[1])?'  ·  '+onField(0).length+'명 : '+onField(1).length+'명':''), x+165, y+58, '600 11px '+F, 'rgba(255,255,255,.75)', 'center');
  /* 힘 게이지 */
  var ch=S.charge, bf=S.buf; if((ch || bf) && !S.over && !S.auto){ var pw=ch?cl((S.t-ch.t)/0.9,0,1):bf.pw, k=ch?ch.k:bf.k, m=ch||bf, gx=18, gy=H-66, gw=250, shot=k==='shoot', lab=CH[k]+(m.fin?(shot?' · 감아차기':(k==='pass'?' · 인사이드':'')):'')+(m.call?(shot?' · 칩슛':(k==='lob'?' · 얼리 크로스':(k==='thru'?' · 로빙 스루':' · 2대1'))):'')+(ch?'':'  (논스톱)');
    box(gx,gy,gw+8,42,'rgba(10,12,16,.84)'); txt(lab, gx+8, gy+16, '700 12px '+F, '#E8EAEE', 'left'); box(gx+6,gy+24,gw-4,11,'rgba(255,255,255,.12)'); if(shot) box(gx+6+(gw-4)*0.85,gy+24,(gw-4)*0.15,11,'rgba(255,91,110,.35)');
    box(gx+6,gy+24,(gw-4)*pw,11,(shot&&pw>0.85)?'#ff5b6e':'#FFD34D'); txt(Math.round(pw*100)+'%', gx+gw, gy+16, '700 12px '+F, '#FFD34D', 'right'); }
  /* 레이더 */
  var rw=190, rh=rw*HX/HY, rx=(W-rw)/2, ry=H-rh-14; box(rx,ry,rw,rh,'rgba(8,30,14,.62)'); ctx.strokeStyle='rgba(255,255,255,.5)'; ctx.lineWidth=1; ctx.strokeRect(rx+.5,ry+.5,rw-1,rh-1); ctx.beginPath(); ctx.moveTo(rx+rw/2,ry); ctx.lineTo(rx+rw/2,ry+rh); ctx.stroke();
  var px=function(p){ return [rx+(p.y+HY)/(2*HY)*rw, ry+(p.x+HX)/(2*HX)*rh]; };
  S.P.forEach(function(p){ if(p.out) return; var a=px(p); ctx.fillStyle=p.i===S.ctrl?'#FFD34D':(p.tm?S.col[1]:S.col[0]); ctx.strokeStyle='rgba(0,0,0,.6)'; ctx.beginPath(); ctx.arc(a[0],a[1],p.i===S.ctrl?4:3,0,Math.PI*2); ctx.fill(); ctx.stroke(); });
  var ba=px(b); ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(ba[0],ba[1],2.2,0,Math.PI*2); ctx.fill();
  if(S.msgT>0){ ctx.globalAlpha=cl(S.msgT/0.3,0,1); var big=S.msg.indexOf('GOAL')===0, fs=big?54:30; ctx.font='900 '+fs+'px '+F; var mw=ctx.measureText(S.msg).width+44; box(W/2-mw/2,H*0.3-fs,mw,fs+18,'rgba(10,12,16,.5)'); txt(S.msg, W/2, H*0.3, '900 '+fs+'px '+F, /경고|퇴장/.test(S.msg)?'#FFD34D':'#fff', 'center'); ctx.globalAlpha=1; }
  var kn=function(k){ return keyName(KEYS[k]); };
  if(S.st==='set' && S.setTm===0 && !S.auto) txt(kn('pass')+' 패스 · '+kn('lob')+' 크로스 · '+kn('shoot')+' 슛  ('+Math.max(0,Math.ceil(S.stT))+')', W/2, H*0.2, '700 16px '+F, '#FFD34D', 'center');
  if(S.help && !S.over && !S.paused){ var L=['방향키  이동      '+kn('sprint')+'  달리기', kn('pass')+'  패스 / 선수 전환      '+kn('thru')+'  스루패스 / 골키퍼 나오기', kn('lob')+'  롱패스·크로스 / 슬라이딩', kn('shoot')+'  슛 / 태클 · 헤더   (누르고 있으면 세게)', kn('call')+'  협력수비 · '+kn('call')+'+'+kn('lob')+' 얼리 크로스 · '+kn('call')+'+'+kn('shoot')+' 칩슛', kn('fin')+'+'+kn('shoot')+'  감아차기 · '+kn('fin')+'+'+kn('pass')+'  인사이드 패스', kn('skill')+'  헛다리 · +앞 힐 플릭 · +옆 사이드 스텝 · +뒤 턴', kn('slow')+'  천천히 · +뒤 드래그백 · +옆 볼 롤', 'Esc  일시정지 · 교체      F1  도움말 숨기기'], hx2=W-346, hy2=16;
    box(hx2,hy2,330,L.length*19+14,'rgba(10,12,16,.78)'); L.forEach(function(s,i){ txt(s, hx2+12, hy2+22+i*19, '500 12.5px '+F, i===L.length-1?'#9FA6B2':'#E8EAEE', 'left'); }); }
  if(S.paused) menu();
  if(S.over && !S.quit){ box(0,0,W,H,'rgba(0,0,0,.66)'); var r=S.score[0]>S.score[1]?'승리':(S.score[0]<S.score[1]?'패배':'무승부'); txt('경기 종료', W/2, H/2-70, '700 20px '+F, '#C9CED6', 'center'); txt(S.score[0]+' - '+S.score[1], W/2, H/2-6, '900 64px '+F, '#fff', 'center'); txt(r, W/2, H/2+34, '800 24px '+F, '#FFD34D', 'center');
    txt('슈팅 '+S.shots[0]+' : '+S.shots[1]+'   ·   유효 '+S.on[0]+' : '+S.on[1]+'   ·   오프사이드 '+S.stats.off[0]+' : '+S.stats.off[1]+'   ·   경고 '+S.stats.yc[0]+' : '+S.stats.yc[1]+'   ·   퇴장 '+S.stats.rc[0]+' : '+S.stats.rc[1], W/2, H/2+66, '500 14px '+F, '#C9CED6', 'center'); txt('Enter — 돌아가기', W/2, H/2+100, '600 15px '+F, '#fff', 'center'); } }
function menu(){ var W=R.W, H=R.H, m=S.menu, A=onField(0), B=S.bench[0], w=Math.min(720,W-40), x0=(W-w)/2, hh=Math.min(H-40,470), y0=Math.max(20,(H-hh)/2), rh=27;
  box(0,0,W,H,'rgba(0,0,0,.68)'); box(x0,y0,w,hh,'rgba(14,17,23,.96)'); txt('일시정지 · 교체', x0+20, y0+34, '900 22px '+F, '#fff', 'left'); txt('교체 '+S.subs[0]+' / '+S.subMax, x0+w-20, y0+34, '700 14px '+F, '#FFD34D', 'right');
  txt('뛰는 선수 (체력)', x0+20, y0+62, '700 12px '+F, '#9FA6B2', 'left'); txt('교체 선수', x0+w/2+10, y0+62, '700 12px '+F, '#9FA6B2', 'left');
  A.forEach(function(p,k){ var yy=y0+72+k*rh, on=!m.col && m.a===k; box(x0+14,yy,w/2-24,rh-3,(on || (m.col && m.a===k))?'rgba(255,211,77,.18)':'rgba(255,255,255,.04)'); if(on){ ctx.strokeStyle='#FFD34D'; ctx.lineWidth=1.5; ctx.strokeRect(x0+14.5,yy+.5,w/2-25,rh-4); }
    txt(p.pos, x0+24, yy+17, '700 11px '+F, '#9FA6B2', 'left'); txt(p.n, x0+60, yy+17, '600 13px '+F, '#fff', 'left'); if(p.yc) box(x0+w/2-112,yy+6,8,11,'#FFD34D'); box(x0+w/2-96,yy+9,70,6,'rgba(255,255,255,.12)'); box(x0+w/2-96,yy+9,70*p.sta/100,6,staCol(p.sta)); });
  if(!B.length) txt('교체 선수가 없습니다', x0+w/2+10, y0+92, '500 13px '+F, '#9FA6B2', 'left');
  B.forEach(function(p,k){ var yy=y0+72+k*rh, on=m.col && m.b===k; box(x0+w/2+4,yy,w/2-18,rh-3,on?'rgba(255,211,77,.18)':'rgba(255,255,255,.04)'); if(on){ ctx.strokeStyle='#FFD34D'; ctx.lineWidth=1.5; ctx.strokeRect(x0+w/2+4.5,yy+.5,w/2-19,rh-4); } txt(p.pos, x0+w/2+14, yy+17, '700 11px '+F, '#9FA6B2', 'left'); txt(p.n, x0+w/2+50, yy+17, '600 13px '+F, '#fff', 'left'); });
  txt('↑↓ 고르기 · Enter 선택 (나갈 선수 → 들어올 선수) · ←→ 칸 바꾸기', W/2, y0+hh-36, '500 12.5px '+F, '#C9CED6', 'center'); txt('Esc 계속하기 · X 경기 그만두기', W/2, y0+hh-16, '600 12.5px '+F, '#fff', 'center'); }
function size(){ var W=window.innerWidth, H=window.innerHeight, dpr=Math.min(1.5, window.devicePixelRatio||1); cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); cv.style.width=W+'px'; cv.style.height=H+'px';
  R={W:W, H:H, dpr:dpr, u:Math.max(0.6, Math.min(W,H)/1080), foc:W*0.92, dist:60, _p3on:PS, team:(S&&S.teams[0].name)||'JEMIRO', accent:(S&&S.col&&S.col[0])||'#C8102E', o:{overlay:'stage'}}; if(S) S.crowdPat=null; }
function loop(ts){ raf=requestAnimationFrame(loop); if(!S) return; if(!lastT) lastT=ts; var d=Math.min(0.1,(ts-lastT)/1000); lastT=ts;
  if(!S.paused && !S.over){ acc+=d; var n=0; while(acc>=DT && n<6){ step(DT); KP={}; KR={}; acc-=DT; n++; } if(S.msgT>0) S.msgT-=d; } else { KP={}; KR={}; }
  try{ draw(); }catch(e){ if(!S.err){ S.err=1; post({t:'fm-play-err', m:String(e && e.message||e)}); } } }
function start(d){ cancelAnimationFrame(raf); K={}; KP={}; KR={}; acc=0; lastT=0; newGame(d); size(); raf=requestAnimationFrame(loop); post({t:'fm-play-on'}); }
function boot(){ post=function(m){ try{ window.parent.postMessage(m, location.origin); }catch(e){} };
  var bx=document.createElement('div'); bx.id='fmPlay'; bx.style.cssText='position:fixed;inset:0;z-index:99999;background:#06080b;overflow:hidden'; cv=document.createElement('canvas'); cv.style.cssText='display:block;width:100%;height:100%'; bx.appendChild(cv); document.body.appendChild(bx); ctx=cv.getContext('2d');
  window.addEventListener('keydown', function(e){ onKey(e, true); }); window.addEventListener('keyup', function(e){ onKey(e, false); }); window.addEventListener('blur', function(){ K={}; if(S && !S.over && !S.paused){ S.paused=true; S.menu={col:0,a:0,b:0}; } }); window.addEventListener('resize', function(){ if(S) size(); });
  window.addEventListener('message', function(ev){ if(ev.origin!==location.origin) return; var d=ev.data||{}; if(d.t==='fm-play' && d.home && d.away){ p3Load_(function(ok){ if(!ok || !p3GL_()){ post({t:'fm-play-err', m:'3D 선수를 불러오지 못했습니다'}); return; } try{ start(d); }catch(e){ post({t:'fm-play-err', m:String(e && e.message||e)}); } }); } });
  p3Load_(function(){}); post({t:'fm-play-ready', v:2}); }
window.FMPLAY={boot:boot, _s:function(){ return S; }, _step:function(n){ for(var i=0;i<n;i++){ step(DT); KP={}; KR={}; } }, _key:function(k, dn){ if(dn){ if(!K[k]) KP[k]=1; K[k]=1; } else { if(K[k]) KR[k]=1; K[k]=0; } }, _sub:doSub, _menu:menuKey, _skill:skill};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
