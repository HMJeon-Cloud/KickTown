/* JEMIRO MANAGER — 직접 조종 경기 (이벤트 매치 · 3판 · v0.32)
   index.html?fmplay=1 로 띄운 창 안에서 돈다. 팀 앱의 3D 선수 그리기(P3 · tv* 함수)를 쓴다.
   이 파일(fmplay.js) = 경기 규칙 · 조작 · AI · 공 물리 (화면 없이 노드에서도 돈다) / fmview.js = 경기장 · 선수 자세 · 화면 구성(HUD · 메뉴 · 리플레이). 빌드할 때 하나(fm-play.js)로 합친다.
   fm.html 이 {t:'fm-play', home, away, opt} 을 보내면 시작하고, 끝나면 {t:'fm-play-end', ...} 를 돌려준다.
   좌표: 미터. X 가로(−34 ~ 34), Y 세로(−52.5 ~ 52.5 · 내 팀은 +Y 로 공격), Z 높이. 방향 hd = atan2(dx, dy) (0 = +Y)
   기본 키(피파온라인2 키보드 · 설정에서 바꿀 수 있다): 방향키 이동 · S 패스/선수 전환 · A 롱패스·크로스/슬라이딩 · D 슛/태클 · W 스루패스/골키퍼 나오기
     E 달리기 · Q 보조(협력수비 / Q+A 얼리 크로스 · Q+W 로빙 스루 · Q+S 2대1 · Q+D 칩슛) · Z 정교하게(Z+D 감아차기 · Z+S 인사이드 패스)
     Shift 개인기(단독 헛다리 · +앞 힐 플릭 · +옆 사이드 스텝 · +뒤 마르세유 턴) · C 천천히(+뒤 드래그백 · +옆 볼 롤) */
(function(){
'use strict';
var HX=34, HY=52.5, GW=3.66, G=9.8, DT=1/60, PS=1.5;      /* PS: 선수 그리는 배율(실제보다 조금 크게) */
var GH=2.44*Math.max(1, PS*0.8);
/* 선수를 1.5배로 그리므로 머리 높이도 그만큼 높다: 헤더는 2.0m 위, 발리 · 다이빙 헤더는 1.3 ~ 2.0m */
var HEAD=2.45, HEADZ=2.0, AER0=1.3, AER1=3.15;
var KEYS0={up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight', pass:'KeyS', lob:'KeyA', shoot:'KeyD', thru:'KeyW', sprint:'KeyE', call:'KeyQ', slow:'KeyC', fin:'KeyZ', skill:'ShiftLeft'}, KEYS={};
var K={}, KP={}, KR={};      /* 눌려 있음 · 이번 프레임에 눌림 · 이번 프레임에 뗌 */
var S=null, cv=null, ctx=null, R=null, raf=0, acc=0, lastT=0, post=function(){};
function cl(v,a,b){ return v<a?a:(v>b?b:v); }
function hyp(x,y){ return Math.sqrt(x*x+y*y); }
function rnd(){ S.seed=(S.seed*1664525+1013904223)>>>0; return S.seed/4294967296; }
function gauss(){ return (rnd()+rnd()+rnd()+rnd()-2)*0.866; }
function wrap(a){ while(a>Math.PI) a-=2*Math.PI; while(a<-Math.PI) a+=2*Math.PI; return a; }
function unit(x,y){ var l=hyp(x,y)||1; return [x/l,y/l]; }
function sm(t){ t=t<0?0:(t>1?1:t); return t*t*(3-2*t); }

/* ── 포메이션: 자리 이름 → 기준 위치 (+Y 로 공격하는 팀 기준) ── */
var ROW={GK:-49, CB:-35, LB:-31, RB:-31, DM:-22, CM:-12, AM:0, LW:8, RW:8, ST:15};
function homes(list){ var by={}, out=[]; list.forEach(function(p,i){ (by[p.pos]=by[p.pos]||[]).push(i); });
  list.forEach(function(p,i){ var g=by[p.pos], k=g.indexOf(i), n=g.length, x=0;
    if(p.pos==='LB'||p.pos==='LW') x=-24+(n>1?(k-(n-1)/2)*6:0); else if(p.pos==='RB'||p.pos==='RW') x=24+(n>1?(k-(n-1)/2)*6:0);
    else if(n===2) x=(k?1:-1)*(p.pos==='CB'?8:(p.pos==='ST'?7:11)); else if(n>2) x=(k-(n-1)/2)*(p.pos==='CB'?12:14);
    out.push([x, ROW[p.pos]!=null?ROW[p.pos]:-10]); }); return out; }
function ovr(a, pos){ var g=function(){ var t=0, i; for(i=0;i<arguments.length;i++) t+=(a[arguments[i]]||10); return t/arguments.length; };      /* 화면에 보여 줄 종합 능력(100점 눈금) */
  return Math.round(5*(pos==='GK'?g('gk','gk','agi'):(/B$/.test(pos)?g('def','def','str','spd','hea','pas'):(/M$/.test(pos)?g('pas','pas','dri','def','spd','sta'):g('sht','sht','spd','dri','pwr','acc'))))); }
function mkPlayer(src, tm, i, home){ var a=src.a||{}, s=(i*0.137+tm*0.41+((src.n||'').length*0.071))%1, T=p3Vary_({seed:s, gk:src.pos==='GK', ht:src.ht||0, bw:src.bw||0}), dir=tm?-1:1;
  return {i:tm*11+i, tm:tm, n:src.n||'', num:src.num, pos:src.pos, gk:src.pos==='GK', hx:home[0]*dir, hy:home[1]*dir, x:home[0]*dir, y:home[1]*dir, vx:0, vy:0, hd:tm?Math.PI:0, ph:s, T:T, seed:s,
    look:p3Look_(src.ap, s, {pos:src.pos}), foot:src.foot||'R', wk:src.wk||3, cm:src.cm||180, ov:ovr(a, src.pos),
    spd:a.spd||12, ac:a.acc||12, sht:a.sht||10, pwr:a.pwr||12, pas:a.pas||12, dri:a.dri||12, def:a.def||10, str:a.str||12, hea:a.hea||10, gkv:a.gk||10, agi:a.agi||12, stm:a.sta||12,
    sta:100, yc:0, out:false, act:null, busy:0, down:0, noBall:0, runTo:null, runT:0, sprint:false, tk:0, feint:0, jump:0, turnLock:0, aim:null, aimT:0, touch:0, cel:null, rue:0,
    mv:0, bk:0, ss:0, sd:0, ln:0, rl:0, bph:s, sp0:0, hd0:tm?Math.PI:0,      /* 자세 섞는 값: 앞으로 · 뒷걸음 · 옆걸음 · 골키퍼 옆걸음 · 앞뒤 기울기 · 좌우 기울기 */
    st:{g:0, sh:0, pa:0, pc:0, tk:0, sv:0} }; }
function vmax(p){ return (4.9+(p.spd-10)*0.21)*(0.82+0.18*p.sta/100); }      /* 지치면 최고 속도가 18% 까지 떨어진다 */
function live(){ return S.P.filter(function(p){ return !p.out; }); }

/* ── 경기 시작 ── */
function newGame(d){ var o=d.opt||{}, hs=homes(d.home.players), as=homes(d.away.players), P=[], k;
  K={}; KP={}; KR={}; KEYS={}; for(k in KEYS0) KEYS[k]=(o.keys && typeof o.keys[k]==='string' && o.keys[k])||KEYS0[k];
  S={seed:(o.seed||Date.now())>>>0, t:0, clock:0, half:1, halfLen:(o.half||3)*60, score:[0,0], P:P, st:'kickoff', stT:1.6, msg:'', msgT:0, ctrl:9, lastTouch:-1, lastTeam:0, poss:-1,
     ball:{x:0,y:0,z:0.14,vx:0,vy:0,vz:0,own:-1,spin:0,ax:1,ay:0,shot:null,air:false,tgt:-1}, charge:null, pend:null, restart:null, paused:false, help:true, over:false, diff:o.diff==null?1:o.diff,
     auto:!!o.auto, teams:[d.home, d.away], shots:[0,0], on:[0,0], possT:[0,0], cam:{x:0,y:0}, stats:{sc:[], yc:[0,0], rc:[0,0], off:[0,0], fouls:[0,0], ck:[0,0], pa:[0,0], pc:[0,0], tk:[0,0], sv:[0,0]}, bench:[(d.home.bench||[]).slice(0,7), (d.away.bench||[]).slice(0,7)], subs:[0,0], subMax:5,
     off:null, buf:null, fromSet:false, skillN:0, evN:0, ev:null, cutN:0, setType:null, lastPass:null, net:null, cel:null, opt:o};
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
function place(){ S.P.forEach(function(p){ if(p.out) return; p.x=p.hx; p.y=p.hy*0.92+(p.tm?1:-1)*1.5; if(!p.gk && (p.tm?p.y<1.2:p.y>-1.2)) p.y=(p.tm?1:-1)*1.5; p.vx=p.vy=0; p.hd=p.tm?Math.PI:0; p.act=null; p.busy=0; p.down=0; p.runTo=null; p.cel=null; p.rue=0; p.slide=null; p.jump=0; p.aim=null; p.mv=p.bk=p.ss=p.sd=p.ln=p.rl=0; p.sp0=0; p.hd0=p.hd; }); }
function kickoff(tm){ place(); var b=S.ball; b.x=0; b.y=0; b.z=0.14; b.vx=b.vy=b.vz=0; b.own=-1; b.shot=null; b.air=false; b.tgt=-1;
  var dr=tm?-1:1, fw=live().filter(function(p){ return p.tm===tm && !p.gk; }).sort(function(a,c){ return (a.hy-c.hy)*dr || Math.abs(c.hx)-Math.abs(a.hx); });
  var k=fw[fw.length-1], k2=fw[fw.length-2]; k.x=0; k.y=(tm?1:-1)*0.5; if(k2){ k2.x=tm?-2.5:2.5; k2.y=(tm?1:-1)*1.2; }
  live().forEach(function(p){ if(p.tm!==tm && hyp(p.x,p.y)<10){ var a=Math.atan2(p.x, p.y||(p.tm?1:-1)); p.x=Math.sin(a)*10.5; p.y=Math.cos(a)*10.5; if(p.tm?p.y<2:p.y>-2) p.y=(p.tm?1:-1)*10.5; } });
  give(k); if(tm===0) S.ctrl=k.i; else pickDef(); S.st='kickoff'; S.stT=1.4; S.charge=null; S.pend=null; S.off=null; S.buf=null; S.fromSet=true; S.setType=null; S.net=null; S.cel=null; S.cutN++; }
function give(p){ var b=S.ball; b.own=p.i; b.vx=b.vy=b.vz=0; b.z=0.14; b.shot=null; b.air=false; b.tgt=-1; b.curl=0; S.lastTouch=p.i; S.lastTeam=p.tm; S.poss=p.tm; if(p.tm===0 && !p.gk) S.ctrl=p.i;
  passDone(p); }
/* 패스가 동료에게 닿았으면 성공으로 센다 */
function passDone(p){ var lp=S.lastPass; if(!lp) return; S.lastPass=null; if(lp.tm===p.tm && lp.from!==p.i){ S.stats.pc[p.tm]++; if(S.P[lp.from]) S.P[lp.from].st.pc++; } }
/* 알림: m 글 · t 초 · k 종류(goal · card · foul · off · half · sub · info) · d 덧붙일 자료 — 화면 쪽이 evN 이 바뀐 것을 보고 배너를 띄운다 */
function flash(m, t, k, d){ S.msg=m; S.msgT=t||1.6; S.evN++; S.ev={k:k||'info', m:m, d:d||null, t:S.t}; }

/* ── 입력: 키 → K · KP · KR 은 화면 쪽(fmview.js onKey)에서 채운다 ── */
function inDir(){ var ix=(K.right?1:0)-(K.left?1:0), iy=(K.up?1:0)-(K.down?1:0); if(!ix && !iy) return null; var l=hyp(ix,iy); return [-iy/l, ix/l]; }      /* 화면 오른쪽 = +Y, 화면 위 = −X */

/* ── 교체 ── */
function onField(tm){ return S.P.filter(function(p){ return p.tm===tm && !p.out; }); }
function doSub(tm, out, bi){ var src=S.bench[tm][bi]; if(!src || !out || out.out) return false; if((src.pos==='GK')!==!!out.gk){ S.subErr='골키퍼는 골키퍼끼리만 바꿀 수 있습니다'; return false; }
  var np=mkPlayer(src, tm, out.i-tm*11, [out.hx*(tm?-1:1), out.hy*(tm?-1:1)]); np.pos=out.pos; np.gk=out.gk; np.x=out.x; np.y=out.y; np.hd=out.hd; S.P[out.i]=np; S.bench[tm].splice(bi,1); S.subs[tm]++;
  nums(); S.pool=null; flash('교체 — '+out.n+' → '+np.n, 2.2, 'sub', {tm:tm, out:out.n, inn:np.n, num:np.num}); return true; }
function aiSubs(){ var tm=1; if(S.subs[tm]>=3 || !S.bench[tm].length) return; var tired=onField(tm).filter(function(p){ return !p.gk; }).sort(function(a,b){ return a.sta-b.sta; })[0]; if(!tired || tired.sta>62) return;
  var grp=function(pos){ return pos==='GK'?0:(['CB','LB','RB'].indexOf(pos)>=0?1:(['DM','CM','AM'].indexOf(pos)>=0?2:3)); }, bi=-1; S.bench[tm].forEach(function(b,i){ if(bi<0 && b.pos!=='GK' && grp(b.pos)===grp(tired.pos)) bi=i; }); if(bi<0) S.bench[tm].forEach(function(b,i){ if(bi<0 && b.pos!=='GK') bi=i; });
  if(bi>=0) doSub(tm, tired, bi); }

/* ── 공 다루기 ── */
function mates(p){ return S.P.filter(function(q){ return q.tm===p.tm && q!==p && !q.out; }); }
function foes(p){ return S.P.filter(function(q){ return q.tm!==p.tm && !q.out; }); }
function nearest(list, x, y){ var b=null, bd=1e9; list.forEach(function(q){ var d=hyp(q.x-x,q.y-y); if(d<bd){ bd=d; b=q; } }); return b; }
function goalY(tm){ return tm?-HY:HY; }      /* 그 팀이 공격하는 골 */
/* 동작 시작: lead 초 뒤가 공에 닿는 순간. full = 넘어지는 동작(오버헤드킥 · 다이빙 헤더)은 일어날 때까지 끝까지 */
function setAct(p, clip, lead, type, full){ var c=P3_CLIP[clip]; if(!c) return; var L=p.foot==='L', tc=S.t+(lead||0); p.act={clip:clip, tc:tc, mir:(clip==='kick')?!L:L, m:L?-1:1, type:type||'kick', ts:tc-Math.min(c.tc-(c.a||0), 0.34), te:tc+Math.min(c.b-c.tc, full?1.5:0.6)}; }
/* 오프사이드: 패스가 발을 떠나는 순간 — 상대 진영에서 공보다 앞에 있고, 뒤에서 두 번째 수비보다 골에 가까운 동료를 적어 둔다 */
function markOff(p){ S.off=null; if(S.fromSet) return; var fw=p.tm?-1:1, ds=foes(p).map(function(q){ return q.y*fw; }).sort(function(a,b){ return b-a; }), line=Math.max(ds.length>1?ds[1]:0, S.ball.y*fw, 0), ids={}, n=0;
  mates(p).forEach(function(q){ if(q.y*fw>line+0.35){ ids[q.i]=[q.x,q.y]; n++; } }); if(n) S.off={tm:p.tm, ids:ids, t:S.t}; }
function release(p, vx, vy, vz, kind, tgt){ var b=S.ball, thr=(S.setType==='ti'), k=thr?0.75:1; b.own=-1; b.x=p.x+Math.sin(p.hd)*0.5; b.y=p.y+Math.cos(p.hd)*0.5; b.z=thr?2.3:0.14; b.vx=vx*k; b.vy=vy*k; b.vz=thr?Math.max(1.2, vz||0):(vz||0); b.air=b.vz>0.5 || thr; b.shot=null; b.curl=0; p.noBall=S.t+0.35; S.lastTouch=p.i; S.lastTeam=p.tm; b.kind=kind; b.tgt=tgt==null?-1:tgt; b.relT=S.t; S.setType=null; if(thr) S.noAir=S.t+0.3;
  if(kind!=='shot'){ markOff(p); p.st.pa++; S.stats.pa[p.tm]++; S.lastPass={from:p.i, tm:p.tm}; } else { S.off=null; S.lastPass=null; } S.fromSet=false; }
/* 차기: lead 초 동안 디딤발을 놓고 다리를 휘두른 뒤(그동안 뺏길 수 있다) 공이 나간다. an = 찰 방향 — 그동안 몸을 그쪽으로 돌린다 */
function kick(p, f, lead, an){ lead=lead||0.08; S.pend={p:p.i, t:S.t+lead, f:f}; p.busy=S.t+lead+0.16; if(an!=null){ p.aim=an; p.aimT=S.t+lead+0.1; } }
function recv(q, t){ if(q && q.tm===0 && !S.auto){ S.recv=q.i; S.recvT=S.t+t; } }
/* 감기는 공: 처음 w(rad/s)로 휘다가 잦아든다. 목표에 맞으려면 처음에 이만큼 반대로 틀어 찬다 */
function curlOff(w, T){ var k=0.9; return w?w/k*(T-(1-Math.exp(-k*T))/k)/Math.max(0.2,T):0; }
/* 패스 받을 동료: 조준 방향과 가장 잘 맞는 선수. 힘(pw)이 셀수록 먼 선수 */
function passTarget(p, dir, thru, pw){ var best=null, bs=-1e9, want=pw==null?18:7+pw*30, F=foes(p); mates(p).forEach(function(q){ var dx=q.x-p.x, dy=q.y-p.y, d=hyp(dx,dy); if(d<3.5 || d>(thru?50:44)) return;
    var an=Math.abs(wrap(Math.atan2(dx,dy)-Math.atan2(dir[0],dir[1]))); if(an>1.15) return; var sc=-an*26-Math.abs(d-want)*0.3, f=nearest(F, q.x, q.y); if(f) sc+=Math.min(6, hyp(f.x-q.x,f.y-q.y))*0.9;
    F.forEach(function(o){ var ox=o.x-p.x, oy=o.y-p.y, t=(ox*dx+oy*dy)/(d*d); if(t>0.04 && t<0.95 && Math.abs(ox*dy-oy*dx)/d<(o.gk?1.6:1.15)) sc-=(t<0.3?13:8); });      /* 패스 길에 상대가 서 있으면 그 동료는 덜 고른다 */
    if(thru) sc+=(p.tm?-1:1)*(q.y-p.y)*0.25; if(sc>bs){ bs=sc; best=q; } }); return best; }
/* o: thru 스루 · loft 띄워서(로빙 스루) · inside 정확하게(Z) · wall 2대1(Q) · first 논스톱 */
function doPass(p, dir, pw, o){ o=o||{}; var q=passTarget(p, dir, o.thru, pw), tx, ty, fw=p.tm?-1:1; if(q){ tx=q.x+q.vx*0.35; ty=q.y+q.vy*0.35; if(o.thru){ var lead=7+hyp(q.x-p.x,q.y-p.y)*0.22; tx=q.x+dir[0]*lead*0.35; ty=cl(q.y+fw*lead,-HY+3,HY-3); q.runTo=[tx,ty]; q.runT=S.t+2.6; } }
  else { tx=p.x+dir[0]*(10+pw*20); ty=p.y+dir[1]*(10+pw*20); }
  var dx=tx-p.x, dy=ty-p.y, d=Math.max(1,hyp(dx,dy)), err=(22-p.pas)*0.011*(o.inside?0.4:1)*(o.first?1.5:1), an=Math.atan2(dx,dy)+gauss()*err, tid=q?q.i:-1, ld=o.first?0.05:0.1;
  if(o.loft){ var T=cl(0.5+d*0.03,0.7,2.0), hs=d/T; setAct(p,'strike',0.15); kick(p, function(){ release(p, Math.sin(an)*hs, Math.cos(an)*hs, 0.5*G*T, 'lob', tid); recv(q, 3.5); }, 0.15, an); return; }
  var sp=cl(Math.sqrt(2*5.2*d)+3.5+(o.thru?1.5:0), 9, 27)*(0.88+0.26*pw)*(o.inside?0.9:1);
  setAct(p,'pass',ld); kick(p, function(){ release(p, Math.sin(an)*sp, Math.cos(an)*sp, 0, 'pass', tid); recv(q, 3); if(o.wall){ p.runTo=[cl(p.x+dir[0]*4,-HX+2,HX-2), cl(p.y+fw*16,-HY+4,HY-4)]; p.runT=S.t+2.6; } }, ld, an); }
/* o.early: 얼리 크로스 (Q+A) — 더 멀리서, 더 낮고 빠르게 */
function doLob(p, dir, pw, o){ o=o||{}; var fw=p.tm?-1:1, gy=goalY(p.tm), wide=(Math.abs(p.x)>14 && Math.abs(gy-p.y)<30) || (o.early && (gy-p.y)*fw<55 && Math.abs(p.x)>9), q=null, tx, ty;
  if(wide){ var bx=mates(p).filter(function(m){ return !m.gk && Math.abs(gy-m.y)<(o.early?34:22) && Math.abs(m.x)<19; }).sort(function(a,b){ return (b.hea+b.cm*0.05)-(a.hea+a.cm*0.05); }); q=bx[0]||null; }
  if(!q){ q=passTarget(p, dir, false, 0.5+pw*0.5); wide=false; }
  if(q){ tx=q.x+q.vx*0.9; ty=q.y+q.vy*0.9; if(wide){ tx=cl(q.x,-9,9)*0.8+(p.x>0?-1:1)*1.5; ty=gy-fw*(7+rnd()*5+(o.early?3:0)); } } else { tx=p.x+dir[0]*(20+pw*22); ty=p.y+dir[1]*(20+pw*22); }
  var dx=tx-p.x, dy=ty-p.y, d=cl(hyp(dx,dy),8,62), an=Math.atan2(dx,dy)+gauss()*(23-p.pas)*0.013, T=cl((0.55+d*0.034)*(o.early?0.82:1)*(1.1-0.2*pw),0.7,2.4), hs=d/T, vz=0.5*G*T+(wide?(HEAD-0.14)/T:0), tid=q?q.i:-1;      /* 크로스는 받는 선수 머리 높이로 떨어진다 */
  var w=wide?(p.foot==='L'?1:-1)*0.2:0, an0=an-curlOff(w, T), ld=p.gk?0.42:0.16;      /* 크로스는 차는 발 안쪽으로 살짝 감긴다 */
  setAct(p, p.gk?'gkkick':'strike', ld); kick(p, function(){ release(p, Math.sin(an0)*hs, Math.cos(an0)*hs, vz, wide?'cross':'lob', tid); S.ball.curl=w; if(q){ q.runTo=[tx,ty]; q.runT=S.t+T+0.4; recv(q, T+1); } }, ld, an0); }
/* o: fin 감아차기 · chip 칩슛 · head 헤더 · volley 발리 · first 논스톱 */
function doShot(p, dir, pw, o){ o=o||{}; var gy=goalY(p.tm), dy=gy-p.y, lat=dir?dir[0]:0, tx=Math.abs(lat)>0.35?(lat>0?1:-1)*(GW-0.75):(rnd()<0.5?-1:1)*(1.2+rnd()*1.6), d=hyp(tx-p.x, dy), b=S.ball, air=o.head||o.volley, cn=o.clip||(o.head?'header':'volley'), fall=(cn==='bike'||cn==='scissor'||cn==='dhead');
  var wkF=(rnd()<0.4)?(5-p.wk)*0.035:0, sig=(0.03+(20-p.sht)*0.0055+wkF)*(1+pw*pw*0.9)*(o.fin?0.6:1)*(o.head?1.45:1)*(o.volley?1.6:1)*(cn==='bike'?1.25:1)*(o.first?1.25:1)*cl(d/18,0.55,2.2);
  var an=Math.atan2(tx-p.x, dy)+gauss()*sig, sp=o.head?(13+p.hea*0.36):(17+pw*13+p.pwr*0.22)*(o.fin?0.84:1)*(o.volley?1.05:1), vz;
  if(o.chip){ sp=11+d*0.42; vz=5.5+d*0.16; } else vz=o.head?(-2+rnd()*3):cl((0.6+pw*5.2+gauss()*1.3*(pw>0.9?2:1))*cl(d/20,0.5,1.4)*(o.volley?0.6:1), o.fin?1.2:0, 11);
  S.shots[p.tm]++; p.st.sh++; S.off=null; S.lastPass=null;
  if(air){ p.aim=an; p.aimT=S.t+0.25; b.vx=Math.sin(an)*sp; b.vy=Math.cos(an)*sp; b.vz=vz; b.own=-1; b.air=true; b.tgt=-1; b.curl=0; S.lastTouch=p.i; S.lastTeam=p.tm; p.noBall=S.t+0.45; b.relT=S.t; b.shot={tm:p.tm, t:S.t, sp:sp, by:p.i};
    if(!(p.act && p.act.clip===cn && Math.abs(p.act.tc-S.t)<0.25)){ setAct(p, cn, 0, o.head?'head':'volley', fall); if(cn==='header') p.jump=S.t; }      /* 미리 뛰어오른 헤더는 그대로 잇는다 */
    p.busy=S.t+(fall?1.25:0.5); if(fall) p.down=S.t+1.15; return; }
  var w=o.fin?(p.foot==='L'?1:-1)*0.34:0, an0=an-curlOff(w, d/sp), ld=o.first?0.07:(o.chip?0.16:(o.fin?0.2:0.13+0.12*pw));      /* 세게 찰수록 다리를 크게 휘두른다 */
  setAct(p, o.chip?'pass':(o.fin?'strike':(pw>0.85?'shot':(pw>0.5?'strike':'pass'))), ld); kick(p, function(){ release(p, Math.sin(an0)*sp, Math.cos(an0)*sp, vz, 'shot'); S.ball.curl=w; S.ball.shot={tm:p.tm, t:S.t, sp:sp, by:p.i}; }, ld, an0); }
function tackle(p, slide){ if(p.busy>S.t || p.down>S.t || S.st!=='play') return;
  if(slide){ setAct(p,'tackle',0.32,'slide'); p.busy=S.t+1.25; p.down=S.t+1.2; p.slide={t0:S.t, hd:p.hd, hit:false}; return; }
  setAct(p,'kick',0.08,'poke'); p.busy=S.t+0.42; p.tk=S.t+0.1; }
function resolveTackle(p, slide){ var b=S.ball, c=b.own>=0?S.P[b.own]:null, d=hyp(b.x-p.x,b.y-p.y);
  if(c && c.tm!==p.tm && !c.gk && d<(slide?1.5:1.7)){ var pr=(slide?0.6:0.42)+(p.def-c.dri)*0.03+(c.sprint?0.12:0)-(c.shield?0.16:0)-(c.feint>S.t?0.38:0)+(p.tm===1?-0.07+S.diff*0.04:0.03), behind=Math.abs(wrap(p.hd-c.hd))<1.0;
    if(rnd()<pr){ b.own=-1; b.vx=Math.sin(p.hd)*(slide?7:2.5)+p.vx*0.5; b.vy=Math.cos(p.hd)*(slide?7:2.5)+p.vy*0.5; b.vz=0; b.tgt=-1; b.curl=0; p.st.tk++; S.stats.tk[p.tm]++; S.lastPass=null; c.noBall=S.t+0.7; c.busy=S.t+0.35; S.lastTouch=p.i; S.lastTeam=p.tm; S.off=null; if(slide && behind && rnd()<0.45) foul(p,c,true); return true; }
    if(slide && rnd()<(behind?0.75:0.4)){ foul(p,c,behind); return false; }
    if(!slide && rnd()<0.05){ foul(p,c,false); return false; }
    p.busy=Math.max(p.busy, S.t+0.5); }
  return false; }
/* 반칙 · 카드: 거친 태클(뒤에서 들어간 슬라이딩)은 경고가 잦고, 마지막 수비의 거친 반칙은 바로 퇴장일 수 있다 */
function foul(p, c, hard){ setAct(c,'trip',0,'fall'); c.down=S.t+1.2; S.stats.fouls[p.tm]++; var gy=goalY(c.tm), inBox=Math.abs(c.x)<20.16 && Math.abs(gy-c.y)<16.5, last=foes(c).filter(function(q){ return !q.gk && q!==p && Math.abs(gy-q.y)<Math.abs(gy-c.y); }).length===0;
  var msg=inBox?'페널티킥!':'반칙 — 프리킥', r=rnd(), cd='';
  if(hard && last && Math.abs(gy-c.y)<32 && r<0.35) cd=card(p, true); else if(r<(hard?0.5:0.14)) cd=card(p, false);
  if(cd) msg=(cd==='r'?'퇴장':(cd==='y2'?'경고 누적 퇴장':'경고'))+' — '+p.n+' · '+msg;
  S.restart={type:inBox?'pk':'fk', tm:c.tm, x:c.x, y:c.y, t:S.t+(cd?2.4:1.7)}; S.st='dead'; flash(msg, cd?2.4:1.7, cd?'card':'foul', {card:cd, n:p.n, num:p.num, tm:p.tm, pk:inBox}); }
function card(p, red){ if(red || p.yc>=1){ if(!red){ p.yc=2; S.stats.yc[p.tm]++; } p.red=true; S.stats.rc[p.tm]++; S.sendOff=p.i; return red?'r':'y2'; } p.yc=1; S.stats.yc[p.tm]++; return 'y'; }

/* ── 판정: 골 · 아웃 ── */
function checkOut(){ var b=S.ball; if(S.st!=='play') return;
  if(Math.abs(b.y)>HY){ var top=b.y>0, inGoal=Math.abs(b.x)<GW && b.z<GH;
    if(inGoal){ var tm=top?0:1; S.score[tm]++; if(!(b.shot && b.shot.counted)) S.on[tm]++; var sc=S.P[S.lastTouch], own=!!(sc && sc.tm===tm), nm=own?sc.n:'자책골', mn=Math.min(90, Math.floor(S.clock)+1); if(own) sc.st.g++;
      S.stats.sc.push({tm:tm, n:nm, m:mn}); celebrate(tm, own?sc:null); S.goalT=S.t; S.net={x:b.x, z:b.z, s:top?1:-1, t:S.t, v:hyp(b.vx,b.vy)};
      flash('GOAL!  '+nm, 2.8, 'goal', {tm:tm, n:nm, num:own?sc.num:'', m:mn}); S.st='dead'; S.restart={type:'ko', tm:1-tm, t:S.t+4.6}; b.vy*=0.25; b.vx*=0.3; S.crowd=S.t; return; }
    var atk=top?0:1; if(S.lastTeam===atk){ S.restart={type:'gk', tm:1-atk, t:S.t+1.0}; flash('골킥',1); } else { S.stats.ck[atk]++; S.restart={type:'ck', tm:atk, x:(b.x>0?1:-1)*(HX-1.2), y:(top?1:-1)*(HY-1.2), t:S.t+1.2}; flash('코너킥',1.2); }
    S.st='dead'; return; }
  if(Math.abs(b.x)>HX){ S.restart={type:'ti', tm:1-S.lastTeam, x:(b.x>0?1:-1)*(HX-1.1), y:cl(b.y,-HY+2,HY-2), t:S.t+0.9}; S.st='dead'; flash('스로인',0.9); } }
/* 골 세리머니: 넣은 선수는 카메라 쪽 옆줄로 달려가 세리머니(무릎 슬라이딩 · 백덤블링 · 비행기 …), 동료들이 따라 모이고, 먹은 팀은 아쉬워한다 */
function celebrate(tm, sc){ var fw=tm?-1:1, gy=goalY(tm), now=S.t, TY=[4,5,6,0,2,1,7,8];
  if(!sc) sc=nearest(S.P.filter(function(p){ return p.tm===tm && !p.gk && !p.out; }), S.ball.x, S.ball.y); if(!sc) return;
  var cx=HX-7, cy=gy-fw*15, run=cl(hyp(cx-sc.x,cy-sc.y)/6.2, 1.2, 2.6);
  sc.cel={type:TY[Math.floor(sc.seed*97)%8], t0:now, ce:now+run}; sc.runTo=[cx,cy]; sc.runT=now+run; sc.down=0;
  S.P.forEach(function(p){ if(p.out || p===sc) return; if(p.tm!==tm){ p.rue=now+0.2+p.seed*0.4; return; }
    if(!p.gk && hyp(p.x-sc.x,p.y-sc.y)<48){ var a=p.seed*6.283; p.cel={type:3, t0:now+0.5, ce:now+run+0.9, mate:1}; p.runTo=[cx+Math.sin(a)*2.4-1.2, cy+Math.cos(a)*2.4]; p.runT=now+run+1.4; } else p.cel={type:p.gk?0:1, t0:now+0.3, ce:now+0.3, far:1}; });
  S.cel={i:sc.i, x:cx, y:cy, t:now, ce:now+run}; }
function doRestart(){ var r=S.restart, b=S.ball; S.restart=null; S.charge=null; S.pend=null; S.buf=null; S.off=null; b.vx=b.vy=b.vz=0; b.z=0.14; b.shot=null; b.air=false; b.tgt=-1;
  if(S.sendOff!=null){ var so=S.P[S.sendOff]; so.out=true; so.x=HX+9; so.y=(so.tm?6:-6); so.vx=so.vy=0; if(S.ctrl===so.i) pickDef(so.i); S.sendOff=null; }
  S.P.forEach(function(p){ p.act=null; p.busy=0; p.down=0; p.slide=null; p.runTo=null; p.jump=0; p.cel=null; p.rue=0; p.aim=null; }); S.net=null; S.cel=null; S.lastPass=null;
  if(r.type==='ko'){ kickoff(r.tm); return; }
  S.cutN++; S.setType=r.type;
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
  if(S.st==='set' && S.setTm===0 && has){ p.vx=p.vy=0; if(dir) p.hd=wrap(p.hd+wrap(Math.atan2(dir[0],dir[1])-p.hd)*Math.min(1,dt*7)); }      /* 세트피스: 방향키로 찰 방향을 잡는다 */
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
function landing(){ var b=S.ball; if(b.own>=0) return null; var top=b.z+(b.vz>0?b.vz*b.vz/(2*G):0), h=top>HEAD+0.15?HEAD:0.14, D=b.vz*b.vz+2*G*(b.z-h); if(D<0) return null; var t=(b.vz+Math.sqrt(D))/G; if(!(t>0.02)) return null;
  var k=1-0.06*t; return {x:cl(b.x+b.vx*t*k,-HX,HX), y:cl(b.y+b.vy*t*k,-HY,HY), t:t, head:h>1}; }
function aiCarrier(p, dt){ var now=S.t, gy=goalY(p.tm), fw=p.tm?-1:1, dG=hyp(p.x, gy-p.y), f=nearest(foes(p).filter(function(q){ return !q.gk; }), p.x, p.y), fd=f?hyp(f.x-p.x,f.y-p.y):99, q, dd;
  if(p.gk){ if(now>(p.holdT||0) && p.busy<=now && !S.pend){ q=passTarget(p,[(rnd()-0.5)*1.2,fw],false); if(q && rnd()<0.75) doPass(p,unit(q.x-p.x,q.y-p.y),0.5); else doLob(p,[0,fw],0.9); S.st='play'; } steer(p,0,0,dt); return; }
  if(S.st==='set'){ if(S.stT<=0 && p.busy<=now && !S.pend){ if(S.pk && S.pk.k===p.i){ doShot(p,[rnd()<0.5?-1:1,0],0.75); S.pk=null; } else if(Math.abs(gy-p.y)<4 && Math.abs(p.x)>28) doLob(p,[0,fw],0.6); else { q=passTarget(p,[-p.x*0.02,fw],false); if(q) doPass(p,unit(q.x-p.x,q.y-p.y),0.4); else doLob(p,[0,fw],0.7); } S.st='play'; } p.vx=p.vy=0; return; }
  if(p.busy>now){ steer(p, p.vx*0.6, p.vy*0.6, dt); return; }
  p.think=(p.think||0)-dt; var act=null;
  if(p.think<=0){ p.think=0.22+rnd()*0.16-(S.diff*0.04); var ang=Math.abs(Math.atan2(p.x, Math.abs(gy-p.y)));
    if(dG<(22+p.sht*0.35) && ang<1.05 && rnd()<(dG<14?0.85:0.4)+(fd<2.5?0.2:0)) act='shoot';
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
function aiOff(p, dt){ var b=S.ball, now=S.t, fw=p.tm?-1:1, atk=S.poss===p.tm, sh=cl(b.y*fw,-40,40), land, c=b.own>=0?S.P[b.own]:null, sk=atk?0.74:0.8;
  if(b.own<0 && b.tgt===p.i){ land=b.z>0.5?landing():null; if(land) moveTo(p, land.x, land.y, vmax(p), dt); else if(p.runTo && p.runT>now) moveTo(p, p.runTo[0], p.runTo[1], vmax(p), dt); else moveTo(p, b.x+b.vx*0.3, b.y+b.vy*0.3, vmax(p), dt); return; }      /* 나한테 오는 공 */
  if(p.runTo && p.runT>now){ moveTo(p, p.runTo[0], p.runTo[1], vmax(p), dt); if(hyp(p.x-p.runTo[0],p.y-p.runTo[1])<1.2) p.runTo=null; return; }
  var hy=p.hy*fw, ty=(hy+sh*(hy>0?0.62:0.5)+(atk?(hy>-5?9:5):-5)), tx=p.hx*(atk?1.0:0.82)+b.x*(atk?0.22:0.34);
  ty=cl(ty, -HY+10, HY-(atk?4:14)); if(!atk) ty=Math.min(ty, Math.max(b.y*fw-2, hy)+(hy<-25?0:6));
  if(atk && hy>0){ var ds=foes(p).map(function(q){ return q.y*fw; }).sort(function(a,d){ return d-a; }), line=Math.max(ds.length>1?ds[1]:0, b.y*fw, 0); ty=Math.min(ty, line-0.5);      /* 오프사이드 선에 걸치지 않게 선다 */
    if(now>(p.dartN||0)){ p.dartN=now+3+rnd()*4; if(c && c!==p && b.y*fw>-20 && rnd()<0.6){ p.dart=now+1.3; p.dartX=cl(p.x+(rnd()<0.5?-1:1)*(5+rnd()*5),-HX+3,HX-3); } }      /* 가끔 수비 사이로 비스듬히 파고든다 */
    if(p.dart>now){ tx=p.dartX; ty=Math.min(ty+3, line-0.4); sk=0.96; } }
  else if(atk && hy<-24 && Math.abs(p.hx)>18 && c && c!==p && !c.gk && b.y*fw>6 && c.x*p.hx>0){ ty=Math.min(c.y*fw+5, HY-14); tx=(p.hx>0?1:-1)*(HX-3.5); sk=0.92; }      /* 풀백 오버래핑: 같은 쪽으로 공이 넘어가면 바깥으로 올라간다 */
  if(!atk && hy<8){ var m=nearest(foes(p).filter(function(q){ return !q.gk && q.i!==b.own; }), tx, ty*fw);      /* 대인 마크: 내 자리 근처로 들어온 상대와 우리 골 사이에 선다 */
    if(m && hyp(m.x-tx, m.y-ty*fw)<9){ var u=unit(0-m.x, -goalY(p.tm)-m.y); tx+=(m.x+u[0]*1.6-tx)*0.5; ty+=((m.y+u[1]*1.6)*fw-ty)*0.5; } }
  moveTo(p, cl(tx,-HX+1.5,HX-1.5), ty*fw, vmax(p)*sk, dt); }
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
  if(!sh.plan){ var vy=b.vy; if(vy*fw>=0){ sh.done=true; return; } var T=(g.y-b.y)/vy; if(T<0 || T>2.5) return; var spb=hyp(b.vx,b.vy)||1, Lc=b.curl?spb*curlOff(b.curl,T)*T:0, x=b.x+b.vx*T+(b.vy/spb)*Lc, z=Math.max(0.14, b.z+b.vz*T-0.5*G*T*T);      /* 감기는 공은 휘는 만큼 더해서 읽는다 */ if(Math.abs(x)>GW+1.4 || z>GH+0.8){ sh.plan={miss:1}; sh.done=true; return; }
    var react=0.30-g.gkv*0.007, reach=Math.max(0,T-react)*(3.2+g.gkv*0.12)+1.9, dxg=x-g.x, need=Math.abs(dxg), can=need<reach && z<3.25+g.cm*0.002, corner=cl(need/GW,0,1), pr=can?cl(0.47+g.gkv*0.021-sh.sp*0.007-corner*0.18-(z>1.9?0.08:0)+(T>0.7?0.1:0), 0.08, 0.96):0;
    sh.plan={T:S.t+T, x:x, z:z, ok:rnd()<pr, far:need>0.9}; if(need>0.7){ g.dive={t0:S.t+Math.max(0,T-0.42), t1:S.t+T, x0:g.x, x1:g.x+cl(dxg,-reach,reach)*0.92}; var hi=z>1.5, right=dxg*fw<0; setAct(g, hi?'gkdive2':'gkdive', T, 'dive'); g.act.mir=hi?!right:right; g.act.te=S.t+T+1.5; g.busy=S.t+T+1.0; g.down=S.t+T+0.9; }
    else { setAct(g, z>2.2?'gkjump':(z>1.0?'gkcatchh':'gkcatch'), T, 'dive'); g.act.te=S.t+T+0.7; } }
  if(sh.plan && !sh.plan.miss && S.t>=sh.plan.T-0.02){ sh.done=true; if(sh.plan.ok){ S.on[sh.tm]++; sh.counted=1; g.st.sv++; S.stats.sv[g.tm]++; b.curl=0; if(!sh.plan.far && sh.sp<26){ give(g); g.holdT=S.t+1.4; flash('선방!',1); } else { var wide=rnd()<0.45; b.vy=wide?-fw*(3+rnd()*3):(-b.vy*0.25+fw*(2+rnd()*3)); b.vx=(sh.plan.x>g.x?1:-1)*(wide?7+rnd()*4:4+rnd()*5); b.vz=2+rnd()*3; S.lastTouch=g.i; S.lastTeam=g.tm; b.shot=null; b.tgt=-1; flash('선방!',1); } } } }      /* 쳐낸 공의 절반쯤은 골라인 밖(코너킥) */
/* 오프사이드 자리에 있던 선수가 공을 받으면 */
function offCheck(p){ var o=S.off; if(!o) return false; S.off=null; if(p.tm!==o.tm || !o.ids[p.i]) return false; var at=o.ids[p.i], b=S.ball; S.stats.off[p.tm]++; b.own=-1; b.vx=b.vy=b.vz=0; b.shot=null; b.tgt=-1; S.restart={type:'of', tm:1-p.tm, x:at[0], y:at[1], t:S.t+1.3}; S.st='dead'; flash('오프사이드',1.3,'off'); return true; }
/* 뜬 공 다툼: 머리 높이면 헤더, 허리 높이면 발리. 미리 눌러 둔 키가 있으면 그 동작으로 이어진다 */
function aerial(){ var b=S.ball, now=S.t, cand=[], L;
  /* 미리 뛰어오르기: 공이 머리 높이로 떨어지기 0.3초 전부터 근처 선수들이 뛴다 */
  if(b.own<0 && b.z>HEAD && b.vz<0){ L=landing(); if(L && L.head && L.t<0.34 && L.t>0.08) S.P.forEach(function(p){ if(p.out || p.gk || p.down>now || p.noBall>now || (p.prepT||0)>now) return; if(hyp(p.x-L.x,p.y-L.y)<1.5){ p.prepT=now+0.9; setAct(p,'header',L.t,'head'); p.jump=now+L.t; } }); }
  if(b.z<AER0 || b.z>AER1 || b.vz>2.5 || now<(S.noAir||0)) return false;
  S.P.forEach(function(p){ if(p.out || p.gk || p.noBall>now || p.down>now) return; var d=hyp(p.x-b.x,p.y-b.y); if(d<1.3 && b.z<3.0+(p.cm-180)*0.014) cand.push(p); }); if(!cand.length) return false;
  cand.forEach(function(p){ p.as=p.hea*0.6+(p.cm-170)*0.14+p.str*0.15+rnd()*6-hyp(p.x-b.x,p.y-b.y)*2.5; }); cand.sort(function(a,c){ return c.as-a.as; });
  var p=cand[0], fw=p.tm?-1:1, gy=goalY(p.tm), dG=hyp(p.x, gy-p.y), user=(p.tm===0 && !S.auto && p.i===S.ctrl), buf=(user && S.buf && now-S.buf.t<3)?S.buf:null, head=b.z>HEADZ, mine=p.tm===S.lastTeam, up=function(q){ return q.act && q.act.clip==='header' && Math.abs(q.act.tc-now)<0.25; };
  if(offCheck(p)) return true; S.lastTouch=p.i; S.lastTeam=p.tm; passDone(p); b.curl=0; cand.slice(1).forEach(function(q){ if(!up(q)){ q.jump=now; setAct(q,'header',0,'head'); } q.busy=now+0.4; }); if(buf) S.buf=null;
  var shoot=buf?(buf.k==='shoot' && dG<32):(!user && mine && dG<17 && Math.abs(p.x)<14), clear=buf?(buf.k==='shoot' && dG>=32):!mine, passOn=buf?(buf.k!=='shoot'):(!user && mine && rnd()<0.3);
  if(shoot){ var back=Math.abs(wrap(p.hd-Math.atan2(-p.x, gy-p.y))), o2;      /* 공 높이와 몸 방향에 따라: 헤더 · 오버헤드킥 / 발리 · 시저스킥 · 다이빙 헤더 */
    if(head) o2=(back>2.1 && b.z<2.75 && (buf || rnd()<0.5))?{volley:true, clip:'bike'}:{head:true};
    else o2=(back>1.0 && back<=2.1)?{volley:true, clip:'scissor'}:((b.z>1.55 && hyp(p.vx,p.vy)>2.5 && back<0.9)?{head:true, clip:'dhead'}:{volley:true});
    doShot(p, buf?buf.dir:null, 0.6, o2); return true; }
  p.noBall=now+0.35; p.busy=now+0.35; b.tgt=-1; b.shot=null; b.own=-1; var q=passOn?passTarget(p, (buf && buf.dir)?buf.dir:[0,fw], false, 0.3):null;
  if(q){ var u=unit(q.x-p.x,q.y-p.y), sp=cl(hyp(q.x-p.x,q.y-p.y)*1.1,7,15); b.vx=u[0]*sp; b.vy=u[1]*sp; b.vz=head?1.0:0.5; b.tgt=q.i; recv(q, 2.5); markOff(p); p.st.pa++; S.stats.pa[p.tm]++; S.lastPass={from:p.i, tm:p.tm}; }      /* 머리로 떨궈 주기 */
  else if(clear){ var aw=unit((Math.abs(p.x)>18?(p.x>0?-1:1):(rnd()<0.5?-1:1))*(0.2+rnd()*0.7), fw*1.2); b.vx=aw[0]*12; b.vy=aw[1]*12; b.vz=5+rnd()*2; }      /* 수비: 걷어내기 */
  else { b.vx=p.vx*0.7+Math.sin(p.hd)*1.5; b.vy=p.vy*0.7+Math.cos(p.hd)*1.5; b.vz=head?-1.5:0; b.tgt=p.i; if(user){ S.recv=p.i; S.recvT=now+1.5; } p.noBall=now+0.2; }      /* 머리 · 가슴으로 받아 놓기 */
  if(q || clear){ p.aim=Math.atan2(b.vx,b.vy); p.aimT=now+0.25; }
  if(head){ if(!up(p)){ setAct(p,'header',0,'head'); p.jump=now; } } else setAct(p,'volley',0,'volley'); return true; }
function ballStep(dt){ var b=S.ball, now=S.t;
  if(S.pend && now>=S.pend.t){ var f=S.pend.f, pp=S.P[S.pend.p]; S.pend=null; if(b.own===pp.i){ if(pp.aim!=null) pp.hd=pp.aim; f(); } }
  if(b.own>=0){ var p=S.P[b.own], sp0=hyp(p.vx,p.vy), jt=P3_CLIP.jog.touch||[0.24,0.81], u1=((p.ph-jt[0])%1+1)%1, g1=((jt[1]-jt[0])%1+1)%1, uu=u1<g1?u1/g1:(u1-g1)/(1-g1);      /* 드리블: 발이 닿는 박자에 공이 앞으로 나갔다가 다시 붙는다 */
    var off=0.42+(p.gk?-0.15:0)+Math.sin(Math.PI*uu)*cl(sp0/7,0,1)*(p.sprint?0.6:0.3)+((p.touch && now-p.touch<0.4)?(1-(now-p.touch)/0.4)*0.45:0);      /* 빠른 공을 받으면 첫 터치가 조금 튄다 */
    var sd=(p.gk || S.setType==='ti')?0:(p.foot==='L'?-0.2:0.2); b.x=p.x+Math.sin(p.hd)*off+Math.cos(p.hd)*sd; b.y=p.y+Math.cos(p.hd)*off-Math.sin(p.hd)*sd; b.z=p.gk?1.5:(S.setType==='ti'?2.3:0.14);      /* 공은 주발 쪽 앞에 둔다 */ b.vx=p.vx; b.vy=p.vy; b.spin+=sp0*dt/0.14; if(sp0>0.3){ b.ax=p.vy/sp0; b.ay=-p.vx/sp0; } S.possT[p.tm]+=dt; return; }
  if(b.curl){ var ca=b.curl*dt, cs=Math.cos(ca), sn=Math.sin(ca), nx=b.vx*cs+b.vy*sn, ny=b.vy*cs-b.vx*sn; b.vx=nx; b.vy=ny; b.curl*=(1-0.9*dt); if(Math.abs(b.curl)<0.01) b.curl=0; }      /* 감기는 공 */
  b.x+=b.vx*dt; b.y+=b.vy*dt; b.z+=b.vz*dt; var sp=hyp(b.vx,b.vy); b.spin+=sp*dt/0.14; if(sp>0.2){ b.ax=b.vy/sp; b.ay=-b.vx/sp; }
  if(b.z>0.14 || b.vz!==0){ b.vz-=G*dt; b.vx*=1-0.12*dt; b.vy*=1-0.12*dt; if(b.z<=0.14 && b.vz<0){ b.z=0.14; b.vz=-b.vz*0.52; b.vx*=0.78; b.vy*=0.78; b.curl*=0.4; if(b.vz<1.2){ b.vz=0; b.air=false; } } }      /* 땅에 닿으면 튄다 */
  else { b.z=0.14; var dec=5.2*dt; if(sp<=dec){ b.vx=b.vy=0; } else { b.vx-=b.vx/sp*dec; b.vy-=b.vy/sp*dec; } }
  if(S.net && Math.abs(b.y)>HY+1.7){ b.y=(b.y>0?1:-1)*(HY+1.7); b.vy=0; b.vx*=0.4; }      /* 골망에 걸린 공 */
  if(Math.abs(b.y)>HY-0.15 && Math.abs(b.y)<HY+0.3 && !S.net){ if((Math.abs(Math.abs(b.x)-GW)<0.16 && b.z<GH) || (Math.abs(b.x)<GW && Math.abs(b.z-GH)<0.16)){ b.vy=-b.vy*0.55; b.vx*=0.7; b.y=(b.y>0?1:-1)*(HY-0.2); flash('골대!',1.2,'post'); b.shot=null; b.curl=0; } }
  gkSave();
  if(S.st!=='play' && S.st!=='kickoff') return;
  if(!(b.shot && !b.shot.done) && aerial()) return;
  var best=null, bd=1e9, fresh=(now-(b.relT||-9))<0.15;      /* 막 찬 공은 발끝에 걸리지 않는 한 바로 앞 수비를 지나간다 */
  S.P.forEach(function(p){ if(p.out || p.noBall>now || p.down>now) return; var d=hyp(p.x-b.x,p.y-b.y), r=p.gk?(1.3+(b.z<3.0?0.5:0)):((fresh && p.tm!==S.lastTeam)?0.5:0.95); if(b.z>(p.gk?3.3:AER0)) return; if(d<r && d<bd){ bd=d; best=p; } });
  if(best){ var spd=Math.sqrt(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz), ctrl=best.gk?26:13+best.dri*0.55; if(b.shot && !b.shot.done && best.tm!==b.shot.tm && !best.gk){ var beh=rnd()<0.3 && Math.abs(goalY(1-best.tm)-best.y)<20; b.vx=beh?b.vx*0.3+gauss()*4:-b.vx*0.3+gauss()*3; b.vy=beh?b.vy*0.35:-b.vy*0.3; b.vz=beh?2+rnd()*2:b.vz; b.shot=null; b.curl=0; S.lastTouch=best.i; S.lastTeam=best.tm; best.noBall=now+0.3; flash('수비 차단',0.8); return; }      /* 가끔은 맞고 뒤로 흘러 코너킥 */
    if(offCheck(best)) return;
    var bf=(best.tm===0 && !S.auto && best.i===S.ctrl && S.buf && now-S.buf.t<3 && !best.gk)?S.buf:null;
    if(spd>ctrl && !best.gk && !bf){ b.vx=b.vx*0.35+gauss()*1.5; b.vy=b.vy*0.35+gauss()*1.5; b.vz=0; b.tgt=-1; b.curl=0; best.noBall=now+0.25; S.lastTouch=best.i; S.lastTeam=best.tm; if(S.lastPass && S.lastPass.tm!==best.tm) S.lastPass=null; return; }
    var was=S.poss; if(spd>9) best.touch=now; give(best); if(best.gk) best.holdT=now+1.2; if(best.tm===1 && was!==1) pickDef();
    if(bf){ S.buf=null; fireCharge(best, bf.k, bf.pw, bf, bf.dir, bf.dir||[Math.sin(best.hd),Math.cos(best.hd)], true); } } }      /* 미리 눌러 둔 논스톱 동작 */
/* 한 선수의 이동 · 체력 · 몸 방향 · 자세 섞는 값 */
function motion(p, dt){ var b=S.ball, now=S.t, sp=hyp(p.vx,p.vy); p.x+=p.vx*dt; p.y+=p.vy*dt; p.x=cl(p.x,-HX-2,HX+2); p.y=cl(p.y,-HY-2,HY+2);
  var drain=(p.sprint && sp>4)?5.2*(1.3-p.stm/40):(sp>4.2?0.7:(sp>1.5?-0.9:-2.2)); p.sta=cl(p.sta-drain*dt*(180/S.halfLen),0,100);      /* 달리기 키를 누르고 뛸 때 많이 닳고, 걷거나 서 있으면 찬다 */
  var lock=(p.act && now<p.act.te && p.act.type!=='skill') || p.dive || p.turnLock>now, want=null;
  if(p.spinT && now-p.spinT<0.55) p.hd=wrap(p.hd+dt*Math.PI*2/0.55);
  else if(p.aim!=null && now<p.aimT) p.hd=wrap(p.hd+wrap(p.aim-p.hd)*Math.min(1,dt*16));      /* 차기 전: 찰 방향으로 몸을 돌린다 */
  else if(!lock){ p.aim=null; if(p.tm===0 && p.i===S.ctrl && K.slow && b.own!==p.i && !S.auto && S.st==='play') want=Math.atan2(b.x-p.x,b.y-p.y); else if(p.gk && p.face!=null && b.own!==p.i) want=p.face; else if(sp>0.6) want=Math.atan2(p.vx,p.vy); else if(!p.cel && b.own!==p.i && hyp(b.x-p.x,b.y-p.y)<25) want=Math.atan2(b.x-p.x,b.y-p.y);
    if(want!=null){ var mx=(sp>0.6?11:3.6)*dt; p.hd=wrap(p.hd+cl(wrap(want-p.hd)*Math.min(1, dt*(sp>0.6?(6+p.agi*0.45):3)), -mx, mx)); } }      /* 서 있을 때는 느긋하게 공 쪽으로 */
  anim(p, dt, sp); }
/* 자세 섞는 값: 몸 방향과 가는 방향의 차이로 앞으로 달리기 · 뒷걸음 · 옆걸음을 나누고, 가속 · 방향 전환에 따라 몸을 기울인다 (하이라이트 엔진과 같은 식) */
function anim(p, dt, sp){ var k=function(tau){ return 1-Math.exp(-dt/tau); }, mvT=sm((sp-0.3)/1.15), bT=0, sT=0, gT=0;
  if(mvT>0){ var rl=wrap(Math.atan2(p.vx,p.vy)-p.hd), cr=Math.cos(rl), sr=Math.sin(rl), mA=mvT; if(p.gk && Math.abs(sr)>0.7 && sp<2.8 && S.ball.own!==p.i){ gT=mA*(sr>0?1:-1); mvT=0; } else { mvT=cr>0?mA*cr*cr:0; bT=cr<0?mA*cr*cr:0; sT=mA*sr*sr*(sr>0?1:-1); } }
  p.mv+=(mvT-p.mv)*k(0.11); p.bk+=(bT-p.bk)*k(0.12); p.ss+=(sT-p.ss)*k(0.13); p.sd+=(gT-p.sd)*k(0.12);
  p.ph=(p.ph+cl(sp/2.5,0.6,2.0)*dt/(52/30))%1; p.bph=(p.bph+cl(sp/2.3,0.6,1.5)*dt/0.78)%1;
  var acc=(sp-p.sp0)/dt, om=wrap(p.hd-p.hd0)/dt; p.sp0=sp; p.hd0=p.hd;
  p.ln+=((cl(0.03*acc,-0.10,0.20)+cl((sp-2.6)*0.045,0,0.24))*(p.bk>p.mv?-0.35:1)-p.ln)*k(0.16); p.rl+=(cl(om*sp*0.02,-0.2,0.2)-p.rl)*k(0.18); }
function separate(){ var A=live(); for(var i=0;i<A.length;i++) for(var j=i+1;j<A.length;j++){ var a=A[i], d2=A[j], dx=d2.x-a.x, dy=d2.y-a.y, d=hyp(dx,dy); if(d<0.62 && d>1e-4){ var k2=(0.62-d)/2, wa=a.str/(a.str+d2.str); dx/=d; dy/=d; a.x-=dx*k2*(1-wa); a.y-=dy*k2*(1-wa); d2.x+=dx*k2*wa; d2.y+=dy*k2*wa; } } }
function step(dt){ if(S.htWait || S.over) return; stepCore(dt); if(S.rec) S.rec(); }      /* S.rec: 리플레이용 기록(화면 쪽에서 건다) */
function stepCore(dt){ S.t+=dt; var b=S.ball, now=S.t;
  if(S.st==='kickoff'){ S.stT-=dt; if(S.stT<=0) S.st='play'; }
  if(S.st==='set' && b.own<0 && !S.pend) S.st='play';
  if(S.st==='set' && b.own>=0){ var kk=S.P[b.own], RR=(S.setType==='ti')?4:9.15; S.P.forEach(function(p){ if(p.out || p.tm===kk.tm || (p.gk && S.pk)) return; var dx=p.x-kk.x, dy=p.y-kk.y, d=hyp(dx,dy); if(d<RR && d>0.01){ p.x=cl(kk.x+dx/d*RR,-HX,HX); p.y=cl(kk.y+dy/d*RR,-HY,HY); p.vx*=0.5; p.vy*=0.5; } }); }      /* 세트피스: 상대는 물러나 있는다 */
  if(S.st==='set'){ S.stT-=dt; if(S.stT<=0 && S.setTm===0 && !S.auto && b.own>=0 && S.P[b.own].tm===0 && !S.pend){ var k=S.P[b.own]; if(S.pk && S.pk.k===k.i){ doShot(k,null,0.7); S.pk=null; } else doPass(k,[Math.sin(k.hd),Math.cos(k.hd)],0.4); S.st='play'; } }
  if(S.st==='dead'){ S.P.forEach(function(p){ if(p.out) return; p.sprint=false; if(p.cel && p.runTo && p.runT>now) moveTo(p, p.runTo[0], p.runTo[1], vmax(p)*0.9, dt); else steer(p, p.vx*0.5, p.vy*0.5, dt); motion(p, dt); }); separate(); ballStep(dt);
    if(S.restart && now>=S.restart.t){ if(S.endHalf){ S.endHalf=false; halfEnd(); } else doRestart(); } return; }
  if(S.st==='play'){ S.clock+=dt*45/S.halfLen; var lim=S.half===1?45:90; if(S.clock>=lim && (b.own<0 || Math.abs(b.y)<30 || S.clock>lim+2)){ S.clock=lim; S.st='dead'; S.endHalf=true; S.restart={type:'half', t:now+1.8}; flash(S.half===1?'전반 종료':'경기 종료', 1.8, 'half'); return; }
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
  S.P.forEach(function(p){ if(!p.out) motion(p, dt); }); separate();
  ballStep(dt); checkOut(); }
/* 전반이 끝나면: 화면이 있으면(S.ui) 하프타임 화면에서 기다렸다가 secondHalf() 로 잇는다 */
function halfEnd(){ if(S.half===1){ if(S.ui && !S.auto){ S.htWait=true; return; } secondHalf(); } else { S.over=true; S.st='end'; } }
function secondHalf(){ if(S.half!==1) return; S.htWait=false; S.half=2; S.clock=45; S.P.forEach(function(p){ p.sta=Math.min(100,p.sta+28); }); kickoff(1); flash('후반 시작', 1.6, 'half'); }
/* 평점(6.0 기준): 골 · 슈팅 · 이어진 패스 · 뺏은 태클 · 선방 · 카드 */
function rate(p){ var s=p.st; return Math.round(cl(6+s.g*1.1+(s.sh>0?0.15:0)+Math.min(1.2,s.pc*0.035)+s.tk*0.22+s.sv*0.35-(p.yc?0.4:0)-(p.red?1.2:0)+(S.score[p.tm]>S.score[1-p.tm]?0.3:0),3,10)*10)/10; }
function mom(){ var best=null; S.P.forEach(function(p){ var r=rate(p); if(!best || r>best.r || (r===best.r && p.st.g>best.g)) best={n:p.n, tm:p.tm, r:r, g:p.st.g, num:p.num, pos:p.pos}; }); return best; }
function finish(){ if(S.sent) return; S.sent=true; var T=S.stats; post({t:'fm-play-end', quit:!!S.quit, score:S.score, shots:S.shots, on:S.on, poss:Math.round(S.possT[0]/Math.max(1,S.possT[0]+S.possT[1])*100), sc:T.sc, yc:T.yc, rc:T.rc, off:T.off, fouls:T.fouls, subs:S.subs, ck:T.ck, pa:T.pa, pc:T.pc, tk:T.tk, sv:T.sv, mom:mom()}); }

window.FMPLAY={_new:newGame, _s:function(){ return S; }, _step:function(n){ for(var i=0;i<n;i++){ step(DT); KP={}; KR={}; } }, _key:function(k, dn){ if(dn){ if(!K[k]) KP[k]=1; K[k]=1; } else { if(K[k]) KR[k]=1; K[k]=0; } }, _sub:doSub, _skill:skill, _cont:secondHalf, _rate:rate};
/* ══════════ fmview.js — 직접 조종 경기의 화면 (v0.32) ══════════
   fmplay.js 의 닫힌 범위 안에 끼워 넣는다(빌드 때 표식 자리에 들어간다). 규칙은 건드리지 않고 S(경기 상태)를 읽어 그린다.
   구성: 경기 전 화면(VS · 라인업) → 킥오프 → 경기 HUD(점수판 · 선수 패널 · 힘 게이지 · 레이더 · 배너) → 골 리플레이 → 하프타임 통계 → 경기 종료 통계. Esc 일시정지 메뉴(교체 · 조작법 · 화면 설정).
   HUD · 메뉴는 DOM(글자가 또렷하다), 경기장 · 선수 · 레이더 · 머리 위 표시는 캔버스. 크기는 화면 너비의 1/100 을 1em 으로 잡아 같이 커진다. */
var V={scr:null, pause:null, rep:null, evN:0, fade:0, idle:0, now:0, cam:{x:0,y:0,z:0,d:60,e:0.56,snap:true}, cutN:0, ctrl:-1, ctrlAt:0, ban:null, pill:null, big:null, repFor:0}, E={}, root=null, sh=null;      /* sh: 그림자 DOM 뿌리 — 팀 앱의 CSS 와 클래스 이름이 겹쳐도 서로 영향이 없다 */
var CFG={camD:1, camH:1, radar:1, help:1, snd:1, dbgD:0},      /* dbgD: 점검용 확대(저장하지 않는다) */
    CAMD=[42,54,68], CAMH=[0.46,0.56,0.68];
function cfgLoad(){ try{ var o=JSON.parse(localStorage.getItem('fm_pl_cfg')||'null'), k; if(o) for(k in CFG) if(k!=='dbgD' && typeof o[k]==='number') CFG[k]=o[k]; }catch(e){} }
function cfgSave(){ try{ localStorage.setItem('fm_pl_cfg', JSON.stringify({camD:CFG.camD, camH:CFG.camH, radar:CFG.radar, help:CFG.help, snd:CFG.snd})); }catch(e){} }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function keyName(c){ return String(c||'').replace(/^Key/,'').replace(/^Digit/,'').replace('ArrowUp','↑').replace('ArrowDown','↓').replace('ArrowLeft','←').replace('ArrowRight','→').replace('ShiftLeft','Shift').replace('ControlLeft','Ctrl').replace('AltLeft','Alt'); }
function kn(k){ return keyName(KEYS[k]); }
function staCol(v){ return v>50?'#3FD08A':(v>22?'#FFD34D':'#ff5b6e'); }
var F='"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';

/* ── 리플레이용 기록: 마지막 9초 동안의 선수 자세 값 · 공 위치 (매 스텝) ── */
var HN=540, PZ=12, HS=22*PZ+8, H={buf:null, acts:null, n:0, k:0}, RV={P:[], ball:{}, t:0};
function recInit(){ H.buf=new Float32Array(HN*HS); H.acts=new Array(HN); H.n=0; H.k=0; S.rec=rec; }
function rec(){ var o=H.k*HS, P=S.P, b=S.ball, B=H.buf, a=H.acts[H.k]||(H.acts[H.k]=new Array(22)), i, p, q;
  for(i=0;i<22;i++){ p=P[i]; q=o+i*PZ; B[q]=p.x; B[q+1]=p.y; B[q+2]=p.hd; B[q+3]=p.ph; B[q+4]=p.mv; B[q+5]=p.bk; B[q+6]=p.ss; B[q+7]=p.sd; B[q+8]=p.ln; B[q+9]=p.rl; B[q+10]=p.bph; B[q+11]=p.out?1:0; a[i]=p.act; }
  q=o+22*PZ; B[q]=b.x; B[q+1]=b.y; B[q+2]=b.z; B[q+3]=b.ax; B[q+4]=b.ay; B[q+5]=b.spin; B[q+6]=b.own; B[q+7]=S.t; H.k=(H.k+1)%HN; if(H.n<HN) H.n++; }
function histT(j){ return H.buf[((H.k-1-j+HN*2)%HN)*HS+22*PZ+7]; }      /* j 스텝 전 기록의 시각 */
function histAt(tq){ var back=cl((histT(0)-tq)/DT, 0, H.n-1), j0=Math.min(H.n-1, Math.ceil(back)), fr=j0-back, ia=((H.k-1-j0+HN*2)%HN), ib=((H.k-1-Math.max(0,j0-1)+HN*2)%HN), B=H.buf, oa=ia*HS, ob=ib*HS, i, p, v, a, b2, ph=function(x,y){ var d=y-x; if(d<-0.5) d+=1; else if(d>0.5) d-=1; return ((x+d*fr)%1+1)%1; }, L=function(k){ return B[a+k]+(B[b2+k]-B[a+k])*fr; };
  for(i=0;i<22;i++){ p=S.P[i]; v=RV.P[i]; if(!v || Object.getPrototypeOf(v)!==p) v=RV.P[i]=Object.create(p); a=oa+i*PZ; b2=ob+i*PZ;
    v.x=L(0); v.y=L(1); v.hd=B[a+2]+wrap(B[b2+2]-B[a+2])*fr; v.ph=ph(B[a+3],B[b2+3]); v.mv=L(4); v.bk=L(5); v.ss=L(6); v.sd=L(7); v.ln=L(8); v.rl=L(9); v.bph=ph(B[a+10],B[b2+10]); v.out=B[a+11]>0.5; v.act=H.acts[ia][i]; }
  a=oa+22*PZ; b2=ob+22*PZ; v=RV.ball; v.x=L(0); v.y=L(1); v.z=L(2); v.ax=B[a+3]; v.ay=B[a+4]; v.spin=L(5); v.own=B[a+6]; RV.t=tq; return RV; }

/* ── 자세: 서 있기 + 달리기 · 뒷걸음 · 옆걸음 + 동작(킥 · 헤더 · 발리 …) + 기울기 · 세리머니 · 시선. 돌려주는 값: 그릴 자리를 옮길 만큼 [오른쪽, 앞] ── */
function pose(p, t, b, liveNow){ var A=P3.A, q=A.q0, h=A.h0, al=cl(1-hyp(b.x-p.x,b.y-p.y)/30,0.2,1), aw=0, lac=0, e=p.act, ox=0, oy=0, S1=PS*p.T.sc, B=A.B;
  p3Idle_(p.T, t, al, q, h);
  var hasB=!!(A.clips.back && A.clips.strafe && A.q3), mv=hasB?p.mv:Math.min(1, p.mv+p.bk+Math.abs(p.ss)), bk=hasB?p.bk:0, ss=hasB?p.ss:0, sA=Math.abs(ss), sd=Math.abs(p.sd);
  if(mv>0.002){ p3Sample_(A.clips.jog, p.ph*P3_CLIP.jog.loop, P3_CLIP.jog.loop, A.q1, A.h1); lac=mv; }
  if(bk>0.002){ var cb=P3_CLIP.back; p3Sample_(A.clips.back, p.bph*cb.loop, cb.loop, lac?A.q3:A.q1, lac?A.h3:A.h1); if(lac) p3Mix_(A.q1, A.h1, A.q3, A.h3, bk/(lac+bk)); lac+=bk; }
  if(sA>0.002){ var cs=P3_CLIP.strafe; p3Sample_(A.clips[ss>0?'strafe_m':'strafe']||A.clips.strafe, p.bph*cs.loop, cs.loop, lac?A.q3:A.q1, lac?A.h3:A.h1); if(lac) p3Mix_(A.q1, A.h1, A.q3, A.h3, sA/(lac+sA)); lac+=sA; }
  if(lac>0.002) p3Mix_(q, h, A.q1, A.h1, Math.min(1, lac));
  if(sd>0.002 && A.clips.gkside){ p3Sample_(A.clips[p.sd>0?'gkside':'gkside_m']||A.clips.gkside, p.bph*P3_CLIP.gkside.loop, P3_CLIP.gkside.loop, A.q1, A.h1); p3Mix_(q, h, A.q1, A.h1, sd); }      /* 골키퍼 옆걸음 */
  if(e && t>=e.ts && t<=e.te){ var c=P3_CLIP[e.clip], fi=c.fi||0.12, fo=c.fo||0.25; aw=Math.min(p3Sm_((t-e.ts)/fi), p3Sm_((e.te-t)/fo)); var ct=Math.max(c.a||0, c.tc+(t-e.tc)), cc=A.clips[e.clip+(e.mir?'_m':'')]||A.clips[e.clip];
    if(c.proc || !cc){ A.q1.set(q); A.h1[0]=h[0]; A.h1[1]=h[1]; A.h1[2]=h[2]; p3Proc_(e.clip, A.q1, A.h1, t-e.tc, e); p3Mix_(q, h, A.q1, A.h1, aw); }
    else { p3Sample_(cc, ct*A.fps, 0, A.q1, A.h1); var hk=(e.type==='dive'||e.type==='slide'||e.type==='fall'||e.clip==='bike')?0.25:0.15; A.h1[0]*=hk; A.h1[2]*=hk; p3Mix_(q, h, A.q1, A.h1, aw); }
    if(e.clip==='header'){ var uj=t-e.tc, jv=(uj>-0.4 && uj<0.36)?Math.sin(Math.PI*(uj+0.4)/0.76):0;      /* 헤더: 뛰어올라 몸을 젖혔다가 머리로 찍는다 */
      if(jv>0){ var jw=jv*aw; h[1]+=0.46*jw; p3TurnB_(q, B.rul, 1,0,0, -0.55*jw); p3TurnB_(q, B.rl, 1,0,0, 1.0*jw); p3TurnB_(q, B.ll, 1,0,0, 0.55*jw); p3TurnB_(q, B.spine1, 1,0,0, (uj<-0.02?-0.38:0.3)*jw); p3TurnB_(q, B.neck, 1,0,0, (uj<-0.02?-0.2:0.25)*jw); } }
    var cp=(typeof P3_CP!=='undefined')?P3_CP[e.clip]:null; if(e.type==='kick' && cp && e.clip!=='gkkick' && e.clip!=='header'){ var sg=e.mir?-1:1; ox=((p.foot==='L'?-0.13:0.13)-cp[0]*sg)*S1*aw; oy=(0.5-cp[1]*S1)*aw; } }      /* 차는 발이 공에 닿도록 몸을 옮긴다 */
  var w0=1-aw; if(p.ln){ p3Turn_(q, B.hips, 0, p.ln*0.55*w0); p3Turn_(q, B.spine1, 0, p.ln*0.45*w0); } if(p.rl) p3Turn_(q, B.hips, 2, p.rl*w0);      /* 가속 · 방향 전환 때 몸이 기운다 */
  if(liveNow && S.ball.own===p.i){ if(S.setType==='ti') p3Arms_(q, [0.22,0.96,0.12], [0.12,0.98,0.2], 1); else if(p.gk) p3Arms_(q, [0.38,-0.55,0.55], [-0.25,0.2,0.9], 0.9*w0); }      /* 스로인 · 골키퍼가 공을 든 자세 */
  var ce=p.cel;
  if(ce && t>=ce.t0){ var run=t<ce.ce, cw=p3Sm_((t-ce.t0)/0.35)*w0, ty=ce.type;
    if(ty===4 || ty===5){ p3Cheer_(q, run?1:(ty===4?4:0), cw*(run?0.8:1), t, p.seed); if(typeof p3CelBody_==='function') p3CelBody_(q, h, ty, t, ce.ce, cw); }
    else { p3Cheer_(q, ty, cw*((run && ty!==6 && ty!==1 && ty!==3)?0.7:1), t, p.seed); var hp=(t-ce.ce)/0.6; if(hp>0 && hp<1) h[1]+=0.2*Math.sin(Math.PI*hp)*cw; } }
  else if(p.rue && t>=p.rue && t<p.rue+3.4){ if(typeof p3Rue_==='function') p3Rue_(q, p3Sm_((t-p.rue)/0.5)*p3Sm_((p.rue+3.4-t)/0.6)*(1-mv*0.6)*w0*0.9); }
  else { var dx=b.x-p.x, dy=b.y-p.y, d=hyp(dx,dy); if(d>1){ var yaw=cl(-wrap(Math.atan2(dx,dy)-p.hd),-1.15,1.15)*(1-0.75*aw)*(1-0.45*mv), pit=cl(Math.atan2(1.6*S1-(b.z||0), d)*0.55-0.08,-0.25,0.45)*w0*(1-0.6*mv);      /* 공을 본다 */
      p3Turn_(q, B.spine2, 1, yaw*0.18); p3Turn_(q, B.neck, 1, yaw*0.34); p3Turn_(q, B.head, 1, yaw*0.48); p3Turn_(q, B.neck, 0, pit*0.5); p3Turn_(q, B.head, 0, pit*0.5); } }
  p3FK_(q, h); p._ox=ox; p._oy=oy; }

/* ── 경기장: 바닥 · 2층 관중석 · 조명 · 잔디 무늬 · 전광 광고판 · 골망(골이 들어가면 출렁인다) ── */
function crowdPat(){ if(V.crowdPat) return V.crowdPat; var c=document.createElement('canvas'); c.width=160; c.height=96; var x=c.getContext('2d'); x.fillStyle='#10141b'; x.fillRect(0,0,160,96); var h=S.rgb[0], a=S.rgb[1], s=1234567;
  var r=function(){ s=(s*1664525+1013904223)>>>0; return s/4294967296; };
  for(var row=0;row<12;row++) for(var i=0;i<40;i++){ var v=r(), col=v<0.36?h:(v<0.44?a:(v<0.7?[200,205,214]:(v<0.86?[70,78,92]:[226,190,150]))), k=0.55+r()*0.45, px=i*4+(row%2?2:0)+r()*1.2, py=row*8+2+r()*1.5; x.fillStyle='rgb('+Math.round(col[0]*k)+','+Math.round(col[1]*k)+','+Math.round(col[2]*k)+')'; x.fillRect(px,py+2.4,2.6,3.6); x.fillStyle='rgb('+Math.round(220*k)+','+Math.round(184*k)+','+Math.round(150*k)+')'; x.fillRect(px+0.5,py,1.7,2.2); }
  V.crowdPat=ctx.createPattern(c,'repeat'); return V.crowdPat; }
function quad(c, pts, fill){ if(tvPoly_(ctx,c,pts)){ ctx.fillStyle=fill; ctx.fill(); return true; } return false; }
var SB=9, SD1=20, SD2=36, LED=['', 'EVENT MATCH', 'JEMIRO MANAGER'];
function stadium(c, t, fx, fy){ var W=R.W, H2=R.H, hx=HX, hy=HY, i, B=SB, D1=SD1, D2=SD2, goalAge=(S.crowd!=null)?t-S.crowd:99, hot=goalAge>=0 && goalAge<3.2;
  var sky=ctx.createLinearGradient(0,0,0,H2*0.6); sky.addColorStop(0,'#03050a'); sky.addColorStop(0.5,'#091120'); sky.addColorStop(1,'#132238'); ctx.fillStyle=sky; ctx.fillRect(0,0,W,H2);
  quad(c, [[-170,-170],[170,-170],[170,170],[-170,170]], '#0a120f');      /* 경기장 바깥 바닥 */
  var pat=crowdPat(), bob=hot?Math.sin(t*14)*1.6*(1-goalAge/3.2):0;      /* 골이 들어가면 관중이 들썩인다 */
  var tier=function(p0, p1, o0, o1, z0, z1){ if(tvPoly_(ctx,c,[[p0[0],p0[1],z0],[p1[0],p1[1],z0],[o1[0],o1[1],z1],[o0[0],o0[1],z1]])){ ctx.save(); ctx.clip(); ctx.fillStyle=pat; ctx.translate(0,bob); ctx.fillRect(0,-4,W,H2+8); ctx.translate(0,-bob); var g=ctx.createLinearGradient(0,0,0,H2*0.45); g.addColorStop(0,'rgba(4,6,12,.6)'); g.addColorStop(1,'rgba(4,6,12,.08)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H2); ctx.restore(); } };
  var ST=[[[-hx-B,-hy-B],[-hx-B,hy+B],[-hx-D1,-hy-D1],[-hx-D1,hy+D1],[-hx-D1-2,-hy-D1-2],[-hx-D1-2,hy+D1+2],[-hx-D2,-hy-D2],[-hx-D2,hy+D2]],
   [[-hx-B,hy+B],[hx+B,hy+B],[-hx-D1,hy+D1],[hx+D1,hy+D1],[-hx-D1-2,hy+D1+2],[hx+D1+2,hy+D1+2],[-hx-D2,hy+D2],[hx+D2,hy+D2]],
   [[hx+B,-hy-B],[-hx-B,-hy-B],[hx+D1,-hy-D1],[-hx-D1,-hy-D1],[hx+D1+2,-hy-D1-2],[-hx-D1-2,-hy-D1-2],[hx+D2,-hy-D2],[-hx-D2,-hy-D2]]];
  ST.forEach(function(s){
    quad(c, [[s[0][0],s[0][1],0],[s[1][0],s[1][1],0],[s[1][0],s[1][1],1.6],[s[0][0],s[0][1],1.6]], '#0c1016');
    tier(s[0], s[1], s[2], s[3], 1.6, 9); quad(c, [[s[2][0],s[2][1],9],[s[3][0],s[3][1],9],[s[5][0],s[5][1],11.5],[s[4][0],s[4][1],11.5]], '#141a24');
    tier(s[4], s[5], s[6], s[7], 11.5, 24); quad(c, [[s[6][0],s[6][1],24],[s[7][0],s[7][1],24],[s[7][0],s[7][1],27],[s[6][0],s[6][1],27]], '#1b2230');
    if(tvLine_(ctx,c,[[s[6][0],s[6][1],27],[s[7][0],s[7][1],27]])){ ctx.strokeStyle='rgba(180,200,235,.55)'; ctx.lineWidth=Math.max(1.5,R.u*2.5); ctx.stroke(); } });
  if(hot){ var sd=Math.floor(t*12)*7919+13, rr=function(){ sd=(sd*1664525+1013904223)>>>0; return sd/4294967296; }; ctx.fillStyle='rgba(255,255,255,.9)';      /* 관중석 카메라 플래시 */
    for(i=0;i<22;i++){ var s2=ST[Math.floor(rr()*3)], u=rr(), v=rr(), lo=rr()<0.5, a0=lo?s2[0]:s2[4], a1=lo?s2[1]:s2[5], b0=lo?s2[2]:s2[6], b1=lo?s2[3]:s2[7], px=(a0[0]+(a1[0]-a0[0])*u)*(1-v)+(b0[0]+(b1[0]-b0[0])*u)*v, py=(a0[1]+(a1[1]-a0[1])*u)*(1-v)+(b0[1]+(b1[1]-b0[1])*u)*v, fp=tvP_(c,px,py,lo?1.6+7.4*v:11.5+12.5*v); if(fp){ ctx.beginPath(); ctx.arc(fp.x,fp.y,1+rr()*2.2,0,Math.PI*2); ctx.fill(); } } }
  [[-hx-D2,-hy-D2],[-hx-D2,hy+D2],[-hx-D2,-18],[-hx-D2,18]].forEach(function(l){ var p=tvP_(c,l[0],l[1],33); if(!p) return; var r2=Math.max(50, p.s*14), g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r2); g.addColorStop(0,'rgba(235,242,255,.85)'); g.addColorStop(0.12,'rgba(200,220,255,.32)'); g.addColorStop(1,'rgba(160,190,255,0)'); ctx.fillStyle=g; ctx.fillRect(p.x-r2,p.y-r2,r2*2,r2*2); });
  quad(c, [[-hx-B,-hy-B],[hx+B+16,-hy-B],[hx+B+16,hy+B],[-hx-B,hy+B]], '#12331f');
  quad(c, [[-hx-3,-hy-3],[hx+3,-hy-3],[hx+3,hy+3],[-hx-3,hy+3]], '#1c5a16');
  var NB=14; for(i=0;i<NB;i++){ var y0=-hy+i*105/NB, y1=y0+105/NB; quad(c, [[-hx,y0],[hx,y0],[hx,y1],[-hx,y1]], (i%2)?'#1a5714':'#226a1b'); }
  for(i=1;i<8;i+=2){ var x0=-hx+i*68/8, x1=x0+68/8; quad(c, [[x0,-hy],[x1,-hy],[x1,hy],[x0,hy]], 'rgba(255,255,255,.03)'); }
  var cp=tvP_(c,fx-6,fy,0); if(cp){ var lg=ctx.createRadialGradient(cp.x,cp.y,0,cp.x,cp.y,W*0.62); lg.addColorStop(0,'rgba(255,255,220,.10)'); lg.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=lg; ctx.fillRect(0,0,W,H2); }
  ctx.lineJoin='round'; ctx.lineCap='round';
  var stroke=function(pts, cx2, cy2){ var p=tvP_(c,cx2,cy2,0), lw=cl((p?p.s:6)*0.13, 1.1, 4.4); if(tvLine_(ctx,c,pts)){ ctx.lineWidth=lw; ctx.strokeStyle='rgba(244,247,250,.92)'; ctx.stroke(); } };
  stroke(tvRect_(-hx,-hy,hx,hy,14), 0, 0); stroke(tvSeg_([-hx,0],[hx,0],14), 0, 0); stroke(tvArc_(0,0,9.15,0,Math.PI*2,56), 0, 0);
  [-1,1].forEach(function(s){ var gy=s*hy; stroke(tvRect_(-20.16, gy, 20.16, gy-s*16.5, 8), 0, gy-s*8); stroke(tvRect_(-9.16, gy, 9.16, gy-s*5.5, 4), 0, gy-s*3);
    var an=Math.acos(5.5/9.15), pc=gy-s*11, mid=(s>0)?-Math.PI/2:Math.PI/2; stroke(tvArc_(0,pc,9.15,mid-an,mid+an,20), 0, pc-s*7);
    [-1,1].forEach(function(sx){ var cxn=sx*hx, ac=Math.atan2(-s,-sx); stroke(tvArc_(cxn,gy,1,ac-Math.PI/4,ac+Math.PI/4,8), cxn, gy);
      if(tvLine_(ctx,c,[[cxn,gy,0],[cxn,gy,1.6]])){ ctx.strokeStyle='rgba(240,240,240,.9)'; ctx.lineWidth=1.5; ctx.stroke(); } quad(c, [[cxn,gy,1.6],[cxn,gy-s*0.55,1.42],[cxn,gy,1.22]], '#ffd34d'); }); });
  [[0,0],[0,hy-11],[0,-hy+11]].forEach(function(sp){ quad(c, tvCircle_(sp[0],sp[1],0.28,10), 'rgba(255,255,255,.92)'); });
  /* 전광 광고판: 8초마다 글이 바뀌고 빛이 흐른다 */
  var L=8, n=0, ph2=Math.floor(t/8)%3, lab=LED[ph2]||String(S.teams[0].name||'').slice(0,8);
  for(var y=-hy-2;y<hy+2;y+=L){ n++; var on=(n+ph2)%2===0; quad(c, [[-hx-5,y,0],[-hx-5,y+L,0],[-hx-5,y+L,1.05],[-hx-5,y,1.05]], on?'#0d1118':S.col[ph2===1?1:0]); quad(c, [[-hx-5,y,0],[-hx-5,y+L,0],[-hx-5,y+L,1.05],[-hx-5,y,1.05]], 'rgba(255,255,255,'+(0.05+0.05*Math.sin(t*1.6+y*0.22)).toFixed(3)+')');
    var mp=tvP_(c,-hx-5,y+L/2,0.52); if(mp && on){ ctx.font='800 '+Math.round(cl(mp.s*0.6,7,16))+'px '+F; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='rgba(255,255,255,.85)'; ctx.fillText(lab, mp.x, mp.y); } }
  [-1,1].forEach(function(s){ var m=0; for(var x=-hx-4;x<hx+4;x+=L){ m++; quad(c, [[x,s*(hy+5),0],[x+L,s*(hy+5),0],[x+L,s*(hy+5),1.05],[x,s*(hy+5),1.05]], ((m+ph2)%2)?'#0d1118':S.col[s>0?1:0]); } }); }
function goals(c, t){ [-1,1].forEach(function(s){ var gy=s*HY, dep=s*2.3, gb=GH*0.72, gp=tvP_(c,0,gy,0), lw=cl((gp?gp.s:6)*0.16, 1.4, 5), N=S.net, age=(N && N.s===s)?t-N.t:-1, amp=(age>=0 && age<2.5)?1.25*cl(N.v/22,0.35,1)*Math.exp(-age*1.7)*Math.cos(age*8.5):0, nx, nz;
    var push=function(x,z){ return amp?s*amp*Math.exp(-((x-N.x)*(x-N.x)+(z-N.z)*(z-N.z)*1.4)/2.4):0; };
    ctx.strokeStyle='rgba(255,255,255,.24)'; ctx.lineWidth=Math.max(0.6,lw*0.22);
    for(nx=-GW;nx<=GW+0.01;nx+=0.61){ var mz=amp?cl(N.z,0.3,gb-0.3):gb*0.5; if(tvLine_(ctx,c,[[nx,gy,GH],[nx,gy+dep,gb],[nx,gy+dep+push(nx,mz),mz],[nx,gy+dep,0]])) ctx.stroke(); }
    for(nz=0.4;nz<gb;nz+=0.5){ var row=[]; for(nx=-GW;nx<=GW+0.01;nx+=GW/5) row.push([nx,gy+dep+push(nx,nz),nz]); if(tvLine_(ctx,c,row)) ctx.stroke(); if(tvLine_(ctx,c,[[-GW,gy,nz*GH/gb],[-GW,gy+dep,nz]])) ctx.stroke(); if(tvLine_(ctx,c,[[GW,gy,nz*GH/gb],[GW,gy+dep,nz]])) ctx.stroke(); }
    ctx.strokeStyle='rgba(255,255,255,.97)'; ctx.lineWidth=lw; if(tvLine_(ctx,c,[[-GW,gy,0],[-GW,gy,GH],[GW,gy,GH],[GW,gy,0]])) ctx.stroke(); }); }

/* ── 카메라: 중계(공을 따라 · 설정한 거리와 높이) · 킥오프 때 멀리서 다가오기 · 골 세리머니 · 리플레이(낮은 대각선) ── */
function camLive(d){ var b=S.ball, c=V.cam, tx=CFG.dbgD?b.x:cl(b.x*0.62,-16,16)+5, ty=CFG.dbgD?b.y:cl(b.y+b.vy*0.25,-HY+22,HY-22), tz=0, dist=CFG.dbgD||CAMD[CFG.camD]||54, el=CAMH[CFG.camH]||0.56, kp=1-Math.exp(-d/0.28), kz=1-Math.exp(-d/0.7);
  if(b.z>3 && !CFG.dbgD) dist+=Math.min(8,(b.z-3)*1.2);      /* 높이 뜬 공은 조금 물러나 잡는다 */
  if(S.cel && S.st==='dead' && S.P[S.cel.i]){ var sc=S.P[S.cel.i]; tx=sc.x-5; ty=sc.y; tz=1.3; dist=31; el=0.34; kz=1-Math.exp(-d/0.45); }
  if(V.scr==='pre'){ tx=4; ty=Math.sin(V.now*0.12)*24; dist=82; el=0.5; }
  if(V.introAt && V.now-V.introAt<2.6){ var u=sm((V.now-V.introAt)/2.6); dist+=46*(1-u); el+=0.3*(1-u); }
  if(c.snap || V.cutN!==S.cutN){ c.x=tx; c.y=ty; c.z=tz; c.d=dist; c.e=el; c.snap=false; V.cutN=S.cutN; }
  else { c.x+=(tx-c.x)*kp; c.y+=(ty-c.y)*kp; c.z+=(tz-c.z)*kz; c.d+=(dist-c.d)*kz; c.e+=(el-c.e)*kz; }
  return tvCam_({tx:c.x, ty:c.y, tz:c.z, dist:c.d, elev:c.e, yaw:-Math.PI/2}, R); }
function camRep(d){ var r=V.rep, b=RV.ball, u=cl((r.tq-r.t0)/(r.t1-r.t0),0,1), tx=cl(b.x*0.75,-13,13)+2, ty=cl(b.y-r.side*3,-HY+5,HY-3), k=1-Math.exp(-d/0.22); if(r.cx==null){ r.cx=tx; r.cy=ty; } r.cx+=(tx-r.cx)*k; r.cy+=(ty-r.cy)*k;
  return tvCam_({tx:r.cx, ty:r.cy, tz:1.3, dist:30-6*u, elev:0.25, yaw:-Math.PI/2+r.side*0.82}, R); }

/* ── 그리기 ── */
function ring(c, p, col, r, w){ if(tvPoly_(ctx, c, tvCircle_(p.x, p.y, r, 20))){ ctx.strokeStyle=col; ctx.lineWidth=w||Math.max(2, R.u*3); ctx.stroke(); } }
function tri(c, p, col, sz, hollow){ var q=tvP_(c, p.x, p.y, 2.05*PS*p.T.sc+0.35); if(!q) return null; var s=sz*R.u; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x-s*0.6, q.y-s); ctx.lineTo(q.x+s*0.6, q.y-s); ctx.closePath();
  if(hollow){ ctx.lineWidth=2; ctx.strokeStyle=col; ctx.stroke(); } else { ctx.fillStyle=col; ctx.fill(); ctx.lineWidth=1.5; ctx.strokeStyle='rgba(0,0,0,.7)'; ctx.stroke(); } return q; }
function draw(d){ var W=R.W, H2=R.H, rep=V.rep, vw=rep?histAt(rep.tq):null, P=rep?vw.P:S.P, b=rep?vw.ball:S.ball, t=rep?rep.tq:(S.t+((V.scr && !V.pause)?V.idle:0)), c=rep?camRep(d):camLive(d), liveNow=!rep, i, p, u=S.P[S.ctrl], play=liveNow && !V.scr && !S.over;
  if(!S.pool) S.pool=[]; var A=P3.A, L=[], dp=[], at={};      /* 자세를 먼저 만든다 — 차는 동작에서는 발이 공에 닿게 몸을 조금 옮겨 그리므로, 발밑 표시도 그 자리에 그린다 */
  for(i=0;i<22;i++){ p=P[i]; if(!p || p.out) continue; pose(p, t, b, liveNow); if(!S.pool[i]) S.pool[i]=new Float32Array(A.nb*12); S.pool[i].set(A.pal); L.push(p); at[i]=(p._ox||p._oy)?p3Off_(p.x, p.y, p.hd, 1, p._ox, p._oy):[p.x,p.y]; dp.push(at[i]); }
  var pt=function(q){ var a=at[q.i]||[q.x,q.y]; return {x:a[0], y:a[1], T:q.T}; };
  ctx.setTransform(R.dpr,0,0,R.dpr,0,0); stadium(c, t, rep?rep.cx:V.cam.x, rep?rep.cy:V.cam.y);
  var mark=play && !S.auto && !(S.st==='dead' && (S.cel || S.endHalf));
  if(mark){
    if(u && !u.out){ var uu=pt(u), hd=u.hd; ring(c, uu, 'rgba(255,211,77,.95)', 0.95); if(tvPoly_(ctx,c,[[uu.x+Math.sin(hd)*1.55,uu.y+Math.cos(hd)*1.55],[uu.x+Math.sin(hd+0.42)*1.08,uu.y+Math.cos(hd+0.42)*1.08],[uu.x+Math.sin(hd-0.42)*1.08,uu.y+Math.cos(hd-0.42)*1.08]])){ ctx.fillStyle='rgba(255,211,77,.95)'; ctx.fill(); } }
    if(S.st==='set' && S.setTm===0 && b.own>=0){ var k=S.P[b.own]; ctx.setLineDash([R.u*9,R.u*7]); if(tvLine_(ctx,c,tvSeg_([k.x+Math.sin(k.hd)*1.5,k.y+Math.cos(k.hd)*1.5],[k.x+Math.sin(k.hd)*13,k.y+Math.cos(k.hd)*13],6))){ ctx.strokeStyle='rgba(255,211,77,.8)'; ctx.lineWidth=Math.max(2,R.u*3); ctx.stroke(); } ctx.setLineDash([]); }      /* 세트피스: 찰 방향 */
    var land=(b.own<0 && b.z>1)?landing():null; if(land){ ring(c, land, 'rgba(255,255,255,.85)', 0.62, 1.6); ring(c, land, 'rgba(255,255,255,.35)', 0.62+0.5*((S.t*1.6)%1), 1); } }
  if(b.z>0.5){ var sh=tvP_(c,b.x,b.y,0); if(sh){ ctx.fillStyle='rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(sh.x,sh.y,sh.s*0.24,sh.s*0.11,0,0,Math.PI*2); ctx.fill(); } }
  goals(c, t);
  var pw2=Math.round(W*R.dpr), ph2=Math.round(H2*R.dpr), cap=Math.sqrt(2400000/(pw2*ph2)); if(cap<1){ pw2=Math.round(pw2*cap); ph2=Math.round(ph2*cap); }
  if(p3Begin_(c, W, H2, pw2, ph2)){ p3Pass_(0.34);
    for(i=0;i<L.length;i++){ p=L[i]; p3DrawBody_(dp[i][0], dp[i][1], p.hd, PS*p.T.sc, S.pool[p.i], p.T.wd); }
    var br=0.11*PS*1.18; p3DrawBall_(b.x, b.y, Math.max(br,b.z), br, 1, 0, 0);
    p3Pass_(0); p3NumTex_(S.numCv); var last='';
    for(i=0;i<L.length;i++){ p=L[i]; var kit=S.kit[p.gk?2+p.tm:p.tm]; if(kit.id!==last){ p3SetKit_(kit); last=kit.id; } p3SetNum_(p.cell); p3SetLook_(p.look); p3DrawBody_(dp[i][0], dp[i][1], p.hd, PS*p.T.sc, S.pool[p.i], p.T.wd); }
    p3SetNum_(-1); p3DrawBall_(b.x, b.y, Math.max(br,b.z), br, b.ax, b.ay, b.spin); p3End_(); ctx.drawImage(P3.cv, 0, 0, W, H2); }
  var vg=ctx.createRadialGradient(W/2,H2*0.52,H2*0.35,W/2,H2*0.52,W*0.78); vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.42)'); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H2);
  if(play){ if(mark && u && !u.out){ var q=tri(c, pt(u), '#FFD34D', 17); if(q && V.now-V.ctrlAt<1.4){ ctx.globalAlpha=cl((1.4-(V.now-V.ctrlAt))/0.3,0,1); var lab=(u.num!=null?u.num+'  ':'')+u.n; ctx.font='800 '+Math.round(14*Math.max(1,R.u*1.3))+'px '+F; ctx.textAlign='center'; ctx.textBaseline='alphabetic'; ctx.lineWidth=3.5; ctx.strokeStyle='rgba(0,0,0,.75)'; ctx.strokeText(lab, q.x, q.y-21*R.u-6); ctx.fillStyle='#fff'; ctx.fillText(lab, q.x, q.y-21*R.u-6); ctx.globalAlpha=1; } }
    if(mark && b.own>=0 && S.P[b.own].tm===1) tri(c, pt(S.P[b.own]), '#FF5B6E', 12);
    if(mark && S.recv!=null && b.own<0 && S.recv!==S.ctrl && !S.P[S.recv].out) tri(c, pt(S.P[S.recv]), 'rgba(255,255,255,.9)', 13, true);
    if(CFG.radar) radar(); } }
function radar(){ var W=R.W, H2=R.H, em=R.em, rw=15.5*em, rh=rw*HX/HY, rx=(W-rw)/2, ry=H2-rh-1.5*em, b=S.ball, px=function(p){ return [rx+(p.y+HY)/(2*HY)*rw, ry+(p.x+HX)/(2*HX)*rh]; }, s=rw/105;
  ctx.fillStyle='rgba(6,26,14,.62)'; ctx.fillRect(rx,ry,rw,rh); ctx.strokeStyle='rgba(255,255,255,.45)'; ctx.lineWidth=1; ctx.strokeRect(rx+0.5,ry+0.5,rw-1,rh-1);
  ctx.beginPath(); ctx.moveTo(rx+rw/2,ry); ctx.lineTo(rx+rw/2,ry+rh); ctx.moveTo(rx+rw/2+9.15*s,ry+rh/2); ctx.arc(rx+rw/2,ry+rh/2,9.15*s,0,Math.PI*2); ctx.stroke();
  ctx.strokeRect(rx+0.5,ry+rh/2-20.16*s,16.5*s,40.32*s); ctx.strokeRect(rx+rw-16.5*s-0.5,ry+rh/2-20.16*s,16.5*s,40.32*s);
  S.P.forEach(function(p){ if(p.out) return; var a=px(p), me=(p.i===S.ctrl && !S.auto); ctx.fillStyle=p.tm?S.col[1]:S.col[0]; ctx.strokeStyle=me?'#FFD34D':'rgba(0,0,0,.65)'; ctx.lineWidth=me?2:1; ctx.beginPath(); ctx.arc(a[0],a[1],(me?0.36:0.27)*em,0,Math.PI*2); ctx.fill(); ctx.stroke(); });
  var ba=px(b); ctx.fillStyle='#fff'; ctx.strokeStyle='rgba(0,0,0,.7)'; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(ba[0],ba[1],0.2*em,0,Math.PI*2); ctx.fill(); ctx.stroke(); }

/* ── HUD (DOM) ── */
var CSS=':host{position:fixed;inset:0;z-index:99999;background:#05070b;overflow:hidden;font-family:'+F+';color:#fff;user-select:none;-webkit-user-select:none;-webkit-font-smoothing:antialiased;line-height:1.3;--g:#FFD34D;--k:#0b0e14;--dp:var(--disp,"Anton","Pretendard",sans-serif)}canvas{display:block;width:100%;height:100%}*{box-sizing:border-box}b{font-weight:800}'
 +'.fp-hud,.fp-scr{position:absolute;inset:0;pointer-events:none}.fp-hud.off .fp-sb,.fp-hud.off .fp-pl,.fp-hud.off .fp-help,.fp-hud.off .fp-set{opacity:0}.fp-sb,.fp-pl,.fp-help{transition:opacity .25s}'
 +'.fp-sb{position:absolute;left:2.2em;top:1.7em;display:flex;align-items:stretch;height:2.9em;filter:drop-shadow(0 .4em .9em rgba(0,0,0,.5))}.fp-sb>div{display:flex;align-items:center}'
 +'.fp-sb .tm{background:var(--k);gap:.55em;font-weight:800;font-size:1.05em;max-width:12em}.fp-sb .tm i{flex:0 0 auto;width:.42em;height:1.45em;background:var(--c)}.fp-sb .tm span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fp-sb .tm u{flex:0 0 auto;width:.36em;height:.56em;background:#E5383B;text-decoration:none;margin-left:-.25em}'
 +'.fp-sb .tm.h{clip-path:polygon(.8em 0,100% 0,100% 100%,0 100%);padding:0 .9em 0 1.5em}.fp-sb .tm.a{flex-direction:row-reverse;clip-path:polygon(0 0,100% 0,calc(100% - .8em) 100%,0 100%);padding:0 1.5em 0 .9em}'
 +'.fp-sb .sc{background:var(--g);color:var(--k);font-family:var(--dp);font-size:1.8em;padding:0 .55em;gap:.26em;line-height:1}.fp-sb .sc em{font-style:normal;opacity:.5;font-size:.7em}'
 +'.fp-sb .ck{background:rgba(11,14,20,.84);margin-left:.45em;padding:0 1.1em;gap:.65em;clip-path:polygon(.7em 0,100% 0,calc(100% - .7em) 100%,0 100%)}.fp-sb .ck b{font-size:.74em;color:var(--g);font-weight:800;letter-spacing:.08em}.fp-sb .ck span{font-family:var(--dp);font-size:1.3em;letter-spacing:.05em;min-width:3em;text-align:center}'
 +'.fp-pl{position:absolute;bottom:1.7em;width:19em}.fp-pl.h{left:2.2em}.fp-pl.a{right:2.2em;width:15em}'
 +'.fp-pl .row{display:flex;align-items:center;gap:.55em;background:linear-gradient(90deg,rgba(9,12,18,.94),rgba(9,12,18,.62));padding:.42em .85em;border-left:.3em solid var(--c);height:2.5em}.fp-pl.a .row{flex-direction:row-reverse;border-left:0;border-right:.3em solid var(--c);background:linear-gradient(270deg,rgba(9,12,18,.94),rgba(9,12,18,.62));height:2.1em}'
 +'.fp-pl .num{font-family:var(--dp);font-size:1.55em;line-height:1;min-width:1.1em;color:var(--g)}.fp-pl.a .num{font-size:1.2em;color:#fff}.fp-pl .pos{font-size:.66em;font-weight:800;background:rgba(255,255,255,.15);padding:.2em .45em;border-radius:.2em;letter-spacing:.04em}'
 +'.fp-pl .nm{font-weight:800;font-size:1.08em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}.fp-pl.a .nm{text-align:right;font-size:.95em}.fp-pl .yc{flex:0 0 auto;width:.55em;height:.8em;background:var(--g);border-radius:.08em;display:none}'
 +'.fp-bar{height:.34em;background:rgba(255,255,255,.16);margin-top:.2em;position:relative;overflow:hidden}.fp-bar i{position:absolute;left:0;top:0;bottom:0;width:0;background:#3FD08A}.fp-bar.pw{height:.66em;margin-top:.24em;background:rgba(9,12,18,.8);outline:1px solid rgba(255,255,255,.22)}.fp-bar.pw i{background:linear-gradient(90deg,#FFD34D,#FF9F1C)}.fp-bar.pw i.hot{background:linear-gradient(90deg,#FF9F1C,#E5383B)}.fp-bar.pw em{position:absolute;right:0;top:0;bottom:0;width:15%;background:rgba(229,56,59,.4);display:none}'
 +'.fp-pl .kx{font-size:.74em;font-weight:800;color:#E8EAEE;margin-top:.34em;height:1.2em;letter-spacing:.02em;text-shadow:0 1px 3px #000}'
 +'.fp-help{position:absolute;right:2.2em;top:1.7em;background:rgba(9,12,18,.8);padding:.65em .95em .7em;font-size:.78em;line-height:1.8;border-top:.2em solid var(--g)}.fp-help b{display:inline-block;min-width:1.5em;padding:0 .38em;margin-right:.35em;background:rgba(255,255,255,.14);border-radius:.25em;text-align:center;font-weight:800;color:var(--g);line-height:1.45}.fp-help s{text-decoration:none;color:#8a92a0}.fp-help div{white-space:nowrap}'
 +'.fp-ban{position:absolute;left:0;right:0;top:23%;display:flex;justify-content:center;opacity:0;transform:translateY(.8em);transition:opacity .22s,transform .22s}.fp-ban.on{opacity:1;transform:none}'
 +'.fp-ban .bx{display:flex;align-items:center;gap:1em;background:rgba(9,12,18,.92);padding:.7em 2em;clip-path:polygon(1em 0,100% 0,calc(100% - 1em) 100%,0 100%);border-bottom:.24em solid var(--c,var(--g))}.fp-ban .t{font-weight:900;font-size:1.7em}.fp-ban .s{font-size:.95em;color:#C9CED6;font-weight:700}'
 +'.fp-ban .cd{flex:0 0 auto;width:1.3em;height:1.8em;border-radius:.14em;background:var(--g);transform:rotate(8deg);box-shadow:0 .2em .6em rgba(0,0,0,.45)}.fp-ban .cd.r{background:#E5383B}.fp-ban .fl{flex:0 0 auto;width:1.5em;height:1.5em;background:conic-gradient(#FFD34D 0 25%,#E5383B 0 50%,#FFD34D 0 75%,#E5383B 0)}'
 +'.fp-ban .ar{font-family:var(--dp);font-size:1.4em}.fp-ban .ar.i{color:#3FD08A}.fp-ban .ar.o{color:#ff5b6e}'
 +'.fp-ban.goal{top:17%}.fp-ban.goal .bx{padding:0;gap:0;background:none;border:0;clip-path:polygon(1.7em 0,100% 0,calc(100% - 1.7em) 100%,0 100%);align-items:stretch}.fp-ban.goal .g1{background:var(--c);color:var(--ct);font-family:var(--dp);font-size:4.2em;line-height:1;padding:.2em .55em .14em .8em;letter-spacing:.05em}.fp-ban.goal .g2{background:var(--k);padding:0 1.6em;display:flex;flex-direction:column;justify-content:center}.fp-ban.goal .g2 b{font-size:1.65em;font-weight:900;white-space:nowrap}.fp-ban.goal .g2 span{color:#C9CED6;font-weight:700;font-size:.95em}.fp-ban.goal .g3{background:var(--g);color:var(--k);font-family:var(--dp);font-size:2.7em;padding:0 1em 0 .55em;display:flex;align-items:center;white-space:nowrap}'
 +'.fp-pill{position:absolute;left:50%;top:5.6em;transform:translateX(-50%);background:rgba(9,12,18,.88);padding:.42em 1.3em;font-weight:800;font-size:.98em;border-radius:2em;opacity:0;transition:opacity .2s;white-space:nowrap;border:1px solid rgba(255,255,255,.14)}.fp-pill.on{opacity:1}'
 +'.fp-big{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:opacity .4s;background:radial-gradient(60% 36% at 50% 50%,rgba(5,7,11,.78),rgba(5,7,11,0))}.fp-big.on{opacity:1}.fp-big b{font-size:3.6em;font-weight:900;letter-spacing:.08em}.fp-big span{margin-top:.5em;color:var(--g);font-weight:800;letter-spacing:.32em;font-size:.92em}'
 +'.fp-set{position:absolute;left:50%;bottom:10.5em;transform:translateX(-50%);background:rgba(9,12,18,.9);padding:.55em 1.3em;font-weight:700;font-size:.95em;display:none;border-left:.26em solid var(--g);white-space:nowrap}.fp-set b{color:var(--g);margin:0 .15em}.fp-set em{font-style:normal;font-family:var(--dp);margin-left:.8em;color:var(--g);font-size:1.15em}'
 +'.fp-rep{position:absolute;left:2.2em;top:9.5%;display:none;align-items:center;gap:.55em;font-family:var(--dp);font-size:1.7em;letter-spacing:.14em;text-shadow:0 2px 8px #000}.fp-rep i{width:.5em;height:.5em;border-radius:50%;background:#E5383B;animation:fpBl 1s steps(2) infinite}.fp-rep small{font-family:'+F+';font-size:.42em;letter-spacing:.02em;color:#C9CED6;font-weight:700;margin-left:1em}'
 +'.fp-lb{position:absolute;left:0;right:0;height:0;background:#000;transition:height .3s}.fp-lb.t{top:0}.fp-lb.b{bottom:0}.rep .fp-lb{height:7.5%}.rep .fp-rep{display:flex}.rep .fp-sb,.rep .fp-pl,.rep .fp-help,.rep .fp-set,.rep .fp-pill{display:none}'
 +'.fp-fade{position:absolute;inset:0;background:#000;opacity:0}@keyframes fpBl{50%{opacity:.25}}@keyframes fpPu{50%{filter:brightness(1.18)}}'
 /* 화면들 */
 +'.fp-scr{display:none;pointer-events:auto;font-size:1.12em}.fp-scr.on{display:flex;flex-direction:column}.fp-scr.dim{background:linear-gradient(180deg,rgba(5,7,11,.93),rgba(5,7,11,.7) 45%,rgba(5,7,11,.94))}.fp-scr.dk{background:rgba(3,5,9,.74)}'
 +'.pre-top{display:flex;justify-content:space-between;align-items:center;padding:1.5em 2.4em 0}.pre-top h1{font-family:var(--dp);font-size:1.7em;letter-spacing:.16em;margin:0;font-weight:400}.pre-top h1 b{color:var(--g);font-weight:400}.chips{display:flex;gap:.5em}.chips span{background:rgba(255,255,255,.1);padding:.32em .9em;border-radius:2em;font-size:.78em;font-weight:700}'
 +'.pre-mid{flex:1;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:1.6em;padding:0 2.4em;min-height:0}.pre-tm{display:flex;flex-direction:column;min-width:0}.pre-tm.a{align-items:flex-end;text-align:right}'
 +'.pre-cr{width:4.6em;height:5.2em;background:var(--c);clip-path:polygon(0 0,100% 0,100% 68%,50% 100%,0 68%);display:flex;align-items:center;justify-content:center;padding-bottom:.6em}.pre-cr b{font-size:2.3em;color:var(--ct);font-weight:900}'
 +'.pre-tm h2{font-size:2em;font-weight:900;margin:.35em 0 0;line-height:1.15;max-width:100%;word-break:keep-all}.pre-tm .fm{color:var(--g);font-weight:800;font-size:.86em;letter-spacing:.08em;margin-top:.2em}'
 +'.pre-tm .ov{display:flex;gap:1.3em;margin-top:.8em}.pre-tm .ov b{display:block;font-family:var(--dp);font-size:1.9em;line-height:1.1;font-weight:400}.pre-tm .ov div:first-child b{color:var(--g);font-size:2.5em}.pre-tm .ov i{font-style:normal;font-size:.66em;color:#9FA6B2;font-weight:800;letter-spacing:.08em}.pre-tm .ov div{display:flex;flex-direction:column;justify-content:flex-end}'
 +'.pre-tm .key{font-size:.78em;color:#C9CED6;margin-top:.9em;line-height:1.7}.pre-tm .key b{color:#fff}'
 +'.pre-pitch{position:relative;width:44em;aspect-ratio:105/68;background:repeating-linear-gradient(90deg,#1b5a17 0 7.142%,#216819 7.142% 14.285%);outline:.14em solid rgba(255,255,255,.8);box-shadow:0 1.4em 3.4em rgba(0,0,0,.6)}.pre-pitch .ln{position:absolute;border:.12em solid rgba(255,255,255,.7)}'
 +'.dot{position:absolute;transform:translate(-50%,-42%);text-align:center;width:6.2em}.dot i{display:block;margin:0 auto;width:1.85em;height:1.85em;line-height:1.72em;border-radius:50%;background:var(--c);color:var(--ct);font-family:var(--dp);font-style:normal;font-size:.9em;border:.12em solid rgba(255,255,255,.9);box-shadow:0 .2em .5em rgba(0,0,0,.5)}.dot span{display:block;font-size:.64em;font-weight:800;margin-top:.14em;text-shadow:0 1px 3px #000,0 0 6px rgba(0,0,0,.8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
 +'.pre-vs{position:absolute;left:50%;top:-1.9em;transform:translateX(-50%);font-family:var(--dp);font-size:1.5em;letter-spacing:.2em;color:var(--g)}'
 +'.pre-bot{display:flex;justify-content:space-between;align-items:flex-end;padding:0 2.4em 1.6em;gap:2em}.pre-keys{display:grid;grid-template-columns:repeat(3,auto);gap:.3em 1.8em;font-size:.76em;color:#C9CED6}.pre-keys b{display:inline-block;min-width:1.5em;padding:0 .38em;margin-right:.4em;background:rgba(255,255,255,.14);border-radius:.25em;text-align:center;color:var(--g)}'
 +'.pre-go{text-align:right}.pre-go div{display:inline-block;background:var(--g);color:var(--k);font-weight:900;font-size:1.2em;padding:.7em 2.2em;clip-path:polygon(.8em 0,100% 0,calc(100% - .8em) 100%,0 100%);animation:fpPu 1.4s ease-in-out infinite}.pre-go p{margin:.6em 0 0;font-size:.72em;color:#9FA6B2}'
 +'.st-wrap{margin:auto;width:50em;max-width:92%;background:rgba(9,12,18,.93);border-top:.3em solid var(--g);padding:1.4em 2.2em 1.3em;box-shadow:0 2em 5em rgba(0,0,0,.6)}.st-tag{text-align:center;color:var(--g);font-weight:800;letter-spacing:.34em;font-size:.78em;margin-bottom:.7em}'
 +'.st-hd{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:1.4em}.st-hd .n{font-size:1.4em;font-weight:900;display:flex;align-items:center;gap:.5em;min-width:0}.st-hd .n span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.st-hd .n.a{flex-direction:row-reverse}.st-hd .n i{flex:0 0 auto;width:.36em;height:1.4em;background:var(--c)}.st-hd .s{font-family:var(--dp);font-size:3.6em;line-height:1;letter-spacing:.06em}.st-res{text-align:center;font-weight:900;font-size:1.05em;margin-top:.2em}'
 +'.st-sc{display:grid;grid-template-columns:1fr 1fr;gap:6em;font-size:.8em;color:#C9CED6;margin:.5em 0 .8em;min-height:1.3em}.st-sc div:last-child{text-align:right}'
 +'.st-row{display:grid;grid-template-columns:3em 1fr 8.5em 1fr 3em;align-items:center;gap:.7em;padding:.3em 0;font-weight:700}.st-row .l{text-align:center;color:#9FA6B2;font-size:.8em}.st-row .v{font-family:var(--dp);font-size:1.2em}.st-row .v.r{text-align:right}.st-row .b{height:.4em;background:rgba(255,255,255,.1);position:relative}.st-row .b i{position:absolute;top:0;bottom:0;background:var(--c)}.st-row .b.h i{right:0}.st-row .b.a i{left:0}'
 +'.st-mom{margin-top:.9em;padding-top:.8em;border-top:1px solid rgba(255,255,255,.12);display:flex;align-items:center;gap:.9em;font-weight:800}.st-mom em{font-style:normal;font-size:.7em;letter-spacing:.14em;color:var(--k);background:var(--g);padding:.25em .7em}.st-mom span{color:#9FA6B2;font-weight:700;font-size:.86em}.st-mom b{font-family:var(--dp);font-size:1.4em;color:var(--g);margin-left:auto;font-weight:400}'
 +'.st-go{text-align:center;margin-top:1.1em;font-weight:800;font-size:.95em}.st-go b{color:var(--g)}.st-go small{display:block;color:#8a92a0;font-weight:600;margin-top:.3em}'
 +'.pz{margin:auto;display:grid;grid-template-columns:14.5em 1fr;width:56em;max-width:94%;height:31em;max-height:90%;background:rgba(9,12,18,.96);box-shadow:0 2em 5em rgba(0,0,0,.65);border-top:.3em solid var(--g)}.pz-l{background:rgba(255,255,255,.04);padding:1.4em 0 1.2em;display:flex;flex-direction:column}.pz-l h3{font-family:var(--dp);font-weight:400;letter-spacing:.16em;font-size:1.25em;margin:0 0 .9em;padding:0 1.3em;color:var(--g)}'
 +'.pz-l div{padding:.72em 1.3em;font-weight:800;color:#9FA6B2;border-left:.3em solid transparent}.pz-l div.on{color:#fff;background:rgba(255,211,77,.13);border-left-color:var(--g)}.pz-l p{margin:auto 0 0;padding:0 1.3em;font-size:.7em;color:#7a8291;line-height:1.7}'
 +'.pz-r{padding:1.4em 1.6em 1.1em;overflow:hidden;display:flex;flex-direction:column;min-width:0}.pz-r h4{margin:0 0 .7em;font-size:1.1em;font-weight:900}.pz-r h4 small{font-weight:700;color:var(--g);font-size:.8em;margin-left:.6em}.pz-r>p{color:#C9CED6;font-size:.86em;line-height:1.7;margin:0}'
 +'.pz-cols{display:grid;grid-template-columns:1fr 1fr;gap:1em;flex:1;min-height:0}.pz-cols h5{margin:0 0 .4em;font-size:.72em;color:#9FA6B2;letter-spacing:.06em}'
 +'.pz-li{display:flex;align-items:center;gap:.55em;padding:.3em .6em;font-size:.84em;font-weight:700;background:rgba(255,255,255,.04);margin-bottom:.2em;border:1px solid transparent}.pz-li.on{border-color:var(--g);background:rgba(255,211,77,.15)}.pz-li.pk{background:rgba(255,211,77,.3)}.pz-li .p{flex:0 0 2.3em;color:#9FA6B2;font-size:.82em}.pz-li .n{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pz-li .c{flex:0 0 auto;width:.5em;height:.72em;background:var(--g)}.pz-li .st{flex:0 0 4.2em;height:.36em;background:rgba(255,255,255,.12);position:relative}.pz-li .st i{position:absolute;left:0;top:0;bottom:0}.pz-li .o{flex:0 0 1.9em;font-family:var(--dp);color:var(--g);text-align:right}'
 +'.pz-opt{display:flex;align-items:center;justify-content:space-between;padding:.66em .9em;background:rgba(255,255,255,.04);margin-bottom:.32em;font-weight:700;border:1px solid transparent;font-size:.92em}.pz-opt.on{border-color:var(--g);background:rgba(255,211,77,.1)}.pz-opt span b{color:var(--g);margin:0 .8em;display:inline-block;min-width:3.6em;text-align:center}.pz-opt span{color:#8a92a0}'
 +'.pz-keys{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:.34em .8em;font-size:.76em;align-content:start;color:#D5D9E0}.pz-keys b{background:rgba(255,255,255,.12);padding:.08em .5em;border-radius:.25em;color:var(--g);text-align:center;white-space:nowrap}'
 +'.pz-msg{color:#FF8A8A;font-size:.8em;min-height:1.3em;margin-top:.3em;font-weight:700}.pz-ft{margin-top:auto;padding-top:.6em;font-size:.72em;color:#8a92a0}';
function el(cls, html, par){ var e=document.createElement('div'); e.className=cls; if(html!=null) e.innerHTML=html; (par||sh).appendChild(e); return e; }
function setT(e, v){ v=String(v); if(e._v!==v){ e._v=v; e.textContent=v; } }
function setH(e, v){ if(e._v!==v){ e._v=v; e.innerHTML=v; } }
function hudBuild(){ var st=document.createElement('style'); st.textContent=CSS; sh.insertBefore(st, sh.firstChild);
  E.hud=el('fp-hud off'); var h=E.hud;
  E.sb=el('fp-sb', '<div class="tm h" style="--c:var(--hc)"><i></i><span data-k="n0"></span><span data-k="r0" style="display:flex;gap:.5em;overflow:visible"></span></div><div class="sc"><b data-k="s0">0</b><em>:</em><b data-k="s1">0</b></div><div class="tm a" style="--c:var(--ac)"><i></i><span data-k="n1"></span><span data-k="r1" style="display:flex;gap:.5em;overflow:visible"></span></div><div class="ck"><b data-k="half">전반</b><span data-k="clock">00:00</span></div>', h);
  E.pl=el('fp-pl h', '<div class="row" style="--c:var(--hc)"><span class="num" data-k="num"></span><span class="pos" data-k="pos"></span><span class="nm" data-k="nm"></span><i class="yc" data-k="yc"></i></div><div class="fp-bar"><i data-k="sta"></i></div><div class="fp-bar pw"><i data-k="pw"></i><em data-k="hot"></em></div><div class="kx" data-k="kx"></div>', h);
  E.op=el('fp-pl a', '<div class="row" style="--c:var(--ac)"><span class="num" data-k="onum"></span><span class="pos" data-k="opos"></span><span class="nm" data-k="onm"></span></div>', h);
  E.help=el('fp-help', '', h); E.pill=el('fp-pill', '', h); E.ban=el('fp-ban', '', h); E.big=el('fp-big', '', h); E.set=el('fp-set', '', h);
  E.rep=el('fp-rep', '<i></i>REPLAY<small>Enter 건너뛰기</small>', h); el('fp-lb t', '', h); el('fp-lb b', '', h); E.fade=el('fp-fade', '', h); E.scr=el('fp-scr');
  var q=h.querySelectorAll('[data-k]'), i; for(i=0;i<q.length;i++) E[q[i].getAttribute('data-k')]=q[i]; }
function hudTeam(){ root.style.setProperty('--hc', S.col[0]); root.style.setProperty('--ac', S.col[1]); root.style.setProperty('--hct', S.numCol[0]); root.style.setProperty('--act', S.numCol[1]);
  setT(E.n0, S.teams[0].name||'HOME'); setT(E.n1, S.teams[1].name||'AWAY');
  setH(E.help, [['이동','<b>'+kn('up')+'</b><b>'+kn('down')+'</b><b>'+kn('left')+'</b><b>'+kn('right')+'</b>'],['달리기','<b>'+kn('sprint')+'</b>'],['패스 / 선수 전환','<b>'+kn('pass')+'</b>'],['스루패스 / 골키퍼','<b>'+kn('thru')+'</b>'],['크로스 / 슬라이딩','<b>'+kn('lob')+'</b>'],['슛 / 태클','<b>'+kn('shoot')+'</b>'],['개인기 · 천천히','<b>'+kn('skill')+'</b><b>'+kn('slow')+'</b>'],['보조 · 정교하게','<b>'+kn('call')+'</b><b>'+kn('fin')+'</b>']].map(function(r){ return '<div>'+r[1]+r[0]+'</div>'; }).join('')+'<div><s>Esc 메뉴 · F1 숨기기</s></div>'); }
var CH={pass:'패스', thru:'스루패스', lob:'롱패스 · 크로스', shoot:'슛'}, SETN={ti:'스로인', ck:'코너킥', fk:'프리킥', of:'프리킥', gk:'골킥', pk:'페널티킥'};
function hudSync(){ var u=S.P[S.ctrl], b=S.ball, ch=S.charge, bf=S.buf, m=ch||bf, mm=Math.floor(S.clock), ss=Math.floor((S.clock-mm)*60), now=V.now, hide=!!V.scr || S.over, i;
  var hc='fp-hud'+(hide?' off':'')+(V.rep?' rep':''); if(E.hud._c!==hc){ E.hud._c=hc; E.hud.className=hc; }
  setT(E.clock, (mm<10?'0':'')+mm+':'+(ss<10?'0':'')+ss); setT(E.half, S.half===1?'전반':'후반'); setT(E.s0, S.score[0]); setT(E.s1, S.score[1]);
  for(i=0;i<2;i++){ var rc=S.stats.rc[i], hh=''; while(rc-->0) hh+='<u></u>'; setH(E['r'+i], hh); }
  E.pl.style.display=S.auto?'none':''; E.help.style.display=(CFG.help && !S.auto)?'':'none';
  if(u && !S.auto){ setT(E.num, u.num==null?'':u.num); setT(E.pos, u.pos); setT(E.nm, u.n); E.yc.style.display=u.yc?'block':'none'; E.sta.style.width=Math.round(u.sta)+'%'; E.sta.style.background=staCol(u.sta);
    var pw=m?(ch?cl((S.t-ch.t)/0.9,0,1):bf.pw):0, shot=m && m.k==='shoot'; var pc=(shot && pw>0.85)?'hot':''; E.pw.style.width=Math.round(pw*100)+'%'; if(E.pw._c!==pc){ E.pw._c=pc; E.pw.className=pc; } E.hot.style.display=shot?'block':'none';
    setT(E.kx, m?(CH[m.k]+(m.fin?(shot?' · 감아차기':(m.k==='pass'?' · 인사이드':'')):'')+(m.call?(shot?' · 칩슛':(m.k==='lob'?' · 얼리 크로스':(m.k==='thru'?' · 로빙 스루':' · 2대1'))):'')+(ch?'':'  ▶ 논스톱')+'   '+Math.round(pw*100)+'%'):(u.sta<8?'체력이 바닥났습니다 — 교체를 생각하세요':''));
    if(V.ctrl!==u.i){ V.ctrl=u.i; V.ctrlAt=now; } }
  var o=(b.own>=0 && S.P[b.own].tm===1)?S.P[b.own]:nearest(S.P.filter(function(p){ return p.tm===1 && !p.out && !p.gk; }), b.x, b.y); if(o){ setT(E.onum, o.num==null?'':o.num); setT(E.opos, o.pos); setT(E.onm, o.n); }
  var set=(S.st==='set' && S.setTm===0 && !S.auto && !hide); E.set.style.display=set?'block':'none';
  if(set) setH(E.set, (SETN[S.setType]||'세트피스')+' — 방향키로 방향 · <b>'+kn('pass')+'</b>패스 <b>'+kn('lob')+'</b>크로스 <b>'+kn('shoot')+'</b>슛<em>'+Math.max(0,Math.ceil(S.stT))+'</em>');
  if(V.ban && now>V.ban){ V.ban=null; E.ban.classList.remove('on'); } if(V.pill && now>V.pill){ V.pill=null; E.pill.classList.remove('on'); } if(V.big && now>V.big){ V.big=null; E.big.classList.remove('on'); }
  var fo=V.fade.toFixed(2); if(E.fade._o!==fo){ E.fade._o=fo; E.fade.style.opacity=fo; } }
function ban(cls, html, dur, col, ct){ E.ban.className='fp-ban '+cls; E.ban.style.setProperty('--c', col||'#FFD34D'); E.ban.style.setProperty('--ct', ct||'#0b0e14'); E.ban.innerHTML='<div class="bx">'+html+'</div>'; void E.ban.offsetWidth; E.ban.classList.add('on'); V.ban=V.now+dur; }
function pill(t, dur){ E.pill.textContent=t; E.pill.classList.add('on'); V.pill=V.now+(dur||1.2); }
function big(t, sub, dur){ E.big.innerHTML='<b>'+esc(t)+'</b>'+(sub?'<span>'+esc(sub)+'</span>':''); E.big.classList.add('on'); V.big=V.now+(dur||1.8); }
/* 경기에서 생긴 일 → 배너 */
function onEvent(ev){ if(!ev) return; var d=ev.d||{}, k=ev.k;
  if(k==='goal') ban('goal', '<div class="g1">GOAL</div><div class="g2"><b>'+(d.num!==''&&d.num!=null?esc(d.num)+'  ':'')+esc(d.n)+'</b><span>'+esc(S.teams[d.tm].name)+' · '+d.m+'′</span></div><div class="g3">'+S.score[0]+' - '+S.score[1]+'</div>', 3.0, S.col[d.tm], S.numCol[d.tm]);
  else if(k==='card') ban('', '<i class="cd'+(d.card==='y'?'':' r')+'"></i><div><div class="t">'+(d.card==='r'?'퇴장':(d.card==='y2'?'경고 누적 · 퇴장':'경고'))+'</div><div class="s">'+esc(d.num!=null?d.num+'  ':'')+esc(d.n)+' · '+esc(S.teams[d.tm].name)+(d.pk?' — 페널티킥':'')+'</div></div>', 2.3, d.card==='y'?'#FFD34D':'#E5383B');
  else if(k==='off') ban('', '<i class="fl"></i><div class="t">오프사이드</div>', 1.4);
  else if(k==='foul'){ if(d.pk) ban('', '<div class="t">페널티킥</div>', 1.6, '#E5383B'); else pill('반칙 — 프리킥', 1.5); }
  else if(k==='sub') ban('', '<div><div class="s">'+esc(S.teams[d.tm].name)+' 선수 교체</div><div class="t" style="font-size:1.25em"><span class="ar i">▲</span> '+esc(d.inn)+'&nbsp;&nbsp;<span class="ar o">▼</span> '+esc(d.out)+'</div></div>', 2.2, S.col[d.tm]);
  else if(k==='half') big(ev.m, S.teams[0].name+'  '+S.score[0]+' - '+S.score[1]+'  '+S.teams[1].name, 1.9);
  else pill(ev.m, ev.m==='선방!'||ev.m==='골대!'?1.4:1.1); }

/* ── 경기 전 화면: 두 팀 · 포메이션 · 라인업 ── */
function grp(pos){ return pos==='GK'?0:(/B$/.test(pos)?1:(/M$/.test(pos)?2:3)); }
function teamInfo(tm){ var P=S.P.filter(function(p){ return p.tm===tm; }), n=[0,0,0,0], s=[0,0,0,0], all=0; P.forEach(function(p){ var g=grp(p.pos); n[g]++; s[g]+=p.ov; all+=p.ov; });
  var top=P.filter(function(p){ return !p.gk; }).sort(function(a,b){ return b.ov-a.ov; }).slice(0,3).map(function(p){ return p.n; });
  return {P:P, form:n[1]+'-'+n[2]+'-'+n[3], ov:Math.round(all/Math.max(1,P.length)), att:n[3]?Math.round(s[3]/n[3]):0, mid:n[2]?Math.round(s[2]/n[2]):0, def:Math.round((s[1]+s[0])/Math.max(1,n[1]+n[0])), top:top}; }
function showPre(){ var o=S.opt||{}, T=[teamInfo(0), teamInfo(1)], side=function(tm){ var t=T[tm], nm=S.teams[tm].name||'';
    return '<div class="pre-tm '+(tm?'a':'h')+'" style="--c:'+S.col[tm]+';--ct:'+S.numCol[tm]+'"><div class="pre-cr"><b>'+esc(nm.replace(/^FC\s*/i,'').charAt(0)||'F')+'</b></div><h2>'+esc(nm)+'</h2><div class="fm">'+(tm?'AI':'내 구단')+' · '+t.form+'</div><div class="ov"><div><i>전체</i><b>'+t.ov+'</b></div><div><i>공격</i><b>'+t.att+'</b></div><div><i>미드</i><b>'+t.mid+'</b></div><div><i>수비</i><b>'+t.def+'</b></div></div><div class="key">주요 선수<br><b>'+t.top.map(esc).join(' · ')+'</b></div></div>'; },
    dots=S.P.map(function(p){ var dr=p.tm?-1:1, yy=dr*((p.hy*dr+49)*0.66-49); return '<div class="dot" style="left:'+((yy+HY)/(2*HY)*100*0.94+3).toFixed(1)+'%;top:'+((p.hx+HX)/(2*HX)*100*0.86+7).toFixed(1)+'%;--c:'+(p.gk?(p.tm?'#3FBF7F':'#F2A81C'):S.col[p.tm])+';--ct:'+(p.gk?'#101216':S.numCol[p.tm])+'"><i>'+(p.num==null?'':esc(p.num))+'</i><span>'+esc(p.n)+'</span></div>'; }).join(''),
    keys=[[kn('pass'),'패스'],[kn('shoot'),'슛 (누르고 있으면 세게)'],[kn('sprint'),'달리기'],[kn('thru'),'스루패스'],[kn('lob'),'롱패스 · 크로스'],[kn('skill')+' / '+kn('slow'),'개인기'],[kn('fin')+'+'+kn('shoot'),'감아차기'],[kn('call')+'+'+kn('lob'),'얼리 크로스'],['Esc','메뉴 · 교체']];
  E.scr.className='fp-scr dim on'; E.scr.innerHTML='<div class="pre-top"><h1>EVENT <b>MATCH</b></h1><div class="chips"><span>친선 경기</span><span>전 · 후반 '+(o.half||3)+'분</span><span>난이도 '+(['쉬움','보통','어려움'][S.diff]||'보통')+'</span></div></div>'
    +'<div class="pre-mid">'+side(0)+'<div class="pre-pitch"><div class="pre-vs">VS</div><div class="ln" style="left:50%;top:0;bottom:0;border-width:0 0 0 .12em"></div><div class="ln" style="left:50%;top:50%;width:17.4%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%"></div><div class="ln" style="left:0;top:20.4%;width:15.7%;height:59.2%;border-left:0"></div><div class="ln" style="right:0;top:20.4%;width:15.7%;height:59.2%;border-right:0"></div>'+dots+'</div>'+side(1)+'</div>'
    +'<div class="pre-bot"><div class="pre-keys">'+keys.map(function(k){ return '<div><b>'+esc(k[0])+'</b>'+k[1]+'</div>'; }).join('')+'</div><div class="pre-go"><div>ENTER &nbsp;경기 시작</div><p>Esc 나가기 · 리그 순위와 기록에는 영향이 없는 이벤트 경기입니다</p></div></div>';
  V.scr='pre'; V.cam.snap=true; }
function go(){ if(V.scr!=='pre') return; auInit(); auWhistle(1); V.scr=null; E.scr.className='fp-scr'; E.scr.innerHTML=''; V.fade=1; V.cam.snap=true; V.introAt=V.now; S.stT=2.6; big('KICK OFF', S.teams[0].name+'  vs  '+S.teams[1].name, 2.2); K={}; KP={}; KR={}; }

/* ── 하프타임 · 경기 종료 통계 ── */
function showStats(kind){ var T=S.stats, ps=Math.round(S.possT[0]/Math.max(1,S.possT[0]+S.possT[1])*100), pa=function(i){ return T.pa[i]?Math.round(T.pc[i]/T.pa[i]*100):0; },
    rows=[['점유율', ps, 100-ps, '%'], ['슈팅', S.shots[0], S.shots[1]], ['유효 슈팅', S.on[0], S.on[1]], ['패스 성공률', pa(0), pa(1), '%'], ['태클 성공', T.tk[0], T.tk[1]], ['코너킥', T.ck[0], T.ck[1]], ['오프사이드', T.off[0], T.off[1]], ['반칙', T.fouls[0], T.fouls[1]], ['경고 · 퇴장', T.yc[0]+T.rc[0], T.yc[1]+T.rc[1]]],
    sc=function(tm){ return T.sc.filter(function(s){ return s.tm===tm; }).map(function(s){ return esc(s.n)+' '+s.m+'′'; }).join(' · '); }, ft=kind==='ft', r=S.score[0]>S.score[1]?'승리':(S.score[0]<S.score[1]?'패배':'무승부'), mm=ft?mom():null;
  E.scr.className='fp-scr dk on'; E.scr.innerHTML='<div class="st-wrap"><div class="st-tag">'+(ft?'FULL TIME':'HALF TIME')+'</div><div class="st-hd"><div class="n h" style="--c:'+S.col[0]+'"><i></i><span>'+esc(S.teams[0].name)+'</span></div><div class="s">'+S.score[0]+' - '+S.score[1]+'</div><div class="n a" style="--c:'+S.col[1]+'"><i></i><span>'+esc(S.teams[1].name)+'</span></div></div>'
    +(ft?'<div class="st-res" style="color:'+(r==='승리'?'#FFD34D':(r==='패배'?'#ff8a8a':'#C9CED6'))+'">'+r+'</div>':'')+'<div class="st-sc"><div>'+sc(0)+'</div><div>'+sc(1)+'</div></div>'
    +rows.map(function(w){ var a=+w[1]||0, b=+w[2]||0, mx=Math.max(1,a+b); return '<div class="st-row"><span class="v">'+a+(w[3]||'')+'</span><span class="b h" style="--c:'+S.col[0]+'"><i style="width:'+Math.round(a/mx*100)+'%"></i></span><span class="l">'+w[0]+'</span><span class="b a" style="--c:'+S.col[1]+'"><i style="width:'+Math.round(b/mx*100)+'%"></i></span><span class="v r">'+b+(w[3]||'')+'</span></div>'; }).join('')
    +(mm?'<div class="st-mom"><em>MAN OF THE MATCH</em>'+esc((mm.num!=null?mm.num+'  ':'')+mm.n)+'<span>'+esc(S.teams[mm.tm].name)+' · '+esc(mm.pos)+(mm.g?' · '+mm.g+'골':'')+'</span><b>'+mm.r.toFixed(1)+'</b></div>':'')
    +'<div class="st-go">'+(ft?'<b>ENTER</b> 돌아가기':'<b>ENTER</b> 후반 시작<small>Esc — 선수 교체 · 설정</small>')+'</div></div>'; V.scr=kind; }
function htGo(){ if(V.scr!=='ht') return; V.scr=null; V.htAt=null; E.scr.className='fp-scr'; E.scr.innerHTML=''; V.fade=1; secondHalf(); K={}; KP={}; KR={}; }

/* ── 일시정지 메뉴: 교체 · 조작법 · 화면 설정 · 경기 포기 ── */
var PZ_M=['경기로 돌아가기','선수 교체','조작법','화면 · 소리 설정','경기 포기'], PZ_O=[['카메라 거리','camD',['가깝게','보통','멀리']],['카메라 높이','camH',['낮게','보통','높게']],['레이더','radar',['끄기','켜기']],['조작 도움말','help',['끄기','켜기']],['소리 (관중 · 휘슬 · 킥)','snd',['끄기','켜기']]];
function openPause(){ if(S.over || V.pause) return; V.pause={i:0, in:false, a:0, b:0, st:0, o:0, q:0, msg:''}; S.paused=true; K={}; pauseDraw(); }
function closePause(){ V.pause=null; S.paused=false; K={}; KP={}; KR={}; if(V.scr==='ht') showStats('ht'); else if(!V.scr){ E.scr.className='fp-scr'; E.scr.innerHTML=''; } }
function pauseDraw(){ var m=V.pause, A=onField(0), B=S.bench[0], r='';
  if(m.i===0) r='<h4>일시정지</h4><p>'+esc(S.teams[0].name)+' '+S.score[0]+' - '+S.score[1]+' '+esc(S.teams[1].name)+' · '+(S.half===1?'전반':'후반')+' '+Math.floor(S.clock)+'분</p><p style="margin-top:.8em">Enter 또는 Esc 로 경기로 돌아갑니다.</p>';
  else if(m.i===1) r='<h4>선수 교체<small>'+S.subs[0]+' / '+S.subMax+'</small></h4><div class="pz-cols"><div><h5>'+(m.st===0 && m.in?'▶ ':'')+'나갈 선수 (체력)</h5>'+A.map(function(p,k){ return '<div class="pz-li'+((m.in && m.st===0 && m.a===k)?' on':'')+((m.st===1 && m.a===k)?' pk':'')+'"><span class="p">'+p.pos+'</span><span class="n">'+esc((p.num!=null?p.num+'  ':'')+p.n)+'</span>'+(p.yc?'<i class="c"></i>':'')+'<span class="st"><i style="width:'+Math.round(p.sta)+'%;background:'+staCol(p.sta)+'"></i></span><span class="o">'+p.ov+'</span></div>'; }).join('')+'</div>'
      +'<div><h5>'+(m.st===1?'▶ ':'')+'들어올 선수</h5>'+(B.length?B.map(function(p,k){ return '<div class="pz-li'+((m.st===1 && m.b===k)?' on':'')+'"><span class="p">'+esc(p.pos)+'</span><span class="n">'+esc((p.num!=null?p.num+'  ':'')+p.n)+'</span><span class="o">'+ovr(p.a||{}, p.pos)+'</span></div>'; }).join(''):'<p style="color:#8a92a0;font-size:.84em">교체 선수가 없습니다</p>')+'<div class="pz-msg">'+esc(m.msg)+'</div></div></div><div class="pz-ft">↑↓ 고르기 · Enter 선택 · Esc 뒤로</div>';
  else if(m.i===2) r='<h4>조작법</h4><div class="pz-keys">'+[[kn('up')+kn('down')+kn('left')+kn('right'),'이동'],[kn('sprint'),'달리기'],[kn('pass'),'패스 / 선수 전환'],[kn('thru'),'스루패스 / 골키퍼 나오기'],[kn('lob'),'롱패스 · 크로스 / 슬라이딩'],[kn('shoot'),'슛 / 태클 · 헤더'],[kn('fin')+'+'+kn('shoot'),'감아차기'],[kn('fin')+'+'+kn('pass'),'인사이드 패스'],[kn('call')+'+'+kn('lob'),'얼리 크로스'],[kn('call')+'+'+kn('thru'),'로빙 스루패스'],[kn('call')+'+'+kn('pass'),'2대1 패스'],[kn('call')+'+'+kn('shoot'),'칩슛'],[kn('call')+' (수비)','협력수비'],[kn('slow'),'천천히 · 대치'],[kn('skill'),'헛다리'],[kn('skill')+'+앞','힐 플릭'],[kn('skill')+'+옆','사이드 스텝'],[kn('skill')+'+뒤','마르세유 턴'],[kn('slow')+'+뒤','드래그백'],[kn('slow')+'+옆','볼 롤']].map(function(k){ return '<b>'+esc(k[0])+'</b><span>'+k[1]+'</span>'; }).join('')+'</div><div class="pz-ft">슛 · 패스는 누르고 있는 만큼 세집니다. 공이 오는 동안 미리 누르면 논스톱 슛 · 헤더 · 발리로 이어집니다. 키는 매니저 화면의 키 설정에서 바꿉니다.</div>';
  else if(m.i===3) r='<h4>화면 · 소리 설정</h4>'+PZ_O.map(function(o,k){ return '<div class="pz-opt'+((m.in && m.o===k)?' on':'')+'">'+o[0]+'<span>◀<b>'+o[2][CFG[o[1]]]+'</b>▶</span></div>'; }).join('')+'<div class="pz-ft">↑↓ 고르기 · ←→ 바꾸기 · Esc 뒤로 (이 PC 에 저장)</div>';
  else r='<h4>경기 포기</h4><p>지금 나가면 이 경기는 기록되지 않습니다.</p><div class="pz-opt on" style="margin-top:1em">'+(m.q?'정말 나갈까요?':'경기 그만두기')+'<span>Enter</span></div>';
  E.scr.className='fp-scr dk on'; E.scr.innerHTML='<div class="pz"><div class="pz-l"><h3>PAUSE</h3>'+PZ_M.map(function(t,k){ return '<div class="'+(m.i===k?'on':'')+'">'+t+'</div>'; }).join('')+'<p>↑↓ 고르기<br>Enter 선택 · Esc 계속하기</p></div><div class="pz-r">'+r+'</div></div>'; }
function pauseKey(c){ var m=V.pause, A=onField(0), B=S.bench[0], up=(c==='ArrowUp'), dn=(c==='ArrowDown'), ok=(c==='Enter'||c==='Space'||c==='NumpadEnter'), lt=(c==='ArrowLeft'), rt=(c==='ArrowRight'), n; m.msg='';
  if(!m.in){ if(c==='Escape') return closePause(); if(up) m.i=(m.i+PZ_M.length-1)%PZ_M.length; else if(dn) m.i=(m.i+1)%PZ_M.length; m.q=0;
    if(ok || rt){ if(m.i===0 && ok) return closePause(); if(m.i===1){ m.in=true; m.st=0; m.a=0; m.b=0; } else if(m.i===3){ m.in=true; m.o=0; } else if(m.i===4 && ok){ if(m.q){ S.quit=true; S.over=true; S.paused=false; V.pause=null; finish(); return; } m.q=1; } } }
  else if(m.i===1){ if(c==='Escape' || lt){ if(m.st===1) m.st=0; else m.in=false; }
    else if(m.st===0){ n=A.length; if(up) m.a=(m.a+n-1)%n; else if(dn) m.a=(m.a+1)%n; else if(ok || rt){ if(!B.length) m.msg='교체 선수가 없습니다'; else if(S.subs[0]>=S.subMax) m.msg='교체는 '+S.subMax+'번까지입니다'; else { m.st=1; m.b=0; } } }
    else { n=Math.max(1,B.length); if(up) m.b=(m.b+n-1)%n; else if(dn) m.b=(m.b+1)%n; else if(ok){ S.subErr=''; if(doSub(0, A[m.a], m.b)){ m.st=0; m.b=0; hudTeam(); } else m.msg=S.subErr||'바꿀 수 없습니다'; } } }
  else if(m.i===3){ var o=PZ_O[m.o]; if(c==='Escape') m.in=false; else if(up) m.o=(m.o+PZ_O.length-1)%PZ_O.length; else if(dn) m.o=(m.o+1)%PZ_O.length; else if(lt || rt || ok){ n=o[2].length; CFG[o[1]]=(CFG[o[1]]+(lt?n-1:1))%n; cfgSave(); if(o[1]==='snd' && CFG.snd) auInit(); } }
  pauseDraw(); }

/* ── 입력 ── */
function onKey(e, dn){ var c=e.code, k; if(c==='ShiftRight') c='ShiftLeft'; if(!S) return; if(dn && !AU.ctx && V.scr!=='pre') auInit();
  if(V.pause){ if(dn) pauseKey(c); e.preventDefault(); return; }
  if(V.scr==='pre'){ if(dn){ if(c==='Enter'||c==='Space'||c==='NumpadEnter') go(); else if(c==='Escape'){ S.quit=true; finish(); } } e.preventDefault(); return; }
  if(V.scr==='ht'){ if(dn){ if(c==='Enter'||c==='Space'||c==='NumpadEnter') htGo(); else if(c==='Escape') openPause(); } e.preventDefault(); return; }
  if(V.scr==='ft'){ if(dn && (c==='Enter'||c==='Space'||c==='NumpadEnter')) finish(); e.preventDefault(); return; }
  if(V.rep){ if(dn && (c==='Enter'||c==='Space'||c==='Escape'||c===KEYS.pass||c===KEYS.shoot)) V.rep.skip=1; e.preventDefault(); return; }
  if(dn && c==='Escape'){ openPause(); e.preventDefault(); return; }
  if(dn && c==='F1'){ CFG.help=CFG.help?0:1; cfgSave(); e.preventDefault(); return; }
  if(dn && (c==='Enter'||c==='Space') && V.introAt && V.now-V.introAt<2.6 && S.st==='kickoff'){ S.stT=Math.min(S.stT,0.25); e.preventDefault(); return; }
  for(k in KEYS) if(KEYS[k]===c){ if(dn){ if(!K[k]) KP[k]=1; K[k]=1; } else { if(K[k]) KR[k]=1; K[k]=0; } e.preventDefault(); return; } }

/* ── 소리: 파일 없이 WebAudio 로 만든다 — 관중 소리(골이 들어가면 커진다) · 휘슬 · 공 차는 소리 · 골대 맞는 소리. 화면 설정에서 끌 수 있다 ── */
var AU={ctx:null, crowd:null, rel:0};
function auInit(){ if(AU.ctx || !CFG.snd) return; try{ var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return; var a=new AC(), n=a.sampleRate*2, buf=a.createBuffer(1,n,a.sampleRate), d=buf.getChannelData(0), i, v=0; for(i=0;i<n;i++){ v=v*0.985+(Math.random()*2-1)*0.12; d[i]=v; }
    var src=a.createBufferSource(), bp=a.createBiquadFilter(), g=a.createGain(), m=a.createGain(); src.buffer=buf; src.loop=true; bp.type='bandpass'; bp.frequency.value=700; bp.Q.value=0.5; g.gain.value=0.0; m.gain.value=0.9; src.connect(bp); bp.connect(g); g.connect(m); m.connect(a.destination); src.start();
    AU.ctx=a; AU.crowd=g; AU.bp=bp; AU.out=m; AU.noise=buf; }catch(e){ AU.ctx=null; } }
function auTone(f0, f1, dur, vol, type, trem){ var a=AU.ctx; if(!a || !CFG.snd) return; try{ var o=a.createOscillator(), g=a.createGain(), t=a.currentTime; o.type=type||'sine'; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.012); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); o.connect(g);
    if(trem){ var l=a.createOscillator(), lg=a.createGain(); l.frequency.value=trem; lg.gain.value=vol*0.5; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t+dur); } g.connect(AU.out); o.start(t); o.stop(t+dur+0.02); }catch(e){} }
function auNoise(dur, vol, freq){ var a=AU.ctx; if(!a || !CFG.snd) return; try{ var s2=a.createBufferSource(), f=a.createBiquadFilter(), g=a.createGain(), t=a.currentTime; s2.buffer=AU.noise; f.type='lowpass'; f.frequency.value=freq; g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); s2.connect(f); f.connect(g); g.connect(AU.out); s2.start(t, Math.random()*1.5, dur+0.05); }catch(e){} }
function auWhistle(n){ for(var i=0;i<n;i++) (function(k){ setTimeout(function(){ auTone(2850, 2750, k===n-1 && n>1?0.7:0.28, 0.07, 'square', 34); auTone(3050, 2950, k===n-1 && n>1?0.7:0.28, 0.04, 'sine', 34); }, k*380); })(i); }
function auFrame(d){ var a=AU.ctx, b=S.ball; if(!a) return; if(a.state==='suspended' && CFG.snd && !V.pause){ try{ a.resume(); }catch(e){} }
  var hot=(S.crowd!=null && S.t-S.crowd<4.5)?1-(S.t-S.crowd)/4.5:0, near=cl(1-Math.abs(Math.abs(b.y)-HY)/40,0,1), tg=(!CFG.snd || V.pause || V.scr==='pre')?0.0001:(0.05+0.035*near+0.3*hot+(V.ooh>V.now?0.1:0)); AU.crowd.gain.value+=(tg-AU.crowd.gain.value)*Math.min(1,d*3.5); AU.bp.frequency.value=700+500*hot+120*Math.sin(V.now*0.7);
  if(b.relT && b.relT!==AU.rel && !V.rep){ AU.rel=b.relT; var sp=Math.sqrt(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz), v=cl(sp/30,0.25,1); auTone(150, 55, 0.09, 0.16*v, 'sine'); auNoise(0.06, 0.12*v, 900); } }      /* 공 차는 소리 */
function auEvent(ev){ var k=ev.k; if(k==='goal'){ auWhistle(1); auNoise(1.6, 0.22, 1800); } else if(k==='half') auWhistle(/종료/.test(ev.m)?3:1); else if(k==='foul' || k==='card' || k==='off') auWhistle(1); else if(k==='post'){ auTone(980, 620, 0.35, 0.12, 'triangle'); V.ooh=V.now+1.2; } else if(ev.m==='선방!') V.ooh=V.now+1.1; }

/* ── 리플레이 · 화면 전환 ── */
function repStart(){ var g=S.goalT, t0=Math.max(g-3.4, histT(H.n-1)+0.05), t1=Math.min(g+1.0, histT(0)); V.repFor=g; if(t1-t0<1.2) return; V.rep={t0:t0, t1:t1, tq:t0, side:S.net?S.net.s:1, skip:0, cx:null, cy:null}; V.fade=1; V.ban=V.now; }
function repStep(d){ var r=V.rep; r.tq+=d*((r.tq>S.goalT-0.85 && r.tq<S.goalT+0.25)?0.36:0.72); if(r.tq>=r.t1 || r.skip){ V.rep=null; V.fade=1; V.cam.snap=true; if(S.restart) S.restart.t=Math.min(S.restart.t, S.t+0.06); } }
function watch(d){ if(S.evN!==V.evN){ V.evN=S.evN; onEvent(S.ev); auEvent(S.ev); }
  if(S.htWait && !V.scr && !V.pause){ if(V.htAt==null) V.htAt=V.now; else if(V.now-V.htAt>1.0) showStats('ht'); }
  if(S.over && !S.quit && V.scr!=='ft' && !V.pause){ if(V.ftAt==null) V.ftAt=V.now; else if(V.now-V.ftAt>1.2) showStats('ft'); }
  if(!V.rep && S.goalT && V.repFor!==S.goalT && S.st==='dead' && S.restart && S.t-S.goalT>3.1 && H.n>90) repStart();
  var cut=(S.st==='dead' && S.restart && S.restart.type!=='half' && !V.rep && S.restart.t-S.t<0.16); V.fade=cut?Math.min(1, V.fade+d/0.13):Math.max(0, V.fade-d/0.38); if(V.cutN!==S.cutN && !V.scr) V.fade=Math.max(V.fade, 0.85); }

function size(){ var W=window.innerWidth, H2=window.innerHeight, dpr=Math.min(1.5, window.devicePixelRatio||1), em=cl(Math.min(W/100, H2/56), 9, 22); cv.width=Math.round(W*dpr); cv.height=Math.round(H2*dpr); cv.style.width=W+'px'; cv.style.height=H2+'px'; root.style.fontSize=em.toFixed(2)+'px';
  R={W:W, H:H2, dpr:dpr, em:em, u:Math.max(0.6, Math.min(W,H2)/1080), foc:W*0.92, dist:60, _p3on:PS, team:(S&&S.teams[0].name)||'JEMIRO', accent:(S&&S.col&&S.col[0])||'#C8102E', o:{overlay:'stage'}}; V.crowdPat=null; }
function loop(ts){ raf=requestAnimationFrame(loop); if(!S) return; if(!lastT) lastT=ts; var d=Math.min(0.1,(ts-lastT)/1000); lastT=ts; V.now=ts/1000;
  if(V.rep) repStep(d);
  else if(!V.scr && !V.pause && !S.over && !S.htWait){ acc+=d; var n=0; while(acc>=DT && n<6){ step(DT); KP={}; KR={}; acc-=DT; n++; if(S.htWait || S.over) break; } }
  else { KP={}; KR={}; acc=0; if(!V.pause) V.idle+=d; }
  try{ watch(d); draw(d); hudSync(); auFrame(d); }catch(e){ if(!S.err){ S.err=1; post({t:'fm-play-err', m:String(e && e.message||e)}); } } }
function start(d){ cancelAnimationFrame(raf); K={}; KP={}; KR={}; acc=0; lastT=0; newGame(d); S.ui=true; recInit(); cfgLoad();
  V.scr=null; V.pause=null; V.rep=null; V.evN=S.evN; V.fade=1; V.idle=0; V.cutN=-1; V.ctrl=-1; V.repFor=0; V.htAt=null; V.ftAt=null; V.introAt=0; V.cam.snap=true; V.crowdPat=null; V.ban=V.pill=V.big=null;
  size(); hudTeam(); E.ban.classList.remove('on'); E.pill.classList.remove('on'); E.big.classList.remove('on');
  if((d.opt||{}).intro===false || S.auto){ E.scr.className='fp-scr'; E.scr.innerHTML=''; } else showPre();
  raf=requestAnimationFrame(loop); post({t:'fm-play-on'}); }
function boot(){ post=function(m){ try{ window.parent.postMessage(m, location.origin); }catch(e){} };
  root=document.createElement('div'); root.id='fmPlay'; sh=root.attachShadow?root.attachShadow({mode:'open'}):root; cv=document.createElement('canvas'); sh.appendChild(cv); document.body.appendChild(root); ctx=cv.getContext('2d'); hudBuild();
  window.addEventListener('keydown', function(e){ onKey(e, true); }); window.addEventListener('keyup', function(e){ onKey(e, false); }); window.addEventListener('blur', function(){ K={}; if(S && !S.over && !V.pause && !V.scr && !V.rep) openPause(); }); window.addEventListener('resize', function(){ if(S) size(); });
  window.addEventListener('message', function(ev){ if(ev.origin!==location.origin) return; var d=ev.data||{}; if(d.t==='fm-play' && d.home && d.away){ p3Load_(function(ok){ if(!ok || !p3GL_()){ post({t:'fm-play-err', m:'3D 선수를 불러오지 못했습니다'}); return; } try{ start(d); }catch(e){ post({t:'fm-play-err', m:String(e && e.message||e)}); } }); } });
  p3Load_(function(){}); post({t:'fm-play-ready', v:3}); }
window.FMPLAY.boot=boot; window.FMPLAY._v=function(){ return V; }; window.FMPLAY._q=function(q){ return sh.querySelector(q); }; window.FMPLAY._qa=function(q){ return sh.querySelectorAll(q); }; window.FMPLAY._go=go; window.FMPLAY._cfg=CFG;
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot); else boot();

})();
