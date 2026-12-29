/* JEMIRO MANAGER 게임 규칙 — 서버 정산(Supabase Edge Function kt-fm-tick)용. fm.html 과 같은 빌드입니다. 화면 코드는 없습니다 */
var FM_VER="0.83.0";
/* ───────── 코어: 난수 · 유틸 · 능력치 · 선수 ───────── */
function fmHash(s){ s=String(s); var h=1779033703^s.length; for(var i=0;i<s.length;i++){ h=Math.imul(h^s.charCodeAt(i),3432918353); h=h<<13|h>>>19; } h=Math.imul(h^(h>>>16),2246822507); h=Math.imul(h^(h>>>13),3266489909); return (h^=h>>>16)>>>0; }
function fmRng(seed){ var a=(typeof seed==='number'?seed:fmHash(seed))>>>0; var f=function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; f.g=function(){ return (f()+f()+f()+f()-2)*1.22; }; f.i=function(n){ return Math.floor(f()*n); }; f.pick=function(a){ return a[Math.floor(f()*a.length)]; }; f.w=function(items,ws){ var s=0,i; for(i=0;i<ws.length;i++) s+=Math.max(0,ws[i]); var x=f()*s; for(i=0;i<ws.length;i++){ x-=Math.max(0,ws[i]); if(x<=0) return items[i]; } return items[items.length-1]; }; return f; }
function fmClamp(v,a,b){ return v<a?a:(v>b?b:v); }
function fmR1(v){ return Math.round(v*10)/10; }
function fmShuffle(a,r){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=r.i(i+1), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
var FM_YEAR=2026;
/* 에이징 커브: '노장'은 FM_VET 세부터. ~0.17: 신체 31 · 기술 34 / 0.18.0: 34 · 37 / 0.18.1~: 신체 33 · 기술 35.
   FM_VET 에 따라가는 것 — 가치 하락 FM_VET-1(32)세~ · 자유계약 급여 가산 33세~ · 1시즌 계약 35세~ · AI 방출 35세 · 스타 '노장' 기준 33세 */
var FM_VET=33, FM_VET_TECH=35;

/* 능력치 33개: 기술 11 · 정신 10 · 신체 6 · 골키퍼 6 (FM 처럼 1~20) */
var FM_AT=['fin','lon','hea','pas','cro','dri','fir','tec','tck','mar','set','vis','dec','cmp','otb','pos','ant','wor','agg','tea','ldr','pac','acc','sta','str','jum','agi','ref','han','one','aer','kic','com'];
var FM_AT_KR={fin:'결정력',lon:'중거리 슛',hea:'헤더',pas:'패스',cro:'크로스',dri:'드리블',fir:'퍼스트 터치',tec:'개인기',tck:'태클',mar:'대인 마크',set:'세트피스',vis:'시야',dec:'판단력',cmp:'침착성',otb:'오프 더 볼',pos:'위치 선정',ant:'예측력',wor:'활동량',agg:'적극성',tea:'팀워크',ldr:'리더십',pac:'주력',acc:'가속도',sta:'지구력',str:'몸싸움',jum:'점프',agi:'민첩성',ref:'반사 신경',han:'핸들링',one:'일대일',aer:'공중볼',kic:'킥',com:'수비 지휘'};
var FM_AI={}; FM_AT.forEach(function(k,i){ FM_AI[k]=i; });
var FM_GRP={tech:[0,1,2,3,4,5,6,7,8,9,10],ment:[11,12,13,14,15,16,17,18,19,20],phys:[21,22,23,24,25,26],gk:[27,28,29,30,31,32]};
var FM_POS=['GK','CB','LB','RB','DM','CM','AM','LW','RW','ST'];
var FM_POS_KR={GK:'골키퍼',CB:'센터백',LB:'왼쪽 풀백',RB:'오른쪽 풀백',DM:'수비형 미드필더',CM:'중앙 미드필더',AM:'공격형 미드필더',LW:'왼쪽 윙어',RW:'오른쪽 윙어',ST:'스트라이커'};
/* 포지션별 능력치 비중 (0~5) — FM_AT 순서 */
var FM_W=(function(){ var S={GK:'00020021000'+'1430431122'+'121234'+'554434',CB:'00420121550'+'1430542332'+'322442'+'000000',LB:'01134332431'+'2322434231'+'444213'+'000000',DM:'12241232541'+'3431544342'+'224322'+'000000',CM:'23152343322'+'4433334242'+'234213'+'000000',AM:'33142444102'+'5444132131'+'342114'+'000000',LW:'32134544101'+'3334123121'+'553114'+'000000',ST:'53420343001'+'2355142221'+'442333'+'000000'}; S.RB=S.LB; S.RW=S.LW; var o={}; for(var k in S) o[k]=S[k].split('').map(Number); return o; })();
/* 특성 → 올라가는 능력치 */
var FM_TR={spd:{pac:2.6,acc:2.4},fin:{fin:2.2,cmp:1.4,otb:1.4},pas:{pas:2.2,vis:1.5,fir:1.2},dri:{dri:2.3,tec:1.6,agi:1.4},def:{tck:2,mar:2,pos:1.3,ant:1.2},aer:{hea:2.6,jum:2.4,aer:2.2},str:{str:3,jum:.8},sta:{sta:2.6,wor:2.4},cro:{cro:3},lon:{lon:3.2},set:{set:3.6},ldr:{ldr:4,tea:1.5,dec:1},cre:{vis:2.4,pas:1.4,tec:1.4,dec:1},pos:{pos:2,ant:2,dec:1.4,otb:1},fla:{tec:2.6,dri:1.6,agi:1.4},ref:{ref:2.4,agi:1.4},han:{han:2.6},one:{one:2.8},kic:{kic:3,pas:2},com:{com:2.6,ldr:2}};
var FM_TR_KR={spd:'스피드',fin:'골 결정력',pas:'패스 마스터',dri:'드리블러',def:'수비 장인',aer:'공중전',str:'피지컬',sta:'철인',cro:'크로스',lon:'중거리 슈터',set:'세트피스',ldr:'리더',cre:'플레이메이커',pos:'위치 선정',fla:'테크니션',ref:'슈퍼 세이브',han:'안정적인 캐치',one:'일대일 강자',kic:'빌드업 키퍼',com:'수비 지휘'};
/* 다른 포지션 적응도 */
var FM_SIM={CB:{LB:.78,RB:.78,DM:.85},LB:{RB:.88,CB:.8,LW:.8,DM:.7},RB:{LB:.88,CB:.8,RW:.8,DM:.7},DM:{CM:.92,CB:.82},CM:{DM:.9,AM:.9},AM:{CM:.9,LW:.85,RW:.85,ST:.82},LW:{RW:.92,AM:.86,ST:.8,LB:.7},RW:{LW:.92,AM:.86,ST:.8,RB:.7},ST:{AM:.82,LW:.78,RW:.78}};
function fmFam(poss, slot){ var best=0; for(var i=0;i<poss.length;i++){ var p=poss[i], v= p===slot?1:((p==='GK'||slot==='GK')?.25:((FM_SIM[p]&&FM_SIM[p][slot])||.6)); if(i>0 && v===1) v=.97; if(v>best) best=v; } return best; }
function fmCaTo20(ca){ return ca*0.2-0.3; }
function fm20ToCa(t){ return (t+0.3)/0.2; }
/* 한 포지션에서의 종합 능력 (1~99) */
function fmCaAt(a, pos){ var W=FM_W[pos], s=0, w=0; for(var i=0;i<33;i++){ if(W[i]){ s+=W[i]*a[i]; w+=W[i]; } } return fm20ToCa(s/w); }
function fmCA(p){ var b=0; for(var i=0;i<p.pos.length;i++){ var v=fmCaAt(p.a,p.pos[i])-(i?1.2:0); if(v>b) b=v; } return b; }
/* 능력치 한도 — v0.49.0 부터 없음: 성장 · 훈련 · 특성 · 인폼 · 주간 베스트 · 케미 · 파트너 · 조합 모두 20(카드 100)을 넘어 계속 오른다(101, 102 …).
   종합(능력)이 크는 끝은 그대로 잠재력(PA)이다 — 한도가 없어진 것은 능력치 하나하나(빠른 선수의 주력이 100을 넘어 103 …).
   (0.27.3 ~ 0.48: 기본 20, 강화한 선수는 강화 몫만큼 더 — 성장 · 특성 · 케미 · 파트너 · 인폼은 이 한도까지만 올렸다.) fmAUp 는 그대로 두되 한도가 없어 늘 새 값을 쓴다.
   fmEnCa = 강화로 오른 종합 능력 — 성장은 '강화를 뺀 능력'과 잠재력을 견준다(강화했다고 덜 크지 않게) */
function fmEnG(d){ return (d && typeof FM_EN_MAX!=='undefined')?fmClamp(Math.floor(+d.en||0), 0, typeof FM_EN_TOP!=='undefined'?FM_EN_TOP:FM_EN_MAX):0; }      /* v0.80 한계 돌파: +8 위로도 간다 */
function fmEnCa(d){ var g=fmEnG(d); return g?((d.ev===2 || typeof FM_EN_CA0==='undefined' || g>=FM_EN_CA0.length)?(g<FM_EN_CA.length?FM_EN_CA[g]:g):FM_EN_CA0[g]):0; }      /* v0.37: ev=2 가 아니면 아직 예전 강화 몫이 들어 있는 선수(곧 fmEnMig 가 맞춘다) */
var FM_A_NOCAP=1e9;
function fmACap(d){ return FM_A_NOCAP; }      /* v0.49 능력치 한도 없음 */
function fmAUp(v, nv, cap){ return nv<=cap?nv:Math.max(v, cap); }
/* 나이 (0.18.1): 두 시즌에 한 살 — 시즌 1 · 2 는 같은 나이, 시즌 3 에 한 살 (홀수 시즌으로 넘어갈 때 한 살). 예전에는 시즌마다 한 살.
   가상 선수(유망주 · 아카데미 · AI 보충)는 '만들어진 시즌에 정해진 나이' 가 되도록 태어난 해(by)를 새 달력으로 잡는다. by0 = 예전 달력의 태어난 해(능력치 모양 · 기존 선수 맞춤 계산용) */
var FM_AGE_STEP=2;
function fmAgeYr(sn){ return Math.floor((Math.max(1, sn||1)-1)/FM_AGE_STEP); }
function fmAgeUp(sn){ return fmAgeYr(sn)>fmAgeYr(sn-1); }      /* 시즌 sn 으로 넘어올 때 한 살 먹는가 */
function fmAge(p, sn){ return FM_YEAR+fmAgeYr(sn)-p.by; }
/* v0.50.3 능력치 만들기: 만들 때의 100(=20) 제한을 없애고 장단점을 뚜렷하게 — 주력 능력치 간격 1.2 → FM_GEN_SP. 종합(포지션 가중 평균)은 그대로.
   ver 1 = 예전 방식(다시 계산할 때 「처음 모양」을 빼는 데만 쓴다) · FM_AGV = 지금 방식 번호(선수 기록 d.agv) */
var FM_GEN_SP=1.6, FM_AGV=2;
function fmGenAttrs(pos, ca, traits, seed, age, ver){
  var W=FM_W[pos], r=fmRng('at'+seed), T=fmCaTo20(ca), a=[], i, k, old=ver===1, sp=old?1.2:FM_GEN_SP, hi=old?20:1e9;
  for(i=0;i<33;i++){ var w=W[i]; a[i]= w? T+(w-3)*sp+r.g()*1.2 : (i>=27? 1+r()*2.5 : (pos==='GK'? 2+r()*5 : T-6.5+r.g()*1.6)); }
  (traits||[]).forEach(function(t){ var m=FM_TR[t]; if(m) for(k in m){ if(W[FM_AI[k]] || FM_AI[k]<27) a[FM_AI[k]]+=m[k]; } });
  if(age<=21){ [12,13,15,16,20].forEach(function(j){ a[j]-=(22-age)*0.45; }); [21,22,26].forEach(function(j){ a[j]+=.5; }); }
  if(age>=31){ [21,22,23,26].forEach(function(j){ a[j]-=(age-30)*0.5; }); [12,13,15,16,20].forEach(function(j){ a[j]+=Math.min(2,(age-30)*0.4); }); }
  for(var it=0;it<3;it++){ var s=0, ws=0; for(i=0;i<33;i++) if(W[i]){ s+=W[i]*fmClamp(a[i],1,hi); ws+=W[i]; } var d=T-s/ws; for(i=0;i<33;i++) if(W[i]) a[i]+=d; }
  return a.map(function(v){ return fmR1(fmClamp(v,1,hi)); });
}

/* 선수 기본 정보: 실존 팩 + 가상 유망주 */
var FM_BASE={}, FM_PACK_IDS=[];
var FM_CLT={c:{}, l:{}};      /* v0.16 실제 소속 클럽 표 {c:{코드:[이름, 리그코드]}, l:{리그코드:이름}} — 선수 팩과 함께 온다(fm-players.js · fm-core.js) */
function fmLoadPack(list, cl){ FM_BASE={}; FM_PACK_IDS=[]; if(cl && cl.c) FM_CLT=cl; (list||[]).forEach(function(line,i){ var f=line.split('|'); if(f.length<6) return; var id='p'+fmHash(f[0]+'|'+f[2]).toString(36); if(FM_BASE[id]) id+='x';
  FM_BASE[id]={id:id, n:f[0], pos:f[1].split(','), by:(+f[2]<40?2000:1900)+(+f[2]), nat:f[3], ca:+f[4], pa:Math.max(+f[4],+f[5]), tr:f[6]?f[6].split(','):[], real:1}; if(/^\d{4,5}$/.test(f[7]||'')){ FM_BASE[id].ap=[+f[7][0],+f[7][1],+f[7][2],+f[7][3]]; if(f[7][4]) FM_BASE[id].ht=+f[7][4]; } if(f[8]) FM_BASE[id].cl=f[8]; if(f[9]) FM_BASE[id].cls=(f[8]?[f[8]]:[]).concat(f[9].split(',')); FM_PACK_IDS.push(id); }); }      /* v0.24 10번째 칸: 거쳐 간 클럽(쉼표) — cls=[지금 소속, 거쳐 간 클럽 …] 팀 케미는 모든 클럽으로 센다 */
/* 선수의 클럽 목록 (지금 소속 + 거쳐 간 클럽) */
function fmCls(b){ return b?(b.cls || (b.cl?[b.cl]:[])):[]; }      /* 8번째 칸: 널리 알려진 겉모습(피부 톤 · 머리 모양 · 머리 색 · 수염 · 키) — 얼굴은 모든 선수가 같은 공통 얼굴 */
var FM_YN_L=['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','류','홍'], FM_YN_F=['민준','서준','도윤','예준','시우','하준','지호','주원','지후','준우','도현','건우','우진','현우','선우','서진','연우','유준','정우','승우','지환','승현','준혁','태윤','민재','현준','시윤','은우','지훈','수호','재윤','성민','태현','동현','지성','강민'];
var FM_YN_X=[['마테오 실바','BR'],['루카스 페레이라','BR'],['티아고 모레노','ES'],['디에고 나바로','ES'],['레오 뒤랑','FR'],['위고 마르탱','FR'],['얀 베커','DE'],['팀 슈나이더','DE'],['루카 로시','IT'],['마르코 콘티','IT'],['톰 해리스','EN'],['잭 모건','EN'],['다니 반 데이크','NL'],['후안 로메로','AR'],['니코 페레스','AR'],['주앙 코스타','PT'],['사토 렌','JP'],['이토 하루','JP'],['케빈 은디아예','SN'],['아담 오콘쿼','NG']];
function fmAcadBase(id, wseed, sn, lv){ var r=fmRng('ac'+wseed+id), nm, nat; if(r()<.8){ nm=r.pick(FM_YN_L)+r.pick(FM_YN_F); nat='KR'; } else { var x=r.pick(FM_YN_X); nm=x[0].split(' ')[0]+' '+r.pick(FM_YN_X)[0].split(' ').slice(1).join(' '); nat=x[1]; }
  var pos=r.w(FM_POS,[1,2,1,1,1,1.6,1,1,1,1.6]), age=15+r.i(4), le=lv<=5?lv:5+(lv-5)*0.5, pa=Math.round(fmClamp(64+le*2.6+r.g()*7+(r()<.04+le*.025?9:0),55,95)), ca=Math.round(fmClamp(pa-17-r()*9+(age-15)*1.5,40,66));
  return {id:id, n:nm, pos:[pos], by:FM_YEAR+fmAgeYr(sn)-age, by0:FM_YEAR+sn-1-age, nat:nat, ca:ca, pa:pa, tr:r()<.55?[r.pick(pos==='GK'?['ref','han','one','kic']:['spd','fin','pas','dri','def','aer','str','sta','cre'])]:[], yg:1, ac:1}; }
/* 챔피언스리그에 나오는 가상 해외 구단 (실제 구단이 아니다): [이름, 국적, 색, 전력] */
var FM_XC=[['노르드하펜 SV','DE','#1E4FA3',85],['AC 벨라코스타','IT','#B3122D',84],['CF 솔데라','ES','#E7C423',83],['킹스포드 로버스','EN','#7A1F3D',82.5],['FC 생마르탱','FR','#1B2B5E',81.5],['SC 포르투마르','PT','#0E8F5A',80.5],['FC 흐로닝담','NL','#E0661C',79.5],['보스포루스 SK','TR','#C8102E',79],['FK 사바그라드','RS','#B21F2D',78],['글렌모어 FC','SC','#1F7A4C',77],['FK 도나우슈타트','AT','#5B3FA8',76],['올림피아 헬라스','GR','#2C8ED6',74.5]];
var FM_XPOS=['GK','CB','CB','LB','RB','DM','CM','CM','AM','LW','RW','ST','ST','GK','CB','RB','CM','LW','ST'];
function fmForeignBase(id, wseed, sn, ci, k){ var X=FM_XC[ci]; if(!X || !FM_XPOS[k]) return null; var r=fmRng('fx'+wseed+id), a=r.pick(FM_YN_X), b=r.pick(FM_YN_X), nm=a[0].split(' ')[0]+' '+b[0].split(' ').slice(1).join(' '), pos=FM_XPOS[k], age=21+r.i(11);
  var ca=Math.round(fmClamp(X[3]+Math.min(3,(sn-1)*0.4)+r.g()*2.4-(k>=13?5:0)+(k===11||k===8?1.5:0), 60, 94));
  return {id:id, n:nm, pos:[pos], by:FM_YEAR+fmAgeYr(sn)-age, by0:FM_YEAR+sn-1-age, nat:r()<.6?X[1]:a[1], ca:ca, pa:ca, tr:r()<.4?[r.pick(pos==='GK'?['ref','han','one']:['spd','fin','pas','dri','def','aer','str','sta','cre'])]:[], fx:1}; }
/* 리그 확장 때 실제 선수가 모자란 자리를 채우는 가상 선수: g{시즌}_{구단번호}_{자리} */
function fmGenBase(id, wseed, sn, slot){ var P=[], k, i; for(k in FM_NEED) for(i=0;i<FM_NEED[k];i++) P.push(k); var pos=P[slot%P.length], r=fmRng('gn'+wseed+id), nm, nat; if(r()<.7){ nm=r.pick(FM_YN_L)+r.pick(FM_YN_F); nat='KR'; } else { var x=r.pick(FM_YN_X); nm=x[0].split(' ')[0]+' '+r.pick(FM_YN_X)[0].split(' ').slice(1).join(' '); nat=x[1]; }
  var age=20+r.i(11), ca=Math.round(fmClamp(77+r.g()*4, 68, 86)), pa=Math.round(fmClamp(ca+(age<24?2+r()*7:r()*2), ca, 90));
  return {id:id, n:nm, pos:[pos], by:FM_YEAR+fmAgeYr(sn)-age, by0:FM_YEAR+sn-1-age, nat:nat, ca:ca, pa:pa, tr:r()<.4?[r.pick(pos==='GK'?['ref','han','one','kic']:['spd','fin','pas','dri','def','aer','str','sta','cre'])]:[], gn:1}; }
/* v0.27 드래프트 유망주 (r시즌_순위): 순위(i)가 앞설수록 잠재력이 높다 — 1순위 93 안팎 … 마지막 78 안팎. 16~19세 · 지금 능력 56~74 */
function fmRookieBase(id, wseed, sn, i){ var r=fmRng('rk'+wseed+id), nm, nat; if(r()<.7){ nm=r.pick(FM_YN_L)+r.pick(FM_YN_F); nat='KR'; } else { var x=r.pick(FM_YN_X); nm=x[0].split(' ')[0]+' '+r.pick(FM_YN_X)[0].split(' ').slice(1).join(' '); nat=x[1]; }
  var pos=r.w(FM_POS,[1,2,1,1,1,1.6,1,1,1,1.6]), age=16+r.i(4), pa=Math.round(fmClamp(93.5-i*0.5+r.g()*1.2,74,96)), ca=Math.round(fmClamp(pa-20-r()*6+(age-16)*1.8,56,74));
  return {id:id, n:nm, pos:[pos], by:FM_YEAR+fmAgeYr(sn)-age, by0:FM_YEAR+sn-1-age, nat:nat, ca:ca, pa:pa, tr:r()<.7?[r.pick(pos==='GK'?['ref','han','one','kic']:['spd','fin','pas','dri','def','aer','str','sta','cre'])]:[], yg:1, rk:i+1}; }
function fmRegenBase(id, wseed){ var fm=/^f(\d+)_(\d+)_(\d+)$/.exec(id); if(fm) return fmForeignBase(id, wseed, +fm[1], +fm[2], +fm[3]); var gm=/^g(\d+)_(\d+)_(\d+)$/.exec(id); if(gm) return fmGenBase(id, wseed, +gm[1], +gm[3]); var am=/^a(\d+)_(c\d+)_(\d+)_(\d+)$/.exec(id); if(am) return fmAcadBase(id, wseed, +am[1], +am[3]); var rm=/^r(\d+)_(\d+)$/.exec(id); if(rm) return fmRookieBase(id, wseed, +rm[1], +rm[2]); var m=/^y(\d+)_(\d+)$/.exec(id); if(!m) return null; var sn=+m[1], r=fmRng('rg'+wseed+id), kr=r()<.6, nm, nat; if(kr){ nm=r.pick(FM_YN_L)+r.pick(FM_YN_F); nat='KR'; } else { var x=r.pick(FM_YN_X), sp=x[0].split(' '); nm=sp[0]+' '+r.pick(FM_YN_X)[0].split(' ').slice(1).join(' '); nat=x[1]; }
  var pos=r.w(FM_POS,[1,2,1,1,1,1.6,1,1,1,1.6]), age=16+r.i(4), pa=Math.round(fmClamp(66+r.g()*9+(r()<.12?10:0),58,93)), ca=Math.round(fmClamp(pa-14-r()*12+(age-16)*2,42,70));
  return {id:id, n:nm, pos:[pos], by:FM_YEAR+fmAgeYr(sn)-age, by0:FM_YEAR+sn-1-age, nat:nat, ca:ca, pa:pa, tr:r()<.5?[r.pick(['spd','fin','pas','dri','def','aer','str','sta','cre'])]:[], yg:1}; }
var FM_WSEED='0';
function fmBase(id){ return FM_BASE[id] || (FM_BASE[id]=fmRegenBase(id, FM_WSEED)); }
/* 구단이 가진 선수 상태(d) → 화면·엔진에서 쓰는 선수 객체 */
function fmNewDyn(id, now){ var b=fmBase(id); return {a:fmGenAttrs(b.pos[0], b.ca, b.tr, id, FM_YEAR-(b.by0!=null?b.by0:b.by)), agv:FM_AGV, c:[100,now||0], m:70, inj:0, sus:0, tr:'auto', st:{}}; }
function fmCond(d, now, rm){ var c=d.c||[100,0]; return fmClamp(c[0]+Math.max(0,(now-c[1])/3600000)*FM_REC*(rm||1),0,100); }
var FM_REC=3.2;   /* 시간당 컨디션 회복 */
/* 자유계약 선수도 나이를 먹는다 (v0.12 · 0.18.1 두 시즌에 한 살): 한 살 먹는 시즌마다, 소속이 없어도 FM_VET(33)세부터 신체 능력이, FM_VET_TECH(35)세부터 기술이 떨어진다 (구단 선수의 시즌 넘김과 같은 규칙 · 시드 고정) */
var FM_FREE_C={};
function fmFreeDyn(id, now, sn){ var d=fmNewDyn(id, now); if(!(sn>1)) return d; var b=fmBase(id), k=id+'|'+sn, a=FM_FREE_C[k];
  if(!a){ a=d.a.slice(); for(var s=2;s<=sn;s++){ if(!fmAgeUp(s)) continue; var age=fmAge(b, s), r=fmRng('fage|'+id+'|'+s); if(age>=FM_VET) FM_GRP.phys.forEach(function(j){ a[j]=Math.max(1, Math.round((a[j]-(age-FM_VET+1)*0.22-r()*0.2)*100)/100); }); if(age>=FM_VET_TECH) FM_GRP.tech.forEach(function(j){ a[j]=Math.max(1, Math.round((a[j]-0.2)*100)/100); }); } FM_FREE_C[k]=a; }
  d.a=a.slice(); return d; }
/* 경기 감각 0~100 (v0.12): 공식 경기에 뛰면 오르고, 하루에 4씩 떨어진다. 기록이 없으면 70 */
function fmSharp(d, now){ var s=d&&d.sp; if(!s) return 70; return fmClamp(Math.round(s[0]-Math.max(0,(now-s[1])/86400000)*4), 20, 100); }
function fmPlayer(id, d, now, sn, rm){ var b=fmBase(id); if(!b) return null; d=d||fmFreeDyn(id, now, sn); var p={id:id, n:b.n, pos:(d.ps && d.ps.length)?b.pos.concat(d.ps.filter(function(k){ return b.pos.indexOf(k)<0; })):b.pos      /* v0.76 새로 배운 자리 */, by:b.by, nat:b.nat, cl:b.cl||'', pa:(d.px>b.pa?d.px:b.pa)      /* v0.53 포텐 터짐으로 오른 잠재력 */, tr:b.tr, yg:b.yg, a:d.a, cond:fmCond(d, now||0, rm), ct:d.ct==null?2:d.ct, mor:d.m==null?70:d.m, inj:(d.inj||0)>(now||0)?d.inj:0, sus:d.sus||0, trn:d.tr||'auto', st:d.st||{}, ask:d.ask||0, d:d}; p.ca=fmCA(p); p.age=fmAge(p, sn); p.w=d.w||fmWage(p); p.sp=fmSharp(d, now||0); p.rec=!p.inj && (d.injR!=null?d.injR>0:!!(d.injE && (now||0)>=d.injE && (now||0)-d.injE<72*3600000)); return p; }      /* rec: 부상에서 막 돌아옴(복귀 뒤 공식 경기 3번 · 예전 기록은 3일) → 재부상 위험 */
/* 가치(억) · 주급(억/경기) */
function fmValue(p){ var v=Math.exp((p.ca-50)/7.2)*0.9, a=p.age, f= a<=21?1.25+Math.max(0,(p.pa-p.ca))*0.045 : a<=26?1.1+Math.max(0,(p.pa-p.ca))*0.02 : a<=FM_VET-2?1 : a===FM_VET-1?.9 : a===FM_VET?.8 : a===FM_VET+1?.7 : a===FM_VET+2?.6 : a===FM_VET+3?.5 : a===FM_VET+4?.4 : .3; v*=f; return v<10?Math.max(.5,Math.round(v*2)/2):Math.round(v); }
/* 급여(경기당): 능력에서 강화 몫을 뺀 값으로 정한다 (v0.78 — 전에는 강화로 오른 능력까지 쳐서, 강화한 선수는 재계약 때마다 급여가 뛰어 급여 상한 안에서 선수단을 지킬 수 없었다.
   실제 리그 자료로 선발 11명을 시즌마다 2단계씩 강화하며 돌려 보면 4시즌 뒤 급여 19.5억 / 상한 12.3억 → 고친 뒤 7.2억 / 10.8억). AI 구단은 0.61부터 이렇게 계산해 왔다(fmAiWageOf). 가치 · 이적료는 그대로 강화를 친다 */
function fmWage(p){ var ca=p.ca-((p.d && typeof fmEnCa==='function')?fmEnCa(p.d):0); return Math.max(.01, Math.round(Math.exp((ca-50)/7.2)*0.9*0.3)/100); }
function fmPay(v){ return v<1?Math.round(v*10000).toLocaleString('ko-KR')+'만':fmMoney(v); }   /* 급여 표기: 1억 미만은 만 원 단위 */
function fmPay2(v){ return v<1?fmPay(v):(Math.round(v*100)/100)+'억'; }   /* 급여 상한과 견줄 때: 1억 이상도 0.01억까지(3.52억 · 3.5억이 둘 다 '3.5억'으로 보이지 않게) — v0.40 */
function fmStars(v){ return fmClamp(Math.round((v-44)/5.2)/2, .5, 5); }   /* 능력 → 별 0.5~5 */
function fmMoney(v){ v=Math.round(v*10)/10; var s=v<0?'-':''; v=Math.abs(v); return s+(v>=10000?(Math.round(v/100)/100)+'조':(v>=100?Math.round(v):v)+'억'); }
var FM_NAT={KR:'대한민국',JP:'일본',EN:'잉글랜드',SC:'스코틀랜드',WA:'웨일스',NI:'북아일랜드',IE:'아일랜드',FR:'프랑스',ES:'스페인',DE:'독일',IT:'이탈리아',PT:'포르투갈',NL:'네덜란드',BE:'벨기에',BR:'브라질',AR:'아르헨티나',UY:'우루과이',CO:'콜롬비아',EC:'에콰도르',HR:'크로아티아',RS:'세르비아',SI:'슬로베니아',SK:'슬로바키아',CZ:'체코',HU:'헝가리',PL:'폴란드',CH:'스위스',AT:'오스트리아',DK:'덴마크',NO:'노르웨이',SE:'스웨덴',GE:'조지아',TR:'튀르키예',GR:'그리스',UA:'우크라이나',AM:'아르메니아',BA:'보스니아',ME:'몬테네그로',AL:'알바니아',MA:'모로코',DZ:'알제리',EG:'이집트',SN:'세네갈',NG:'나이지리아',GH:'가나',CI:'코트디부아르',CM:'카메룬',CD:'DR콩고',GN:'기니',GA:'가봉',BF:'부르키나파소',GW:'기니비사우',US:'미국',CA:'캐나다',CR:'코스타리카',NZ:'뉴질랜드',UZ:'우즈베키스탄',JO:'요르단',SY:'시리아',BG:'불가리아',RO:'루마니아',LR:'라이베리아',MX:'멕시코',FI:'핀란드',TT:'트리니다드 토바고',TG:'토고'};
/* 3D 외모 [피부 톤 1~5, 머리 모양 0~5, 머리 색 0~4, 수염 0~2] — 정해 둔 것(pl.ap)이 없으면 지역별 분포에서 고른 기본값. 실제 선수의 얼굴을 본뜨지 않는다 (감독이 직접 꾸민다) */
var FM_LOOK_KR={tone:['아주 밝게','밝게','중간','어둡게','아주 어둡게'], hair:['민머리','아주 짧게','짧게','보통','투블럭','볼륨','묶은 머리','긴 머리'], col:['검정','갈색','금발','붉은 갈색','회색'], beard:['없음','짧은 수염','수염']};
var FM_LOOK_R={A:' KR JP CN TW HK VN TH ID MY PH ', N:' EN SC WA NI IE DE NL BE DK NO SE FI IS PL CZ SK HU AT CH HR RS SI UA RO BG RU FR LU EE LV LT BY ', S:' ES IT PT GR TR GE AM AL BA ME MK XK IL CY MT AZ IR ', L:' BR AR UY CO EC PY CL PE VE MX CR US CA AU NZ ', M:' MA DZ EG TN LY SA AE QA IQ JO SY UZ ', F:' SN NG GH CI CM CD GN GA BF GW ML TG BJ ZA ZM ZW AO MZ CV GM SL LR CG CF KE TZ UG JM HT '};
var FM_LOOK_W={A:[[.08,.86,.06,0,0],[.02,.12,.38,.26,.20,.02],[.94,.06,0,0,0],[.86,.11,.03]], N:[[.40,.40,.09,.07,.04],[.06,.14,.34,.22,.18,.06],[.22,.46,.24,.05,.03],[.52,.30,.18]], S:[[.10,.55,.30,.04,.01],[.06,.14,.34,.22,.18,.06],[.55,.42,.03,0,0],[.42,.33,.25]],
  L:[[.06,.36,.34,.16,.08],[.07,.20,.30,.18,.17,.08],[.60,.36,.04,0,0],[.50,.30,.20]], M:[[.02,.28,.52,.15,.03],[.08,.24,.32,.16,.14,.06],[.95,.05,0,0,0],[.36,.32,.32]], F:[[0,.02,.10,.42,.46],[.12,.40,.20,.08,.06,.14],[.97,.03,0,0,0],[.50,.28,.22]], X:[[.2,.4,.2,.12,.08],[.06,.16,.34,.22,.16,.06],[.6,.3,.08,.01,.01],[.55,.28,.17]]};
var FM_LOOK0=[2,2,0,0], FM_REAL=false;
/* v0.23 3D 선수가 저마다 다르게 보이도록: 겉모습을 정해 두지 않은 실존 선수도 (예전처럼 모두 같은 모습이 아니라) 국적 분포에서 선수마다 고르고,
   키(1 작은 ~ 5 큰)도 정해 두지 않았으면 포지션에 맞춰 고른다. fmLook 은 [피부 톤, 머리 모양, 머리 색, 수염, 축구화 색(0~9), 긴소매(0 · 1), 체격(1 마른 ~ 5 큰)] — 뒤 셋은 선수 ID 로 늘 같다 */
var FM_HT_POS={GK:4.4, CB:4.1, ST:3.4, DM:3.3, CM:3, AM:2.7, LB:2.6, RB:2.6, LW:2.5, RW:2.5}, FM_BW_POS={GK:3.5, CB:3.7, ST:3.2, DM:3.3, CM:3, AM:2.7, LB:2.7, RB:2.7, LW:2.4, RW:2.4}, FM_BOOT_W=[.28,.17,.12,.09,.09,.07,.06,.05,.04,.03];
function fmHt(p){ p=p.p||p; var b=fmBase(p.id); if(b && b.ht) return b.ht; var pos=(p.pos && p.pos[0]) || (b && b.pos && b.pos[0]) || 'CM'; return Math.max(1, Math.min(5, Math.round((FM_HT_POS[pos]||3)+(fmRng('ht|'+p.id)()-.5)*2.2))); }
function fmLookX(p){ var r=fmRng('lookx|'+p.id), b=fmBase(p.id), pos=(p.pos && p.pos[0]) || (b && b.pos && b.pos[0]) || 'CM', x=r(), bt=0; for(;bt<FM_BOOT_W.length-1;bt++){ x-=FM_BOOT_W[bt]; if(x<0) break; }
  return [bt, r()<.13?1:0, Math.max(1, Math.min(5, Math.round((FM_BW_POS[pos]||3)+(fmHt(p)-3)*.25+(r()-.5)*1.8)))]; }
function fmLook(p){ p=p.p||p; var d=p.d||{}, b0=fmBase(p.id), a;
  if(d.ap && d.ap.length>=3) a=[d.ap[0]|0, d.ap[1]|0, d.ap[2]|0, d.ap[3]|0]; else if(b0 && b0.ap) a=b0.ap.slice(0,4);
  else { var rg='X', k; for(k in FM_LOOK_R) if(FM_LOOK_R[k].indexOf(' '+p.nat+' ')>=0){ rg=k; break; }
    var r=fmRng('look|'+p.id), W=FM_LOOK_W[rg], pick=function(w){ var x=r(), i=0; for(;i<w.length-1;i++){ x-=w[i]; if(x<0) break; } return i; };
    var tone=pick(W[0])+1, hs=pick(W[1]), hc=pick(W[2]), bd=pick(W[3]); if(p.age>=34 && r()<.18) hc=4; if(p.age<=20 && bd===2) bd=r()<.5?0:1; a=[tone, hs, hc, bd]; }
  return a.concat(fmLookX(p)); }
/* 실존 선수 팩이 없을 때 쓰는 가상 선수 팩 */
function fmFakePack(n){ var r=fmRng('fakepack'), out=[], seen={}, P=['GK','CB','CB','LB','RB','DM','CM','CM','AM','LW','RW','ST','ST'], T=['spd','fin','pas','dri','def','aer','str','sta','cro','lon','set','cre','pos'];
  for(var i=0;i<n;i++){ var kr=r()<.45, nm, nat; if(kr){ nm=r.pick(FM_YN_L)+r.pick(FM_YN_F); nat='KR'; } else { var a=r.pick(FM_YN_X), b=r.pick(FM_YN_X); nm=a[0].split(' ')[0]+' '+b[0].split(' ').slice(1).join(' '); nat=a[1]; }
    if(seen[nm]){ i--; if(++seen[nm]>40){ nm+=' '+i; } else continue; } seen[nm]=1; var pos=P[i%P.length], age=17+r.i(18), ca=Math.round(fmClamp(72+r.g()*7+(r()<.06?9:0),56,93)), pa=age<25?Math.min(96,ca+r.i(12)):ca, tr=pos==='GK'?[r.pick(['ref','han','one','kic'])]:(r()<.7?[r.pick(T)]:[]);
    out.push(nm+'|'+pos+'|'+('0'+((FM_YEAR-age)%100)).slice(-2)+'|'+nat+'|'+ca+'|'+pa+'|'+tr.join(',')); } return out; }

/* ───────── 상금 · 경험치 설정 (v0.11.2) ─────────
   게임에 나오는 상금 · 수당 · 감독 경험치를 한곳에 모았다. 관리자가 리그마다 바꿀 수 있고(world.set.rw), 값이 없으면 기본값.
   모든 기기가 같은 리그 문서를 읽어 FMR(지금 값)을 만들고, 예전 상수(FM_LD_CAP · FM_TOUR_PAY · FM_AW_PRIZE …)도 FMR 로 다시 채운다(fmRwApply).
   바꾼 뒤 생기는 보상부터 적용 — 이미 받은 것은 그대로. 시즌 상금 · 시상식 · 이사회 보너스는 시즌이 끝날 때의 값.
   항목: [키, 이름, 단위, 기본값, 설명]   단위 — 억(0~500, 0.1) · XP(0~1000, 1) · 경기(0~50, 1) · 배(0~5, 0.1) */
var FM_RW_G=[
  ['ld','도전 래더','래더 경기 · 주간 순위',[
    ['ld_win','승리 상금','억',0.5],['ld_draw','무승부 상금','억',0.2],['ld_cap','하루 최대 상금','억',3,'승 · 무 상금을 합쳐 하루에 이만큼까지'],
    ['ld_wk1','주간 1위 상금','억',15,'매주 월요일, 지난주 래더 점수를 가장 많이 올린 감독'],['ld_wk2','주간 2위 상금','억',10],['ld_wk3','주간 3위 상금','억',5],
    ['ld_xp','경기 경험치','XP',6],['ld_xpw','승리 추가 경험치','XP',4],['ld_xpd','무승부 추가 경험치','XP',1],['ld_xpn','경험치 받는 하루 경기 수','경기',10]]],
  ['match','공식 경기 수입','리그 · 컵 · 챔스 경기마다',[
    ['gate_L','리그 홈 관중 수입','억',10],['gate_C','컵 홈 관중 수입','억',12],['gate_E','챔스 홈 관중 수입','억',14],['gate_st','경기장 단계마다 관중 수입 추가','억',3],
    ['win_L','리그 승리 수당','억',4],['win_CE','컵 · 챔스 승리 수당','억',6],['draw','무승부 수당','억',1.5]]],
  ['xp','감독 경험치','공식 경기 · 훈련 · 미션 · 시즌 순위',[
    ['xp_m','공식 경기 기본','XP',12],['xp_w','공식 경기 승리 추가','XP',8],['xp_d','공식 경기 무승부 추가','XP',3],['xp_g','골당 (최대 5골)','XP',1],['xp_cs','무실점 추가','XP',3],
    ['xp_trn','훈련 받기','XP',3],['xp_prep','경기 준비 훈련','XP',3],['xp_ms','오늘의 미션 보상 받기','XP',5],
    ['xp_rk','시즌 순위 (위에서부터 등수마다)','XP',5,'꼴찌 1배 · 1위는 구단 수만큼 곱함'],['xp_cup','컵 우승','XP',30],['xp_cl','챔피언스리그 우승','XP',40]]],
  ['season','시즌 상금','시즌이 끝날 때',[
    ['pz_1','리그 1위 상금','억',260],['pz_n','리그 꼴찌 상금','억',100,'그 사이 순위는 고르게 나눔 (0.54: 1위 300 → 260 · 꼴찌 50 → 100 — 격차 완화)'],['cup_w','컵 우승 상금','억',80],['cup_r','컵 준우승 상금','억',40],['sc_w','슈퍼컵 우승 상금','억',20,'시즌 2부터, 지난 시즌 리그 우승 vs 컵 우승'],['wc_b','급여 상한 — 기본(경기당)','억',6,'이사회가 정하는 선수단 급여 한도. 0이면 상한 없음. 지난 시즌 순위가 낮을수록 여유가 큼(0.54: 1~4위 +0.5억 · 5~8위 +0.8억 · 9위부터 +1.1억) · 시즌 처음 급여보다 1억은 늘 여유'],['wc_st','급여 상한 — 경기장 단계마다','억',0.5],['wx_u','급여 상한 올리기 — 경기당 0.1억에 드는 이적 예산','억',10,'감독이 구단 › 재정에서 이적 예산을 급여 예산으로 옮길 때의 값. 옮긴 돈은 묶여 있다가 되돌리면 그대로 돌아온다. 0이면 이 기능을 끔'],['wx_max','급여 상한 올리기 — 올릴 수 있는 최대(경기당)','억',3],
    ['goal_a','이사회 목표 보너스 — 우승 경쟁','억',32],['goal_b','이사회 목표 보너스 — 상위권 진입','억',26],['goal_c','이사회 목표 보너스 — 중위권 · 하위권 탈출','억',20],
    ['cl_mul','챔피언스리그 상금 배율','배',5,'참가 5억 · 리그 페이즈 승 2억 · 무 0.7억 · 1~4위 +6억 · 5~12위 +3억 · PO 4억 · 8강 6억 · 4강 9억 · 우승 25억에 곱함. 기본 5배(0.54: 6 → 5) → 우승 약 310억 · 준우승 약 185억 · 4강 약 140억 · 8강 약 95억']]],
  ['aw','시즌 시상식','시즌이 끝날 때 수상 구단에',[
    ['aw_p','올해의 선수','억',3],['aw_y','영플레이어','억',2],['aw_g','득점왕','억',2],['aw_a','도움왕','억',1.5],['aw_k','골든 글러브','억',2],['aw_xi','베스트 XI (선수 1명당)','억',0.5],['aw_m','올해의 감독','억',10],
    ['awx_m','올해의 감독 경험치','XP',100],['awx_p','올해의 선수 구단 경험치','XP',20]]],
  ['ms','오늘의 미션','미션 하나를 받을 때',[
    ['ms_play','공식 경기 1경기 치르기','억',1],['ms_play2','공식 경기 2경기 치르기','억',1.5],['ms_win','공식 경기 승리','억',1.5],['ms_win2','하루 2승','억',2.5],['ms_g3','공식 경기에서 합계 3골','억',1.5],
    ['ms_cs','무실점 경기','억',1.5],['ms_fr','친선전(도전장) 1경기','억',0.5],['ms_ld','도전 래더 1승','억',1],['ms_trn','훈련 2번 마치기','억',1],['ms_tour','원정 투어 3단계 통과','억',1.5]]],
  ['wc','주간 챌린지','달성하는 순간',[
    ['wc_em','쉬움 상금','억',4],['wc_ex','쉬움 경험치','XP',30],['wc_hm','어려움 상금','억',8],['wc_hx','어려움 경험치','XP',60]]],
  ['tour','원정 투어','단계를 처음 통과할 때 (하루 한 번씩)',[
    ['tour_1','1단계 상금','억',0.2],['tour_2','2단계 상금','억',0.3],['tour_3','3단계 상금','억',0.4],['tour_4','4단계 상금','억',0.5],['tour_5','5단계 상금','억',0.6],['tour_6','6단계 상금','억',0.8],['tour_7','7단계 상금','억',1],['tour_8','8단계 상금','억',1.2],
    ['tour_xp','경험치 (단계마다 × 단계)','XP',5]]],
  ['dr','셔플 드래프트','방 경기가 끝나고 받을 때 (상금은 하루 합계 상한까지)',[
    ['dr_1','우승 상금','억',3],['dr_2','준우승 상금','억',1.5],['dr_3','3위 상금','억',0.5],['dr_cap','하루 최대 상금','억',10,'그날 받은 셔플 드래프트 상금을 모두 더해 이만큼까지 (넘는 만큼은 들어오지 않음 · 0이면 상한 없음)'],['drx_1','우승 경험치','XP',30],['drx_2','준우승 경험치','XP',20],['drx_3','3위 경험치','XP',12],['drx_4','참가 경험치','XP',8]]],
  ['pv','맞대결','감독끼리 함께 보며 전술을 주고받는 경기',[
    ['pv_req','혼자 진행하기 전에 신청해야 하는 횟수','번',5,'공식 경기(리그 · 컵 · 챔스)의 상대가 감독이면 먼저 맞대결을 신청합니다. 이만큼 신청해도 성사되지 않으면(거절 · 1분 동안 수락 없음) 예전처럼 혼자 진행할 수 있습니다. 0이면 신청 없이 바로 혼자 진행할 수 있습니다'],['pv_sec','맞대결에서 경기 1분에 걸리는 시간','초',0.6,'맞대결은 이 빠르기 하나로만 진행합니다(혼자 볼 때의 ×1 과 같은 0.6초). 늘리면 서로 전술을 보고 대응할 시간이 길어집니다']]],
  ['ach','업적 · 구단','',[
    ['ach_m','업적 상금 배율','배',1,'업적마다 정해진 상금에 곱함 (올리면 새로 달성하는 업적부터)'],['ach_x','업적 경험치 배율','배',1],
    ['bud0','새 구단 시작 자금','억',80,'새로 창단하는 구단 · 새 리그부터']]]];
var FM_RW_U={'억':[0,500,.1], 'XP':[0,1000,1], '경기':[0,50,1], '배':[0,5,.1], '번':[0,20,1], '초':[0.4,3,.1]};
var FM_RW_D={}; FM_RW_G.forEach(function(g){ g[3].forEach(function(it){ FM_RW_D[it[0]]={k:it[0], g:g[0], n:it[1], u:it[2], def:it[3], note:it[4]||''}; }); });
var FMR={}; for(var _rk in FM_RW_D) FMR[_rk]=FM_RW_D[_rk].def;
function fmRwOk(k, v){ var d=FM_RW_D[k]; if(!d || typeof v!=='number' || !isFinite(v)) return false; var u=FM_RW_U[d.u]; return v>=u[0] && v<=u[1]; }
function fmRw(W, k){ var v=W && W.world && W.world.set && W.world.set.rw ? W.world.set.rw[k] : null; return fmRwOk(k, v) ? v : FM_RW_D[k].def; }
function fmRwRound(k, v){ var st=FM_RW_U[FM_RW_D[k].u][2]; return st>=1 ? Math.round(v) : Math.round(v*10)/10; }
/* 리그 값으로 FMR · 예전 상수를 다시 채운다 (리그 문서를 읽을 때마다) */
function fmRwApply(W){ var k; for(k in FM_RW_D) FMR[k]=fmRw(W, k);
  if(typeof FM_LD_WIN!=='undefined'){ FM_LD_WIN=FMR.ld_win; FM_LD_DRAW=FMR.ld_draw; FM_LD_CAP=FMR.ld_cap; FM_LD_XPN=FMR.ld_xpn; FM_LD_WK=[FMR.ld_wk1, FMR.ld_wk2, FMR.ld_wk3]; }
  if(typeof FM_TOUR_PAY!=='undefined') FM_TOUR_PAY=[1,2,3,4,5,6,7,8].map(function(i){ return FMR['tour_'+i]; });
  if(typeof FM_DR_PRIZE!=='undefined'){ FM_DR_PRIZE=[FMR.dr_1, FMR.dr_2, FMR.dr_3]; if(typeof FM_DR_CAP!=='undefined') FM_DR_CAP=FMR.dr_cap; FM_DR_XP=[FMR.drx_1, FMR.drx_2, FMR.drx_3, FMR.drx_4]; }
  if(typeof FM_WCH_PRIZE!=='undefined') FM_WCH_PRIZE=[[FMR.wc_em, FMR.wc_ex], [FMR.wc_hm, FMR.wc_hx]];
  if(typeof FM_AW_PRIZE!=='undefined'){ FM_AW_PRIZE={p:FMR.aw_p, y:FMR.aw_y, g:FMR.aw_g, a:FMR.aw_a, k:FMR.aw_k, m:FMR.aw_m, xi:FMR.aw_xi}; FM_AW_XP={m:FMR.awx_m, p:FMR.awx_p}; }
  if(typeof FM_MS!=='undefined') for(k in FM_MS) if(FM_RW_D['ms_'+k]) FM_MS[k][1]=FMR['ms_'+k];
  if(typeof FM_BUD0!=='undefined') FM_BUD0=FMR.bud0;
  if(typeof FM_ACH!=='undefined'){ FM_ACH.forEach(function(a){ if(!a._b) a._b=[a[4], a[5]]; a[4]=Math.round(a._b[0]*FMR.ach_x); a[5]=Math.round(a._b[1]*FMR.ach_m*10)/10; });
    if(typeof FM_LV_UNLOCK!=='undefined') FM_LV_UNLOCK.forEach(function(u){ var a=FM_ACH.filter(function(x){ return x[0]==='lv'+u[0]; })[0]; if(a) u[1]='업적 보너스 '+fmMoney(a[5])+(typeof fmAchItTxt==='function'?fmAchItTxt(a[0]):''); }); } }
/* 관리자: 값 바꾸기 · 기본값으로 (null) */
function fmRwSet(W, me, vals){ if(fmAdmin(W)!==me) return {err:'관리자만 바꿀 수 있습니다'}; var rw={}, n=0, k;
  for(k in (vals||{})){ if(!FM_RW_D[k]) continue; var v=vals[k]; if(v===null || v===''){ rw[k]=null; n++; continue; } v=+v; if(!fmRwOk(k, v)){ var u=FM_RW_U[FM_RW_D[k].u]; return {err:FM_RW_D[k].n+': '+u[0]+' ~ '+u[1]+' 사이로 적어 주세요'}; } v=fmRwRound(k, v); rw[k]=(v===FM_RW_D[k].def)?null:v; n++; }
  if(!n) return {err:'바뀐 값이 없습니다'}; return {patches:[{coll:'fm_world', id:'main', patch:{set:{rw:rw}}}], n:n}; }
function fmRwChanged(W){ var o=[]; for(var k in FM_RW_D) if(fmRw(W,k)!==FM_RW_D[k].def) o.push(k); return o; }

/* ───────── 경기 엔진: 분 단위 시뮬레이션 ───────── */
var FM_FORM={
 '4-4-2':[['GK',.5,.05],['LB',.12,.27],['CB',.36,.2],['CB',.64,.2],['RB',.88,.27],['LW',.12,.55,'WM'],['CM',.38,.5],['CM',.62,.5],['RW',.88,.55,'WM'],['ST',.38,.84],['ST',.62,.84]],
 '4-2-3-1':[['GK',.5,.05],['LB',.12,.27],['CB',.36,.2],['CB',.64,.2],['RB',.88,.27],['DM',.38,.42],['DM',.62,.42],['LW',.14,.67],['AM',.5,.66],['RW',.86,.67],['ST',.5,.87]],
 '4-3-3':[['GK',.5,.05],['LB',.12,.27],['CB',.36,.2],['CB',.64,.2],['RB',.88,.27],['DM',.5,.4],['CM',.32,.54],['CM',.68,.54],['LW',.14,.78],['RW',.86,.78],['ST',.5,.87]],
 '4-1-4-1':[['GK',.5,.05],['LB',.12,.27],['CB',.36,.2],['CB',.64,.2],['RB',.88,.27],['DM',.5,.38],['LW',.12,.6,'WM'],['CM',.38,.56],['CM',.62,.56],['RW',.88,.6,'WM'],['ST',.5,.86]],
 '4-3-1-2':[['GK',.5,.05],['LB',.12,.27],['CB',.36,.2],['CB',.64,.2],['RB',.88,.27],['CM',.28,.48],['DM',.5,.42],['CM',.72,.48],['AM',.5,.66],['ST',.38,.85],['ST',.62,.85]],
 '3-5-2':[['GK',.5,.05],['CB',.28,.2],['CB',.5,.18],['CB',.72,.2],['LB',.08,.5,'WB'],['RB',.92,.5,'WB'],['DM',.5,.4],['CM',.34,.55],['CM',.66,.55],['ST',.38,.84],['ST',.62,.84]],
 '3-4-3':[['GK',.5,.05],['CB',.28,.2],['CB',.5,.18],['CB',.72,.2],['LB',.08,.5,'WB'],['CM',.38,.48],['CM',.62,.48],['RB',.92,.5,'WB'],['LW',.16,.78],['RW',.84,.78],['ST',.5,.87]],
 '5-3-2':[['GK',.5,.05],['LB',.08,.32,'WB'],['CB',.28,.2],['CB',.5,.18],['CB',.72,.2],['RB',.92,.32,'WB'],['CM',.3,.52],['DM',.5,.45],['CM',.7,.52],['ST',.38,.84],['ST',.62,.84]]
};
/* ── 직접 만든 포메이션 (v0.10.6) — FM 처럼 정해진 자리 칸에 선수를 놓는다 (골키퍼 고정 + 칸 하나에 한 명)
   가로 5칸(왼쪽 0 ~ 오른쪽 4) × 세로 5줄(D 수비 · W 수비형 미드/윙백 · M 미드필드 · A 공격형 미드/윙어 · S 공격수, S 는 가운데 3칸만)
   tac.form = 'C:이름'(이름 = 줄마다 인원, 예 4-2-3-1), tac.cs = 골키퍼를 뺀 10명의 칸 (선발 xi[1..10] 과 같은 순서) */
var FM_CELL={
 D0:['LB',.1,.23],D1:['CB',.3,.2],D2:['CB',.5,.2],D3:['CB',.7,.2],D4:['RB',.9,.23],
 W0:['LB',.1,.4,'WB'],W1:['DM',.3,.38],W2:['DM',.5,.38],W3:['DM',.7,.38],W4:['RB',.9,.4,'WB'],
 M0:['LW',.1,.55,'WM'],M1:['CM',.3,.54],M2:['CM',.5,.54],M3:['CM',.7,.54],M4:['RW',.9,.55,'WM'],
 A0:['LW',.1,.71],A1:['AM',.3,.7],A2:['AM',.5,.7],A3:['AM',.7,.7],A4:['RW',.9,.71],
 S1:['ST',.3,.86],S2:['ST',.5,.86],S3:['ST',.7,.86]};
var FM_CELL_KR={D0:'LB',D1:'CB',D2:'CB',D3:'CB',D4:'RB',W0:'LWB',W1:'DM',W2:'DM',W3:'DM',W4:'RWB',M0:'LM',M1:'CM',M2:'CM',M3:'CM',M4:'RM',A0:'LW',A1:'AM',A2:'AM',A3:'AM',A4:'RW',S1:'ST',S2:'ST',S3:'ST'};
function fmCsOk(cs){ if(!Array.isArray(cs) || cs.length!==10) return false; var seen={}; for(var i=0;i<10;i++){ if(!FM_CELL[cs[i]] || seen[cs[i]]) return false; seen[cs[i]]=1; } return true; }
function fmCsSlots(cs){ return [['GK',.5,.04]].concat(cs.map(function(k){ return FM_CELL[k].slice(); })); }
function fmCsName(cs){ var n={D:0,W:0,M:0,A:0,S:0}; (cs||[]).forEach(function(k){ n[k.charAt(0)]++; }); return ['D','W','M','A','S'].map(function(r){ return n[r]; }).filter(Boolean).join('-'); }



/* 정해진 포메이션(또는 아무 자리 목록) → 칸 10개: 자리 이름으로 줄을, 가로 위치로 칸을 정하고 겹치면 가까운 빈칸 */
function fmCsFrom(slots){ var out=[], used={}, rows=['D','W','M','A','S'];
  (slots||[]).slice(1,11).forEach(function(s){ var pos=s[0], wk=s[3], x=s[1], y=s[2], row, col=x<.2?0:(x<.4?1:(x<.6?2:(x<.8?3:4)));
    if(pos==='ST') row='S'; else if(pos==='AM') row='A'; else if(pos==='CM') row='M'; else if(pos==='DM') row='W'; else if(pos==='CB') row='D';
    else if(pos==='LB'||pos==='RB') row=(wk==='WB'||y>=.3)?'W':'D'; else if(pos==='LW'||pos==='RW') row=(wk==='WM'||y<.62)?'M':'A'; else row='M';
    if(pos==='LB'||pos==='LW') col=0; else if(pos==='RB'||pos==='RW') col=4; else col=Math.max(1,Math.min(3,col));
    var k=row+col;
    if(used[k] || !FM_CELL[k]){ var best=null, bd=1e9; Object.keys(FM_CELL).forEach(function(c){ if(used[c]) return; var d=Math.abs(rows.indexOf(c.charAt(0))-rows.indexOf(row))*3+Math.abs(+c.charAt(1)-col); if(d<bd){ bd=d; best=c; } }); k=best; }
    used[k]=1; out.push(k); });
  return out; }
/* ── 자유 포메이션 (v0.10.7) — 선수를 경기장 아무 곳에나 놓는다 ──
   tac.fp = [[x, y] × 10] (골키퍼 제외, 선발 1~10번 순서) · x 0 왼쪽 ~ 1 오른쪽 · y 0 우리 골문 ~ 1 상대 골문. (v0.10.6 의 칸 tac.cs 도 그대로 읽는다)
   · 자리 이름(적응도 · 역할 목록)은 놓인 구역으로 정한다: 가운데 CB · DM · CM · AM · ST, 측면 LB · LWB · LM · LW (오른쪽도 같게)
   · 팀 기여(점유 · 공격 · 수비 · 슈팅 비중)는 높이와 측면 정도에 따라 이웃 자리 사이를 부드럽게 섞는다 — 조금만 올려도 공격이 조금 늘고 수비가 조금 준다 */
var FM_FP_C=[['CB',.2],['DM',.38],['CM',.54],['AM',.7],['ST',.86]], FM_FP_W=[['LB',.25],['WB',.42],['WM',.56],['LW',.72]], FM_FP_BOX=[.09,.91,.12,.92];
function fmFpClamp(p){ return [Math.round(fmClamp(+p[0]||.5, FM_FP_BOX[0], FM_FP_BOX[1])*1000)/1000, Math.round(fmClamp(+p[1]||.5, FM_FP_BOX[2], FM_FP_BOX[3])*1000)/1000]; }
function fmFpOk(fp){ return Array.isArray(fp) && fp.length===10 && fp.every(function(p){ return Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]) && p[0]>=0 && p[0]<=1 && p[1]>=0 && p[1]<=1; }); }
/* 구역 → {pos 적응 · 역할용, kr 보이는 이름, r 이름 셀 때의 줄(D W M A S)} */
function fmFpZone(x, y){ var L=x<.5; if(Math.abs(x-.5)>=.28){ if(y<.335) return {pos:L?'LB':'RB', kr:L?'LB':'RB', r:'D'}; if(y<.49) return {pos:L?'LB':'RB', kr:L?'LWB':'RWB', r:'W'}; if(y<.64) return {pos:L?'LW':'RW', kr:L?'LM':'RM', r:'M'}; return {pos:L?'LW':'RW', kr:L?'LW':'RW', r:'A'}; }
  if(y<.29) return {pos:'CB', kr:'CB', r:'D'}; if(y<.46) return {pos:'DM', kr:'DM', r:'W'}; if(y<.62) return {pos:'CM', kr:'CM', r:'M'}; if(y<.78) return {pos:'AM', kr:'AM', r:'A'}; return {pos:'ST', kr:'ST', r:'S'}; }
function fmFpLane(A, y, T){ if(y<=A[0][1]) return T[A[0][0]]; var n=A.length; if(y>=A[n-1][1]) return T[A[n-1][0]]; for(var i=0;i<n-1;i++){ var a=A[i], b=A[i+1]; if(y<=b[1]){ var t=(y-a[1])/(b[1]-a[1]); return T[a[0]]*(1-t)+T[b[0]]*t; } } return T[A[n-1][0]]; }
/* 그 자리의 기여 가중치를 표(FM_WC · FM_WA · FM_WD · FM_SHW)에 'F가로_세로' 키로 한 번 만들어 둔다 */
function fmFpKey(x, y){ var xr=Math.round(x*100), yr=Math.round(y*100), k='F'+xr+'_'+yr; if(FM_WC[k]==null){ var w=fmClamp((Math.abs(xr/100-.5)-.2)/.15, 0, 1), yy=yr/100;
    [FM_WC, FM_WA, FM_WD, FM_SHW].forEach(function(T){ T[k]=Math.round((fmFpLane(FM_FP_C, yy, T)*(1-w)+fmFpLane(FM_FP_W, yy, T)*w)*1000)/1000; }); } return k; }
function fmFpSlot(p){ var x=p[0], y=p[1], z=fmFpZone(x, y); return [z.pos, x, y, fmFpKey(x, y)]; }
function fmTacFp(tac){ if(!tac) return null; if(fmFpOk(tac.fp)) return tac.fp; if(fmCsOk(tac.cs)) return tac.cs.map(function(k){ return [FM_CELL[k][1], FM_CELL[k][2]]; }); return null; }
function fmFpName(fp){ var n={D:0,W:0,M:0,A:0,S:0}; (fp||[]).forEach(function(p){ n[fmFpZone(p[0],p[1]).r]++; }); return ['D','W','M','A','S'].map(function(r){ return n[r]; }).filter(Boolean).join('-'); }
function fmFpFrom(slots){ return (slots||[]).slice(1,11).map(function(s){ return fmFpClamp([s[1], s[2]]); }); }
function fmIsCustom(tac){ return !!(tac && typeof tac.form==='string' && tac.form.indexOf('C:')===0 && fmTacFp(tac)); }
function fmSlots(tac){ return fmIsCustom(tac)?[['GK',.5,.04]].concat(fmTacFp(tac).map(fmFpSlot)):(FM_FORM[tac&&tac.form]||FM_FORM['4-4-2']); }
function fmFormNm(tac){ return fmIsCustom(tac)?fmFpName(fmTacFp(tac))+' (직접)':((tac&&FM_FORM[tac.form])?tac.form:'4-4-2'); }
var FM_TAC0={form:'4-4-2',ment:2,tempo:1,pass:1,width:1,press:1,line:1,tackle:1,trans:1,dtrans:1,focus:1,final:1,gk:1};
var FM_TAC_KEYS=['ment','tempo','pass','width','press','line','tackle','trans','dtrans','focus','final','gk'];
var FM_TAC_KR={ment:['멘탈리티',['매우 수비적','수비적','균형','공격적','매우 공격적']],tempo:['템포',['느리게','보통','빠르게']],pass:['패스',['짧게','혼합','길게']],width:['공격 폭',['좁게','보통','넓게']],press:['압박',['낮게','보통','강하게']],line:['수비 라인',['낮게','보통','높게']],tackle:['태클',['조심스럽게','보통','거칠게']],trans:['공격 전환',['역습','기본','지공']],dtrans:['수비 전환',['즉시 압박','기본','재정비']],focus:['공격 방향',['왼쪽','균형','오른쪽']],final:['마무리',['박스 안까지','균형','과감히 슛']],gk:['골킥',['짧게','섞어서','길게']]};
var FM_TAC_TIP={trans:'역습: 빼앗자마자 빠르게(역습 기회↑ 점유↓) · 지공: 천천히 만들어 간다(점유↑ 역습↓)', dtrans:'즉시 압박: 잃은 자리에서 바로 압박(점유↑ 체력 소모↑, 뚫리면 역습 위험) · 재정비: 내려서 자리를 잡는다(상대 역습↓ 점유↓)', focus:'그쪽 측면 선수의 공격 비중이 커진다. 강한 쪽으로 몰아 주면 효과적', final:'박스 안까지: 기회는 줄지만 질이 좋다 · 과감히 슛: 기회는 늘지만 질이 낮다', gk:'짧게: 점유↑ (상대 압박이 강하면 오히려 불리) · 길게: 압박을 피하지만 점유↓'};
var FM_WC={GK:.1,CB:.35,LB:.5,RB:.5,WB:.62,DM:1,CM:1,AM:.85,WM:.72,LW:.55,RW:.55,ST:.35}, FM_WA={GK:0,CB:.1,LB:.35,RB:.35,WB:.7,DM:.3,CM:.65,AM:1.05,WM:.85,LW:1.05,RW:1.05,ST:1.2}, FM_WD={GK:0,CB:1.2,LB:.9,RB:.9,WB:.72,DM:.8,CM:.45,AM:.15,WM:.42,LW:.22,RW:.22,ST:.1};
/* 선수 역할 (FM26/27 의 역할 이름을 따른다). 자리 계열마다 첫 번째가 기본. c·a·d = 점유·공격·수비 기여 변화, sh·as = 슛·도움에 관여하는 비중, w = 팀 공격 유형에 더해지는 값, key = 이 역할에 중요한 능력치(적합도) */
var FM_ROLE_FAM={GK:'GK',CB:'CB',LB:'FB',RB:'FB',DM:'DM',CM:'CM',AM:'AM',LW:'W',RW:'W',ST:'ST'};
var FM_ROLES={
 GK:[{k:'gk',n:'골키퍼',t:'기본에 충실한 골키퍼',key:['ref','han','pos']},{k:'bpg',n:'볼 플레잉 골키퍼',t:'후방 빌드업에 가담. 점유가 오르지만 선방은 조금 불안',c:1.6,g:-.03,key:['pas','kic','cmp','fir']},{k:'nng',n:'노 논센스 골키퍼',t:'위험한 패스를 하지 않고 멀리 찬다. 선방 안정, 점유 감소',c:-.6,g:.025,key:['ref','han','com','aer']}],
 CB:[{k:'cb',n:'센터백',t:'자리를 지키며 막는다',key:['tck','mar','pos','str']},{k:'bpd',n:'볼 플레잉 센터백',t:'뒤에서 패스로 풀어 나간다. 점유↑ 수비 조금↓',c:.3,d:-.05,key:['pas','cmp','vis','fir']},{k:'ocb',n:'오버래핑 센터백',t:'측면으로 올라가 공격에 가담. 공격↑ 수비↓',a:1.2,d:-.09,w:{cross:.05},key:['pac','sta','cro','dri']}],
 FB:[{k:'fb',n:'풀백',t:'공격과 수비의 균형',key:['tck','pos','sta','cro']},{k:'awb',n:'어드밴스드 윙백',t:'높이 올라가 크로스를 올린다. 공격↑ 수비↓',a:.55,d:-.14,as:1.6,w:{cross:.09},key:['cro','pac','sta','dri']},{k:'iwb',n:'인사이드 윙백',t:'안쪽으로 좁혀 미드필더처럼 뛴다. 점유↑ 측면 공격↓',c:.38,a:-.25,as:.5,key:['pas','dec','fir','pos']},{k:'pwb',n:'플레이메이킹 윙백',t:'측면에서 경기를 조율한다. 점유·창조↑ 수비↓',c:.25,a:.2,d:-.1,as:1.4,key:['pas','vis','tec','cro']}],
 DM:[{k:'dm',n:'수비형 미드필더',t:'수비 앞을 지킨다',key:['tck','pos','ant','wor']},{k:'dlp',n:'딥라잉 플레이메이커',t:'낮은 위치에서 공을 배급한다. 점유↑ 수비↓',c:.16,d:-.12,as:1.5,key:['pas','vis','cmp','dec']},{k:'pdm',n:'프레싱 수비형 미드필더',t:'앞으로 나가 공을 빼앗는다. 수비↑ 체력 소모↑',d:.14,c:-.04,tire:.03,key:['tck','wor','sta','agg']}],
 CM:[{k:'cm',n:'중앙 미드필더',t:'공수 균형',key:['pas','tck','sta','dec']},{k:'mpm',n:'미드필드 플레이메이커',t:'중원의 지휘자. 점유·도움↑ 수비↓',c:.15,d:-.14,as:1.6,key:['pas','vis','fir','cmp']},{k:'b2b',n:'박스 투 박스',t:'양쪽 박스를 오간다. 공격·수비↑ 점유↓ 체력 소모↑',a:.16,d:.1,c:-.1,sh:1.4,tire:.03,key:['sta','wor','otb','tck']},{k:'pcm',n:'프레싱 중앙 미드필더',t:'공을 따내는 역할. 수비↑ 공격↓',d:.2,a:-.14,key:['tck','wor','agg','ant']}],
 AM:[{k:'am',n:'공격형 미드필더',t:'공격의 연결 고리',key:['pas','tec','otb','vis']},{k:'apm',n:'어드밴스드 플레이메이커',t:'마지막 패스를 찌른다. 도움↑ 슛↓',c:.1,as:1.7,sh:.7,w:{through:.08},key:['vis','pas','tec','dec']},{k:'ss',n:'섀도 스트라이커',t:'공격수 뒤에서 침투해 득점한다. 슛↑ 점유↓',a:.12,c:-.12,sh:1.6,as:.7,w:{through:.05},key:['fin','otb','cmp','acc']}],
 W:[{k:'w',n:'윙어',t:'측면을 파고들어 크로스',as:1.3,w:{cross:.08},key:['cro','pac','dri','acc']},{k:'if',n:'인사이드 포워드',t:'안쪽으로 잘라 들어와 슛',sh:1.5,as:.8,w:{dribble:.09,cross:-.05},key:['fin','dri','acc','lon']},{k:'wf',n:'와이드 포워드',t:'측면 공격수처럼 뒷공간을 노린다. 공격↑ 수비↓',a:.1,d:-.3,sh:1.3,w:{through:.06,counter:.04},key:['otb','pac','fin','acc']}],
 ST:[{k:'cf',n:'센터 포워드',t:'득점과 연계를 고루',key:['fin','otb','cmp','fir']},{k:'tf',n:'타깃 포워드',t:'공중볼과 몸싸움으로 버틴다. 크로스·긴 공에 강함',w:{cross:.14,long:.04},sh:1.1,key:['hea','jum','str','fin']},{k:'chf',n:'채널 포워드',t:'수비 사이 공간으로 뛰어든다. 침투·역습에 강함',w:{through:.13,counter:.06},key:['pac','acc','otb','fin']},{k:'f9',n:'폴스 나인',t:'내려와서 연결한다. 점유·도움↑ 득점↓',c:.9,a:-.06,sh:.65,as:1.9,key:['pas','vis','tec','fir']}]
};
function fmRoleList(pos){ return FM_ROLES[FM_ROLE_FAM[pos]||pos]||FM_ROLES.CM; }
function fmRoleOf(tac, si, pos){ var L=fmRoleList(pos), k=tac && tac.roles && tac.roles[si], i; if(k) for(i=0;i<L.length;i++) if(L[i].k===k) return L[i]; return L[0]; }
/* 역할 적합도 0.2~1.3: 중요한 능력치 평균이 15 면 1 */
function fmRoleFit(p, role){ if(!role || !role.key) return 1; var s=0; role.key.forEach(function(k){ s+=p.a[FM_AI[k]]; }); return fmClamp((s/role.key.length-9)/6, 0.2, 1.3); }
var FM_ROLE_K=.3, FM_ROLE_W=.3, FM_ROLE_S=.4;      /* 역할 효과 크기 배율: 점유 · 공격 · 수비 / 공격 유형 (v0.12 밸런스) */
function fmRoleM(x, f){ var v=x.role?(x.role[f]||0):0; v*=FM_ROLE_K; return 1+(v>0?v*Math.min(1.1, x.rfit==null?1:x.rfit):v); }      /* 좋아지는 쪽은 적합도만큼, 나빠지는 쪽은 그대로 */
var FM_SHW={GK:0,CB:.3,LB:.5,RB:.5,WB:.9,WM:2.2,DM:.6,CM:1.5,AM:3,LW:3,RW:3,ST:5};
function fmAv(a){ var s=0; for(var i=1;i<arguments.length;i++) s+=a[FM_AI[arguments[i]]]; return s/(arguments.length-1); }
function fmSlotScore(p, pos){ return fmCaAt(p.a,pos)*fmFam(p.pos,pos)*(0.75+0.25*p.cond/100); }
/* 최적 선발 · 벤치 */
function fmAutoXI(players, form){
  var slots=Array.isArray(form)?form:(FM_FORM[form]||FM_FORM['4-4-2']), pool=players.filter(function(p){ return !p.inj && !p.sus; }), xi=[], used={}, left=slots.map(function(_,i){ return i; });
  while(left.length){ var b=-1, bs=-1, bp=null; left.forEach(function(si){ pool.forEach(function(p){ if(used[p.id]) return; var s=fmSlotScore(p, slots[si][0]); if(s>bs){ bs=s; b=si; bp=p; } }); }); if(!bp) break; xi[b]=bp.id; used[bp.id]=1; left.splice(left.indexOf(b),1); }
  var rest=pool.filter(function(p){ return !used[p.id]; }).sort(function(a,b){ return b.ca*(0.7+0.3*b.cond/100)-a.ca*(0.7+0.3*a.cond/100); }), bn=[], gk=rest.filter(function(p){ return p.pos[0]==='GK'; })[0];
  if(gk) bn.push(gk.id); rest.forEach(function(p){ if(bn.length<9 && bn.indexOf(p.id)<0 && (p.pos[0]!=='GK')) bn.push(p.id); });
  for(var i=0;i<slots.length;i++) if(!xi[i]) xi[i]=null;
  return {xi:xi, bn:bn};
}
/* 구단 상태 → 경기에 나설 한쪽 */
function fmSide(o){ /* o:{cid,name,col,tac,players:[P],xi,bn,auto} */
  var tac=Object.assign({}, FM_TAC0, o.tac||{}), slots=fmSlots(tac), by={}; delete tac.gp;      /* 경기 계획은 v73.js 가 S.gp 로 따로 얹는다 */ o.players.forEach(function(p){ by[p.id]=p; });
  var ok=function(id){ var p=by[id]; return p && !p.inj && !p.sus; }, xi=(o.xi||[]).slice(0,11), cnt=xi.filter(ok).length, seen={};
  if(cnt<11 || xi.length<11 || o.autoPick){ var au=fmAutoXI(o.players, slots); if(cnt<8 || o.autoPick){ xi=au.xi; o.bn=au.bn; } else { var free=au.xi.concat(au.bn).filter(function(id){ return id && xi.indexOf(id)<0; }); for(var i=0;i<11;i++) if(!ok(xi[i])){ var best=null, bs=-1; free.forEach(function(id){ var s=fmSlotScore(by[id], slots[i][0]); if(s>bs){ bs=s; best=id; } }); xi[i]=best; if(best) free.splice(free.indexOf(best),1); } } }
  var mk=function(id, si){ var p=by[id]; if(!p) return null; return {id:id, n:p.n, p:p, si:si, pos:si==null?null:slots[si][0], wk:si==null?null:(slots[si][3]||slots[si][0]), fam:si==null?1:fmFam(p.pos, slots[si][0]), role:si==null?null:fmRoleOf(tac, si, slots[si][0]), cond:p.cond, mor:p.mor, rt:6.4, g:0, as:0, sh:0, yc:0, rc:0, in:0, out:null, inj:0}; };
  var on=xi.map(function(id,i){ if(id && seen[id]) return null; if(id) seen[id]=1; return mk(id,i); });
  var bench=(o.bn||[]).filter(function(id){ return ok(id) && !seen[id]; }).slice(0,9).map(function(id){ seen[id]=1; return mk(id,null); });
  if(typeof fmChemOn==='function') fmChemOn(on, o);      /* v0.16 팀 케미: 같은 국가대표 · 같은 실제 소속 클럽 선발 5 / 8 / 11명 */
  if(typeof fmPtOn==='function') fmPtOn(on);      /* v0.14.2 파트너 → v0.49 조합 효과: 함께 선발이면 특성 능력치 + (얹는 것은 fmChemAllOn) */
  on.forEach(function(x){ if(x) x.p1=x.p; });      /* v0.40 자리에 따라 달라지는 효과(주발 · 키)가 붙기 전의 능력치 — 경기 중에 자리를 옮기면(fmMatchPreset) 여기서부터 다시 계산한다 */
  if(typeof fmFootOn==='function') fmFootOn(on);
  if(typeof fmBodyOn==='function') fmBodyOn(on);      /* v0.29 키 · 몸무게: 공중전 · 몸싸움 */      /* v0.28.1 주발 · 약한 발: 약한 발 숫자 · 측면 자리의 발 방향 */
  if(typeof fmChemAllOn==='function') fmChemAllOn(on);      /* v0.38 팀 케미의 전체 몫(케미 숫자만큼 모든 능력치) — 다른 효과가 붙은 뒤 마지막에 */
  on.forEach(function(x){ if(x) x.rfit=fmRoleFit(x.p, x.role); });
  var oopMv=fmOopMap(tac, slots, on);
  var tk=tac.tk||{}, cap=tac.cap, capx=null; on.forEach(function(x){ if(x && x.id===cap) capx=x; }); if(!capx) on.forEach(function(x){ if(x && (!capx || x.p.a[20]>capx.p.a[20])) capx=x; });      /* 주장을 정하지 않았으면 리더십이 가장 높은 선발 선수 */
  return {cid:o.cid, name:o.name, col:o.col||'#C8102E', tac:tac, slots:slots, on:on, bench:bench, off:[], subs:0, auto:!!o.auto, R:null, tk:{pk:tk.pk||'', fk:tk.fk||'', ck:tk.ck||''}, cap:capx?capx.id:'', mv:oopMv};
}
/* 수비 시 포메이션(tac.oop): 공격 대형의 선수들을 수비 대형 자리에 가장 가까운 순서로 짝짓는다 → x.dpos · x.dwk · x.dfam. 돌려주는 값은 평균 이동 거리(경기장 길이 대비) */
function fmOopMap(tac, slots, on){ on.forEach(function(x){ if(x){ x.dpos=null; x.dwk=null; x.dfam=null; x.dxy=null; } }); var os=tac.oop && tac.oop!==tac.form && FM_FORM[tac.oop]; if(!os) return 0; var pairs=[], ti={}, tj={}, sum=0, n=0;
  on.forEach(function(x,i){ if(!x) return; os.forEach(function(s,j){ pairs.push([Math.hypot(slots[i][1]-s[1], slots[i][2]-s[2])+((slots[i][0]==='GK')!==(s[0]==='GK')?9:0), i, j]); }); }); pairs.sort(function(a,b){ return a[0]-b[0]; });
  pairs.forEach(function(p){ if(ti[p[1]] || tj[p[2]]) return; ti[p[1]]=1; tj[p[2]]=1; var x=on[p[1]], s=os[p[2]]; x.dpos=s[0]; x.dwk=s[3]||s[0]; x.dfam=fmFam(x.p.pos, s[0]); x.dxy=[s[1],s[2]]; if(s[0]!=='GK'){ sum+=p[0]; n++; } }); return n?sum/n:0; }
function fmRate(S){ /* 팀 지표 */
  var c=0, at=0, df=0, gk=3, pa=0, pn=0, pd=0, pdn=0, dsum=0, dn=0, n=0, rw={}, fo=S.tac.focus;
  S.on.forEach(function(x){ if(!x) return; n++; var a=x.p.a, f=x.fam*(0.72+0.28*x.cond/100)*(0.96+0.08*x.mor/100)*(x.p.sp!=null?0.96+0.05*x.p.sp/100:1), pos=x.pos;      /* 경기 감각: 20이면 -3%, 100이면 +1% */
    x.f=f; if(x.role && x.role.w) for(var wk0 in x.role.w) rw[wk0]=(rw[wk0]||0)+x.role.w[wk0]*FM_ROLE_W*(x.role.w[wk0]>0?Math.min(1.1, x.rfit==null?1:x.rfit):1);
    if(pos==='GK'){ gk=f*fmAv(a,'ref','han','one','aer','com','pos')*(1+(x.role&&x.role.g||0)); x.dfn=gk; x.cre=f*fmAv(a,'pas','kic'); x.thr=1; c+=FM_WC.GK*f*fmAv(a,'pas','kic','dec')*fmRoleM(x,'c'); return; }
    var ps=f*fmAv(a,'pas','fir','vis','dec','tec','cmp'), wn=f*fmAv(a,'tck','ant','wor','sta','pos','agg');
    x.cre=f*fmAv(a,'vis','pas','dri','tec','otb','cro'); x.thr=f*fmAv(a,'fin','cmp','otb','pac','acc','dri'); x.dfn=f*(fmAv(a,'tck','mar','pos','ant','str','dec')*0.88+a[21]*0.12);
    if(x.oiK){ if(x.oiK==='mk') x.thr*=.88; else if(x.oiK==='pr'){ x.cre*=.88; ps*=.94; } else if(x.oiK==='tk'){ x.thr*=.94; x.cre*=.94; } }      /* 상대가 이 선수에게 건 지시 (v0.10) */
    var wk=x.wk||pos, sdF=(fo===1||fo==null)?1:(((fo===0 && (pos==='LW'||pos==='LB'))||(fo===2 && (pos==='RW'||pos==='RB')))?1.14:(((pos==='LW'||pos==='LB'||pos==='RW'||pos==='RB'))?0.93:1));      /* 공격 방향: 그쪽 측면의 비중을 키운다 */
    var dwk=x.dwk||wk, dps=x.dpos||pos, dfn2=x.dpos?x.dfn/Math.max(.3,x.fam)*x.dfam:x.dfn;      /* 수비는 수비 대형의 자리 · 그 자리 적응도로 */
    c+=FM_WC[wk]*(0.6*ps+0.4*wn)*fmRoleM(x,'c'); at+=FM_WA[wk]*(0.5*x.cre+0.5*x.thr)*fmRoleM(x,'a')*sdF; df+=FM_WD[dwk]*dfn2*fmRoleM(x,'d');
    if(pos==='ST'||pos==='LW'||pos==='RW'){ pa+=a[21]*f; pn++; } if(dps==='CB'||dps==='LB'||dps==='RB'){ pd+=a[21]*f; pdn++; dsum+=dfn2; dn++; } });
  var t=S.tac; S.rw=rw; c*=(1+(t.press-1)*0.05)*(1+(t.line-1)*0.03)*(t.pass===0?1.04:(t.pass===2?0.95:1))*(t.trans===0?0.97:(t.trans===2?1.03:1))*(t.dtrans===0?1.04:(t.dtrans===2?0.98:1)); if(t.dtrans===2) df*=1.02; at*=1+(t.ment-2)*0.05; df*=(1-(t.ment-2)*0.04)*(1+(1-t.line)*0.02);
  if(S.nOi) df*=1-.012*S.nOi.mk;      /* 타이트 마크에 사람을 붙이면 수비 조직이 조금 흐트러진다 */
  if(S.prep){ if(S.prep.press && t.press>=1) c*=1.03; if(S.prep.block && (t.line===0||t.ment<=1)) df*=1.04; if(S.prep.build && t.pass<=1) c*=1.035; }      /* 경기 준비 훈련 (v0.10) */
  if(S.te!=null){ var fe=0.965+0.05*S.te+(S.cx||0)/100*0.012*S.te; c*=fe; at*=fe; }      /* 전술 효과 (v0.10): 이해도 · 선수 능력 · 선수 동의 · 상대 정보 */
  else if(S.famT!=null){ var ff=0.965+0.045*S.famT; c*=ff; at*=ff; }      /* 전술 숙련도: 같은 포메이션을 오래 쓸수록 손발이 맞는다 */
  if(S.bx){ c*=1+(S.bx.c||0); at*=1+(S.bx.a||0); df*=1+(S.bx.d||0); }      /* 터치라인 지시 (잠깐 동안) */
  S.R={ctrl:Math.max(1,c), att:Math.max(1,at), def:Math.max(1,df), gk:gk, pace:pn?pa/pn:10, dpace:pdn?pd/pdn:10, dline:dn?dsum/dn:8, n:n}; return S.R;
}
/* 성향 여섯 가지: 멘탈리티 · 압박 · 라인 · 템포 · 패스 · 폭 */
function fmTacSt(t){ t=t||{}; return [t.ment, t.press, t.line, t.tempo, t.pass, t.width]; }
function fmMatchNew(o){ /* o:{home,away(fmSide 결과),seed,cup,neutral,kind} */
  var M={T:[o.home,o.away], rng:fmRng(o.seed), seed:o.seed, cup:!!o.cup, neutral:!!o.neutral, agg:o.agg||null, kind:o.kind||'L', E2:FM_E2, min:0, score:[0,0], ev:[], sc:[], done:false, et:false, pk:null,
    st:{pos:[0,0],sh:[0,0],sot:[0,0],xg:[0,0],fo:[0,0],co:[0,0],yc:[0,0],rc:[0,0],of:[0,0]}, carry:null};
  if(typeof fmMatchHook==='function') fmMatchHook(M, o);
  M.T.forEach(function(S){ S.k0=fmTacSt(S.tac); });      /* v0.77 킥오프 때의 성향 — 상대 분석 보고서용(world.js fmLxOf) */
  [o.home,o.away].forEach(function(S){ var cx=null; S.on.forEach(function(x){ if(x && x.id===S.cap) cx=x; }); if(cx){ var dm=fmClamp((cx.p.a[20]-11)*0.4, -2, 3.5); S.on.forEach(function(x){ if(x) x.mor=fmClamp(x.mor+dm,5,100); }); } });      /* 주장의 리더십이 팀 사기에 스민다 */
  fmRate(M.T[0]); fmRate(M.T[1]); M.rs=[[0,0,0],[0,0,0]]; M.rn=0; M.c0=[fmOnCond(M.T[0]), fmOnCond(M.T[1])];      /* v0.60 코치 리뷰용 */
  fmEv(M,{t:'ko',txt:'경기 시작! '+M.T[0].name+' 대 '+M.T[1].name}); return M; }
function fmOnCond(S){ var s=0, n=0; S.on.forEach(function(x){ if(x && x.pos!=='GK'){ s+=x.cond; n++; } }); return n?s/n:0; }
function fmEv(M,e){ e.m=e.m==null?M.min:e.m; if(M._q!=null && (e.t==='goal'||e.t==='save'||e.t==='block'||e.t==='post'||e.t==='miss')){ e.q=Math.round(M._q*100)/100; M._q=null; } M.ev.push(e); return e; }
function fmPickOn(M, S, wf){ var it=[], ws=[]; S.on.forEach(function(x){ if(!x) return; var w=wf(x); if(w>0){ it.push(x); ws.push(w); } }); return it.length?M.rng.w(it,ws):null; }
function fmBump(x,d){ if(x) x.rt=fmClamp(x.rt+d,3,10); }
var FM_TXT={
 through:['{a}의 침투 패스! {s}, 수비 뒷공간으로 빠져듭니다','{a}, 수비 사이로 찔러 줍니다. {s}에게 연결!','{s}, 오프사이드 라인을 깨고 들어갑니다'],
 big:['{s}, 골키퍼와 일대일!','결정적인 기회! {s} 앞에 골키퍼뿐입니다'],
 cross:['{a}의 크로스가 올라옵니다. {s}의 헤더!','{a}, 측면에서 올려 줍니다. 문전의 {s}!','측면을 파고든 {a}의 크로스, {s}가 머리를 갖다 댑니다'],
 dribble:['{s}, 수비 둘을 제치고 슈팅!','{s}의 개인 돌파! 그대로 슈팅까지 가져갑니다','{s}, 박스 안으로 치고 들어갑니다'],
 long:['{s}, 먼 거리에서 과감하게 때립니다!','{s}의 중거리 슛!','공간이 열리자 {s}가 바로 슈팅합니다'],
 counter:['역습! {a}가 빠르게 전개하고 {s}가 달립니다','{T}의 빠른 역습, {s}에게 기회가 옵니다','수비 뒤가 열렸습니다! {s}가 질주합니다'],
 corner:['코너킥, {a}가 올리고 {s}가 뛰어오릅니다','{a}의 코너킥이 문전으로. {s}의 헤더!'],
 fk:['{s}의 프리킥, 직접 골문을 노립니다','위험한 위치의 프리킥. {s}가 찹니다'],
 pen:['페널티킥! 키커는 {s}','{T}의 페널티킥. {s}가 공 앞에 섭니다'],
 goal:['골!!! {s}의 득점! {H} {h} - {w} {A}','들어갔습니다! {s}! {H} {h} - {w} {A}','골망을 흔듭니다, {s}! {H} {h} - {w} {A}'],
 save:['{k}의 선방!','{k}, 몸을 날려 막아 냅니다','{k}가 잡아냅니다'], off:['골문을 벗어납니다','아쉽게 빗나갑니다','크로스바를 넘어갑니다'], block:['{d}가 몸으로 막아 냅니다','수비에 맞고 굴절됩니다'], post:['골대를 강타합니다!','골대를 맞고 나옵니다!'],
 poss:['{T}, 후방에서 천천히 공을 돌립니다','{T}가 점유율을 높여 갑니다','중원에서 치열한 다툼이 이어집니다','{T}, 측면으로 전개해 봅니다','{T}의 압박에 상대가 공을 걷어 냅니다'] };
function fmT(M, key, v){ var a=FM_TXT[key], s=a[M.rng.i(a.length)]; return s.replace(/\{(\w)\}/g,function(_,k){ return v[k]==null?'':v[k]; }); }
/* v0.60 기회 유형 비중 — fmChance 가 쓰는 식 그대로(코치 리뷰 · 전술 효과 화면도 이 함수를 쓴다). A 공격 팀 · D 수비 팀 */
/* ── v0.73 경기 규칙 2 ── FM_E2 가 null 이면 예전 식 그대로다(진행 중인 시즌). 다음 시즌부터 v73.js 가 켠다. 네 가지:
   ① 골 수 보정: 지난 시즌 경기당 골이 기준(v73.js FM_GL.T)을 넘었으면 이번 시즌 모든 경기의 기회 수와 질을 그 비율만큼 낮춘다(FM_E2.k ≤ 1). 모든 구단에 같은 수라 팀끼리의 우열은 그대로다.
   ② 두 골 넘게 앞서면 힘을 아낀다: 앞선 골이 하나 늘 때마다 공격 기회 −LEAD.
   ③ 내려앉기(b 0~1): 상대 기회의 수 −OF · 침투 · 돌파 · 역습의 질 −OQ, 대신 내 공격 기회 −MY. 경기가 잠겨 골이 줄어드니 약팀에게 유리하고 강팀에게는 손해다.
   ④ 내려앉은 팀의 역습: 비중 +CW · 질 +CQ. 상대가 넓게 벌리거나(폭 넓게) 천천히 풀면(지공) 내려앉기 효과가 WID · SLOW 만큼 줄어든다 */
var FM_E2=null, FM_E2K={OF:.28, OQ:.16, MY:.2, CW:1.4, CQ:.2, WID:.25, SLOW:.25, LEAD:.2, LMIN:.45};
function fmBlk(D, A){ var t=D.tac, b; if(t.line===2) return 0; b=(t.line===0?.4:0)+(t.ment<=1?(2-t.ment)*.2:0)+(t.press===0?.2:0); return A?b*(1-(A.tac.width===2?FM_E2K.WID:0)-(A.tac.trans===2?FM_E2K.SLOW:0)):b; }
function fmLeadK(d){ return d>=2?Math.max(FM_E2K.LMIN, 1-FM_E2K.LEAD*(d-1)):1; }
/* 공격 한 번이 기회가 될 확률에 곱하는 값 · 슛의 질에 곱하는 값 */
function fmE2Pc(E, At, Df, lead){ return (1-FM_E2K.OF*fmBlk(Df, At))*(1-FM_E2K.MY*fmBlk(At))*fmLeadK(lead)*Math.pow(E.k||1, .6); }
function fmE2Q(E, At, Df, ty){ if(ty==='pen') return 1; var m=Math.pow(E.k||1, .4); if(ty==='through'||ty==='dribble'||ty==='counter') m*=1-FM_E2K.OQ*fmBlk(Df, At); if(ty==='counter') m*=1+FM_E2K.CQ*fmBlk(At); return m; }
var FM_CH_TYPES=['through','cross','dribble','long','counter','corner','fk','pen'];
function fmChWs(A, D){ var ta=A.tac, td=D.tac, RA=A.R, RD=D.R;
  var ws=[1+(ta.width===0?.35:0)+(td.line===2?.3:0)-(td.line===0?.25:0), .85+(ta.width===2?.45:0)+(ta.pass===2?.1:0), .6, .7+(td.line===0?.35:0)+(ta.ment<=1?.1:0), .35+Math.max(0,td.ment-2)*.22+(td.line===2?.2:0)+(ta.pass===2?.15:0)+fmClamp((RA.pace-RD.dpace)*.06,-.2,.4), .55, .35, .045+(td.tackle===2?.02:0)];
  ws[4]*=(ta.trans===0?1.6:(ta.trans===2?0.6:1))*(td.dtrans===2?0.6:(td.dtrans===0?1.12:1))*(1+(D.mv||0)*3.2)*Math.max(.5,1-(A.mv||0)*1.6);      /* 대형을 크게 바꾸는 팀은 전환 순간이 약점 */ ws[3]*=(ta.final===0?0.5:(ta.final===2?1.8:1)); if(ta.gk===2) ws[3]+=.15; if(ta.focus!==1 && ta.focus!=null){ ws[1]+=.14; ws[2]+=.08; }
  var rw=A.rw||{}; ws[0]+=rw.through||0; ws[1]=Math.max(.2, ws[1]+(rw.cross||0)); ws[2]+=rw.dribble||0; ws[3]+=rw.long||0; ws[4]+=rw.counter||0;
  if(FM_E2) ws[4]*=1+FM_E2K.CW*fmBlk(A);
  return ws; }
/* v0.71 코너킥 작전(tac.ck) · 코너킥 수비(tac.cd). 고르지 않으면(빈 값) 예전과 똑같다.
   M: [공격 작전][수비 방식] → 슛의 질 배수 · out: 역습 대비는 슛을 조금 더 내주는 대신 막은 뒤 CNT 확률로 바로 역습 · LOSE: 짧은 코너가 슛 없이 끝날 확률 */
var FM_CK={A:['','near','far','short'], D:['','zone','man','out'], M:{near:{'':1.1,zone:.8,man:1.4,out:1.2}, far:{'':1,zone:1.3,man:.7,out:1.1}, short:{'':1.1,zone:1.05,man:1.1,out:1.45}, '':{out:1.1}}, CNT:.1, LOSE:.3};
function fmCkMul(a, d){ var m=(FM_CK.M[a||'']||{})[d||'']; return typeof m==='number'?m:1; }
function fmChance(M, ai, forced){
  var A=M.T[ai], D=M.T[1-ai], r=M.rng, ta=A.tac, td=D.tac, RA=A.R, RD=D.R;
  var types=FM_CH_TYPES, ws=fmChWs(A, D);
  var ty=forced||r.w(types,ws), set=(ty==='corner'||ty==='fk'||ty==='pen'), onId=function(id){ var o=null; if(id) A.on.forEach(function(x){ if(x && x.id===id && x.pos!=='GK') o=x; }); return o; }, shw=function(x){ return FM_SHW[x.wk||x.pos]*(1+((x.role&&x.role.sh||1)-1)*FM_ROLE_S); }, asw=function(x){ return 1+((x.role&&x.role.as||1)-1)*FM_ROLE_S; }, sdw=function(x){ return (ta.focus===0 && (x.pos==='LW'||x.pos==='LB'))||(ta.focus===2 && (x.pos==='RW'||x.pos==='RB'))?1.7:1; };
  var cx=ty==='corner'?1:0, ck=cx?(ta.ck||''):'', cd=cx?(td.cd||''):'';
  if(ck==='short'){ var su=r(); if(su<FM_CK.LOSE){ M.st.co[ai]++; fmEv(M,{t:'poss',s:ai,txt:A.name+', 짧은 코너킥으로 풀어 가려 하지만 길이 막힙니다',z:[.5,ai?.25:.75]}); if(cd==='out' && r()<FM_CK.CNT) M.carry={ai:1-ai,ty:'counter'}; return; } ty=su<FM_CK.LOSE+(1-FM_CK.LOSE)*.8?'cross':'long'; set=true; }
  if(ty==='through' && td.line>=1 && r()<0.11+(td.line===2?.07:0)){ M.st.of[ai]++; var o=fmPickOn(M,A,function(x){ return FM_SHW[x.wk||x.pos]; }); fmEv(M,{t:'off',s:ai,p:o&&o.id,txt:(o?o.n:A.name)+', 오프사이드 깃발이 올라갑니다',z:[.5,ai?.2:.8]}); return; }
  var sh, as=null, S, base, big=false;
  if(ty==='pen'||ty==='fk'){ sh=onId(ty==='pen'?A.tk&&A.tk.pk:A.tk&&A.tk.fk) || fmPickOn(M,A,function(x){ return x.pos==='GK'?0:Math.pow(ty==='pen'?fmAv(x.p.a,'fin','cmp','set'):fmAv(x.p.a,'set','set','lon'),6); }); }
  else if(ty==='corner'){ sh=fmPickOn(M,A,function(x){ return x.pos==='GK'?0:Math.pow(ck==='near'?fmAv(x.p.a,'hea','otb','acc'):fmAv(x.p.a,'hea','jum','str'),3)*(x.pos==='CB'?(ck==='near'?1:1.4):(x.pos==='ST'?1.3:(ck==='near'?.8:.6))); }); var ckx=onId(A.tk&&A.tk.ck); as=(ckx && ckx!==sh)?ckx:fmPickOn(M,A,function(x){ return x===sh||x.pos==='GK'?0:Math.pow(fmAv(x.p.a,'set','cro'),5); }); }
  else if(ty==='cross'){ sh=fmPickOn(M,A,function(x){ return shw(x)*(x.pos==='LW'||x.pos==='RW'?.4:1)*Math.pow(fmAv(x.p.a,'hea','jum','otb'),2); }); as=fmPickOn(M,A,function(x){ return x===sh?0:({LW:4,RW:4,LB:3,RB:3,AM:1,CM:1}[x.pos]||.2)*Math.pow(x.p.a[4],2)*asw(x)*sdw(x); }); }
  else { sh=fmPickOn(M,A,function(x){ return shw(x)*(ty==='dribble'?sdw(x):1)*Math.pow(ty==='long'?fmAv(x.p.a,'lon','tec')*(x.pos==='ST'?.6:1.3):(ty==='dribble'?fmAv(x.p.a,'dri','tec','acc'):x.thr),2); }); if(ty!=='dribble'||r()<.4) as=fmPickOn(M,A,function(x){ return x===sh||x.pos==='GK'?0:(FM_WA[x.wk||x.pos]*x.cre*x.cre+.5)*asw(x); }); }
  if(!sh) return;
  var a=sh.p.a, f=sh.f||1;
  if(ty==='through'){ base=.2; if(r()<.28){ big=true; base=.36; } S=f*(a[0]*.6+a[13]*.4); }
  else if(ty==='cross'){ base=.105; S=f*(a[2]*.5+a[25]*.3+a[0]*.2); }
  else if(ty==='dribble'){ base=.13; S=f*(a[0]*.5+a[5]*.3+a[13]*.2); }
  else if(ty==='long'){ base=.042; S=f*(a[1]*.7+a[7]*.3); }
  else if(ty==='counter'){ base=.19; S=f*(a[0]*.5+a[21]*.3+a[13]*.2); }
  else if(ty==='corner'){ base=.065; S=ck==='near'?f*(a[2]*.4+a[14]*.3+a[22]*.3):f*(a[2]*.5+a[25]*.3+a[24]*.2); }
  else if(ty==='fk'){ base=.058; S=f*(a[10]*.8+a[1]*.2); }
  else { base=.76; S=f*(a[0]*.5+a[13]*.3+a[10]*.2); }
  if(sh.oiK==='mk') S*=.93; else if(sh.oiK==='tk') S*=.97;      /* 상대가 붙인 마크 · 거친 수비: 슈팅의 질도 조금 떨어진다 */
  var Dv= ty==='pen'? RD.gk*.5+7 : (RD.gk*.55+RD.dline*.45), q=fmClamp(base*FM_K.xg*(set?1:(ta.final===0?1.09:(ta.final===2?0.95:1)))*Math.pow(S/Math.max(4,Dv), ty==='pen'?.35:(M.kx||FM_K).qe)*(M.E2?fmE2Q(M.E2, A, D, ty):1), .01, .93);
  var side=r()<.5?-1:1, gy=ai?.03:.97, z0= ty==='cross'?[.5+side*.4, ai?.2:.8] : ty==='corner'?[side<0?.02:.98, ai?.01:.99] : ty==='counter'?[.5+side*.2, ai?.6:.4] : ty==='long'?[.5+side*.15, ai?.34:.66] : [.5+side*.18, ai?.3:.7], z= ty==='long'||ty==='fk'?[.5+side*.12, ai?.27:.73] : ty==='pen'?[.5, ai?.115:.885] : [.5+side*(.04+r()*.1), ai?.11+r()*.05:.89-r()*.05];
  var v={s:sh.n, a:as?as.n:A.name, T:A.name, H:M.T[0].name, A:M.T[1].name};
  var pre=fmT(M, big?'big':ty, v); if(big) pre=fmT(M,'through',v)+' — '+pre;
  if(cx && (ck||cd)) q=fmClamp(q*fmCkMul(ck, cd), .01, .93);
  if((cx||ty==='fk') && (A.prep||D.prep)) q=fmClamp(q*(A.prep&&A.prep.setp?1.15:1)*(D.prep&&D.prep.setp?.9:1), .01, .93);      /* 세트피스 준비 훈련 */
  M.st.sh[ai]++; M.st.xg[ai]+=q; M._q=q; sh.sh++; if(cx) M.st.co[ai]++;
  var u=r(), gkx=D.on.filter(function(x){ return x && x.pos==='GK'; })[0];
  if(u<q){ M.score[ai]++; M.st.sot[ai]++; sh.g++; fmBump(sh, ty==='pen'?.7:1.0); if(as && ty!=='pen' && ty!=='fk'){ as.as++; fmBump(as,.6); } else as=null;
    D.on.forEach(function(x){ if(x) fmBump(x, x.pos==='GK'?-.25:(FM_WD[x.pos]>.7?-.14:-.05)); }); A.on.forEach(function(x){ if(x) fmBump(x,.05); });
    v.h=M.score[0]; v.w=M.score[1]; M.sc.push([M.min, ai, sh.id, as?as.id:0, ty]);
    fmEv(M,{t:'goal',s:ai,p:sh.id,p2:as?as.id:0,ty:ty,txt:pre+' … '+fmT(M,'goal',v)+(as?' (도움 '+as.n+')':''),z0:z0,z:z,g:[.5+side*.05,gy],hl:1}); return; }
  var pOn=.25+.22*Math.min(1,q*2.5), u2=r();
  if(u2<pOn){ M.st.sot[ai]++; fmBump(sh,.1); fmBump(gkx, big||ty==='pen'?.45:.2); fmEv(M,{t:'save',s:ai,p:sh.id,ty:ty,txt:pre+' … '+fmT(M,'save',{k:gkx?gkx.n:'골키퍼'}),z0:z0,z:z,g:[.5+side*.04,gy],hl:big||ty==='pen'||q>.2?1:0}); if(r()<.3){ M.st.co[ai]++; if(r()<.45) M.carry={ai:ai,ty:'corner'}; } return; }
  var dx=fmPickOn(M,D,function(x){ return FM_WD[x.pos]; }), k=r();
  if(cd==='out' && r()<FM_CK.CNT) M.carry={ai:1-ai,ty:'counter'}; if(k<.33){ fmBump(dx,.12); fmEv(M,{t:'block',s:ai,p:sh.id,ty:ty,txt:pre+' … '+fmT(M,'block',{d:dx?dx.n:'수비'}),z0:z0,z:z,hl:0}); if(r()<.3){ M.st.co[ai]++; if(r()<.45) M.carry={ai:ai,ty:'corner'}; } }
  else if(k<.4){ fmEv(M,{t:'post',s:ai,p:sh.id,ty:ty,txt:pre+' … '+fmT(M,'post',{}),z0:z0,z:z,g:[.5+side*.055,gy],hl:1}); }
  else { fmBump(sh,-.05); fmEv(M,{t:'miss',s:ai,p:sh.id,ty:ty,txt:pre+' … '+fmT(M,'off',{}),z0:z0,z:z,g:[.5+side*.09,gy],hl:big||ty==='pen'?1:0}); }
}
/* v0.60 한 선수가 1분에 잃는 컨디션 — fmMinute 가 쓰는 식 그대로(전술 효과 화면도 이 함수를 쓴다) */
function fmDrainMin(S, x){ var t=S.tac, a=x.p.a; return (0.2+t.press*0.05*(S.prep&&S.prep.press?.7:1)+(S.nOi?S.nOi.pr*.012:0)+t.tempo*0.04+(t.dtrans===0?0.035:0)+(S.mv||0)*0.28+(x.role&&x.role.tire||0)+a[17]/20*0.06-a[23]/20*0.15)*(x.pos==='GK'?.25:1); }
var FM_K={pos:1.5, ch:.17, xg:.86, home:1.07, away:.95, pe:3.5, ce:2.8, qe:2};   /* v0.12: 능력 차가 결과에 더 크게 (예전 pos 1.38 · ch .186 · xg .99 · 지수 1.5 / 1.2 / 1.15 — 능력 7 차이에도 강팀 승률 58%였음) */   /* 보정값: 분당 공격 횟수 · 기회 확률 · xG 배율 · 점유/기회/슈팅 질에서 능력 차가 얼마나 크게 먹히는지(지수) */
function fmMinute(M){
  var r=M.rng, H=M.T[0], A=M.T[1], KX=M.kx||FM_K; M.min++;      /* v0.77 M.kx: 시즌 뒤 대회의 능력 차 지수 */
  [H,A].forEach(function(S){ if(S.bx && M.min>S.bx.until) S.bx=null; S.on.forEach(function(x){ if(!x) return; x.cond=Math.max(5, x.cond-fmDrainMin(S, x)); }); fmRate(S); });
  if(M.rs){ M.rn++; for(var q=0;q<2;q++){ var Rq=M.T[q].R, sq=M.rs[q]; sq[0]+=Rq.ctrl; sq[1]+=Rq.att; sq[2]+=Rq.def; } }      /* v0.60 코치 리뷰: 팀 지표의 경기 평균(난수를 쓰지 않는다 — 결과는 그대로) */
  var n=(r()<(FM_K.pos-1)+(H.tac.tempo+A.tac.tempo-2)*.07?2:1), i;
  for(i=0;i<n;i++){
    var gkF=function(S,O){ return S.tac.gk===0?(O.tac.press===2?0.97:1.03):(S.tac.gk===2?0.985:1); }, cH=Math.pow(H.R.ctrl*gkF(H,A)*(M.neutral?1:1.045),KX.pe), cA=Math.pow(A.R.ctrl*gkF(A,H),KX.pe), ai=r()<cH/(cH+cA)?0:1, At=M.T[ai], Df=M.T[1-ai]; M.st.pos[ai]++; if(M.an) fmAnPos(M, ai);
    if(M.carry){ var cy=M.carry; M.carry=null; fmChance(M, cy.ai, cy.ty); continue; }
    /* 파울 · 카드 */
    if(r()<.172*(1+(Df.tac.tackle-1)*.3+(Df.tac.press-1)*.1)*(1+(Df.nOi?Df.nOi.tk*.06:0))){ M.st.fo[1-ai]++; var fx=fmPickOn(M,Df,function(x){ return x.pos==='GK'?.05:(FM_WD[x.pos]+.3)*(.5+x.p.a[18]/20); });
      if(fx){ var yp=.125*(1+(Df.tac.tackle-1)*.35)*(1+(Df.nOi?Df.nOi.tk*.12:0)), u=r();
        if(u<.0032){ fmRed(M,1-ai,fx,'거친 태클! '+fx.n+', 다이렉트 퇴장입니다'); }
        else if(u<yp){ fx.yc++; M.st.yc[1-ai]++; fmBump(fx,-.2); if(fx.yc>=2) fmRed(M,1-ai,fx,fx.n+', 두 번째 경고! 퇴장당합니다'); else fmEv(M,{t:'yc',s:1-ai,p:fx.id,txt:fx.n+'에게 경고가 주어집니다',hl:0}); } }
      if(r()<.085){ fmChance(M, ai, r()<.5?'fk':'cross'); continue; } }
    /* 부상 */
    if(r()<.0024){ var si=r()<.5?0:1, ix=fmPickOn(M,M.T[si],function(x){ return (1.4-x.cond/100)*(x.p.rec?2:1); });      /* 부상에서 막 돌아온 선수는 다시 다치기 쉽다 */ if(ix){ var sev=r(); if(sev<.6){ ix.cond=Math.max(10,ix.cond-12); fmEv(M,{t:'knock',s:si,p:ix.id,txt:ix.n+', 충돌 후 불편해 보이지만 계속 뜁니다'}); } else { ix.inj=Math.round(12+r()*r()*150); fmEv(M,{t:'inj',s:si,p:ix.id,txt:ix.n+', 부상으로 더 뛸 수 없습니다',hl:1}); fmForceOff(M, si, ix); } } }
    var pc=FM_K.ch*(M.neutral?1:(ai===0?FM_K.home*(M.hc||1):FM_K.away)      /* v0.71 M.hc 홈 관중 */ )*Math.pow((At.R.att/5.9)/(Df.R.def/6.5),KX.ce)*(At.R.n<11?Math.pow(.93,11-At.R.n):1)*(Df.R.n<11?Math.pow(1.09,11-Df.R.n):1); if(M.E2) pc*=fmE2Pc(M.E2, At, Df, M.score[ai]-M.score[1-ai]);
    pc*=(At.tac.final===0?0.93:(At.tac.final===2?1.07:1)); if(M.an) M.an.pr[ai]+=fmClamp(pc,.05,.5);
    if(r()<fmClamp(pc,.05,.5)) fmChance(M, ai); else { var dx=fmPickOn(M,Df,function(x){ return FM_WD[x.pos]*x.dfn; }); if(r()<.35) fmBump(dx,.035); if(r()<.045) fmEv(M,{t:'poss',s:ai,txt:fmT(M,'poss',{T:At.name}),z:[.2+r()*.6, ai?.65-r()*.3:.35+r()*.3]}); }
  }
  if(M.an) fmAnMin(M);
  [0,1].forEach(function(si){ var S=M.T[si]; if(S.auto) fmAiCoach(M, si); if(S.gp) fmPlnAuto(M, si);      /* v0.73 경기 계획 */ });
  if(M.min===45) fmEv(M,{t:'ht',txt:'전반 종료. '+H.name+' '+M.score[0]+' - '+M.score[1]+' '+A.name,hl:0});
  var end=M.et?120:90;
  if(M.min>=end){ var ag=M.agg||[0,0]; if(M.cup && M.score[0]+ag[0]===M.score[1]+ag[1]){      /* 2차전은 1차전과 합친 점수로 따진다 */ if(!M.et){ M.et=true; fmEv(M,{t:'et',txt:'90분 종료, 승부는 연장전으로 갑니다'}); return; } fmPens(M); } fmFinish(M); }
}
function fmRed(M, si, x, txt){ var S=M.T[si]; x.rc=1; x.out=M.min; M.st.rc[si]++; fmBump(x,-1.2); S.on[x.si]=null; S.off.push(x); fmEv(M,{t:'rc',s:si,p:x.id,txt:txt,hl:1}); fmRate(S); }
function fmBestSub(S, x){ var best=null, bs=-1; S.bench.forEach(function(b){ if(b.used) return; if((x.pos==='GK')!==(b.p.pos[0]==='GK')) return; var s=fmSlotScore(b.p, x.pos); if(s>bs){ bs=s; best=b; } }); return best; }
function fmForceOff(M, si, x){ var S=M.T[si], b=S.subs<5?fmBestSub(S,x):null; if(b) fmSubDo(M, si, x, b); else { x.out=M.min; S.on[x.si]=null; S.off.push(x); fmRate(S); } }
function fmSubDo(M, si, x, b){ var S=M.T[si]; if(!x||!b||b.used||S.subs>=5||S.on[x.si]!==x) return false; b.used=1; b.org=x.org||x.id; b.si=x.si; b.pos=x.pos; b.wk=x.wk; b.fam=fmFam(b.p.pos,x.pos); b.role=x.role; b.rfit=fmRoleFit(b.p,x.role); b.dpos=x.dpos; b.dwk=x.dwk; b.dxy=x.dxy; b.dfam=x.dpos?fmFam(b.p.pos,x.dpos):null; b.oiK=(M.T[1-si].oi||{})[b.id]||null; b.in=M.min; x.out=M.min; S.on[x.si]=b; S.off.push(x); S.subs++; fmEv(M,{t:'sub',s:si,p:b.id,p2:x.id,txt:S.name+' 교체: '+x.n+' ↓  '+b.n+' ↑'}); fmRate(S); return true; }
function fmMatchSub(M, si, outId, inId){ var S=M.T[si], x=S.on.filter(function(o){ return o&&o.id===outId; })[0], b=S.bench.filter(function(o){ return o.id===inId; })[0]; return fmSubDo(M, si, x, b); }
function fmMatchTac(M, si, tac){ var S=M.T[si]; FM_TAC_KEYS.forEach(function(k){ if(tac[k]!=null) S.tac[k]=tac[k]; }); fmRate(S); fmEv(M,{t:'tac',s:si,txt:S.name+', 전술 지시를 바꿉니다'}); }
/* ── v0.40 경기 중 전술 프리셋 바꾸기 ──
   지금 뛰는 선수들을 다른 전술 T={id, nm, tac, xi(그 전술의 자리 배열)}의 자리에 다시 앉힌다: 포메이션 · 역할 · 팀 지시 · 수비 대형 · 키커가 통째로 바뀐다. 교체 횟수는 쓰지 않는다.
   · 자리: 선발은 그 전술이 정한 자리로, 교체로 들어온 선수는 자기가 대신한 선수(x.org)의 자리로. 짝이 없는 선수는 남은 자리에 잘 맞는 순으로. 골키퍼는 늘 골문에. 퇴장한 선수의 자리는 빈다.
   · 값: 뛰는 선수 모두 컨디션 −FM_TPSW_COND(골키퍼는 4분의 1) — 자주 바꿀수록 지친다. 횟수 제한은 없다.
   · 자리에 따라 달라지는 능력치 효과(주발 · 키)는 새 자리로 다시 계산하고, 포메이션 숙련도 · 전술 효과도 새 전술 것으로 바뀐다.
   · 숙련도가 오르는 포메이션은 그 경기에서 가장 오래 쓴 것(fmFormMain). S.tpN: 지금 전술 이름 · S.sw: 바꾼 횟수 */
var FM_TPSW_COND=3;
function fmMatchPreset(M, si, T){ var S=M.T[si]; if(!S || M.done || !T || !T.tac) return null; var tac=Object.assign({}, FM_TAC0, JSON.parse(JSON.stringify(T.tac))), slots=fmSlots(tac), cur=S.on.filter(Boolean), nw=[], used={}, free=[], rest=[], i, j;
  for(i=0;i<11;i++) nw[i]=null;
  var gk=cur.filter(function(x){ return x.pos==='GK'; })[0], gi=-1; for(i=0;i<11;i++) if(slots[i][0]==='GK'){ gi=i; break; } if(gk && gi>=0){ nw[gi]=gk; used[gk.id]=1; }      /* 골키퍼는 골문에 */
  cur.forEach(function(x){ if(used[x.id]) return; j=(T.xi||[]).indexOf(x.org||x.id); if(j>=0 && j<11 && !nw[j] && slots[j][0]!=='GK'){ nw[j]=x; used[x.id]=1; } });
  for(i=0;i<11;i++) if(!nw[i] && !(i===gi && !gk)) free.push(i); cur.forEach(function(x){ if(!used[x.id]) rest.push(x); });
  while(free.length && rest.length){ var bs=-1e9, bi=0, bj=0; free.forEach(function(fi,a){ rest.forEach(function(x,b){ var sc=fmSlotScore(x.p1||x.p, slots[fi][0]); if(sc>bs){ bs=sc; bi=a; bj=b; } }); }); nw[free[bi]]=rest[bj]; free.splice(bi,1); rest.splice(bj,1); }
  var was=S.tac.form, fm=S.fmin||(S.fmin={}); fm[was]=(fm[was]||0)+(M.min-(S.fAt||0)); S.fAt=M.min;      /* 포메이션마다 쓴 시간 */
  nw.forEach(function(x, k){ if(!x) return; if(x.p1){ x.p=x.p1; x.foot=null; x.body=null; x.chemAll=0; } x.si=k; x.pos=slots[k][0]; x.wk=slots[k][3]||slots[k][0]; x.fam=fmFam(x.p.pos, x.pos); x.role=fmRoleOf(tac, k, x.pos); x.cond=Math.max(5, x.cond-FM_TPSW_COND*(x.pos==='GK'?.25:1)); });
  var st=nw.map(function(x){ return (x && x.p1)?x:null; }); if(typeof fmFootOn==='function') fmFootOn(st); if(typeof fmBodyOn==='function') fmBodyOn(st); if(typeof fmChemAllOn==='function') fmChemAllOn(st);
  nw.forEach(function(x){ if(x) x.rfit=fmRoleFit(x.p, x.role); });
  S.on=nw; S.tac=tac; S.slots=slots; S.mv=fmOopMap(tac, slots, nw); var tk=tac.tk||{}; S.tk={pk:tk.pk||'', fk:tk.fk||'', ck:tk.ck||''}; S.tp=T.id||''; S.tpN=T.nm||''; S.sw=(S.sw||0)+1;
  if(S.tfAll){ S.famT=fmClamp((S.tfAll[tac.form]||0)/FM_FAM_N, 0, 1); if(S.teB && typeof fmTEBase==='function'){ S.teB=fmTEBase(S, {tf:S.tfAll}); var te=fmTECalc(S, M.T[1-si]); S.te=te.eff; S.teX=te; } }
  fmRate(S); fmEv(M,{t:'tac',s:si,txt:S.name+', 전술 변경 — '+(T.nm?'「'+T.nm+'」 ':'')+fmFormNm(tac)}); return {form:tac.form, n:cur.length, cond:FM_TPSW_COND}; }
/* 그 경기에서 가장 오래 쓴 포메이션 (바꾸지 않았으면 지금 것) */
function fmFormMain(M, si){ var S=M.T[si]; if(!S || !S.tac) return ''; if(!S.fmin) return S.tac.form; var fm=Object.assign({}, S.fmin), cur=S.tac.form, best=cur, k; fm[cur]=(fm[cur]||0)+(M.min-(S.fAt||0)); for(k in fm) if(fm[k]>fm[best]) best=k; return best; }
/* 하프타임 팀 토크: 상황에 맞으면 사기가 오르고, 어긋나면 떨어진다 (한 경기 한 번) */
var FM_TALK={praise:['칭찬한다','잘하고 있다. 이대로만 가자'], angry:['질책한다','이게 최선이냐! 정신 차려라'], calm:['침착하게','하던 대로, 서두르지 말자'], trust:['믿는다','너희를 믿는다. 할 수 있다']};
function fmTalk(M, si, kind){ var S=M.T[si]; if(S.talked || !FM_TALK[kind]) return null; S.talked=kind; var d=M.score[si]-M.score[1-si], r=fmRng(M.seed+'|talk|'+si+'|'+kind+'|'+M.min), u=r(), dm=0, good=true;
  if(kind==='praise') dm=d>0?6:(d===0?3:-5); else if(kind==='angry') dm=d<0?(u<.68?10:-7):(d===0?(u<.5?6:-5):-6); else if(kind==='calm') dm=2; else dm=d<0?5:(d===0?3:1);
  good=dm>=0; S.on.forEach(function(x){ if(x) x.mor=fmClamp(x.mor+dm*(0.7+0.6*r()),5,100); }); fmRate(S);
  var txt=S.name+' 감독, 하프타임에 “'+FM_TALK[kind][1]+'” — '+(dm>=8?'선수들의 눈빛이 달라졌습니다':(dm>=3?'선수들이 고개를 끄덕입니다':(dm>=0?'분위기가 차분해졌습니다':'분위기가 가라앉았습니다'))); fmEv(M,{t:'talk',s:si,txt:txt,hl:0}); return {d:dm, good:good, txt:txt}; }
/* 터치라인 지시: 10분 동안 한쪽을 끌어올리는 대신 다른 쪽을 내준다 (한 경기 3번, 사이 간격 12분) */
var FM_SHOUT={push:['밀어붙여!',{a:.09,d:-.07}], hold:['지켜!',{d:.09,a:-.09}], focus:['집중!',{c:.06}]};
function fmShoutLeft(M, si){ var S=M.T[si]; return {n:(S.shM||3)-(S.shN||0), wait:Math.max(0,(S.shAt==null?-99:S.shAt)+12-M.min)}; }      /* v0.41: 0분(킥오프 전)에 외친 것도 간격을 센다 */
function fmShout(M, si, kind){ var S=M.T[si], sh=FM_SHOUT[kind], L=fmShoutLeft(M,si); if(!sh || M.done || L.n<=0 || L.wait>0) return null; S.shN=(S.shN||0)+1; S.shAt=M.min; S.bx=Object.assign({until:M.min+10}, sh[1]);
  if(kind==='focus') S.on.forEach(function(x){ if(x) x.cond=Math.max(5,x.cond-1.5); }); fmRate(S); fmEv(M,{t:'shout',s:si,txt:S.name+' 벤치에서 “'+sh[0]+'” 지시가 나옵니다',hl:0}); return S.bx; }
function fmAiCoach(M, si){ var S=M.T[si], m=M.min, d=M.score[si]-M.score[1-si];
  if((m===46||m===60||m===68||m===76||m===84||m===100) && S.subs<5){ var n=m===46?1:2; for(var k=0;k<n && S.subs<5;k++){ var worst=null, ws=0; S.on.forEach(function(x){ if(!x||x.pos==='GK') return; var s=(82-x.cond)*.7+(m>=60?(6.5-x.rt)*8:0)+(x.yc&&m>=60?3:0)+(m>=76?3:0); if(s>ws){ ws=s; worst=x; } }); if(!worst||ws<6) break; var b=fmBestSub(S,worst); if(!b) break; fmSubDo(M,si,worst,b); } }
  if(S.auto==='sub') return;      /* v0.41 맞대결: 코치는 지친 선수 교체만 — 멘탈리티는 감독이 직접 */
  /* v0.18 점수 · 시간에 따른 운영: 지고 있으면 60분부터 올리고 75분엔 총공세, 이기고 있으면 막판에 잠근다. 두 골 넘게 앞서면 일찍 내려선다 */
  if(S.gp && (d<0?S.gpL:(d>0?S.gpW:false))) return;      /* v0.73 이 상황을 맡은 경기 계획이 있으면 코치는 물러선다 */
  var ch=false, t=S.tac; if(m===60 && d<0 && t.ment<4){ t.ment++; ch=true; } if(m===75 && d<0){ if(t.ment<4){ t.ment=4; ch=true; } if(t.press<2){ t.press=2; ch=true; } } if(m===70 && d>=2 && t.ment>1){ t.ment--; ch=true; } if(m===82 && d===1 && t.ment>1){ t.ment=1; if(t.line>0) t.line--; ch=true; } if(m===88 && d>=1 && t.ment>0){ t.ment=0; ch=true; } if(ch) fmRate(S); }
function fmPens(M){ var r=M.rng, sc=[0,0], k=0, ord=[0,1].map(function(si){ return M.T[si].on.filter(function(x){ return x; }).sort(function(a,b){ return fmAv(b.p.a,'fin','cmp','set')-fmAv(a.p.a,'fin','cmp','set'); }); });
  while(true){ for(var si=0;si<2;si++){ var x=ord[si][k%ord[si].length], gk=M.T[1-si].R.gk, p=fmClamp(.74+(fmAv(x.p.a,'fin','cmp','set')-gk)*.012,.55,.9), ok=r()<p; if(ok) sc[si]++; fmEv(M,{t:'pk',s:si,p:x.id,ok:ok,txt:'승부차기 '+(k+1)+'번 '+x.n+(ok?' — 성공':' — 실축!')+' ('+sc[0]+'-'+sc[1]+')',hl:1}); }
    k++; if(k>=5 && sc[0]!==sc[1]) break; if(k<5 && (sc[0]>sc[1]+(5-k) || sc[1]>sc[0]+(5-k))) break; if(k>40) { sc[0]++; break; } }
  M.pk=sc; }
function fmFinish(M){ if(M.done) return; M.done=true; var ag=M.agg||[0,0], s0=M.score[0]+ag[0], s1=M.score[1]+ag[1], w= s0>s1?0:(s1>s0?1:(M.pk?(M.pk[0]>M.pk[1]?0:1):-1)); M.win=w;
  var all=[]; [0,1].forEach(function(si){ var S=M.T[si]; S.on.concat(S.off).forEach(function(x){ if(!x) return; var mins=(x.out==null?M.min:x.out)-x.in; x.mins=mins; if(mins>0){ fmBump(x, (w===si?.25:(w===-1?0:-.2))+(M.score[1-si]===0&&FM_WD[x.pos]>.7?.3:0)+(M.rng()-.5)*.5); all.push(x); } }); });
  all.sort(function(a,b){ return b.rt-a.rt; }); M.mom=all[0]?all[0].id:null; var tp=M.st.pos[0]+M.st.pos[1]||1; M.possPct=[Math.round(M.st.pos[0]/tp*100), 0]; M.possPct[1]=100-M.possPct[0];
  fmEv(M,{t:'ft',txt:'경기 종료! '+M.T[0].name+' '+M.score[0]+' - '+M.score[1]+' '+M.T[1].name+(M.pk?' (승부차기 '+M.pk[0]+'-'+M.pk[1]+')':''),hl:0}); }
function fmMatchStep(M){ if(M.done) return []; var n=M.ev.length; fmMinute(M); return M.ev.slice(n); }
function fmMatchRun(M){ var g=0; while(!M.done && g++<200) fmMinute(M); return M; }
/* 결과 요약 (저장용) */
function fmSummary(M){ var pl=[{},{}]; [0,1].forEach(function(si){ var S=M.T[si]; S.on.concat(S.off).forEach(function(x){ if(!x||!x.mins) return; pl[si][x.id]={mn:x.mins, rt:fmR1(x.rt), g:x.g, as:x.as, yc:x.yc, rc:x.rc, c:fmR1(x.cond), inj:x.inj||0}; }); });
  return {h:M.T[0].cid, a:M.T[1].cid, hg:M.score[0], ag:M.score[1], pk:M.pk, et:M.et?1:0, win:M.win, sc:M.sc, mom:M.mom, st:[M.possPct[0], M.st.sh[0], M.st.sot[0], M.st.sh[1], M.st.sot[1], Math.round(M.st.xg[0]*100), Math.round(M.st.xg[1]*100), M.st.co[0], M.st.co[1], M.st.fo[0], M.st.fo[1], M.st.yc[0], M.st.yc[1], M.st.rc[0], M.st.rc[1]], pl:pl}; }

/* ───────── 월드: 구단 · 리그 · 컵 · 이적시장 · 성장 ───────── */
var FM_AI_CLUBS=[['한강 유나이티드','#1F5ECE'],['남산 FC','#0E8F5A'],['서해 시티','#12A5C8'],['동백 로버스','#D2386C'],['청룡 FC','#2447A8'],['백호 유나이티드','#7C8594'],['은하 FC','#6B4BD8'],['새벽 시티','#E08A1E'],['바람 원더러스','#1BA39C'],['태양 FC','#D9A514'],['금강 애슬레틱','#3C7A2A'],['푸른숲 FC','#2F8F4E'],['달빛 유나이티드','#5560C8'],['불꽃 FC','#D8452B'],['파도 시티','#2C8ED6'],['무지개 로버스','#B04AC2'],
  ['북악 FC','#8A5A2B'],['솔밭 시티','#4C9A2A'],['해오름 유나이티드','#E2632A'],['가람 애슬레틱','#1C7FB8'],['미르 FC','#A12D5E'],['누리 로버스','#3B6FD4'],['노을 FC','#C8552E'],['별빛 원더러스','#4B3FA6'],['소백 FC','#5E7F3A'],['아라 시티','#0F9BA8'],['한밭 유나이티드','#B8860B'],['구름 FC','#6E7C91'],['샛별 애슬레틱','#C23B7A'],['들판 로버스','#7A9A1E']];
var FM_NEED={GK:2,CB:4,LB:2,RB:2,DM:2,CM:3,AM:1,LW:2,RW:2,ST:2}, FM_BUD0=80, FM_SQ_MAX=30, FM_SQ_MIN=16, FM_YOUTH=24;
var FM_FOCUS={auto:null,att:['fin','lon','otb','cmp','dri','fir'],def:['tck','mar','pos','ant','hea','str'],phy:['pac','acc','sta','str','jum','agi'],tec:['pas','fir','tec','dri','cro','vis','set'],men:['dec','cmp','ant','wor','tea','ldr','vis'],gk:['ref','han','one','aer','kic','com']};
var FM_FOCUS_KR={auto:'포지션 맞춤',att:'공격',def:'수비',phy:'피지컬',tec:'기술',men:'멘탈',gk:'골키퍼'};
function fmMerge(dst, p){ if(p===null||typeof p!=='object'||Array.isArray(p)) return p; if(dst===null||typeof dst!=='object'||Array.isArray(dst)) dst={}; for(var k in p) dst[k]=fmMerge(dst[k], p[k]); return dst; }
function fmDay(now){ return new Date(now+9*3600000).toISOString().slice(0,10); }
function fmPin(pin, name){ return fmHash('kt|'+pin+'|'+name).toString(36); }
/* 리그 구단 전체 = 시즌 시작 때의 구단(world.clubs) + 시즌 도중 창단한 구단(world.xclubs).
   clubs 는 시즌 동안 바꾸지 않는다 — 예전 버전 화면이 열려 있어도 기존 대진이 어긋나지 않게 */
function fmLg(W){ var w=W.world; return (w.xclubs && w.xclubs.length)?w.clubs.concat(w.xclubs):w.clubs; }
/* ── 감독 승인 (v0.7) — 신청 → 관리자 승인 → 구단 인수. 서버 인증이 없어 화면 단계의 통제다 ── */
function fmNameOk(n){ return /^[가-힣A-Za-z][가-힣A-Za-z .]{1,11}$/.test(String(n||'').trim()); }
/* 관리자: world.adm, 없으면(예전 리그) 가장 먼저 등록한 감독 */
function fmAdmin(W){ if(!W || !W.world) return null; var a=W.world.adm, best=null; if(a && W.clubs[a] && !W.clubs[a].ai) return a;
  fmLg(W).forEach(function(c){ var x=W.clubs[c]; if(x && !x.ai && x.mgr && (!best || (x.mgr.at||0)<(W.clubs[best].mgr.at||0))) best=c; }); return best; }
function fmReqId(name){ return 'r'+fmHash('req|'+name).toString(36); }
function fmReqs(W){ var q=(W.world&&W.world.req)||{}, out=[]; for(var k in q){ var r=q[k]; if(r && r.n && r.pin && !r.st) out.push(Object.assign({id:k}, r)); } return out.sort(function(a,b){ return (a.at||0)-(b.at||0); }); }
function fmNameUsed(W, name){ for(var k in W.clubs){ var c=W.clubs[k]; if(c && !c.ai && c.mgr && c.mgr.n===name) return true; } return false; }
function fmJoinPatch(W, cid, name, ph, nm, now){ var c=W.clubs[cid], p={ai:false, mgr:{n:name, pin:ph, at:now}, xi:[], bn:[], inbox:fmMsg(now,'hello',name+' 감독님, '+(nm||c.nm)+' 부임을 환영합니다. 전술 탭에서 선발을 확인하고 첫 경기를 시작해 보세요.')};
  if(nm) p.nm=nm; if(!c.fac){ p.pl=fmContractsInit(W, cid, now); p.fac={tr:1,yt:1,st:1,md:1}; } var fx=(typeof fmWxFree==='function')?fmWxFree(c, now, 'in'):null; if(fx){ p.wx=null; p.led=fx.led; }      /* v0.40 앞 감독이 급여 예산으로 옮겨 둔 돈이 남아 있으면 이적 예산으로 */
  return {coll:'fm_club', id:cid, patch:p}; }
/* 등록 신청. 리그에 감독이 한 명도 없으면 첫 감독이 바로 들어오고 관리자가 된다 */
function fmJoinReq(W, cid, name, ph, nm, now){ var c=W.clubs[cid]; name=String(name||'').trim(); nm=String(nm||'').trim();
  if(!fmNameOk(name)) return {err:'감독 이름에는 실명을 입력하세요 (한글·영문 2자 이상, 숫자·기호 제외)'};
  var adm=fmAdmin(W), rid=fmReqId(name), old=(W.world.req||{})[rid], q={};
  if(cid==='new'){ if(!adm) return {err:'첫 감독은 기존 구단을 골라 주세요', taken:1}; if(!fmCanExpand(W)) return {err:'리그가 최대 '+FM_CLUB_MAX+'구단으로 가득 찼습니다', taken:1}; }
  else if(!c || !c.ai || c.virt) return {err:'방금 다른 감독이 인수했습니다. 다른 구단을 골라 주세요', taken:1};
  if(fmNameUsed(W,name)) return {err:'같은 이름의 감독이 이미 있습니다'};
  if(!adm) return {direct:1, cid:cid, patches:[fmJoinPatch(W,cid,name,ph,nm,now), {coll:'fm_world', id:'main', patch:{adm:cid}}]};
  if(old && old.n && !old.st && old.pin!==ph) return {err:'같은 이름으로 승인을 기다리는 신청이 이미 있습니다'};
  q[rid]={n:name, pin:ph, cid:cid, nm:nm, at:now, st:''};
  return {rid:rid, patches:[{coll:'fm_world', id:'main', patch:{req:q}}, {coll:'fm_club', id:adm, patch:{inbox:fmMsg(now,'adm','감독 등록 신청 — '+name+'. 실명을 확인한 뒤 승인해 주세요.')}}]}; }
/* 관리자: 승인(ok) · 거절(no). cid 를 주면 신청한 구단 대신 그 구단을 맡긴다 */
function fmJoinAct(W, me, rid, act, cid, now){ if(fmAdmin(W)!==me) return {err:'관리자만 승인할 수 있습니다'}; var r=(W.world.req||{})[rid], q={}; if(!r || !r.n || r.st) return {err:'이미 처리된 신청입니다'};
  if(act==='no'){ q[rid]={st:'no', t:now}; return {patches:[{coll:'fm_world', id:'main', patch:{req:q}}]}; }
  cid=cid||r.cid; if(fmNameUsed(W,r.n)) return {err:'같은 이름의 감독이 이미 있습니다'};
  if(cid==='new'){ if(!fmCanExpand(W)) return {err:'리그가 최대 '+FM_CLUB_MAX+'구단으로 가득 찼습니다'}; var ex=fmExpand(W, r.n, r.pin, r.nm, now, me); q[rid]=null; ex.patches[1].patch.req=q; return {cid:ex.cid, expand:1, patches:ex.patches}; }
  var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return {err:'그 구단은 이미 감독이 있습니다. 다른 구단을 골라 주세요'};
  var jp=fmJoinPatch(W,cid,r.n,r.pin,r.nm,now); jp.patch.mgr.by=me; q[rid]=null; return {cid:cid, patches:[jp, {coll:'fm_world', id:'main', patch:{req:q}}].concat(fmJoinNews(W, cid, r.n, r.nm||c.nm, now))}; }
/* 관리자 전체 공지 (v0.11.1) — 모든 감독 구단 받은편지함에 같은 키로 넣는다(휴대폰 알림 '리그 공지'로도 간다) */
var FM_NTC_MAX=200;
function fmNotice(W, me, text, now){ if(fmAdmin(W)!==me) return {err:'관리자만 보낼 수 있습니다'}; text=String(text||'').replace(/\s+/g,' ').trim(); if(text.length<2) return {err:'공지 내용을 적어 주세요'}; if(text.length>FM_NTC_MAX) return {err:'공지는 '+FM_NTC_MAX+'자까지입니다'};
  var k='mntc'+now.toString(36), out=[]; fmLg(W).forEach(function(cid){ if(!fmHuman(W,cid)) return; var ib={}; ib[k]={t:now, k:'notice', x:text, by:me}; out.push({coll:'fm_club', id:cid, patch:{inbox:ib}}); }); return {patches:out, n:out.length}; }
/* 새 감독 합류 소식 — 다른 감독 구단 받은편지함(휴대폰 알림 '리그 일정'으로도 간다) */
function fmJoinNews(W, cid, name, nm, now){ var out=[], k='mjoin'+cid+now.toString(36); fmLg(W).forEach(function(o){ if(o===cid || !fmHuman(W,o)) return; var ib={}; ib[k]={t:now, k:'league', x:fmJosa('새 감독 합류 — '+name+' 감독이 '+nm+'을(를) 맡았습니다.')}; out.push({coll:'fm_club', id:o, patch:{inbox:ib}}); }); return out; }
function fmReqCancel(W, rid, ph){ var r=(W.world.req||{})[rid], q={}; if(!r || r.pin!==ph) return {patches:[]}; q[rid]=null; return {patches:[{coll:'fm_world', id:'main', patch:{req:q}}]}; }
/* ── 리그 확장 (v0.8): 빈 구단이 없어도 새 구단을 창단해 바로 참가. 이번 시즌 일정에는 새 구단과의 홈·원정 경기만 덧붙는다 ── */
var FM_CLUB_MAX=30;
function fmCanExpand(W){ return !!(W && W.world && fmLg(W).length<FM_CLUB_MAX); }
/* 새 구단 선수단 22명: 소속 없는 실제 선수(스타 · 경매 중 제외)를 포지션별 실력 순으로 고르게 뽑고, 모자란 자리는 가상 선수로 채운다 */
function fmExpandSquad(W, no){ var own=fmOwner(W), au={}, all=FM_PACK_IDS.map(fmBase).sort(function(a,b){ return b.ca-a.ca; }), stars={}, ids=[], slot=0;
  all.slice(0,Math.round(all.length*0.17)).forEach(function(b){ stars[b.id]=1; }); fmAuctions(W,true).forEach(function(a){ au[a.pid]=1; });
  Object.keys(FM_NEED).forEach(function(pos){ var C=all.filter(function(b){ return !stars[b.id] && !own[b.id] && !au[b.id] && b.pos[0]===pos; }), need=FM_NEED[pos], got={}, k;
    for(k=0;k<need;k++){ var c=C.length>=need?C[Math.floor((k+0.5)*C.length/need)]:C[k]; if(c && !got[c.id]){ got[c.id]=1; ids.push(c.id); } else ids.push('g'+W.world.sn+'_'+no+'_'+slot); slot++; } });
  return ids; }
function fmExpand(W, name, ph, nm, now, by){ var w=W.world, lg=fmLg(W), no=lg.length+1, cid='c'+no, k; while(W.clubs[cid]){ no++; cid='c'+no; }
  var used={}; for(k in W.clubs) used[W.clubs[k].nm]=1; var free=FM_AI_CLUBS.filter(function(x){ return !used[x[0]]; }), r=fmRng('exp|'+w.seed+'|'+cid), pick=free.length?free[r.i(free.length)]:null, cols=['#C8102E','#1F5ECE','#0E8F5A','#E08A1E','#6B4BD8','#12A5C8','#D2386C','#2B2E3A'];
  var club={id:cid, nm:nm||(pick?pick[0]:'FC '+name), col:pick?pick[1]:cols[r.i(cols.length)], ai:false, bud0:FM_BUD0, led:{}, tac:Object.assign({}, FM_TAC0), xi:[], bn:[], pl:{}, at:now, exp:w.sn, mgr:{n:name, pin:ph, at:now, by:by||''}, fac:{tr:1,yt:1,st:1,md:1}};
  fmExpandSquad(W, no).forEach(function(id){ club.pl[id]=fmFreeDyn(id, now, w.sn); });
  var W2={world:w, clubs:Object.assign({}, W.clubs)}; W2.clubs[cid]=club; var ct=fmContractsInit(W2, cid, now); for(k in ct) Object.assign(club.pl[k], ct[k]);
  club.inbox=fmMsg(now,'hello',name+' 감독님, '+club.nm+' 창단을 환영합니다. 리그의 모든 구단과 홈·원정 경기가 일정에 들어갔습니다. 전술 탭에서 선발을 확인하고 첫 경기를 시작해 보세요.');
  var out=[{coll:'fm_club', id:cid, patch:club}, {coll:'fm_world', id:'main', patch:{xclubs:(w.xclubs||[]).concat([cid])}}];
  lg.forEach(function(c){ if(fmHuman(W,c)) out.push({coll:'fm_club', id:c, patch:{inbox:fmMsg(now+1,'league','새 구단 '+club.nm+'('+name+' 감독)이 리그에 합류했습니다. 홈·원정 2경기가 내 일정에 추가됩니다.')}}); });
  return {cid:cid, patches:out}; }
/* 관리자: 승인 해제 — 구단은 AI 가 맡고 선수단은 그대로 남는다 */
function fmKick(W, me, cid, now){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; if(cid===me) return {err:'관리자 본인은 해제할 수 없습니다'}; var c=W.clubs[cid]; if(!c || c.ai) return {err:'감독이 없는 구단입니다'};
  var p={ai:true, mgr:{n:'', pin:'', at:0, out:now}}, fx=(typeof fmWxFree==='function')?fmWxFree(c, now, 'out'):null; if(fx){ p.wx=null; p.led=fx.led; }      /* v0.40 급여 예산으로 옮겨 둔 돈은 이적 예산으로 되돌린다(AI 구단은 급여 상한이 없다) */
  return {patches:[{coll:'fm_club', id:cid, patch:p}]}; }
/* 경기 후 회복: 경기 직후 잃은 컨디션의 일부를 바로 되찾는다. 0.58 부터 새 리그 기본은 0.6(빠름) — 전 시즌 시뮬레이션에서 0(없음)이면 경기권을 받는 대로 뛰는 감독이
   AI 구단(컨디션 97 고정)에 크게 밀렸다(승점/경기 0.4 안팎). 값이 없는 예전 리그는 그대로 0. 관리자가 없음 · 보통(0.4) · 빠름(0.6) 중에서 고친다 */
/* v0.57 경기 수에 맞춘 속도: 리그 경기가 22경기(12구단)보다 많으면 그 비율만큼 경기권이 빨리 차고(최대 보유도 늘고) 컨디션도 빨리 돌아온다.
   12구단 리그는 1(그대로) · 16구단 30경기 → 약 1.36 · 20구단 38경기 → 약 1.73 */
function fmLgRounds(W){ var w=W.world||{}, n=(w.lgs && w.lgs.length && typeof FM_LG_N!=='undefined')?FM_LG_N:((w.clubs||[]).length||12); return 2*(n-1); }
function fmPaceK(W){ return Math.max(1, fmLgRounds(W)/22); }
var FM_REC_K=[0,.4,.6];
function fmRecK(W){ var v=+((W.world&&W.world.set&&W.world.set.rec)||0); return FM_REC_K.indexOf(v)>=0?v:0; }
function fmSetRec(W, me, v){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; v=+v; if(FM_REC_K.indexOf(v)<0) return {err:'고를 수 없는 값입니다'}; return {patches:[{coll:'fm_world', id:'main', patch:{set:{rec:v}}}]}; }
/* 리그 초기화 때 관리자를 이어 간다: 같은 이름 · PIN 으로 새 리그의 구단을 바로 맡고(같은 이름의 구단이 있으면 그 구단, 없으면 첫 구단을 예전 이름 · 색으로) 관리자가 된다.
   하루 경기 수 · 경기 후 회복 · 충전 간격 설정도 이어 간다. 다른 감독은 다시 신청해 승인받아야 한다 */
function fmCarryAdmin(D, keep, now){ if(!keep || !keep.n || !keep.pin) return null; var cs=D.clubs, c=cs.filter(function(x){ return keep.nm && x.nm===keep.nm; })[0];
  if(!c){ c=cs[0]; if(keep.nm){ c.nm=keep.nm; if(keep.col) c.col=keep.col; } }
  var W={world:D.world, clubs:{}}; cs.forEach(function(x){ W.clubs[x.id]=x; }); fmMerge(c, fmJoinPatch(W, c.id, keep.n, keep.pin, '', now).patch);
  D.world.adm=c.id; if(keep.set){ if(+keep.set.perDay>=1) D.world.set.perDay=+keep.set.perDay; if(FM_REC_K.indexOf(+keep.set.rec)>0) D.world.set.rec=+keep.set.rec; if(typeof FM_TK_M!=='undefined' && FM_TK_M.indexOf(+keep.set.tkM)>=0) D.world.set.tkM=+keep.set.tkM; } return c.id; }      /* v0.59.2 충전 간격(실제 시간)도 이어 간다 */
function fmSetPerDay(W, me, n){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; n=Math.round(+n); if(!(n>=1 && n<=12)) return {err:'하루 경기 수는 1~12 사이로 정합니다'}; return {patches:[{coll:'fm_world', id:'main', patch:{set:{perDay:n}}}]}; }
/* PIN: 영문 대소문자 · 숫자 · 특수문자 4~20자 (공백 · 한글 제외, 대소문자 구분). 예전 숫자 PIN 도 그대로 맞는다 */
var FM_PIN_RULE='영문·숫자·특수문자 4~20자';
function fmPinOk(pin){ return /^[\x21-\x7E]{4,20}$/.test(String(pin==null?'':pin)); }
function fmPinChange(W, me, oldPin, newPin){ var c=W.clubs[me]; if(!c || c.ai || !c.mgr) return {err:'구단이 없습니다'}; if(fmPin(oldPin,c.mgr.n)!==c.mgr.pin) return {err:'지금 PIN이 맞지 않습니다'}; if(!fmPinOk(newPin)) return {err:'새 PIN은 '+FM_PIN_RULE+'입니다 (공백·한글 제외)'}; if(String(newPin)===String(oldPin)) return {err:'지금과 다른 PIN을 입력하세요'}; var ph=fmPin(newPin,c.mgr.n); return {pin:ph, patches:[{coll:'fm_club', id:me, patch:{mgr:{pin:ph}}}]}; }
function fmAdminSet(W, me, cid){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; var c=W.clubs[cid]; if(!c || c.ai) return {err:'감독이 있는 구단만 지정할 수 있습니다'}; return {patches:[{coll:'fm_world', id:'main', patch:{adm:cid}}]}; }
/* 선수 사진: 승인되어 구단을 맡은 감독이면 누구나 본다 (관리자 · 일반 감독 구분 없음) */
function fmFaceOk(W, me){ var c=me&&W.clubs[me]; return !!(c && !c.ai && !c.virt); }
function fmRounds(n){ var t=[], i, r, k, half=[]; for(i=0;i<n;i++) t.push(i); if(n%2) t.push(-1); var m=t.length;
  for(r=0;r<m-1;r++){ var rd=[]; for(k=0;k<m/2;k++){ var a=t[k], b=t[m-1-k]; if(a<0||b<0) continue; rd.push((k===0?r%2:k%2)?[b,a]:[a,b]); } half.push(rd); t.splice(1,0,t.pop()); }
  return half.concat(half.map(function(rd){ return rd.map(function(p){ return [p[1],p[0]]; }); })); }
function fmCupOrder(ids, r){ var o=fmShuffle(ids, r), P=1; while(P<o.length) P*=2; var byes=P-o.length, out=[], i=0, k; for(k=0;k<P/2;k++){ if(k<byes){ out.push(o[i++], null); } else { out.push(o[i++], o[i++]); } } return out; }
/* 새 월드 문서 묶음 */
function fmNewWorld(seed, size, now){
  FM_WSEED=String(seed); var r=fmRng('world'+seed), names=fmShuffle(size<=16?FM_AI_CLUBS.slice(0,16):FM_AI_CLUBS, r).slice(0,size), i, sq=[];
  var all=FM_PACK_IDS.map(fmBase).sort(function(a,b){ return b.ca-a.ca; }), stars={}; all.slice(0,Math.round(all.length*0.17)).forEach(function(b){ stars[b.id]=1; });
  for(i=0;i<size;i++) sq.push([]);
  Object.keys(FM_NEED).forEach(function(pos){ var C=all.filter(function(b){ return !stars[b.id] && b.pos[0]===pos; }), n=FM_NEED[pos]*size, pick=[], k;
    for(k=0;k<n;k++){ var c=C[Math.floor(k*C.length/n)]; if(c && pick.indexOf(c)<0) pick.push(c); }
    var ord=fmShuffle(sq.map(function(_,j){ return j; }), r); pick.forEach(function(b,k){ var rd=Math.floor(k/size), j=k%size; sq[rd%2?ord[size-1-j]:ord[j]].push(b.id); }); });
  /* 실제 선수가 모자란 자리(대략 18구단부터)는 가상 선수로 채워 모든 구단이 포지션별 정원 22명을 갖게 한다 */
  sq.forEach(function(ids,ci){ var st=0; Object.keys(FM_NEED).forEach(function(pos){ var have=ids.filter(function(id){ return fmBase(id).pos[0]===pos; }).length, j; for(j=have;j<FM_NEED[pos];j++) ids.push('g1_'+(ci+1)+'_'+(st+j)); st+=FM_NEED[pos]; }); });
  var forms=['4-4-2','4-2-3-1','4-3-3','4-1-4-1','4-4-2','4-2-3-1','3-5-2','4-3-1-2'], clubs=sq.map(function(ids,i){ var pl={}; ids.forEach(function(id){ pl[id]=fmNewDyn(id, now); });
    return {id:'c'+(i+1), nm:names[i][0], col:names[i][1], ai:true, bud0:FM_BUD0, led:{}, tac:Object.assign({}, FM_TAC0, {form:forms[r.i(forms.length)], ment:1+r.i(3), press:r.i(3), tempo:r.i(3)}), xi:[], bn:[], pl:pl, inbox:{}, at:now}; });
  var ids=clubs.map(function(c){ return c.id; });
  return {world:{v:1, seed:String(seed), at:now, sn:1, sAt:now, size:size, clubs:ids, cup:fmCupOrder(ids, r), cupDraw:1, fmv:(typeof FM_VER!=='undefined'?FM_VER:''), set:{perDay:4, aucH:12, days:21, rec:.6}, hist:{}, cl0:1}, clubs:clubs, res:{r:{}, live:{}}, market:{au:{}, log:{}}, fr:{log:{}}};
}
/* ── 조회 ── */
/* v0.70 회복 · 어린 선수 성장 배율 — 구단 프로젝트(proj.js)가 여기에 더한다 */
function fmRecMul(c, now){ return 1+0.1*fmFacE(c,'md'); }
function fmYgMul(c, p, now){ return 1; }
function fmSquad(W, cid, now){ var c=W.clubs[cid], out=[]; if(!c) return out; for(var id in (c.pl||{})){ if(!fmPlOk(c.pl[id]) || c.pl[id].fl) continue;      /* v0.52 해외 임대 중(d.fl)은 선수단에서 빠진다 */ var p=fmPlayer(id, c.pl[id], now, W.world.sn, (c.ai?1:fmRecMul(c, now))*fmPaceK(W)); if(p) out.push(p); } return out; }
/* 선수단 한도에 쓰는 인원: 우리 팀 선수 + 임대 보낸 선수(시즌 끝에 돌아오므로) — v0.13.3 */
function fmSqN(W, cid, now){ var n=fmSquad(W,cid,now).length, c=W.clubs[cid]; if(c && !c.ai && typeof fmLoOut==='function') n+=fmLoOut(W,cid).length; if(c && !c.ai && typeof fmFlOut==='function') n+=fmFlOut(W,cid).length; return n; }
function fmPlOk(d){ return !!(d && Array.isArray(d.a) && d.tr!=null && d.inj!==undefined); }      /* 진짜 선수 기록은 모두 fmNewDyn 에서 나와 a · tr · inj 를 가진다. 경기 중 팔린 선수에게 경기 결과(사기 · 성장 · 컨디션)만 덧붙어 생긴 조각은 선수가 아니다 (v0.11.8) */
/* v0.53 FM_RPASS: 화면을 한 번 그리는 동안만 쓰는 기억(ui — R). 이적시장 화면은 한 번 그릴 때 소유 지도를 180번 넘게 만들었다. 그리는 도중에는 자료가 바뀌지 않고, 바뀌면(FMS.applyLocal) 지운다 */
var FM_RPASS=null;
function fmOwner(W){ if(FM_RPASS && FM_RPASS.W===W && FM_RPASS.own) return FM_RPASS.own; var o={}; for(var cid in W.clubs){ var pl=W.clubs[cid].pl||{}; for(var id in pl) if(fmPlOk(pl[id])) o[id]=cid; } if(FM_RPASS && FM_RPASS.W===W) FM_RPASS.own=o; return o; }
function fmPlFix(W, me){ var c=me&&W.clubs[me], p={pl:{}}, n=0; if(!c || c.ai) return []; for(var id in (c.pl||{})){ var d=c.pl[id]; if(d && !fmPlOk(d)){ p.pl[id]=null; n++; } }
  var has=function(id){ return !!(id && c.pl && fmPlOk(c.pl[id])); }, xi=c.xi||[], bn=c.bn||[], t=c.tac||{}, tk=t.tk||{};      /* v0.13.3: 떠난 선수가 선발 · 벤치 · 키커 · 주장에 남아 있으면 비운다 */
  if(xi.some(function(id){ return id && !has(id); })){ p.xi=xi.map(function(id){ return has(id)?id:null; }); n++; }
  if(bn.some(function(id){ return !has(id); })){ p.bn=bn.filter(has); n++; }
  ['pk','fk','ck'].forEach(function(k){ if(tk[k] && !has(tk[k])){ (p.tac=p.tac||{}).tk=(p.tac&&p.tac.tk)||{}; p.tac.tk[k]=''; n++; } }); if(t.cap && !has(t.cap)){ (p.tac=p.tac||{}).cap=''; n++; }
  var tps=c.tps||{}; for(var tid in tps){ var tq=tps[tid]; if(!tq || !tq.tac) continue; var tx=tq.xi||[], tb=tq.bn||[];      /* v0.14: 프리셋 선발 · 교체에서도 떠난 선수를 비운다 */
    if(tx.some(function(id){ return id && !has(id); }) || tb.some(function(id){ return !has(id); })){ (p.tps=p.tps||{})[tid]={xi:tx.map(function(id){ return has(id)?id:null; }), bn:tb.filter(has)}; n++; } }
  for(var vk in (c.tpo||{})){ var tv=c.tpo[vk]; if(tv && !(tps[tv] && tps[tv].tac)){ (p.tpo=p.tpo||{})[vk]=null; n++; } }
  if(!Object.keys(p.pl).length) delete p.pl; return n?[{coll:'fm_club', id:me, patch:p}]:[]; }
/* v0.77.1 구단을 떠난 드래프트(r…) · 아카데미(a…) 유망주 — 강화 재료 · 방출 · 계약 만료 · AI 구단의 정리로 소속이 없어지면 자유계약 선수다.
   전에는 자유계약 목록이 실존 선수와 자유계약 유망주(y…)만 세어서, 이 선수들은 검색에서도 사라졌다. 근거: 드래프트 결과(hist.s시즌.dr) · 승격한 아카데미 선수 명부(market.ac) · 이적 기록(명부가 없던 때의 것).
   지명되지 않은 드래프트 유망주와 아직 승격하지 않은 아카데미 선수는 넣지 않는다 */
function fmFreeBack(W){ var o=fmOwner(W), h=W.world.hist||{}, m=W.market||{}, out={}, k, add=function(id){ if(/^[ar]\d/.test(String(id)) && !o[id]) out[id]=1; };
  for(k in h) ((h[k]&&h[k].dr)||[]).forEach(function(x){ if(x) add(x[0]); }); for(k in (m.ac||{})) if(m.ac[k]) add(k); for(k in (m.log||{})) if(m.log[k] && m.log[k].to==='') add(m.log[k].pid); return out; }
function fmAcReg(ids){ var ac={}, n=0; ids.forEach(function(id){ if(/^a\d/.test(id)){ ac[id]=1; n++; } }); return n?[{coll:'fm_market', id:'main', patch:{ac:ac}}]:[]; }
function fmFreeIds(W){ var o=fmOwner(W), ids=FM_PACK_IDS.filter(function(id){ return !o[id]; }); for(var s=1;s<=W.world.sn;s++) for(var i=0;i<FM_YOUTH;i++){ var id='y'+s+'_'+i; if(!o[id]) ids.push(id); } for(var b in fmFreeBack(W)) if(fmBase(b)) ids.push(b); return ids; }
function fmBudget(c){ var s=c.bud0||0, l=c.led||{}; for(var k in l) s+=(+l[k]||0); return Math.round(s*10)/10; }
function fmFixtures(W){ if(W.world.lgs && W.world.lgs.length) return fmFixturesM(W);      /* v0.56 리그 여러 개 — v56.js */
  var w=W.world, xs=w.xclubs||[], key=w.sn+'|'+w.clubs.join(',')+'|'+xs.join(','); if(W._fx && W._fxk===key) return W._fx; var out=[], lg=fmLg(W), n0=w.clubs.length, R0=0, m, j, leg;
  fmRounds(n0).forEach(function(rd,r){ R0=r+1; rd.forEach(function(p,i){ out.push({fid:'L'+r+'_'+i, r:r, h:w.clubs[p[0]], a:w.clubs[p[1]]}); }); });
  /* 시즌 도중 창단한 구단: 먼저 있던 모든 구단과 홈·원정. r 은 자동 진행 속도를 맞추기 위한 값(기존 라운드 범위 안에 고르게) */
  for(m=n0;m<lg.length;m++){ var nc=lg[m], k=0, tot=2*m; for(leg=0;leg<2;leg++) for(j=0;j<m;j++){ var home=(j+leg)%2===0; out.push({fid:'LX'+nc+'_'+lg[j]+(leg?'b':'a'), r:Math.min(Math.max(R0-1,0), Math.floor(k*R0/tot)), h:home?nc:lg[j], a:home?lg[j]:nc, x:1}); k++; } }
  W._fx=out; W._fxk=key; return out; }
function fmRes(W, fid){ return (W.res && W.res.r && W.res.r[fid]) || null; }
function fmNextFx(W, cid){ var fx=fmFixtures(W); for(var i=0;i<fx.length;i++){ var f=fx[i]; if((f.h===cid||f.a===cid) && !fmRes(W,f.fid)) return f; } return null; }
function fmTable(W, li){ var T={}, fx=fmFixtures(W), ids=fmLg(W); if(W.world.lgs && W.world.lgs.length){ li=li>0?li:0; fx=fx.filter(function(f){ return f.lg===li; }); ids=fmLgAll(W, li); }      /* v0.56: 리그 여러 개면 그 리그(가상 구단 포함)의 표 */
  ids.forEach(function(c){ T[c]={cid:c,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0,form:[]}; });
  fx.map(function(f){ return fmRes(W,f.fid); }).filter(Boolean).sort(function(a,b){ return (a.at||0)-(b.at||0); }).forEach(function(x){ var h=T[x.h], a=T[x.a]; if(!h||!a) return; h.p++; a.p++; h.gf+=x.hg; h.ga+=x.ag; a.gf+=x.ag; a.ga+=x.hg;
    if(x.hg>x.ag){ h.w++; a.l++; h.pts+=3; h.form.push('W'); a.form.push('L'); } else if(x.hg<x.ag){ a.w++; h.l++; a.pts+=3; a.form.push('W'); h.form.push('L'); } else { h.d++; a.d++; h.pts++; a.pts++; h.form.push('D'); a.form.push('D'); } });
  return Object.keys(T).map(function(k){ return T[k]; }).sort(function(a,b){ return b.pts-a.pts || (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf || (a.cid<b.cid?-1:1); }); }
/* 컵: 1라운드는 시즌 시작 때 정한 대진(world.cup). v0.10.2 부터(world.cupDraw) 다음 라운드는 앞 라운드가 모두 끝나면 새로 추첨한다 —
   추첨은 리그 시드 · 시즌 · 라운드로 정해지는 섞기라 저장하지 않아도 모든 기기가 같은 대진을 본다. 예전 시즌은 대진표 그대로 */
function fmCupDrawOrder(W, r, winners, li){ var w=W.world; return fmShuffle(winners, fmRng('cupdraw|'+w.seed+'|'+w.sn+'|'+r+(li!=null?'|'+li:''))); }
function fmCupBuild(W, o, li){ var w=W.world, cur=[], i, rounds=[], r=0, draw=!!w.cupDraw, off=li==null?0:li*100; for(i=0;i<o.length;i+=2) cur.push([o[i],o[i+1]]);
  while(cur.length){ var rd=[], next=[]; rd.drawn=true; cur.forEach(function(p,i){ var fid='C'+r+'_'+(off+i), x=fmRes(W,fid), win=0; if(draw && x && p[0] && p[1] && !((x.h===p[0]&&x.a===p[1])||(x.h===p[1]&&x.a===p[0]))) x=null;      /* 추첨과 다른 짝으로 저장된 결과(예전 화면)는 무시 */
    var bye=(p[0]===null||p[1]===null); if(bye) win=p[0]||p[1]||null; else if(p[0]&&p[1]&&x) win=x.win===0?x.h:x.a; var tie={fid:fid,r:r,h:p[0],a:p[1],res:x,win:win,bye:bye}; if(li!=null) tie.lg=li; rd.push(tie); next.push(win); });
    rounds.push(rd); if(cur.length===1) break; cur=[];
    if(draw){ var ready=next.every(function(x){ return !!x; }), dr=ready?fmCupDrawOrder(W, r+1, next, li):null; for(i=0;i<next.length;i+=2) cur.push(ready?[dr[i],dr[i+1]]:[undefined,undefined]); }      /* 아직 추첨 전: 팀이 정해지지 않은 자리 */
    else for(i=0;i<next.length;i+=2) cur.push([next[i],next[i+1]]);
    r++; if(draw) rounds[r-1].next=!!(next.every(function(x){ return !!x; })); }
  rounds.forEach(function(rd,k){ if(k>0 && draw) rd.drawn=!!rounds[k-1].next; }); return rounds; }
/* 컵 다음 라운드 추첨이 나오면 그 라운드에 오른 감독 구단에 한 번 알린다 (v0.11.1). 받은편지함 키가 시즌 · 라운드로 정해져 있어 여러 기기가 동시에 알려도 한 번만 들어간다 */
/* v0.57 리그 여러 개(world.cupL): 리그마다 리그컵 하나(16구단 — 실구단 + 가상 구단, 16강부터). world.cup 은 리그 순서대로 16자리씩 이어 붙인 대진.
   fmCup(W) 는 모든 리그의 같은 라운드를 한 줄로 합쳐 돌려준다(경기마다 .lg) — 마지막 라운드에는 리그 수만큼의 결승이 있다. 한 리그만 보려면 fmCupLg(W, li) */
function fmCupMulti(W){ var w=W.world; return !!(w && w.cupL && w.lgs && w.lgs.length); }
function fmCupLg(W, li){ var w=W.world, n=(typeof FM_LG_N!=='undefined')?FM_LG_N:16; if(typeof fmVInject==='function') fmVInject(W); return fmCupBuild(W, (w.cup||[]).slice(li*n, li*n+n), li); }
function fmCup(W){ var w=W.world; if(!fmCupMulti(W)) return fmCupBuild(W, w.cup||[], null); var all=w.lgs.map(function(L,li){ return fmCupLg(W, li); }), out=[], r;
  for(r=0;r<all[0].length;r++){ var rd=[]; rd.drawn=true; rd.next=true; all.forEach(function(c){ var x=c[r]||[]; x.forEach(function(t){ rd.push(t); }); if(!x.drawn) rd.drawn=false; if(!x.next) rd.next=false; }); out.push(rd); } return out; }
function fmCupOrderM(W, r){ var out=[]; W.world.lgs.forEach(function(L,li){ out=out.concat(fmCupOrder(fmLgAll(W, li), r)); }); return out; }
function fmCupOf(W, cid){ return (fmCupMulti(W) && cid && W.clubs[cid])?fmCupLg(W, fmLi(W, cid)):fmCup(W); }
function fmHistCupId(W, x, cid){ if(x && x.cups && W.world.lgs && cid && W.clubs[cid]){ if(typeof fmVInject==='function') fmVInject(W); return x.cups[fmLi(W, cid)]||x.cup; } return x?x.cup:''; }      /* 지난 시즌 컵 우승 구단 — 리그컵이 여러 개였으면 내 리그의 것 */
function fmHistCup(x, cid){ return !!(x && cid && (x.cup===cid || (x.cups && x.cups.indexOf(cid)>=0))); }
function fmCupAnnounce(W, now){ var w=W.world; if(!w || !w.cupDraw) return null; var cup=fmCup(W), r=-1; cup.forEach(function(rd,i){ if(rd.length && rd.every(function(t){ return t.h!==undefined && t.a!==undefined; })) r=i; });
  if(r<1) return null; var key=(+w.sn||1)*100+r; if((+w.cupAnn||0)>=key) return null; var nm=fmCupName(cup,r), out=[{coll:'fm_world', id:'main', patch:{cupAnn:key}}];
  cup[r].forEach(function(t){ [[t.h,t.a,'홈'],[t.a,t.h,'원정']].forEach(function(x){ var me=x[0], op=x[1]; if(!me || !fmHuman(W,me)) return; var ib={}; ib['mcup'+(+w.sn||1)+'_'+r]={t:now, k:'cup', x:fmJosa('컵 '+nm+' 추첨 — '+(op&&W.clubs[op]?W.clubs[op].nm+'과(와) '+x[2]+' 경기':'부전승으로 다음 라운드'))}; out.push({coll:'fm_club', id:me, patch:{inbox:ib}}); }); });
  return out; }
function fmCupName(rounds, r){ var left=rounds.length-r; return left===1?'결승':left===2?'준결승':left===3?'8강':left===4?'16강':'32강'; }
function fmScorers(W){ var g={}, a={}, rr=(W.res&&W.res.r)||{}; for(var fid in rr){ var x=rr[fid]; if(!x||!x.sc) continue; x.sc.forEach(function(s){ g[s[2]]=(g[s[2]]||0)+1; if(s[3]) a[s[3]]=(a[s[3]]||0)+1; }); } return {g:g, a:a}; }
function fmSeed(W, fid){ return 'm|'+W.world.seed+'|'+W.world.sn+'|'+fid; }
/* 구단 → 경기용 한쪽 */
function fmSideOf(W, cid, now, o){ o=o||{}; var c=W.clubs[cid], pls=fmSquad(W,cid,now); if(c.ai||o.fresh) pls.forEach(function(p){ p.cond=c.ai?97:100; p.inj=0; if(o.fresh) p.sus=0; }); if(c.ai && !o.fresh && !o.cmap && typeof fmAicApply==='function') fmAicApply(W, cid, pls, now, o);      /* v0.60 감독과 맞붙는 공식 경기에서는 AI 구단도 일정대로 지친다 (v60.js) */ if(o.cmap) pls.forEach(function(p){ if(o.cmap[p.id]!=null) p.cond=o.cmap[p.id]; });      /* 원정 투어: 이어지는 컨디션 */
  var P=(!o.xi && o.vs && typeof fmTpFor==='function')?fmTpFor(c, o.vs):null;      /* v0.14 전술 프리셋: 이 상대에게 정해 둔 전술이 있으면 그것으로 */
  var aiT=(c.ai && !o.xi && typeof fmAiTac==='function')?fmAiTac(W, c, pls, o.vs, now, !!o.home):null;      /* v0.18 AI 구단: 선수단에 맞는 포메이션 · 역할, 상대에 맞춘 운영 */
  var S=fmSide({cid:cid, name:c.nm, col:c.col, tac:aiT||(P?P.tac:c.tac), players:pls, xi:o.xi||(P?(typeof fmTpXi==='function'?fmTpXi(c, P, pls):P.xi):c.xi), bn:o.bn||c.bn, auto:!!o.auto, autoPick:!!c.ai||!!o.autoPick});      /* v0.40 선발 11명 · 교체 명단은 모든 전술이 함께 — 프리셋은 그 11명을 자기 포메이션에 놓는다 */ S.famT=fmFamT(c, S.tac.form); S.tp=P?P.id:''; S.tpN=P?P.nm:''; if(aiT) S.aiS=1; if(typeof fmSideExtra==='function') fmSideExtra(W, c, S, now, o); return S; }
/* 전술 숙련도 0~1: 그 포메이션으로 치른 공식 경기 수 (8경기면 완성). AI 구단은 늘 0.8 */
var FM_FAM_N=8;
function fmFamT(c, form){ if(!c || c.ai) return 0.8; return fmClamp(((c.tf||{})[form]||0)/FM_FAM_N, 0, 1); }
/* v0.79 코치가 치르는 경기의 씨앗에도 치르는 시각을 넣는다 — 전에는 씨앗이 정해져 있어(리그 · 시즌 · 경기) AI 경기 결과를 미리 계산해 볼 수 있었다. 감독이 직접 치르는 경기는 원래 시각이 들어간다(ui2.js) */
function fmSeedT(W, fid, now){ return fmSeed(W,fid)+'|'+Math.floor(+now||0).toString(36); }
function fmPlay(W, fid, h, a, now, cup){ return fmMatchRun(fmMatchNew({home:fmSideOf(W,h,now,{auto:1, vs:a, home:1}), away:fmSideOf(W,a,now,{auto:1, vs:h}), seed:fmSeedT(W,fid,now), cup:cup, kind:cup?'C':'L'})); }
function fmResOf(M, fid, now, by){ var s=fmSummary(M), o={h:s.h,a:s.a,hg:s.hg,ag:s.ag,pk:s.pk||null,et:s.et,win:s.win,sc:s.sc,mom:s.mom,st:s.st,at:now,by:by}; if(M.agg) o.agg=M.agg; return o; }
/* ── 성장 ── */
function fmGrow(p, mins, rt, r, mul){ var age=p.age, gap=p.pa-(p.ca-fmEnCa(p.d)), cap=fmACap(p.d); if(gap<=0.2||age>=30) return null; var af= age<=19?1.5:age<=21?1.25:age<=23?1:age<=25?.7:age<=27?.4:.2;
  var gain=Math.min(gap, af*(mul||1)*(Math.min(1,gap/10)+.15)*(0.05+(mins/90)*0.1*(rt?rt/6.8:1))*(0.7+r()*0.6)), W=FM_W[p.pos[0]], sw=0, i, it=[], ws=[], foc=(typeof fmFocusOf==='function')?fmFocusOf(p.trn):(FM_FOCUS[p.trn]?{keys:FM_FOCUS[p.trn], w:3.5}:null);      /* v0.51 초점: 분야(×3.5) · 특정 능력치 · 역할의 중요 능력치 */
  for(i=0;i<33;i++){ sw+=W[i]; if(W[i] && p.a[i]<cap){ it.push(i); ws.push(W[i]*(foc&&foc.keys.indexOf(FM_AT[i])>=0?foc.w:1)); } }
  if(!it.length) return null; var a=p.a.slice(); for(var k=0;k<3;k++){ var j=r.w(it,ws); a[j]=fmAUp(a[j], Math.round((a[j]+gain*0.2*sw/(3*W[j]))*100)/100, cap); } return a; }
/* 시즌 넘김 때의 성장 · 하락. sn1 = 새 시즌: 한 살 먹는 시즌(0.18.1 — 두 시즌에 한 번)에만 일어난다. sn1 을 안 주면 한 살 먹는 것으로 본다 */
function fmSeasonAge(p, r, sn1){ var a=p.a.slice(), age=sn1?fmAge(p, sn1):p.age+1, ch=false, i; if(sn1 && age<=p.age) return null; if(age>=FM_VET){ FM_GRP.phys.forEach(function(j){ a[j]=Math.max(1, Math.round((a[j]-(age-FM_VET+1)*0.22-r()*0.2)*100)/100); }); ch=true; } if(age>=FM_VET_TECH){ FM_GRP.tech.forEach(function(j){ a[j]=Math.max(1, Math.round((a[j]-0.2)*100)/100); }); }
  if(age<=24 && p.pa-(p.ca-fmEnCa(p.d))>1){ var W=FM_W[p.pos[0]], cap=fmACap(p.d); for(i=0;i<33;i++) if(W[i]>=3 && r()<.5){ a[i]=fmAUp(a[i], Math.round((a[i]+0.15+r()*0.25)*100)/100, cap); ch=true; } } return ch?a:null; }
/* ── 경기 뒤 구단 패치 ── */
function fmAfter(W, cid, si, sum, kind, fid, now){ var c=W.clubs[cid]; if(!c||c.ai) return null; var fmK=(sum.form&&sum.form[si])||(c.tac&&c.tac.form)||'4-4-2',      /* v0.14: 그 경기에 실제로 쓴 포메이션(프리셋)의 숙련도가 오른다 */ tfp={}; tfp[fmK]=Math.min(FM_FAM_N*2+4, ((c.tf||{})[fmK]||0)+1); var patch={pl:{}, led:{}, tf:tfp}, won=sum.win===si, draw=sum.win===-1, r=fmRng('gr|'+fid+'|'+cid+'|'+W.world.sn), wage=0, rk=fmRecK(W), chase=(typeof fmChaseMul==='function')?fmChaseMul(W, cid, now):1;      /* v0.54 추격 성장 */
  fmSquad(W,cid,now).forEach(function(p){ var x=sum.pl[si][p.id], np={}, o=p.d.st||{}; wage+=p.w;
    if(x){ np.st={ap:(o.ap||0)+1, mn:(o.mn||0)+x.mn, g:(o.g||0)+x.g, as:(o.as||0)+x.as, rs:fmR1((o.rs||0)+x.rt), yc:(o.yc||0)+x.yc, rc:(o.rc||0)+x.rc, mom:(o.mom||0)+(sum.mom===p.id?1:0)}; np.c=[Math.max(20, fmR1(rk?x.c+(100-x.c)*rk:x.c-5)), now]; if(x.inj) np.inj=now+Math.round(x.inj*(1-0.1*fmFacE(c,'md')))*3600000; if(x.rc && kind==='L') np.sus=1; }
    else if(p.sus && kind==='L') np.sus=0;
    var m=p.mor+(won?5:(draw?0:-5))+(x?(x.rt>=7.2?3:(x.rt<5.8?-2:0)):-1); np.m=Math.round(fmClamp(m+(70-m)*.06,15,100));
    var a2=fmGrow(p, x?x.mn:0, x?x.rt:0, r, (1+0.15*fmFacE(c,'tr'))*chase*fmYgMul(c, p, now)); if(a2) np.a=a2; patch.pl[p.id]=np; });
  if(typeof fmLoShare==='function') wage+=fmLoShare(W, cid, now);      /* v0.53 임대 보낸 24세 이상 선수의 급여 절반 */
  var k=kind+'|'+W.world.sn+'|'+fid; patch.led['w|'+k]=-fmR1(wage); if(sum.h===cid) patch.led['g|'+k]=(kind==='E'?FMR.gate_E:(kind==='C'?FMR.gate_C:FMR.gate_L))+fmR1(FMR.gate_st*fmFacE(c,'st')); if(won) patch.led['b|'+k]=kind==='L'?FMR.win_L:FMR.win_CE; else if(draw) patch.led['b|'+k]=FMR.draw; if(typeof fmAfterExtra==='function') fmAfterExtra(W, c, si, sum, kind, patch, fid, now); if(typeof fmAfterPrep==='function') fmAfterPrep(W, c, si, sum, kind, patch); return patch; }
function fmMsg(now, k, x){ if(typeof fmJosa==='function') x=fmJosa(x); var o={}; o['m'+now.toString(36)+Math.floor(Math.random()*1e4).toString(36)]={t:now,k:k,x:x}; return o; }
/* 경기 결과 → 저장할 패치 목록 */
function fmCommit(W, M, kind, fid, me, now){ var s=fmSummary(M), out=[], res={r:{}, live:{}}; s.form=[fmFormMain(M, 0), fmFormMain(M, 1)];      /* v0.40 경기 중에 프리셋을 바꿨으면 가장 오래 쓴 포메이션 */ res.r[fid]=fmResOf(M,fid,now,me); res.live[fid]={by:'',at:0}; out.push({coll:'fm_res', id:'s'+W.world.sn, patch:res});
  [s.h,s.a].forEach(function(cid,si){ var p=fmAfter(W,cid,si,s,kind,fid,now); if(!p) return; try{ p.lx=fmLxOf(W, cid, M.T[si], now, M.score[si]-M.score[1-si]); }catch(e){} if(cid===me) p.pend={fid:'',seed:'',at:0}; else { var o=W.clubs[s.h===cid?s.a:s.h], my=si===0?s.hg:s.ag, op=si===0?s.ag:s.hg; p.inbox=fmMsg(now,'match',(kind==='C'?'컵 ':(kind==='E'?'챔피언스리그 ':'리그 '))+o.nm+'전이 진행됐습니다 — '+my+' : '+op+(s.win===si?' 승리':(s.win===-1?' 무승부':' 패배'))); } out.push({coll:'fm_club', id:cid, patch:p}); });
  return out; }
/* 지난 공식 경기 선발 (v0.10.8 구단 보기 · 상대 분석 보고서용): 킥오프 선발 11명 [선수, 자리, 가로, 세로, 역할] · 포메이션 · 최근 5경기 포메이션 · 그 경기의 성향 6가지
   지금 저장된 선발이 아니라 '지난 경기'를 보여 주므로 상대가 막 바꾼 선발은 보이지 않는다 */
/* 구단 보기 · 분석 보고서용: 지난 공식 경기 선발(교체로 들어온 선수 제외, 퇴장 · 교체된 선발 포함) · 포메이션 · 최근 5경기 포메이션 · 성향 */
function fmLxOf(W, cid, S, now, d){ var c=W.clubs[cid], old=(c&&c.lx)||{}, on=S.on.concat(S.off).filter(function(x){ return x && !x.used; }), nm=fmFormNm(S.tac), en=fmTacSt(S.tac), st=S.k0||en, as=Object.assign({}, old.as||{}); if(d) as[d>0?'w':'l']=en.slice(0,3);      /* v0.77 전에는 경기가 끝난 때의 전술을 성향으로 적었다 — 코치가 이기는 동안 내려앉아서 「매우 공격적」인 팀이 「매우 수비적」으로 보였다. 이제 st = 킥오프, as.w · as.l = 이기고 · 지고 끝난 마지막 경기의 마지막 성향(멘탈리티 · 압박 · 라인) */
  var xi=on.map(function(x){ var sl=(S.slots&&S.slots[x.si])||[x.pos,.5,.5]; return [x.id, x.pos, Math.round(sl[1]*100)/100, Math.round(sl[2]*100)/100, (x.role&&x.role.k)||'']; });
  return {f:nm, xi:xi, h:(old.h||[]).concat([nm]).slice(-5), st:st, as:as, k:1, t:now}; }
/* ── 자동 진행: AI끼리 경기 · 마감 지난 경기 · 경매 정산 ── */
function fmHuman(W, cid){ var c=W.clubs[cid]; return !!(c && !c.ai); }
/* v0.46 밀린 경기를 한 번에 여러 개 자동으로 치를 때: 앞 경기의 구단 패치(선수 기록 · 컨디션 · 부상 · 사기)를 바로 W 에 반영해 다음 경기가 이어받게 한다.
   전에는 모든 경기가 같은 옛 상태에서 계산돼 시즌 기록(출전 · 골)이 마지막 경기 몫만 남았다. 돌려주는 패치는 그대로라 호출한 쪽이 한 번 더 합쳐도 결과가 같다 */
/* v0.46 한 번에 감독 구단 경기를 여러 개 자동 진행하면 두 번째 경기가 첫 경기 전 상태(출전 · 기록 · 체력)로 계산돼 앞 경기 기록이 덮였다.
   복사본 세계에 앞 경기 결과를 반영해 다음 경기를 계산한다 (원래 세계 · 구단 문서는 건드리지 않음) */
function fmAsKeep(W, p){ if(p && p.coll==='fm_club' && W.clubs[p.id] && p.patch) W.clubs[p.id]=fmMerge(JSON.parse(JSON.stringify(W.clubs[p.id])), JSON.parse(JSON.stringify(p.patch))); }
function fmAutoSim(W, now, limit){ W=Object.assign({}, W); W.clubs=Object.assign({}, W.clubs); var w=W.world, fx=fmFixtures(W), maxR=-1, res={r:{}}, n=0, late=now>(w.sAt||0)+(w.set.days||21)*86400000, extra=[];
  fx.forEach(function(f){ if(fmRes(W,f.fid) && (fmHuman(W,f.h)||fmHuman(W,f.a)) && f.r>maxR) maxR=f.r; });
  if(!fmLg(W).some(function(c){ return fmHuman(W,c); })) return [];      /* 감독이 한 명도 없으면 아무것도 진행하지 않는다 (v0.10: 새 리그를 만들자마자 AI끼리 컵을 끝내 버리던 문제) */
  fx.forEach(function(f){ if(n>=(limit||40) || fmRes(W,f.fid)) return; var hu=fmHuman(W,f.h)||fmHuman(W,f.a); if((!hu && f.r<=maxR) || late){ var M=fmPlay(W,f.fid,f.h,f.a,now,false); if(hu){ fmCommit(W,M,'L',f.fid,'auto',now).forEach(function(p){ if(p.coll==='fm_res') res.r[f.fid]=p.patch.r[f.fid]; else { extra.push(p); fmAsKeep(W, p); } }); } else res.r[f.fid]=fmResOf(M,f.fid,now,'ai'); n++; } });
  fmCup(W).forEach(function(rd){ rd.forEach(function(t){ if(t.bye||t.res||!t.h||!t.a||n>=(limit||40)) return; var hu=fmHuman(W,t.h)||fmHuman(W,t.a); if(!hu||late){ var M=fmPlay(W,t.fid,t.h,t.a,now,true); if(hu){ fmCommit(W,M,'C',t.fid,'auto',now).forEach(function(p){ if(p.coll==='fm_res') res.r[t.fid]=p.patch.r[t.fid]; else { extra.push(p); fmAsKeep(W, p); } }); } else res.r[t.fid]=fmResOf(M,t.fid,now,'ai'); n++; } }); });
  if(fmCLOn(W)){ var C=fmCL(W), el=now-(w.sAt||0), dayMs=86400000*(w.set.days||21)/21, maxE=-1; C.lp.forEach(function(f){ if(fmRes(W,f.fid) && (fmHuman(W,f.h)||fmHuman(W,f.a)) && f.r>maxE) maxE=f.r; });
    C.all.forEach(function(f){ if(n>=(limit||40) || f.res || !f.ready) return; var hu=fmHuman(W,f.h)||fmHuman(W,f.a), over=late || el>FM_CL_DAYS[f.st]*dayMs;
      if(over || (!hu && (f.st!=='LP' || f.r<=maxE))){ var M=fmPlayE(W,f,now); if(hu){ fmCommit(W,M,'E',f.fid,'auto',now).forEach(function(p){ if(p.coll==='fm_res') res.r[f.fid]=p.patch.r[f.fid]; else { extra.push(p); fmAsKeep(W, p); } }); } else res.r[f.fid]=fmResOf(M,f.fid,now,'ai'); n++; } }); }
  return n?[{coll:'fm_res', id:'s'+w.sn, patch:res}].concat(extra):[]; }
function fmAuctions(W, activeOnly){ var au=(W.market&&W.market.au)||{}, out=[]; for(var k in au){ var x=au[k]; if(!x||!x.pid) continue; if(activeOnly && x.done) continue; var top=null, bb={}; for(var c in (x.b||{})){ var b=x.b[c]; if(!b) continue; bb[c]=b; if(!top || b[0]>top.amt || (b[0]===top.amt && b[1]<top.at)) top={cid:c, amt:b[0], at:b[1]}; } out.push({key:k, pid:x.pid, sel:x.sel||'', min:x.min, st:x.st, end:x.end, b:bb, top:top, done:!!x.done, win:x.win||'', so:+x.so||0}); } return out; }
function fmAuctionOf(W, pid){ return fmAuctions(W,true).filter(function(a){ return a.pid===pid; })[0]||null; }
function fmCommitted(W, cid, exceptKey){ var s=0; fmAuctions(W,true).forEach(function(a){ if(a.key!==exceptKey && a.top && a.top.cid===cid) s+=a.top.amt; }); return s; }
function fmMinBid(W, pid, now){ var o=fmOwner(W)[pid], a=fmAuctionOf(W,pid); if(a) return Math.ceil(Math.max(a.min, a.top?a.top.amt*1.05:a.min)*2)/2; var p=fmPlayer(pid, o?W.clubs[o].pl[pid]:null, now, W.world.sn), v=fmValue(p); if(!o) return Math.max(.5, Math.ceil(v*0.9*2)/2); var c=W.clubs[o]; if(c.ai) return Math.ceil(v*(typeof fmAiAskMul==='function'?fmAiAskMul(W,pid,now):1.25)*2)/2; return p.ask||0; }
/* 입찰 패치 (검증 포함) — 실패하면 {err} */
function fmBid(W, me, pid, amt, now){ var c=W.clubs[me], o=fmOwner(W)[pid], a=fmAuctionOf(W,pid), min=fmMinBid(W,pid,now); if(o===me) return {err:'내 선수입니다'}; if(o && W.clubs[o].virt) return {err:'해외 구단 선수는 영입할 수 없습니다'}; if(!o && /^a\d/.test(pid) && !fmFreeBack(W)[pid]) return {err:'다른 구단 아카데미 소속입니다'};
  var win=fmWindow(W,now); if(o && !a && !win.open) return {err:'이적시장이 닫혀 있습니다. 구단 소속 선수는 이적시장이 열렸을 때만 영입할 수 있습니다 (자유계약 선수는 언제든 가능)'}; if(o && W.clubs[o].pl[pid].loan) return {err:'임대 중인 선수입니다'}; if(o && W.clubs[o].pl[pid].lo) return {err:'다른 구단에서 임대로 뛰고 있는 선수입니다'};
  if(o && !W.clubs[o].ai && !(W.clubs[o].pl[pid].ask>0) && !a) return {err:'판매 등록된 선수가 아닙니다'}; if(o && W.clubs[o].ai && !a && fmSquad(W,o,now).length<=FM_SQ_MIN+2) return {err:'상대 구단의 선수가 부족해 팔지 않습니다'}; if(o && W.clubs[o].ai && !a && typeof fmAiKeeps==='function' && fmAiKeeps(W,pid,now)) return {err:'그 자리 선수가 모자라 상대 구단이 팔지 않습니다'};
  if(typeof fmJoinErr==='function'){ var je=fmJoinErr(W, me, pid, now); if(je) return {err:je}; }      /* v0.13 선수의 구단 선택 — 돈보다 먼저 알려 줌 */
  if(!(amt>=min)) return {err:'최소 '+fmMoney(min)+' 이상 입찰해야 합니다'}; if(fmBudget(c)-fmCommitted(W,me,a&&a.key)<amt) return {err:'예산이 부족합니다 (다른 입찰에 묶인 금액 포함)'}; if(fmSqN(W,me,now)>=FM_SQ_MAX) return {err:'선수단이 가득 찼습니다 ('+FM_SQ_MAX+'명)'};
  if(typeof fmWageGate==='function'){ var wg=fmWageGate(W, me, pid, now); if(wg) return {err:wg}; }      /* v0.12: 급여 상한 */
  var p={au:{}}, H=(W.world.set.aucH||12)*3600000; if(a){ var e={b:{}}; e.b[me]=[amt,now]; if(a.end-now<600000){ var ne=now+600000; if(a.sel && win.open) ne=Math.min(ne, Math.max(a.end, win.end)); if(ne>a.end) e.end=ne; } p.au[a.key]=e; } else { var k=pid+'~'+now.toString(36), n={pid:pid, sel:o||'', min:min, st:now, end:o?Math.min(now+(win.dd?2*3600000:H), win.end):now+H, b:{}}, sa=o&&!W.clubs[o].ai?+(W.clubs[o].pl[pid].soA||0):0; if(sa) n.so=sa;      /* 구단 소속 선수 경매는 이적시장 마감을 넘기지 않는다 · 데드라인 데이에는 2시간 */ n.b[me]=[amt,now]; p.au[k]=n; }
  var ctr=(!o && typeof fmAiCounter==='function')?fmAiCounter(W, pid, amt, me, now, a&&a.top):null;      /* v0.18 그 선수가 필요한 AI 구단이 맞받아친다 */
  if(ctr){ var ak=a?a.key:Object.keys(p.au)[0]; p.au[ak].b[ctr.cid]=[ctr.amt, now+1]; }
  return {patches:[{coll:'fm_market', id:'main', patch:p}], ai:ctr}; }
/* 입찰 철회 (v0.12.1): 마감 1시간 전까지. 지금 최고 입찰자면 위약금 5%(최소 0.5억 · 판매한 감독이 받음), 밀려난 입찰은 공짜.
   최고 입찰자가 빠지면 바로 아래 입찰이 최고가가 되고, 남은 입찰이 없으면 경매가 닫힌다(자유계약 선수는 다시 경매를 열 수 있음) */
var FM_BIDX_H=1, FM_BIDX_FEE=.05;
function fmBidCancelInfo(W, me, pid, now){ var a=fmAuctionOf(W,pid); if(!a || !a.b[me]) return null; var top=!!(a.top && a.top.cid===me), amt=a.b[me][0]; return {a:a, top:top, amt:amt, fee:top?Math.max(.5, fmR1(amt*FM_BIDX_FEE)):0, ok:a.end-now>FM_BIDX_H*3600000, left:a.end-now}; }
function fmBidCancel(W, me, pid, now){ var I=fmBidCancelInfo(W,me,pid,now), c=W.clubs[me]; if(!I) return {err:'이 선수에 넣은 입찰이 없습니다'}; if(!I.ok) return {err:'마감 '+FM_BIDX_H+'시간 전부터는 철회할 수 없습니다'}; if(I.fee && fmBudget(c)<I.fee) return {err:'위약금('+fmMoney(I.fee)+')을 낼 예산이 부족합니다'};
  var a=I.a, nm=fmBase(pid).n, rest=Object.keys(a.b).filter(function(k){ return k!==me; }), e={b:{}}, mk={au:{}}, P=fmPatchMap(), tx='bidx|'+pid+'|'+now.toString(36), mine=P.c(me);
  e.b[me]=null; if(!rest.length){ e.done=1; e.win=''; e.amt=0; } mk.au[a.key]=e;
  if(I.fee){ mine.led[tx]=-I.fee; if(a.sel && W.clubs[a.sel] && !W.clubs[a.sel].ai){ var s=P.c(a.sel); s.led[tx]=I.fee; s.inbox=fmMsg(now,'transfer',nm+' 경매 — '+c.nm+'이(가) 입찰을 철회했습니다. 위약금 '+fmMoney(I.fee)+'이 들어왔습니다'); } }
  mine.inbox=fmMsg(now,'transfer',nm+' 입찰을 철회했습니다'+(I.fee?' (위약금 '+fmMoney(I.fee)+')':'')+(rest.length?'':' — 남은 입찰이 없어 경매가 닫혔습니다'));
  if(I.top && rest.length){ var nt=rest.map(function(k){ return {cid:k, amt:a.b[k][0], at:a.b[k][1]}; }).sort(function(x,y){ return y.amt-x.amt || x.at-y.at; })[0]; if(W.clubs[nt.cid] && !W.clubs[nt.cid].ai) P.c(nt.cid).inbox=fmMsg(now+1,'transfer',nm+' 경매 — 앞선 입찰이 철회되어 최고 입찰자가 되었습니다 ('+fmMoney(nt.amt)+')'); }
  return {patches:P.out([{coll:'fm_market', id:'main', patch:mk}]), fee:I.fee, closed:!rest.length, top:I.top}; }
function fmSettle(W, now){ var out=[], mk={au:{}, log:{}}, any=false, own=fmOwner(W), club={};
  var cp=function(cid){ return club[cid]||(club[cid]={pl:{}, led:{}, inbox:{}}); };
  fmAuctions(W,true).forEach(function(a){ if(a.end>now) return; any=true; var bids=Object.keys(a.b).map(function(c){ return {cid:c, amt:a.b[c][0], at:a.b[c][1]}; }).sort(function(x,y){ return y.amt-x.amt || x.at-y.at; }), win=null, cur=own[a.pid]||'';
    if(cur===a.sel) for(var i=0;i<bids.length;i++){ var b=bids[i], c=W.clubs[b.cid]; if(c && fmBudget(c)+((club[b.cid]&&Object.keys(club[b.cid].led).reduce(function(s,k){ return s+club[b.cid].led[k]; },0))||0)>=b.amt && fmSqN(W,b.cid,now)<FM_SQ_MAX){ win=b; break; } }
    mk.au[a.key]={done:1, win:win?win.cid:'', amt:win?win.amt:0}; if(!win) return; var nm=fmBase(a.pid).n, tx=a.pid+'|'+a.st, d= a.sel? JSON.parse(JSON.stringify(W.clubs[a.sel].pl[a.pid])) : fmFreeDyn(a.pid, now, W.world.sn); d.ask=0; d.askAt=0; d.req=0; d.cp=null; d.prom=null; d.sr=null; ['ug','ugT','pt','ng','ngX','rs','rsD','rsW','upQ','bo','cl','lp'].forEach(function(k){ delete d[k]; }); d.st={ap:0,mn:0,g:0,as:0,rs:0,yc:0,rc:0,mom:0}; d.ct=3; d.w=fmWage(fmPlayer(a.pid, d, now, W.world.sn)); if(!a.sel && typeof fmFreeTerms==='function'){ var ft=fmFreeTerms(fmPlayer(a.pid, d, now, W.world.sn)); d.ct=ft.ct; d.w=ft.w; }      /* 자유계약 노장: 급여 많이 · 계약 짧게 (v0.12) */
    if(a.sel && typeof fmSoPay==='function'){ var SP={c:cp}; fmSoPay(W,SP,a.pid,a.sel,win.amt,tx,now,win.cid); } d.so=(a.sel && a.so)?{cid:a.sel, pct:a.so}:null; d.soA=0;
    var w=cp(win.cid); w.pl[a.pid]=d; w.led['buy|'+tx]=-win.amt; if(!W.clubs[win.cid].ai) Object.assign(w.inbox, fmMsg(now,'transfer',nm+' 영입 확정! 이적료 '+fmMoney(win.amt)+(a.sel&&a.so?' · 셀온 '+a.so+'%':'')));
    if(a.sel){ var s=cp(a.sel); s.pl[a.pid]=null; s.led['sell|'+tx]=win.amt; Object.assign(s.inbox, fmMsg(now,'transfer',nm+' 이적 — '+W.clubs[win.cid].nm+'(으)로, '+fmMoney(win.amt))); }
    bids.forEach(function(b){ if(b.cid!==win.cid && W.clubs[b.cid] && !W.clubs[b.cid].ai) Object.assign(cp(b.cid).inbox, fmMsg(now,'transfer',nm+' 입찰 실패 — '+W.clubs[win.cid].nm+'이(가) '+fmMoney(win.amt)+'에 영입')); });
    mk.log['t'+a.st.toString(36)+a.pid]={t:now, pid:a.pid, from:a.sel, to:win.cid, amt:win.amt}; own[a.pid]=win.cid; });
  if(!any) return out; out.push({coll:'fm_market', id:'main', patch:mk}); for(var cid in club) out.push({coll:'fm_club', id:cid, patch:club[cid]}); return out; }
/* ── 시즌 마감 ── */
function fmSeasonDone(W){ if(fmFixtures(W).some(function(f){ return !fmRes(W,f.fid); })) return false; var cup=fmCup(W), fins=cup[cup.length-1]; if(!fins.length || !fins.every(function(f){ return f && f.win; })) return false; if(fmCLOn(W) && !fmCL(W).champ) return false; return true; }
function fmPrize(rank, size){ return Math.round(FMR.pz_n+(FMR.pz_1-FMR.pz_n)*(size-rank)/Math.max(1,size-1)); }
/* ───────── 챔피언스리그 (kind 'E'): 리그 12구단 + 가상 해외 12팀. 리그 페이즈(한 장의 순위표) → 플레이오프 · 8강 · 4강(1·2차전) → 결승(단판) ───────── */
var FM_CL_DAYS={LP:9, PO:12, QF:15, SF:18, F:20};      /* 단계별 마감: 시즌 시작 뒤 며칠(시즌 21일 기준). 지나면 남은 경기는 자동 진행 */
var FM_CL_ST=['PO','QF','SF','F'], FM_CL_KR={LP:'리그 페이즈', PO:'플레이오프', QF:'8강', SF:'4강', F:'결승'};
/* 가상 해외 구단을 월드에 얹는다 (저장하지 않는다 · 시즌마다 선수단이 새로 만들어진다) */
function fmXInject(W){ if(!W || !W.world) return; var sn=W.world.sn; if(W._xsn===sn && W.clubs.x0) return; W._xsn=sn;
  FM_XC.forEach(function(X,i){ var pl={}, k; for(k=0;k<FM_XPOS.length;k++){ var id='f'+sn+'_'+i+'_'+k; pl[id]=fmNewDyn(id,0); } W.clubs['x'+i]={id:'x'+i, nm:X[0], col:X[2], nat:X[1], ai:true, virt:1, bud0:0, led:{}, tac:{form:['4-3-3','4-2-3-1','4-4-2'][i%3]}, xi:[], bn:[], pl:pl, mgr:{n:''}}; }); }
/* 참가 구단은 시즌 동안 고정: 지난 시즌 12위 이내(world.clq) → 없으면 시즌 시작 때의 구단 전부(12구단 이하일 때). 도중에 창단한 구단은 다음 시즌부터 */
function fmCLClubs(W){ var w=W.world, q=w.clq; if(q && q.length) return q; return w.clubs.length<=12?w.clubs:[]; }
function fmCLOn(W){ var w=W.world; if(!(w && w.cl0 && w.sn>=w.cl0 && fmCLClubs(W).length)) return false; fmXInject(W); return true; }
/* 리그 페이즈 대진: 구단마다 서로 다른 해외 6팀과 6경기(홈 3 · 원정 3). 같은 리그끼리는 만나지 않는다 */
function fmCLLP(W){ var w=W.world, L=fmCLClubs(W), key='cl'+w.sn+'|'+L.join(','); if(W._cl && W._clk===key) return W._cl;
  var r=fmRng('cl|'+w.seed+'|'+w.sn), idx=[0,1,2,3,4,5,6,7,8,9,10,11], xs=fmShuffle(idx, r), off=fmShuffle(idx, r).slice(0,6), out=[], rd, i;
  for(rd=0;rd<6;rd++) for(i=0;i<L.length;i++){ var lc=L[i], xc='x'+xs[(i+off[rd])%12], home=(rd+i)%2===0; out.push({fid:'E'+rd+'_'+i, st:'LP', r:rd, h:home?lc:xc, a:home?xc:lc}); }
  W._cl=out; W._clk=key; return out; }
function fmCLTable(W){ var T={}, w=W.world; fmCLClubs(W).concat(FM_XC.map(function(_,i){ return 'x'+i; })).forEach(function(c){ T[c]={cid:c,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}; });
  fmCLLP(W).forEach(function(f){ var x=fmRes(W,f.fid); if(!x) return; var h=T[x.h], a=T[x.a]; if(!h||!a) return; h.p++; a.p++; h.gf+=x.hg; h.ga+=x.ag; a.gf+=x.ag; a.ga+=x.hg; if(x.hg>x.ag){ h.w++; h.pts+=3; a.l++; } else if(x.hg<x.ag){ a.w++; a.pts+=3; h.l++; } else { h.d++; a.d++; h.pts++; a.pts++; } });
  var tb=function(c){ return fmHash('clt'+w.seed+w.sn+c); };
  return Object.keys(T).map(function(k){ return T[k]; }).sort(function(a,b){ return b.pts-a.pts || (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf || tb(a.cid)-tb(b.cid); }); }
/* 대회 전체: 순위표 · 토너먼트 대진 · 치를 수 있는 경기 목록(all) */
function fmCL(W){ if(!fmCLOn(W)) return null; var lp=fmCLLP(W), T=fmCLTable(W), lpDone=lp.every(function(f){ return !!fmRes(W,f.fid); }), rk={}, ko={PO:[],QF:[],SF:[],F:[]};
  T.forEach(function(t,i){ rk[t.cid]=i; });
  var tie=function(st,i,p,q){ var hi=p, lo=q; if(p && q && rk[q]<rk[p]){ hi=q; lo=p; } var o={st:st, i:i, hi:hi, lo:lo, legs:[], win:null}, both=!!(hi&&lo);      /* 순위가 높은 쪽(hi)이 2차전을 홈에서 */
    if(st==='F'){ var x=fmRes(W,'EF'); o.legs.push({fid:'EF', st:st, leg:0, h:hi, a:lo, res:x, ready:both}); if(x) o.win=x.win===0?x.h:x.a; }
    else { var f1='E'+st.charAt(0)+i+'a', f2='E'+st.charAt(0)+i+'b', x1=fmRes(W,f1), x2=fmRes(W,f2); o.legs.push({fid:f1, st:st, leg:1, h:lo, a:hi, res:x1, ready:both}); o.legs.push({fid:f2, st:st, leg:2, h:hi, a:lo, res:x2, ready:both&&!!x1, agg:x1?[x1.ag, x1.hg]:null}); if(x2) o.win=x2.win===0?x2.h:x2.a; }
    return o; };
  if(lpDone){ var s=function(n){ return T[n]?T[n].cid:null; };
    ko.PO=[tie('PO',0,s(7),s(8)), tie('PO',1,s(4),s(11)), tie('PO',2,s(6),s(9)), tie('PO',3,s(5),s(10))];
    ko.QF=[tie('QF',0,s(0),ko.PO[0].win), tie('QF',1,s(3),ko.PO[1].win), tie('QF',2,s(1),ko.PO[2].win), tie('QF',3,s(2),ko.PO[3].win)];
    ko.SF=[tie('SF',0,ko.QF[0].win,ko.QF[1].win), tie('SF',1,ko.QF[2].win,ko.QF[3].win)]; ko.F=[tie('F',0,ko.SF[0].win,ko.SF[1].win)]; }
  var all=lp.map(function(f){ return {fid:f.fid, st:'LP', leg:0, r:f.r, h:f.h, a:f.a, res:fmRes(W,f.fid), ready:true}; }); FM_CL_ST.forEach(function(st){ ko[st].forEach(function(t){ t.legs.forEach(function(l){ all.push(l); }); }); });
  return {lp:lp, T:T, rk:rk, lpDone:lpDone, ko:ko, all:all, champ:ko.F[0]?ko.F[0].win:null}; }
function fmCLFx(W, fid){ var C=fmCL(W); if(!C) return null; for(var i=0;i<C.all.length;i++) if(C.all[i].fid===fid) return C.all[i]; return null; }
/* 내가 다음에 치를 챔스 경기 (없거나 아직 대진이 안 나왔으면 null) */
function fmCLNext(W, cid){ var C=fmCL(W); if(!C) return null; for(var i=0;i<C.all.length;i++){ var f=C.all[i]; if((f.h===cid||f.a===cid) && !f.res) return f.ready?f:null; } return null; }
function fmCLName(f){ return FM_CL_KR[f.st]+(f.st==='LP'?' '+(f.r+1)+'차전':(f.leg?' '+f.leg+'차전':'')); }
function fmCLDead(W, st){ var w=W.world; return (w.sAt||0)+FM_CL_DAYS[st]*86400000*(w.set.days||21)/21; }
/* 경기 종류별 옵션: 컵은 단판 승부, 챔스 2차전은 합계 점수로 연장 · 승부차기, 결승은 중립 */
function fmMatchOpts(W, kind, fid){ if(kind==='C') return {cup:true}; if(kind==='E'){ var f=fmCLFx(W,fid); return f?{cup:(f.leg===2||f.st==='F'), agg:f.agg||null, neutral:f.st==='F'}:{}; } return {}; }
function fmPlayE(W, f, now){ var o=fmMatchOpts(W,'E',f.fid); return fmMatchRun(fmMatchNew({home:fmSideOf(W,f.h,now,{auto:1, vs:f.a, home:1}), away:fmSideOf(W,f.a,now,{auto:1, vs:f.h}), seed:fmSeedT(W,f.fid,now), cup:o.cup, agg:o.agg, neutral:o.neutral, kind:'E'})); }
/* 상금(억): 참가 5 + 리그 페이즈 승 2 · 무 0.7 + 순위 보너스 + 라운드 통과 + 우승 */
function fmCLPrize(W, cid){ var C=fmCL(W); if(!C || C.rk[cid]==null) return 0; var rk=C.rk[cid], t=C.T[rk], p=5+t.w*2+t.d*0.7; if(C.lpDone){ if(rk<4) p+=6; else if(rk<12) p+=3; }
  C.ko.PO.forEach(function(x){ if(x.win===cid) p+=4; }); C.ko.QF.forEach(function(x){ if(x.win===cid) p+=6; }); C.ko.SF.forEach(function(x){ if(x.win===cid) p+=9; }); if(C.champ===cid) p+=25; return Math.round(p*FMR.cl_mul*10)/10; }
/* ───────── 이적시장 기간 · 데드라인 데이: 구단 소속 선수 거래(경매 · 바이아웃 · 임대 · 트레이드)는 열려 있을 때만. 자유계약 · 유스는 언제나 ───────── */
var FM_WIN=[[0,8],[12,15]], FM_WIN_KR=['여름 이적시장','겨울 이적시장'];      /* 시즌 시작 뒤 며칠째~며칠째 (시즌 21일 기준) */
/* 시즌 달력의 하루(ms). v0.78: 지난 시즌을 치르는 데 걸린 날수(world.pc)가 설정한 시즌 길이보다 짧으면 그만큼 줄인다 — 이적시장 창 · AI 영입 · AI 강화 · 드래프트 명단 공개만. 경기 마감은 그대로 */
function fmDm(W){ var w=W.world, d=+(w.set&&w.set.days)||21, p=w.pc; if(p && +p.sn===+w.sn && +p.d>0 && typeof fmB78==='function' && fmB78(W)) d=Math.min(d, Math.max(1, +p.d)); return 86400000*d/21; }
function fmWindow(W, now){ var w=W.world, dm=fmDm(W), s=w.sAt||0, d=(now-s)/dm, i;
  for(i=0;i<FM_WIN.length;i++) if(d>=FM_WIN[i][0] && d<FM_WIN[i][1]){ var end=s+FM_WIN[i][1]*dm; return {open:true, i:i, nm:FM_WIN_KR[i], end:end, dd:end-now<=Math.min(86400000, dm)}; }      /* dd: 마지막 하루(시즌 달력 — 길어도 24시간) = 데드라인 데이 */
  for(i=0;i<FM_WIN.length;i++) if(d<FM_WIN[i][0]) return {open:false, next:s+FM_WIN[i][0]*dm, nm:FM_WIN_KR[i]}; return {open:false, next:0, nm:'다음 시즌 '+FM_WIN_KR[0]}; }
/* 여러 구단에 걸친 패치를 모으는 도우미 · 선수 한 명 옮기기 (keep: 계약 · 급여 유지) */
function fmPatchMap(){ var m={}; return {c:function(cid){ return m[cid]||(m[cid]={pl:{}, led:{}}); }, out:function(extra){ return Object.keys(m).map(function(k){ return {coll:'fm_club', id:k, patch:m[k]}; }).concat(extra||[]); }}; }
function fmMovePl(W, P, pid, from, to, now, o){ o=o||{}; var src=W.clubs[from], d=JSON.parse(JSON.stringify(src.pl[pid])), s=P.c(from); d.ask=0; d.loan=o.loan||null; ['sr','ug','ugT','pt','cp','prom','ng','ngX','rs','rsD','rsW','upQ','fl','lp'].forEach(function(k){ delete d[k]; }); if(!d.ambR) d.req=0;      /* v0.42: 새 구단에서는 지위 · 출전 불만 · 협상 기록을 새로 시작한다 */ if(!o.keep){ d.ct=3; d.rc=0; d.st={ap:0,mn:0,g:0,as:0,rs:0,yc:0,rc:0,mom:0}; d.w=fmWage(fmPlayer(pid,d,now,W.world.sn)); delete d.bo; delete d.cl; }      /* v0.51 새 계약 — 보너스 · 부대 조항 없음 (트레이드는 계약을 그대로 넘긴다) */
  P.c(to).pl[pid]=d; s.pl[pid]=null; if(!src.ai){ s.xi=(s.xi||src.xi||[]).map(function(x){ return x===pid?null:x; }); s.bn=(s.bn||src.bn||[]).filter(function(x){ return x!==pid; }); } return d; }
/* ───────── 바이아웃 조항: AI 구단 선수는 가치의 2~3배(그 구단에서 중요할수록 비쌈), 감독 선수는 재계약 때 넣은 금액. 내면 경매 없이 바로 영입 ───────── */
var FM_RC=[[0,1,'없음'],[3,.95,'가치의 3배'],[2.2,.9,'가치의 2.2배'],[1.6,.82,'가치의 1.6배']];      /* [가치 배수, 급여 요구 배수, 이름] 낮은 조항일수록 선수가 급여를 덜 요구한다 */
function fmClause(W, pid, now){ var o=fmOwner(W)[pid]; if(!o) return 0; var c=W.clubs[o], d=c.pl[pid]; if(c.virt || d.loan || d.lo || d.fl) return 0; if(c.ai) return Math.ceil(fmValue(fmPlayer(pid,d,now,W.world.sn))*(typeof fmAiAskMul==='function'?Math.max(2, fmAiAskMul(W,pid,now)*1.7):2.2)); return d.rc||0; }
function fmBuyout(W, me, pid, now, ins){ var o=fmOwner(W)[pid], c=W.clubs[me], amt=fmClause(W,pid,now); ins=(typeof FM_INS_ON!=='undefined' && FM_INS_ON) && !!ins && !!(o && W.clubs[o] && W.clubs[o].ai) && typeof fmInsAdd==='function'; var tot=ins?Math.round(amt*(1+FM_INS_FEE)*10)/10:amt, up=ins?Math.round(tot*FM_INS[0]*10)/10:tot; if(!o || o===me) return {err:'영입할 수 없는 선수입니다'}; if(!amt) return {err:'바이아웃 조항이 없습니다'}; if(!fmWindow(W,now).open) return {err:'이적시장이 닫혀 있습니다'}; if(fmAuctionOf(W,pid)) return {err:'경매가 진행 중인 선수입니다'};
  if(fmSquad(W,o,now).length<=FM_SQ_MIN+(W.clubs[o].ai?2:0)) return {err:'상대 구단의 선수가 부족해 데려올 수 없습니다'}; if(typeof fmWageGate==='function'){ var wg=fmWageGate(W, me, pid, now); if(wg) return {err:wg}; } if(fmBudget(c)-fmCommitted(W,me)<up) return {err:'예산이 부족합니다 (다른 입찰에 묶인 금액 포함)'}; if(fmSqN(W,me,now)>=FM_SQ_MAX) return {err:'선수단이 가득 찼습니다 ('+FM_SQ_MAX+'명)'};
  var P=fmPatchMap(), tx='rc|'+pid+'|'+now.toString(36), nm=fmBase(pid).n, lg={}; if(typeof fmSoPay==='function') fmSoPay(W,P,pid,o,amt,tx,now,me); var dm=fmMovePl(W,P,pid,o,me,now); dm.so=null; dm.soA=0; if(ins) fmInsAdd(P, me, '', tot, tx, now, pid); P.c(me).led['buy|'+tx]=-up; P.c(o).led['sell|'+tx]=amt; P.c(me).inbox=fmMsg(now,'transfer',nm+' 바이아웃 영입! 이적료 '+fmMoney(tot)+(ins?' (지금 '+fmMoney(up)+' · 나머지 7일 · 14일 뒤 분할)':''));
  if(!W.clubs[o].ai) P.c(o).inbox=fmMsg(now,'transfer',nm+' — '+c.nm+'이(가) 바이아웃 '+fmMoney(amt)+'을 내고 데려갔습니다'); lg['r'+now.toString(36)+pid]={t:now, pid:pid, from:o, to:me, amt:amt}; return {patches:P.out([{coll:'fm_market', id:'main', patch:{log:lg}}]), amt:tot, up:up}; }
/* ───────── 임대: AI 구단 선수를 시즌 끝까지 빌린다 (최대 3명). 완전 영입 옵션은 시즌 안에 언제든 ───────── */
var FM_LOAN_MAX=3;
function fmLoanTerms(W, pid, now){ var o=fmOwner(W)[pid]; if(!o) return null; var c=W.clubs[o]; if(!c.ai || c.virt || c.pl[pid].loan || c.pl[pid].lo) return null; var v=fmValue(fmPlayer(pid,c.pl[pid],now,W.world.sn)); return {from:o, fee:Math.max(.5, Math.round(v*0.12*2)/2), opt:Math.ceil(v*1.15)}; }
function fmLoan(W, me, pid, now){ var t=fmLoanTerms(W,pid,now), c=W.clubs[me]; if(!t) return {err:'임대할 수 없는 선수입니다 (AI 구단 선수만 가능)'}; if(!fmWindow(W,now).open) return {err:'이적시장이 닫혀 있습니다'}; if(fmAuctionOf(W,pid)) return {err:'경매가 진행 중인 선수입니다'};
  if(fmSquad(W,me,now).filter(function(p){ return p.d.loan; }).length>=FM_LOAN_MAX) return {err:'임대 선수는 '+FM_LOAN_MAX+'명까지 데려올 수 있습니다'}; if(typeof fmWageGate==='function'){ var wg=fmWageGate(W, me, pid, now); if(wg) return {err:wg}; } if(fmSquad(W,t.from,now).length<=FM_SQ_MIN+2) return {err:'상대 구단의 선수가 부족해 내주지 않습니다'}; if(fmBudget(c)-fmCommitted(W,me)<t.fee) return {err:'예산이 부족합니다'}; if(fmSqN(W,me,now)>=FM_SQ_MAX) return {err:'선수단이 가득 찼습니다 ('+FM_SQ_MAX+'명)'};
  var P=fmPatchMap(), d=fmMovePl(W,P,pid,t.from,me,now,{loan:{from:t.from, sn:W.world.sn, opt:t.opt}}); d.ct=1; P.c(me).led['loan|'+pid+'|'+W.world.sn]=-t.fee; if(typeof fmHxPut==='function') fmHxPut(P.c(me), fmHxKey('li',now,pid), now, 'li', pid, t.from, t.fee, W.world.sn); P.c(me).inbox=fmMsg(now,'transfer',fmBase(pid).n+' 임대 영입 — '+W.clubs[t.from].nm+'에서 시즌 끝까지 (수수료 '+fmMoney(t.fee)+', 완전 영입 옵션 '+fmMoney(t.opt)+')'); return {patches:P.out(), t:t}; }
function fmLoanBuy(W, me, pid, now){ var c=W.clubs[me], d=c.pl[pid]; if(!d || !d.loan) return {err:'임대 선수가 아닙니다'}; if(fmBudget(c)-fmCommitted(W,me)<d.loan.opt) return {err:'예산이 부족합니다'}; var p={pl:{}, led:{}}, lg={}, extra=[]; p.pl[pid]={loan:null, ct:3, so:null}; p.led['buy|lo|'+pid+'|'+W.world.sn]=-d.loan.opt;
  if(d.so && d.so.cid && d.so.cid!==me && W.clubs[d.so.cid] && typeof fmSoPay==='function'){ var cut=Math.round(d.loan.opt*d.so.pct/10)/10, sp={led:{}}; sp.led['so|lo|'+pid+'|'+W.world.sn]=cut; if(!W.clubs[d.so.cid].ai) sp.inbox=fmMsg(now,'transfer',fmBase(pid).n+' 셀온 수익 '+fmMoney(cut)); extra.push({coll:'fm_club', id:d.so.cid, patch:sp}); } p.inbox=fmMsg(now,'transfer',fmBase(pid).n+' 완전 영입! 이적료 '+fmMoney(d.loan.opt));
  lg['l'+now.toString(36)+pid]={t:now, pid:pid, from:d.loan.from, to:me, amt:d.loan.opt}; return {patches:[{coll:'fm_club', id:me, patch:p},{coll:'fm_market', id:'main', patch:{log:lg}}].concat(extra), amt:d.loan.opt}; }
/* ───────── 감독끼리 트레이드: 선수(각 3명까지) + 현금을 맞바꾸자고 제안 → 상대가 수락/거절 (48시간) ───────── */
function fmTrades(W, cid, now){ var tr=(W.market&&W.market.tr)||{}, out=[]; for(var k in tr){ var t=tr[k]; if(!t || t.st!=='open' || t.exp<now || (t.from!==cid && t.to!==cid)) continue; out.push(Object.assign({id:k}, t)); } return out.sort(function(a,b){ return b.t-a.t; }); }
function fmTradeCheck(W, t, now){ var A=W.clubs[t.from], B=W.clubs[t.to], bad=function(c, ids){ return ids.some(function(id){ var d=c.pl[id]; return !d || d.loan || d.fl || fmAuctionOf(W,id); }); }; if(!A || !B || A.ai || B.ai) return '감독이 있는 구단끼리만 할 수 있습니다'; if(!fmWindow(W,now).open) return '이적시장이 닫혀 있습니다';
  if(!t.give.length && !t.get.length) return '주고받을 선수를 고르세요'; if(t.give.length>3 || t.get.length>3) return '선수는 한쪽에 3명까지입니다'; if(bad(A,t.give) || bad(B,t.get)) return '선수 구성이 바뀌었습니다 (이적 · 임대 · 경매 중인 선수는 넣을 수 없습니다)';
  var na=fmSquad(W,t.from,now).length-t.give.length+t.get.length, nb=fmSquad(W,t.to,now).length-t.get.length+t.give.length, la=fmSqN(W,t.from,now)-fmSquad(W,t.from,now).length, lb=fmSqN(W,t.to,now)-fmSquad(W,t.to,now).length; if(na<FM_SQ_MIN || nb<FM_SQ_MIN || na+la>FM_SQ_MAX || nb+lb>FM_SQ_MAX) return '선수단 인원('+FM_SQ_MIN+'~'+FM_SQ_MAX+'명)을 벗어납니다';
  if(t.cash>0 && fmBudget(A)-fmCommitted(W,t.from)<t.cash) return '제안한 쪽의 예산이 부족합니다'; if(t.cash<0 && fmBudget(B)-fmCommitted(W,t.to)<-t.cash) return '받는 쪽의 예산이 부족합니다'; return ''; }
function fmTradeNew(W, me, to, give, get, cash, now){ var t={from:me, to:to, give:give||[], get:get||[], cash:Math.round((+cash||0)*2)/2, t:now, exp:now+48*3600000, st:'open'}, e=fmTradeCheck(W,t,now); if(e) return {err:e};
  if(typeof fmJoinErr==='function'){ var je=''; t.get.some(function(pid){ je=fmJoinErr(W,me,pid,now,{out:t.give}); return !!je; }) || t.give.some(function(pid){ je=fmJoinErr(W,to,pid,now,{out:t.get}); return !!je; }); if(je) return {err:je}; } if(fmTrades(W,me,now).filter(function(x){ return x.from===me; }).length>=5) return {err:'보낸 제안이 너무 많습니다 (5건까지)'};
  var p={tr:{}}, id='t'+now.toString(36)+me; p.tr[id]=t; return {patches:[{coll:'fm_market', id:'main', patch:p},{coll:'fm_club', id:to, patch:{inbox:fmMsg(now,'transfer',W.clubs[me].mgr.n+' 감독이 트레이드를 제안했습니다 — 이적시장 › 제안에서 확인하세요')}}], id:id}; }
function fmTradeAct(W, me, id, act, now){ var t=((W.market&&W.market.tr)||{})[id]; if(!t || t.st!=='open' || t.exp<now) return {err:'이미 끝난 제안입니다'}; var p={tr:{}}, mk={coll:'fm_market', id:'main', patch:p};
  if(act==='cancel'){ if(t.from!==me) return {err:'내가 보낸 제안이 아닙니다'}; p.tr[id]={st:'cancel'}; return {patches:[mk]}; } if(t.to!==me) return {err:'내게 온 제안이 아닙니다'};
  if(act==='no'){ p.tr[id]={st:'no'}; return {patches:[mk,{coll:'fm_club', id:t.from, patch:{inbox:fmMsg(now,'transfer',W.clubs[me].mgr.n+' 감독이 트레이드 제안을 거절했습니다')}}]}; }
  var e=fmTradeCheck(W,t,now); if(e) return {err:e};
  if(typeof fmJoinErr==='function'){ var je=''; t.get.some(function(pid){ je=fmJoinErr(W,t.from,pid,now,{out:t.give}); return !!je; }) || t.give.some(function(pid){ je=fmJoinErr(W,t.to,pid,now,{out:t.get}); return !!je; }); if(je) return {err:je}; }      /* v0.13 선수의 구단 선택 */
  if(typeof fmWageErr==='function'){ var wOf=function(cid, ids){ return ids.reduce(function(s,id){ var d=W.clubs[cid].pl[id]; return s+((d&&d.w)||0); },0); }, inA=wOf(t.to,t.get), outA=wOf(t.from,t.give), inB=wOf(t.from,t.give), outB=wOf(t.to,t.get), ea=fmWageErr(W,t.from,inA-outA,now), eb=fmWageErr(W,t.to,inB-outB,now); if(ea) return {err:W.clubs[t.from].nm+': '+ea}; if(eb) return {err:eb}; }      /* v0.12 급여 상한 */
  var P=fmPatchMap(), lg={}; t.give.forEach(function(pid){ fmMovePl(W,P,pid,t.from,t.to,now,{keep:1}); lg['x'+now.toString(36)+pid]={t:now, pid:pid, from:t.from, to:t.to, amt:0}; }); t.get.forEach(function(pid){ fmMovePl(W,P,pid,t.to,t.from,now,{keep:1}); lg['x'+now.toString(36)+pid]={t:now, pid:pid, from:t.to, to:t.from, amt:0}; });
  if(t.cash){ P.c(t.from).led['trd|'+id]=-t.cash; P.c(t.to).led['trd|'+id]=t.cash; } P.c(t.from).inbox=fmMsg(now,'transfer',W.clubs[me].mgr.n+' 감독이 트레이드를 수락했습니다!'); p.tr[id]={st:'ok'}; p.log=lg; return {patches:P.out([mk])}; }
/* ───────── 이적시장: 스카우트(정보 흐림 → 보고서) · 관심 선수 · AI 구단의 영입 제안 ───────── */
var FM_SC_MAX=3, FM_SC_COST=0.2;
/* 이 선수를 정확히 아는가: 내 선수 · 내 유스 · 스카우트 보고서가 끝난 선수(두 시즌 유효) */
function fmKnown(W, me, pid, owner, now){ if(owner===me) return true; var c=W.clubs[me]||{}; if(owner && c.prep && c.prep.opp===owner && String(c.prep.ks||'').split(',').indexOf('anal')>=0) return true;      /* 상대 분석 훈련을 한 상대 구단 선수는 정확히 (v0.10.8) */ if(c.acad && (c.acad.ids||[]).indexOf(pid)>=0) return true; var s=(c.sc||{})[pid]; return !!(s && s.t<=now && W.world.sn-(s.sn||0)<=1); }
function fmScouting(W, me, now){ var sc=(W.clubs[me]||{}).sc||{}, out=[]; for(var k in sc){ var s=sc[k]; if(!s || W.world.sn-(s.sn||0)>1) continue; out.push({pid:k, t:s.t, done:s.t<=now}); } return out.sort(function(a,b){ return b.t-a.t; }); }
function fmScout(W, me, pid, now){ var c=W.clubs[me], own=fmOwner(W)[pid]; if(own===me) return {err:'내 선수입니다'}; if(own && W.clubs[own].virt) return {err:'해외 구단 선수는 스카우트할 수 없습니다'}; if(fmKnown(W,me,pid,own,now)) return {err:'이미 보고서가 있습니다'};
  var act=fmScouting(W,me,now).filter(function(x){ return !x.done; }); if(act.some(function(x){ return x.pid===pid; })) return {err:'이미 스카우트를 보냈습니다'}; if(act.length>=FM_SC_MAX) return {err:'스카우트는 한 번에 '+FM_SC_MAX+'명까지 보낼 수 있습니다'}; if(fmBudget(c)<FM_SC_COST) return {err:'예산이 부족합니다'};
  var mins=own?120:60, p={sc:{}, led:{}}; p.sc[pid]={t:now+mins*60000, sn:W.world.sn}; p.led['sc|'+pid+'|'+now.toString(36)]=-FM_SC_COST; return {patches:[{coll:'fm_club', id:me, patch:p}], mins:mins}; }
/* 보고서가 없을 때 보이는 값: 잠재력은 범위, 세부 능력치는 대략값. 구단 · 선수마다 정해진 오차라 다시 열어도 같다 */
function fmFog(me, p){ var r=fmRng('fog|'+me+'|'+p.id), lo=Math.round(p.pa-(3+r()*7)), hi=Math.round(p.pa+(3+r()*7)), a=[], i; lo=Math.max(Math.round(p.ca)-2, lo); hi=Math.min(99, Math.max(hi, lo+5)); for(i=0;i<p.a.length;i++) a.push(fmClamp(Math.round(p.a[i]+(r()*5-2.5)),1,20)); return {lo:lo, hi:hi, mid:(lo+hi)/2, a:a}; }
/* 보고서의 한 줄 평: 내 선수단의 같은 자리와 견주어 */
function fmScoutNote(W, me, p, now){ var same=fmSquad(W,me,now).filter(function(x){ return x.pos[0]===p.pos[0]; }).sort(function(a,b){ return b.ca-a.ca; }), best=same[0]?same[0].ca:0, grow=p.pa-p.ca, rl=fmRoleList(p.pos[0]).map(function(r){ return [r, fmRoleFit(p,r)]; }).sort(function(a,b){ return b[1]-a[1]; })[0];
  var lvl=p.ca>=best+2?'지금 바로 주전 — 우리 '+p.pos[0]+' 중 가장 낫습니다':(p.ca>=best-3?'주전 경쟁이 가능합니다':(grow>=10&&p.age<=22?'당장은 백업이지만 크게 자랄 유망주입니다':'우리 팀에서는 백업 수준입니다'));
  return lvl+'. 가장 맞는 역할은 '+rl[0].n+'. 적정 이적료 '+fmMoney(fmValue(p))+' 안팎, 급여 '+fmPay(fmWage(p))+'.'; }
/* AI 구단이 내 선수에게 넣는 영입 제안: 날마다 정해지고 그날 자정(한국 시간)에 사라진다. 하루 한 건만 수락 */
function fmOffers(W, me, now){ var c=W.clubs[me]; if(!c || c.ai) return []; var day=fmDay(now), led=c.led||{}, ofx=c.ofx||{}, k; for(k in led) if(k.indexOf('sell|of|'+day+'|')===0) return [];
  var win=fmWindow(W,now); if(!win.open) return [];
  var r=fmRng('of|'+W.world.seed+'|'+day+'|'+me), n=r()<(win.dd?.95:.55)?1:0; if(n && r()<(win.dd?.8:.25)) n=win.dd?3:2; var sq=fmSquad(W,me,now).sort(function(a,b){ return a.id<b.id?-1:1; }), ais=fmLg(W).filter(function(x){ var o=W.clubs[x]; return o && o.ai && !o.virt && Object.keys(o.pl||{}).length<FM_SQ_MAX; }), out=[];
  if(sq.length<=FM_SQ_MIN || !ais.length) return [];
  for(var i=0;i<n;i++){ var p=r.w(sq, sq.map(function(x){ return (x.ask>0||x.d.req?3:1)*(x.ca>=72?1.5:1)*(x.inj?0.2:1); })), to=r.pick(ais), v=fmValue(p), amt=Math.max(.5, Math.round(v*((win.dd?1.0:0.85)+0.55*r())*2)/2), id='of|'+day+'|'+p.id; if(p.d.loan) continue;
    if(ofx[id] || fmAuctionOf(W,p.id) || out.some(function(o){ return o.pid===p.id; })) continue; out.push({id:id, pid:p.id, to:to, amt:amt, val:v, end:new Date(day+'T00:00:00+09:00').getTime()+86400000}); }
  if(win.dd && win.end-now<=3*3600000){ var r2=fmRng('ofL|'+W.world.seed+'|'+day+'|'+me), q=r2.w(sq, sq.map(function(x){ return x.d.loan||x.inj?0:Math.pow(Math.max(1,x.ca-60),2); })), to2=r2.pick(ais), idL='of|'+day+'|L|'+(q&&q.id);      /* 데드라인 데이 마지막 3시간: AI 구단의 막판 깜짝 제안 (가치의 1.35~1.7배) */
    if(q && !q.d.loan && !ofx[idL] && !fmAuctionOf(W,q.id) && !out.some(function(o){ return o.pid===q.id; })){ var vL=fmValue(q); out.push({id:idL, pid:q.id, to:to2, amt:Math.max(.5, Math.round(vL*(1.35+0.35*r2())*2)/2), val:vL, end:Math.min(win.end, new Date(day+'T00:00:00+09:00').getTime()+86400000), last:1}); } }
  return out; }
function fmOfferTake(W, me, id, now){ var o=fmOffers(W,me,now).filter(function(x){ return x.id===id; })[0]; if(!o) return {err:'제안이 만료됐습니다'}; var c=W.clubs[me]; if(fmSquad(W,me,now).length<=FM_SQ_MIN) return {err:'선수가 '+FM_SQ_MIN+'명 이하라 보낼 수 없습니다'};
  var d=JSON.parse(JSON.stringify(c.pl[o.pid])), nm=fmBase(o.pid).n, mine={pl:{}, led:{}, xi:(c.xi||[]).map(function(x){ return x===o.pid?null:x; }), bn:(c.bn||[]).filter(function(x){ return x!==o.pid; })}, ai={pl:{}}, lg={};
  delete d.lp; d.ask=0; d.ct=3; d.ap=null; d.so=null; d.soA=0; d.st={ap:0,mn:0,g:0,as:0,rs:0,yc:0,rc:0,mom:0}; mine.pl[o.pid]=null; mine.led['sell|'+o.id]=o.amt; mine.inbox=fmMsg(now,'transfer',nm+' 이적 — '+W.clubs[o.to].nm+'(으)로, '+fmMoney(o.amt)); ai.pl[o.pid]=d; lg['o'+now.toString(36)+o.pid]={pid:o.pid, from:me, to:o.to, amt:o.amt, t:now};
  var out=[{coll:'fm_club', id:me, patch:mine},{coll:'fm_club', id:o.to, patch:ai},{coll:'fm_market', id:'main', patch:{log:lg}}]; if(typeof fmSoPay==='function'){ var SP=fmPatchMap(); SP.c(me).led=mine.led; if(fmSoPay(W,SP,o.pid,me,o.amt,'of|'+o.id,now)) SP.out().forEach(function(x){ if(x.id!==me) out.push(x); }); }
  return {patches:out, o:o}; }
function fmOfferNo(me, id){ var p={ofx:{}}; p.ofx[id]=1; return [{coll:'fm_club', id:me, patch:p}]; }
/* ───────── 기자회견: press.js (v0.10 — 경기 상황별 질문) ───────── */
/* ───────── 오늘의 미션: 날마다 3개 (구단 · 날짜로 정해진다). 내가 직접 치른 경기만 센다. 보상은 장부에 한 번만 ───────── */
var FM_MS={ld:['도전 래더 1승',1,1], trn:['훈련 2번 마치기',1,2], tour:['원정 투어 3단계 통과',1.5,3], play:['공식 경기 1경기 치르기',1,1], win:['공식 경기 승리',1.5,1], g3:['공식 경기에서 합계 3골',1.5,3], cs:['무실점 경기',1.5,1], fr:['친선전(도전장) 1경기',.5,1], play2:['공식 경기 2경기 치르기',1.5,2], win2:['하루 2승',2.5,2]};
var FM_MS_N=3;      /* 하루 미션 수 (0.62: 알림 글도 이 값을 쓴다) */
function fmMissions(W, cid, now){ var day=fmDay(now), r=fmRng('ms|'+day+'|'+cid), rest=['win','g3','cs','fr','play2','win2','ld','trn','tour'], pick=['play'], c=W.clubs[cid]||{}, led=c.led||{}, st={n:0,w:0,g:0,cs:0,fr:0}, RR=(W.res&&W.res.r)||{}, lg=(W.fr&&W.fr.log)||{}, f;
  while(pick.length<FM_MS_N) pick.push(rest.splice(r.i(rest.length),1)[0]);
  for(f in RR){ var x=RR[f]; if(!x || x.by!==cid || (x.h!==cid && x.a!==cid) || fmDay(x.at||0)!==day) continue; var mg=x.h===cid?x.hg:x.ag, og=x.h===cid?x.ag:x.hg, pw=x.pk?(x.h===cid?x.pk[0]>x.pk[1]:x.pk[1]>x.pk[0]):false; st.n++; st.g+=mg; if(mg>og || (mg===og && pw)) st.w++; if(og===0) st.cs++; }
  for(f in lg){ var y=lg[f]; if(y && f.slice(-cid.length)===cid && fmDay(y.t||0)===day) st.fr++; }
  var dl=typeof fmDly==='function'?fmDly(c,now):{}, cur={play:st.n, play2:st.n, win:st.w, win2:st.w, g3:st.g, cs:st.cs, fr:st.fr, ld:dl.ldw||0, trn:dl.td||0, tour:dl.tb||0};
  return pick.map(function(k){ var m=FM_MS[k], tx='ms|'+day+'|'+k; return {k:k, t:m[0], r:m[1], goal:m[2], cur:Math.min(m[2],cur[k]||0), done:(cur[k]||0)>=m[2], got:led[tx]!=null, tx:tx}; }); }
function fmMissionClaim(W, cid, k, now){ var m=fmMissions(W,cid,now).filter(function(x){ return x.k===k; })[0]; if(!m) return {err:'오늘의 미션이 아닙니다'}; if(!m.done) return {err:'아직 달성하지 못했습니다'}; if(m.got) return {err:'이미 받았습니다'}; var p={led:{}, xp:+(W.clubs[cid].xp||0)+FMR.xp_ms}; p.led[m.tx]=m.r; return {patches:[{coll:'fm_club', id:cid, patch:p}], r:m.r}; }
/* ───────── 이사회 목표: 선수단 전력 순위에 맞춘 시즌 목표. 달성하면 시즌이 끝날 때 보너스 ───────── */
function fmStrength(W, cid, now){ var a=fmSquad(W,cid,now).map(function(p){ return p.ca; }).sort(function(x,y){ return y-x; }).slice(0,14); return a.reduce(function(s,v){ return s+v; },0)/(a.length||1); }
/* 이사회 목표 (v0.11.8): 시즌 중 선수를 사고팔아 목표가 오르내리지 않게, 그 시즌 처음 정한 목표(c.goal)를 쓴다. 정한 적이 없으면 지금 전력으로 계산 */
function fmGoalOf(tg, s, N){ return {s:s, rank:tg, t:tg<=2?'우승 경쟁':(tg<=4?'상위권 진입':(tg<N-2?'중위권 확보':'하위권 탈출')), bonus:tg<=2?FMR.goal_a:(tg<=4?FMR.goal_b:FMR.goal_c)}; }
function fmGoalCalc(W, cid, now){ var ids=(W.world.lgs && W.world.lgs.length)?fmLgAll(W, fmLi(W,cid)):fmLg(W)      /* v0.56: 리그 여러 개면 내 리그 16구단 안에서 */, st=ids.map(function(c){ return [c, fmStrength(W,c,now)]; }).sort(function(a,b){ return b[1]-a[1]; }), s=1, N=ids.length; st.forEach(function(x,i){ if(x[0]===cid) s=i+1; });
  var tg=s<=2?2:(s<=4?4:(s<=Math.ceil(N/2)+1?Math.min(N-2, Math.ceil(N*2/3)):N-2)); return fmGoalOf(tg, s, N); }
function fmGoal(W, cid, now){ var c=W.clubs[cid], g=c&&c.goal; if(g && g.sn===W.world.sn && g.rank>0){ var o=fmGoalOf(g.rank, g.s||0, (W.world.lgs && W.world.lgs.length)?FM_LG_N:fmLg(W).length); o.lock=1; return o; } return fmGoalCalc(W, cid, now); }
function fmGoalLock(W, me, now){ var c=me&&W.clubs[me]; if(!c || c.ai || (c.goal && c.goal.sn===W.world.sn)) return []; var g=fmGoalCalc(W, me, now), p={goal:{sn:W.world.sn, s:g.s, rank:g.rank, at:now}}; if(typeof fmWageNow==='function') p.wcl={sn:W.world.sn, base:fmWageNow(W, me, now), x:(typeof fmWxCap==='function'?fmWxCap(c):0)}; return [{coll:'fm_club', id:me, patch:p}]; }      /* x: 그때 이적 예산을 옮겨 올려 둔 상한 몫(v0.40) */
/* ───────── 리그 소식: 최근 결과에서 눈에 띄는 것만 (감독이 낀 경기 · 대승 · 컵) ───────── */
function fmNews(W, me, now){ var RR=(W.res&&W.res.r)||{}, out=[], f; for(f in RR){ var x=RR[f]; if(!x || !x.at || now-x.at>3*86400000) continue; var h=W.clubs[x.h], a=W.clubs[x.a]; if(!h||!a) continue; var hum=!h.ai||!a.ai, big=Math.abs(x.hg-x.ag)>=4, eu=f.charAt(0)==='E', cup=f.charAt(0)==='C'||(eu && (hum || f.charAt(1)==='F')); if(!hum && !big && !cup) continue; if((x.h===me||x.a===me) && x.by===me) continue;
    var w=x.hg>x.ag?h:(x.hg<x.ag?a:(x.pk?(x.pk[0]>x.pk[1]?h:a):null)), l=w?(w===h?a:h):null, sc=x.hg+' : '+x.ag+(x.pk?' (PK '+x.pk[0]+'-'+x.pk[1]+')':''), nm=function(c){ return c.nm+(c.ai?'':' ('+c.mgr.n+')'); };
    out.push({t:x.at, k:'r'+W.world.sn+':'+f, o:(w===a?[x.a,x.h]:[x.h,x.a]).filter(function(c){ return !W.clubs[c].ai; }), me:(x.h===me||x.a===me), x:(eu?'[챔스] ':(cup?'[컵] ':''))+(w?nm(w)+(big?' 대승! ':' 승리 — ')+nm(h)+' '+sc+' '+nm(a):nm(h)+' '+sc+' '+nm(a)+' 무승부')}); }
  return out.sort(function(p,q){ return q.t-p.t; }).slice(0,7); }
function fmRollover(W, now){ var w=W.world, sn=w.sn, MLG=!!(w.lgs && w.lgs.length), T=MLG?fmTableRoll(W):fmTable(W), RK=function(t,i){ return t.rk!=null?t.rk:i; }, TN=function(t){ return t.n||T.length; }      /* v0.56 리그 여러 개: T 는 실구단만 · 등수는 내 리그 안의 등수(rk) · 구단 수는 리그 구단 수(n) */, cup=fmCup(W), CWS={}, CRS={}, cwL=[], cw=cup[cup.length-1][0].win, cr='', sc=fmScorers(W), top=Object.keys(sc.g).sort(function(a,b){ return sc.g[b]-sc.g[a]; })[0]||'', out=[], r=fmRng('roll|'+w.seed+'|'+sn);
  cup[cup.length-1].forEach(function(f){ if(!f || !f.win) return; CWS[f.win]=1; cwL.push(f.win); if(f.h && f.a) CRS[f.win===f.h?f.a:f.h]=1; }); if(MLG && fmCupMulti(W)){ var cli=fmLi(W, T[0].cid); cw=cwL[cli]||cw; }      /* v0.57 리그마다 리그컵: 우승 · 준우승이 리그 수만큼 */
  var loanBack={}; var AIR=fmAIRefresh(W, now); var clc=fmCLOn(W)?fmCL(W).champ:''; var hist={}; var AW=null; try{ if(typeof fmAwards==='function') AW=fmAwards(W, now, T, cw, clc); }catch(e){ AW=null; } hist['s'+sn]={champ:T[0].cid, cup:cw, cl:clc||'', table:T.map(function(t){ return t.cid; }), pts:T.map(function(t){ return t.pts; }), top:top, topG:top?sc.g[top]:0, mgr:T.map(function(t){ var c=W.clubs[t.cid]; return c.ai?'':c.mgr.n; }), at:now}; if(MLG && fmCupMulti(W)) hist['s'+sn].cups=cwL; if(AW) hist['s'+sn].aw=AW.aw;
  if(MLG){ var HR={}; T.forEach(function(t){ HR[t.cid]=t.rk; }); hist['s'+sn].rk=HR; hist['s'+sn].lgs=w.lgs.map(function(L,li){ var LT=fmTable(W,li); return {k:L.k, t:LT.map(function(x){ return W.clubs[x.cid]&&W.clubs[x.cid].virt?W.clubs[x.cid].nm:x.cid; }), p:LT.map(function(x){ return x.pts; })}; }); }      /* v0.56 리그별 최종 순위(가상 구단은 이름으로) · 실구단의 리그 안 등수 */
  T.forEach(function(t,i){ var c=W.clubs[t.cid], p={pl:{}, led:{}, aged:sn}; p.led['prize|'+sn]=fmPrize(RK(t,i)+1,TN(t))+(CWS[t.cid]?FMR.cup_w:0)+(CRS[t.cid]?FMR.cup_r:0); var clp=fmCLOn(W)?fmCLPrize(W,t.cid):0; if(clp){ p.led['cl|'+sn]=clp; if(!c.ai) p.inbox=Object.assign(p.inbox||{}, fmMsg(now+5,'season','챔피언스리그 '+(clc===t.cid?'우승! ':'')+'상금 '+fmMoney(clp))); }
    fmSquad(W,t.cid,now).forEach(function(pl){ var np={st:{ap:0,mn:0,g:0,as:0,rs:0,yc:0,rc:0,mom:0}, sus:0, c:[100,now]}, o=pl.d.st||{}, cr=pl.d.car||{}; if(!c.ai && +pl.d.rs>0) np.rs=Math.floor(pl.d.rs/2);      /* v0.43 새 시즌 — 계약 앙금은 절반으로 */ np.car={ap:(cr.ap||0)+(o.ap||0), g:(cr.g||0)+(o.g||0), as:(cr.as||0)+(o.as||0)}; var a2=fmSeasonAge(pl, fmRng('age|'+w.seed+'|'+sn+'|'+pl.id), sn+1); if(a2) np.a=a2; p.pl[pl.id]=np; });
    var ar=AIR.clubs[t.cid]; if(ar) for(var aid in ar.pl) p.pl[aid]=ar.pl[aid];      /* AI 구단: 노장 방출(null) · 새 선수 */
    if(!c.ai){ var sq=fmSquad(W,t.cid,now).sort(function(a,b){ return b.ca-a.ca; }), keep=sq.filter(function(x){ return x.ct>1 && !x.d.loan; }).length, gone=[], kept=[], back=[];
      var hxOk=typeof fmHxPut==='function'; if(hxOk) fmHxPut(p, 'ss'+sn, now, 'ss', '', '', 0, sn, fmHxSeasonRec(W, t.cid, T, now));      /* v0.44 구단 기록장: 시즌 요약 · 임대 종료 · 계약 만료 */
      sq.forEach(function(x){ if(x.d.loan){ p.pl[x.id]=null; var bk=JSON.parse(JSON.stringify(x.d)); bk.loan=null; bk.ct=3; bk.c=[100,now]; bk.st={ap:0,mn:0,g:0,as:0,rs:0,yc:0,rc:0,mom:0}; (loanBack[x.d.loan.from]=loanBack[x.d.loan.from]||{})[x.id]=bk; back.push(x.n); if(hxOk) fmHxPut(p, fmHxKey('le',now,x.id), now, 'le', x.id, x.d.loan.from, 0, sn); return; } if(x.ct>1){ p.pl[x.id].ct=x.ct-1; return; } if(keep<FM_SQ_MIN){ keep++; p.pl[x.id].ct=1; p.pl[x.id].w=fmR2(Math.max(x.w, fmDemand(x))); kept.push(x.n); } else { p.pl[x.id]=null; gone.push(x.n); if(hxOk) fmHxPut(p, fmHxKey('ex',now,x.id), now, 'ex', x.id, '', 0, sn, {w:x.w}); } });
      p.xi=(c.xi||[]).map(function(id){ return p.pl[id]===null?null:id; }); p.bn=(c.bn||[]).filter(function(id){ return p.pl[id]!==null; }); p.acad={sn:0, ids:[]};
      var soon=sq.filter(function(x){ return p.pl[x.id] && p.pl[x.id].ct===1; }).map(function(x){ return x.n; }); if(soon.length) p.inbox=Object.assign(p.inbox||{}, fmMsg(now+3,'contract','이번 시즌이 끝나면 계약이 끝나는 선수 '+soon.length+'명: '+soon.slice(0,6).join(', ')+(soon.length>6?' 외':'')+' — 재계약을 서두르세요.'));
      if(back.length) p.inbox=Object.assign(p.inbox||{}, fmMsg(now+6,'transfer','임대 기간이 끝나 돌아갔습니다: '+back.join(', ')));
      if(gone.length) p.inbox=Object.assign(p.inbox||{}, fmMsg(now+1,'contract','계약 만료로 팀을 떠났습니다: '+gone.join(', '))); if(kept.length) p.inbox=Object.assign(p.inbox||{}, fmMsg(now+2,'contract','선수가 부족해 1시즌 자동 연장: '+kept.join(', '))); }

    if(!c.ai && typeof fmCnt==='function'){ p.xp=(+c.xp||0)+FMR.xp_rk*(TN(t)-RK(t,i))+(CWS[t.cid]?FMR.xp_cup:0)+(clc===t.cid?FMR.xp_cl:0); var cn={}; if(RK(t,i)===0) cn.lgw=fmCnt(c,'lgw')+1; if(CWS[t.cid]) cn.cupw=fmCnt(c,'cupw')+1; if(clc && clc===t.cid) cn.clw=fmCnt(c,'clw')+1; if(Object.keys(cn).length) p.cnt=cn; }
    if(!c.ai){ var gl=fmGoal(W,t.cid,now); if(RK(t,i)+1<=gl.rank){ p.led['goal|'+sn]=gl.bonus; p.inbox=Object.assign(p.inbox||{}, fmMsg(now+4,'season','이사회 목표 달성('+gl.t+' · '+gl.rank+'위 이내) — 보너스 '+fmMoney(gl.bonus))); } else p.inbox=Object.assign(p.inbox||{}, fmMsg(now+4,'season','이사회 목표('+gl.t+' · '+gl.rank+'위 이내)에 미치지 못했습니다. 다음 시즌을 기약합니다.')); }
    if(!c.ai && (AIR.rel||AIR.sign)) p.inbox=Object.assign(p.inbox||{}, fmMsg(now+7,'transfer','비시즌 이적 — AI 구단들이 노장 · 남는 선수 '+AIR.rel+'명을 내보내고 자유계약 선수 '+AIR.sign+'명을 영입했습니다. 이적시장의 이적 기록에서 확인하세요.'));
    if(!c.ai && c.press){ var pr0={}; Object.keys(c.press).forEach(function(k){ if(c.press[k]!=null) pr0[k]=null; }); if(Object.keys(pr0).length) p.press=pr0; }      /* 지난 시즌 기자회견 기록 비우기 */
    if(!c.ai && AW) fmAwardsMerge(AW, t.cid, p, c, now, sn);      /* 시즌 시상식 보상 */
    if(!c.ai) p.inbox=Object.assign(p.inbox||{}, fmMsg(now,'season','시즌 '+sn+' 종료 — '+(MLG?fmLgNm(W,t.lg)+' ':'리그 ')+(RK(t,i)+1)+'위'+(CWS[t.cid]?' · 컵 우승':'')+', 상금 '+fmMoney(p.led['prize|'+sn]))); out.push({coll:'fm_club', id:t.cid, patch:p}); });
  Object.keys(loanBack).forEach(function(cid){ out.push({coll:'fm_club', id:cid, patch:{pl:loanBack[cid]}}); });
  var ids=fmShuffle(fmLg(W), r); out.unshift({coll:'fm_world', id:'main', patch:Object.assign(MLG?{vs:(function(){ var o={}; o['s'+(sn+1)]=fmVsNext(W, now); return o; })()}:{}, {sn:sn+1, sAt:now, ev:null, cw:null      /* v0.57 끝난 휴식기 대회 기록은 비운다(우승 기록은 hist 에 남는다) */, clubs:ids, xclubs:[], size:ids.length, clq:(ids.length>12?T.slice(0,12).map(function(t){ return t.cid; }):[]), cup:(MLG?fmCupOrderM(W, r):fmCupOrder(ids, r)), cupDraw:(W.world.cmp>now)?0:1, hist:hist}, MLG?{cupL:1}:{})});      /* 예전 화면이 남아 있을 수 있는 기간(cmp)에는 추첨 없이 (예전 화면도 같은 대진으로 본다) */ out.push({coll:'fm_res', id:'s'+(sn+1), patch:{r:{}, live:{}}}); var mt=fmMarketTrim(W, now); if(mt.log && typeof fmHxArchive==='function'){ var har=fmHxArchive(W, mt.log, now); for(var hc in har) out.push({coll:'fm_club', id:hc, patch:har[hc]}); }      /* v0.44: 지워질 이적 기록을 감독 구단 기록장으로 */ if(Object.keys(AIR.log).length) mt.log=Object.assign(mt.log||{}, AIR.log); if(Object.keys(mt).length) out.push({coll:'fm_market', id:'main', patch:mt}); return out; }
/* 이적시장 문서가 끝없이 커지지 않게: 끝난 경매 · 트레이드 · 구해요 · 지난 제안, 60일 지난 이적 기록을 지운다(시즌이 넘어갈 때) */
function fmMarketTrim(W, now){ var m=W.market||{}, out={}, D=86400000, put=function(g,k){ (out[g]=out[g]||{})[k]=null; }, k;
  for(k in (m.au||{})){ var a=m.au[k]; if(a && a.done && (a.end||0)<now-2*D) put('au',k); }
  for(k in (m.tr||{})){ var t=m.tr[k]; if(t && (t.st!=='open' || t.exp<now) && (t.exp||0)<now-2*D) put('tr',k); }
  var live={}; for(k in (m.rq||{})){ var q=m.rq[k]; if(!q) continue; if(q.st==='open' && q.exp>now) live[k]=1; else if((q.exp||0)<now-D) put('rq',k); }
  for(k in (m.rp||{})){ var x=m.rp[k]; if(x && !live[x.rq]) put('rp',k); }
  var cut=Math.max(now-60*D, +(W.world&&W.world.sAt)||0);      /* v0.78 이적 기록: 방금 끝난 시즌 것부터 남긴다(새 시즌까지 두 시즌) — 길어도 60일 */
  for(k in (m.log||{})){ var l=m.log[k]; if(l && (l.t||0)<cut) put('log',k); }
  return out; }
/* ── AI 구단 비시즌 정리 (v0.8.4): 시즌이 끝날 때 노장을 내보내고 자유계약 선수를 데려와 포지션별 정원(22명)을 맞춘다 ──
   · 내보내기: 새 시즌 나이 FM_AI_OLD(35)세 이상, 나이 많은 순으로 한 구단에 FM_AI_REL(6)명까지
   · 채우기: 자리마다 '소속 없는 실제 선수'(스타 · 경매 중 제외, 새 시즌 30세 이하) 중 구단 전력에 맞는 선수 → 없으면 가상 선수
   · AI 구단은 이적료를 내지 않는다(배경 구단). 스타급(상위 10%)은 사람 감독 몫으로 남긴다 — 스타는 시즌 중 경매(fmAiShop)로 값을 치르고 데려온다 */
var FM_AI_OLD=FM_VET+2, FM_AI_REL=6, FM_AIR_TMAX=87, FM_AIR_STAR=0.10;      /* v0.26: 비시즌 영입 눈높이 상한 84 → 87 · 사람 감독 몫으로 남기는 스타 상위 17% → 10%(능력 86 이상) */
function fmAIRefresh(W, now){ var w=W.world, sn=w.sn, own=fmOwner(W), au={}, all=FM_PACK_IDS.map(fmBase).slice().sort(function(a,b){ return b.ca-a.ca; }), star={}, pool={}, taken={}, out={}, log={}, nRel=0, nSign=0, P=[], k;
  for(k in FM_NEED) for(var q=0;q<FM_NEED[k];q++) P.push(k);
  all.slice(0,Math.round(all.length*FM_AIR_STAR)).forEach(function(b){ star[b.id]=1; }); fmAuctions(W,true).forEach(function(a){ au[a.pid]=1; });
  fmFreeIds(W).forEach(function(id){ if(id.charAt(0)!=='p' || star[id] || au[id]) return; var b=fmBase(id); if(!b || b.lg) return; var age=fmAge(b, sn+1); if(age>FM_VET) return; (pool[b.pos[0]]=pool[b.pos[0]]||[]).push({id:id, ca:b.ca, age:age}); });
  var loanOut={}; for(var oc in W.clubs){ var pl=W.clubs[oc].pl||{}; for(var lid in pl){ var d=pl[lid]; if(d && d.loan && d.loan.from) (loanOut[d.loan.from]=loanOut[d.loan.from]||[]).push(lid); } }
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return; var sq=fmSquad(W,cid,now), T=fmClamp(Math.round(fmStrength(W,cid,now)-1),72,FM_AIR_TMAX), no=+(String(cid).replace(/\D/g,''))||0, rel=[], have={}, o={pl:{}, n:[0,0]};
    sq.filter(function(p){ return fmAge(p, sn+1)>=FM_AI_OLD; }).sort(function(a,b){ return (b.age-a.age)||(a.ca-b.ca); }).slice(0,FM_AI_REL).forEach(function(p){ rel.push(p.id); o.pl[p.id]=null; log['x'+(now+nRel).toString(36)+p.id]={t:now, pid:p.id, from:cid, to:'', amt:0, ai:1}; nRel++; o.n[0]++; });
    /* v0.27.3 유망주 드래프트 자리: 선수단이 (최대 인원 − 드래프트 라운드)보다 많으면 정원보다 많은 포지션의 후보 선수부터 내보낸다(약한 선수 먼저).
       능력 상위 11명 · 임대와 얽힌 선수는 지키고, 잠재력이 큰 21세 이하는 다른 후보가 없을 때만 — 이게 없으면 시즌마다 2명씩 늘어 몇 시즌 뒤 AI 구단이 모두 가득 차 드래프트를 건너뛴다 */
    var lim=FM_SQ_MAX-(typeof FM_RK_ROUNDS!=='undefined'?FM_RK_ROUNDS:0), rest=sq.filter(function(p){ return rel.indexOf(p.id)<0; }), top={}, nLo=(loanOut[cid]||[]).length; rest.slice().sort(function(a,b){ return (b.ca-a.ca)||(a.id<b.id?-1:1); }).slice(0,11).forEach(function(p){ top[p.id]=1; });
    var hv={}, miss=0; rest.forEach(function(p){ hv[p.pos[0]]=(hv[p.pos[0]]||0)+1; }); (loanOut[cid]||[]).forEach(function(id){ var b=fmBase(id); if(b) hv[b.pos[0]]=(hv[b.pos[0]]||0)+1; }); Object.keys(FM_NEED).forEach(function(k){ miss+=Math.max(0, FM_NEED[k]-(hv[k]||0)); });      /* 아래에서 채울 빈 자리 수만큼 더 비운다 */
    while(rest.length+nLo+miss>lim){ var cn={}; rest.forEach(function(p){ cn[p.pos[0]]=(cn[p.pos[0]]||0)+1; }); var pro=function(p){ return p.age<=21 && p.pa-p.ca>=6; }, dp=rest.filter(function(p){ return !top[p.id] && !p.d.loan && !p.d.lo && (cn[p.pos[0]]||0)>(FM_NEED[p.pos[0]]||0); }).sort(function(a,b){ return (pro(a)-pro(b))||(pro(a)?a.pa-b.pa:0)||(a.ca-b.ca)||(b.age-a.age)||(a.id<b.id?-1:1); })[0]; if(!dp) break;      /* 유망주는 다른 후보가 없을 때만(잠재력 낮은 선수부터) */
      rest=rest.filter(function(p){ return p.id!==dp.id; }); rel.push(dp.id); o.pl[dp.id]=null; log['x'+(now+nRel).toString(36)+dp.id]={t:now, pid:dp.id, from:cid, to:'', amt:0, ai:1}; nRel++; o.n[0]++; }
    sq.forEach(function(p){ if(rel.indexOf(p.id)<0) have[p.pos[0]]=(have[p.pos[0]]||0)+1; }); (loanOut[cid]||[]).forEach(function(id){ var b=fmBase(id); if(b) have[b.pos[0]]=(have[b.pos[0]]||0)+1; });
    var room=FM_SQ_MAX-(sq.length-rel.length+(loanOut[cid]||[]).length);
    Object.keys(FM_NEED).forEach(function(pos){ for(var i=have[pos]||0; i<FM_NEED[pos] && room>0; i++){ var C=(pool[pos]||[]).filter(function(x){ return !taken[x.id]; }), pick=null;
        var A=C.filter(function(x){ return x.age<=FM_VET-1 && x.ca>=T-5 && x.ca<=T+3; }).sort(function(a,b){ return (b.ca-a.ca)||(a.age-b.age); }); if(A.length) pick=A[0].id;
        if(!pick){ var B=C.filter(function(x){ return x.ca>=T-7; }).sort(function(a,b){ return Math.abs(a.ca-T)-Math.abs(b.ca-T) || (a.age-b.age); }); if(B.length) pick=B[0].id; }
        if(!pick){ var sl=P.indexOf(pos), id; for(var g=0;g<40;g++){ id='g'+(sn+1)+'_'+(100+no)+'_'+(sl+22*g); if(!own[id] && !taken[id]) break; } pick=id; }
        taken[pick]=1; var dyn=fmFreeDyn(pick, now, sn+1), pb=fmBase(pick); dyn.ct=2; dyn.w=fmWage(fmPlayer(pick, dyn, now, sn+1)); o.pl[pick]=dyn; log['y'+(now+nSign).toString(36)+pick]={t:now+1, pid:pick, from:'', to:cid, amt:0, ai:1}; nSign++; o.n[1]++; room--; } });
    out[cid]=o; });
  return {clubs:out, log:log, rel:nRel, sign:nSign}; }
/* 감독 랭킹: 시즌 기록 + 현재 순위 */
/* 지난 시즌 기록(hist)에서 이 구단의 리그 등수(0부터 · 없으면 -1) · 리그 우승 여부 — v0.56: 리그가 여러 개였던 시즌은 리그 안 등수(h.rk) */
function fmHistRk(h, cid){ if(!h) return -1; if(h.rk) return h.rk[cid]!=null?+h.rk[cid]:-1; return h.table?h.table.indexOf(cid):-1; }
function fmHistChamp(h, cid){ return !!(h && (h.rk?h.rk[cid]===0:h.champ===cid)); }
/* 감독 랭킹 → [{n, cid, now, champ, cup, cl, evc, sc, seasons, best, pts, cur, log:[{sn, x, v}]}]
   명성(v0.77.2 — 전에는 리그와 컵만 셌다): 리그 (구단 수 − 등수 + 1) × 2, 우승 +10 · 나머지는 FM_RKP(v77.js) — 컵 · 슈퍼컵 · 챔피언스리그 · 이벤트 경기는 어디까지 갔는지로. 진행 중인 대회는 지금까지 오른 단계만큼, 진행 중인 리그(cur)는 지금 등수의 점수를 치른 경기 비율만큼 */
function fmManagers(W){ var m={}, T=(W.world.lgs && W.world.lgs.length)?fmTableRoll(W):fmTable(W), h=W.world.hist||{}, sn0=W.world.sn, P=FM_RKP; var get=function(n){ return m[n]||(m[n]={n:n, champ:0, cup:0, cl:0, evc:0, sc:0, seasons:0, best:99, pts:0, log:[]}); }, add=function(g, sn, x, v){ if(!v) return; g.pts+=v; g.log.push({sn:sn, x:x, v:v}); };
  Object.keys(h).forEach(function(k){ var s=h[k], sn=+k.slice(1); if(!s) return; (s.mgr||[]).forEach(function(n,j){ if(!n) return; var c=s.table[j], i=s.rk?(+s.rk[c]||0):j, N=s.rk?FM_LG_N:s.table.length      /* v0.56: 리그 여러 개였던 시즌은 리그 안 등수 */, g=get(n), q=(s.clr||{})[c]; g.seasons++; if(i===0) g.champ++; if(i+1<g.best) g.best=i+1;
    add(g, sn, '리그 '+(i===0?'우승':(i+1)+'위'), Math.max(0,(N-i))*2+(i===0?10:0)); if(s.cup===c || (s.cups && s.cups.indexOf(c)>=0)){ g.cup++; add(g, sn, '컵 우승', P.cup); } if(s.sc===c){ g.sc++; add(g, sn, '슈퍼컵 우승', P.sc); }
    if(s.cl===c){ g.cl++; add(g, sn, '챔피언스리그 우승', P.cl.W); } else if(q && P.cl[q[0]]) add(g, sn, '챔피언스리그 '+fmClrNm(q[0]), P.cl[q[0]]); }); });
  T.forEach(function(t,i){ var c=W.clubs[t.cid]; if(c.ai) return; var g=get(c.mgr.n); g.cid=t.cid; g.now=(t.rk!=null?t.rk:i)+1; g.w=t.w; g.d=t.d; g.l=t.l; var N=t.rk!=null?FM_LG_N:T.length, tot=t.rk!=null?30:2*(N-1), r=g.now-1; g.cp=t.p; g.ct=tot; g.cur=Math.round((Math.max(0,(N-r))*2+(r===0?10:0))*Math.min(1, t.p/(tot||1))); });      /* v0.77.2 진행 중인 리그: 지금 등수의 점수 × 치른 경기 비율 — 전에는 승점을 그대로 더해, 시즌이 끝나 등수 점수로 바뀌면 명성이 줄었다 */
  if(!(h['s'+sn0]||{}).table){ var L=fmRkLive(W); L.forEach(function(x){ var c=W.clubs[x.cid]; if(!c || c.ai || !c.mgr) return; var g=get(c.mgr.n); if(x.k==='cup') g.cup++; if(x.k==='sc') g.sc++; if(x.k==='cl' && x.w) g.cl++; add(g, sn0, x.x, x.v); }); }
  fmEvrAll(W).forEach(function(r){ var g=get(r.m), v=fmEvrPt(r); if(r.fin==='ch') g.evc++; add(g, r.sn, r.nm+' '+(r.fin==='ch'?'우승':(r.fin==='ru'?'준우승':r.reach))+(r.live?'(진행 중)':''), v); });
  return Object.keys(m).map(function(k){ return m[k]; }).sort(function(a,b){ return (b.pts+(b.cur||0))-(a.pts+(a.cur||0)) || b.pts-a.pts; }); }
function fmH2H(W){ var o={}, lg=(W.fr&&W.fr.log)||{}; for(var k in lg){ var x=lg[k]; if(!x) continue; var a=x.h<x.a?x.h:x.a, b=x.h<x.a?x.a:x.h, key=a+'|'+b, e=o[key]||(o[key]={a:a,b:b,wa:0,d:0,wb:0,ga:0,gb:0,n:0}), ag=x.h===a?x.hg:x.ag, bg=x.h===a?x.ag:x.hg; e.n++; e.ga+=ag; e.gb+=bg; if(ag>bg) e.wa++; else if(ag<bg) e.wb++; else e.d++; } return o; }
/* ── 시설 · 계약 · 유스 아카데미 ── */
/* v0.26: 5단계 → 10단계. 1~5단계는 단계마다 효과 1칸, 6~10단계는 단계마다 반 칸(fmFacEv) — 5단계 4칸 · 10단계 6.5칸. 비용은 FM_FAC_COST[올릴 단계] */
var FM_FAC={tr:['훈련장','선수 성장 속도 +15%/단계'], yt:['유스 아카데미','시즌마다 유망주 +1명 · 잠재력 상승'], st:['경기장','홈 경기 관중 수입 · 급여 상한 증가'], md:['의료 센터','컨디션 회복 +10% · 부상 기간 −10%/단계']}, FM_FAC_MAX=10, FM_FAC_COST=[0,0,30,60,110,180,200,240,290,350,420];
function fmFacEv(lv){ return lv<=5?lv-1:4+(lv-5)*0.5; }      /* 효과 칸 수 */
function fmFacE(c, k){ return fmFacEv(fmFac(c,k)); }
function fmAcadN(lv){ return 2+(lv<=5?lv:5+Math.ceil((lv-5)/2)); }      /* 시즌마다 들어오는 유망주 수: 5단계 7명 · 6~7단계 8명 · 8~9단계 9명 · 10단계 10명 */
/* 단계마다 느는 양: 5단계까지는 한 칸, 6단계부터는 반 칸(fmFacEv). 전에는 「+3억 · +0.5억/단계」라고만 적어 6단계 이상에서 실제 증가(+1.5억 · +0.25억)와 맞지 않았다(v0.35.3).
   lv 를 주면 다음 투자에 해당하는 구간을 굵게 */
function fmFacDesc(k, lv){ var n=function(v){ return (Math.round(v*100)/100)+''; }, a, b;
  if(k==='st'){ a='홈 관중 수입 +'+n(FMR.gate_st)+'억 · 급여 상한 +'+n(FMR.wc_st)+'억/단계'; b='관중 +'+n(FMR.gate_st/2)+'억 · 급여 상한 +'+n(FMR.wc_st/2)+'억/단계'; }
  else if(k==='tr'){ a='선수 성장 속도 +15%/단계'; b='성장 속도 +7.5%/단계'; }
  else if(k==='md'){ a='컨디션 회복 +10% · 부상 기간 −10%/단계'; b='회복 +5% · 부상 기간 −5%/단계'; }
  else { a='시즌마다 유망주 +1명/단계 · 잠재력 상승'; b='유망주 +1명 (6 · 8 · 10단계) · 잠재력 상승'; }
  if(lv==null) return '5단계까지 '+a+' · 6단계부터 '+b;      /* 가이드: 두 구간 모두 */
  return lv<5?a:(k==='yt'?b:'6단계부터 '+b); }      /* 화면: 지금 단계에서 다음 투자에 해당하는 구간만(한 줄) */
/* 지금 단계(lv)에서 받는 효과를 한 줄로 */
function fmFacNow(k, lv){ var e=fmFacEv(lv), pc=function(v){ return Math.round(v*10)/10; };
  if(k==='tr') return '성장 속도 +'+pc(15*e)+'% · 훈련 슬롯 '+(1+Math.min(5,lv))+'칸';
  if(k==='yt') return '시즌마다 유망주 '+fmAcadN(lv)+'명';
  if(k==='st') return '관중 수입 +'+fmMoney(FMR.gate_st*e)+' · 급여 상한 +'+fmMoney(fmR1(FMR.wc_st*e));
  return '컨디션 회복 +'+pc(10*e)+'% · 부상 기간 −'+pc(10*e)+'%'; }
function fmR2(v){ return Math.round(v*100)/100; }
function fmFac(c, k){ return fmClamp((c && c.fac && +c.fac[k])||1, 1, FM_FAC_MAX); }
function fmUpgrade(W, me, k){ var c=W.clubs[me], lv=fmFac(c,k); if(lv>=FM_FAC_MAX) return {err:'이미 최고 단계입니다'}; var cost=FM_FAC_COST[lv+1]; if(fmBudget(c)-fmCommitted(W,me)<cost) return {err:'예산이 부족합니다 ('+fmMoney(cost)+' 필요)'}; var p={fac:{}, led:{}}; p.fac[k]=lv+1; p.led['fac|'+k+'|'+(lv+1)]=-cost; return {patches:[{coll:'fm_club', id:me, patch:p}]}; }
/* 재계약: 선수가 바라는 급여(경기당) */
function fmDemand(p){ return fmR2(fmWage(p)*(1.05+(p.mor<50?.15:0)+(p.age<=23&&p.pa-p.ca>4?.1:0))); }
/* 재계약 최저 급여 (v0.11.8): 계약이 1시즌보다 많이 남은 선수는 지금 급여보다 깎이는 재계약을 받지 않는다(급여 깎기용 재계약 막기). 마지막 시즌이면 지금 급여의 80%까지 */
function fmRenewFloor(p){ return fmR2((p.w||0)*(p.ct>1?1:0.8)); }
/* 재계약에서 선수가 처음 부르는 급여 (v0.42 — 협상은 ct.js). 조건: 바이아웃 조항 · 지위(sr) · 계약금(bn, 억). 이 금액을 그대로 주면 흥정 없이 계약한다 */
function fmRenewNeed(W, me, p, rcK, o){ o=o||{}; var now=o.now||0, C=fmNgCalc(W, me, p, {sr:FM_SR[o.sr]?o.sr:fmSrOf(W,me,p,now), rc:rcK||0, bn:o.bn||0}, now); if(C.err) C=fmNgCalc(W, me, p, {sr:fmSrOf(W,me,p,now), rc:rcK||0, bn:o.bn||0}, now); return C.err?fmR2(fmDemand(p)):C.open; }
/* yrs = 이번 시즌 뒤로 더 뛸 시즌 수 (v0.16.3) → ct = yrs + 1.
   o.offers 가 있으면 그 협상(제안 목록)을 처음부터 다시 돌려 「선수가 받아들인 조건」인지 확인하고, 없으면 처음 부른 금액 이상일 때만 계약한다 */
function fmRenew(W, me, pid, yrs, wage, rcK, o){ o=o||{}; var c=W.clubs[me], d=c.pl[pid], now=o.now||0; if(!d) return {err:'내 선수가 아닙니다'}; var p=fmPlayer(pid, d, now, W.world.sn), blk=fmNgBlock(W, me, p, now); if(blk) return {err:blk};
  var t=fmNgTerms({w:wage, bn:o.bn, sr:FM_SR[o.sr]?o.sr:fmSrOf(W,me,p,now), y:yrs, rc:rcK, ap:o.ap, g:o.g, cs:o.cs, xi:o.xi, ti:o.ti, wr:o.wr, ax:o.ax, co:o.co, af:o.af}), P=fmNgProf(W, me, p), C=fmNgCalc(W, me, p, t, now, P), bad=fmNgCheck(W, me, p, t, now, C), tone='glad', np={pl:{}}, ib={}; if(bad) return {err:bad};      /* v0.51 보너스 · 부대 조항 · 에이전트 수수료 */
  if(o.offers){ var S=fmNgReplay(W, me, pid, o.offers, now), q=S.deal; if(S.err) return {err:S.err}; if(S.done!=='accept' || !q || !(typeof fmNgEq==='function'?fmNgEq(fmNgTerms(q), t):(q.w===t.w && q.bn===t.bn && q.sr===t.sr && q.y===t.y && q.rc===t.rc))) return {err:'그 사이 상황이 달라져 선수가 조건을 다시 보자고 합니다'}; tone=S.tone; }
  else if(!(t.w>=C.open-1e-9) || t.bn<C.comp+C.gr-1e-9){ np.pl[pid]={m:Math.max(15,p.mor-2)}; return {err:p.n+' 선수가 제안을 거절했습니다'+(C.gr && t.bn<C.comp+C.gr-1e-9?' — 쌓인 앙금 때문에 계약금 '+fmMoney(C.comp+C.gr)+' 없이는 사인하지 않습니다':''), patches:[{coll:'fm_club', id:me, patch:np}]}; }
  var raise=d.upQ===W.world.sn && t.w>=fmWage(p)*.8 && t.w>p.w;      /* v0.43 연봉 인상 요청을 들어줌 */
  np.pl[pid]={ct:t.y+1, w:t.w, m:Math.min(100, p.mor+(tone==='glad'?6:(tone==='grudge'?2:4))+(raise?4:0)), rc:FM_RC[t.rc][0]?Math.ceil(fmValue(p)*FM_RC[t.rc][0]):0, sr:t.sr, rnAt:now||0, ng:null, ngX:null, ngN:(d.ngN||0)+1};
  if(typeof fmBoArr==='function'){ var boA=fmBoArr(t), clA=fmClArr(t); if(boA || d.bo) np.pl[pid].bo=boA; if(clA || d.cl) np.pl[pid].cl=clA;      /* v0.51 새 계약의 보너스 · 부대 조항 (없으면 예전 것을 지운다) */
    var agt=fmAgentOf(pid), afW=agt?fmAgFee(p):0; if(agt){ var rdv=(tone==='glad'?6:(tone==='ok'?4:1))+(t.af==null?0:(t.af>=afW-1e-9?2:(t.af<afW*.5?-3:0))); np.agr=fmAgRelPatch(c, agt, rdv); }      /* 계약이 되면 그 에이전트와의 관계가 좋아진다 (수수료를 많이 깎으면 덜) */
    if(t.af>0){ np.led=np.led||{}; np.led['agf|'+pid+'|'+W.world.sn+'|'+(now||0).toString(36)]=-t.af; } }
  if(typeof fmRsPatch==='function'){ if(fmRsOf(d)>0) Object.assign(np.pl[pid], {rs:fmRsPatch(p, d, -FM_RS.sign, now, ib, 'r').rs}); if(raise){ np.pl[pid].upQ=0; ib['mur'+pid+(now||0).toString(36)]={t:now, k:'squad', x:p.n+' 선수가 연봉 인상 약속을 지켜 준 구단에 고마워했습니다 (사기 +4)'}; }
    else if(tone==='glad' && now){ var gl=FM_NG_GLAD[P.k]||FM_NG_GLAD.bal; ib['mgl'+pid+now.toString(36)]={t:now, k:'squad', x:gl.replace('{n}', p.n)}; } if(Object.keys(ib).length) np.inbox=ib; }
  if(t.bn>0){ np.led=np.led||{}; np.led['bonus|'+pid+'|'+W.world.sn+'|'+(now||0).toString(36)]=-t.bn; } if(typeof fmHxPut==='function') fmHxPut(np, fmHxKey('rn',now,pid), now, 'rn', pid, '', t.w, W.world.sn, [t.y, t.sr, t.bn, tone, t.af||0]);      /* v0.44 구단 기록장 (v0.51 수수료) */
  return {patches:[{coll:'fm_club', id:me, patch:np}], bonus:t.bn, sr:t.sr, tone:tone, af:t.af||0}; }
/* 구단 인수 때: 계약 기간·급여를 정해 준다 */
function fmContractsInit(W, cid, now){ var pl={}; fmSquad(W,cid,now).forEach(function(p){ pl[p.id]={ct:2+fmHash('ct|'+W.world.seed+'|'+p.id)%3, w:fmWage(p)}; }); return pl; }
function fmAcadIds(W, cid){ var c=W.clubs[cid], lv=fmFac(c,'yt'), out=[]; for(var i=0, n=fmAcadN(lv);i<n;i++) out.push('a'+W.world.sn+'_'+cid+'_'+lv+'_'+i); return out; }
function fmAcadList(W, cid, now){ var c=W.clubs[cid], a=c.acad||{}; if(a.sn!==W.world.sn) return []; return (a.ids||[]).map(function(id){ return fmPlayer(id, null, now, W.world.sn); }).filter(Boolean); }
function fmPromote(W, me, pid, now){ var c=W.clubs[me], a=c.acad||{}; if(a.sn!==W.world.sn || (a.ids||[]).indexOf(pid)<0) return {err:'아카데미 선수가 아닙니다'}; if(fmSqN(W,me,now)>=FM_SQ_MAX) return {err:'선수단이 가득 찼습니다'}; var d=fmNewDyn(pid, now), p=fmPlayer(pid, d, now, W.world.sn); d.ct=3; d.w=fmWage(p); var np={pl:{}, acad:{sn:a.sn, ids:a.ids.filter(function(x){ return x!==pid; })}, cnt:{promo:+((c.cnt&&c.cnt.promo)||0)+1}}; np.pl[pid]=d; if(typeof fmHxPut==='function') fmHxPut(np, fmHxKey('yp',now,pid), now, 'yp', pid, '', 0, W.world.sn); return {patches:[{coll:'fm_club', id:me, patch:np}].concat(fmAcReg([pid]))}; }

/* ───────── 하루 내내 즐기기 (v0.9) ─────────
   경기권 충전 · 훈련 세션 · 도전 래더 · 원정 투어 · 감독 레벨 · 업적 · 선수 특성
   리그 공정성: 래더 · 원정 투어 · 훈련에서 얻는 돈 · 성장에는 하루 상한을 둔다. 상한 뒤에는 순위 · 기록 · 경험치만 쌓인다.
   구단 문서에 넣는 값은 모두 숫자 · 문자열 · 배열(통째로 바뀜)로 둬서 kt_merge(깊은 병합)에 예전 값이 남지 않게 한다 */

/* ── 하루 기록: 한국 시간 날짜가 바뀌면 새로 ── */
function fmDly(c, now){ var d=fmDay(now), x=(c&&c.dly)||{}; if(x.d===d) return {d:d, ldm:+x.ldm||0, ldx:+x.ldx||0, ldw:+x.ldw||0, trn:+x.trn||0, td:+x.td||0, tr:+x.tr||0, tb:+x.tb||0, tp:+x.tp||0};
  return {d:d, ldm:0, ldx:0, ldw:0, trn:0, td:0, tr:0, tb:0, tp:0}; }      /* trn: 오늘 「보낸」 훈련(v0.33.1 — 전에는 받은 날에 셌다) · td: 오늘 받은 훈련(미션용) */      /* ldm 래더 상금 · ldx 경험치 받은 래더 경기 · ldw 래더 승 · trn 훈련 · tr 투어 도전 · tb 투어 오늘 최고 단계 · tp 상금 받은 단계 */
function fmCnt(c, k){ return +((c&&c.cnt&&c.cnt[k])||0); }

/* ── 경기권: 최대 보유(설정 perDay × 리그 속도) · 충전 간격(설정 tkM 분 = 실제 시간, 없으면 tkH 시간 ÷ 리그 속도) ── */
var FM_TK_H=[2,3,4];
function fmTkCap(W){ return Math.max(1, Math.round((+(W.world.set&&W.world.set.perDay)||4)*fmPaceK(W))); }      /* v0.57 리그 경기가 22경기보다 많으면 그 비율만큼(fmPaceK) 더 모으고 더 빨리 찬다 */
function fmTkH(W){ var h=+(W.world.set&&W.world.set.tkH)||3; return FM_TK_H.indexOf(h)>=0?h:3; }
/* v0.59.2 충전 간격을 실제 시간으로 정한다(set.tkM 분 — 1시간 · 1시간 30분 · 2시간 · 2시간 30분 · 3시간 · 4시간). 정했으면 리그 경기 수에 따라 바뀌지 않는다.
   정하지 않은 리그는 예전 규칙 그대로(충전 간격 tkH 시간 ÷ 리그 속도 fmPaceK) */
var FM_TK_M=[60,90,120,150,180,240];
function fmTkM(W){ var m=+(W.world.set&&W.world.set.tkM); return FM_TK_M.indexOf(m)>=0?m:0; }
function fmTkMs(W){ var m=fmTkM(W); return m?m*60000:Math.round(fmTkH(W)*3600000/fmPaceK(W)); }
function fmMinTxt(m){ m=Math.round(m); var h=Math.floor(m/60), r=m%60; return (h?h+'시간':'')+(r?(h?' ':'')+r+'분':''); }      /* 104 → 1시간 44분 */
function fmTkTxt(W){ return fmMinTxt(fmTkMs(W)/60000); }
function fmSetTkM(W, me, m){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; m=+m; if(FM_TK_M.indexOf(m)<0) return {err:'고를 수 없는 값입니다'}; return {patches:[{coll:'fm_world', id:'main', patch:{set:{tkM:m}}}]}; }
function fmTk(W, cid, now){ var c=W.clubs[cid], cap=fmTkCap(W), H=fmTkMs(W), t=c&&c.tk;
  if(!t || t.t==null || !(t.t>0)) return {n:cap, cap:cap, next:0, base:now, H:H};
  var k=Math.floor(Math.max(0, now-t.t)/H), n=Math.min(cap, Math.max(0, +t.n||0)+k), base=n>=cap?now:t.t+k*H; return {n:n, cap:cap, next:n>=cap?0:base+H-now, base:base, H:H}; }
function fmTkUse(W, cid, now){ var s=fmTk(W,cid,now); if(s.n<=0) return null; return {n:s.n-1, t:s.n>=s.cap?now:s.base}; }
function fmSetTkH(W, me, h){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; h=+h; if(FM_TK_H.indexOf(h)<0) return {err:'고를 수 없는 값입니다'}; return {patches:[{coll:'fm_world', id:'main', patch:{set:{tkH:h, tkM:null}}}]}; }      /* 예전 방식(리그 속도로 나눔)으로 — 실제 시간 설정(tkM)은 지운다 */

/* ── 감독 레벨 ── */
function fmLevel(xp){ xp=Math.max(0, +xp||0); var lv=1, need=100; while(xp>=need && lv<99){ xp-=need; lv++; need=100+25*(lv-1); } return {lv:lv, cur:Math.round(xp), need:need}; }
var FM_TITLES=[[1,'새내기 감독'],[5,'유망한 감독'],[10,'실력파 감독'],[15,'전술가'],[20,'명장'],[30,'전설의 감독']];
function fmTitle(lv){ var t=FM_TITLES[0][1]; FM_TITLES.forEach(function(x){ if(lv>=x[0]) t=x[1]; }); return t; }
var FM_LV_UNLOCK=[[5,'훈련 슬롯 +1'],[10,'업적 보너스 15억'],[15,'훈련 슬롯 +1'],[20,'업적 보너스 30억']];

/* ── 선수 특성: 훈련과 경기로 경험치를 쌓아 배운다(100). 배우면 관련 능력치 2개가 +1, 한 선수 3개까지 ──
   [이름, 훈련 분야, 오르는 능력치, 맞는 포지션(null = 모두)] */
var FM_TRAITS={fin:['피니셔','att',['fin','cmp'],['ST','AM','LW','RW']], lon:['중거리 슈터','att',['lon','tec'],['CM','AM','LW','RW','ST','DM']], hea:['헤더 장인','phy',['hea','jum'],['ST','CB']],
  pmk:['플레이메이커','tec',['pas','vis'],['CM','AM','DM']], dri:['드리블러','tec',['dri','agi'],['LW','RW','AM','ST']], cro:['크로스 장인','tec',['cro','fir'],['LB','RB','LW','RW']],
  spd:['스피드스타','phy',['pac','acc'],['LW','RW','LB','RB','ST']], tck:['태클 장인','def',['tck','mar'],['CB','LB','RB','DM']], wal:['수비의 벽','def',['pos','str'],['CB','DM']],
  prs:['압박 엔진','men',['wor','sta'],['CM','DM','ST','LW','RW','LB','RB','AM']], ldr:['리더','men',['ldr','cmp'],null], gks:['선방의 신','gk',['ref','one'],['GK']], gkh:['안정된 손','gk',['han','com'],['GK']]};
var FM_TRAIT_XP=100, FM_TRAIT_MAX=3;
function fmTraitOk(k, pos){ var t=FM_TRAITS[k]; if(!t) return false; if(pos==='GK') return t[1]==='gk' || k==='ldr'; return t[1]!=='gk' && (!t[3] || t[3].indexOf(pos)>=0); }
function fmTraitsOf(d){ return ((d&&d.tl)||[]).filter(function(k){ return !!FM_TRAITS[k]; }); }
/* 특성 경험치 더하기 → {tx, tl, a, learned:[...]} (바뀐 게 없으면 null). a 는 능력치 배열(+1 반영) */
function fmTraitAdd(d, pos, a, key, amt){ if(!amt || !fmTraitOk(key,pos)) return null; var tl=fmTraitsOf(d).slice(); if(tl.indexOf(key)>=0 || tl.length>=FM_TRAIT_MAX) return null;
  var tx=Object.assign({}, (d&&d.tx)||{}), v=(+tx[key]||0)+amt, out={tx:tx, tl:tl, a:a, learned:[]};
  if(v>=FM_TRAIT_XP){ tx[key]=0; tl.push(key); var a2=(a||[]).slice(); FM_TRAITS[key][2].forEach(function(at){ var i=FM_AI[at]; if(i!=null) a2[i]=fmAUp(+a2[i]||0, Math.round(((+a2[i]||0)+1)*100)/100, fmACap(d)); }); out.a=a2; out.learned.push(key); } else tx[key]=v;
  return out; }
/* 훈련 분야에 맞는 특성 하나 (경험치가 가장 많이 쌓인 것) */
function fmTraitPick(d, pos, prog){ var tl=fmTraitsOf(d); if(tl.length>=FM_TRAIT_MAX) return null; var best=null, bv=-1, tx=(d&&d.tx)||{};
  Object.keys(FM_TRAITS).forEach(function(k){ if(tl.indexOf(k)>=0 || !fmTraitOk(k,pos)) return; if(prog && prog!=='auto' && FM_TRAITS[k][1]!==prog) return; var v=+tx[k]||0; if(v>bv){ bv=v; best=k; } }); return best; }
/* 경기에서 쌓이는 특성 경험치: 골 · 도움 · 무실점 · 최우수 선수 */
function fmTraitMatch(d, pos, a, x, cs, mom){ var cur={tx:(d&&d.tx)||{}, tl:fmTraitsOf(d), a:a}, ch=false, learned=[], add=function(k,v){ var r=fmTraitAdd({tx:cur.tx, tl:cur.tl, en:d&&d.en}, pos, cur.a, k, v); if(r){ cur=r; ch=true; learned=learned.concat(r.learned); } };
  if(x.g) add(fmTraitOk('fin',pos)?'fin':'lon', 6*x.g); if(x.as) add(fmTraitOk('pmk',pos)?'pmk':(fmTraitOk('cro',pos)?'cro':'dri'), 5*x.as);
  if(cs && x.mn>=60){ if(pos==='GK') add('gks',6); else if(pos==='CB'||pos==='DM') add('wal',4); else if(pos==='LB'||pos==='RB') add('tck',3); }
  if(mom) add('ldr',4); if(x.mn>=80 && x.rt>=7.4) add(fmTraitPick({tx:cur.tx, tl:cur.tl}, pos, 'auto')||'ldr', 3);
  return ch?{tx:cur.tx, tl:cur.tl, a:cur.a, learned:learned}:null; }

/* ── 공식 경기 뒤 덧붙임(fmAfter 끝에서 부름): 감독 경험치 · 업적 기록 · 특성 경험치 ── */
function fmAfterExtra(W, c, si, sum, kind, patch){ var my=si?sum.ag:sum.hg, op=si?sum.hg:sum.ag, won=sum.win===si, draw=sum.win===-1, cs=op===0;
  var xp=FMR.xp_m+(won?FMR.xp_w:(draw?FMR.xp_d:0))+Math.min(5,my)*FMR.xp_g+(cs?FMR.xp_cs:0); patch.xp=(+c.xp||0)+xp;
  var cnt={}; if(won) cnt.w=fmCnt(c,'w')+1; if(cs) cnt.cs=fmCnt(c,'cs')+1; if(my>=5) cnt.g5=1; if(Object.keys(cnt).length) patch.cnt=cnt;
  var nl=0; fmSquad(W,c.id,0).forEach(function(p){ var x=sum.pl[si][p.id]; if(!x) return; var np=patch.pl[p.id]||(patch.pl[p.id]={}), r=fmTraitMatch(p.d, p.pos[0], np.a||p.a, x, cs, sum.mom===p.id); if(r){ np.tx=r.tx; np.tl=r.tl; if(r.a!==(np.a||p.a)) np.a=r.a; nl+=r.learned.length; if(r.learned.length) patch.inbox=Object.assign(patch.inbox||{}, fmMsg(Date.now()+nl,'youth',p.n+' 선수가 특성 「'+r.learned.map(function(k){ return FM_TRAITS[k][0]; }).join(', ')+'」을(를) 익혔습니다!')); } });
  if(nl){ patch.cnt=Object.assign(patch.cnt||{}, {tl:fmCnt(c,'tl')+nl}); }
  return patch; }

/* ── 훈련 세션: 선수를 1 · 2 · 4시간 훈련에 보내고, 끝나면 받는다 ── */
var FM_TRN_H=[1,2,4], FM_TRN_MUL={1:.35,2:.6,4:.95}, FM_TRN_COND={1:5,2:8,4:12}, FM_TRN_TX={1:15,2:25,4:40}, FM_TRN_CAP=8, FM_TRN_PROG=['auto','att','def','phy','tec','men','gk'];
function fmTrnSlots(W, cid){ var c=W.clubs[cid], lv=fmLevel(c.xp).lv; return 1+Math.min(5,fmFac(c,'tr'))+(lv>=5?1:0)+(lv>=15?1:0); }      /* v0.26: 훈련 슬롯은 훈련장 5단계까지만 늘어난다(하루 훈련 횟수 제한이 그대로라) */
function fmTrnList(W, cid, now){ var c=W.clubs[cid], t=c.trn||{}, n=fmTrnSlots(W,cid), out=[]; for(var i=0;i<n;i++){ var s=t['s'+i]; out.push(s && s.pid?{i:i, pid:s.pid, prog:s.prog, h:s.h, st:s.st, end:s.end, done:now>=s.end, c:s.c?1:0}:{i:i}); } return out; }
function fmTrnBusy(W, cid, now){ return fmTrnList(W,cid,now).filter(function(s){ return s.pid; }).length; }
/* v0.33.1: 횟수는 보낸 날에 센다(c:1). 어제 보내 오늘 받는 훈련이 오늘 횟수를 깎던 문제 수정. c 없는 세션 = 업데이트 전에 보낸 것 — 그날 안에 받을 때만 센다 */
function fmTrnOld(W, cid, now){ var d=fmDay(now); return fmTrnList(W,cid,now).filter(function(s){ return s.pid && !s.c && fmDay(s.st)===d; }).length; }
function fmTrnLeft(W, cid, now){ return Math.max(0, FM_TRN_CAP-fmDly(W.clubs[cid],now).trn-fmTrnOld(W,cid,now)); }
function fmTrnStart(W, me, slot, pid, prog, h, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; var L=fmTrnList(W,me,now), s=L[slot];
  if(!s) return {err:'없는 훈련 슬롯입니다'}; if(s.pid) return {err:'이미 훈련 중인 슬롯입니다'}; if(FM_TRN_H.indexOf(+h)<0 || !(FM_TRN_PROG.indexOf(prog)>=0 || /^[ar]:[a-z0-9]+$/.test(String(prog)))) return {err:'훈련 시간 · 분야를 고르세요'};      /* v0.51 'a:능력치' · 'r:역할' 집중 */
  var d=c.pl&&c.pl[pid]; if(!d) return {err:'내 선수가 아닙니다'}; if(L.some(function(x){ return x.pid===pid; })) return {err:'이미 훈련 중인 선수입니다'};
  var p=fmPlayer(pid, d, now, W.world.sn, fmRecMul(c, now)*fmPaceK(W)); if(p.inj) return {err:'부상 중인 선수는 훈련할 수 없습니다'};
  if(typeof fmRsStage==='function' && fmRsStage(fmRsOf(d))>=3) return {err:p.n+' 선수가 훈련장에 나오지 않습니다(노쇼) — 선수 상세에서 면담 · 공개 경고로 마음을 돌리거나, 재계약으로 앙금을 풀어야 합니다'};      /* v0.43 */ if(p.cond<30) return {err:'컨디션이 너무 낮습니다 (30% 이상)'};
  if(prog==='gk' && p.pos[0]!=='GK') return {err:'골키퍼 훈련은 골키퍼만 받을 수 있습니다'}; if(/^[ar]:/.test(prog) && !(typeof fmTrnProgOk==='function' && fmTrnProgOk(prog, p.pos[0]))) return {err:'이 선수의 포지션에 맞지 않는 훈련입니다'}; if(fmTrnLeft(W,me,now)<=0) return {err:'오늘 훈련은 모두 했습니다 (하루 '+FM_TRN_CAP+'회)'};
  var patch={trn:{}, pl:{}}, dl0=fmDly(c,now); dl0.trn++; patch.dly=dl0; patch.trn['s'+slot]={pid:pid, prog:prog, h:+h, st:now, end:now+h*3600000, c:1}; patch.pl[pid]={c:[Math.max(5, fmR1(p.cond-FM_TRN_COND[h])), now]};
  return {patches:[{coll:'fm_club', id:me, patch:patch}]}; }
function fmTrnCancel(W, me, slot, now){ var s=fmTrnList(W,me,now)[slot]; if(!s || !s.pid) return {err:'훈련 중이 아닙니다'}; var patch={trn:{}}; patch.trn['s'+slot]={pid:'', prog:'', h:0, st:0, end:0, c:0}; if(s.c && fmDay(s.st)===fmDay(now)){ var dl=fmDly(W.clubs[me],now); dl.trn=Math.max(0,dl.trn-1); patch.dly=dl; }      /* 오늘 보낸 훈련을 취소하면 횟수를 돌려준다 */ return {patches:[{coll:'fm_club', id:me, patch:patch}]}; }
function fmTrnCollect(W, me, slot, now){ var c=W.clubs[me], s=fmTrnList(W,me,now)[slot]; if(!s || !s.pid) return {err:'훈련 중이 아닙니다'}; if(!s.done) return {err:'아직 훈련 중입니다'};
  var patch={trn:{}, pl:{}, dly:null}, dl=fmDly(c,now), out={pid:s.pid, ca0:0, ca1:0, learned:[], gone:false}; patch.trn['s'+slot]={pid:'', prog:'', h:0, st:0, end:0, c:0}; if(!s.c && fmDay(s.st)===fmDay(now)) dl.trn++; dl.td++; patch.dly=dl; patch.xp=(+c.xp||0)+FMR.xp_trn; patch.cnt={trn:fmCnt(c,'trn')+1};
  var d=c.pl&&c.pl[s.pid]; if(!d){ out.gone=true; return {patches:[{coll:'fm_club', id:me, patch:patch}], out:out}; }      /* 그새 떠난 선수: 횟수만 */
  var slk=(typeof fmRsStage==='function' && fmRsStage(fmRsOf(d))>=2)?.5:1;      /* v0.43 태업: 훈련 효과 절반 · 훈련으로 출전 불만을 달랠 수 없음 */
  var p=fmPlayer(s.pid, d, now, W.world.sn), r=fmRng('trn|'+me+'|'+s.pid+'|'+s.st), pp=Object.assign({}, p, {trn:s.prog}), chase=(typeof fmChaseMul==='function')?fmChaseMul(W, me, now):1, a=fmGrow(pp, 90, 6.8, r, FM_TRN_MUL[s.h]*(1+0.15*fmFacE(c,'tr'))*slk*chase*fmYgMul(c, p, now))||p.a, np={}; out.slack=slk<1; out.chase=chase;      /* v0.54 추격 성장 */
  if(a!==p.a) np.a=a; var k=fmTraitPick(d, p.pos[0], typeof fmTrnGrp==='function'?fmTrnGrp(s.prog):s.prog);      /* v0.51 능력치 · 역할 집중은 가장 가까운 분야의 특성 */ if(k){ var tr=fmTraitAdd(d, p.pos[0], a, k, Math.round(FM_TRN_TX[s.h]*slk)); if(tr){ np.tx=tr.tx; np.tl=tr.tl; if(tr.a!==a) np.a=tr.a; out.learned=tr.learned; out.trait=k; out.tx=tr.tx[k]; } }
  if(out.learned.length) patch.cnt.tl=fmCnt(c,'tl')+out.learned.length;
  if(typeof fmUgTrain==='function' && slk===1){ var ur=fmUgTrain(W, me, p, s.h, now); if(ur){ for(var uk in ur.np) np[uk]=ur.np[uk]; out.ug=ur.cut; out.ugClear=ur.clear; } }      /* v0.42: 못 뛴 경기를 훈련으로 달랜다 */
  out.ca0=p.ca; out.ca1=np.a?fmCA(Object.assign({}, p, {a:np.a})):p.ca; out.up=np.a?FM_AT.map(function(k,i){ return [k, Math.round(((+np.a[i]||0)-(+p.a[i]||0))*100)/100]; }).filter(function(x){ return x[1]>0; }).sort(function(x,y){ return y[1]-x[1]; }).slice(0,3):[]; patch.pl[s.pid]=np; return {patches:[{coll:'fm_club', id:me, patch:patch}], out:out}; }

/* ── 도전 래더: 다른 구단의 저장된 선발 · 전술과 언제든 대결 (컨디션 · 부상 · 리그에 영향 없음) ──
   점수 Elo(시작 1000, K 24). 감독 구단끼리는 양쪽 점수가 함께 바뀐다. AI 구단 점수는 전력으로 정한다(저장 안 함) */
var FM_LD_K=24, FM_LD_WIN=0.5, FM_LD_DRAW=0.2, FM_LD_CAP=3, FM_LD_XPN=10, FM_LD_WK=[15,10,5];      /* v0.11.2: 주간 15 · 10 · 5억, 하루 3억 — 실제 값은 상금 · 경험치 설정(FMR)에서 */
function fmWeek(now){ var d=new Date(now+9*3600000), dow=(d.getUTCDay()+6)%7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()-dow)).toISOString().slice(0,10); }
function fmLdR(W, cid, now){ var c=W.clubs[cid]; if(!c) return 1000; if(!c.ai) return Math.round(+(c.ld&&c.ld.r)||1000); return Math.round(1000+(fmStrength(W,cid,now)-79)*15); }
function fmLdWk(c, now){ var w=(c&&c.ld&&c.ld.wk)||{}; return w.id===fmWeek(now)?(+w.pts||0):0; }
function fmLdBoard(W, now){ return fmLg(W).filter(function(c){ return !W.clubs[c].ai; }).map(function(c){ var x=W.clubs[c], l=x.ld||{}; return {cid:c, r:fmLdR(W,c,now), w:+l.w||0, d:+l.d||0, l:+l.l||0, wk:fmLdWk(x,now)}; }).sort(function(a,b){ return b.r-a.r || b.w-a.w; }); }
function fmLdNext(c, now, d, res){ var l=(c&&c.ld)||{}, wk=fmLdWk(c,now); return {r:Math.round(Math.max(100,(+l.r||1000)+d)), w:(+l.w||0)+(res==='w'?1:0), d:(+l.d||0)+(res==='d'?1:0), l:(+l.l||0)+(res==='l'?1:0), wk:{id:fmWeek(now), pts:wk+d}}; }
/* 래더 경기 결과 → 패치 · 요약 */
function fmLdResult(W, me, opp, myG, opG, now){ var c=W.clubs[me], o=W.clubs[opp]; if(!c || !o || opp===me) return {err:'상대가 없습니다'};
  var ra=fmLdR(W,me,now), rb=fmLdR(W,opp,now), ea=1/(1+Math.pow(10,(rb-ra)/400)), s=myG>opG?1:(myG===opG?.5:0), dA=Math.round(FM_LD_K*(s-ea)), res=s===1?'w':(s===.5?'d':'l');
  var dl=fmDly(c,now), money=0, xp=0; if(s>0){ money=Math.min(s===1?FM_LD_WIN:FM_LD_DRAW, Math.max(0, FM_LD_CAP-dl.ldm)); money=Math.round(money*10)/10; }
  if(dl.ldx<FM_LD_XPN){ xp=FMR.ld_xp+(s===1?FMR.ld_xpw:(s===.5?FMR.ld_xpd:0)); dl.ldx++; } dl.ldm=Math.round((dl.ldm+money)*10)/10; if(s===1) dl.ldw++;
  var lp=fmLdNext(c,now,dA,res), last=((c.ld&&c.ld.last)||[]).slice(0,9); last.unshift([opp, myG, opG, dA, now]); lp.last=last;
  var p={ld:lp, dly:dl}; if(xp) p.xp=(+c.xp||0)+xp; if(money) { p.led={}; p.led['ld|'+now.toString(36)+'|'+opp]=money; } if(s===1) p.cnt={ldw:fmCnt(c,'ldw')+1};
  var out=[{coll:'fm_club', id:me, patch:p}];
  if(!o.ai){ var dB=-dA, ob=fmLdNext(o,now,dB,res==='w'?'l':(res==='l'?'w':'d')), ol=((o.ld&&o.ld.last)||[]).slice(0,9); ol.unshift([me, opG, myG, dB, now]); ob.last=ol;
    out.push({coll:'fm_club', id:opp, patch:{ld:ob, inbox:fmMsg(now,'friendly',c.mgr.n+' 감독이 도전 래더에서 도전했습니다 — '+opG+' : '+myG+(opG>myG?' 승리':(opG<myG?' 패배':' 무승부'))+' (래더 '+(dB>=0?'+':'')+dB+')')}}); }
  return {patches:out, d:dA, r:lp.r, money:money, xp:xp, res:res}; }
/* 주간 래더 보상: 지난주 래더 점수를 가장 많이 올린 감독 1~3위 (누가 먼저 열어도 한 번만 — 같은 키로 덮어쓴다) */
function fmLdWeekly(W, now){ var w=W.world, cur=fmWeek(now); if(w.ldw===cur) return []; var prev=fmWeek(now-7*86400000), out=[{coll:'fm_world', id:'main', patch:{ldw:cur}}];
  if(!w.ldw) return out;      /* 처음 켜질 때는 기준만 잡는다 */
  var L=fmLg(W).filter(function(c){ var x=W.clubs[c]; return !x.ai && x.ld && x.ld.wk && x.ld.wk.id===prev && +x.ld.wk.pts>0; }).sort(function(a,b){ return W.clubs[b].ld.wk.pts-W.clubs[a].ld.wk.pts; }).slice(0,3);
  L.forEach(function(cid,i){ var c=W.clubs[cid], p={led:{}, inbox:{}}; p.led['ldwk|'+prev]=FM_LD_WK[i]; p.inbox['mldwk'+prev]={t:now, k:'season', x:'주간 도전 래더 '+(i+1)+'위 (+'+c.ld.wk.pts+'점) — 보상 '+fmMoney(FM_LD_WK[i])}; if(i===0) p.cnt={ldk:fmCnt(c,'ldk')+1}; out.push({coll:'fm_club', id:cid, patch:p}); });
  var h={}; h[prev]=L; out[0].patch.ldh=h; return out; }

/* ── 원정 투어: 가상 해외 구단과 8단계 연전. 지면 끝, 하루 2번. 단계 상금은 하루에 한 번씩만 ──
   연전 동안 컨디션이 이어진다(경기 뛴 선수는 끝난 컨디션, 쉰 선수는 +12). 무승부는 연장 · 승부차기 */
var FM_TOUR=[11,10,8,6,4,2,1,0], FM_TOUR_PAY=[.2,.3,.4,.5,.6,.8,1,1.2], FM_TOUR_RUNS=2;
function fmTourCur(c, now){ var t=c&&c.tour, x=t&&t.cur; return (x && x.d===fmDay(now) && x.st>=0 && x.st<FM_TOUR.length)?x:null; }
function fmTourStart(W, me, now){ var c=W.clubs[me]; if(fmTourCur(c,now)) return {err:'진행 중인 원정이 있습니다'}; var dl=fmDly(c,now); if(dl.tr>=FM_TOUR_RUNS) return {err:'오늘 원정 투어는 모두 했습니다 (하루 '+FM_TOUR_RUNS+'번)'};
  dl.tr++; var cur={d:dl.d, st:0, c:[], id:dl.d.replace(/-/g,'')+'r'+dl.tr}; return {patches:[{coll:'fm_club', id:me, patch:{tour:{cur:cur}, dly:dl}}], cur:cur}; }
function fmTourCmap(cur){ var m={}; ((cur&&cur.c)||[]).forEach(function(x){ m[x[0]]=x[1]; }); return m; }
function fmTourAfter(W, me, sum, si, now){ var c=W.clubs[me], cur=fmTourCur(c,now); if(!cur) return {err:'진행 중인 원정이 없습니다'}; var won=sum.win===si, st=cur.st, dl=fmDly(c,now), p={tour:{}, dly:dl}, out={won:won, st:st, money:0, xp:0, end:false, clear:false};
  if(!won){ p.tour.cur={d:'', st:-1, c:[], id:''}; out.end=true; return {patches:[{coll:'fm_club', id:me, patch:p}], out:out}; }
  var m=fmTourCmap(cur); fmSquad(W,me,now).forEach(function(pl){ var x=sum.pl[si][pl.id]; m[pl.id]=x?Math.max(20, fmR1(x.c)):Math.min(100, (m[pl.id]!=null?m[pl.id]:100)+12); });
  var ns=st+1; if(ns>dl.tp){ out.money=FM_TOUR_PAY[st]; out.xp=FMR.tour_xp*ns; dl.tp=ns; p.led={}; p.led['tour|'+cur.id+'|'+ns]=out.money; p.xp=(+c.xp||0)+out.xp; }
  if(ns>dl.tb) dl.tb=ns; if(ns>fmCnt(c,'tour')) p.cnt={tour:ns};
  if(ns>=FM_TOUR.length){ p.tour.cur={d:'', st:-1, c:[], id:''}; out.end=true; out.clear=true; } else p.tour.cur={d:cur.d, st:ns, c:Object.keys(m).map(function(k){ return [k, m[k]]; }), id:cur.id};
  return {patches:[{coll:'fm_club', id:me, patch:p}], out:out}; }
function fmTourOpp(st){ return 'x'+FM_TOUR[st]; }

/* ── 업적: 한 번 달성하면 경험치(와 상금) ── [키, 이름, 설명, 조건, 경험치, 상금] */
var FM_ACH=[
  ['w1','첫 승리','공식 경기 첫 승',function(c){ return fmCnt(c,'w')>=1; },20,2], ['w10','10승','공식 경기 10승',function(c){ return fmCnt(c,'w')>=10; },40,6], ['w50','50승','공식 경기 50승',function(c){ return fmCnt(c,'w')>=50; },100,15], ['w100','100승','공식 경기 100승',function(c){ return fmCnt(c,'w')>=100; },200,30],
  ['cs10','철벽 수비','무실점 경기 10번',function(c){ return fmCnt(c,'cs')>=10; },60,9], ['g5','골 폭풍','한 경기 5골 이상',function(c){ return fmCnt(c,'g5')>=1; },50,4],
  ['lg','리그 우승','리그 우승',function(c){ return fmCnt(c,'lgw')>=1; },200,30], ['cup','컵 우승','컵 대회 우승',function(c){ return fmCnt(c,'cupw')>=1; },120,15], ['cl','유럽 정복','챔피언스리그 우승',function(c){ return fmCnt(c,'clw')>=1; },250,30],
  ['ld1','래더 첫 승','도전 래더 첫 승',function(c){ return fmCnt(c,'ldw')>=1; },20,1], ['ld10','래더 10승','도전 래더 10승',function(c){ return fmCnt(c,'ldw')>=10; },60,6], ['ld50','래더 50승','도전 래더 50승',function(c){ return fmCnt(c,'ldw')>=50; },150,15], ['ldk','주간 챔피언','주간 래더 1위',function(c){ return fmCnt(c,'ldk')>=1; },100,9],
  ['t4','원정 4단계','원정 투어 4단계 통과',function(c){ return fmCnt(c,'tour')>=4; },50,3], ['t8','원정 완주','원정 투어 8단계 모두 통과',function(c){ return fmCnt(c,'tour')>=8; },150,15],
  ['tr10','훈련 10회','훈련 세션 10번',function(c){ return fmCnt(c,'trn')>=10; },30,2], ['tr50','훈련 50회','훈련 세션 50번',function(c){ return fmCnt(c,'trn')>=50; },80,6], ['tr200','훈련 200회','훈련 세션 200번',function(c){ return fmCnt(c,'trn')>=200; },200,15],
  ['tl1','첫 특성','선수가 특성을 처음 익힘',function(c){ return fmCnt(c,'tl')>=1; },30,2], ['tl10','특성 수집가','선수 특성 10개',function(c){ return fmCnt(c,'tl')>=10; },100,9],
  ['yt3','유스 육성','유스 선수 3명 1군 승격',function(c){ return fmCnt(c,'promo')>=3; },60,5], ['kit','나만의 유니폼','유니폼 저장',function(c){ return !!c.uniform; },10,1],
  ['lv10','감독 레벨 10','감독 레벨 10 달성',function(c){ return fmLevel(c.xp).lv>=10; },0,15], ['lv20','감독 레벨 20','감독 레벨 20 달성',function(c){ return fmLevel(c.xp).lv>=20; },0,30]];
/* v0.10.1: 업적 상금 상향(약 3배, 모든 업적에 상금). 이미 받은 업적은 같은 장부 키에 새 금액을 적어 차액을 준다(여러 번 열어도 한 번) */
function fmAchTopUp(W, me, now){ var c=W.clubs[me]; if(!c || c.ai || FMR.ach_m<1) return null; var got=c.ach||{}, led=c.led||{}, p={led:{}}, add=0, n=0; FM_ACH.forEach(function(a){ var base=a._b?a._b[1]:a[5]; if(!got[a[0]] || !base) return; var k='ach|'+a[0], old=+(led[k]||0); if(old<base){ p.led[k]=base; add+=base-old; n++; } });      /* v0.10.1 상금 상향 차액만 (설정 배율로 올린 것은 새 업적부터) */
  if(!n) return null; add=Math.round(add*10)/10; p.inbox={}; p.inbox['machup1']={t:now, k:'season', x:'업적 상금이 올랐습니다 — 이미 달성한 업적 '+n+'개의 차액 '+fmMoney(add)+'을 받았습니다'}; return {patches:[{coll:'fm_club', id:me, patch:p}], add:add, n:n}; }
function fmAchNew(W, me, now){ var c=W.clubs[me]; if(!c || c.ai) return null; var got=c.ach||{}, nw=FM_ACH.filter(function(a){ return !got[a[0]] && a[3](c); }); if(!nw.length) return null;
  var p={ach:{}, led:{}, inbox:{}}, xp=0; nw.forEach(function(a,i){ p.ach[a[0]]=now; xp+=a[4]; if(a[5]) p.led['ach|'+a[0]]=a[5]; p.inbox['mach'+a[0]]={t:now+i, k:'season', x:'업적 달성 — 「'+a[1]+'」 '+a[2]+(a[4]?' · 경험치 +'+a[4]:'')+(a[5]?' · 업적 상금 '+fmMoney(a[5]):'')}; });
  if(xp) p.xp=(+c.xp||0)+xp; if(!Object.keys(p.led).length) delete p.led; return {patches:[{coll:'fm_club', id:me, patch:p}], list:nw}; }

/* ───────── 경기 분석 (v0.10): 히트맵 · 패스맵 · 모멘텀 ─────────
   경기 난수와 따로 도는 난수(M.an.r)로 '누가 어디서 공을 만졌는지'를 그린다 — 경기 결과에는 영향이 없다.
   좌표는 팀 기준: 길이 x(0 = 우리 골문 → 1 = 상대 골문), 너비 y(0~1). 히트맵은 길이 12 × 너비 8칸, 선수별은 6 × 4칸 */
var FM_AN_C=12, FM_AN_R=8, FM_AN_PC=6, FM_AN_PR=4;
function fmAnInit(M){ var z=function(n){ var a=[]; for(var i=0;i<n;i++) a.push(0); return a; }; M.an={r:fmRng(M.seed+'|an'), h:[z(FM_AN_C*FM_AN_R), z(FM_AN_C*FM_AN_R)], t:[{},{}], p:[{},{}], pr:[0,0], lx:[0,0], tl:[]}; }
/* 선수가 공을 만지는 자리: 공격 땐 공격 대형 자리를 앞으로 밀고, 수비 땐 수비 대형 자리를 뒤로 당긴다. 역할 · 지시에 따라 조금씩 */
function fmAnSpot(S, x, att, r, adv){ var s=S.slots[x.si]||[x.pos,.5,.5], y=s[1], d=s[2], k=x.role&&x.role.k, t=S.tac;
  if(x.pos==='GK'){ d=att?.06+r()*.05:.03; y=.5+r.g()*.05; return [fmClamp(d,0,.999), fmClamp(y,0,.999)]; }
  if(att){ d=.1+d*.78+(t.ment-2)*.03+(t.line-1)*.03+(adv||0)*.08;
    if(k==='if'||k==='iwb'||k==='pwb') y+=(.5-y)*.35; if(k==='awb'||k==='wf'||k==='ocb'||k==='b2b'||k==='ss') d+=.08; if(k==='f9'||k==='dlp'||k==='apm') d-=.06;
    if(t.width===2 && (y<.25||y>.75)) y+=(y<.5?-.05:.05); if(t.width===0) y+=(.5-y)*.15; if(t.focus===0 && y<.4) d+=.04; if(t.focus===2 && y>.6) d+=.04; }
  else { if(x.dxy){ y=x.dxy[0]; d=x.dxy[1]; } d=.04+d*.62+(t.line-1)*.05; }
  return [fmClamp(d+r.g()*.075,0,.999), fmClamp(y+r.g()*.07,0,.999)]; }
function fmAnTouch(an, si, id, sp){ var c=Math.min(FM_AN_C-1, Math.floor(sp[0]*FM_AN_C)), w=Math.min(FM_AN_R-1, Math.floor(sp[1]*FM_AN_R)); an.h[si][w*FM_AN_C+c]++;
  var o=an.t[si][id]; if(!o){ o=an.t[si][id]={n:0, sx:0, sy:0, g:[]}; for(var i=0;i<FM_AN_PC*FM_AN_PR;i++) o.g.push(0); }
  o.n++; o.sx+=sp[0]; o.sy+=sp[1]; o.g[Math.min(FM_AN_PR-1,Math.floor(sp[1]*FM_AN_PR))*FM_AN_PC+Math.min(FM_AN_PC-1,Math.floor(sp[0]*FM_AN_PC))]++; }
/* 공을 돌리는 선수 고르기: 공격이 진행될수록(adv) 앞쪽 선수, 앞 선수와 가까운 선수일수록 잘 받는다 */
function fmAnPick(S, prev, adv, r){ var it=[], ws=[], tgt=.22+adv*.6;
  S.on.forEach(function(x){ if(!x || x===prev) return; var s=S.slots[x.si]||[x.pos,.5,.5], w=x.pos==='GK'?(adv<.2?(S.tac.gk===0?.5:.15):.02):((FM_WC[x.wk||x.pos]||.5)+.25)*((x.role&&x.role.c)?1+x.role.c*.25:1);
    w*=Math.exp(-Math.abs(s[2]-tgt)*2.6); if(prev){ var q=S.slots[prev.si]||s; w*=Math.exp(-Math.hypot(q[1]-s[1], q[2]-s[2])*2.2); } if(w>0){ it.push(x); ws.push(w); } });
  return it.length?r.w(it,ws):null; }
function fmAnPos(M, ai){ var A=M.T[ai], D=M.T[1-ai], an=M.an, r=an.r, n=2+(r()<.55?1:0)+(A.tac.pass===0?1:0)+(A.tac.tempo===0?1:0)-(A.tac.pass===2?1:0), prev=null, i;
  for(i=0;i<n;i++){ var x=fmAnPick(A, prev, i/Math.max(1,n-1), r); if(!x) break; fmAnTouch(an, ai, x.id, fmAnSpot(A, x, 1, r, i/n)); if(prev){ var k=prev.id+'>'+x.id; an.p[ai][k]=(an.p[ai][k]||0)+1; } prev=x; }
  var it=[], ws=[]; D.on.forEach(function(x){ if(!x) return; var w=(FM_WD[x.dwk||x.wk||x.pos]||.2)*(x.dfn||5)+.4; if(x.pos==='GK') w=.15; it.push(x); ws.push(w); });
  if(it.length){ var dx=r.w(it,ws); fmAnTouch(an, 1-ai, dx.id, fmAnSpot(D, dx, 0, r, 0)); } }
/* 분마다: 압박(기회가 날 확률의 합) + 그 분에 만든 기대 득점 → 모멘텀 값(+ 홈 쪽, − 원정 쪽) */
function fmAnMin(M){ var an=M.an, dx=[M.st.xg[0]-an.lx[0], M.st.xg[1]-an.lx[1]]; an.lx=[M.st.xg[0], M.st.xg[1]]; an.tl.push(Math.round(((an.pr[0]+dx[0]*3)-(an.pr[1]+dx[1]*3))*100)); an.pr=[0,0]; }
/* 저장 · 화면용으로 줄이기: 히트맵은 0~9 숫자열, 선수는 [평균 x, 평균 y, 터치, 6×4 숫자열], 패스는 많이 오간 순서로 22개 */
function fmAnPack(M){ var an=M.an; if(!an) return null; var nine=function(g){ var mx=0, i; for(i=0;i<g.length;i++) if(g[i]>mx) mx=g[i]; return g.map(function(v){ return mx?Math.round(v/mx*9):0; }).join(''); }, pl=[{},{}], ps=[[],[]];
  [0,1].forEach(function(si){ var t=an.t[si]; Object.keys(t).forEach(function(id){ var o=t[id]; if(o.n<2) return; pl[si][id]=[Math.round(o.sx/o.n*99), Math.round(o.sy/o.n*99), o.n, nine(o.g)]; });
    ps[si]=Object.keys(an.p[si]).filter(function(k){ var ab=k.split('>'); return pl[si][ab[0]] && pl[si][ab[1]]; }).sort(function(a,b){ return an.p[si][b]-an.p[si][a] || (a<b?-1:1); }).slice(0,22).map(function(k){ var ab=k.split('>'); return [ab[0], ab[1], an.p[si][k]]; }); });
  var gl=M.ev.filter(function(e){ return e.t==='goal'; }).map(function(e){ return [e.m, e.s]; });
  return {v:1, h:[nine(an.h[0]), nine(an.h[1])], pl:pl, ps:ps, tl:an.tl.join(','), gl:gl, ex:Math.max(90, M.min)}; }
/* 저장된 분석: fm_an/s{시즌}_{경기} — 리그 문서와 따로 두고, 결과 화면을 열 때만 받는다 */
var FMA={c:{}, ask:{}};
FMA.key=function(sn, fid){ return 's'+sn+'_'+fid; };
FMA.patch=function(sn, fid, M){ var a=fmAnPack(M); return a?{coll:'fm_an', id:FMA.key(sn,fid), patch:a}:null; };
FMA.get=function(sn, fid, cb){ var k=FMA.key(sn,fid); if(FMA.c[k]!==undefined) return FMA.c[k]; if(FMA.ask[k]) return undefined; FMA.ask[k]=1;
  var p=FMS.local?Promise.resolve(FMS.ldb()['fm_an/'+k]||null):FMS.one('fm_an', k).then(function(x){ return x?x.data:null; });
  p.then(function(d){ FMA.c[k]=d||null; if(cb) cb(); }, function(){ FMA.c[k]=null; if(cb) cb(); }); return undefined; };

/* ───────── 경기 준비 (v0.10): 상대별 지시 · 다음 상대 맞춤 훈련 · 전술 효과 ─────────
   · 상대별 지시(FM 의 Opposition Instructions): 상대 선수 3명까지 타이트 마크 · 강한 압박 · 거칠게. 상대(구단)마다 따로 저장(club.oi[상대] = "선수:지시,…")
   · 맞춤 훈련: 다가오는 공식 경기 상대 하나를 정해 훈련(하루 훈련 횟수에서 1회). 그 상대와의 다음 공식 경기에만 효과, 경기가 끝나면 사라진다(club.prep)
   · 전술 효과(FM27 Tactical Effectiveness): 전술 이해도 · 선수 능력 · 선수 동의 · 다음 경기 정보 → 경기력 배율. 지시가 복잡할수록 익히는 데 오래 걸리고 선수 동의가 어렵지만, 다 익히면 효과가 크다 */
var FM_OI={mk:['타이트 마크','이 선수의 슈팅 · 침투 −12% · 우리 수비 조직 조금 ↓'], pr:['강한 압박','이 선수의 패스 · 창의성 −12% · 우리 체력 소모 조금 ↑'], tk:['거칠게','이 선수의 공격 전반 −6% · 우리 파울 · 경고 ↑']}, FM_OI_MAX=3;
var FM_PREP={press:['전방 압박','압박이 보통 이상이면 중원 +3% · 압박 체력 소모 −30%'], block:['내려앉은 수비','수비 라인이 낮거나 수비적으로 나서면 수비 +4%'], build:['빌드업','패스를 짧게 · 혼합으로 두면 중원 +3.5%'], setp:['세트피스','우리 코너킥 · 프리킥 득점 확률 +15%, 상대 것은 −10%'], anal:['상대 분석','다음 경기 정보 +35 → 전술 효과 ↑ · 그 구단 상세 보고서와 선수 능력치(정확히) 열림']}, FM_PREP_MAX=2;

function fmOiParse(s){ var o={}; String(s||'').split(',').forEach(function(x){ var p=x.split(':'); if(p[0] && FM_OI[p[1]]) o[p[0]]=p[1]; }); return o; }
function fmOiGet(c, opp){ return fmOiParse(((c&&c.oi)||{})[opp]); }
function fmOiStr(o){ return Object.keys(o).filter(function(k){ return FM_OI[o[k]]; }).slice(0,FM_OI_MAX).map(function(k){ return k+':'+o[k]; }).join(','); }
function fmOiSet(W, me, opp, pid, k){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; if(!W.clubs[opp] || opp===me) return {err:'상대가 없습니다'}; var o=fmOiGet(c,opp);
  if(!k) delete o[pid]; else { if(!FM_OI[k]) return {err:'없는 지시입니다'}; if(!o[pid] && Object.keys(o).length>=FM_OI_MAX) return {err:'상대별 지시는 '+FM_OI_MAX+'명까지입니다'}; o[pid]=k; }
  var p={oi:{}}; p.oi[opp]=fmOiStr(o); return {patches:[{coll:'fm_club', id:me, patch:p}], oi:o}; }
function fmOiSetAll(W, me, opp, o){ var c=W.clubs[me]; if(!c || c.ai || !W.clubs[opp]) return {err:'상대가 없습니다'}; var p={oi:{}}; p.oi[opp]=fmOiStr(o||{}); return {patches:[{coll:'fm_club', id:me, patch:p}], oi:fmOiParse(p.oi[opp])}; }
/* 코치 추천: 가장 위협적인 공격수 → 타이트 마크, 경기를 만드는 선수 → 강한 압박, 개인기가 뛰어난 선수 → 거칠게 */
function fmOiSuggest(W, opp, now){ var S=fmSideOf(W,opp,now,{auto:1}); fmRate(S); var on=S.on.filter(function(x){ return x && x.pos!=='GK'; }), out={}, used={};
  var by=function(f){ return on.filter(function(x){ return !used[x.id]; }).sort(function(a,b){ return f(b)-f(a) || (a.id<b.id?-1:1); })[0]; };
  var a=by(function(x){ return x.thr*(FM_SHW[x.wk||x.pos]||1)*((x.role&&x.role.sh)||1); }); if(a){ out[a.id]='mk'; used[a.id]=1; }
  var b=by(function(x){ return x.cre*((FM_WC[x.wk||x.pos]||.5)+(FM_WA[x.wk||x.pos]||.5))*((x.role&&x.role.as)||1); }); if(b){ out[b.id]='pr'; used[b.id]=1; }
  var d=by(function(x){ return fmAv(x.p.a,'dri','tec','acc')*(FM_WA[x.wk||x.pos]||.5); }); if(d && fmAv(d.p.a,'dri','tec','acc')>=14) out[d.id]='tk';
  return out; }

/* ── 맞춤 훈련 ── */
function fmPrepOpps(W, cid, now){ var out=[], seen={}, add=function(opp, t, kind){ if(!opp || seen[opp+kind]) return; seen[opp+kind]=1; out.push({opp:opp, t:t, kind:kind}); };
  var nx=fmNextFx(W,cid); if(nx) add(nx.h===cid?nx.a:nx.h, '리그 '+(nx.x?'추가 경기':(nx.r+1)+'라운드'), 'L');
  var cup=fmCup(W); cup.forEach(function(rd,r){ rd.forEach(function(t){ if((t.h===cid||t.a===cid) && t.h && t.a && !t.res && !t.bye) add(t.h===cid?t.a:t.h, '컵 '+fmCupName(cup,r), 'C'); }); });
  if(fmCLOn(W)){ var ce=fmCLNext(W,cid); if(ce) add(ce.h===cid?ce.a:ce.h, '챔피언스리그 '+fmCLName(ce), 'E'); }
  return out; }
function fmPrepMax(c){ return FM_PREP_MAX+(typeof fmGtHas==='function' && fmGtHas(c,'tac',2)?1:0); }      /* v0.71 전술가 2단계 */
function fmPrepGet(c, opp){ var p=(c&&c.prep)||{}; if(!p.opp || p.opp!==opp) return []; return String(p.ks||'').split(',').filter(function(k){ return FM_PREP[k]; }); }
function fmPrepDo(W, me, opp, k, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; if(!FM_PREP[k]) return {err:'없는 훈련입니다'}; if(!fmPrepOpps(W,me,now).some(function(x){ return x.opp===opp; })) return {err:'다가오는 공식 경기 상대가 아닙니다'};
  var cur=fmPrepGet(c,opp); if(cur.indexOf(k)>=0) return {err:'이미 한 훈련입니다'}; if(cur.length>=fmPrepMax(c)) return {err:'한 상대에 '+fmPrepMax(c)+'가지까지 준비할 수 있습니다'}; if(fmTrnLeft(W,me,now)<=0) return {err:'오늘 훈련은 모두 했습니다 (하루 '+FM_TRN_CAP+'회)'};
  var dl=fmDly(c,now); dl.trn++; var p={prep:{opp:opp, ks:cur.concat([k]).join(','), t:now}, dly:dl, pl:{}, xp:(+c.xp||0)+FMR.xp_prep, cnt:{trn:fmCnt(c,'trn')+1}};
  fmSquad(W,me,now).forEach(function(pl){ if(!pl.inj) p.pl[pl.id]={c:[Math.max(5, fmR1(pl.cond-2)), now]}; });      /* 팀 훈련: 모두 컨디션 −2% */
  return {patches:[{coll:'fm_club', id:me, patch:p}], ks:cur.concat([k])}; }
/* 공식 경기가 끝나면 그 상대에 대한 준비는 사라진다 (fmAfter 끝에서 부름) */
function fmAfterPrep(W, c, si, sum, kind, patch){ if(kind!=='L' && kind!=='C' && kind!=='E') return; var opp=si?sum.h:sum.a; if(c.prep && c.prep.opp===opp) patch.prep={opp:'', ks:'', t:0}; }

/* ── 전술 효과 ── */
/* 복잡도 0~100: 기본과 다른 팀 지시(멘탈리티 제외) 7 · 기본이 아닌 역할 5 · 수비 시 포메이션 12 · 상대별 지시 5 */
function fmTEBase(S, c){ var on=S.on.filter(Boolean), t=S.tac, n=0, rl=0; FM_TAC_KEYS.forEach(function(k){ if(k!=='ment' && t[k]!==FM_TAC0[k]) n++; }); on.forEach(function(x){ if(x.pos && x.role && x.role!==fmRoleList(x.pos)[0]) rl++; });
  var cx=Math.min(100, n*7+rl*5+(t.oop&&t.oop!==t.form&&FM_FORM[t.oop]?12:0)), tf=((c&&c.tf)||{})[t.form]||0;
  var abl=on.reduce(function(s,x){ return s+x.fam*Math.min(1,(x.rfit==null?1:x.rfit)/1.05); },0)/11, mor=on.length?on.reduce(function(s,x){ return s+x.mor; },0)/on.length/100:.7, men=on.length?on.reduce(function(s,x){ return s+fmAv(x.p.a,'dec','tea','ant'); },0)/on.length:10;
  return {tf:tf, abl:fmClamp(abl,0,1), mor:mor, men:men, cx:cx}; }
function fmTECalc(S, O){ var b=S.teB; if(!b) return null; var n=S.nOi?(S.nOi.mk+S.nOi.pr+S.nOi.tk):0, cx=Math.min(100, b.cx+n*5), und=fmClamp(b.tf/(FM_FAM_N*(1+cx/100)), 0, 1);
  var buy=fmClamp(b.mor*1.05-(cx/100)*Math.max(0,(14-b.men)/14)*.6, 0, 1), on=(O&&O.on||[]).filter(Boolean), kn=0;
  on.forEach(function(x){ if(S.kn && S.kn[x.id]) kn++; }); var info=fmClamp(.3+(S.prep&&S.prep.anal?.35:0)+(O && S.met && S.met[O.cid]?.15:0)+(on.length?.2*kn/on.length:0), 0, 1);
  var eff=.45*und+.2*b.abl+.2*buy+.15*info; S.cx=cx; return {und:und, abl:b.abl, buy:buy, info:info, cx:cx, eff:eff}; }
function fmCxName(cx){ return cx<30?'단순':(cx<60?'보통':'복잡'); }
/* 경기용 한쪽에 감독 구단의 준비 정보를 얹는다 (fmSideOf 끝에서 부름) */
function fmSideExtra(W, c, S, now, o){ if(!c || c.ai || c.virt) return; S.oiAll=c.oi||{}; S.prepAll=c.prep||null; S.tfAll=c.tf||{}; S.teB=fmTEBase(S, c);      /* tfAll: 포메이션별 숙련도(경기 중 프리셋을 바꾸면 그 포메이션 것으로 — v0.40) */
  var met={}, rr=(W.res&&W.res.r)||{}; for(var f in rr){ var x=rr[f]; if(!x) continue; if(x.h===c.id) met[x.a]=1; else if(x.a===c.id) met[x.h]=1; } S.met=met;
  var kn={}, sc=c.sc||{}; for(var pid in sc){ var s=sc[pid]; if(s && s.t<=now && W.world.sn-(s.sn||0)<=1) kn[pid]=1; } S.kn=kn; }
/* 경기 시작 훅 (fmMatchNew): 상대별 지시 · 준비 훈련 · 전술 효과 · 분석 기록 */
function fmMatchHook(M, o){ var ofc=(M.kind==='L'||M.kind==='C'||M.kind==='E'); if(o && o.an && typeof fmAnInit==='function') fmAnInit(M);
  M.T.forEach(function(S,si){ var O=M.T[1-si]; S.oi=S.oiAll?fmOiParse(S.oiAll[O.cid]):((S.aiS && typeof fmAiOi==='function')?fmAiOi(O):{}); S.prep=null; S.nOi={mk:0,pr:0,tk:0};
    if(ofc && S.prepAll && S.prepAll.opp===O.cid){ var pp={}, any=false; String(S.prepAll.ks||'').split(',').forEach(function(k){ if(FM_PREP[k]){ pp[k]=1; any=true; } }); if(any) S.prep=pp; } });
  M.T.forEach(function(S,si){ var O=M.T[1-si]; O.on.concat(O.bench).forEach(function(x){ if(x) x.oiK=S.oi[x.id]||null; }); Object.keys(S.oi).forEach(function(id){ if(O.on.some(function(x){ return x && x.id===id; })) S.nOi[S.oi[id]]++; }); });
  M.T.forEach(function(S,si){ if(S.teB){ var te=fmTECalc(S, M.T[1-si]); S.te=te.eff; S.teX=te; } S.xi0=S.on.filter(Boolean).slice(); S.form0=S.tac.form; }); }      /* 킥오프 선발(주간 챌린지 조건) */

/* ───────── 이적 확장 (v0.10): 구해요 게시판 · 셀온 조항 · 분할 지급 ─────────
   · 구해요(FM26 TransferRoom): 원하는 포지션 · 나이 · 최대 이적료를 48시간 공고 → 다른 감독이 자기 선수를 제안, AI 구단 · 에이전트도 후보를 낸다. 고르면 바로 성사
   · 셀온 조항: 판매할 때 '다음 이적료의 %'를 남긴다. 그 선수가 다시 팔리면 판매 구단이 그만큼 떼어 준다(한 번만)
   · 분할 지급: 40% 먼저, 7일 · 14일 뒤 30%씩. AI 구단 · 에이전트에게는 수수료 5%, 감독이 허용한 제안은 수수료 없이 판매 감독이 나눠 받는다 */
var FM_INS_ON=false;      /* v0.34.2: 분할 지급을 없앴다 — 이자 없는 외상처럼 쓰였다(40%만 내고 데려온 뒤 남은 돈을 다 써도 예산이 마이너스가 될 뿐). 이미 맺은 분할금(club.ins)은 예정대로 빠져나간다 */
var FM_RQ_H=48, FM_RQ_MAX=2, FM_RP_MAX=2, FM_SO=[0,10,20,30], FM_INS=[.4,.3,.3], FM_INS_D=[0,7,14], FM_INS_FEE=.05;
function fmR1x(v){ return Math.round(v*10)/10; }
/* ── 셀온 ── */
/* 판매 구단 seller 가 pid 를 amt 에 팔 때: 그 선수에 걸린 셀온이 있으면 떼어 준다 (P: fmPatchMap) */
function fmSoPay(W, P, pid, seller, amt, tx, now, buyer){ var c=W.clubs[seller], d=c&&c.pl&&c.pl[pid], so=d&&d.so; if(!so || !so.cid || !(so.pct>0) || so.cid===seller || so.cid===buyer || !W.clubs[so.cid] || !(amt>0)) return 0;      /* 셀온을 가진 구단이 되사 오면 없음 */
  var cut=fmR1x(amt*so.pct/100); if(!cut) return 0; P.c(seller).led['so|'+tx]=-cut; P.c(so.cid).led['so|'+tx]=cut;
  if(!W.clubs[so.cid].ai) P.c(so.cid).inbox=Object.assign(P.c(so.cid).inbox||{}, fmMsg(now,'transfer',fmBase(pid).n+' 셀온 수익 '+fmMoney(cut)+' — '+W.clubs[seller].nm+'이(가) '+fmMoney(amt)+'에 팔았습니다 ('+so.pct+'%)'));
  return cut; }
function fmSoTxt(so){ return so && so.pct>0?'셀온 '+so.pct+'%':''; }
/* ── 분할 지급 ── */
function fmInsPlan(tot, now){ return FM_INS.map(function(f,i){ return {amt:fmR1x(tot*f), at:now+FM_INS_D[i]*86400000}; }); }
/* 남은 분할금을 club.ins 에 적는다 (첫 회는 바로 장부에) */
function fmInsAdd(P, me, to, tot, tx, now, pid){ var plan=fmInsPlan(tot, now), q={}; plan.slice(1).forEach(function(x,i){ q[tx+'|'+(i+2)]={to:to||'', amt:x.amt, at:x.at, pid:pid||'', n:(i+2)+'/'+plan.length}; }); P.c(me).ins=Object.assign(P.c(me).ins||{}, q); return plan[0].amt; }
function fmInsLeft(c){ var s=0, q=(c&&c.ins)||{}; for(var k in q) if(q[k] && q[k].amt>0) s+=q[k].amt; return fmR1x(s); }
function fmInsList(c){ var q=(c&&c.ins)||{}, out=[]; for(var k in q){ var x=q[k]; if(x && x.amt>0) out.push(Object.assign({k:k}, x)); } return out.sort(function(a,b){ return a.at-b.at; }); }
/* 날짜가 된 분할금 처리 (누가 열어도 같은 키로 쓴다) */
function fmInsDue(W, now){ var out=[]; Object.keys(W.clubs).forEach(function(cid){ var c=W.clubs[cid], q=c&&c.ins; if(!q || c.virt) return; var p=null;
    for(var k in q){ var x=q[k]; if(!x || !(x.amt>0) || !(x.at<=now)) continue; p=p||{led:{}, ins:{}}; p.led['ins|'+k]=-x.amt; p.ins[k]=null;
      if(x.to && W.clubs[x.to] && !W.clubs[x.to].ai){ var s={led:{}}; s.led['ins|'+k]=x.amt; s.inbox=fmMsg(now,'transfer',(x.pid&&fmBase(x.pid)?fmBase(x.pid).n+' ':'')+'분할 이적료 '+x.n+'회차 '+fmMoney(x.amt)+' 입금 — '+c.nm); out.push({coll:'fm_club', id:x.to, patch:s}); } }
    if(p) out.push({coll:'fm_club', id:cid, patch:p}); }); return out; }

/* ── 구해요 게시판 ── */
function fmRqs(W, now){ var q=(W.market&&W.market.rq)||{}, out=[]; for(var k in q){ var r=q[k]; if(r && r.by && r.st==='open' && r.exp>now && W.clubs[r.by]) out.push(Object.assign({id:k}, r)); } return out.sort(function(a,b){ return b.t-a.t; }); }
function fmRqOf(W, id, now){ return fmRqs(W,now).filter(function(r){ return r.id===id; })[0]||null; }
/* v0.33 조건: 포지션 여러 개(글에는 'ST,LW' 처럼 쉼표로 이어 적는다 — 예전 글의 'ST' 하나도 그대로 읽힌다) · 국적 · 실제 소속 클럽(지금 또는 거쳐 간 클럽 — 팀 케미와 같은 기준) */
var FM_RQ_POS_MAX=5;
function fmRqPos(rq){ return String((rq && rq.pos)||'').split(',').filter(function(x){ return FM_POS.indexOf(x)>=0; }); }
function fmRqMatch(rq, p){ if(!p) return false; var ps=fmRqPos(rq), ok=false, b=(rq.nat || rq.cl)?fmBase(p.id):null; ps.forEach(function(x){ if(p.pos.indexOf(x)>=0) ok=true; });
  return ok && (!rq.age || p.age<=rq.age) && (!rq.nat || (!!b && b.nat===rq.nat)) && (!rq.cl || (!!b && fmCls(b).indexOf(rq.cl)>=0)); }
function fmRqNew(W, me, pos, age, fee, note, now, nat, cl){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; var ps=[]; (Array.isArray(pos)?pos:String(pos||'').split(',')).forEach(function(x){ if(FM_POS.indexOf(x)>=0 && ps.indexOf(x)<0) ps.push(x); }); ps.sort(function(a,b){ return FM_POS.indexOf(a)-FM_POS.indexOf(b); });
  if(!ps.length) return {err:'포지션을 고르세요'}; if(ps.length>FM_RQ_POS_MAX) return {err:'포지션은 '+FM_RQ_POS_MAX+'개까지 고를 수 있습니다'}; nat=String(nat||''); cl=String(cl||''); if(nat && !FM_NAT[nat]) return {err:'국적을 다시 고르세요'}; if(cl && !FM_CLT.c[cl]) return {err:'클럽을 다시 고르세요'}; age=Math.round(+age||0); if(age && (age<16||age>40)) return {err:'나이는 16~40세 사이로 정합니다 (0 = 상관없음)'};
  fee=Math.round((+fee||0)*2)/2; if(!(fee>=0.5)) return {err:'최대 이적료를 정하세요 (0.5억 이상)'}; if(fmRqs(W,now).filter(function(r){ return r.by===me; }).length>=FM_RQ_MAX) return {err:'구해요 글은 '+FM_RQ_MAX+'개까지 올릴 수 있습니다'};
  var id='q'+now.toString(36)+me+ps[0], p={rq:{}}; p.rq[id]={by:me, pos:ps.join(','), age:age, fee:fee, note:String(note||'').trim().slice(0,40), t:now, exp:now+FM_RQ_H*3600000, st:'open'}; if(nat) p.rq[id].nat=nat; if(cl) p.rq[id].cl=cl; return {patches:[{coll:'fm_market', id:'main', patch:p}], id:id}; }
function fmRqClose(W, me, id){ var r=((W.market&&W.market.rq)||{})[id]; if(!r || r.by!==me) return {err:'내 글이 아닙니다'}; var p={rq:{}}; p.rq[id]={st:'cancel'}; return {patches:[{coll:'fm_market', id:'main', patch:p}]}; }
/* 감독 제안 목록 (선수가 아직 그 감독 것인 것만) */
function fmRpList(W, rqId){ var rp=(W.market&&W.market.rp)||{}, own=fmOwner(W), out=[]; for(var k in rp){ var x=rp[k]; if(x && x.rq===rqId && x.pid && own[x.pid]===x.cid) out.push(Object.assign({id:k}, x)); } return out.sort(function(a,b){ return a.t-b.t; }); }
function fmRpNew(W, me, rqId, pid, amt, so, ins, now){ var rq=fmRqOf(W,rqId,now); if(!rq) return {err:'마감된 글입니다'}; if(rq.by===me) return {err:'내 글입니다'};
  var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!d) return {err:'내 선수가 아닙니다'}; if(d.loan) return {err:'임대 선수는 낼 수 없습니다'}; if(fmAuctionOf(W,pid)) return {err:'경매 중인 선수입니다'};
  var p=fmPlayer(pid,d,now,W.world.sn); if(!fmRqMatch(rq,p)) return {err:'조건(포지션 · 나이'+(rq.nat?' · 국적':'')+(rq.cl?' · 클럽':'')+')에 맞지 않는 선수입니다'}; if(fmSquad(W,me,now).length<=FM_SQ_MIN) return {err:'선수가 '+FM_SQ_MIN+'명 이하라 내보낼 수 없습니다'};
  amt=Math.round((+amt||0)*2)/2; if(!(amt>=0.5)) return {err:'이적료를 정하세요'}; if(amt>rq.fee) return {err:'최대 이적료('+fmMoney(rq.fee)+')를 넘습니다'}; so=+so||0; if(FM_SO.indexOf(so)<0) so=0;
  var mine=fmRpList(W,rqId).filter(function(x){ return x.cid===me; }); if(mine.some(function(x){ return x.pid===pid; })) return {err:'이미 낸 선수입니다'}; if(mine.length>=FM_RP_MAX) return {err:'한 글에 선수 '+FM_RP_MAX+'명까지 낼 수 있습니다'};
  var k=rqId+'|'+pid, q={rp:{}}; q.rp[k]={rq:rqId, cid:me, pid:pid, amt:amt, so:so, ins:ins?1:0, t:now};
  return {patches:[{coll:'fm_market', id:'main', patch:q},{coll:'fm_club', id:rq.by, patch:{inbox:fmMsg(now,'transfer',c.mgr.n+' 감독이 구해요 글에 '+p.n+'('+Math.round(p.ca)+')을(를) '+fmMoney(amt)+'에 제안했습니다 — 이적시장 › 구해요')}}]}; }
function fmRpDel(W, me, id){ var x=((W.market&&W.market.rp)||{})[id]; if(!x || x.cid!==me) return {err:'내 제안이 아닙니다'}; var q={rp:{}}; q.rp[id]=null; return {patches:[{coll:'fm_market', id:'main', patch:q}]}; }
/* AI 구단 · 에이전트 후보 (저장하지 않는다 — 글마다 정해진다). AI 구단 선수는 가치의 1.35~1.6배(경매 없이 바로), 자유계약은 가치의 1.1배(에이전트 수수료 포함) */
function fmRqAI(W, rq, now){ var au={}, C=[]; fmAuctions(W,true).forEach(function(a){ au[a.pid]=1; });
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return; var sq=fmSquad(W,cid,now); if(sq.length<=FM_SQ_MIN+2) return;
    sq.forEach(function(p){ if(p.d.loan || au[p.id] || !fmRqMatch(rq,p)) return; var amt=Math.ceil(fmValue(p)*(1.35+(fmHash(rq.id+'|'+p.id)%26)/100)*2)/2; if(amt<=rq.fee) C.push({pid:p.id, cid:cid, amt:amt, ca:p.ca}); }); });
  C.sort(function(a,b){ return b.ca-a.ca || (a.pid<b.pid?-1:1); }); var out=C.slice(0,3);
  var F=fmFreeIds(W).filter(function(id){ return !au[id]; }).map(function(id){ return fmPlayer(id,null,now,W.world.sn); }).filter(function(p){ return fmRqMatch(rq,p); }).map(function(p){ return {pid:p.id, cid:'', amt:Math.max(.5, Math.ceil(fmValue(p)*1.1*2)/2), ca:p.ca}; }).filter(function(x){ return x.amt<=rq.fee; }).sort(function(a,b){ return b.ca-a.ca || (a.pid<b.pid?-1:1); });
  return out.concat(F.slice(0,2)).map(function(x){ x.id='ai|'+rq.id+'|'+x.pid; x.ai=1; return x; }); }
/* 제안 고르기 → 바로 성사. ins: 분할 지급(AI · 에이전트는 수수료 5%, 감독 제안은 그 감독이 허용했을 때만) */
function fmRqAccept(W, me, rqId, pitchId, insOpt, now){ var rq=fmRqOf(W,rqId,now); if(!rq || rq.by!==me) return {err:'마감된 글입니다'};
  var x=null; if(String(pitchId).indexOf('ai|')===0) x=fmRqAI(W,rq,now).filter(function(y){ return y.id===pitchId; })[0]; else x=fmRpList(W,rqId).filter(function(y){ return y.id===pitchId; })[0];
  if(!x) return {err:'제안이 사라졌습니다 (선수가 이미 다른 곳으로 갔을 수 있습니다)'}; var own=fmOwner(W)[x.pid]||''; if(own!==(x.cid||'')) return {err:'그 선수는 이미 다른 곳으로 갔습니다'};
  var c=W.clubs[me], ins=FM_INS_ON && !!insOpt && (x.ai || x.ins), tot=(ins&&x.ai)?fmR1x(x.amt*(1+FM_INS_FEE)):x.amt, up=ins?fmR1x(tot*FM_INS[0]):tot;
  if(own && !fmWindow(W,now).open) return {err:'이적시장이 닫혀 있습니다 (자유계약 선수는 언제든 가능)'}; if(own && fmAuctionOf(W,x.pid)) return {err:'경매가 진행 중인 선수입니다'}; if(fmSqN(W,me,now)>=FM_SQ_MAX) return {err:'선수단이 가득 찼습니다 ('+FM_SQ_MAX+'명)'};
  if(own && fmSquad(W,own,now).length<=FM_SQ_MIN) return {err:'상대 구단의 선수가 부족합니다'}; if(typeof fmWageGate==='function'){ var wg=fmWageGate(W, me, x.pid, now); if(wg) return {err:wg}; } if(fmBudget(c)-fmCommitted(W,me)<up) return {err:'예산이 부족합니다'+(ins?' (첫 납부 '+fmMoney(up)+')':'')};
  var P=fmPatchMap(), tx='rq|'+x.pid+'|'+now.toString(36), nm=fmBase(x.pid).n, mk={rq:{}, log:{}};
  if(own){ fmSoPay(W,P,x.pid,own,x.amt,tx,now,me); var d=fmMovePl(W,P,x.pid,own,me,now); d.so=x.so?{cid:own, pct:x.so}:null; d.soA=0;
    var get=(ins && !x.ai)?fmR1x(x.amt*FM_INS[0]):x.amt; P.c(own).led['sell|'+tx]=get; if(!W.clubs[own].ai) P.c(own).inbox=Object.assign(P.c(own).inbox||{}, fmMsg(now,'transfer',nm+' 이적 — 구해요 제안이 받아들여졌습니다 ('+W.clubs[me].nm+', '+fmMoney(x.amt)+(ins?' · 분할':'')+(x.so?' · 셀온 '+x.so+'%':'')+')')); }
  else { var d2=fmFreeDyn(x.pid,now,W.world.sn), ft=fmFreeTerms(fmPlayer(x.pid,d2,now,W.world.sn)); d2.ct=ft.ct; d2.w=ft.w; P.c(me).pl[x.pid]=d2; }      /* v0.12: 자유계약 노장 조건 */
  if(ins) fmInsAdd(P, me, x.ai?'':own, tot, tx, now, x.pid); P.c(me).led['buy|'+tx]=-up;
  P.c(me).inbox=Object.assign(P.c(me).inbox||{}, fmMsg(now,'transfer',nm+' 영입! 이적료 '+fmMoney(tot)+(ins?' (지금 '+fmMoney(up)+' · 나머지 7일 · 14일 뒤)':'')+(x.so?' · 셀온 '+x.so+'%':'')));
  mk.rq[rqId]={st:'done', pid:x.pid}; mk.log['q'+now.toString(36)+x.pid]={t:now, pid:x.pid, from:own, to:me, amt:x.amt};
  return {patches:P.out([{coll:'fm_market', id:'main', patch:mk}]), amt:tot, up:up, pid:x.pid}; }
/* ───────── 판매 등록 → AI 구단 구매 (v0.11.6) ─────────
   감독이 판매 등록한 선수의 가격이 가치의 1.1배 이하이고, 그 선수를 원하는 AI 구단이 있으면 이적시장이 열려 있을 때 그 가격에 사 간다.
   쌀수록 빨리: 0.9배 이하 1~6시간 · 가치 이하 3~12시간 · 1.1배 이하 8~24시간 (등록한 때, 시장이 닫혀 있었다면 열린 때부터). 마감 10분 전에는 반드시.
   AI 구단의 판단(fmAibWant): 전력(상위 14명 평균)보다 6 이상 낮으면 안 삼. 그 자리가 비었거나 그 자리 로테이션(FM_NEED 번째)보다 나을 때만 · 33세 이상은 그 자리 주전급만 · 21세 이하는 잠재력이 전력+3 이상이면 유망주로 삼.
   사고 나서 선수단이 FM_AIB_SQ 명을 넘으면 그 자리에서 가장 약한 선수를 내보낸다 → AI 구단이 점점 약해지거나 불어나지 않는다.
   백업 구매(v0.12.5): 그 자리 인원이 FM_NEED 보다 모자란 AI 구단은 기준보다 약한 선수(전력 −18 이상)도 등록가가 가치의 70% 이하면 백업으로 산다 — 주전을 바꾸지 않으므로 AI 전력은 그대로.
   그사이 감독이 입찰해 경매가 열리면 경매가 먼저. 가격을 바꾸면 그때부터 다시 잰다. 누가 앱을 열든 같은 결과(시각 · 사는 구단을 시드로 정함) */
var FM_AIB=[[.9,1,6],[1,3,12],[1.1,8,24]], FM_AIB_SQ=24, FM_AIB_GAP=5      /* 처음에는 6 이었지만 0.46 에서 diff.js 가 같은 이름(시즌 보강 목표 차이 5)을 다시 선언해 그때부터 5 로 돌았다. 0.53 에서 이름을 갈랐고(FM_AIBST_GAP) 돌던 값 그대로 둔다 */, FM_AIB_YPA=3, FM_AIB_BK=.7, FM_AIB_BKF=12;
function fmAibBkCap(v){ return Math.max(.5, Math.floor(v*FM_AIB_BK*2)/2); }      /* 백업 구매 최고 등록가 */
function fmAibTier(r){ for(var i=0;i<FM_AIB.length;i++) if(r<=FM_AIB[i][0]+1e-9) return FM_AIB[i]; return null; }
function fmAibCap(v){ return Math.floor(v*FM_AIB[FM_AIB.length-1][0]*2)/2; }      /* AI 구단이 사는 최고 등록가 (0.5억 단위) */
function fmWinStart(W, now){ var w=W.world, dm=fmDm(W), win=fmWindow(W,now); return win.open?(w.sAt||0)+FM_WIN[win.i][0]*dm:0; }
/* AI 구단 cid 가 선수 p 를 원하는가 → {cid, gain, need, rel} · need = 그 구단이 이 자리에 바라는 최소 능력 (원하지 않아도 채움) */
function fmAibWant(W, cid, p, now){ var sq=fmSquad(W,cid,now), all=sq.map(function(x){ return x.ca; }).sort(function(a,b){ return b-a; }).slice(0,14), s=all.reduce(function(t,v){ return t+v; },0)/(all.length||1), pos=p.pos[0], n=FM_NEED[pos]||2,
    L=sq.filter(function(x){ return x.pos[0]===pos; }).sort(function(a,b){ return b.ca-a.ca; }), floor=s-FM_AIB_GAP, need=L.length<n?floor:Math.max(floor, L[n-1].ca+0.1), o={cid:cid, gain:0, need:need, ypa:s+FM_AIB_YPA, rel:''};
  if(p.age<=21 && p.pa>=s+FM_AIB_YPA) o.gain=1+(p.pa-s)/3;      /* 유망주 */
  else if(p.ca<need){ if(!(L.length<n && p.ca>=floor-FM_AIB_BKF)) return o; o.bk=1; o.gain=.5; }      /* 백업: 그 자리 인원이 모자랄 때만 · 싸게 (fmAibInfo 에서 가치의 70% 이하) */
  else if(p.age>=FM_VET+2 && L.length && p.ca<L[0].ca-1) return o;      /* 노장은 주전급만 */
  else o.gain=L.length<n?2+(p.ca-floor)/3:1+(p.ca-L[n-1].ca);
  if(sq.length+1>FM_AIB_SQ){ var w=L.filter(function(x){ return x.ca<p.ca && !x.d.loan; }).pop() || sq.filter(function(x){ return x.pos[0]!=='GK' && !x.d.loan; }).sort(function(a,b){ return (a.ca-b.ca)||(b.age-a.age); })[0]; o.rel=w?w.id:''; }
  return o; }
/* 등록 하나의 상태 → {why:''|'price'|'closed'|'loan'|'noat'|'auction'|'match'|'squad'|'nobody', due, lo, hi, val, cap, ask, tier, buyers, need} (판매 등록이 아니면 null) */
/* v0.34 되팔기 차익 막기: 이번 시즌에 돈을 주고 산 선수는 AI 구단이 「산 값」까지만 산다. 전에는 자유계약을 가치의 0.9배에 사서 AI 구단에 1.1배로 바로 넘기면 하루에 가치의 20%가 남았다 */
function fmBoughtAt(W, cid, pid){ var L=(W.market&&W.market.log)||{}, s0=(W.world&&W.world.sAt)||0, best=null, k, e; for(k in L){ e=L[k]; if(e && e.pid===pid && e.to===cid && e.amt>0 && e.t>=s0 && (!best || e.t>best.t)) best=e; } return best; }
function fmAibInfo(W, cid, pid, now, n, skip){ var c=W.clubs[cid], d=c&&c.pl&&c.pl[pid]; if(!c || c.ai || c.virt || !d || !(d.ask>0)) return null;
  var p=fmPlayer(pid, d, now, W.world.sn), v0=fmValue(p), v=v0*(typeof fmGtSell==='function'?fmGtSell(c):1)      /* v0.71 흥정의 달인 */, t=fmAibTier(d.ask/Math.max(.5,v)), o={why:'', val:v0, cap:fmAibCap(v), ask:d.ask, tier:t};
  if(d.loan){ o.why='loan'; return o; } if(!t){ o.why='price'; return o; }
  var bt=fmBoughtAt(W, cid, pid); if(bt && d.ask>bt.amt+1e-9){ o.why='flip'; o.paid=bt.amt; return o; }
  var ws=fmLg(W).filter(function(x){ var a=W.clubs[x]; return a && a.ai && !a.virt && !(skip&&skip[x]) && Object.keys(a.pl||{}).filter(function(k){ return a.pl[k]; }).length<FM_SQ_MAX; }).map(function(x){ return fmAibWant(W,x,p,now); });
  var bkc=fmAibBkCap(v); o.bkc=bkc; o.bkw=ws.filter(function(x){ return x.bk; }).map(function(x){ return x.cid; }); o.buyers=ws.filter(function(x){ return x.gain>0 && (!x.bk || d.ask<=bkc); }); o.need=ws.length?Math.min.apply(null, ws.map(function(x){ return x.need; })):0; o.ypa=ws.length?Math.min.apply(null, ws.map(function(x){ return x.ypa; })):0; o.age=p.age; o.ca=p.ca;
  if(!o.buyers.length){ o.why=o.bkw.length?'bkprice':'nobody'; return o; }
  var win=fmWindow(W,now); if(!win.open){ o.why='closed'; o.next=win.next; return o; }
  if(!(+d.askAt>0)){ o.why='noat'; return o; }
  var base=Math.max(+d.askAt, fmWinStart(W,now)), u=fmRng('aib|'+W.world.seed+'|'+pid+'|'+d.askAt)(), cut=win.end-600000;
  o.lo=Math.min(base+t[1]*3600000, cut); o.hi=Math.min(base+t[2]*3600000, cut); o.due=o.lo+u*(o.hi-o.lo); if(o.due<base) o.due=o.hi=o.lo=base;
  if(fmAuctionOf(W,pid)){ o.why='auction'; return o; } if(c.pend && c.pend.fid){ o.why='match'; return o; }      /* 감독 경매가 먼저 · 경기 중인 선수는 끝난 뒤 */
  if((n!=null?n:fmSquad(W,cid,now).length)<=FM_SQ_MIN){ o.why='squad'; return o; }
  return o; }
/* 때가 된 등록을 모두 처리한다 (housekeep 에서 아무 기기나 실행). 사는 구단: 원하는 AI 구단 중 이득이 클수록 잘 뽑힘 · 한 번에 구단당 한 명 */
function fmAiBuys(W, now){ if(!W || !W.world || !fmWindow(W,now).open) return []; var P=fmPatchMap(), mk={log:{}}, any=false, cnt={}, used={};
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt) return; if(cnt[cid]==null) cnt[cid]=fmSquad(W,cid,now).length; Object.keys(c.pl||{}).sort().forEach(function(pid){ var d=c.pl[pid]; if(!d || !(d.ask>0)) return;
    var I=fmAibInfo(W, cid, pid, now, cnt[cid], used); if(!I || I.why || I.due>now) return;
    var B=I.buyers, pk=fmRng('aibto|'+W.world.seed+'|'+pid+'|'+d.askAt).w(B, B.map(function(x){ return x.gain; })), to=pk.cid;
    var amt=d.ask, tx='aib|'+pid+'|'+d.askAt, nm=fmBase(pid).n, nd=JSON.parse(JSON.stringify(d)), lk=Number(d.askAt).toString(36)+pid; fmSoPay(W,P,pid,cid,amt,tx,now,to);
    nd.ask=0; nd.askAt=0; nd.soA=0; nd.so=(d.soA>0)?{cid:cid, pct:d.soA}:null; nd.loan=null; nd.ap=null; nd.ct=3; nd.rc=0; nd.st={ap:0,mn:0,g:0,as:0,rs:0,yc:0,rc:0,mom:0}; nd.w=fmWage(fmPlayer(pid,nd,now,W.world.sn));
    var s=P.c(cid), ib={}; s.pl[pid]=null; s.led['sell|'+tx]=amt; ib['mab'+String(d.askAt).slice(-9)+pid]={t:now, k:'transfer', x:fmJosa(nm+' 이적 — '+W.clubs[to].nm+'(으)로, '+fmMoney(amt)+' (판매 등록 · AI 구단 구매)'+(d.soA>0?' · 셀온 '+d.soA+'%':''))}; s.inbox=Object.assign(s.inbox||{}, ib);
    P.c(to).pl[pid]=nd; mk.log['a'+lk]={t:Math.round(I.due), pid:pid, from:cid, to:to, amt:amt, aib:1};
    if(pk.rel){ P.c(to).pl[pk.rel]=null; mk.log['r'+lk]={t:Math.round(I.due)+1, pid:pk.rel, from:to, to:'', amt:0}; }      /* 선수단이 불어나지 않게 그 자리 가장 약한 선수를 내보냄 (자유계약으로) */
    cnt[cid]--; used[to]=1; any=true; }); });
  return any?P.out([{coll:'fm_market', id:'main', patch:mk}]):[]; }
/* 내 등록 중 시각이 없는 것(이 버전 이전 등록)에 지금 시각을 찍는다 → 그때부터 AI 구매 시간을 잰다 */
function fmAibStamp(W, me, now){ var c=me&&W.clubs[me], p={pl:{}}, any=false; if(!c || c.ai) return []; for(var pid in (c.pl||{})){ var d=c.pl[pid]; if(d && d.ask>0 && !(+d.askAt>0)){ p.pl[pid]={askAt:now}; any=true; } } return any?[{coll:'fm_club', id:me, patch:p}]:[]; }
/* 선수 상세에 보일 한 줄 */
function fmAibTxt(W, cid, pid, now){ var I=fmAibInfo(W,cid,pid,now); if(!I) return ''; var tm=function(t){ var x=new Date(t+9*3600000); return (x.getUTCMonth()+1)+'/'+x.getUTCDate()+' '+('0'+x.getUTCHours()).slice(-2)+':'+('0'+x.getUTCMinutes()).slice(-2); };
  if(I.why==='price') return '가치('+fmMoney(I.val)+')의 1.1배인 '+fmMoney(I.cap)+'보다 비싸 AI 구단은 사지 않습니다. 다른 감독만 입찰할 수 있습니다.';
  if(I.why==='loan') return '';
  if(I.why==='flip') return '이번 시즌에 '+fmMoney(I.paid)+'에 영입한 선수라, AI 구단은 그 값보다 비싸게는 사지 않습니다 — '+fmMoney(I.paid)+' 이하로 등록하면 삽니다. 다른 감독은 얼마에든 입찰할 수 있습니다.';
  if(I.why==='bkprice') return '그 자리 선수가 모자란 AI 구단('+I.bkw.map(function(x){ return W.clubs[x].nm; }).join(', ')+')이 백업으로 살 수 있습니다 — 등록가를 가치의 70%인 '+fmMoney(I.bkc)+' 이하로 낮추면 몇 시간 안에 이적합니다.';
  if(I.why==='nobody') return '지금 이 선수를 원하는 AI 구단이 없습니다 — AI 구단은 그 자리 로테이션보다 나은 선수만 삽니다 (능력 약 '+Math.ceil(I.need)+' 이상'+(I.age<=21?', 또는 21세 이하 잠재력 '+Math.ceil(I.ypa)+' 이상':'')+'). 그 자리 선수가 모자란 AI 구단이 생기면 가치의 70%('+fmMoney(I.bkc)+') 이하 가격에 백업으로 사기도 합니다. 다른 감독은 입찰할 수 있습니다.';
  if(I.why==='closed') return '이적시장이 열리면'+(I.next?' ('+tm(I.next)+')':'')+' AI 구단이 등록 가격에 사 갑니다.';
  if(I.why==='squad') return '선수가 '+FM_SQ_MIN+'명 이하라 AI 구단에 보낼 수 없습니다.';
  if(I.why==='auction') return '감독 입찰로 경매가 진행 중입니다. 경매가 먼저입니다.';
  if(I.why==='noat') return 'AI 구단 구매 대기를 시작합니다.';
  return 'AI 구단이 관심을 보이고 있습니다 — 늦어도 '+tm(I.hi)+'까지 '+fmMoney(I.ask)+'에 이적합니다. 그 전에 감독이 입찰하면 경매가 먼저입니다.'; }

/* ───────── 기자회견 (v0.10): 경기 상황을 읽어 그때그때 다른 질문 ─────────
   역전승 · 리드를 놓침 · 막판 결승골/실점 · 해트트릭 · 유망주 골 · 퇴장 · 승부차기 · 기대 득점과 다른 결과 · 이변 · 연승/연패 · 선두/강등권 · 결승 · 감독끼리 맞대결 · 무실점 · 대승/대패 · 0:0 · 이적설 · 이사회 압박 · 페널티 판정 …
   가장 눈에 띄는 상황으로 첫 질문, 시즌 이야기(연승 · 순위 · 이적설 · 이사회 · 라이벌)가 있으면 두 번째 질문이 붙기도 한다.
   답의 효과: team 선수단 사기 · risk [확률, 좋을 때, 나쁠 때] · who/pv/pr 특정 선수 사기 · fine [확률, 벌금] · taunt 상대 감독에게 전해지는 말 */
var FM_PQ={
 comeback:{q:['끌려가던 경기를 뒤집었습니다. 하프타임에 무슨 말을 하셨습니까?','역전승입니다. 무엇이 흐름을 바꿨다고 보십니까?','먼저 실점하고도 이겼습니다. 이 팀의 힘은 어디서 나옵니까?'],
  o:[{t:['선수들이 끝까지 포기하지 않았습니다. 이 팀의 성격을 보여 줬습니다.','지고 있어도 고개를 숙이지 않는 팀, 그게 우리입니다.'], team:4},
     {t:['먼저 실점한 건 반성해야 합니다. 매번 이렇게 뒤집을 수는 없습니다.'], team:0, risk:[.55,5,-4]},
     {t:['{star}이(가) 경기를 바꿨습니다. 오늘은 그 선수의 날입니다.'], team:1, who:'star', pv:9}]},
 blown:{q:['앞서던 경기를 놓쳤습니다. 무엇이 문제였습니까?','리드를 지키지 못했습니다. 어떻게 받아들이십니까?'],
  o:[{t:['집중력이 흔들렸습니다. 더 단단한 팀으로 만들지 못한 제 탓입니다.'], team:2},
     {t:['이런 실수는 용납할 수 없습니다. 훈련장에서 하나하나 다시 짚겠습니다.','앞서고 있을 때 물러서는 버릇을 고쳐야 합니다.'], team:-1, risk:[.5,6,-4]},
     {t:['내용은 우리가 더 좋았습니다. 결과만 빼고 다 가져갔습니다.'], team:1}]},
 late:{q:['{lm}분 결승골이 터졌습니다! 그 순간 어떤 기분이었습니까?','경기 막판에 승부를 가져왔습니다. 벤치 분위기는 어땠습니까?'],
  o:[{t:['벤치까지 모두가 하나가 된 순간이었습니다. 이래서 축구를 합니다.'], team:3},
     {t:['{late}은(는) 이런 순간을 위해 있는 선수입니다.'], team:1, who:'late', pv:10},
     {t:['운이 따랐습니다. 냉정하게 보면 고칠 점이 많은 경기였습니다.'], team:0, risk:[.5,4,-3]}]},
 lateLoss:{q:['막판 실점으로 승점을 잃었습니다. 무엇이 부족했습니까?','{lm}분에 실점했습니다. 마지막 몇 분이 아쉽습니다.'],
  o:[{t:['마지막 5분을 버티지 못한 건 체력 관리를 잘못한 제 탓입니다.'], team:2},
     {t:['끝까지 집중하지 않으면 이 리그에서 살아남을 수 없습니다.'], team:-1, risk:[.5,5,-4]},
     {t:['축구는 마지막 휘슬까지라는 걸 오늘 다시 배웠습니다.'], team:1}]},
 hat:{q:['{hat}의 해트트릭! 한 말씀 해 주시죠.','{hat}이(가) 세 골을 몰아쳤습니다. 어떤 선수라고 보십니까?'],
  o:[{t:['오늘의 공은 {hat}에게 돌려도 됩니다. 정말 특별한 선수입니다.'], team:0, who:'hat', pv:10},
     {t:['세 골 모두 동료들이 만든 골입니다. 팀이 만든 해트트릭입니다.'], team:3, who:'hat', pv:3},
     {t:['해트트릭은 좋지만 더 할 수 있는 선수입니다. 기대가 큽니다.'], team:1, who:'hat', pr:[.6,8,-5]}]},
 yng:{q:['{yng} 선수가 {age}세에 골을 넣었습니다. 어떻게 보셨습니까?','어린 {yng}이(가) 큰일을 해냈습니다. 앞으로 기회를 더 주실 겁니까?'],
  o:[{t:['미래가 아니라 지금 이 팀의 주인공입니다. 더 많이 뛰게 하겠습니다.'], team:0, who:'yng', pv:10},
     {t:['아직 어립니다. 칭찬보다는 차분히 키우겠습니다.'], team:1, who:'yng', pv:3},
     {t:['좋은 골이었지만 수비 가담은 더 배워야 합니다.'], team:0, who:'yng', pr:[.5,7,-6]}]},
 red:{q:['퇴장 이후 경기가 어려워졌습니다. 판정을 어떻게 보십니까?','열 명으로 싸워야 했습니다. 퇴장 장면에 대해 한 말씀 해 주시죠.'],
  o:[{t:['판정은 존중합니다. 수적 열세를 버틴 선수들이 자랑스럽습니다.'], team:3},
     {t:['그건 퇴장이 아니었습니다. 다들 보셨을 겁니다.'], team:2, fine:[.6,.5]},
     {t:['규율이 무너졌습니다. 팀 안에서 따로 이야기하겠습니다.'], team:-2, risk:[.5,6,-3]}]},
 oppRed:{q:['상대가 한 명 적은 상황을 잘 살렸다고 보십니까?','수적 우위 속에서 치른 경기였습니다.'],
  o:[{t:['수적 우위를 살리는 것도 실력입니다. 준비한 대로 했습니다.'], team:2},
     {t:['솔직히 더 많은 골을 넣었어야 했습니다. 아쉬운 부분입니다.'], team:0, risk:[.5,5,-3]},
     {t:['{om}에게는 안타까운 판정이었을 겁니다. 그래도 승리는 승리입니다.'], team:1}]},
 pkWin:{q:['승부차기 끝에 웃었습니다. 키커는 어떻게 정하셨습니까?','승부차기 승리입니다. 그 순간 무슨 생각을 하셨습니까?'],
  o:[{t:['훈련장에서 가장 침착했던 선수들입니다. 준비한 결과입니다.'], team:3},
     {t:['{gk}이(가) 영웅입니다. 오늘은 그 선수에게 박수를 보내 주십시오.'], team:1, who:'gk', pv:10},
     {t:['승부차기는 운입니다. 오늘은 운이 우리 편이었습니다.'], team:1}]},
 pkLoss:{q:['승부차기에서 아쉽게 졌습니다.','끝까지 갔지만 승부차기에서 무너졌습니다. 선수들에게 어떤 말을 해 주시겠습니까?'],
  o:[{t:['실축한 선수를 탓할 사람은 없습니다. 차겠다고 나선 용기가 대단했습니다.'], team:3},
     {t:['승부차기까지 간 것부터가 잘못입니다. 90분 안에 끝냈어야 합니다.'], team:-1, risk:[.5,5,-4]},
     {t:['운이 없었습니다. 우리는 다시 일어설 겁니다.'], team:2}]},
 xgBad:{q:['기대 득점은 {mx} 대 {ox}로 앞섰는데 결과를 놓쳤습니다.','기회는 훨씬 많았는데 결과가 따라오지 않았습니다.'],
  o:[{t:['이런 경기를 계속하면 결과는 따라옵니다. 내용에는 만족합니다.'], team:3},
     {t:['기회를 만드는 것만으로는 부족합니다. 마무리 훈련을 늘리겠습니다.'], team:0, risk:[.55,5,-3]},
     {t:['상대 골키퍼에게 박수를 보냅니다. 오늘은 그 선수를 넘지 못했습니다.'], team:1}]},
 xgLucky:{q:['기대 득점에서는 {mx} 대 {ox}로 밀렸지만 이겼습니다. 운이 따랐다고 보십니까?','슈팅은 적었지만 결과를 가져왔습니다.'],
  o:[{t:['이기는 법을 아는 팀입니다. 효율도 실력입니다.'], team:3},
     {t:['인정합니다. 오늘은 운이 좋았고, 다음엔 내용도 가져오겠습니다.'], team:1},
     {t:['숫자는 숫자일 뿐입니다. 승점 3점이 전부입니다.'], team:2, risk:[.5,3,-2]}]},
 upset:{q:['전력상 열세라는 평가를 뒤집었습니다.','아무도 예상하지 못한 결과입니다. 소감이 어떠십니까?'],
  o:[{t:['아무도 우리를 믿지 않았지만, 우리는 서로를 믿었습니다.'], team:5},
     {t:['오늘 결과에 들뜨면 안 됩니다. 다음 경기가 더 중요합니다.'], team:1},
     {t:['{om}이(가) 우리를 얕봤습니다. 그 대가를 치른 겁니다.'], team:4, taunt:'우리를 얕본 대가를 치른 겁니다'}]},
 flop:{q:['객관적 전력에서 앞선 경기를 내줬습니다. 팬들이 실망했습니다.','이길 거라 예상된 경기였습니다. 무엇이 잘못됐습니까?'],
  o:[{t:['변명하지 않겠습니다. 모든 책임은 저에게 있습니다.'], team:3},
     {t:['몇몇 선수는 이 유니폼의 무게를 느껴야 합니다.'], team:-1, risk:[.45,7,-6]},
     {t:['상대를 너무 쉽게 봤습니다. 이번 패배가 약이 될 겁니다.'], team:1}]},
 winStreak:{q:['{n}연승입니다. 비결이 무엇입니까?','연승 행진이 이어지고 있습니다. 어디까지 갈 수 있을까요?'],
  o:[{t:['선수들이 서로를 믿기 시작했습니다. 지금 분위기라면 두려운 상대가 없습니다.'], team:3},
     {t:['연승은 언젠가 끝납니다. 발은 땅에 붙이고 있겠습니다.'], team:1},
     {t:['아직 아무것도 이룬 게 없습니다. 더 배고파야 합니다.'], team:0, risk:[.55,6,-3]}]},
 loseStreak:{q:['{n}연패에 빠졌습니다. 경질설까지 나옵니다.','{n}경기째 이기지 못하고 있습니다. 해법이 있습니까?'],
  o:[{t:['제 자리는 걱정하지 않습니다. 선수들을 믿고 버티겠습니다.'], team:3},
     {t:['지금 선수단으로는 한계가 있습니다. 보강이 필요합니다.'], team:-4},
     {t:['훈련 방식부터 바꾸겠습니다. 다음 경기에서 달라진 모습을 보여 드리겠습니다.'], team:1, risk:[.5,5,-2]}]},
 top:{q:['선두를 달리고 있습니다. 이제 우승을 말해도 되겠습니까?','리그 1위입니다. 우승 경쟁에서 가장 앞서 있다고 보십니까?'],
  o:[{t:['우승이라는 말은 시즌 마지막 날에 하겠습니다.'], team:2},
     {t:['네, 우리는 우승하러 왔습니다.'], team:2, risk:[.5,4,-4]},
     {t:['{second}이(가) 바짝 쫓아오고 있습니다. 방심은 없습니다.'], team:2}]},
 race:{q:['선두와 승점 {gap}점 차입니다. 우승 경쟁은 아직 남았습니까?','상위권 경쟁이 치열합니다. 남은 경기 계획은?'],
  o:[{t:['끝날 때까지 끝난 게 아닙니다. 한 경기씩 따라붙겠습니다.'], team:3},
     {t:['{lead}이(가) 미끄러지기만 기다리지는 않겠습니다. 우리가 이기면 됩니다.'], team:2},
     {t:['순위는 신경 쓰지 않습니다. 우리 축구를 하겠습니다.'], team:1}]},
 bottom:{q:['강등권 경쟁에 휘말렸습니다. 어떻게 빠져나오시겠습니까?','순위표 아래쪽에 있습니다. 선수들이 부담을 느끼고 있지 않습니까?'],
  o:[{t:['남은 경기를 결승전처럼 치르겠습니다.'], team:3},
     {t:['순위표는 아직 볼 때가 아닙니다.'], team:1},
     {t:['선수들이 위축돼 있습니다. 자신감을 되찾는 게 먼저입니다.'], team:2, risk:[.5,3,-2]}]},
 finalW:{q:['우승입니다! 이 트로피를 누구에게 바치겠습니까?','{comp} 정상에 올랐습니다. 지금 기분이 어떠십니까?'],
  o:[{t:['팬들에게. 이 순간을 함께해 준 모든 분께 바칩니다.'], team:4},
     {t:['선수들에게. 이 선수들은 이 트로피를 받을 자격이 있습니다.'], team:5},
     {t:['이제 시작입니다. 다음 트로피를 준비하겠습니다.'], team:2, risk:[.6,4,-2]}]},
 finalL:{q:['결승에서 아쉽게 졌습니다.','한 걸음이 모자랐습니다. 결승전을 돌아본다면?'],
  o:[{t:['여기까지 온 선수들이 자랑스럽습니다. 고개 들라고 말해 주고 싶습니다.'], team:4},
     {t:['결승은 이기려고 오는 곳입니다. 준우승은 의미가 없습니다.'], team:-2, risk:[.45,6,-5]},
     {t:['{om}에게 축하를 보냅니다. 내년에 다시 이 자리에 오겠습니다.'], team:2}]},
 rivalW:{q:['{om} 감독과의 맞대결에서 이겼습니다. 상대 감독에게 한마디 하신다면?','감독끼리의 대결에서 웃었습니다.'],
  o:[{t:['{om} 감독에게 존경을 보냅니다. 쉽지 않은 상대였습니다.'], team:2},
     {t:['{om} 감독에게는 미안하지만, 다음에 만나도 결과는 같을 겁니다.'], team:4, taunt:'다음에 만나도 결과는 같을 겁니다'},
     {t:['감독 싸움이 아니라 선수들이 이긴 경기입니다.'], team:3}]},
 rivalL:{q:['{om} 감독에게 졌습니다. 상대 감독에게 한마디 하신다면?','감독끼리의 맞대결에서 패했습니다.'],
  o:[{t:['{om} 감독에게 축하를 보냅니다. 오늘은 그쪽이 더 잘했습니다.'], team:2},
     {t:['축하는 보내지만, 다음에는 반드시 갚아 주겠습니다.'], team:3, taunt:'다음에는 반드시 갚아 주겠습니다'},
     {t:['{om} 감독의 전술에 제가 졌습니다. 공부하겠습니다.'], team:1}]},
 rivalD:{q:['{om} 감독과 승부를 가리지 못했습니다.','감독끼리의 맞대결은 무승부로 끝났습니다.'],
  o:[{t:['서로 한 방씩 주고받은 좋은 경기였습니다.'], team:2},
     {t:['다음 맞대결에서 확실히 가리겠습니다.'], team:2, taunt:'다음 맞대결에서 확실히 가리겠습니다'},
     {t:['이길 수 있는 경기였습니다. 아쉬움이 더 큽니다.'], team:0, risk:[.5,4,-3]}]},
 cs:{q:['무실점 승리입니다. 수비 조직이 돋보였습니다.','실점 없이 이겼습니다. 수비진에게 한마디 해 주시죠.'],
  o:[{t:['{gk}과(와) 수비진 모두의 승리입니다.'], team:2, who:'gk', pv:6},
     {t:['수비는 우리 팀의 정체성입니다.'], team:3},
     {t:['수비는 좋았지만 공격 쪽은 아직 부족합니다.'], team:0, risk:[.5,4,-2]}]},
 bigwin:{q:['{sc} 대승입니다. 상대에게 한마디 하신다면?','골 잔치를 벌였습니다. 무엇이 잘 통했습니까?'],
  o:[{t:['{opp}은(는) 좋은 팀입니다. 오늘은 우리 날이었을 뿐입니다.'], team:2},
     {t:['이게 우리의 진짜 실력입니다.'], team:4, taunt:'이게 우리의 진짜 실력입니다'},
     {t:['골보다 실점 장면이 더 기억에 남습니다. 고칠 게 많습니다.'], team:0, risk:[.55,5,-3]}]},
 bigloss:{q:['{sc} 대패입니다. 팬들에게 할 말이 있습니까?','충격적인 패배입니다. 무엇이 문제였습니까?'],
  o:[{t:['변명의 여지가 없습니다. 팬들에게 사과드립니다.'], team:1},
     {t:['오늘 뛴 선수 중 몇 명은 다음 경기에 없을 겁니다.'], team:-3, risk:[.45,8,-6]},
     {t:['한 경기일 뿐입니다. 시즌 전체를 보겠습니다.'], team:2}]},
 nil:{q:['득점 없이 비겼습니다. 지루한 경기였다는 평가가 있습니다.','0 대 0입니다. 공격이 풀리지 않은 이유는?'],
  o:[{t:['실점하지 않은 것도 결과입니다.'], team:1},
     {t:['공격 작업을 처음부터 다시 손보겠습니다.'], team:0, risk:[.5,4,-2]},
     {t:['팬들께 재미있는 경기를 보여 드리지 못해 죄송합니다.'], team:1}]},
 pen:{q:['실점으로 이어진 페널티킥 판정, 동의하십니까?','페널티킥 하나가 경기를 갈랐습니다.'],
  o:[{t:['판정은 심판의 몫입니다. 우리가 더 잘했어야 합니다.'], team:1},
     {t:['명백한 오심입니다. 영상을 다시 보시길 바랍니다.'], team:3, fine:[.6,.5]},
     {t:['페널티를 내준 장면 자체가 문제였습니다.'], team:0, risk:[.5,4,-3]}]},
 mom:{q:['오늘의 최우수 선수는 {mom}입니다. 어떤 점이 좋았습니까?','{mom}의 활약이 눈부셨습니다.'],
  o:[{t:['{mom}은(는) 팀이 가장 필요할 때 나타났습니다.'], team:1, who:'mom', pv:8},
     {t:['한 명이 아니라 열한 명이 잘한 경기였습니다.'], team:3},
     {t:['{mom}은(는) 아직 보여 줄 게 더 많습니다.'], team:1, who:'mom', pr:[.6,7,-4]}]},
 rumor:{q:['{star}에게 다른 구단의 관심이 쏠린다는 보도가 있습니다.','이적시장이 열렸습니다. {star}을(를) 지킬 수 있습니까?'],
  o:[{t:['{star}은(는) 팔지 않습니다. 이 팀의 미래입니다.'], team:1, who:'star', pv:10},
     {t:['모든 선수에게는 가격이 있습니다.'], team:-1, who:'star', pv:-8},
     {t:['소문에는 답하지 않겠습니다.'], team:0}]},
 board:{q:['이사회 목표({goal})와 거리가 있습니다. 압박을 느끼십니까?','구단 안팎에서 기대가 큽니다. 지금 순위에 만족하십니까?'],
  o:[{t:['압박은 이 일의 일부입니다. 목표는 그대로입니다.'], team:2},
     {t:['목표가 높았다고 생각합니다. 현실적으로 가겠습니다.'], team:-1},
     {t:['선수들에게 짐을 지우고 싶지 않습니다. 제가 짊어지겠습니다.'], team:3}]},
 win:{q:['{opp}전 승리, 소감 한 말씀 부탁드립니다.','쉽지 않은 경기였는데 승점 3점을 챙겼습니다.','{comp} 승리입니다. 오늘 경기를 어떻게 보셨습니까?'],
  o:[{t:['선수들이 준비한 대로 다 해 줬습니다. 공은 선수들 몫입니다.','오늘은 선수들을 칭찬하고 싶습니다.'], team:3},
     {t:['이긴 건 좋지만 아직 만족할 수준이 아닙니다.'], team:-1, risk:[.6,6,-3]},
     {t:['팬들의 응원 덕분입니다.','홈이든 원정이든 응원해 주신 팬들께 감사드립니다.'], team:2}]},
 draw:{q:['승부를 가리지 못했습니다. 결과에 만족하십니까?','승점 1점, 어떻게 받아들이십니까?'],
  o:[{t:['어떤 경기든 승점 1점은 소중합니다.'], team:1},
     {t:['이길 수 있는 경기였습니다. 준비가 부족했던 건 제 탓입니다.'], team:3},
     {t:['마지막 집중력이 아쉬웠습니다. 선수들이 더 해 줘야 합니다.'], team:0, risk:[.5,5,-4]}]},
 loss:{q:['{opp}전 패배, 어떻게 보셨습니까?','아쉬운 패배입니다. 다음 경기는 어떻게 준비하시겠습니까?'],
  o:[{t:['모든 책임은 감독인 저에게 있습니다.'], team:3},
     {t:['이 유니폼을 입을 자격이 있는지 선수들 스스로 물어야 합니다.'], team:0, risk:[.45,7,-6]},
     {t:['판정에 대해서는 말하지 않겠습니다. 다들 보셨을 겁니다.'], team:2, fine:[.5,.3]}]} };
/* 두 번째 질문이 될 수 있는 시즌 이야기 */
var FM_PQ_SEASON=['winStreak','loseStreak','top','race','bottom','rumor','board','rivalW','rivalL','rivalD'];
/* 경기 · 시즌 상황 읽기 */
function fmPressCtx(W, me, fid, now){ var x=fmRes(W,fid), c=W.clubs[me]; if(!x || !c || (x.h!==me && x.a!==me)) return null; now=now||x.at||0;
  var si=x.h===me?0:1, mg=si?x.ag:x.hg, og=si?x.hg:x.ag, d=mg-og, oc=si?x.h:x.a, o=W.clubs[oc], rival=!!(o && !o.ai && !o.virt), st=x.st||[], sc=x.sc||[];
  if(x.agg){ var am=mg+x.agg[si], ao=og+x.agg[1-si]; d=(x.win===si)?Math.max(1,am-ao):((x.win===1-si)?Math.min(-1,am-ao):d); } else if(x.pk && d===0) d=(x.win===si)?1:-1;
  var K={x:x, si:si, mg:mg, og:og, d:d, opp:o?o.nm:'상대', oc:oc, rival:rival, om:rival?o.mgr.n+' 감독':(o?o.nm:'상대'), sc:mg+' : '+og, won:x.win===si, lost:x.win===1-si, kind:fid.charAt(0)};
  K.comp=K.kind==='C'?'컵':(K.kind==='E'?'챔피언스리그':'리그');
  /* 득점 흐름 */
  var run=0, mn=0, mx=0, cnt={}, last=null; sc.forEach(function(s){ run+=(s[1]===si?1:-1); if(run<mn) mn=run; if(run>mx) mx=run; if(s[1]===si) cnt[s[2]]=(cnt[s[2]]||0)+1; last=s; });
  K.comeback=K.won && mn<0; K.blown=!K.won && mx>0; var lastMine=sc.filter(function(s){ return s[1]===si; }).slice(-1)[0], lastOpp=sc.filter(function(s){ return s[1]!==si; }).slice(-1)[0];
  if(K.won && !x.pk && Math.abs(mg-og)===1 && lastMine && lastMine[0]>=85 && last===lastMine){ K.late=lastMine[2]; K.lm=lastMine[0]; }
  if(!K.won && !x.pk && lastOpp && lastOpp[0]>=85 && last===lastOpp && mg-og>=-1){ K.lateLoss=1; K.lm=lastOpp[0]; }
  Object.keys(cnt).forEach(function(k){ if(cnt[k]>=3 && !K.hat) K.hat=k; }); var top=Object.keys(cnt).sort(function(a,b){ return cnt[b]-cnt[a]; })[0]; K.star=top||'';
  Object.keys(cnt).forEach(function(k){ var b=fmBase(k); if(b && !K.yng){ var age=fmAge(b, W.world.sn); if(age<=21){ K.yng=k; K.age=age; } } });
  K.red=(st[13+si]||0)>0; K.oppRed=(st[14-si]||0)>0; K.pk=!!x.pk; K.mx=+((st[5+si]||0)/100).toFixed(2); K.ox=+((st[6-si]||0)/100).toFixed(2);
  K.cs=og===0 && K.won; K.nil=mg===0 && og===0; K.penAg=sc.some(function(s){ return s[1]!==si && s[4]==='pen'; }) && !K.won;
  if(x.mom && (c.pl||{})[x.mom]) K.mom=x.mom; var gk=fmSquad(W,me,now).filter(function(p){ return p.pos[0]==='GK'; }).sort(function(a,b){ return b.ca-a.ca; })[0]; K.gk=gk?gk.id:'';
  if(!K.star){ var best=fmSquad(W,me,now).sort(function(a,b){ return b.ca-a.ca; })[0]; K.star=best?best.id:''; } K.best=(fmSquad(W,me,now).sort(function(a,b){ return b.ca-a.ca; })[0]||{}).id||'';
  try{ var sm=fmStrength(W,me,now), so=o?fmStrength(W,oc,now):sm; K.upset=K.won && so-sm>=3; K.flop=K.lost && sm-so>=3; }catch(e){}
  /* 연승 · 연패 (공식 경기) */
  var RR=(W.res&&W.res.r)||{}, mine=[]; for(var f in RR){ var y=RR[f]; if(y && (y.h===me||y.a===me) && /^[LCE]/.test(f) && (y.at||0)<=(x.at||0) && (y.at||0)>=((c.mgr&&c.mgr.at)||0)) mine.push(y); }      /* 내가 맡은 뒤의 경기만 */ mine.sort(function(a,b){ return (b.at||0)-(a.at||0); });
  var res=function(y){ var s2=y.h===me?0:1; return y.win===s2?'w':(y.win===-1?'d':'l'); }, n=0, k0=mine.length?res(mine[0]):''; for(var i=0;i<mine.length && res(mine[i])===k0;i++) n++; if(k0==='w' && n>=3) K.winStreak=n; if(k0==='l' && n>=3) K.loseStreak=n;
  /* 순위 (리그 3경기 이상) */
  if(K.kind==='L'){ var T=fmTable(W, fmLi(W,me)), pos=0; T.forEach(function(t,i2){ if(t.cid===me) pos=i2+1; }); var tm=T[pos-1]; if(tm && tm.p>=3){ K.pos=pos; var N=T.length; if(pos===1){ K.top=1; K.second=T[1]?W.clubs[T[1].cid].nm:''; } else if(pos<=3 && T[0].pts-tm.pts<=6){ K.race=1; K.gap=T[0].pts-tm.pts; K.lead=W.clubs[T[0].cid].nm; } else if(N>=8 && pos>N-3) K.bottom=1;
      try{ var gl=fmGoal(W,me,now); if(pos>gl.rank+2 && tm.p>=5){ K.board=1; K.goal=gl.t; } }catch(e){} } }
  if(K.kind==='C'){ var cup=fmCup(W); cup.forEach(function(rd,r){ rd.forEach(function(t){ if(t.fid===fid && r===cup.length-1) K.final=1; }); }); } if(fid==='EF') K.final=1;
  try{ if(fmWindow(W,now).open && K.best) K.rumor=1; }catch(e){}
  return K; }
/* 상황 → 질문 후보 (앞쪽일수록 눈에 띄는 일) */
function fmPressKeys(K){ var a=[]; if(K.final) a.push(K.won?'finalW':'finalL'); if(K.hat) a.push('hat'); if(K.late) a.push('late'); if(K.comeback) a.push('comeback'); if(K.pk) a.push(K.won?'pkWin':'pkLoss'); if(K.upset) a.push('upset'); if(K.flop) a.push('flop');
  if(K.lateLoss) a.push('lateLoss'); if(K.blown) a.push('blown'); if(K.red) a.push('red'); if(K.d>=4) a.push('bigwin'); if(K.d<=-4) a.push('bigloss'); if(K.yng) a.push('yng'); if(K.rival) a.push(K.won?'rivalW':(K.lost?'rivalL':'rivalD'));
  if(K.penAg) a.push('pen'); if(!K.won && K.mx-K.ox>=1) a.push('xgBad'); if(K.won && K.ox-K.mx>=1) a.push('xgLucky'); if(K.oppRed && K.won) a.push('oppRed'); if(K.cs) a.push('cs'); if(K.nil) a.push('nil');
  if(K.winStreak) a.push('winStreak'); if(K.loseStreak) a.push('loseStreak'); if(K.top) a.push('top'); if(K.race) a.push('race'); if(K.bottom) a.push('bottom'); if(K.mom && K.mom!==K.hat) a.push('mom'); if(K.board) a.push('board'); if(K.rumor) a.push('rumor');
  a.push(K.won?'win':(K.lost?'loss':'draw')); return a; }
/* 조사 고르기 (v0.36: 모든 알림 · 토스트 · 확인 창에 쓴다 — 전에는 기자회견 글에만 썼고 나머지는 「이(가)」「을(를)」「(으)로」가 그대로 보였다).
   앞말의 마지막 소리로 정한다: 한글은 받침, 숫자는 읽는 소리(0 1 3 6 7 8 받침 있음), 로마자는 글자 이름(L M N R 받침 있음). 괄호 · 따옴표는 건너뛴다. 「(으)로」는 ㄹ 받침이면 「로」 */
function fmJosa(t){ var P={'이(가)':['이','가'],'은(는)':['은','는'],'을(를)':['을','를'],'과(와)':['과','와'],'(으)로':['으로','로']};
  return String(t).replace(/(이\(가\)|은\(는\)|을\(를\)|과\(와\)|\(으\)로)/g, function(j, _g, at, all){ var i=at-1, ch='', c, jong=-1; while(i>=0){ ch=all.charAt(i); if(/[\s)\]」』'"’”>]/.test(ch)){ i--; continue; } break; }
    if(i<0) return j; c=ch.charCodeAt(0);
    if(c>=0xAC00 && c<=0xD7A3) jong=(c-0xAC00)%28; else if(/[0-9]/.test(ch)) jong='013678'.indexOf(ch)>=0?('178'.indexOf(ch)>=0?8:1):0; else if(/[A-Za-z]/.test(ch)) jong='LMNlmn'.indexOf(ch)>=0?('Ll'.indexOf(ch)>=0?8:1):('Rr'.indexOf(ch)>=0?8:0); else return j;
    if(j==='(으)로') return (jong===0 || jong===8)?'로':'으로'; return P[j][jong>0?0:1]; }); }
function fmPressFill(s, K){ var nm=function(id){ var b=id&&fmBase(id); return b?b.n:'선수'; };
  return fmJosa(String(s).replace(/\{(\w+)\}/g, function(_,k){ if(k==='star'||k==='hat'||k==='yng'||k==='gk'||k==='mom'||k==='late') return nm(K[k]); if(k==='n') return K.winStreak||K.loseStreak||''; var v=K[k]; return v==null?'':v; })); }
/* 질문 목록: 첫 질문은 눈에 띄는 일 중에서(앞쪽 셋 중 하나), 두 번째는 시즌 이야기가 있을 때 절반쯤 */
function fmPressKey(W, fid){ return 's'+W.world.sn+'|'+fid; }
function fmPressQ(W, me, fid, now){ var c=W.clubs[me], K=fmPressCtx(W,me,fid,now); if(!K) return null; var done=+((c.press||{})[fmPressKey(W,fid)]||0), r=fmRng('pq|'+fid+'|'+me), keys=fmPressKeys(K);
  var main=keys.filter(function(k){ return FM_PQ_SEASON.indexOf(k)<0 || k.indexOf('rival')===0; }), pick=[], k1=(main.length?main:keys).slice(0,3); var q1=k1[r.i(k1.length)]; pick.push(q1);
  var sea=keys.filter(function(k){ return FM_PQ_SEASON.indexOf(k)>=0 && k!==q1 && !(q1.indexOf('rival')===0 && k.indexOf('rival')===0); }); if(sea.length && r()<.6) pick.push(sea[r.i(sea.length)]);
  var qs=pick.map(function(k, qi){ var B=FM_PQ[k], q=fmPressFill(B.q[r.i(B.q.length)], K), opts=B.o.map(function(o){ var t=o.t[r.i(o.t.length)], z=Object.assign({}, o); z.t=fmPressFill(t, K); if(z.taunt && !K.rival) delete z.taunt; return z; });
    if(!K.rival) opts=opts.map(function(z){ return z; }); return {k:k, q:q, opts:opts}; });
  if(done>=qs.length) return null; return {fid:fid, qs:qs, step:done, q:qs[done].q, opts:qs[done].opts, rival:K.rival?K.oc:'', score:K.sc, opp:K.opp, K:K}; }
/* 답하기: 지금 질문에 답 → 사기 · 벌금 · 상대 감독에게 전할 말. i=null 이면 노코멘트로 모두 넘긴다 */
function fmPressAns(W, me, fid, i, now){ var P=fmPressQ(W,me,fid,now), c=W.clubs[me]; if(!P) return {err:'이미 끝난 기자회견입니다'}; var p={press:{}, pl:{}, led:{}}, out=[{coll:'fm_club', id:me, patch:p}], msg='노코멘트로 자리를 떴습니다.';
  var pk=fmPressKey(W,fid); if(i==null || !P.opts[i]){ p.press[pk]=P.qs.length; return {patches:out, msg:msg, d:0, more:false}; } p.press[pk]=P.step+1;
  var o=P.opts[i], r=fmRng('pa|'+fid+'|'+me+'|'+P.step+'|'+i), d=o.team||0, K=P.K, who=o.who?K[o.who]:'', pv=0; if(o.risk) d+=(r()<o.risk[0]?o.risk[1]:o.risk[2]); if(who){ pv=o.pv||0; if(o.pr) pv+=(r()<o.pr[0]?o.pr[1]:o.pr[2]); }
  fmSquad(W,me,now).forEach(function(q){ var dd=d+(who && q.id===who?pv:0); if(dd) p.pl[q.id]={m:Math.round(fmClamp(q.mor+dd,15,100))}; });
  msg=d>=5?'선수단이 크게 고무됐습니다 (사기 +'+d+')':(d>0?'선수단 분위기가 좋아졌습니다 (사기 +'+d+')':(d<0?'선수들이 불편해합니다 (사기 '+d+')':'선수단은 별다른 반응이 없었습니다'));
  if(who && pv) msg+=' · '+fmBase(who).n+' '+(pv>0?'사기 +'+pv:'사기 '+pv);
  if(o.fine && r()<o.fine[0]){ p.led['fine|'+fid+'|'+P.step]=-o.fine[1]; msg+=' · 판정 발언으로 벌금 '+fmMoney(o.fine[1]); }
  if(o.taunt && P.rival) out.push({coll:'fm_club', id:P.rival, patch:{inbox:fmMsg(now,'match',c.mgr.n+' 감독이 기자회견에서 말했습니다: “'+o.taunt+'” ('+P.score.split(' : ').reverse().join(' : ')+')')}});
  return {patches:out, msg:msg, d:d, more:P.step+1<P.qs.length}; }
/* 답 옆에 붙는 짧은 안내 */
function fmPressHint(o, K){ var h=[]; if(o.risk) h.push('선수들의 반응이 갈릴 수 있는 말'); if(o.who && K && K[o.who]){ var b=fmBase(K[o.who]); if(b) h.push(b.n+(o.pr?' 반응이 갈림':(o.pv>0?' 사기 ↑':' 사기 ↓'))); } if(o.fine) h.push('벌금 위험'); if(o.taunt) h.push('상대 감독에게 전해집니다'); if(!o.risk && !o.who && o.team<0) h.push('선수단 사기 ↓'); return h.join(' · '); }

/* ───────── 셔플 드래프트 (v0.10) — FM27 Shuffle Draft 방식, 실시간 ─────────
   방 문서 fm_draft/{id}. 누구나 방을 열고 2~32명(빈자리는 AI 감독)이 들어온다.
   · 드래프트: 모두 20명씩 든 꾸러미를 받아 동시에 한 명씩 뽑고 꾸러미를 옆 사람에게 넘긴다. 한 픽당 제한 시간, 넘기면 자동 픽.
     픽은 picks['라운드_자리'] = 선수 ID (자동이면 끝에 *). 라운드 시작 시각 rt[라운드]. 어느 기기에서 다시 계산해도 같은 결과가 나온다
   · 전술 준비(FM_DR_PREP초) → 경기: 토너먼트 · 조별리그+토너먼트 · 리그(부상 · 피로 없음, 단판 승부는 연장 · 승부차기)
   · 결과는 한 번에 계산해 저장하고, 라운드마다 FM_DR_REV초 간격으로 공개. 보상은 각자 자기 구단에 받는다(하루 상금 합계는 FM_DR_CAP 까지 — 0.51.1, 그 전에는 하루 가장 큰 한 번만) */
var FM_DR_PACK=20, FM_DR_SQ=[14,16,18,20], FM_DR_PK=[30,60,90], FM_DR_FMT={ko:'토너먼트', gr:'조별리그 + 토너먼트', lg:'리그'}, FM_DR_MAX=32, FM_DR_LGMAX=12;
var FM_DR_PREP=75, FM_DR_REV=15, FM_DR_GRACE=4, FM_DR_PRIZE=[3,1.5,.5], FM_DR_XP=[30,20,12,8], FM_DR_CAP=10;      /* 하루 상금 합계 상한(억) — 0이면 상한 없음 */
/* 끝난 방은 결과 공개가 끝나고 14일 동안 남는다 (그 뒤 방 목록을 연 사람이 지운다). 보상도 그 안에 받는다 */
var FM_DR_KEEP=14*86400000;
function fmDrEnd(D){ return (+D.ps||+D.at||0)+(((D.res&&D.res.R)||0)*FM_DR_REV*1000); }
var FM_DR_COMP={GK:2,CB:4,LB:2,RB:2,DM:2,CM:3,AM:1,LW:1,RW:1,ST:2};
var FM_DR_COLS=['#1F5ECE','#0E8F5A','#D2386C','#E08A1E','#6B4BD8','#12A5C8','#D9A514','#7C8594','#D8452B','#2F8F4E'];
function fmDrLine(pos){ return {GK:'GK',CB:'DF',LB:'DF',RB:'DF',DM:'MF',CM:'MF',AM:'MF',LW:'FW',RW:'FW',ST:'FW'}[pos]||'MF'; }
function fmDrIsBot(id){ return /^b\d+$/.test(String(id)); }
/* 꾸러미: 포지션마다 상위 선수 중에서 무작위로 골라 실력이 고르게 나뉘도록 뱀 모양으로 나눈다. 선수가 모자라면 가상 선수로 채운다 */
var _drPk={};
/* v0.74 pn: 드래프트를 시작할 때의 선수 팩 크기. 꾸러미는 시드로 다시 만들기 때문에, 그 뒤에 팩에 붙은 선수를 섞으면 진행 중 · 끝난 드래프트의 명단이 바뀐다 → 앞에서부터 pn 명만 쓴다(적혀 있지 않은 예전 방은 573명) */
var FM_DR_POOL0=573;
function fmDrPool(){ return (typeof FM_PACK_ALL!=='undefined' && FM_PACK_ALL)||FM_PACK_IDS; }
function fmDrPacks(seed, N, pn){ var A0=fmDrPool(), lim=+pn>0?+pn:FM_DR_POOL0, old=null, key=seed+'|'+N+'|'+FM_PACK_IDS.length+'|'+lim; if(A0.length>lim){ old={}; A0.slice(0, lim).forEach(function(id){ old[id]=1; }); } if(_drPk[key]) return _drPk[key].map(function(p){ return p.slice(); });
  var r=fmRng('drp|'+seed), packs=[], by={}, P=[], i, k; for(i=0;i<N;i++) packs.push([]); for(k in FM_NEED) for(i=0;i<FM_NEED[k];i++) P.push(k);
  FM_PACK_IDS.forEach(function(id){ if(old && !old[id]) return; var b=fmBase(id); if(b && b.pos && b.pos[0]) (by[b.pos[0]]=by[b.pos[0]]||[]).push(b); });
  Object.keys(FM_DR_COMP).forEach(function(pos){ var need=FM_DR_COMP[pos]*N, L=(by[pos]||[]).slice().sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }), top=L.slice(0, Math.max(need*2, need+4)), pick=fmShuffle(top, r).slice(0,need), m=0;
    while(pick.length<need){ var base=P.indexOf(pos), id='g0_9'+N+'_'+(base+22*m); m++; var gb=fmBase(id); if(gb) pick.push(gb); if(m>400) break; }
    pick.sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }).forEach(function(b,j){ var rd=Math.floor(j/N), q=j%N; packs[rd%2?N-1-q:q].push(b.id); }); });
  _drPk[key]=packs; return packs.map(function(p){ return p.slice(); }); }
/* 자동 픽: 줄(골키퍼 · 수비 · 미드필더 · 공격)마다 필요한 수를 채우면서 가장 좋은 선수 */
function fmDrTarget(sq){ var g=sq>=16?2:1, d=Math.round(sq*.34), m=Math.round(sq*.32); return {GK:g, DF:d, MF:m, FW:sq-g-d-m}; }
function fmDrAuto(pack, sqd, sq, key){ var cnt={GK:0,DF:0,MF:0,FW:0}, tgt=fmDrTarget(sq), left=sq-sqd.length, best=null, bs=-1e9; sqd.forEach(function(id){ var b=fmBase(id); if(b) cnt[fmDrLine(b.pos[0])]++; });
  var need=function(l){ return Math.max(0,tgt[l]-cnt[l]); }, tot=need('GK')+need('DF')+need('MF')+need('FW');
  pack.forEach(function(id){ var b=fmBase(id); if(!b) return; var l=fmDrLine(b.pos[0]), s=b.ca+(need(l)>0?6+30*need(l)/Math.max(1,left):-8); if(l==='GK' && cnt.GK>=tgt.GK) s-=30; if(l==='GK' && cnt.GK===0 && sqd.length>=sq*.3) s+=15; if(tot>=left && need(l)===0) s-=60; s+=(fmHash(key+'|'+id)%100)/1000; if(s>bs){ bs=s; best=id; } });
  return best; }
/* 다시 계산: 어디까지 뽑았는지 · 지금 라운드 · 기다리는 자리 · 각자 꾸러미와 스쿼드 */
function fmDrState(D, now){ var o={st:D.st||'lobby', N:0, sq:+D.sq||16, P:(+D.pk||60)*1000, r:0, done:false, pend:[], over:[], got:[], last:[], needRt:false, dl:0};
  if(!D.order || !D.seed || o.st==='lobby' || o.st==='gone') return o;
  var N=D.order.length, packs=fmDrPacks(D.seed, N, D.pn), sqd=D.order.map(function(){ return []; }), picks=D.picks||{}, rt=D.rt||{}, S=Math.min(o.sq, Math.min.apply(null, packs.map(function(p){ return p.length; })));
  o.sq=S; o.N=N; o.packs=packs; o.sqd=sqd;
  for(var r=0;r<S;r++){ var got=[], pend=[], over=[], t0=rt[r]!=null?+rt[r]:null;
    for(var i=0;i<N;i++){ var k=(i+r)%N, pk=packs[k], v=picks[r+'_'+i], pid=null, auto=false;
      if(v){ pid=String(v).replace(/\*$/,''); auto=/\*$/.test(String(v)); if(pk.indexOf(pid)<0){ pid=fmDrAuto(pk, sqd[i], S, D.seed+'|'+r+'|'+i); auto=true; } }
      else if(fmDrIsBot(D.order[i])){ pid=fmDrAuto(pk, sqd[i], S, D.seed+'|'+r+'|'+i); auto=true; }
      if(pid) got.push([i,k,pid,auto]); else { pend.push(i); if(t0!=null && now>t0+o.P+FM_DR_GRACE*1000) over.push(i); } }
    if(pend.length){ o.r=r; o.pend=pend; o.over=over; o.got=got; o.t0=t0; o.dl=t0!=null?t0+o.P:0; o.needRt=(t0==null); return o; }
    got.forEach(function(g){ var pk=packs[g[1]]; pk.splice(pk.indexOf(g[2]),1); sqd[g[0]].push(g[2]); }); o.last=got; }
  o.done=true; o.r=S; o.t1=rt[S]!=null?+rt[S]:null; o.needRt=(o.t1==null); o.pe=o.t1!=null?o.t1+FM_DR_PREP*1000:0; return o; }
function fmDrSeatOf(D, cid){ return (D.order||[]).indexOf(cid); }
function fmDrPackOf(st, i){ return st.packs?st.packs[(i+st.r)%st.N]:[]; }
function fmDrAutoFor(D, st, i){ return fmDrAuto(fmDrPackOf(st,i), st.sqd[i], st.sq, D.seed+'|'+st.r+'|'+i); }
function fmDrName(D, i){ var id=D.order[i], s=(D.seats||{})[id]; if(fmDrIsBot(id)) return 'AI 감독 '+id.slice(1); return s?s.n:'?'; }
function fmDrTeam(D, i){ var id=D.order[i], s=(D.seats||{})[id]; if(fmDrIsBot(id)){ var k=+id.slice(1)-1; return (FM_XC[k%FM_XC.length]||['AI'])[0]+(k>=FM_XC.length?' '+(Math.floor(k/FM_XC.length)+1):''); } return s?(s.nm||s.n):'?'; }
function fmDrCol(D, i){ var id=D.order[i], s=(D.seats||{})[id]; if(s && s.col) return s.col; if(fmDrIsBot(id)){ var X=FM_XC[(+id.slice(1)-1)%FM_XC.length]; if(X) return X[2]; } return FM_DR_COLS[i%FM_DR_COLS.length]; }

/* ── 방 만들기 · 들어가기 · 시작 ── */
function fmDrOpts(o){ o=o||{}; var cap=fmClamp(Math.round(+o.cap||8),2,FM_DR_MAX), sq=FM_DR_SQ.indexOf(+o.sq)>=0?+o.sq:16, pk=FM_DR_PK.indexOf(+o.pk)>=0?+o.pk:60, fmt=FM_DR_FMT[o.fmt]?o.fmt:'ko'; return {cap:cap, sq:sq, pk:pk, fmt:fmt, nm:String(o.nm||'').trim().slice(0,20)}; }
function fmDrSeatInfo(W, cid, now){ var c=W.clubs[cid]; return {n:c.mgr.n, nm:c.nm, col:c.col||'#C8102E', at:now}; }
function fmDrNew(W, me, o, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; o=fmDrOpts(o); var id='d'+now.toString(36)+me, seats={}; seats[me]=fmDrSeatInfo(W,me,now);
  return {id:id, doc:{v:1, ws:String(W.world.seed), nm:o.nm||(c.mgr.n+' 감독의 드래프트'), host:me, hn:c.mgr.n, st:'lobby', at:now, cap:o.cap, sq:o.sq, pk:o.pk, fmt:o.fmt, seats:seats}}; }
function fmDrHumans(D){ var s=D.seats||{}; return Object.keys(s).filter(function(k){ return s[k] && s[k].n; }).sort(function(a,b){ return (s[a].at||0)-(s[b].at||0) || (a<b?-1:1); }); }
function fmDrJoin(W, D, me, now){ if(!D || D.st!=='lobby') return {err:'이미 시작했거나 닫힌 방입니다'}; if(D.ws!==String(W.world.seed)) return {err:'다른 리그의 방입니다'}; var H=fmDrHumans(D); if(H.indexOf(me)>=0) return {err:'이미 들어와 있습니다'}; if(H.length>=D.cap) return {err:'방이 가득 찼습니다'};
  var p={seats:{}}; p.seats[me]=fmDrSeatInfo(W,me,now); return {patch:p}; }
function fmDrLeave(D, me){ if(!D) return {err:'방이 없습니다'}; if(D.st!=='lobby') return {err:'드래프트가 시작돼 나갈 수 없습니다 (자리를 비우면 자동 픽)'}; if(D.host===me) return {patch:{st:'gone'}}; var p={seats:{}}; p.seats[me]=null; return {patch:p}; }
function fmDrStart(D, me, bots, now){ if(!D || D.st!=='lobby') return {err:'이미 시작한 방입니다'}; if(D.host!==me) return {err:'방장만 시작할 수 있습니다'}; var H=fmDrHumans(D); bots=fmClamp(Math.round(+bots||0), 0, Math.max(0, FM_DR_MAX-H.length));
  if(H.length+bots<2) return {err:'두 명 이상이어야 합니다 (AI 감독을 넣을 수 있습니다)'}; if(D.fmt==='lg' && H.length+bots>FM_DR_LGMAX) return {err:'리그 방식은 '+FM_DR_LGMAX+'명까지입니다'};
  var seed=String(D.at||now)+'|'+now.toString(36)+'|'+H.join(','), all=H.slice(); for(var i=1;i<=bots;i++) all.push('b'+i);
  var order=fmShuffle(all, fmRng('dro|'+seed)); return {patch:{st:'draft', order:order, seed:seed, pn:fmDrPool().length, t0:now, rt:{0:now}, bots:bots}}; }
/* 픽 (내 자리 · 지금 라운드 · 제한 시간 안) */
function fmDrPick(D, me, pid, now){ var st=fmDrState(D, now), i=fmDrSeatOf(D, me); if(D.st!=='draft' || st.done) return {err:'드래프트가 끝났습니다'}; if(i<0) return {err:'참가자가 아닙니다'}; if(st.pend.indexOf(i)<0) return {err:'이번 라운드는 이미 뽑았습니다'};
  if(st.t0!=null && now>st.t0+st.P) return {err:'시간이 지나 자동으로 뽑힙니다'}; if(fmDrPackOf(st,i).indexOf(pid)<0) return {err:'지금 꾸러미에 없는 선수입니다'}; var p={picks:{}}; p.picks[st.r+'_'+i]=pid; return {patch:p}; }
/* 누구든 할 수 있는 진행: 라운드 시작 시각 기록 · 시간 지난 자리 자동 픽 */
function fmDrTick(D, now){ var st=fmDrState(D, now), p=null; if(D.st!=='draft') return null;
  if(st.needRt){ p=p||{}; p.rt={}; p.rt[st.r]=now; }
  if(!st.done && st.over.length){ p=p||{}; p.picks={}; st.over.forEach(function(i){ var a=fmDrAutoFor(D, st, i); if(a) p.picks[st.r+'_'+i]=a+'*'; }); }
  return p; }

/* ── 경기 ── */
var _drPl={};
function fmDrPlayers(ids){ return ids.map(function(id){ var p=_drPl[id]; if(!p){ p=fmPlayer(id, null, 0, 1); p.cond=100; p.inj=0; p.sus=0; _drPl[id]=p; } return p; }); }
/* 전술: 감독이 고른 것, 없으면 선수 구성에 가장 잘 맞는 포메이션 */
function fmDrAutoTac(ps){ var best='4-4-2', bs=-1; Object.keys(FM_FORM).forEach(function(f){ var S=fmSide({cid:'x', name:'', tac:{form:f}, players:ps, autoPick:true}), R=fmRate(S), s=R.att*1.1+R.ctrl+R.def*.85+R.gk*2; if(s>bs){ bs=s; best=f; } }); return {form:best}; }
function fmDrTac(D, i, ps){ var t=(D.tac||{})[i]; if(t && t.form && FM_FORM[t.form]) return Object.assign({}, FM_TAC0, {form:t.form, ment:fmClamp(+t.ment||2,0,4), press:fmClamp(t.press==null?1:+t.press,0,2), tempo:fmClamp(t.tempo==null?1:+t.tempo,0,2), line:fmClamp(t.line==null?1:+t.line,0,2)}); return Object.assign({}, FM_TAC0, fmDrAutoTac(ps)); }
function fmDrSide(D, st, i){ var ps=fmDrPlayers(st.sqd[i]); return fmSide({cid:'s'+i, name:fmDrTeam(D,i), col:fmDrCol(D,i), tac:fmDrTac(D,i,ps), players:ps, autoPick:true}); }
function fmDrMatch(D, st, h, a, mid, ko, an){ return fmMatchRun(fmMatchNew({home:fmDrSide(D,st,h), away:fmDrSide(D,st,a), seed:D.seed+'|m'+mid, cup:!!ko, neutral:true, kind:'X', an:an?1:0})); }
function fmDrKoName(n){ return n<=2?'결승':(n<=4?'준결승':(n<=8?'8강':(n<=16?'16강':'32강'))); }
/* 표 (리그 · 조별) */
function fmDrTable(ids, ms){ var T={}; ids.forEach(function(i){ T[i]={i:i,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}; }); ms.forEach(function(m){ var h=T[m[2]], a=T[m[3]]; if(!h||!a) return; h.p++; a.p++; h.gf+=m[4]; h.ga+=m[5]; a.gf+=m[5]; a.ga+=m[4]; if(m[4]>m[5]){ h.w++; a.l++; h.pts+=3; } else if(m[4]<m[5]){ a.w++; h.l++; a.pts+=3; } else { h.d++; a.d++; h.pts++; a.pts++; } });
  return ids.map(function(i){ return T[i]; }).sort(function(a,b){ return b.pts-a.pts || (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf || a.i-b.i; }); }
/* 대회 전체를 한 번에 치른다 → {m:[[공개 라운드, 단계, 홈, 원정, 홈골, 원정골, PK홈, PK원정, 득점 "분.쪽.선수;…"]], rk:[자리 순위], R:라운드 수, gs:[[조 자리…]]} */
function fmDrRun(D, st){ var N=st.N, rng=fmRng('drt|'+D.seed), seeds=fmShuffle(D.order.map(function(_,i){ return i; }), rng), M=[], rd=0, fmt=D.fmt;
  if(fmt==='gr' && N<6) fmt=N<=FM_DR_LGMAX?'lg':'ko';
  var play=function(h, a, ko, tag){ var m=fmDrMatch(D, st, h, a, M.length, ko), s=fmSummary(m); M.push([rd, tag, h, a, s.hg, s.ag, s.pk?s.pk[0]:-1, s.pk?s.pk[1]:-1, s.sc.map(function(x){ return x[0]+'.'+x[1]+'.'+x[2]; }).join(';')]); return s.win===0?h:(s.win===1?a:-1); };
  var rr=function(ids, tag){ var out=[]; fmRounds(ids.length).slice(0, ids.length%2?ids.length:ids.length-1).forEach(function(r0){ out.push(r0.map(function(p){ return [ids[p[0]], ids[p[1]]]; })); }); return out; };
  var ko=function(list, rk){ /* list: 시드 순서. 2의 거듭제곱으로 맞추고 높은 시드가 부전승 */ var P=1; while(P<list.length) P*=2; var slots=[], i, order=[0];
    while(order.length<P){ var n=order.length*2, nx=[]; order.forEach(function(x){ nx.push(x, n-1-x); }); order=nx; } for(i=0;i<P;i++) slots.push(order[i]<list.length?list[order[i]]:-1);
    var cur=slots, out=[]; while(cur.length>1){ var nx2=[], played=false, lost=[]; for(i=0;i<cur.length;i+=2){ var a=cur[i], b=cur[i+1]; if(a<0||b<0){ nx2.push(a<0?b:a); continue; } var w=play(a,b,true,'K'+cur.length); played=true; nx2.push(w); lost.push(w===a?b:a); } out.unshift(lost); if(played) rd++; cur=nx2; }
    rk.push(cur[0]); out.forEach(function(L){ L.forEach(function(x){ rk.push(x); }); }); };
  var rk=[], gs=null;
  if(fmt==='lg'){ var rounds=rr(seeds,'L'); rounds.forEach(function(r0){ r0.forEach(function(p){ play(p[0],p[1],false,'L'); }); rd++; }); fmDrTable(seeds, M).forEach(function(t){ rk.push(t.i); }); }
  else if(fmt==='gr'){ var g=Math.max(2, Math.round(N/4)); gs=[]; for(var j=0;j<g;j++) gs.push([]); seeds.forEach(function(s,k){ var rw=Math.floor(k/g), q=k%g; gs[rw%2?g-1-q:q].push(s); });
    var R0=gs.map(function(G,gi){ return rr(G,'G'+gi); }), mx=Math.max.apply(null, R0.map(function(x){ return x.length; }));
    for(var r1=0;r1<mx;r1++){ R0.forEach(function(x,gi){ (x[r1]||[]).forEach(function(p){ play(p[0],p[1],false,'G'+gi); }); }); rd++; }
    var tabs=gs.map(function(G,gi){ return fmDrTable(G, M.filter(function(m){ return m[1]==='G'+gi; })); }), q1=tabs.map(function(t){ return t[0].i; }), q2=tabs.map(function(t){ return t[1]?t[1].i:-1; }).filter(function(x){ return x>=0; });
    var qual=q1.concat(q2); ko(qual, rk);      /* 시드 순서 [A1,B1,…,A2,B2,…] → 1위는 다른 조 2위와 */
    var rest=[]; tabs.forEach(function(t){ t.slice(2).forEach(function(x,pos){ rest.push([pos, -x.pts, -(x.gf-x.ga), x.i]); }); }); rest.sort(function(a,b){ return a[0]-b[0] || a[1]-b[1] || a[2]-b[2] || a[3]-b[3]; }).forEach(function(x){ rk.push(x[3]); }); }
  else ko(seeds, rk);
  return {m:M, rk:rk, R:rd, fmt:fmt, gs:gs}; }
function fmDrResPatch(D, now){ var st=fmDrState(D, now); if(D.st!=='draft' || !st.done || !st.pe || now<st.pe || D.res) return null; var x=fmDrRun(D, st); return {st:'play', ps:st.pe, res:x, rk:x.rk.map(function(i){ return D.order[i]; })}; }
/* 공개: 라운드 k 는 ps + k×FM_DR_REV 초에 */
function fmDrShown(D, now){ if(!D.res || !D.ps) return 0; return Math.max(0, Math.min(D.res.R, Math.floor((now-D.ps)/(FM_DR_REV*1000))+1)); }
function fmDrOver(D, now){ return !!(D.res && fmDrShown(D, now)>=D.res.R); }
/* 보상: 자리 순위 1 · 2 · 3(·4) — 상금은 하루 합계 FM_DR_CAP 까지(장부 키 dr|날짜 = 그날 받은 합계) */
/* 순위 표시: 토너먼트에서 떨어진 팀은 같은 라운드끼리 공동 순위 (3 · 5 · 9 · 17위) */
function fmDrPlaceNo(D, i){ var X=D.res||{}, N=(D.order||[]).length; if(X.fmt==='lg') return i+1; var Q=X.gs?Math.min(N, X.gs.length*2):N; if(i<2 || i>=Q) return i+1; var p=2; while(p*2<=i) p*=2; return p+1; }
function fmDrPlace(D, cid){ var rk=D.rk||[]; return rk.indexOf(cid); }
function fmDrPrize(D, place){ var ko=(D.res&&D.res.fmt)!=='lg'; if(place===0) return [FM_DR_PRIZE[0], FM_DR_XP[0]]; if(place===1) return [FM_DR_PRIZE[1], FM_DR_XP[1]]; if(place===2 || (place===3 && ko && (D.order||[]).length>=4)) return [FM_DR_PRIZE[2], FM_DR_XP[2]]; return [0, FM_DR_XP[3]]; }
function fmDrClaim(W, me, id, D, now){ var c=W.clubs[me]; if(!c || c.ai || !D || D.ws!==String(W.world.seed)) return null; if(!fmDrOver(D, now)) return null; if(now-fmDrEnd(D)>FM_DR_KEEP) return null; if((c.drc||{})[id]) return null; var pl=fmDrPlace(D, me); if(pl<0) return null;
  var pz=fmDrPrize(D, pl), day=fmDay(now), k='dr|'+day, old=+((c.led||{})[k]||0), cap=FM_DR_CAP>0?FM_DR_CAP:Infinity, sum=fmR1(Math.min(cap, old+pz[0])), got=Math.max(0, fmR1(sum-old)), p={drc:{}, xp:(+c.xp||0)+pz[1], cnt:{drp:fmCnt(c,'drp')+1}}; p.drc[id]=now; if(got>0){ p.led={}; p.led[k]=sum; } if(pl===0) p.cnt.drw=fmCnt(c,'drw')+1;
  p.inbox=fmMsg(now,'season','셔플 드래프트 「'+(D.nm||'')+'」 '+fmDrPlaceNo(D,pl)+'위 — 경험치 +'+pz[1]+fmDrPzTxt(pz[0], got, sum));
  return {patches:[{coll:'fm_club', id:me, patch:p}], place:pl, no:fmDrPlaceNo(D,pl), prize:got, full:pz[0], day:sum, xp:pz[1]}; }
/* 상금 안내 한 줄: 「 · 상금 3억 (오늘 6억 / 하루 최대 10억)」 · 상한에 닿으면 받은 만큼만 */
function fmDrPzTxt(full, got, sum){ if(!(full>0)) return ''; var cap=FM_DR_CAP>0?fmMoney(FM_DR_CAP):'';
  if(!(got>0)) return ' · 상금은 오늘 하루 최대('+cap+')를 이미 다 받았습니다'; if(!cap) return ' · 상금 '+fmMoney(got);
  return ' · 상금 '+fmMoney(got)+(got<full?' ('+fmMoney(full)+' 중 — 하루 최대 '+cap+'에 닿음)':' (오늘 합계 '+fmMoney(sum)+' / 하루 최대 '+cap+')'); }
/* 업적 */
if(typeof FM_ACH!=='undefined' && !FM_ACH.some(function(a){ return a[0]==='dr1'; })){ FM_ACH.push(['dr1','드래프트 챔피언','셔플 드래프트 우승',function(c){ return fmCnt(c,'drw')>=1; },60,6]); FM_ACH.push(['dr5','드래프트 단골','셔플 드래프트 5번 참가',function(c){ return fmCnt(c,'drp')>=5; },40,4]); }

/* ───────── 시즌 이벤트 (v0.10.2): 시즌 시상식 · 주간 챌린지 · 데드라인 데이 · 컵 추첨 ───────── */

/* ── 시즌 시상식 ──
   시즌이 끝날 때(fmRollover) 한 번 정한다. 기록은 리그 경기 결과(골 · 도움 · 최우수 선수 — 컵 · 챔스 제외)와 순위에서 — AI 구단 선수도 똑같이 센다.
   world.hist['s시즌'].aw = {p 올해의 선수, y 영플레이어, g 득점왕, a 도움왕, k 골든 글러브, m 올해의 감독, xi 베스트 XI(4-3-3)} — 선수 항목은 [선수, 구단, 수치] */
var FM_AW_PRIZE={p:3, y:2, g:2, a:1.5, k:2, m:10, xi:.5}, FM_AW_XP={m:100, p:20};
var FM_AW_KR={p:['올해의 선수','PLAYER OF THE SEASON'], y:['영플레이어','YOUNG PLAYER'], g:['득점왕','GOLDEN BOOT'], a:['도움왕','PLAYMAKER'], k:['골든 글러브','GOLDEN GLOVE'], m:['올해의 감독','MANAGER OF THE SEASON'], xi:['베스트 XI','TEAM OF THE SEASON']};
var FM_AW_XI=['GK','LB','CB','CB','RB','DM','CM','AM','LW','ST','RW'];
function fmAwards(W, now, T, cw, clc){ var w=W.world, sn=w.sn, lg=fmLg(W), inLg={}, own=fmOwner(W), RR=(W.res&&W.res.r)||{}, g={}, a={}, m={}, k, N=T.length, rk={}, ga={};
  lg.forEach(function(c){ inLg[c]=1; }); T.forEach(function(t,i){ rk[t.cid]=t.rk!=null?t.rk:i; ga[t.cid]=t.ga; }); if(T[0] && T[0].n) N=T[0].n;      /* v0.56 리그 여러 개: 리그 안 등수 · 리그 구단 수 */
  for(k in RR){ var x=RR[k]; if(!x || k.charAt(0)!=='L') continue; (x.sc||[]).forEach(function(s){ g[s[2]]=(g[s[2]]||0)+1; if(s[3]) a[s[3]]=(a[s[3]]||0)+1; }); if(x.mom) m[x.mom]=(m[x.mom]||0)+1; }
  var P={}; Object.keys(own).forEach(function(pid){ var cid=own[pid]; if(!inLg[cid]) return; var c=W.clubs[cid], p=fmPlayer(pid, c.pl[pid], now, sn); if(!p) return;
    var tb=N>1?1-(rk[cid]||0)/(N-1):1, line=fmDrLine(p.pos[0]), gg=g[pid]||0, aa=a[pid]||0, mm=m[pid]||0;
    P[pid]={id:pid, cid:cid, p:p, g:gg, a:aa, m:mm, s:gg*(line==='DF'?3:2)+aa*1.5+mm*2.5+tb*4+(p.ca-75)*.15, line:line, pos:p.pos[0]}; });
  var L=Object.keys(P).map(function(id){ return P[id]; }), best=function(f, cmp){ var b=null; L.forEach(function(x){ if(!f(x)) return; if(!b || cmp(x,b)>0) b=x; }); return b; }, byS=function(x,y){ return (x.s-y.s) || (x.id<y.id?1:-1); };
  var out={}, pk=function(x, v){ return x?[x.id, x.cid, v]:null; };
  var pt=best(function(){ return true; }, byS); out.p=pk(pt, pt&&pt.g);
  var yg=best(function(x){ return x.p.age<=21; }, byS); out.y=pk(yg, yg&&yg.g);
  var gs=best(function(x){ return x.g>0; }, function(x,y){ return (x.g-y.g)||(x.a-y.a)||byS(x,y); }); out.g=pk(gs, gs&&gs.g);
  var as=best(function(x){ return x.a>0; }, function(x,y){ return (x.a-y.a)||(x.g-y.g)||byS(x,y); }); out.a=pk(as, as&&as.a);
  /* 골든 글러브: 리그에서 실점이 가장 적은 구단의 주전 골키퍼(최우수 선수 횟수 → 능력 순) */
  var lowGA=T.slice().sort(function(x,y){ return x.ga-y.ga || (rk[x.cid]-rk[y.cid]); })[0], gk=lowGA?best(function(x){ return x.cid===lowGA.cid && x.pos==='GK'; }, function(x,y){ return (x.m-y.m)||(x.p.ca-y.p.ca)||byS(x,y); }):null; out.k=pk(gk, lowGA?lowGA.ga:0);
  /* 베스트 XI 4-3-3: 자리마다 점수가 가장 높은 선수 (같은 선수는 한 번만) */
  var used={}; if(gk) used[gk.id]=1; out.xi=FM_AW_XI.map(function(pos, i){ if(i===0) return gk?[gk.id, gk.cid, 'GK']:null; var fam=pos==='LB'||pos==='RB'?[pos]:(pos==='DM'||pos==='CM'||pos==='AM'?['DM','CM','AM']:(pos==='LW'||pos==='RW'?[pos]:[pos]));
      var x=best(function(z){ return !used[z.id] && fam.indexOf(z.pos)>=0; }, byS); if(!x && (pos==='LW'||pos==='RW')) x=best(function(z){ return !used[z.id] && z.line==='FW'; }, byS); if(!x) x=best(function(z){ return !used[z.id] && z.line===fmDrLine(pos); }, byS); if(x){ used[x.id]=1; return [x.id, x.cid, pos]; } return null; }).filter(Boolean);
  /* 올해의 감독: 이사회 목표보다 얼마나 높이 갔는지 + 우승 · 컵 · 챔스 */
  var mg=null; T.forEach(function(t,i){ var c=W.clubs[t.cid]; if(!c || c.ai) return; var gl=fmGoal(W,t.cid,now), s=(gl.rank-(i+1))*2+(i===0?8:0)+(cw===t.cid?4:0)+(clc===t.cid?6:0)+t.pts/10; if(!mg || s>mg.s) mg={cid:t.cid, n:c.mgr.n, s:Math.round(s*10)/10, rk:i+1}; }); out.m=mg?[mg.cid, mg.n, mg.rk]:null;
  /* 구단별 보상 (감독 구단만): 상금 · 선수 사기 +10 · 소식 */
  var clubs={}, add=function(cid, key, amt, txt, pid){ var c=W.clubs[cid]; if(!c || c.ai) return; var o=clubs[cid]||(clubs[cid]={led:{}, pl:{}, msg:[], xp:0}); o.led['aw|'+sn+'|'+key+(pid?'|'+pid:'')]=amt; o.msg.push(txt+' (+'+fmMoney(amt)+')'); if(pid && c.pl[pid]) o.pl[pid]=1; };
  ['p','y','g','a','k'].forEach(function(key){ var x=out[key]; if(x) add(x[1], key, FM_AW_PRIZE[key], FM_AW_KR[key][0]+' — '+fmBase(x[0]).n, x[0]); });
  out.xi.forEach(function(x){ add(x[1], 'xi', FM_AW_PRIZE.xi, '베스트 XI — '+fmBase(x[0]).n, x[0]); });
  if(out.m){ add(out.m[0], 'm', FM_AW_PRIZE.m, '올해의 감독 — '+out.m[1]+' 감독'); var mc=clubs[out.m[0]]; if(mc){ mc.xp+=FM_AW_XP.m; mc.moty=1; } }
  if(out.p && clubs[out.p[1]]) clubs[out.p[1]].xp+=FM_AW_XP.p;
  return {aw:out, clubs:clubs}; }
/* 시즌 넘김 패치에 시상 보상을 얹는다 (구단 패치 p 에 합친다) */
function fmAwardsMerge(AW, cid, p, c, now, sn){ var o=AW&&AW.clubs[cid]; if(!o) return; p.led=Object.assign(p.led||{}, o.led); p.pl=p.pl||{};
  Object.keys(o.pl).forEach(function(pid){ var cur=c.pl[pid]; if(!cur || p.pl[pid]===null) return;      /* v0.44 이번 넘김에 떠나는 선수(계약 만료 · 임대 복귀)는 건드리지 않는다 — 전에는 사기 보상 줄이 떠남(null)을 덮어 선수가 남았다 */ var mor=cur.m==null?70:cur.m; p.pl[pid]=Object.assign(p.pl[pid]||{}, {m:Math.min(100, Math.round(mor+10))}); });
  if(o.xp) p.xp=(p.xp!=null?p.xp:(+c.xp||0))+o.xp; if(o.moty) p.cnt=Object.assign(p.cnt||{}, {moty:fmCnt(c,'moty')+1});
  p.inbox=Object.assign(p.inbox||{}, fmMsg(now+8,'season','시즌 '+sn+' 시상식 — '+o.msg.join(' · '))); }

/* ── 주간 챌린지 ──
   FM 커뮤니티의 세이브 챌린지(유스만 · 노장 군단 · 머니볼 · 한 나라 · 자이언트 킬링 …)를 한 주짜리 목표로. 월요일(한국 시간)마다 쉬움 1 · 어려움 1.
   센 경기: 내가 직접 치른 공식 경기 · 도전 래더 · 원정 투어 (친선전 · 드래프트 제외). 선발 조건은 킥오프 때의 선발 11명으로 본다.
   club.wc = {w:주(월요일 날짜), n0, n1 진행, f0, f1 달성 시각, s 래더 연승} — 달성하면 그때 바로 보상(장부 wc|주|키, 한 번만) */
var FM_WCH={
  youth:{t:'유스 정신', d:'선발에 23세 이하 {n}명 이상을 넣고 승리', goal:3, lv:0, par:{n:5}, from:'FM 커뮤니티 “Academy” 챌린지'},
  cs:{t:'철벽', d:'무실점 승리', goal:3, lv:0, from:'수비 장인들의 단골 목표'},
  goals:{t:'골 폭풍', d:'이긴 경기에서 넣은 골 합계', goal:15, lv:0, from:'공격 축구 챌린지'},
  form:{t:'이번 주 포메이션', d:'{f}로 승리', goal:4, lv:0, from:'전술 실험 챌린지'},
  tour:{t:'원정 정복', d:'원정 투어 한 번에 {n}단계 이상 통과', goal:1, lv:0, par:{n:6}, from:'원정 투어'},
  old:{t:'노장 군단', d:'선발 평균 나이 {n}세 이상으로 승리', goal:3, lv:1, par:{n:29}, from:'FM 커뮤니티 “The Old Generation” 챌린지'},
  money:{t:'머니볼', d:'선발 11명 가치 합계가 우리 구단 최강 11명의 {n}% 이하로 승리', goal:3, lv:1, par:{n:65}, from:'FM 커뮤니티 “Moneyball” 챌린지'},
  nation:{t:'한 나라 축구', d:'선발에 같은 국적 {n}명 이상을 넣고 승리', goal:2, lv:1, par:{n:5}, from:'FM 커뮤니티 “Long Live Britain” 챌린지'},
  giant:{t:'자이언트 킬링', d:'전력이 우리보다 {n} 이상 높은 상대에게 승리', goal:2, lv:1, par:{n:3}, from:'FM 커뮤니티 “Dethrone the King” 챌린지'},
  streak:{t:'래더 연승', d:'도전 래더 연승', goal:4, lv:1, from:'도전 래더'},
  comeback:{t:'역전의 명수', d:'먼저 실점하고 역전승', goal:2, lv:1, from:'명승부 챌린지'}};
var FM_WCH_PRIZE=[[4,30],[8,60]], FM_WCH_KINDS={L:1,C:1,E:1,D:1,T:1};
function fmWcList(W, now){ var wk=fmWeek(now), r=fmRng('wc|'+W.world.seed+'|'+wk), e=Object.keys(FM_WCH).filter(function(k){ return !FM_WCH[k].lv; }), h=Object.keys(FM_WCH).filter(function(k){ return FM_WCH[k].lv; }), fs=Object.keys(FM_FORM), f=fs[r.i(fs.length)];
  return [e[r.i(e.length)], h[r.i(h.length)]].map(function(k,i){ var d=FM_WCH[k], par=Object.assign({f:f}, d.par||{}); return {k:k, i:i, w:wk, t:d.t, d:d.d.replace('{n}',par.n).replace('{f}',par.f), goal:d.goal, par:par, from:d.from, prize:FM_WCH_PRIZE[d.lv][0], xp:FM_WCH_PRIZE[d.lv][1], lv:d.lv}; }); }
function fmWcSt(c, now){ var x=(c&&c.wc)||{}, wk=fmWeek(now); if(x.w!==wk) return {w:wk, n0:0, n1:0, f0:0, f1:0, s:0}; return {w:wk, n0:+x.n0||0, n1:+x.n1||0, f0:+x.f0||0, f1:+x.f1||0, s:+x.s||0}; }
function fmWcEnd(now){ var wk=fmWeek(now); return new Date(wk+'T00:00:00+09:00').getTime()+7*86400000; }
/* 선발 조건 (킥오프 때 선발 11명 · 포메이션) */
function fmWcXI(W, cid, ps, form, now){ var top=fmSquad(W,cid,now).map(function(p){ return fmValue(p); }).sort(function(a,b){ return b-a; }).slice(0,11).reduce(function(s,v){ return s+v; },0), n=ps.length||1, nat={}, mx=0;
  ps.forEach(function(p){ nat[p.nat]=(nat[p.nat]||0)+1; if(nat[p.nat]>mx) mx=nat[p.nat]; });
  return {u23:ps.filter(function(p){ return p.age<=23; }).length, age:ps.reduce(function(s,p){ return s+p.age; },0)/n, val:ps.reduce(function(s,p){ return s+fmValue(p); },0), top:top, nat:mx, form:form}; }
function fmWcCond(ch, X){ var p=ch.par; switch(ch.k){ case 'youth': return X.u23>=p.n; case 'old': return X.age>=p.n; case 'money': return X.val<=X.top*p.n/100; case 'nation': return X.nat>=p.n; case 'form': return X.form===p.f; default: return true; } }
function fmWcCondTxt(ch, X){ var p=ch.par; switch(ch.k){ case 'youth': return '23세 이하 '+X.u23+'/'+p.n+'명'; case 'old': return '평균 나이 '+X.age.toFixed(1)+'/'+p.n+'세'; case 'money': return '가치 '+fmMoney(X.val)+' / 기준 '+fmMoney(X.top*p.n/100); case 'nation': return '같은 국적 '+X.nat+'/'+p.n+'명'; case 'form': return '포메이션 '+(String(X.form).indexOf('C:')===0?String(X.form).slice(2)+' (직접)':X.form)+(X.form===p.f?'':' (필요: '+p.f+')'); default: return ''; } }
/* 경기 하나 → 진행 패치 (내가 치른 경기만). M = 끝난 경기, mi = 내 쪽, ext = {tourSt: 이번 원정 단계(통과했으면 단계 수)} */
function fmWcMatch(W, me, M, mi, kind, now, ext){ if(!FM_WCH_KINDS[kind] || !M || !M.done) return null; var c=W.clubs[me]; if(!c || c.ai) return null; var L=fmWcList(W,now), st=fmWcSt(c,now), S=M.T[mi], O=M.T[1-mi], won=M.win===mi, my=M.score[mi], op=M.score[1-mi];
  var X=fmWcXI(W, me, (S.xi0||[]).map(function(x){ return x.p; }), S.form0||S.tac.form, now), out={wc:{w:st.w, n0:st.n0, n1:st.n1, f0:st.f0, f1:st.f1, s:st.s}}, done=[], xp=0, led={}, changed=false;
  if(kind==='D'){ out.wc.s=won?st.s+1:0; if(out.wc.s!==st.s) changed=true; }
  L.forEach(function(ch){ var key='n'+ch.i, fk='f'+ch.i, cur=st[key], inc=0; if(st[fk]) return;
    switch(ch.k){ case 'youth': case 'old': case 'money': case 'nation': case 'form': if(won && fmWcCond(ch,X)) inc=1; break;
      case 'cs': if(won && op===0) inc=1; break; case 'goals': if(won) inc=my; break;
      case 'tour': if(kind==='T' && ext && ext.tourSt>=ch.par.n && ext.tourSt>cur) { out.wc[key]=1; changed=true; } break;
      case 'giant': if(won){ var so=fmStrength(W, O.cid, now), sm=fmStrength(W, me, now); if(so-sm>=ch.par.n) inc=1; } break;
      case 'streak': if(kind==='D'){ var nv=Math.max(cur, out.wc.s); if(nv!==cur){ out.wc[key]=nv; changed=true; } } break;
      case 'comeback': if(won){ var run=0, low=0; (M.sc||[]).forEach(function(s){ run+=(s[1]===mi?1:-1); if(run<low) low=run; }); if(low<0) inc=1; } break; }
    if(inc){ out.wc[key]=Math.min(ch.goal, cur+inc); changed=true; }
    if((out.wc[key]||0)>=ch.goal && !st[fk]){ out.wc[fk]=now; led['wc|'+ch.w+'|'+ch.k]=ch.prize; xp+=ch.xp; done.push(ch); } });
  if(!changed) return null; var p=out; if(done.length){ p.led=led; p.cnt={wc:fmCnt(c,'wc')+done.length}; p.inbox=fmMsg(now+3,'season','주간 챌린지 달성 — '+done.map(function(ch){ return '「'+ch.t+'」 '+fmMoney(ch.prize); }).join(' · ')+' · 경험치 +'+xp); }
  return {patch:p, xp:xp, done:done}; }
/* 이번 주 달성한 감독 (먼저 한 순서) */
function fmWcBoard(W, now){ var wk=fmWeek(now), out=[]; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || !c.wc || c.wc.w!==wk) return; [0,1].forEach(function(i){ var f=+c.wc['f'+i]||0; if(f) out.push({cid:cid, i:i, t:f}); }); }); return out.sort(function(a,b){ return a.t-b.t; }); }

/* ── 데드라인 데이 · 이적시장 결산 ── */
/* 이번(또는 방금 끝난) 이적시장 기간 [시작, 끝] */
function fmWinRange(W, i){ var w=W.world, dm=86400000*(w.set.days||21)/21, s=w.sAt||0; return [s+FM_WIN[i][0]*dm, s+FM_WIN[i][1]*dm]; }
function fmWinDeals(W, t0, t1){ var lg=(W.market&&W.market.log)||{}, out=[]; for(var k in lg){ var x=lg[k]; if(x && !x.ai && x.t>=t0 && x.t<=t1) out.push(x); } return out.sort(function(a,b){ return b.t-a.t; }); }
/* 막 끝난 이적시장 (끝난 뒤 하루 동안): {i, nm, deals, n, sum, top, spend:[[구단, 쓴 돈]]} */
function fmWinRecap(W, now){ for(var i=0;i<FM_WIN.length;i++){ var R=fmWinRange(W,i); if(now>=R[1] && now-R[1]<86400000){ var D=fmWinDeals(W,R[0],R[1]), sp={}; D.forEach(function(x){ if(x.to && x.amt) sp[x.to]=(sp[x.to]||0)+x.amt; });
      var top=D.filter(function(x){ return x.amt; }).sort(function(a,b){ return b.amt-a.amt; })[0]||null; return {i:i, nm:FM_WIN_KR[i], deals:D, n:D.length, sum:Math.round(D.reduce(function(s,x){ return s+(x.amt||0); },0)*10)/10, top:top, spend:Object.keys(sp).filter(function(c){ return W.clubs[c] && !W.clubs[c].ai; }).map(function(c){ return [c, Math.round(sp[c]*10)/10]; }).sort(function(a,b){ return b[1]-a[1]; })}; } } return null; }
/* 업적 */
if(typeof FM_ACH!=='undefined' && !FM_ACH.some(function(a){ return a[0]==='moty'; })){ FM_ACH.push(['moty','올해의 감독','시즌 시상식 올해의 감독',function(c){ return fmCnt(c,'moty')>=1; },80,10]); FM_ACH.push(['wc1','챌린저','주간 챌린지 첫 달성',function(c){ return fmCnt(c,'wc')>=1; },20,2]); FM_ACH.push(['wc10','챌린지 마스터','주간 챌린지 10번 달성',function(c){ return fmCnt(c,'wc')>=10; },100,10]); }

/* ───────── v0.12 큰 업데이트 (로직) ─────────
   1 역할 추천 · 2 자유계약 노화(core.js) · 노장 요구 조건 · 3 급여 상한 · 5 성격 · 출전 시간 · 약속 · 6 유망주 임대 보내기 · 7 계약 협상(역할 약속 · 계약금)
   8 스태프 · 9 경기 감각(core.js) · 부상 종류 · 재부상 · 10 슈퍼컵 · 11 라이벌 · 더비 · 12 주간 리그 신문 · 14 체크리스트 · 15 스쿼드 플래너
   + 경기 전 예상 승률 · 경기 결과 해설(홀짝 같다는 의견) · 부상 복귀 안내.  모든 판정은 시드 고정 → 어느 기기가 계산해도 같다 */

/* ── 공통 ── */
function fm12Day(W){ return 86400000*((W.world.set&&W.world.set.days)||21)/21; }
function fm12Ofc(kind){ return kind==='L'||kind==='C'||kind==='E'; }
function fm12Msg(t, k, x, key){ if(typeof fmJosa==='function') x=fmJosa(x); var o={}; o['m'+(key||t.toString(36)+Math.floor(Math.random()*1e4).toString(36))]={t:t,k:k,x:x}; return o; }
function fm12Fmt(t){ var x=new Date(t+9*3600000), wd='일월화수목금토'.charAt(x.getUTCDay()); return (x.getUTCMonth()+1)+'/'+x.getUTCDate()+'('+wd+') '+('0'+x.getUTCHours()).slice(-2)+':'+('0'+x.getUTCMinutes()).slice(-2); }
function fm12Left(ms){ if(ms<=0) return '곧'; var h=Math.floor(ms/3600000), m=Math.floor(ms%3600000/60000), d=Math.floor(h/24); return d?d+'일 '+(h%24)+'시간':(h?h+'시간 '+m+'분':m+'분'); }

/* ── 2. 자유계약 노장의 요구 조건: 이적료는 싸지만 급여는 많이, 계약은 짧게 ── */
function fmFreeTerms(p){ var age=p.age||0, mul=age>=FM_VET?Math.min(1.9, 1+0.15*(age-FM_VET+1)):1; return {w:fmR2(Math.max(.01, fmWage(p)*mul)), ct:age>=FM_VET+2?1:(age>=FM_VET?2:3), mul:mul}; }

/* ── 3. 급여 상한 (이사회): 기본 + 경기장 단계 + 지난 시즌 순위. 넘으면 급여가 늘어나는 영입 · 재계약이 막힌다 ── */
function fmWageNow(W, cid, now){ var s=0; fmSquad(W,cid,now).forEach(function(p){ s+=p.w||0; }); return fmR2(s+fmStaffWage(W.clubs[cid])+fmLoShare(W,cid,now)); }
/* v0.53 임대 보낸 선수의 급여 분담: 23세 이하(FM_LO_AGE)는 0, 24세 이상은 급여의 FM_LO_PAY(절반)를 우리 구단이 계속 낸다 — 경기 급여 · 급여 상한에 함께 센다 */
function fmLoPay(p){ return (p && p.age>FM_LO_AGE)?fmR2((p.w||0)*FM_LO_PAY):0; }
function fmLoShare(W, cid, now){ var c=W.clubs[cid], s=0; if(!c || c.ai) return 0; fmLoOut(W,cid).concat(typeof fmFlOut==='function'?fmFlOut(W,cid):[]).forEach(function(x){ s+=fmLoPay(fmPlayer(x.id, x.d, now, W.world.sn)); }); return fmR2(s); }
var FM_WC_RK=[[4,.5],[8,.8],[99,1.1]], FM_WC_PAD=1;      /* 지난 시즌 순위 보정 [몇 위까지, 억] — v0.54: 순위가 낮을수록 여유가 크다(1~4위 +0.5억 · 5~8위 +0.8억 · 9위부터 +1.1억) — 선두에게 여유를 더 주던 것을 뒤집었다. (v0.26 ~ 0.53: 1~5위 +1억 · 6~10위 +0.7억 · 11~15위 +0.5억) 시즌 처음 급여보다 FM_WC_PAD 는 늘 여유 */
function fmWcRank(rk){ if(!(rk>=0)) return 0; for(var i=0;i<FM_WC_RK.length;i++) if(rk<FM_WC_RK[i][0]) return FM_WC_RK[i][1]; return 0; }      /* rk: 지난 시즌 순위(0부터) */
function fmWcRankTxt(){ var a=0; return '지난 시즌 '+FM_WC_RK.map(function(x){ var t=(x[0]>=90?(a+1)+'위부터':(a+1)+'~'+x[0]+'위')+' +'+fmMoney(x[1]); a=x[0]; return t; }).join(' · '); }
/* fmWageCap0: 이사회가 정한 몫(옮긴 예산 제외) · fmWageCap: 거기에 감독이 이적 예산을 옮겨 올린 몫(v0.40 fmWxCap)을 더한 실제 상한.
   시즌 처음 급여 여유(wcl.base + 1억)는 그때 옮겨 둔 몫(wcl.x)을 빼고 센다 — 옮긴 돈을 되돌리고도 그 돈으로 늘린 급여를 그대로 두는 일을 막는다 */
function fmWageCap0(W, cid){ var c=W.clubs[cid]; if(!c || c.ai || !(FMR.wc_b>0)) return 0; var b=FMR.wc_b+fmR1(FMR.wc_st*fmFacE(c,'st')), h=W.world.hist&&W.world.hist['s'+(W.world.sn-1)], rk=h&&h.table?fmHistRk(h,cid):-1;
  b+=fmWcRank(rk); var L=c.wcl; if(L && L.sn===W.world.sn && L.base>0) b=Math.max(b, L.base-(+L.x||0)+FM_WC_PAD); return fmR2(b); }      /* 시즌 처음 급여보다 1억은 늘 여유 (wcl: 목표와 함께 시즌 처음에 고정) */
function fmWageCap(W, cid){ var b=fmWageCap0(W, cid); return b?fmR2(b+fmWxCap(W.clubs[cid])):0; }
function fmWageErr(W, cid, add, now, drop){ var cap=fmWageCap(W,cid); if(!cap || !(add>0)) return ''; var cur=fmWageNow(W,cid,now)-(drop||0), nw=fmR2(cur+add); if(nw<=cap+1e-9) return ''; var c=W.clubs[cid], wx=fmWxAmt(c);
  return '급여 예산을 넘습니다 — 지금 경기당 '+fmPay2(cur)+', 이 계약 뒤 '+fmPay2(nw)+' ('+(wx?'상한 ':'이사회 상한 ')+fmPay2(cap)+')'+((+FMR.wx_u>0 && wx<fmWxMaxAmt()-1e-6)?' · 구단 › 재정에서 이적 예산을 급여 예산으로 옮기면 상한이 오릅니다':''); }
/* ── v0.40 이적 예산 ↔ 급여 예산: 감독이 이적 예산을 급여 예산으로 옮겨 상한을 올리고, 예산이 더 필요하면 되돌린다 ──
   · 값: 이적 예산 FMR.wx_u(10)억마다 경기당 급여 상한 +FM_WX_PER(0.1)억. 올릴 수 있는 최대는 FMR.wx_max(3)억 = 300억.
   · 옮긴 돈은 쓰이지 않고 묶여 있다(이적 예산에서 빠진다 — 장부 'wx|시각' 줄). 되돌리면 그 돈이 그대로 돌아온다. 급여는 전처럼 이적 예산에서 나간다.
   · 되돌리기는 옮긴 만큼만, 그리고 지금 급여(+ 내가 최고 입찰자인 경매 선수의 급여)가 낮아진 상한 안에 들어올 때만.
   · 시즌이 바뀌어도 그대로 유지된다(자동으로 돌아오지 않는다 — fmWageCap0 설명 참고).
   · 급여를 내고 예산이 마이너스가 되면 강제 판매보다 먼저 이 돈을 필요한 만큼 자동으로 되돌린다(v28.js 파산) · 감독이 떠나면(승인 해제) 모두 되돌린다.
   club.wx={amt:옮긴 합계(억), t:마지막으로 바꾼 때} */
var FM_WX_PER=0.1;
function fmWxAmt(c){ var a=c&&c.wx?+c.wx.amt:0; return a>0?fmR1(a):0; }
function fmWxMaxAmt(){ var u=+FMR.wx_u||0; return u>0?fmR1(Math.round((+FMR.wx_max||0)/FM_WX_PER)*u):0; }      /* 옮길 수 있는 최대 금액 */
function fmWxCapOf(amt){ var u=+FMR.wx_u||0; if(!(u>0) || !(amt>0)) return 0; return fmR2(Math.min(+FMR.wx_max||0, Math.floor(amt/u+1e-6)*FM_WX_PER)); }      /* 그 금액이 올려 주는 상한(경기당) */
function fmWxCap(c){ return fmWxCapOf(fmWxAmt(c)); }
/* 내가 최고 입찰자인 경매 선수들이 오면 늘어날 급여 — 되돌릴 때 함께 센다(낙찰되면 상한을 넘는 일이 없게) */
function fmWxPend(W, me, now){ var s=0, own=fmOwner(W); fmAuctions(W,true).forEach(function(a){ if(!a.top || a.top.cid!==me || own[a.pid]===me) return; var o=own[a.pid], d=o?W.clubs[o].pl[a.pid]:null, p=fmPlayer(a.pid, d, now, W.world.sn); if(p) s+=o?fmWage(p):fmFreeTerms(p).w; }); return fmR2(s); }
/* 되돌릴 수 있는 가장 낮은 금액(= 지금 급여를 지키려면 묶어 둬야 하는 돈) */
function fmWxNeed(W, me, now){ var c=W.clubs[me], cur=fmWxAmt(c), u=+FMR.wx_u||0, cap0=fmWageCap0(W, me); if(!cur || !cap0) return 0; var over=fmR2(fmWageNow(W,me,now)+fmWxPend(W,me,now)-cap0); if(over<=1e-9) return 0; if(!(u>0)) return cur;
  return Math.min(cur, fmR1(Math.ceil(over/FM_WX_PER-1e-6)*u)); }
/* amt > 0: 이적 예산 → 급여 예산 · amt < 0: 급여 예산 → 이적 예산 */
function fmWxMove(W, me, amt, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; if(amt>0 && !(FMR.wc_b>0)) return {err:'이 리그는 급여 상한이 꺼져 있습니다'};      /* 상한이 꺼진 리그에서도 이미 옮겨 둔 돈은 되돌릴 수 있다 */
  var u=+FMR.wx_u||0, cur=fmWxAmt(c), grid=function(v){ return u>0 && Math.abs(v/u-Math.round(v/u))<1e-6; }; amt=fmR1(+amt||0); if(!amt) return {err:'옮길 금액을 고르세요'};
  if(amt>0){ if(!(u>0)) return {err:'이 리그는 이적 예산을 급여 예산으로 옮기는 기능이 꺼져 있습니다'}; if(!grid(amt)) return {err:fmMoney(u)+' 단위로 옮길 수 있습니다'};
    var mx=fmWxMaxAmt(); if(cur+amt>mx+1e-6) return {err:'급여 예산으로는 '+fmMoney(mx)+'(상한 +'+fmPay(+FMR.wx_max||0)+')까지 옮길 수 있습니다 — 지금 '+fmMoney(cur)};
    var free=fmR1(fmBudget(c)-fmCommitted(W,me)); if(free<amt-1e-9) return {err:'이적 예산이 부족합니다 — 쓸 수 있는 예산 '+fmMoney(Math.max(0,free))}; }
  else { var back=-amt; if(!cur) return {err:'급여 예산으로 옮긴 돈이 없습니다'}; if(back>cur+1e-6) return {err:'급여 예산으로 옮긴 돈은 '+fmMoney(cur)+'입니다 — 옮긴 만큼만 되돌릴 수 있습니다'}; if(!grid(back) && Math.abs(back-cur)>1e-6) return {err:fmMoney(u||cur)+' 단위로(또는 전부) 되돌릴 수 있습니다'};
    var need=fmWxNeed(W, me, now); if(cur-back<need-1e-6){ var pend=fmWxPend(W, me, now), wn=fmWageNow(W, me, now), capA=fmR2(fmWageCap0(W,me)+fmWxCapOf(cur-back));
      return {err:'지금 경기당 급여 '+fmPay2(wn)+(pend>0?'(+ 입찰 중인 선수 '+fmPay2(pend)+')':'')+'이 되돌린 뒤의 상한 '+fmPay2(capA)+'을 넘습니다 — '+(cur-need>1e-6?fmMoney(fmR1(cur-need))+'까지 되돌릴 수 있습니다':'급여를 줄인 뒤에 되돌릴 수 있습니다')}; } }
  var nw=fmR1(cur+amt), p={wx:{amt:nw, t:now}, led:{}}; p.led['wx|'+now]=-amt; var c0=fmWageCap0(W,me); return {patches:[{coll:'fm_club', id:me, patch:p}], amt:nw, cap:c0?fmR2(c0+fmWxCapOf(nw)):0, moved:amt}; }
/* 묶어 둔 돈을 모두 풀어 주는 패치 조각 (감독이 떠날 때 · 새 감독이 올 때) — 없으면 null */
function fmWxFree(c, now, tag){ var cur=fmWxAmt(c); if(!cur) return (c&&c.wx)?{wx:null, led:{}}:null; var led={}; led['wx|'+now+'|'+(tag||'x')]=cur; return {wx:null, led:led}; }
/* ── v0.13 선수의 구단 선택: 스타(능력 86 이상) · 월드클래스(89 이상)는 조건을 갖춘 구단에만 간다 ──
   조건 세 가지 — ① 챔피언스리그: 이번 시즌 챔스에 나가는 구단(챔스가 없는 시즌은 따지지 않음)
                 ② 상위권: 지난 시즌 리그 순위가(0.14.2부터 지금 순위는 보지 않음) 월드클래스는 상위 25%, 스타는 상위 50% 안 · 또는 지난 시즌 리그 · 컵 · 챔스 우승
                 ③ 주전 자리: 우리 팀 그 자리(주 포지션)에 이 선수보다 능력이 높은 선수가 주전 수(GK·풀백·DM·AM·윙·ST 1, CB·CM 2)보다 적음
   월드클래스는 셋 다 · 스타는 둘 이상. 33세 이상은 ③만(뛸 곳을 찾는 노장) · 21세 이하는 ③이 꼭 있어야 함.
   감독 구단이 데려올 때만(입찰 · 바이아웃 · 임대 · 구해요 · 트레이드). 이미 우리 팀 선수 · AI 구단은 그대로. */
var FM_JOIN=[[89,'월드클래스',.25,3],[86,'스타',.5,2]], FM_JOIN_VET=FM_VET, FM_JOIN_YTH=21, FM_JOIN_RKN=5;
function fmJoinTier(p){ if(!p) return null; for(var i=0;i<FM_JOIN.length;i++) if(p.ca>=FM_JOIN[i][0]) return FM_JOIN[i]; return null; }
function fmJoinSt(pos){ return Math.max(1, Math.round((FM_NEED[pos]||2)/2)); }
function fmJoin(W, cid, pid, now, o){ o=o||{}; var c=W.clubs[cid]; if(!c || c.ai || c.virt) return null; var own=fmOwner(W)[pid]; if(own===cid) return null; var d=own&&W.clubs[own]?W.clubs[own].pl[pid]:null, p=fmPlayer(pid, d, now, W.world.sn), T=fmJoinTier(p); if(!T) return {tier:'', ok:true, checks:[]};
  var w=W.world, lg=fmLg(W), N=Math.max(1, Math.ceil(lg.length*T[2])), h=w.hist&&w.hist['s'+(w.sn-1)], out=o.out||[];
  /* v0.14.2: ① · ② 는 지난 시즌 기준 — 시즌 중 순위가 오르내려도 바뀌지 않는다(챔스 출전권도 지난 시즌 성적으로 시즌 시작 때 정해짐) */
  var clOn=fmCLOn(W), inCL=clOn && fmCLClubs(W).indexOf(cid)>=0, a={k:'cl', t:'챔피언스리그 출전', ok:clOn?inCL:true, txt:clOn?(inCL?'지난 시즌 성적으로 이번 시즌 챔피언스리그에 나갑니다':'지난 시즌 성적으로는 이번 시즌 챔피언스리그에 나가지 못합니다'):'이번 시즌은 챔피언스리그가 없어 따지지 않습니다'};
  var lrk=h&&h.table?fmHistRk(h,cid):-1, tro=!!(h&&(fmHistChamp(h,cid)||h.cup===cid||h.cl===cid));
  var b={k:'rk', t:'지난 시즌 상위권 ('+N+'위 이내)', ok:(lrk>=0 && lrk<N) || tro, txt:[lrk>=0?'지난 시즌 '+(lrk+1)+'위':(h?'지난 시즌 순위 없음 (시즌 도중 합류)':'첫 시즌이라 지난 시즌 기록이 없습니다'), tro?'지난 시즌 우승 트로피':''].filter(Boolean).join(' · ')+(lrk>=N && !tro?' — 이번 시즌 성적은 다음 시즌부터 반영':'')};
  var st=fmJoinSt(p.pos[0]), bt=fmSquad(W,cid,now).filter(function(x){ return x.id!==pid && x.pos[0]===p.pos[0] && x.ca>p.ca && out.indexOf(x.id)<0 && !(x.d&&x.d.lo); });
  var cc={k:'xi', t:'주전 자리 ('+p.pos[0]+')', ok:bt.length<st, txt:bt.length?('그 자리에 더 나은 선수 '+bt.length+'명 ('+bt.slice(0,2).map(function(x){ return x.n; }).join(', ')+') · 주전 '+st+'자리'):'우리 팀 그 자리에서 주전으로 뜁니다'};
  var clIn=clOn && inCL; if(clIn){ [b,cc].forEach(function(x){ if(!x.ok){ x.ok=true; x.auto=1; x.txt='챔피언스리그 출전 구단이라 자동 충족 — '+x.txt; } }); }      /* v0.15: 챔스에 나가는 구단이면 나머지 조건은 자동 충족 */
  var vet=p.age>=FM_JOIN_VET, yth=p.age<=FM_JOIN_YTH, n=[a,b,cc].filter(function(x){ return x.ok; }).length, ok, rule;
  if(clIn){ ok=true; rule='챔피언스리그에 나가는 구단에는 다른 조건 없이 갑니다'; }
  else if(vet){ ok=cc.ok; rule=FM_JOIN_VET+'세 이상 노장 — 주전 자리만 있으면 갑니다'; }
  else { ok=n>=T[3] && (!yth || cc.ok); rule=(T[3]>=3?'세 조건을 모두 갖춘 구단에만 갑니다':'세 조건 중 두 가지 이상 갖춘 구단에 갑니다')+(yth && T[3]<3?' (21세 이하는 주전 자리가 꼭 필요)':''); }
  return {tier:T[1], min:T[0], N:N, need:vet?1:T[3], vet:vet, yth:yth, checks:[a,b,cc], ok:ok, rule:rule, n:n, name:p.n}; }
/* ── v0.13.2 데려온 뒤: 스타 · 월드클래스의 구단 만족도 (선수 독점 막기) ──
   시즌이 바뀔 때 감독 구단마다 한 번, 33세 미만 스타 · 월드클래스(임대해 온 선수 빼고)를 본다.
   구단 수준 = ① 새 시즌 챔피언스리그 출전(챔스 없는 시즌은 통과) ② 지난 시즌 리그 상위권(월드클래스 25% · 스타 50%) 또는 우승 트로피.
   월드클래스는 ①② 둘 다, 스타는 하나 이상이면 만족. 못 갖추면 — 1시즌: 실망(사기 −15) · 2시즌 연속: 이적 요청 + 재계약 거부(사기 −10, AI 구단 제안 잦아짐).
   다시 갖추면 풀림(사기 +8). 말로 설득할 수 없고 이적 허락만 가능. 시즌이 끝나기 하루 안에 구단을 새로 맡은 감독은 그 시즌 판정을 건너뜀. */
var FM_AMB_MOR=[15,10], FM_AMB_UP=8;
function fmAmbCheck(W, cid, p){ var T=fmJoinTier(p); if(!T || p.age>=FM_JOIN_VET) return null; var w=W.world, h=w.hist&&w.hist['s'+(w.sn-1)]; if(!h) return null;
  var N=Math.max(1, Math.ceil(fmLg(W).length*T[2])), clOn=fmCLOn(W), a=clOn?fmCLClubs(W).indexOf(cid)>=0:true, rk=h.table?fmHistRk(h,cid):-1, tro=!!(fmHistChamp(h,cid)||h.cup===cid||h.cl===cid), b=(rk>=0 && rk<N) || tro;
  return {tier:T[1], all:T[3]>=3, ok:(clOn && a) || (T[3]>=3?(a&&b):(a||b)), cl:a, clOn:clOn, rk:rk, N:N, top:b, tro:tro}; }      /* v0.15: 챔스에 나가면 만족 */
function fmAmbTxt(A){ return (A.clOn?'챔스 '+(A.cl?'✓':'✗'):'챔스 없음')+' · 상위권 '+(A.top?'✓':'✗')+' (지난 시즌 '+(A.rk>=0?(A.rk+1)+'위':'순위 없음')+', 기준 '+A.N+'위'+(A.tro?' · 우승':'')+')'; }
function fmAmbTick(W, now){ var w=W.world; if(!w || !(w.sn>1) || !w.hist || !w.hist['s'+(w.sn-1)]) return []; var out=[], sn=w.sn;
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || !c.mgr || c.ambS===sn) return; var patch={ambS:sn}, pl={}, ib={}, n=0, fresh=+c.mgr.at>(+w.sAt||0)-86400000;
    if(!fresh) fmSquad(W, cid, now).forEach(function(p){ var d=p.d; if(d.loan || d.lo) return; var A=fmAmbCheck(W, cid, p), k=String(sn)+p.id;
      if(!A || A.ok){ if(d.amb>0){ var np={amb:0}; if(d.ambR){ np.ambR=0; np.req=0; np.cp=null; np.pt=0; } if(A){ np.m=Math.min(100, p.mor+FM_AMB_UP); ib['mau'+k]={t:now, k:'squad', x:p.n+'('+A.tier+') 선수가 구단 수준에 다시 만족합니다 — '+fmAmbTxt(A)+' · 사기 +'+FM_AMB_UP}; } pl[p.id]=np; n++; } return; }
      var am=(d.amb||0)+1, np2={amb:am}; if(am>=2){ np2.ambR=1; np2.req=1; np2.m=Math.max(15, p.mor-FM_AMB_MOR[1]); ib['mar'+k]={t:now, k:'squad', x:p.n+'('+A.tier+') 선수가 이적을 요청했습니다 — 구단 수준 '+am+'시즌 연속 미달: '+fmAmbTxt(A)+'. 재계약을 거부하고 AI 구단 제안이 자주 들어옵니다'}; }
      else { np2.m=Math.max(15, p.mor-FM_AMB_MOR[0]); ib['mad'+k]={t:now, k:'squad', x:p.n+'('+A.tier+') 선수가 구단 수준에 실망했습니다 — '+fmAmbTxt(A)+' · 사기 −'+FM_AMB_MOR[0]+'. 이번 시즌 끝에도 못 갖추면 이적을 요청합니다'}; }
      pl[p.id]=np2; n++; });
    if(n){ patch.pl=pl; patch.inbox=ib; } out.push({coll:'fm_club', id:cid, patch:patch}); });
  return out; }
function fmJoinErr(W, cid, pid, now, o){ var J=fmJoin(W, cid, pid, now, o); if(!J || J.ok) return ''; var miss=(J.vet?[J.checks[2]]:J.checks).filter(function(x){ return !x.ok; }).map(function(x){ return x.t; });
  return J.name+'('+J.tier+') 선수가 이 구단에 오지 않습니다 — '+J.rule+'. 부족한 조건: '+miss.join(' · '); }
function fmWageGate(W, me, pid, now){ var je=fmJoinErr(W, me, pid, now); if(je) return je; var o=fmOwner(W)[pid], d=o?W.clubs[o].pl[pid]:null, p=fmPlayer(pid, d, now, W.world.sn); if(!p) return ''; return fmWageErr(W, me, o?fmWage(p):fmFreeTerms(p).w, now); }

/* ── 5 · 7. 계약 지위(출전 약속) · 성격 ── */
/* v0.42 계약 지위 — FM 의 「출전 시간 약속」처럼 다섯 가지: 핵심 · 주전 · 로테이션 · 백업 · 유망주.
   [이름, 급여 요구 배수, 처음부터 연속으로 못 뛰면 불만이 되는 공식 경기 수(안내용), 못 뛴 공식 경기마다 쌓이는 불만, 뛴 경기마다 풀리는 불만, 단계(작을수록 높은 지위), 기대 출전]
   쌓이는 값 ÷ (쌓이는 값 + 풀리는 값) = 그만큼은 뛰어야 불만이 늘지 않는 비율 — 핵심 75% · 주전 67% · 로테이션 40% · 백업 20% · 유망주 25%.
   지위는 급여를 깎는 수단이 아니다(핵심만 +6%): 선수가 바라는 것보다 낮은 지위는 급여 그대로에 계약금을 크게 얹어야 받는다(FM_SR_COMP · ct.js) */
var FM_SR={core:['핵심',1.06,2,50,17,0,'4경기 중 3경기'], key:['주전',1,3,38,19,1,'3경기 중 2경기'], rot:['로테이션',1,5,22,33,2,'5경기 중 2경기'], back:['백업',1,9,12,48,3,'5경기 중 1경기'], yth:['유망주',1,7,15,45,3,'4경기 중 1경기']};
var FM_SR_KEYS=['core','key','rot','back','yth'], FM_SR_CUT=[2,12,17], FM_SR_CORE=2, FM_YTH_AGE=23;      /* 팀 내 능력 1~2위는 핵심 · 3~12위 주전 · 13~17위 로테이션 · 그 아래 백업을 바란다. 핵심 지위는 구단에 2명까지 · 유망주는 23세 이하 */
var FM_UG={T:100, T2:70, T3:140, pat:15, sub:.5, trn:{1:.25, 2:.4, 4:.6}, cap:60};      /* cap(v0.54): 이적 요청선(불만선 + T3)보다 cap 위에서 더 쌓이지 않는다 — 전에는 끝없이 쌓여 1000% 를 넘기도 했고, 그러면 뛰게 해도 풀리지 않았다 */      /* 출전 불만: 100 에서 불만(성격의 인내 1마다 ±15) · +70 갈등(재계약 거부) · +140 이적 요청 · 30분 미만 교체 출전은 절반만 쌓임 · 훈련 한 번이 못 뛴 한 경기를 덜어 주는 비율(1 · 2 · 4시간) */
var FM_PERS=[['pro','프로페셔널','묵묵히 기다리고 기복이 적다',{pat:2, mor:.8}],['amb','야망가','더 뛰고 싶어 하고 이기면 크게 기뻐한다. 재계약에서 바라는 급여를 먼저 말하지 않는다',{pat:-1, win:2}],['loy','충성파','구단을 믿고 오래 기다린다. 재계약에서 10~20% 덜 요구한다',{pat:3}],['tmp','다혈질','기분이 크게 오르내린다. 재계약 제안이 크게 낮으면 자리를 박찬다',{pat:-1, mor:1.4}],['cal','침착','어떤 결과에도 흔들리지 않는다',{mor:.7}],['bal','무난','특별한 기질이 없다',{}]];
function fmPers(id){ var h=fmHash('pers|'+id)%100; return FM_PERS[h<14?0:h<28?1:h<40?2:h<52?3:h<64?4:5]; }
/* 선수가 바라는 지위 — 포지션이 아니라 팀 전체 능력 순위로 본다(AM · CM 을 함께 보는 선수를 CM 으로 써도 「그 자리에 혼자라 주전급」이 되지 않는다).
   골키퍼는 한 명만 뛰므로 따로: 가장 나은 골키퍼는 순위대로(적어도 주전), 둘째는 로테이션, 그 뒤는 백업. 23세 이하가 12위 밖이면 유망주.
   핵심 자리(2명)가 다른 선수의 계약으로 이미 찼으면 1~2위도 주전을 바란다 */
function fmSrBoard(W, cid, now){ var sq=fmSquad(W,cid,now).sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }), gk=sq.filter(function(x){ return x.pos[0]==='GK'; }), g1=gk[0]?gk[0].id:'', o={}, ec=0, n=0;
  sq.forEach(function(x){ if(x.d.sr==='core') ec++; });
  sq.forEach(function(x){ if(x.pos[0]==='GK' && x.id!==g1) return; var i=n++, w=i<FM_SR_CUT[0]?'core':(i<FM_SR_CUT[1]?'key':(i<FM_SR_CUT[2]?'rot':'back')); if(w==='core' && ec-(x.d.sr==='core'?1:0)>=FM_SR_CORE) w='key'; if(x.id===g1 && FM_SR[w][5]>1) w='key'; o[x.id]={i:i, want:w}; });
  gk.forEach(function(x,j){ if(j) o[x.id]={i:-1, gk:j+1, want:j===1?'rot':'back'}; });
  sq.forEach(function(x){ var w=o[x.id]; if(x.age<=FM_YTH_AGE && FM_SR[w.want][5]>=2) w.want='yth'; }); return o; }
function fmSrWant(W, cid, p, now, B){ var b=(B||fmSrBoard(W,cid,now))[p.id]; return b?b.want:(p.age<=FM_YTH_AGE?'yth':'rot'); }
/* 지금 지위: 계약에서 정한 것, 없으면 바라는 지위. 유망주 지위는 24세가 되면 끝난다 */
function fmSrOf(W, cid, p, now, B){ var k=p.d&&p.d.sr; return (FM_SR[k] && !(k==='yth' && p.age>FM_YTH_AGE))?k:fmSrWant(W, cid, p, now, B); }
function fmSrCoreN(W, cid, now, except){ var B=fmSrBoard(W,cid,now), n=0; fmSquad(W,cid,now).forEach(function(x){ if(x.id!==except && fmSrOf(W,cid,x,now,B)==='core') n++; }); return n; }
/* 줄 수 있는 지위인가 — 유망주는 23세 이하, 핵심은 2명까지. (선수가 받아들이는지는 협상에서: 바라는 것보다 낮으면 계약금으로 보상) */
function fmSrOk(W, cid, p, sr, now){ if(!FM_SR[sr] || (sr==='yth' && p.age>FM_YTH_AGE)) return false; return sr!=='core' || fmSrCoreN(W,cid,now,p.id)<FM_SR_CORE; }
/* 출전 불만 게이지 */
function fmUgT(p){ return FM_UG.T+FM_UG.pat*(fmPers(p.id)[3].pat||0); }      /* 이 선수의 불만선 */
function fmUgStage(ug, T){ return ug>=T+FM_UG.T3?3:(ug>=T+FM_UG.T2?2:(ug>=T?1:0)); }      /* 0 만족 · 1 불만 · 2 갈등(재계약 거부) · 3 이적 요청 */
/* 지금 값. 0.42 전 기록(ug 없음)은 연속으로 못 뛴 경기 수에서 옮긴다 — 이미 불만 · 이적 요청이던 선수는 그 단계에서, 아니던 선수는 불만선 바로 아래까지만 */
function fmUgOf(W, cid, p, now, B){ var d=p.d||{}; if(d.ug!=null) return Math.max(0, +d.ug||0); var T=fmUgT(p), v=(d.pt||0)*FM_SR[fmSrOf(W,cid,p,now,B)][3]; return d.req?Math.max(v, T+FM_UG.T3):(d.cp?fmClamp(v, T, T+FM_UG.T3-1):Math.min(v, T-1)); }
/* 화면용: 단계 · 다음 단계까지 더 못 뛰어도 되는 공식 경기 수 */
function fmUgInfo(W, cid, p, now, B){ var d=p.d||{}, sr=fmSrOf(W,cid,p,now,B), S=FM_SR[sr], T=fmUgT(p), ug=fmUgOf(W,cid,p,now,B), st=d.req?3:Math.max(Math.min(2, fmUgStage(ug,T)), d.cp?(d.cp[1]>=2?2:1):0), nx=st>=2?T+FM_UG.T3:(st===1?T+FM_UG.T2:T);
  return {sr:sr, ug:ug, T:T, st:st, left:Math.max(1, Math.ceil((nx-ug)/S[3])), pct:Math.round(ug/T*100), add:S[3], cut:S[4]}; }
/* 훈련으로 달래기: 훈련을 받으면(받기) 못 뛴 한 경기의 일부를 덜어 준다 — 공식 경기 한 번 사이에 한 번만(ugT). 이적 요청은 훈련으로 풀리지 않는다(게이지만 줄어든다) */
function fmUgTrain(W, cid, p, h, now){ var d=p.d||{}; if(d.loan || d.ugT || !FM_UG.trn[h]) return null; var B=fmSrBoard(W,cid,now), ug=fmUgOf(W,cid,p,now,B); if(!(ug>0)) return null;
  var S=FM_SR[fmSrOf(W,cid,p,now,B)], T=fmUgT(p), cut=Math.min(ug, Math.round(S[3]*FM_UG.trn[h])), u2=ug-cut, np={ug:u2, ugT:1}, s1=fmUgStage(u2,T), clr=0;
  if(d.cp && !d.req){ if(s1===0){ np.cp=null; clr=2; } else if(s1===1 && d.cp[1]>=2){ np.cp=[now,1]; clr=1; } }
  return {np:np, cut:cut, clear:clr}; }

/* 7. 재계약 대기: 같은 선수와는 3일에 한 번만 (v0.34) — 같은 조건으로 되풀이해 사기를 올리던 구멍을 막는다 */
var FM_RN_CD=3*86400000;

/* ── 5. 출전 시간 · 약속 대화 ── */
function fmTalkOpts(p){ var d=p.d||{}; return {cp:!!d.cp, req:!!d.req, prom:d.prom||null}; }
function fmTalk12(W, me, pid, act, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!d || !fmPlOk(d)) return {err:'내 선수가 아닙니다'}; var p=fmPlayer(pid,d,now,W.world.sn), np={}, pe=fmPers(pid), day=fmDay(now), msg='';
  if(d.ambR && act!=='sell') return {err:'구단 수준(챔스 · 상위권)에 실망한 선수라 말로는 마음을 돌릴 수 없습니다 — 시즌이 끝날 때 조건을 갖추면 풀리고, 지금은 이적을 허락할 수 있습니다'};      /* v0.13.2 */
  if(!(d.cp||d.req) && act!=='sell') return {err:'지금은 불만이 없는 선수입니다'}; if(d.tkd===day && act==='wait') return {err:'오늘은 이미 이야기했습니다'};
  if(act==='promise'){ if(d.prom) return {err:'이미 약속이 진행 중입니다'}; np.prom={need:2, left:4, got:0, at:now}; np.m=Math.min(100, p.mor+4); msg=p.n+' 선수에게 다음 공식 경기 4번 중 2번 이상 뛰게 하겠다고 약속했습니다'; }
  else if(act==='wait'){ var hot=d.cp && d.cp[1]>=2, r=fmRng('talk|'+pid+'|'+day)(), ok=r<0.35+(p.mor-50)/100+({pro:.15, loy:.2, amb:-.15, tmp:-.1}[pe[0]]||0)-(hot?.15:0); np.tkd=day; if(ok){ var u2=Math.round(fmUgOf(W,me,p,now)/2), s2=fmUgStage(u2, fmUgT(p)); np.ug=u2; np.cp=s2?[now,Math.min(2,s2)]:null; np.pt=Math.floor((d.pt||0)/2); np.m=Math.min(100,p.mor+2); msg=p.n+(s2?' 선수가 한발 물러섰습니다 (출전 불만은 아직 남아 있습니다)':' 선수가 조금 더 기다리기로 했습니다'); } else { np.m=Math.max(15,p.mor-5); msg=p.n+' 선수가 납득하지 못했습니다 (사기 하락)'; } }
  else if(act==='sell'){ var v=fmValue(p); np.ask=v; np.askAt=now; np.req=1; np.m=Math.min(100,p.mor+3); msg=p.n+' 선수의 이적을 허락하고 판매 명단에 올렸습니다 ('+fmMoney(v)+')'; }
  else return {err:'알 수 없는 대화입니다'};
  var q={pl:{}}; q.pl[pid]=np; return {patches:[{coll:'fm_club', id:me, patch:q}], msg:msg}; }

/* ── 8. 스태프: 수석코치(경기 전 조언 · 전술 이해도) · 피지오(부상 기간 · 재부상) · 스카우트(추천 선수) ── */
var FM_STAFF={co:['수석코치','경기 전 조언(상대 분석 · 전술 제안 · 경계 대상 · 지친 선발)과 전술 이해도가 빨리 오름'], ph:['피지오','부상 기간 −8%/단계 · 복귀 직후 재부상 위험 기간이 짧아짐'], sc:['스카우트','매주 추천 선수(숨은 유망주 · 가성비 즉시 전력)와 정확한 잠재력']}, FM_STAFF_COST=[0,15,35,70], FM_STAFF_W=[0,.04,.08,.14];
function fmStaffLv(c, k){ return fmClamp(+((c&&c.staff&&c.staff[k])||0), 0, 3); }
function fmStaffWage(c){ var s=0; for(var k in FM_STAFF) s+=FM_STAFF_W[fmStaffLv(c,k)]; return s; }
function fmStaffHire(W, me, k, now){ var c=W.clubs[me]; if(!c || c.ai || !FM_STAFF[k]) return {err:'고를 수 없습니다'}; var lv=fmStaffLv(c,k); if(lv>=3) return {err:'이미 최고 단계입니다'}; var cost=FM_STAFF_COST[lv+1];
  if(fmBudget(c)-fmCommitted(W,me)<cost) return {err:'예산이 부족합니다 ('+fmMoney(cost)+' 필요)'}; var we=fmWageErr(W, me, FM_STAFF_W[lv+1]-FM_STAFF_W[lv], now); if(we) return {err:we};
  var p={staff:{}, led:{}}; p.staff[k]=lv+1; p.led['stf|'+k+'|'+(lv+1)]=-cost; return {patches:[{coll:'fm_club', id:me, patch:p}]}; }

/* ── 9. 부상 종류 · 복귀 안내 ── */
/* v0.12.5 부상 = 공식 경기 수 (+ 시간 상한). 한 시즌이 3~4일이라 시간으로 세면 시즌 절반을 쉬게 되어 바꿈.
   경기 엔진의 부상 시간(12~162시간 · 의료 센터 −10%/단계 · 피지오 −8%/단계 · 재발 ×1.3) ÷ 20 → 1~10경기 (평균 약 3경기, 의료 센터 4단계면 약 2경기).
   그 구단 공식 경기(리그 · 컵 · 챔스 · 슈퍼컵, 코치 자동 진행 포함)를 치를 때마다 1씩 줄고, 경기를 안 해도 '경기 수 × 8시간'이 지나면 복귀.
   복귀 뒤 공식 경기 3번(피지오 단계마다 −1, 최소 1)은 재부상 위험 ×2 · 그때 다치면 재발(기간 ×1.3). */
var FM_INJ=[[1,'타박상'],[2,'근육 뭉침'],[4,'햄스트링 부상'],[6,'발목 인대 부상'],[1e9,'무릎 부상']], FM_INJ_H=[[30,'타박상'],[72,'근육 뭉침'],[150,'햄스트링 부상'],[260,'발목 인대 부상'],[1e9,'무릎 부상']], FM_INJ_GH=20, FM_INJ_CAP=8, FM_INJ_REC=3, FM_INJ_GMAX=10;
function fmInjType(h){ for(var i=0;i<FM_INJ_H.length;i++) if(h<FM_INJ_H[i][0]) return FM_INJ_H[i][1]; return '부상'; }      /* 예전 기록(시간)용 */
function fmInjTypeG(g){ for(var i=0;i<FM_INJ.length;i++) if(g<=FM_INJ[i][0]) return FM_INJ[i][1]; return '부상'; }
function fmInjG(h){ return Math.max(1, Math.min(FM_INJ_GMAX, Math.round(h/FM_INJ_GH))); }
function fmInjRecN(ph){ return Math.max(1, FM_INJ_REC-(ph||0)); }
function fmInjRec(d, now, ph){ if(!d) return false; if(d.injR!=null) return d.injR>0; return !!(d.injE && now>=d.injE && now-d.injE<(72-16*(ph||0))*3600000); }
/* 예전(시간 기준) 부상 → 경기 수: 처음 부상 시간으로 경기 수를 정하고, 그 뒤 그 구단이 치른 공식 경기만큼 뺀다 */
function fmInjConv(W, cid, d, now){ var at=+d.injAt||(d.c&&+d.c[1])||now, h=+d.injH||Math.max(1,((+d.inj||now)-at)/3600000), g=fmInjG(h), n=0, rr=(W.res&&W.res.r)||{}, f, x;
  for(f in rr){ x=rr[f]; if(x && /^[LCES]/.test(f) && (x.h===cid||x.a===cid) && +x.at>at) n++; } return {g:g, left:g-n, at:at, h:Math.round(h), cap:at+g*FM_INJ_CAP*3600000}; }
/* 지금 부상 중인데 경기 수가 없는 선수(예전 기준)를 새 기준으로 바꾼다 — 감독 구단 모두 · 한 번만 (housekeep · 서버) */
function fmInjMig(W, now){ var out=[]; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt) return; var ph=fmStaffLv(c,'ph'), pl={}, n=0;
    for(var pid in (c.pl||{})){ var d=c.pl[pid]; if(!d || !(+d.inj>now) || d.injG!=null) continue; var v=fmInjConv(W, cid, d, now); n++;
      if(v.left<=0 || v.cap<=now) pl[pid]={inj:now, injE:now, injG:0, injR:fmInjRecN(ph), injAt:v.at, injH:v.h};
      else pl[pid]={inj:v.cap, injE:v.cap, injG:v.left, injR:fmInjRecN(ph), injAt:v.at, injH:v.h, injT:d.injT||fmInjTypeG(v.g)}; }
    if(n) out.push({coll:'fm_club', id:cid, patch:{pl:pl}}); }); return out; }
function fmInjInfo(p, now){ if(!p || !p.inj) return null; var d=p.d||{}, end=p.inj, g=d.injG>0?d.injG:0, type=d.injT||(g?fmInjTypeG(g):fmInjType(d.injH||Math.max(1,(end-(d.injAt||now))/3600000)));
  return {type:type, g:g, end:end, left:end-now, at:d.injAt||0, txt:type+' · '+(g?g+'경기 남음 (늦어도 '+fm12Fmt(end)+')':fm12Fmt(end)+' 복귀 ('+fm12Left(end-now)+' 남음)')}; }

/* ── 경기 뒤 (공식 경기): 출전 시간 · 약속 · 경기 감각 · 부상 종류 · 스태프 급여 · 더비 · 슈퍼컵 ── */
function fmAfter12(W, c, si, sum, kind, patch, fid, now){ if(!c || c.ai || !now) return; var ofc=fm12Ofc(kind), sn=W.world.sn, cid=c.id||(si?sum.a:sum.h), opp=si?sum.h:sum.a, won=sum.win===si, draw=sum.win===-1, ph=fmStaffLv(c,'ph'), ib={}, B=ofc?fmSrBoard(W,cid,now):null;
  fmSquad(W, cid, now).forEach(function(p){ var x=sum.pl[si][p.id], np=patch.pl[p.id]||(patch.pl[p.id]={}), d=p.d, pe=fmPers(p.id), played=!!(x && x.mn>=30);
    if(np.m!=null && pe[3].mor) np.m=Math.round(fmClamp(p.mor+(np.m-p.mor)*pe[3].mor, 15, 100)); if(np.m!=null && won && pe[3].win) np.m=Math.min(100, np.m+pe[3].win);
    if(x && x.mn>0){ var sp=fmSharp(d, now); np.sp=[Math.min(100, sp+(x.mn>=60?14:8)), now]; }
    var wasInj=+d.inj>now;
    if(np.inj && np.inj>now && !wasInj){ var h=(np.inj-now)/3600000*(1-0.08*ph), rec=fmInjRec(d, now, ph); if(rec) h*=1.3; var g=fmInjG(h); np.inj=now+g*FM_INJ_CAP*3600000; np.injE=np.inj; np.injG=g; np.injH=Math.round(h); np.injAt=now; np.injR=fmInjRecN(ph); np.injT=fmInjTypeG(g)+(rec?' (재발)':''); }      /* 새 부상: 경기 수 · 시간 상한 */
    else if(wasInj && ofc){ var gl=(d.injG!=null?d.injG:fmInjConv(W, cid, d, now).left)-1; if(gl<=0){ np.inj=now; np.injE=now; np.injG=0; if(d.injR==null) np.injR=fmInjRecN(ph); } else np.injG=gl; }      /* 쉬는 동안 공식 경기 1번 → 1경기 줄어듦 */
    else if(ofc && d.injR>0) np.injR=d.injR-1;      /* 복귀 뒤 재부상 위험 경기 수 */
    var newInj=!wasInj && np.inj && np.inj>now;
    if(!ofc || p.inj || p.sus || d.loan || (newInj && !played)) return;      /* v0.44 뛸 수 없는 경기(부상 · 징계)와 이 경기에서 다쳐 30분을 못 채운 경기는 출전 불만 · 약속 · 연속 결장에 넣지 않는다 */
    var S=FM_SR[fmSrOf(W,cid,p,now,B)], T=fmUgT(p), ug=fmUgOf(W,cid,p,now,B), mn=x?(+x.mn||0):0, pt=played?0:(d.pt||0)+1, mor=np.m!=null?np.m:p.mor, st0=d.req?3:(d.cp?(d.cp[1]>=2?2:1):0), st1, brk=0;
    ug=played?Math.max(0, Math.min(ug, T+FM_UG.T3+FM_UG.cap)-S[4]):Math.min(T+FM_UG.T3+FM_UG.cap, ug+Math.round(S[3]*(mn>0?FM_UG.sub:1))); np.pt=pt; if(d.ugT) np.ugT=0;      /* 뛰면 풀리고 못 뛰면 쌓인다 · 30분 미만 교체 출전은 절반 */
    if(d.prom){ var pr={need:d.prom.need, left:d.prom.left-1, got:d.prom.got+(played?1:0), at:d.prom.at}; if(pr.got>=pr.need){ np.prom=null; np.cp=null; np.req=d.ambR?1:0; np.pt=0; ug=0; mor=Math.min(100,mor+8); ib['mpk'+p.id+sn+fid]={t:now,k:'squad',x:p.n+' 선수와의 출전 약속을 지켰습니다 — 불만이 사라지고 사기가 올랐습니다'}; } else if(pr.left<=0){ brk=1; np.prom=null; np.req=1; np.cp=[now,2]; ug=Math.max(ug, T+FM_UG.T3); mor=Math.max(15,mor-15); ib['mpb'+p.id+sn+fid]={t:now,k:'squad',x:p.n+' 선수와의 출전 약속을 지키지 못했습니다 — 이적을 요청했습니다'}; } else np.prom=pr; }
    else if(d.req && !d.ambR && played && ug<=0 && !(d.ask>0)){ np.req=0; np.cp=null; np.pt=0; mor=Math.min(100,mor+5); ib['mrw'+p.id+sn+fid]={t:now,k:'squad',x:p.n+' 선수가 꾸준히 뛰면서 마음을 돌렸습니다 — 이적 요청을 거둬들였습니다. 다시 재계약 이야기를 들을 수 있습니다'}; }      /* v0.58 출전으로 생긴 이적 요청은 출전 불만이 0 이 될 때까지 뛰면 풀린다(FM 처럼 마음을 돌림) — 판매 등록 중이거나 구단 수준(야망) 때문이면 그대로 */
    else if(!d.req){ st1=fmUgStage(ug,T);
      if(st1>=3){ np.req=1; np.cp=[now,2]; mor=Math.max(15,mor-10); ib['mrq'+p.id+sn+fid]={t:now,k:'squad',x:p.n+' 선수가 이적을 요청했습니다 — 재계약을 거부하고 AI 구단 제안이 자주 들어옵니다. 출전 약속을 지키면 마음을 돌립니다'}; }
      else if(st1===2 && st0<2){ np.cp=[now,2]; mor=Math.max(15,mor-8); ib['mcf'+p.id+sn+fid]={t:now,k:'squad',x:p.n+' 선수와 갈등이 생겼습니다 — 출전 불만이 커져 재계약 이야기를 듣지 않습니다. 계속 못 뛰면 이적을 요청합니다'}; }
      else if(st1===1 && st0<1){ np.cp=[now,1]; mor=Math.max(15,mor-6); ib['mcp'+p.id+sn+fid]={t:now,k:'squad',x:p.n+' 선수가 출전 시간에 불만을 드러냈습니다 ('+S[0]+' · '+S[6]+'는 뛰길 바랍니다). 뛰게 하거나 훈련 · 대화로 달래세요'}; }
      else if(st1<st0){ np.cp=st1?[now,1]:null; if(st0>=2) ib['mcx'+p.id+sn+fid]={t:now,k:'squad',x:p.n+' 선수와의 갈등이 풀렸습니다'+(st1?' — 출전 불만은 아직 남아 있습니다':'')}; } }
    np.ug=ug;
    /* v0.43 계약 앙금: 약속을 어기거나, 이적 요청을 그대로 두거나(판매 등록 · 출전 약속 없이), 갈등이 이어지면 쌓이고 — 원인이 없으면 공식 경기마다 풀린다 */
    if(typeof fmRsPatch==='function'){ var rq1=np.req!=null?np.req:d.req, cp1=('cp' in np)?np.cp:d.cp, pm1=('prom' in np)?np.prom:d.prom, src=(rq1 && !pm1 && !(d.ask>0)?FM_RS.req:0)+(!rq1 && cp1 && cp1[1]>=2?FM_RS.cf:0), dv=(brk?fmRsGain(p.id, FM_RS.prom):0)+(src?fmRsGain(p.id, src):(fmRsOf(d)>0 && !brk?-FM_RS.dec:0));
      if(dv){ var rx=fmRsPatch(p, d, dv, now, ib, 'a'+fid); if(rx.rs!=null) np.rs=rx.rs; if(rx.m!=null) mor=Math.max(15, mor-3); } }
    if(np.m!=null || mor!==p.mor) np.m=Math.round(mor); });
  /* v0.43 연봉 인상 요청(이야기): 비슷한 능력 선수 급여의 절반도 못 받는 주전급이 있으면 시즌에 한 번, 가장 덜 받는 선수가 뜻을 전한다 — 들어주지 않아도 불이익은 없다 */
  if(ofc && typeof FM_UP_R!=='undefined' && c.upQ!==sn && fmRng('up|'+cid+'|'+sn+'|'+fid)()<.2){ var cand=fmSquad(W, cid, now).filter(function(q){ var b=B&&B[q.id]; return b && (b.want==='core' || b.want==='key') && !q.d.loan && q.age<FM_VET && q.ct>=2 && q.w<FM_UP_R*fmWage(q); }).sort(function(a,b){ return a.w/fmWage(a)-b.w/fmWage(b); })[0];
    if(cand){ patch.upQ=sn; (patch.pl[cand.id]=patch.pl[cand.id]||{}).upQ=sn; ib['mup'+cand.id+sn]={t:now, k:'squad', x:cand.n+' 선수 측이 연봉 인상을 바란다는 뜻을 전해 왔습니다 — 지금 경기당 '+fmPay2(cand.w)+', 비슷한 능력 선수는 '+fmPay2(fmWage(cand))+'. 재계약에서 올려 주면 크게 기뻐합니다(들어주지 않아도 당장 불이익은 없습니다)'}; } }
  var sw=fmStaffWage(c); if(sw && ofc) patch.led['stf|'+kind+'|'+sn+'|'+fid]=-fmR1(sw);
  if(ofc && fmStaffLv(c,'co')>=2 && patch.tf){ for(var fk in patch.tf) patch.tf[fk]=Math.min(FM_FAM_N*2+4, patch.tf[fk]+1); }
  if(ofc && opp && W.clubs[opp] && !W.clubs[opp].ai && fmRival(W,cid)===opp){ var b=0; if(sum.h===cid) b+=((kind==='E'?FMR.gate_E:(kind==='C'?FMR.gate_C:FMR.gate_L))+FMR.gate_st*fmFacE(c,'st'))*0.5; if(won) b+=(kind==='L'?FMR.win_L:FMR.win_CE); if(b) patch.led['dby|'+kind+'|'+sn+'|'+fid]=fmR1(b);
    var rec=Object.assign({w:0,d:0,l:0}, (c.dby||{})[opp]||{}); rec[won?'w':(draw?'d':'l')]++; patch.dby={}; patch.dby[opp]=rec; ib['mdb'+sn+fid]={t:now,k:'match',x:'라이벌전 '+(won?'승리! 더비 보너스 '+fmMoney(b):(draw?'무승부':'패배'))+' — '+clubNm12(W,opp)+'전 통산 '+rec.w+'승 '+rec.d+'무 '+rec.l+'패'}; }
  if(fid==='S0' && won){ patch.led['scup|'+sn]=FMR.sc_w; ib['msc'+sn]={t:now,k:'season',x:'슈퍼컵 우승! 상금 '+fmMoney(FMR.sc_w)}; }
  if(Object.keys(ib).length) patch.inbox=Object.assign(patch.inbox||{}, ib); }
function clubNm12(W, cid){ var c=W.clubs[cid]; return c?c.nm:''; }
(function(){ var prev=typeof fmAfterExtra==='function'?fmAfterExtra:null; fmAfterExtra=function(W, c, si, sum, kind, patch, fid, now){ if(prev) prev.apply(this, arguments); try{ fmAfter12(W, c, si, sum, kind, patch, fid, now); }catch(e){ if(typeof console!=='undefined') console.error(e); } }; })();

/* ── 6. 유망주 임대 보내기: 23세 이하 내 선수를 AI 구단에 보내 뛰게 한다 (최대 3명 · 급여는 AI 구단) ── */
var FM_LO_MAX=3, FM_LO_AGE=23, FM_LO_PAY=.5;      /* v0.53 나이 제한 없음 — FM_LO_AGE 는 「급여를 그쪽이 다 내는」 나이(이하) */
function fmLoOut(W, me){ var out=[]; for(var cid in W.clubs){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt) continue; for(var id in (c.pl||{})){ var d=c.pl[id]; if(fmPlOk(d) && d.lo && d.lo.from===me) out.push({id:id, at:cid, d:d}); } } return out; }
function fmLoTargets(W, me, pid, now){ var p=fmPlayer(pid, W.clubs[me].pl[pid], now, W.world.sn); return fmLg(W).filter(function(x){ var c=W.clubs[x]; return c && c.ai && !c.virt && fmSquad(W,x,now).length<FM_SQ_MAX; }).map(function(x){ var L=fmSquad(W,x,now).filter(function(q){ return q.pos[0]===p.pos[0]; }).sort(function(a,b){ return b.ca-a.ca; }), n=Math.max(1,Math.round((FM_NEED[p.pos[0]]||2)/2)), bar=L.length>=n?L[n-1].ca:0, share=p.ca>=bar-1?0.85:(p.ca>=bar-5?0.55:0.3);
    return {cid:x, nm:W.clubs[x].nm, share:share, txt:share>=0.8?'주전급':(share>=0.5?'로테이션':'가끔 출전')}; }).sort(function(a,b){ return b.share-a.share || (a.cid<b.cid?-1:1); }); }
function fmLoanOut(W, me, pid, to, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!d || !fmPlOk(d)) return {err:'내 선수가 아닙니다'}; var p=fmPlayer(pid,d,now,W.world.sn);
  if(d.loan) return {err:'임대해 온 선수입니다'}; if(d.fl) return {err:'해외 임대 중인 선수입니다'}; if(!fmWindow(W,now).open) return {err:'이적시장이 닫혀 있습니다'}; if(fmAuctionOf(W,pid)) return {err:'경매가 진행 중인 선수입니다'};
  if(fmLoOut(W,me).length>=FM_LO_MAX) return {err:'임대는 '+FM_LO_MAX+'명까지 보낼 수 있습니다'}; if(fmSquad(W,me,now).length<=FM_SQ_MIN) return {err:'선수가 '+FM_SQ_MIN+'명 이하라 보낼 수 없습니다'};
  var T=fmLoTargets(W,me,pid,now), t=to?T.filter(function(x){ return x.cid===to; })[0]:T[0]; if(!t) return {err:'받아 줄 AI 구단이 없습니다'};
  var nd=JSON.parse(JSON.stringify(d)); nd.ask=0; nd.askAt=0; nd.lo={from:me, at:now, sn:W.world.sn, share:t.share}; var mine={pl:{}, xi:(c.xi||[]).map(function(x){ return x===pid?null:x; }), bn:(c.bn||[]).filter(function(x){ return x!==pid; })}, ai={pl:{}}, lg={}; mine.pl[pid]=null; ai.pl[pid]=nd;
  mine.inbox=fm12Msg(now,'transfer',p.n+' 임대 — '+t.nm+'에서 시즌 끝까지 뜁니다 ('+t.txt+'). '+(fmLoPay(p)?'급여의 절반(경기당 '+fmMoney(fmLoPay(p))+')은 우리 구단이 계속 냅니다':'급여는 그쪽이 냅니다')); lg['o'+now.toString(36)+pid]={t:now, pid:pid, from:me, to:t.cid, amt:0, lo:1};
  return {patches:[{coll:'fm_club', id:me, patch:mine},{coll:'fm_club', id:t.cid, patch:ai},{coll:'fm_market', id:'main', patch:{log:lg}}], t:t}; }
/* 임대 기간 동안의 성장: 그 구단이 치렀을 경기 수 × 출전 비중만큼 (시드 고정) */
function fmLoGrow(W, pid, d, now){ var lo=d.lo, dm=fm12Day(W), end=Math.min(now, (W.world.sAt||0)+21*dm), days=Math.max(0, (lo.sn===W.world.sn?end:now)-lo.at)/dm, n=Math.min(30, Math.round(days*30/21)), r=fmRng('lo|'+pid+'|'+lo.at), p=fmPlayer(pid, d, now, W.world.sn), a=p.a.slice(), q=Object.assign({}, p);
  var ap=0; for(var i=0;i<n;i++){ if(r()>lo.share) continue; ap++; q.a=a; q.ca=fmCA(q); var g=fmGrow(q, 85, 6.6+r()*0.6, r, 1); if(g) a=g; } return {a:a, n:n, ap:ap}; }
function fmLoanBack(W, me, pid, now, force){ var x=fmLoOut(W,me).filter(function(y){ return y.id===pid; })[0]; if(!x) return {err:'임대 보낸 선수가 아닙니다'}; if(!force && !fmWindow(W,now).open) return {err:'이적시장이 열렸을 때만 불러올 수 있습니다 (시즌이 끝나면 자동으로 돌아옵니다)'};
  if(fmSquad(W,me,now).length>=FM_SQ_MAX) return {err:'선수단이 가득 찼습니다'}; var g=fmLoGrow(W, pid, x.d, now), nd=JSON.parse(JSON.stringify(x.d)), p0=fmPlayer(pid,x.d,now,W.world.sn); nd.lo=null; nd.a=g.a; nd.c=[100,now]; var mine={pl:{}}, ai={pl:{}}, lg={}; mine.pl[pid]=nd; ai.pl[pid]=null;
  var ca1=fmCA({a:g.a, pos:p0.pos}); mine.inbox=fm12Msg(now,'transfer',p0.n+' 임대 복귀 — '+W.clubs[x.at].nm+'에서 약 '+g.n+'경기 · 능력 '+Math.round(p0.ca)+' → '+Math.round(ca1), 'lob'+pid+(x.d.lo.at||0)); lg['b'+now.toString(36)+pid]={t:now, pid:pid, from:x.at, to:me, amt:0, lo:1};
  return {patches:[{coll:'fm_club', id:me, patch:mine},{coll:'fm_club', id:x.at, patch:ai},{coll:'fm_market', id:'main', patch:{log:lg}}], ca0:p0.ca, ca1:ca1, g:g}; }
/* 시즌이 바뀌면 내 기기가 열릴 때 자동 복귀 */
function fmLoanAuto(W, me, now){ var out=[]; fmLoOut(W,me).forEach(function(x){ if(x.d.lo.sn<W.world.sn){ var r=fmLoanBack(W, me, x.id, now, true); if(!r.err) out=out.concat(r.patches); } }); return out; }

/* ── 10. 슈퍼컵: 시즌 2부터, 지난 시즌 리그 우승 vs 컵 우승(같으면 리그 2위). 시즌 3일째까지 감독이 치르거나, 그 뒤 자동 ── */
function fmSuper(W){ var w=W.world; if(!(w.sn>=2)) return null; var h=w.hist&&w.hist['s'+(w.sn-1)]; if(!h || !h.champ) return null; var a=h.cup&&h.cup!==h.champ?h.cup:(h.table&&h.table[1]); if(!a || !W.clubs[h.champ] || !W.clubs[a]) return null; return {fid:'S0', h:h.champ, a:a, res:fmRes(W,'S0'), due:(w.sAt||0)+3*fm12Day(W)}; }
function fmSuperAuto(W, now){ var S=fmSuper(W); if(!S || S.res) return []; var hu=fmHuman(W,S.h)||fmHuman(W,S.a); if(hu && now<S.due) return []; var lv=W.res.live&&W.res.live.S0; if(lv && lv.by && now-lv.at<15*60000) return [];
  var M=fmPlay(W,'S0',S.h,S.a,now,true); if(hu) return fmCommit(W,M,'C','S0','auto',now); var res={r:{}}; res.r.S0=fmResOf(M,'S0',now,'ai'); return [{coll:'fm_res', id:'s'+W.world.sn, patch:res}]; }

/* ── 11. 라이벌: 직접 고른 감독 구단, 없으면 지난 시즌 순위가 가장 가까운 감독 구단 ── */
function fmRival(W, cid){ var c=W.clubs[cid]; if(!c || c.ai) return ''; var hu=fmLg(W).filter(function(x){ return x!==cid && fmHuman(W,x); }); if(!hu.length) return ''; if(c.rival && hu.indexOf(c.rival)>=0) return c.rival;
  var h=W.world.hist&&W.world.hist['s'+(W.world.sn-1)], T=h&&h.table, me=T?T.indexOf(cid):-1; if(me<0) T=(typeof fmMulti==='function' && fmMulti(W)?fmTableRoll(W):fmTable(W)).map(function(t){ return t.cid; }), me=T.indexOf(cid);
  return hu.slice().sort(function(a,b){ var da=Math.abs(T.indexOf(a)-me), db=Math.abs(T.indexOf(b)-me); return da-db || (a<b?-1:1); })[0]; }
function fmIsDerby(W, h, a){ return !!(fmHuman(W,h) && fmHuman(W,a) && (fmRival(W,h)===a || fmRival(W,a)===h)); }

/* ── 경기 전 예상 승률 (홀짝 같다는 의견 → 결과가 어디서 왔는지 보이게) · 경기 해설 ── */
function fmPredict(W, h, a, now, kind, n){ n=n||30; var w=0, d=0, l=0, xg=[0,0], o=fmMatchOpts(W, kind||'L', ''); for(var k=0;k<n;k++){ var M=fmMatchRun(fmMatchNew({home:fmSideOf(W,h,now,{auto:1, vs:a}), away:fmSideOf(W,a,now,{auto:1, vs:h}), seed:'pred|'+W.world.seed+'|'+h+'|'+a+'|'+k, kind:kind||'L', neutral:o.neutral})); var s=M.score; xg[0]+=M.st.xg[0]; xg[1]+=M.st.xg[1]; if(s[0]>s[1]) w++; else if(s[0]===s[1]) d++; else l++; }
  return {w:Math.round(w/n*100), d:Math.round(d/n*100), l:Math.round(l/n*100), xg:[Math.round(xg[0]/n*10)/10, Math.round(xg[1]/n*10)/10]}; }
function fmResNote(x, si){ if(!x || !x.st) return ''; var A=Array.isArray(x.st), xg=A?[x.st[5]/100, x.st[6]/100]:x.st.xg; if(!xg) return ''; var my=si?x.ag:x.hg, op=si?x.hg:x.ag, mx=xg[si]||0, ox=xg[1-si]||0, ps=A?(si?100-x.st[0]:x.st[0]):(x.st.pos?Math.round(x.st.pos[si]/Math.max(1,x.st.pos[0]+x.st.pos[1])*100):50), dx=mx-ox, win=my>op, lose=my<op, t;
  if(win && dx>=0.6) t='내용과 결과 모두 앞선 완승입니다'; else if(win && dx<=-0.4) t='내용은 밀렸지만 결정력으로 따낸 승리 — 운도 따랐습니다'; else if(win) t='팽팽한 흐름에서 한 끗 차로 이겼습니다';
  else if(lose && dx>=0.4) t='경기를 지배하고도 졌습니다 — 결정력 부족이나 상대 골키퍼 선방 탓, 다음엔 결과가 따라올 가능성이 큽니다'; else if(lose && dx<=-0.6) t='내용에서도 밀린 완패입니다 — 선발 · 전술을 다시 보세요'; else if(lose) t='비슷한 흐름에서 아깝게 졌습니다';
  else t=dx>=0.5?'더 많은 기회를 만들었지만 비겼습니다':(dx<=-0.5?'밀리는 흐름에서 승점 1을 지켜 냈습니다':'팽팽하게 맞선 무승부입니다');
  return '기대 득점(xG) '+mx.toFixed(1)+' : '+ox.toFixed(1)+' · 점유율 '+ps+'% — '+t; }

/* ── 1. 역할 추천: 선수에게 맞는 역할(적합도) + 검증된 선호 순서 ── */
var FM_ROLE_PREF={GK:['bpg','gk','nng'], CB:['bpd','cb','ocb'], FB:['awb','pwb','iwb','fb'], DM:['dlp','dm','pdm'], CM:['mpm','cm','b2b','pcm'], AM:['apm','am','ss'], W:['wf','if','w'], ST:['f9','cf','chf','tf']};
function fmRoleSuggest(slots, players){ var out={}; for(var i=0;i<slots.length;i++){ var pos=slots[i][0], p=players[i]; if(!p){ out[i]=''; continue; } var L=fmRoleList(pos), fam=FM_ROLE_FAM[pos]||pos, pref=FM_ROLE_PREF[fam]||[], best='', bs=-9;
    L.forEach(function(rl){ var k=pref.indexOf(rl.k), s=Math.min(1.1, fmRoleFit(p, rl))-0.05*(k<0?pref.length:k); if(s>bs){ bs=s; best=rl.k; } }); out[i]=best; } return out; }

/* ── 12. 주간 리그 신문 ── */
function fmTableAt(W, t, li){ var save=W.res.r, r={}; for(var k in save){ var x=save[k]; if(x && (x.at||0)<=t) r[k]=x; } W.res.r=r; var T; try{ T=fmTable(W, li); } finally { W.res.r=save; } return T; }
function fmPaper(W, now){ var from=now-7*86400000, rr=W.res.r||{}, out=[], nm=function(c){ return clubNm12(W,c)||c; }, wk=Object.keys(rr).map(function(f){ return {fid:f, x:rr[f]}; }).filter(function(o){ return o.x && (o.x.at||0)>=from && /^[LCES]/.test(o.fid); });
  if(wk.length){ var big=wk.slice().sort(function(a,b){ return (Math.abs(b.x.hg-b.x.ag)*10+b.x.hg+b.x.ag)-(Math.abs(a.x.hg-a.x.ag)*10+a.x.hg+a.x.ag) || (a.fid<b.fid?-1:1); })[0].x; out.push({k:'big', h:'이번 주 최고의 경기', t:nm(big.h)+' '+big.hg+' : '+big.ag+' '+nm(big.a)+(big.mom&&fmBase(big.mom)?' — 최우수 선수 '+fmBase(big.mom).n:'')}); }
  var MP=typeof fmMulti==='function' && fmMulti(W), T=MP?[]:fmTable(W), T0=MP?[]:fmTableAt(W, from), pos0={}; T0.forEach(function(t,i){ pos0[t.cid]=i; }); if(T.length) out.push({k:'top', h:'선두 경쟁', t:T.slice(0,3).map(function(t,i){ return (i+1)+'위 '+nm(t.cid)+' '+t.pts+'점'; }).join(' · ')});
  if(MP) out.push({k:'top', h:'리그별 선두', t:W.world.lgs.map(function(L,li){ var x=fmTable(W,li)[0]; return fmLgNm(W,li)+' — '+nm(x.cid)+' '+x.pts+'점'; }).join(' · ')});      /* v0.56 리그 여러 개: 리그마다 1위(순위 오르내림 소식은 리그 하나일 때만) */
  var mv=T.map(function(t,i){ return {cid:t.cid, d:(pos0[t.cid]!=null?pos0[t.cid]:i)-i}; }).filter(function(m){ return m.d; }).sort(function(a,b){ return b.d-a.d; }); if(mv.length && mv[0].d>=2) out.push({k:'up', h:'이번 주 상승세', t:nm(mv[0].cid)+' — '+mv[0].d+'계단 올라 '+(T.findIndex(function(t){ return t.cid===mv[0].cid; })+1)+'위'});
  var lg=Object.keys((W.market&&W.market.log)||{}).map(function(k){ return W.market.log[k]; }).filter(function(x){ return x && !x.ai && x.amt>0 && (x.t||0)>=from; }).sort(function(a,b){ return b.amt-a.amt; }).slice(0,3);
  if(lg.length) out.push({k:'off', h:'오피셜', t:lg.map(function(x){ return (fmBase(x.pid)||{n:'?'}).n+' → '+nm(x.to)+' '+fmMoney(x.amt); }).join(' · ')});
  var sc=fmScorers(W), tg=Object.keys(sc.g).sort(function(a,b){ return sc.g[b]-sc.g[a] || (a<b?-1:1); }).slice(0,3); if(tg.length) out.push({k:'gs', h:'득점왕 경쟁', t:tg.map(function(id){ return (fmBase(id)||{n:'?'}).n+' '+sc.g[id]+'골'; }).join(' · ')});
  var inj=[]; fmLg(W).forEach(function(c){ if(!fmHuman(W,c)) return; fmSquad(W,c,now).filter(function(p){ return p.inj; }).sort(function(a,b){ return b.ca-a.ca; }).slice(0,2).forEach(function(p){ inj.push(p.n+'('+nm(c)+') '+fm12Fmt(p.inj)+' 복귀'); }); }); if(inj.length) out.push({k:'inj', h:'부상 소식', t:inj.slice(0,4).join(' · ')});
  var S=fmSuper(W); if(S && S.res && (S.res.at||0)>=from) out.push({k:'sc', h:'슈퍼컵', t:nm(S.res.h)+' '+S.res.hg+' : '+S.res.ag+' '+nm(S.res.a)+' — '+nm(S.res.win===0?S.res.h:S.res.a)+' 우승'});
  var mg=fmLg(W).filter(function(c){ return fmHuman(W,c); }).map(function(c){ var p=0; wk.forEach(function(o){ var x=o.x; if(o.fid.charAt(0)!=='L') return; if(x.h===c) p+=x.hg>x.ag?3:(x.hg===x.ag?1:0); if(x.a===c) p+=x.ag>x.hg?3:(x.hg===x.ag?1:0); }); return {c:c, p:p}; }).sort(function(a,b){ return b.p-a.p; })[0]; if(mg && mg.p>0) out.push({k:'mgr', h:'이번 주 감독', t:W.clubs[mg.c].mgr.n+' 감독('+nm(mg.c)+') — 리그 승점 '+mg.p});
  return {title:'JEMIRO 리그 신문', date:fm12Fmt(now).slice(0,-6), sn:W.world.sn, items:out}; }

/* ── 14. 첫 시즌 체크리스트 ── */
function fmChecklist(W, me, now){ var c=W.clubs[me], t=c.tac||{}, rl=t.roles||{}, tk=t.tk||{}, sq=fmSquad(W,me,now), ct1=sq.filter(function(p){ return p.ct<=1 && !p.d.loan; }).length, cn=c.cnt||{};
  return [['roles','선수 역할 정하기','전술 › 추천 역할 채우기 한 번이면 됩니다', Object.keys(rl).some(function(k){ return rl[k]; }), "go('tac')"],
    ['kick','키커 · 주장 지정','전술 › 세트피스 키커 · 주장', !!(tk.pk && tk.fk && tk.ck && t.cap), "go('tac')"],
    ['trn','훈련 한 번 돌리기','선수단 › 훈련', (cn.trn||0)>0, "U.sqMode='trn';go('squad')"],
    ['prep','경기 준비(상대 분석) 해 보기','다음 경기 › 경기 준비', (cn.prep||0)>0 || !!(c.prep&&c.prep.opp), "go('home')"],
    ['ct','계약 끝나는 선수 정리','선수 상세 › 재계약 (남은 계약 1시즌 '+ct1+'명)', ct1===0, "U.sqSort='ct';go('squad')"],
    ['wage','급여 예산 확인','구단 › 재정 — 이사회 급여 상한', !!(c.seen&&c.seen.wage), "U.clTab='fin';go('club')"],
    ['staff','스태프 한 명 고용','구단 › 스태프 (수석코치 · 피지오 · 스카우트)', !!c.staff && Object.keys(c.staff).some(function(k){ return c.staff[k]>0; }), "U.clTab='staff';go('club')"]].map(function(x){ return {k:x[0], t:x[1], d:x[2], ok:!!x[3], go:x[4]}; }); }

/* ── 15. 스쿼드 플래너: 자리 묶음별 인원 · 나이 · 계약 (다음 시즌 보기: 한 살 먹는 시즌이면 한 살 더, 계약 끝나는 선수 빠짐) ── */
var FM_PLAN=[['GK','골키퍼',['GK']],['CB','센터백',['CB']],['FB','풀백',['LB','RB']],['MF','중앙 미드필더',['DM','CM']],['AW','공격형 · 윙',['AM','LW','RW']],['ST','스트라이커',['ST']]];
function fmPlan(W, me, now, next){ var sq=fmSquad(W,me,now), lo=fmLoOut(W,me).concat(typeof fmFlOut==='function'?fmFlOut(W,me):[]).map(function(x){ var p=fmPlayer(x.id,x.d,now,W.world.sn); p.lo=1; return p; }); return FM_PLAN.map(function(g){ var need=g[2].reduce(function(s,k){ return s+(FM_NEED[k]||0); },0);
  var L=sq.concat(next?lo:[]).filter(function(p){ return g[2].indexOf(p.pos[0])>=0 && (!next || (p.ct>1 && !p.d.loan)); }).map(function(p){ return {id:p.id, n:p.n, pos:p.pos[0], age:next?fmAge(p, W.world.sn+1):p.age, ca:p.ca, pa:p.pa, ct:p.ct-(next?1:0), sr:fmSrOf(W,me,p,now), lo:!!p.lo, inj:!!p.inj, loan:!!p.d.loan}; }).sort(function(a,b){ return b.ca-a.ca; });
  return {k:g[0], n:g[1], need:need, list:L, short:Math.max(0, need-L.length), old:L.filter(function(x){ return x.age>=FM_VET+1; }).length}; }); }

/* ── 스카우트 추천 (8) ── */
function fmScoutRec(W, me, now){ var lv=fmStaffLv(W.clubs[me],'sc'); if(!lv) return []; var own=fmOwner(W), wk=Math.floor(now/(7*86400000)), mine=fmSquad(W,me,now), bud=fmBudget(W.clubs[me])-fmCommitted(W,me), str=fmStrength(W,me,now), cand=[];
  fmFreeIds(W).concat(Object.keys(own).filter(function(id){ var o=own[id]; return o!==me && W.clubs[o].ai && !W.clubs[o].virt && !(W.clubs[o].pl[id]||{}).lo; })).forEach(function(id){ if(/^a\d/.test(id)) return; var o=own[id], p=fmPlayer(id, o?W.clubs[o].pl[id]:null, now, W.world.sn); if(!p) return; var pr=fmMinBid(W,id,now); if(!(pr>0) || pr>bud) return; cand.push({id:id, p:p, o:o||'', pr:pr}); });
  var gem=cand.filter(function(x){ return x.p.age<=21 && x.p.pa>=str+2; }).sort(function(a,b){ return (b.p.pa-b.pr/40)-(a.p.pa-a.pr/40); }), now2=cand.filter(function(x){ var g=mine.filter(function(q){ return q.pos[0]===x.p.pos[0]; }).sort(function(a,b){ return b.ca-a.ca; }); return x.p.ca>=(g[1]?g[1].ca:0)+0.5; }).sort(function(a,b){ return (a.pr/Math.max(1,a.p.ca-70))-(b.pr/Math.max(1,b.p.ca-70)); });
  var n=1+lv, rot=function(L){ if(L.length<=n) return L; var s=wk%Math.max(1,Math.min(L.length-n+1, 3)); return L.slice(s, s+n); };
  return rot(gem).map(function(x){ return Object.assign({k:'gem', t:'숨은 유망주'}, x); }).concat(rot(now2).map(function(x){ return Object.assign({k:'now', t:'가성비 즉시 전력'}, x); })); }

/* ── 서버 정산(16)과 기기 모두가 쓰는 '때 되면 하는 일' 묶음 ── */
function fmTick12(W, now){ var out=[]; try{ out=out.concat(fmSuperAuto(W, now)); }catch(e){} return out; }

/* ───────── 계약 협상 (v0.42 · 심리전 v0.43): 선수와 주고받는 재계약 ─────────
   FM 의 재계약처럼 조건(지위 · 기간 · 조항 · 급여 · 계약금)을 내밀면 선수가 받거나, 다시 부르거나, 자리를 뜬다.
   모두 순수 함수 — 같은 제안 목록을 다시 넣으면 늘 같은 결과가 나온다(fmNgReplay). 화면은 제안할 때마다 목록을 선수 기록(ng)에 저장하고,
   계약을 맺을 때 fmRenew 가 그 목록을 처음부터 다시 돌려 확인한다. 창을 닫았다 열어도 협상이 이어지므로 「닫고 다시 열어 인내심 되돌리기」가 안 된다.

   선수 속마음: 생각하는 급여(need). 처음엔 그보다 pad 만큼 높게 부르고, 구단이 조건을 올릴 때마다 조금씩 물러서 need 의 (1 − flex) 까지 내려온다.
   말로 부르는 금액(FM_NG_MU)은 실제로 도장을 찍는 선(FM_NG_LA)보다 늘 높다 — 그 사이를 읽는 게 협상이다. pad · flex 는 협상마다 ±2%p 달라진다.

   v0.43 심리전 — 제안 말고도 「말」을 건넬 수 있다(대화 카드: 팀의 미래 · 남아 달라 · 우승 비전 · 마지막 제안). 성격 · 팀 상황에 따라 먹히기도 하고 역효과도 난다.
   선수도 수를 둔다: 다른 구단의 관심을 내세우고(진짜일 수도 허세일 수도), 분위기가 나쁘면 「급여를 조금 낮추는 대신 계약금」 같은 대안을 내민다.
   제안 목록에는 말도 함께 남는다(['m', 카드]) — 다시 돌려도 같은 결과. 터무니없는 제안 · 결렬은 선수 마음에 앙금(rs)으로 남는다(아래 FM_RS). */
var FM_NG={pro:{pad:.06, flex:.05, pat:4}, amb:{pad:.10, flex:.03, pat:3, hide:1, ins:.90, end:'later', dem:1.05}, loy:{pad:.03, flex:.07, pat:5}, tmp:{pad:.08, flex:.04, pat:3, hide:1, ins:.88, end:'walk'}, cal:{pad:.05, flex:.05, pat:5}, bal:{pad:.06, flex:.05, pat:4}};
/* pad 처음에 얹어 부르는 비율 · flex 끝까지 가면 물러서는 비율 · pat 인내심(거절할 수 있는 횟수) · hide 바라는 급여를 먼저 말하지 않음 · ins 이 비율 아래 제안이면 바로 자리를 뜸 · end 그때의 끝맺음 */
var FM_NG_MU=[1,.8,.55,.3,.15,.05], FM_NG_LA=[1,.6,.35,.15,0,0];      /* 구단이 조건을 올린 횟수별 — 말로 부르는 금액 · 실제로 받아들이는 선 (0 = 가장 낮은 선, 1 = 처음 부른 금액) */
var FM_NG_CD={walk:3, out:2, later:1}, FM_NG_MOR={walk:6, out:3, later:2}, FM_NG_H=8;      /* 결렬 뒤 다시 협상하려면 치러야 하는 공식 경기 수 · 사기 하락 · 경기가 없을 때 경기 1번으로 치는 시간 */
var FM_NG_TEN=[.04,.20];      /* v0.78 함께한 시즌: 우리 구단에서 보낸 시즌마다 재계약 요구 −4%, 가장 많이 −20% — 키운 선수를 지키기 쉽게. 새로 데려오는 선수 · 다른 구단과의 계약에는 없다 */
function fmTenure(W, cid, pid){ var c=W&&W.clubs&&W.clubs[cid], j=+(((c&&c.room)||{}).j||{})[pid]||0, sn=+W.world.sn||1; return j>0?Math.max(0, sn-j):0; }
var FM_NG_LOY=[.10,.20], FM_NG_CP=1.08, FM_NG_LOW=.8;      /* 충성파 할인 10~20%(시즌마다 정해짐) · 출전 불만이 있으면 요구 +8% · 이 비율 아래 제안은 인내심이 2 줄어듦(터무니없는 제안) */
var FM_SR_COMP=[0,20,45,75], FM_SR_UP=.97;      /* 바라는 것보다 1 · 2 · 3단계 낮은 지위의 보상 계약금(비슷한 능력 선수 경기당 급여의 몇 배) · 바라는 것보다 높은 지위는 한 단계마다 요구 −3%(2단계까지) */
var FM_BN_U=8, FM_BN_CUT=.05, FM_BN_MAX=.10;      /* 보상을 넘는 계약금: 비슷한 능력 선수 경기당 급여의 8배마다 급여 요구 −5% (−10% 까지) */
/* v0.43 */
var FM_NG_MV={praise:'팀의 미래', loyal:'남아 달라', vision:'우승 비전', ult:'마지막 제안', call:'그 구단으로 가 보시죠', soothe:'조건을 맞춰 보겠다'}, FM_NG_TALK=['praise','loyal','vision','ult'];
var FM_NG_HOT=80, FM_NG_RV={amb:.6, tmp:.45, pro:.3, bal:.3, cal:.2, loy:.1}, FM_NG_SC=[0,.65,.8,.92], FM_NG_ALT=30, FM_NG_YP=.97, FM_NG_AG=3;
/* HOT 분위기가 이만큼 좋으면 선수가 한 걸음 더 물러선다 · RV 다른 구단 관심을 내세울 확률(팀 내 능력 8위 안이면 +10%p) · SC 스카우트 단계별 「진짜인지」 귀띔의 정확도
   ALT 대안 조건: 깎아 준 급여 1경기분마다 계약금 몇 경기분 · YP 바라는 계약 기간(노장은 길게, 젊은 야망가는 짧게)을 맞춰 주면 요구 −3% · AG 팀 내 능력 이 순위 안이면 절반은 에이전트가 나온다 */
/* 계약 앙금(rs): 터무니없는 제안 · 결렬 · 약속 위반 · 이적 요청 무시 · 갈등 지속이 쌓인다. 30 불평 · 60 태업(훈련 효과 절반) · 90 훈련 노쇼(훈련에 보낼 수 없음).
   영향은 그 선수 본인에게만 — 경기 출전에는 영향이 없다. 원인이 없으면 공식 경기마다 −5, 시즌이 바뀌면 절반. 재계약 −50 · 면담 −20 · 공개 경고(성격에 따라). 다음 협상 때 「사과 계약금」(gr)을 요구한다 */
var FM_RS={T:[30,60,90], MAX:120, dec:5, req:5, cf:3, low:6, ult:8, out:15, walk:25, later:10, prom:25, sign:50, meet:20, gr:[0,8,16,24], mul:{tmp:1.4, amb:1.2, bal:1, pro:.7, cal:.8, loy:.6}};
var FM_RS_NM=['평온','불평','태업','훈련 노쇼'], FM_UP_R=.5;      /* FM_UP_R: 비슷한 능력 선수 급여의 이 비율도 못 받는 주전급은 시즌에 한 번 연봉 인상을 청한다(이야기만 — 무시해도 앙금은 쌓이지 않는다) */
var FM_NG_GLAD={loy:'{n} 선수가 재계약 뒤 SNS에 한 줄을 남겼습니다 — 「이 팀이 제 집입니다」', amb:'{n} 선수가 재계약 소감을 밝혔습니다 — 「이제 우승만 남았습니다」', tmp:'{n} 선수가 계약서에 사인하며 크게 웃었습니다 — 「역시 감독님입니다!」', pro:'{n} 선수가 재계약 뒤 짧게 말했습니다 — 「믿어 주신 만큼 보여 드리겠습니다」', cal:'{n} 선수가 재계약 소감을 담담하게 전했습니다 — 「좋은 조건, 감사합니다」', bal:'{n} 선수가 재계약 소식을 팬들에게 직접 알렸습니다'};      /* 기쁘게 계약했을 때 받은 편지함 */
function fmRsOf(d){ return fmClamp(+(d&&d.rs)||0, 0, FM_RS.MAX); }
function fmRsStage(v){ return v>=FM_RS.T[2]?3:(v>=FM_RS.T[1]?2:(v>=FM_RS.T[0]?1:0)); }
function fmRsGain(pid, v){ return Math.round(v*(FM_RS.mul[fmPers(pid)[0]]||1)); }
/* 단계가 바뀔 때 받은 편지함 이야기 (성격마다 다르게) */
var FM_RS_TX={
  1:{tmp:'{n} 선수가 훈련장에서 코치진과 언성을 높였습니다. 구단에 쌓인 불만이 큽니다', amb:'{n} 선수 측근이 언론에 「구단이 선수의 가치를 몰라준다」고 흘렸습니다', loy:'{n} 선수가 조용히 실망을 내비쳤습니다 — 「이 팀을 사랑하지만, 서운한 건 서운한 겁니다」', pro:'{n} 선수가 구단에 공식적으로 불만을 전했습니다', cal:'{n} 선수가 인터뷰에서 짧게 답했습니다 — 「지금은 할 말이 없습니다」', bal:'{n} 선수가 인터뷰에서 구단에 대한 아쉬움을 털어놓았습니다'},
  2:{tmp:'{n} 선수가 훈련 도중 공을 걷어차고 먼저 들어가 버렸습니다', amb:'{n} 선수가 SNS에 의미심장한 글을 올리고, 훈련은 대충 하고 있습니다', loy:'{n} 선수가 웃음을 잃었습니다. 훈련에도 힘이 없습니다', pro:'{n} 선수가 훈련에 시간만 채우고 돌아갑니다', cal:'{n} 선수가 훈련 내내 말이 없습니다. 몸만 와 있는 느낌입니다', bal:'{n} 선수가 훈련에 건성으로 임하고 있습니다'},
  3:{tmp:'{n} 선수가 「몸이 안 좋다」며 훈련장에 나오지 않았습니다. 진짜 이유는 다들 압니다', amb:'{n} 선수가 훈련 대신 개인 트레이너와 따로 운동했습니다', loy:'{n} 선수가 연락을 받지 않습니다. 훈련장에도 오지 않았습니다', pro:'{n} 선수가 「구단의 답을 받기 전까지」 훈련에 나오지 않겠다고 통보했습니다', cal:'{n} 선수가 아무 말 없이 훈련장에 나오지 않았습니다', bal:'{n} 선수가 훈련장에 나타나지 않았습니다'}};
var FM_RS_EFX=['', ' (사기 −3)', ' — 태업 중: 훈련 효과가 절반으로 줄고, 훈련으로 출전 불만을 달랠 수 없습니다', ' — 훈련 노쇼: 마음이 풀릴 때까지 훈련에 보낼 수 없습니다(경기에는 나옵니다)'];
function fmRsMsg(p, s0, s1){ if(s1===s0) return ''; var k=fmPers(p.id)[0];
  if(s1>s0) return (FM_RS_TX[s1][k]||FM_RS_TX[s1].bal).replace('{n}', p.n)+FM_RS_EFX[s1]+'. 선수 상세에서 면담 · 공개 경고로 다독이거나, 재계약으로 앙금을 풀 수 있습니다';
  return s1===0?p.n+' 선수의 마음이 풀렸습니다 — 다시 밝게 훈련하고 있습니다':(s0===3?p.n+' 선수가 다시 훈련장에 나왔습니다 (아직 '+FM_RS_NM[s1]+' 중)':p.n+' 선수가 다시 훈련에 집중하기 시작했습니다 (불만은 남아 있습니다)'); }
/* 앙금을 v 만큼 바꾸는 선수 패치 조각 + 단계가 바뀌면 받은 편지함 한 통 */
function fmRsPatch(p, d, v, now, ib, key){ var r0=fmRsOf(d), r1=fmClamp(Math.round(r0+v), 0, FM_RS.MAX), s0=fmRsStage(r0), s1=fmRsStage(r1), o={}; if(r1===r0) return o; o.rs=r1; var m=fmRsMsg(p, s0, s1); if(m && ib) ib['mrs'+(key||'')+p.id+now.toString(36)]={t:now, k:'squad', x:m}; if(s1>s0 && s1===1) o.m=Math.max(15, ((d&&d.m!=null)?d.m:70)-3); return o; }

function fmNgRank(W, me, pid){ var sq=fmSquad(W, me, 0).sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }); for(var i=0;i<sq.length;i++) if(sq[i].id===pid) return i+1; return 99; }
function fmNgProf(W, me, p){ var d=p.d||{}, pe=fmPers(p.id), k=pe[0], b=FM_NG[k]||FM_NG.bal, sn=W.world.sn, n=d.ngN||0, r=fmRng('ng|'+p.id+'|'+sn+'|'+n), j1=(r()-.5)*.04, j2=(r()-.5)*.04,
    dem=k==='loy'?1-(FM_NG_LOY[0]+(FM_NG_LOY[1]-FM_NG_LOY[0])*fmRng('loy|'+p.id+'|'+sn)()):(b.dem||1), st=d.st||{}, gs=fmRsStage(fmRsOf(d)), rk=fmNgRank(W, me, p.id),
    q=[r(),r(),r(),r(),r(),r(),r()], ag=rk<=FM_NG_AG && q[0]<.5, hot=((+st.g||0)+(+st.as||0))>=8 || (+st.mom||0)>=3, last=p.ct<=1, inj=!!p.inj, rv=null;      /* 난수는 늘 같은 순서로 7개 — 팀 내 순위가 바뀌어도 다른 값이 밀리지 않게 */
  if(q[1]<(FM_NG_RV[k]||.3)+(rk<=8?.1:0)){ rv={at:q[2]<.5?1:2, real:q[3]<(rk<=5?.7:(rk<=10?.45:.2))?1:0, sc:q[5], club:q[6]}; rv.spec=q[4]<(rv.real?.7:.3)?1:0; }      /* 진짜면 대개 구체적으로(구단 이름) 말하고, 허세면 대개 흐릿하게 — 대개일 뿐이다 */
  var agt=(typeof fmAgentOf==='function')?fmAgentOf(p.id):null, ng0=d.ng, rel=agt?((ng0 && ng0.s===sn && ng0.n===n && ng0.r!=null)?fmClamp(Math.round(+ng0.r||0), -100, 100):fmAgRel(W.clubs[me], agt)):0, RF=agt?fmAgRelFx(rel):{pad:0, pat:0, mood:0};      /* v0.51 선수의 에이전트 · 구단과의 관계 (관계가 0 이면 예전과 같다). 이어 하는 협상은 시작할 때의 관계로 (다시 돌려도 같은 결과) */
  var P={k:k, pad:Math.max(.02, b.pad+j1)+.02*gs+(ag?.03:0)+(last?.02:0)+(hot?.02:0)+RF.pad, flex:Math.max(.01, b.flex+j2), pat:Math.max(2, b.pat+(ag?1:0)-(gs>=2?1:0)+RF.pat), hide:!!b.hide, ins:b.ins||0, end:b.end||'out', dem:dem*(inj?.96:1)*(1-Math.min(FM_NG_TEN[1], FM_NG_TEN[0]*fmTenure(W, me, p.id))), ten:fmTenure(W, me, p.id), n:n,
    gs:gs, ag:ag, hot:hot, last:last, inj:inj, yp:p.age>=FM_VET-2?'long':((k==='amb' && p.age<=26)?'short':''), rk:rk, rv:rv, bump:0, agt:agt, rel:rel, relMood:RF.mood};
  P.wx=(typeof fmNgInsPick==='function')?fmNgInsPick(W, me, p, P, agt):[];      /* 선수 측이 바라는 조건 (FM 의 노란 칸) — P.ins 는 예전부터 「터무니없는 제안」 선이라 이름을 따로 쓴다 */
  return P; }
function fmNgTerms(t){ t=t||{}; var o={w:fmR2(Math.max(.01, +t.w||0)), bn:fmR1(Math.max(0, +t.bn||0)), sr:t.sr, y:fmClamp(Math.round(+t.y||1),1,4), rc:FM_RC[t.rc||0]?(t.rc||0):0};
  if(typeof FM_NGX_K!=='undefined'){ FM_NGX_K.forEach(function(k){ var v=+t[k]||0; o[k]=k==='wr'?(FM_WR_LV.indexOf(v)>=0?v:0):((k==='ax'||k==='co')?(v>0?1:0):((k==='xi'||k==='ti')?fmR1(Math.max(0, v)):fmR2(Math.max(0, v)))); }); o.af=(t.af==null || +t.af<0)?null:fmR1(Math.max(0, +t.af)); }      /* v0.51 보너스 · 부대 조항 · 에이전트 수수료(null = 예전 제안 — 수수료 이야기 없음) */
  return o; }
/* 이 조건(지위 · 조항 · 계약금 · 기간)에서 선수가 생각하는 급여 */
function fmNgCalc(W, me, p, t, now, P){ P=P||fmNgProf(W,me,p); var d=p.d||{}, sr=t.sr, RC=FM_RC[t.rc||0]||FM_RC[0], bn=Math.max(0, +t.bn||0);
  if(!FM_SR[sr]) return {err:'지위를 고르세요'}; if(sr==='yth' && p.age>FM_YTH_AGE) return {err:'유망주 지위는 '+FM_YTH_AGE+'세 이하만 받을 수 있습니다'};
  var full=fmSrCoreN(W,me,now,p.id)>=FM_SR_CORE; if(sr==='core' && full) return {err:'핵심 지위는 구단에 '+FM_SR_CORE+'명까지입니다'};
  var want=fmSrWant(W,me,p,now); if(want==='core' && full) want='key';
  var dn=Math.max(0, FM_SR[sr][5]-FM_SR[want][5]), up=Math.max(0, FM_SR[want][5]-FM_SR[sr][5]);
  var base=fmDemand(p)*(p.mor>=80?.92:(p.mor>=60?1:1.1))*P.dem*(d.cp?FM_NG_CP:1)*FM_SR[sr][1], unit=fmR2(Math.max(.01, fmWage(p))), comp=dn?Math.max(.1, fmR1(FM_SR_COMP[dn]*unit)):0, gr=P.gs?fmR1(FM_RS.gr[P.gs]*unit):0;      /* 계약금의 단위 = 비슷한 능력 선수의 급여(누구나 아는 값) — 선수의 속마음(요구액)이 계약금 계산으로 새지 않게 */
  var ty=t.y||0, yok=(P.yp==='long' && ty>=3) || (P.yp==='short' && ty>0 && ty<=2), sur=bn-comp-gr, cut=sur>0?Math.min(FM_BN_MAX, FM_BN_CUT*sur/(FM_BN_U*unit)):0, X=(typeof fmNgX==='function')?fmNgX(W, me, p, t, P, unit, sr):null,
    m=RC[1]*(1-cut)*(yok?FM_NG_YP:1)*(X?X.m:1), tgt0=Math.max(.01, base*Math.pow(FM_SR_UP, Math.min(2,up))*m*(1+(P.bump||0))), boc=X?fmBoCut(X.B, tgt0):0, tgt=Math.max(.01, tgt0*(1-boc)), fl=fmR2(fmRenewFloor(p)*m*(1-boc)),      /* v0.51 부대 조항 · 수수료 · 바라는 조건(m) 과 보너스(boc — 선수가 보는 가치만큼, 최대 15%) */
    C={tgt:tgt, floor:fl, need:Math.max(tgt, fl), unit:unit, comp:comp, gr:gr, dn:dn, up:up, cut:cut, want:want, yok:yok, short:bn+1e-9<comp, X:X, boc:boc, tgt0:tgt0};
  C.open=fmNgLine(C, P, 1); return C; }
/* 협상의 선: f = 1 처음 부르는 금액 … 0 가장 낮게 받아들이는 금액. 계약이 남은 선수의 「지금 급여보다 깎이지 않는다」(fmRenewFloor)는 어느 선에서도 지켜진다 — 그 급여가 이미 바라는 것보다 많으면 얹어 부르지 않는다 */
function fmNgLine(C, P, f){ return fmR2(Math.max(C.floor, C.tgt*(1-P.flex+(P.pad+P.flex)*f))); }
/* 조건 자체가 안 되는 제안인가(인내심과 상관없이 막는다): 지위 제한 · 보상 계약금 부족 · 예산 · 급여 상한 */
function fmNgCheck(W, me, p, t, now, C){ var c=W.clubs[me]; if(C.err) return C.err;
  if(C.short) return p.n+' 선수는 '+FM_SR[C.want][0]+' 지위를 바랍니다 — '+FM_SR[t.sr][0]+'(으)로 계약하려면 급여는 그대로 두고 계약금을 '+fmMoney(C.comp)+' 이상 얹어야 합니다';
  var pay=(+t.bn||0)+(+t.af||0); if(pay>0 && fmBudget(c)-fmCommitted(W,me)<pay) return '예산이 부족합니다 ('+(t.bn>0?'계약금 '+fmMoney(t.bn):'')+(t.af>0?(t.bn>0?' · ':'')+'에이전트 수수료 '+fmMoney(t.af):'')+')';      /* v0.51 수수료도 예산에서 */
  if(t.w>p.w+1e-9){ var we=fmWageErr(W, me, t.w-p.w, now); if(we) return we; } return ''; }
/* 지금 협상할 수 없는 까닭 ('' = 할 수 있음) */
function fmNgWait(W, cid, d, now){ var x=d&&d.ngX; if(!x || !(x.m>0)) return null; var cap=(+x.at||0)+x.m*FM_NG_H*3600000; if(now>=cap) return null; var rr=(W.res&&W.res.r)||{}, n=0, f, r;
  for(f in rr){ r=rr[f]; if(r && /^[LCE]/.test(f) && (r.h===cid||r.a===cid) && +r.at>+x.at) n++; } return n>=x.m?null:{left:x.m-n, cap:cap, k:x.k}; }
function fmNgBlock(W, me, p, now){ var d=p.d||{}; if(d.loan) return '임대 선수는 재계약할 수 없습니다';
  if(d.ambR) return '구단 수준(챔스 · 상위권)에 실망해 재계약을 거부합니다 — 시즌이 끝날 때 조건을 갖추면 다시 협상할 수 있습니다';
  if(d.req) return p.n+' 선수는 이적을 요청한 상태라 재계약 이야기를 듣지 않습니다 — 출전 약속을 지키면 마음을 돌립니다';
  if(d.cp && d.cp[1]>=2) return p.n+' 선수는 출전 문제로 감독과 갈등 중이라 재계약 이야기를 듣지 않습니다 — 먼저 뛰게 하거나 훈련 · 대화로 풀어야 합니다';
  if(d.rnAt>0 && now>0 && now-d.rnAt<FM_RN_CD) return '재계약한 지 얼마 안 됐습니다 — '+Math.max(1,Math.ceil((FM_RN_CD-(now-d.rnAt))/3600000))+'시간 뒤에 다시 협상할 수 있습니다';
  var w=now>0?fmNgWait(W, me, d, now):null; if(w) return (w.k==='later'?p.n+' 선수가 다음 일정 뒤에 다시 이야기하자고 했습니다':p.n+' 선수와의 협상이 결렬됐습니다')+' — 공식 경기 '+w.left+'번을 더 치른 뒤(늦어도 '+fm12Fmt(w.cap)+') 다시 협상할 수 있습니다';
  return ''; }
/* 팀 상황(우승 비전 카드 · 첫 분위기): 리그 순위 위쪽 · 아래쪽, 챔스 출전 */
function fmNgCtx(W, me){ var T=fmTable(W, fmLi(W,me)), i=T.findIndex(function(x){ return x.cid===me; }), n=T.length, cl=false, pl=T[i]?T[i].p:0; try{ cl=fmCLOn(W) && fmCL(W).rk[me]!=null; }catch(e){ cl=false; }
  return {rank:i+1, n:n, cl:cl, top:(i>=0 && i<3 && pl>=3) || cl, bot:i>=0 && pl>=3 && i>=n-Math.ceil(n/3)}; }

/* 협상 시작. 돌려주는 상태(S)는 화면이 들고 다닌다 — prof(속마음)는 화면에 그대로 보여 주지 않는다 */
function fmNgOpen(W, me, pid, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!d || !fmPlOk(d)) return {err:'내 선수가 아닙니다'}; var p=fmPlayer(pid, d, now, W.world.sn), blk=fmNgBlock(W, me, p, now); if(blk) return {err:blk};
  var P=fmNgProf(W, me, p), full=fmSrCoreN(W,me,now,pid)>=FM_SR_CORE, want=fmSrWant(W,me,p,now), ctx=fmNgCtx(W, me); if(want==='core' && full) want='key';
  var mood=62+(p.mor>=80?10:(p.mor<50?-12:0))-(d.cp?15:0)+(ctx.top?5:(ctx.bot?-5:0))-8*P.gs+(P.relMood||0);      /* v0.51 에이전트와의 관계 */
  return {pid:pid, sn:W.world.sn, n:P.n, prof:P, want:want, ctx:ctx, pat:P.pat, pat0:P.pat, step:0, best:0, last:0, mood:fmClamp(mood, 0, 100), offers:[], log:[], done:null, ask:null, shown:!P.hide, used:{}, claim:null, alt:null, lt:null, ins:0}; }
/* 지금 단계에서 이 조건이면 선수가 말로 부르는 급여 (말하지 않는 성격이 아직 입을 열지 않았으면 null) */
function fmNgAsk(W, me, S, t, now){ if(!S || !S.shown) return null; var p=fmPlayer(S.pid, W.clubs[me].pl[S.pid], now, W.world.sn), C=fmNgCalc(W, me, p, fmNgTerms(t), now, S.prof); if(C.err) return null; return fmNgLine(C, S.prof, FM_NG_MU[S.step]); }
function fmNgMood(m){ return m>=68?3:(m>=45?2:(m>=25?1:0)); }      /* 3 호의적(파랑) · 2 무난 · 1 불만(주황) · 0 화남(빨강) */
function fmNgNOff(S){ var n=0; (S.offers||[]).forEach(function(o){ if(o && o[0]!=='m') n++; }); return n; }
function fmNgEnd(N, k, sub){ N.done=k; N.pat=0; N.mood=k==='walk'?4:Math.min(N.mood, k==='later'?18:16); N.ask=null; N.reply={k:k, sub:sub}; N.log.push({r:N.reply}); return N; }
function fmNgDeal(N, t, tone, sub, pre){ N.done='accept'; N.deal=t; N.tone=tone; N.mood=tone==='glad'?96:(tone==='ok'?84:70); N.ask=null; N.alt=null; if(N.claim) N.claim.open=0; N.reply={k:'accept', tone:tone, pre:pre||'', sub:sub||''}; N.log.push({r:N.reply}); return N; }
/* 제안 한 번. 새 상태를 돌려준다(S 는 그대로). reply.k: accept 계약 · counter 다시 부름 · later · walk · out 결렬 · block 조건 자체가 안 됨(기록하지 않음) */
function fmNgOffer(W, me, S, t, now){ if(!S || S.err || S.done) return S; t=fmNgTerms(t); var c=W.clubs[me], d=c.pl[S.pid], p=fmPlayer(S.pid, d, now, W.world.sn), N=JSON.parse(JSON.stringify(S)), P=N.prof, C=fmNgCalc(W, me, p, t, now, P), bad=fmNgCheck(W, me, p, t, now, C);
  if(bad){ N.reply={k:'block', err:bad}; return N; }
  var ratio=t.w/C.need, up=ratio>S.best+.004, low=fmNgNOff(S)>0 && ratio<S.last-.004, pre=C.dn?'dn':(C.up?'up':''), grOk=t.bn>=C.comp+C.gr-1e-9, r=fmRng('ngo|'+S.pid+'|'+S.sn+'|'+S.n+'|'+S.offers.length);
  N.offers.push(typeof fmNgArr==='function'?fmNgArr(t):[t.w, t.bn, t.sr, t.y, t.rc]); N.log.push({me:1, t:t});      /* v0.51 새 조건이 있으면 뒤에 붙는다 (없으면 예전 모양 그대로) */ N.last=ratio; N.shown=true; N.lt=t; N.ins=ratio<FM_NG_LOW?FM_RS.low:0;
  if(P.hide && P.ins && ratio<P.ins) return fmNgEnd(N, P.end, 'ins');      /* 생각한 금액보다 크게 낮다 → 다혈질은 결렬, 야망가는 다음 일정으로 */
  var A=S.alt; if(A && t.w>=A.w-1e-9 && t.bn>=A.bn-1e-9 && t.sr===A.sr && t.y===A.y && t.rc===A.rc && (typeof fmNgSameX!=='function' || fmNgSameX(t, A))) return fmNgDeal(N, t, 'ok', 'alt', pre);      /* 선수가 내민 대안 조건을 받아들임 */
  if(up){ N.step=Math.min(S.step+1, FM_NG_LA.length-1); N.best=ratio; }      /* 조건이 나아져야 선수도 물러선다 */
  var hot=S.mood>=FM_NG_HOT?1:0, acc=fmNgLine(C, P, FM_NG_LA[Math.min(N.step+hot, FM_NG_LA.length-1)]), ask=fmNgLine(C, P, FM_NG_MU[N.step]);      /* 분위기가 아주 좋으면 한 걸음 더 물러선다 */
  if(t.w>=acc-1e-9 && grOk) return fmNgDeal(N, t, t.w>=C.open-1e-9?'glad':(ratio>=1-1e-9?'ok':'grudge'), '', pre);
  var gap=t.w>=acc-1e-9?0:(acc-t.w)/acc, tgt=gap<=.03?74:(gap<=.07?56:(gap<=.12?40:(gap<=.2?27:12)));
  N.pat=S.pat-((low || ratio<FM_NG_LOW)?2:1); N.mood=fmClamp(Math.round(S.mood*.35+tgt*.65)-(up?0:10)-(low?18:0)-(N.pat===1?6:0)-(grOk?0:4), 0, 100);
  if(N.pat<=0) return fmNgEnd(N, 'out', low?'low':(up?'far':'same'));
  N.ask=ask; N.reply={k:'counter', ask:ask, sub:!grOk && gap===0?'gr':(low?'low':(!up?'same':(gap<=.07?'near':(gap<=.14?'mid':'far')))), pre:pre, first:fmNgNOff(S)===0, gr:C.comp+C.gr};
  if(C.X && C.X.ins.miss.length) N.reply.miss=C.X.ins.miss.slice();      /* v0.51 아직 맞추지 않은 「바라는 조건」 */
  /* 선수의 수 ① 다른 구단의 관심 (협상마다 정해진 때에 한 번) */
  var rv=P.rv; if(rv && !S.claim && fmNgNOff(N)===rv.at+1){ var ais=fmLg(W).filter(function(x){ return W.clubs[x] && W.clubs[x].ai && !W.clubs[x].virt; }); N.claim={real:rv.real?1:0, spec:rv.spec, open:1, club:rv.spec && ais.length?ais[Math.floor(rv.club*ais.length)]:'', hint:fmNgHint(W, me, rv)}; N.reply.claim=1; }
  /* 선수의 수 ② 분위기가 나쁘면 대안: 급여를 조금 깎는 대신 계약금 */
  else if(!S.alt && !S.altN && fmNgNOff(N)>=2 && N.mood<=48 && N.pat>=2 && gap>.03 && r()<.7){ var aw=fmR2(Math.max(C.floor, t.w+(acc-t.w)*.35)), ab=Math.max(.5, Math.ceil((C.comp+C.gr+(acc-aw)*FM_NG_ALT)*2)/2); N.alt=Object.assign({}, t, {w:aw, bn:ab}); N.altN=1; N.reply.alt=N.alt; }      /* 대안: 급여 · 계약금만 바꾸고 나머지 조건은 그대로 */
  N.log.push({r:N.reply}); return N; }
/* 스카우트의 귀띔: 다른 구단의 관심이 진짜인지 (단계가 높을수록 정확) */
function fmNgHint(W, me, rv){ var lv=fmStaffLv(W.clubs[me],'sc'); if(!lv) return -1; return (rv.sc<FM_NG_SC[lv])===!!rv.real?1:0; }      /* 1 「관심 구단이 있다」 · 0 「들리는 이야기가 없다」 · −1 스카우트 없음 */
/* 말 한마디 (대화 카드 · 다른 구단 이야기에 대한 대답). 카드마다 협상에 한 번. 결과: good · neutral · bad */
function fmNgMove(W, me, S, key, now){ if(!S || S.err || S.done) return S; var N=JSON.parse(JSON.stringify(S)), P=N.prof, k=P.k, used=N.used||(N.used={}), ctx=N.ctx||{}, d=W.clubs[me].pl[S.pid], p=fmPlayer(S.pid, d, now, W.world.sn), r=fmRng('ngm|'+S.pid+'|'+S.sn+'|'+S.n+'|'+key+'|'+S.offers.length)(), res='neutral', dm=0, dp=0, cs=0, real=0;
  var blk=function(e){ N.reply={k:'block', err:e}; return N; };
  if(key==='call' || key==='soothe'){ if(!S.claim || !S.claim.open) return blk('지금은 할 수 없는 말입니다'); }
  else if(FM_NG_TALK.indexOf(key)<0) return blk('알 수 없는 말입니다'); else if(used[key]) return blk('이미 한 이야기입니다 — 같은 말은 두 번 통하지 않습니다');
  if(key==='ult' && !S.lt) return blk('먼저 조건을 제안해야 「마지막 제안」이라고 할 수 있습니다');
  N.offers.push(['m', key]); N.log.push({me:1, m:key}); N.ins=0; if(FM_NG_TALK.indexOf(key)>=0) used[key]=1;
  if(key==='praise'){ var b=({amb:.8, tmp:.6, bal:.5, pro:.4, cal:.3, loy:.5}[k]||.5)+(p.age<=23?.2:0)-(p.age>=31?.3:0)-(P.gs>=2?.2:0);
    if(P.ag) res='agent'; else if(r<b){ res='good'; dm=14; if(!S.shown){ N.shown=true; var t0=S.lt||{sr:S.want, rc:0, bn:0, y:2}, C0=fmNgCalc(W, me, p, t0, now, P); if(!C0.err) N.tell=fmNgLine(C0, P, FM_NG_MU[N.step]); } } else if(r<b+.25) dm=3; else { res='bad'; dm=-8; } }      /* 칭찬이 먹히면 말하지 않던 성격도 금액을 말한다 */
  else if(key==='loyal'){ if(P.ag){ res='agent'; dp=1; dm=-8; } else if(k==='loy'){ res='good'; cs=1; dm=15; } else if(k==='amb'){ if(r<.15){ res='good'; dm=8; } else { res='bad'; dp=1; dm=-10; } }
    else if(k==='tmp'){ if(r<.4){ res='good'; dm=10; } else { res='bad'; dp=1; dm=-8; } } else if(r<.45-(P.gs>=2?.2:0)){ res='good'; dm=10; } else dm=2; }
  else if(key==='vision'){ if(ctx.top){ res='good'; dm=k==='amb'?12:10; if(k==='amb' || k==='pro') cs=1; } else if(ctx.bot){ res='bad'; dp=1; dm=-12; } else dm=k==='amb'?-4:2; }
  else if(key==='ult'){ var t=S.lt, C=fmNgCalc(W, me, p, t, now, P), ln=fmNgLine(C, P, FM_NG_LA[Math.min(S.step+2, FM_NG_LA.length-1)]);
    if(!C.err && t.w>=ln-1e-9 && t.bn>=C.comp+C.gr-1e-9){ N.reply={}; return fmNgDeal(N, t, 'grudge', 'ult', C.dn?'dn':(C.up?'up':'')); }
    N.ins=FM_RS.ult; if(k==='tmp' && !P.ag) return fmNgEnd(N, 'walk', 'ult'); if(k==='amb' && !P.ag) return fmNgEnd(N, 'later', 'ult'); res='bad'; dp=2; dm=-20; }
  else if(key==='call'){ real=S.claim.real; N.claim.open=0; if(real){ res='bad'; dp=1; dm=-15; P.bump=fmR2((P.bump||0)+.05); } else { res='good'; cs=2; dm=-6; } }
  else if(key==='soothe'){ real=S.claim.real; N.claim.open=0; res='good'; dm=10; P.bump=fmR2((P.bump||0)+.02); }
  N.mood=fmClamp(N.mood+dm, 0, 100); N.pat=S.pat-dp; if(cs) N.step=Math.min(N.step+cs, FM_NG_LA.length-1);
  if(N.pat<=0) return fmNgEnd(N, 'out', 'mv');
  N.reply={k:'move', mv:key, res:res, real:real}; if(N.tell){ N.reply.ask=N.tell; delete N.tell; } N.log.push({r:N.reply}); return N; }
function fmNgReplay(W, me, pid, offers, now){ var S=fmNgOpen(W, me, pid, now), i, o; if(S.err) return S; for(i=0;i<(offers||[]).length && !S.done;i++){ o=offers[i]||[]; S=o[0]==='m'?fmNgMove(W, me, S, o[1], now):fmNgOffer(W, me, S, (typeof fmNgFromArr==='function')?fmNgFromArr(o):{w:o[0], bn:o[1], sr:o[2], y:o[3], rc:o[4]}, now); if(S.reply.k==='block') return {err:S.reply.err}; } return S; }
/* 이어 하던 협상(같은 시즌 · 같은 회차)이 있으면 그 제안 목록 */
function fmNgSaved(W, d){ var g=d&&d.ng; return (g && g.s===W.world.sn && g.n===(d.ngN||0) && Array.isArray(g.o) && g.o.length)?g.o:null; }
/* 제안 · 말 뒤 저장할 것: 이어 가면 제안 목록, 결렬이면 대기(ngX) · 사기 하락 · 회차 +1. 터무니없는 제안 · 결렬은 앙금으로 남는다. 계약 성사는 fmRenew 가 한다 */
function fmNgPatch(W, me, S, now){ var q={pl:{}}, ib={}, d=W.clubs[me].pl[S.pid], p=fmPlayer(S.pid, d, now, W.world.sn), add=(S.ins||0)+((S.done && S.done!=='accept')?(FM_RS[S.done]||0):0), x=add?fmRsPatch(p, d, fmRsGain(S.pid, add), now, ib, 'n'):{};
  var agt=S.prof&&S.prof.agt, rdv=(S.done && S.done!=='accept')?-({walk:10, out:6, later:3}[S.done]||4):0, ar=(agt && rdv && typeof fmAgRelPatch==='function')?fmAgRelPatch(W.clubs[me], agt, rdv):null; if(ar) q.agr=ar;      /* v0.51 결렬은 그 에이전트와의 관계를 해친다 */
  if(!S.done) q.pl[S.pid]=Object.assign({ng:{s:S.sn, n:S.n, o:S.offers, r:agt?S.prof.rel:null}}, x);      /* r: 협상을 시작할 때의 에이전트 관계 (다시 돌릴 때 같은 값을 쓰게) */
  else if(S.done!=='accept'){ q.pl[S.pid]=Object.assign({ng:null, ngN:S.n+1, ngX:{at:now, m:FM_NG_CD[S.done]||2, k:S.done}}, x, {m:Math.max(15, (x.m!=null?x.m:p.mor)-(FM_NG_MOR[S.done]||3))}); if(typeof fmHxPut==='function') fmHxPut(q, fmHxKey('nb',now,S.pid), now, 'nb', S.pid, '', 0, W.world.sn, S.done); }
  else return [];
  if(Object.keys(ib).length) q.inbox=ib; return [{coll:'fm_club', id:me, patch:q}]; }

/* ── 반항에 대한 감독의 대응 (v0.43): 면담(하루 한 번) · 공개 경고(시즌에 한 번) — 앙금이 불평 단계 이상일 때 ── */
function fmRsTalk(W, me, pid, act, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!d || !fmPlOk(d)) return {err:'내 선수가 아닙니다'}; var p=fmPlayer(pid, d, now, W.world.sn), rs=fmRsOf(d), st=fmRsStage(rs), k=fmPers(pid)[0], day=fmDay(now), sn=W.world.sn, ib={}, np, msg, v, ok;
  if(st<1) return {err:p.n+' 선수는 구단에 쌓인 불만이 없습니다'};
  if(act==='meet'){ if(d.rsD===day) return {err:'오늘은 이미 면담했습니다 — 내일 다시 이야기해 보세요'};
    var ch=.45+(p.mor-50)/100+({pro:.15, loy:.25, cal:.1, amb:-.1, tmp:-.15}[k]||0)-.1*(st-1); ok=fmRng('rsm|'+pid+'|'+day)()<ch;
    v=ok?-FM_RS.meet:4; np=fmRsPatch(p, d, v, now, ib, 'm'); np.rsD=day; np.m=Math.round(fmClamp(p.mor+(ok?3:-3), 15, 100));
    msg=ok?p.n+' 선수가 속마음을 털어놓고 조금 누그러졌습니다':p.n+' 선수와의 면담이 겉돌았습니다 — 「말로만 하시는군요」'; }
  else if(act==='warn'){ if(d.rsW===sn) return {err:'공개 경고는 한 시즌에 한 번만 할 수 있습니다'};
    var r=fmRng('rsw|'+pid+'|'+sn)(), dm;
    if(k==='amb' || k==='tmp'){ ok=r<(k==='amb'?.5:.35); v=ok?-30:(k==='amb'?15:20); dm=ok?-6:(k==='amb'?-10:-12); msg=ok?p.n+' 선수가 공개 경고를 받아들였습니다 — 「제가 지나쳤습니다」':p.n+' 선수가 공개 경고에 정면으로 맞섰습니다 — 「그렇게 나오신다면 저도 생각이 있습니다」 (앙금이 더 쌓였습니다)'; }
    else if(k==='loy'){ ok=true; v=-25; dm=-10; msg=p.n+' 선수가 공개 경고에 상처받았지만 따르겠다고 했습니다'; }
    else { ok=true; v=-35; dm=-5; msg=p.n+' 선수가 공개 경고 뒤 잘못을 인정했습니다 — 「다시 프로답게 하겠습니다」'; }
    np=fmRsPatch(p, d, v, now, ib, 'w'); np.rsW=sn; np.m=Math.round(fmClamp(p.mor+dm, 15, 100)); }
  else return {err:'알 수 없는 대화입니다'};
  var q={pl:{}}; q.pl[pid]=np; if(Object.keys(ib).length) q.inbox=ib; return {patches:[{coll:'fm_club', id:me, patch:q}], msg:msg, ok:ok}; }

/* ───────── 구단 히스토리 (v0.44): 구단의 역사 · 이적 · 계약 · 시즌 기록 ─────────
   한곳에 모은다(읽기만): ① 이적 기록(fm_market.log — 60일이 지나면 지워짐) ② 구단 기록장(fm_hx 문서 · 구단마다 하나 — 0.44부터 영구 보관. 평소 동기화에는 들어가지 않고 히스토리 화면을 열 때만 받는다)
   ③ 장부(club.led — 돈이 오간 일은 처음부터 남아 있음: 이적료 · 계약금 · 임대료 · 파산 판매) ④ 시즌 기록(world.hist — 순위 · 우승 · 시상)
   ⑤ 업적(club.ach) ⑥ 지난 시즌 경기 결과(fm_res — 화면이 필요할 때 따로 불러옴).
   구단 기록장 한 줄 = [시각, 종류, 선수, 상대 구단, 금액(억), 시즌, 덧붙임]. 이적 기록은 지워지기 전에(시즌이 넘어갈 때) 관련 감독 구단의 기록장으로 옮겨 둔다(fmHxArchive). */
var FM_HX_MAX=1500;      /* 구단 기록장 최대 줄 수 — 넘으면(화면이 열 때) 시즌 요약(ss)을 빼고 오래된 것부터 지운다 */
var FM_HX_CAT=[['all','전체'],['in','영입'],['out','판매'],['rel','방출 · 이탈'],['loan','임대'],['ct','계약'],['evt','이벤트 경기'],['sea','시즌 · 기록']];
var FM_HX_K={      /* 종류: [분류, 이름, 돈의 방향(1 들어온 선수 · −1 나간 선수 · 0)] */
  auc_in:['in','경매 영입',1], fa:['in','자유계약 영입',1], rc_in:['in','바이아웃 영입',1], rq_in:['in','구해요 영입',1], lopt:['in','임대 → 완전 영입',1], trd_in:['in','트레이드 영입',1], dr:['in','드래프트',1], yp:['in','유스 승격',1], buy:['in','영입',1],
  auc_out:['out','경매 판매',-1], of:['out','AI 구단 제안 수락',-1], aib:['out','판매 등록 → AI 구단',-1], rc_out:['out','바이아웃으로 떠남',-1], rq_out:['out','구해요 판매',-1], trd_out:['out','트레이드로 보냄',-1], fs:['out','파산 강제 판매',-1], sell:['out','판매',-1],
  rl:['rel','방출',-1], ex:['rel','계약 만료',-1], en:['rel','강화 재료',-1],
  li:['loan','임대 영입',1], le:['loan','임대 종료',-1], lo:['loan','임대 보냄',-1], lb:['loan','임대 복귀',1],
  rn:['ct','재계약',0], nb:['ct','협상 결렬',0], co:['ct','구단 옵션 연장',0],
  se:['sea','시즌 마감',0], tr:['sea','우승',0], aw:['sea','시상',0], ach:['sea','업적',0], mg:['sea','감독 부임',0], evt:['evt','이벤트 경기',0]};
var FM_HX_TR={lg:'리그 우승', cup:'컵 우승', cl:'챔피언스리그 우승', sc:'슈퍼컵 우승', ev:'국가대항전 우승', cw:'클럽 월드컵 우승'};

/* 시각 → 시즌 (시즌이 끝난 시각 hist.at 으로 나눈다) */
function fmHxSnAt(W, t){ var h=W.world.hist||{}, n; for(n=1;n<W.world.sn;n++){ var x=h['s'+n]; if(x && x.at && t<=x.at) return n; } return W.world.sn; }
function fmHxSnT(W, n){ var h=W.world.hist||{}; if(n>=W.world.sn) return +W.world.sAt||0; var p=h['s'+(n-1)]; return n<=1?(+W.world.at||0):((p&&p.at)||0); }      /* 시즌이 시작한 무렵 */
/* 기록장 한 줄 쓰기: 구단 패치의 hx 에 더해 두면 저장할 때(fmHxSplit) fm_hx 문서로 옮겨 간다 */
function fmHxPut(patch, key, t, k, pid, o, amt, sn, x){ patch.hx=patch.hx||{}; patch.hx[key]=[t||0, k, pid||'', o||'', Math.round((+amt||0)*100)/100, sn||0].concat(x!=null?[x]:[]); return patch; }
function fmHxKey(k, t, pid){ return k+(t||0).toString(36)+(pid||''); }

/* 이적 기록 한 줄 → 이 구단 입장에서의 종류 */
function fmHxLogK(cid, key, e){ if(!e) return null; var p=key.charAt(0), i=e.to===cid, o=e.from===cid; if(!i && !o) return null;
  if(p==='t') return i?(e.from?'auc_in':'fa'):'auc_out';
  if(p==='r') return e.to===''?(o?'rl':null):(i?'rc_in':'rc_out');
  if(p==='q') return i?'rq_in':'rq_out';
  if(p==='a') return o?'aib':null;
  if(p==='o') return o?(e.lo?'lo':'of'):null;
  if(p==='b') return i?'lb':null;
  if(p==='l') return i?'lopt':null;
  if(p==='x') return e.en?(o?'en':null):(e.ai?(o?'rl':null):(i?'trd_in':'trd_out'));
  if(p==='d') return i?'dr':null;
  return null; }
/* 시즌이 넘어가 이적 기록이 지워지기 전에, 감독 구단이 낀 줄을 그 구단 기록장으로 옮긴다 → {구단: 패치} */
function fmHxArchive(W, del, now){ var lg=(W.market&&W.market.log)||{}, out={}, k; for(k in (del||{})){ var e=lg[k]; if(!e) continue; [e.from, e.to].forEach(function(cid){ var c=cid&&W.clubs[cid]; if(!c || c.ai || c.virt) return; var kk=fmHxLogK(cid, k, e); if(!kk) return;
    var p=out[cid]||(out[cid]={});      /* 같은 열쇠로 쓰므로 두 번 옮겨도 그대로 */ fmHxPut(p, 'L'+k, e.t, kk, e.pid, e.to===cid?e.from:e.to, e.amt, fmHxSnAt(W, e.t||0)); }); }
  return out; }
/* 기록장이 너무 길면 오래된 줄부터 (시즌 요약은 남김) → 지울 키 */
function fmHxTrim(hx, add){ hx=hx||{}; var ks=Object.keys(hx).filter(function(k){ return hx[k] && hx[k][1]!=='ss'; }), n=ks.length+(add||0), out={}; if(n<=FM_HX_MAX) return out;
  ks.sort(function(a,b){ return (hx[a][0]||0)-(hx[b][0]||0); }).slice(0, n-FM_HX_MAX).forEach(function(k){ out[k]=null; }); return out; }
/* 시즌 요약(시즌이 넘어갈 때): 리그 순위 · 기록, 선수별 출전 · 골 · 도움 · 최우수 선수 — 0.44부터는 출전 수까지 남는다 */
function fmHxSeasonRec(W, cid, T, now){ var i=T.findIndex(function(x){ return x.cid===cid; }), r=T[i]||{};
  if(r.rk!=null) return {r:[r.rk+1, r.n||T.length, r.p||0, r.w||0, r.d||0, r.l||0, r.gf||0, r.ga||0, r.pts||0], pl:fmHxSeasonPl(W, cid, now)};      /* v0.56 리그 여러 개: 내 리그 안 등수 / 리그 구단 수 */
  return {r:[i+1, T.length, r.p||0, r.w||0, r.d||0, r.l||0, r.gf||0, r.ga||0, r.pts||0], pl:fmHxSeasonPl(W, cid, now)}; }
/* 이번 시즌 선수별 [출전, 골, 도움, 최우수]: 골 · 도움 · 최우수는 경기 결과에서(시즌 중 떠난 선수 포함 · 밀린 경기를 한꺼번에 자동 진행해도 정확), 출전은 지금 선수단의 기록에서(떠난 선수는 null) */
function fmHxSeasonPl(W, cid, now){ var R=fmHxSeasonFromRes(cid, (W.res&&W.res.r)||{}), pl=R?R.pl:{};
  fmSquad(W, cid, now).forEach(function(p){ var s=p.d.st||{}, x=pl[p.id]; if(x) x[0]=s.ap||0; else if((s.ap||0)>0) pl[p.id]=[s.ap||0, R?0:(s.g||0), R?0:(s.as||0), R?0:(s.mom||0)]; });
  return pl; }

/* 장부 한 줄 → 사건 (이적 기록이 지워진 옛 이적도 돈은 남아 있다). 시각을 모르면 그 시즌의 시작 무렵 */
function fmHxLedEv(W, k, v){ var s=k.split('|'), g=s[0], pid='', tseg='', kk='', sn=0, t=0, num=function(x){ if(/^\d{12,}$/.test(x)) return +x; var n=parseInt(x, 36); return (n>1.6e12 && n<2.6e12)?n:0; };
  if(g==='buy' || g==='sell'){ var f=s[1]; if(f==='rc' || f==='rq' || f==='aib'){ pid=s[2]; tseg=s[3]; kk=f==='rc'?(g==='buy'?'rc_in':'rc_out'):(f==='rq'?(g==='buy'?'rq_in':'rq_out'):(g==='sell'?'aib':'')); }
    else if(f==='lo'){ pid=s[2]; sn=+s[3]||0; kk=g==='buy'?'lopt':''; } else if(f==='of'){ pid=s[3]; t=Date.parse(s[2]+'T12:00:00+09:00')||0; kk=g==='sell'?'of':''; } else if(f==='ins' || f==='lo') return null; else { pid=s[1]; tseg=s[2]; kk=g==='buy'?'buy':'sell'; } }
  else if(g==='fs'){ sn=+s[1]||0; pid=s[3]; kk='fs'; }
  else if(g==='loan'){ pid=s[1]; sn=+s[2]||0; kk='li'; }
  else if(g==='bonus'){ pid=s[1]; sn=+s[2]||0; t=num(s[3]||''); kk='rn'; }
  else return null;
  if(!kk || !pid || pid==='~') return null;      /* 'buy|~' 같은 줄은 지난 시즌 장부를 접은 합계(FMS.fold) — 선수별 내역이 아니다 */ if(!t && tseg) t=num(tseg); if(!sn) sn=t?fmHxSnAt(W, t):W.world.sn; return {t:t||fmHxSnT(W, sn), ap:!t, sn:sn, k:kk, pid:pid, amt:Math.abs(+v||0), src:'led', key:'D'+k}; }

/* 이 구단의 사건을 모두 모은다 (최근 것부터). 사건 = {key, t, sn, k, cat, pid, o, amt, x, src, ap(시각이 대략)} */
function fmHxEvents(W, cid, hx){ var c=W.clubs[cid]; if(!c) return []; hx=hx||fmHxDoc(W, cid); var out=[], seen={}, lg=(W.market&&W.market.log)||{}, k, h=W.world.hist||{};
  var add=function(e){ if(!e || !FM_HX_K[e.k]) return; e.cat=FM_HX_K[e.k][0]; if(!e.sn) e.sn=fmHxSnAt(W, e.t||0); out.push(e); };
  for(k in lg){ var e=lg[k], kk=fmHxLogK(cid, k, e); if(!kk) continue; seen['L'+k]=1; add({key:'L'+k, t:+e.t||0, k:kk, pid:e.pid, o:e.to===cid?e.from:e.to, amt:+e.amt||0, src:'log'}); }
  for(k in hx){ var r=hx[k]; if(!r || seen[k] || r[1]==='ss') continue; add({key:k, t:+r[0]||0, k:r[1], pid:r[2], o:r[3], amt:+r[4]||0, sn:r[5]||0, x:r[6], src:'hx'}); }
  /* 장부: 같은 선수 · 같은 방향의 사건이 이미 있으면(5일 안 · 시각을 모르면 같은 시즌) 건너뛴다 */
  var near=function(e){ return out.some(function(o){ return o.pid===e.pid && (o.cat===FM_HX_K[e.k][0] || (o.k==='rn' && e.k==='rn')) && (e.ap?o.sn===e.sn:Math.abs((o.t||0)-e.t)<5*86400000); }); };
  var L=c.led||{}; for(k in L){ var d=fmHxLedEv(W, k, L[k]); if(d && !near(d)) add(d); }
  /* 시즌 · 트로피 · 시상 */
  Object.keys(h).forEach(function(s){ var x=h[s]||{}, n=+s.slice(1), at=+x.at||fmHxSnT(W, n+1), rk=(x.table||[]).indexOf(cid);
    if(rk>=0) add({key:'S'+n, t:at, sn:n, k:'se', pid:'', o:'', amt:0, x:{rk:rk+1, n:x.table.length, pts:(x.pts||[])[rk]}, src:'hist'});
    if(fmHistChamp(x,cid)) add({key:'Tlg'+n, t:at+1, sn:n, k:'tr', x:'lg', src:'hist'}); if(fmHistCup(x, cid)) add({key:'Tcup'+n, t:at+1, sn:n, k:'tr', x:'cup', src:'hist'}); if(x.cl && x.cl===cid) add({key:'Tcl'+n, t:at+1, sn:n, k:'tr', x:'cl', src:'hist'});
    var aw=x.aw||{}; ['p','y','g','a','k'].forEach(function(q){ var y=aw[q]; if(y && y[1]===cid) add({key:'A'+q+n, t:at+2, sn:n, k:'aw', pid:y[0], x:{a:q, v:y[2]}, src:'hist'}); });
    if(aw.m && aw.m[0]===cid) add({key:'Am'+n, t:at+2, sn:n, k:'aw', x:{a:'m', nm:aw.m[1]}, src:'hist'});
    (aw.xi||[]).forEach(function(y, j){ if(y && y[1]===cid) add({key:'Ax'+n+'_'+j, t:at+3, sn:n, k:'aw', pid:y[0], x:{a:'xi', pos:y[2]}, src:'hist'}); }); });
  fmEvrAll(W).forEach(function(r){ if(r.cid!==cid) return; var e0=r.k==='N'?W.world.ev:W.world.cw, at=(e0 && +e0.sn===r.sn && +e0.at) || +(h['s'+r.sn]||{}).at || fmHxSnT(W, r.sn+1); add({key:'E'+r.k+r.sn, t:at, sn:r.sn, k:'evt', x:r, src:'hist'}); if(r.fin==='ch') add({key:'Te'+r.k+r.sn, t:at+1, sn:r.sn, k:'tr', x:r.k==='N'?'ev':'cw', src:'hist'}); });      /* v0.77.1 시즌 뒤 대회 */
  Object.keys(h).forEach(function(s){ var n=+s.slice(1); if(h[s] && h[s].sc===cid) add({key:'Tsc'+n, t:fmHxSnT(W, n)+3600000, sn:n, k:'tr', x:'sc', ap:1, src:'hist'}); });
  for(k in L){ var m=/^scup\|(\d+)$/.exec(k); if(m && +L[k]>0 && (h['s'+m[1]]||{}).sc!==cid) add({key:'Tsc'+m[1], t:fmHxSnT(W, +m[1])+3600000, sn:+m[1], k:'tr', x:'sc', ap:1, src:'led'}); }
  /* 업적 · 감독 부임 */
  var ach=c.ach||{}; if(typeof FM_ACH!=='undefined') FM_ACH.forEach(function(a){ var t=+ach[a[0]]; if(t>0) add({key:'H'+a[0], t:t, k:'ach', x:{id:a[0], nm:a[1], d:a[2]}, src:'ach'}); });
  if(c.mgr && c.mgr.at) add({key:'M'+c.mgr.at, t:+c.mgr.at, k:'mg', x:{nm:c.mgr.n||''}, src:'club'});
  return out.sort(function(a,b){ return (b.t||0)-(a.t||0) || (a.key<b.key?-1:1); }); }

/* 걸러 보기: o = {cat, sn, pid, q(선수 이름 일부), sort:'new'|'old'|'amt'} */
function fmHxFilter(evs, o){ o=o||{}; var q=String(o.q||'').trim(); var L=evs.filter(function(e){ if(o.cat && o.cat!=='all' && e.cat!==o.cat) return false; if(o.sn && o.sn!=='all' && e.sn!==+o.sn) return false; if(o.pid && e.pid!==o.pid) return false;
    if(q){ var b=e.pid?fmBase(e.pid):null; if(!b || b.n.indexOf(q)<0) return false; } return true; });
  if(o.sort==='old') L.sort(function(a,b){ return (a.sn-b.sn) || (a.t||0)-(b.t||0); }); else if(o.sort==='amt') L.sort(function(a,b){ return (b.amt||0)-(a.amt||0) || (b.t||0)-(a.t||0); }); else L.sort(function(a,b){ return (b.sn-a.sn) || (b.t||0)-(a.t||0) || (a.key<b.key?-1:1); }); return L; }      /* 최신 · 오래된 순은 시즌별로 묶는다(시즌 넘김 무렵의 시상 · 드래프트가 뒤섞이지 않게) */

/* 선수별: 이 구단을 거쳐 간 선수 → [{pid, now(지금 소속), in, out, fee:{in,out}, n(사건 수), first, last}] */
function fmHxPlayers(W, cid, evs, now){ var by={}, own={}; fmSquad(W, cid, now).forEach(function(p){ own[p.id]=1; by[p.id]={pid:p.id, now:1, ev:[], feeIn:0, feeOut:0}; });
  evs.forEach(function(e){ if(!e.pid || e.cat==='sea' && e.k!=='aw') return; var x=by[e.pid]||(by[e.pid]={pid:e.pid, now:own[e.pid]?1:0, ev:[], feeIn:0, feeOut:0}); x.ev.push(e); var dir=FM_HX_K[e.k][2];
    if(dir>0 && e.amt) x.feeIn+=e.amt; if(dir<0 && e.amt && e.cat==='out') x.feeOut+=e.amt; if(dir>0 && (!x.inT || e.t<x.inT)){ x.inT=e.t; x.inK=e.k; } if(dir<0 && e.cat!=='loan' && (!x.outT || e.t>x.outT)){ x.outT=e.t; x.outK=e.k; } });
  return Object.keys(by).map(function(id){ var x=by[id]; x.feeIn=fmR1(x.feeIn); x.feeOut=fmR1(x.feeOut); x.n=x.ev.length; x.lastT=x.ev.length?x.ev[0].t:0; return x; }); }

/* 시즌 기록: 지난 시즌 경기 결과(res) 또는 시즌 요약(ss)에서 → {rec:[순위, 팀 수, 경기, 승, 무, 패, 득, 실, 승점]|null, pl:{선수:[출전|null, 골, 도움, 최우수]}} */
function fmHxSeasonFromRes(cid, res){ var rec=[0,0,0,0,0,0,0,0,0], pl={}, f, r, any=0, my={};
  var P=function(id){ return pl[id]||(pl[id]=[null,0,0,0]); };
  for(f in (res||{})){ r=res[f]; if(!r || !/^[LCES]/.test(f) || (r.h!==cid && r.a!==cid)) continue; var side=r.h===cid?0:1, gf=side?r.ag:r.hg, ga=side?r.hg:r.ag; any=1;
    if(f.charAt(0)==='L'){ rec[2]++; if(gf>ga) rec[3]++; else if(gf===ga) rec[4]++; else rec[5]++; rec[6]+=gf||0; rec[7]+=ga||0; }
    (r.sc||[]).forEach(function(s){ if(s[1]!==side) return; if(s[2]){ P(s[2])[1]++; my[s[2]]=1; } if(s[3]){ P(s[3])[2]++; my[s[3]]=1; } }); if(r.mom && r.win===side) P(r.mom)[3]++; }
  rec[8]=rec[3]*3+rec[4]; return any?{rec:rec, pl:pl, src:'res'}:null; }
function fmHxSeasonSS(hx, sn){ hx=hx||{}; for(var k in hx){ var r=hx[k]; if(r && r[1]==='ss' && r[5]===sn && r[6]) return {rec:r[6].r, pl:(function(o){ var x={}; for(var id in o) x[id]=o[id].slice(); return x; })(r[6].pl||{}), src:'ss'}; } return null; }

/* 구단 기록장 문서: 화면은 FMS.HX[구단](따로 받은 fm_hx 문서), 시험 · 서버는 W.hx[구단] — 옛 방식(구단 문서 안 hx)도 함께 읽는다 */
function fmHxDoc(W, cid){ var c=W.clubs[cid]||{}, d=(W.hx&&W.hx[cid])||(typeof FMS!=='undefined' && FMS.HX && FMS.HX[cid])||null; return c.hx?Object.assign({}, c.hx, d||{}):(d||{}); }
/* 저장 직전: 구단 패치의 hx 를 fm_hx 문서 패치로 떼어 낸다 (기기 FMS.split · 서버 fmTickSplit 둘 다) — 구단 문서를 가볍게(평소 동기화 크기 그대로) */
function fmHxSplit(ps){ var out=[], add={}; (ps||[]).forEach(function(p){ if(!p) return; if(p.coll!=='fm_club' || !p.patch || !p.patch.hx){ out.push(p); return; } var q={}, k; for(k in p.patch) if(k!=='hx') q[k]=p.patch[k];
    add[p.id]=fmMerge(add[p.id]||{}, p.patch.hx); if(Object.keys(q).length) out.push({coll:p.coll, id:p.id, patch:q}); });
  Object.keys(add).forEach(function(cid){ out.push({coll:'fm_hx', id:cid, patch:add[cid]}); }); return out; }

/* ───────── v0.14 (로직): 전술 프리셋 · 선발 추천 · 마감 알림 ─────────
   1 전술 프리셋: 구단마다 이름 붙인 전술(포메이션 · 지시 · 역할 · 키커 · 선발 · 교체 명단)을 최대 FM_TP_MAX개 저장하고,
     상대 구단마다 하나를 정해 두면 그 상대와의 모든 경기(내가 시작 · 상대가 시작 · 코치 자동 · 서버 정산)에 그 전술로 뛴다.
     club.tps[id] = {nm, tac, xi, bn, t} · club.tpo[상대 cid] = 프리셋 id (없으면 「기본 전술」 = club.tac · xi · bn)
   2 선발 추천: 부상 · 징계 · 컨디션 · 경기 감각 · 출전 약속 · 출전 불만 위험까지 보고 선발 11명 · 교체 9명을 고른다
   3 마감 알림: 공식 경기 마감(챔스 단계 · 슈퍼컵 · 리그 시즌) · 밀린 경매 · 시즌 끝 계약 만료를 받은편지함에 넣는다.
     받은편지함 새 소식은 DB 트리거가 휴대폰 알림으로 보낸다(공식 경기 · 이적 · 거래 · 구단 소식 종류). 키가 정해져 있어 한 번만 들어간다 */

/* ── 1. 전술 프리셋 ── */
var FM_TP_MAX=5, FM_TP_NM=12;
function fmTpList(c){ var o=(c&&c.tps)||{}, out=[]; for(var k in o){ var t=o[k]; if(t && t.tac && k.charAt(0)!=='_') out.push({id:k, nm:t.nm||'프리셋', tac:t.tac, xi:t.xi||[], bn:t.bn||[], t:+t.t||0}); } return out.sort(function(a,b){ return a.t-b.t || (a.id<b.id?-1:1); }); }
function fmTpOf(c, id){ var t=id && c && c.tps && c.tps[id]; return t && t.tac?{id:id, nm:t.nm||'프리셋', tac:t.tac, xi:t.xi||[], bn:t.bn||[], t:+t.t||0}:null; }
/* ── v0.40 선발 11명 · 교체 명단은 모든 전술(기본 전술 · 프리셋)이 함께 쓴다 ──
   프리셋마다 다른 것은 전술(포메이션 · 지시 · 역할 · 키커)과 「누가 어느 자리에 서는가」뿐이다. 그래야 경기 중에 프리셋을 바꿔도 같은 11명이 자리만 옮긴다(engine.js fmMatchPreset).
   club.xi(기본 전술의 자리 배열)의 11명이 기준. club.tps[id].xi 는 그 11명을 그 프리셋 포메이션에 놓은 배열이고, 교체 명단은 club.bn 하나(tps[id].bn 은 더 쓰지 않는다).
   · fmBaseXi(c, pls): 기본 전술의 선발 11명(빈 자리 · 떠난 선수는 화면과 같은 방법으로 채운다)
   · fmTpSeat(set, pxi, slots, by): 자리 배열 pxi 를 선발 set 에 맞춘다 — set 에 있는 선수는 제자리, 나머지 자리에는 아직 앉지 못한 set 선수를 그 자리에 잘 맞는 순으로
   · fmTpSpread(old, nw, pxi, slots, by): 한 전술에서 선발을 old → nw 로 고쳤을 때 다른 전술의 자리 배열 — 나간 선수의 자리에 그 대신 들어온 선수를 앉히고, 나머지는 fmTpSeat
   · fmTpMig: 예전에 프리셋마다 다른 선발을 쓰던 구단을 한 번 맞춘다(club.tpv=2) */
function fmBaseXi(c, pls){ var by={}, seen={}, i; (pls||[]).forEach(function(p){ by[p.id]=p; }); var slots=fmSlots(Object.assign({}, FM_TAC0, c.tac||{})), xi=(c.xi||[]).slice(0,11); for(i=0;i<11;i++){ if(!by[xi[i]] || seen[xi[i]]) xi[i]=null; else seen[xi[i]]=1; }
  if(xi.filter(Boolean).length<11){ var au=fmAutoXI(pls, slots), cand=au.xi.concat(au.bn, pls.map(function(p){ return p.id; })).filter(function(id){ return id && !seen[id]; }); for(i=0;i<11;i++) if(!xi[i]){ var id=cand.shift(); while(id && seen[id]) id=cand.shift(); xi[i]=id||null; if(id) seen[id]=1; } }
  return xi; }
function fmTpSeat(set, pxi, slots, by){ var S={}, used={}, xi=[], rest=[], free=[], i; (set||[]).forEach(function(id){ if(id && (!by || by[id])) S[id]=1; });
  for(i=0;i<11;i++){ var id=(pxi||[])[i]; if(id && S[id] && !used[id]){ xi[i]=id; used[id]=1; } else { xi[i]=null; free.push(i); } }
  (set||[]).forEach(function(id){ if(S[id] && !used[id] && rest.indexOf(id)<0) rest.push(id); });
  while(free.length && rest.length){ var bs=-1e9, bi=0, bj=0; free.forEach(function(si,a){ rest.forEach(function(id,b){ var p=by&&by[id], sc=p?fmSlotScore(p, (slots[si]||slots[0])[0]):0; if(sc>bs){ bs=sc; bi=a; bj=b; } }); }); xi[free[bi]]=rest[bj]; free.splice(bi,1); rest.splice(bj,1); }
  return xi; }
function fmTpSpread(old, nw, pxi, slots, by){ var inO={}, inN={}, pair={}, i; (old||[]).forEach(function(id){ if(id) inO[id]=1; }); (nw||[]).forEach(function(id){ if(id) inN[id]=1; });
  for(i=0;i<11;i++){ var r=(old||[])[i], a=(nw||[])[i]; if(r && a && r!==a && !inN[r] && !inO[a]) pair[r]=a; }
  return fmTpSeat(nw, (pxi||[]).map(function(id){ return (id && pair[id])||id; }), slots, by); }
/* 그 프리셋으로 뛸 때의 선발 자리 배열 */
function fmTpXi(c, T, pls){ var by={}; (pls||[]).forEach(function(p){ by[p.id]=p; }); return fmTpSeat(fmBaseXi(c, pls), T.xi, fmSlots(Object.assign({}, FM_TAC0, T.tac||{})), by); }
function fmTpMig(W, now){ var out=[]; for(var cid in W.clubs){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || c.tpv===2) continue; var L=fmTpList(c), p={tpv:2}, moved=0;
    if(L.length){ var pls=fmSquad(W,cid,now), by={}; pls.forEach(function(q){ by[q.id]=q; }); var set=(c.xi||[]).filter(function(id){ return id && by[id]; });
      if(set.length>=11) L.forEach(function(t){ var nx=fmTpSeat(set, t.xi, fmSlots(Object.assign({}, FM_TAC0, t.tac)), by), d=0; for(var i=0;i<11;i++) if((t.xi[i]||null)!==(nx[i]||null)) d++; if(d){ (p.tps=p.tps||{})[t.id]={xi:nx}; moved+=d; } });
      if(moved) p.inbox=fmMsg(now, 'squad', '전술 프리셋의 선발이 기본 전술과 같은 11명으로 통일됐습니다 — 프리셋마다 다르던 자리 '+moved+'곳을 기본 전술의 선수로 바꿨습니다(자리는 그 프리셋 포메이션에 맞게). 이제 선발 · 교체 명단을 바꾸면 모든 프리셋에 함께 적용되고, 경기 중에도 프리셋을 바꿀 수 있습니다.'); }
    out.push({coll:'fm_club', id:cid, patch:p}); } return out; }
/* 이 상대와 뛸 때 쓸 프리셋 (없으면 null → 기본 전술) */
function fmTpFor(c, vs){ if(!c || c.ai || c.virt || !vs) return null; return fmTpOf(c, (c.tpo||{})[vs]); }
function fmTpNameOk(nm){ nm=String(nm||'').trim(); if(!nm) return '이름을 적어 주세요'; if(nm.length>FM_TP_NM) return '이름은 '+FM_TP_NM+'자까지입니다'; return ''; }
/* 전술 복사: 경기 계획(gp)은 전술마다가 아니라 구단에 하나라 옮기지 않는다(v0.73) */
function fmTacCp(t){ var o=JSON.parse(JSON.stringify(t)); delete o.gp; return o; }
/* 새 프리셋: src(기본 또는 다른 프리셋)의 전술 · 선발을 복사 */
function fmTpNew(W, me, nm, src, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; var e=fmTpNameOk(nm); if(e) return {err:e}; nm=String(nm).trim();
  var L=fmTpList(c); if(L.length>=FM_TP_MAX) return {err:'프리셋은 '+FM_TP_MAX+'개까지 저장할 수 있습니다'}; if(L.some(function(t){ return t.nm===nm; })) return {err:'같은 이름의 프리셋이 있습니다'};
  var S=src?fmTpOf(c, src):null, id='t'+now.toString(36), q={tps:{}}; q.tps[id]={nm:nm, tac:fmTacCp(S?S.tac:(c.tac||FM_TAC0)), xi:(S?S.xi:(c.xi||[])).slice(0,11), t:now};      /* v0.40 교체 명단은 모든 전술이 함께 쓴다(club.bn) */
  return {patches:[{coll:'fm_club', id:me, patch:q}], id:id}; }
function fmTpRename(W, me, id, nm){ var c=W.clubs[me]; if(!fmTpOf(c,id)) return {err:'없는 프리셋입니다'}; var e=fmTpNameOk(nm); if(e) return {err:e}; nm=String(nm).trim(); if(fmTpList(c).some(function(t){ return t.id!==id && t.nm===nm; })) return {err:'같은 이름의 프리셋이 있습니다'}; var q={tps:{}}; q.tps[id]={nm:nm}; return {patches:[{coll:'fm_club', id:me, patch:q}]}; }
/* 지우면 그 프리셋을 쓰던 상대는 기본 전술로 */
function fmTpDel(W, me, id){ var c=W.clubs[me]; if(!fmTpOf(c,id)) return {err:'없는 프리셋입니다'}; var q={tps:{}, tpo:{}}, n=0; q.tps[id]=null; for(var k in (c.tpo||{})) if(c.tpo[k]===id){ q.tpo[k]=null; n++; } if(!n) delete q.tpo; return {patches:[{coll:'fm_club', id:me, patch:q}], n:n}; }
/* 상대별 자동 적용: id 가 '' 이면 기본 전술 */
function fmTpMap(W, me, vs, id){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; if(!W.clubs[vs] || vs===me) return {err:'상대가 없습니다'}; if(id && !fmTpOf(c,id)) return {err:'없는 프리셋입니다'}; var q={tpo:{}}; q.tpo[vs]=id||null; return {patches:[{coll:'fm_club', id:me, patch:q}]}; }
/* 프리셋 → 기본 전술로 불러오기 / 기본 전술 → 프리셋에 덮어쓰기 */
function fmTpLoad(W, me, id){ var c=W.clubs[me], t=fmTpOf(c,id); if(!t) return {err:'없는 프리셋입니다'}; return {patches:[{coll:'fm_club', id:me, patch:{tac:Object.assign({ck:'', cd:''}, fmTacCp(t.tac))      /* v0.71 예전 프리셋에는 코너킥 작전이 없다 — 앞 전술의 것이 남지 않게 */, xi:t.xi.slice(0,11)}}]}; }
function fmTpSave(W, me, id){ var c=W.clubs[me], t=fmTpOf(c,id); if(!t) return {err:'없는 프리셋입니다'}; var q={tps:{}}; q.tps[id]={tac:Object.assign({ck:'', cd:''}, fmTacCp(c.tac||FM_TAC0)), xi:(c.xi||[]).slice(0,11)}; return {patches:[{coll:'fm_club', id:me, patch:q}]}; }
/* 상대별 적용 현황 [{vs, id, nm}] */
function fmTpMaps(c){ var out=[], o=(c&&c.tpo)||{}; for(var k in o){ var t=fmTpOf(c, o[k]); if(t) out.push({vs:k, id:t.id, nm:t.nm}); } return out; }

/* ── 2. 선발 추천 ── */
/* 출전 필요도 u (0 = 없음): 약속을 지켜야 하거나 · 불만이 있거나 · 이번에 못 뛰면 불만이 생기는 선수. 이적 요청은 뛰어도 풀리지 않아 0 */
function fmRotNeed(W, me, p, now){ var d=p.d||{}; if(d.loan || p.inj || p.sus) return {u:0, why:''};
  if(d.prom){ var need=Math.max(0, d.prom.need-d.prom.got); if(need>0) return {u:need>=d.prom.left?3:2, why:'출전 약속 — 남은 '+d.prom.left+'경기 중 '+need+'번 더'}; }
  if(d.req) return {u:0, why:''}; if(d.cp) return d.cp[1]>=2?{u:2.5, why:'감독과 갈등 — 뛰어야 풀림'}:{u:2, why:'출전 불만 — 30분 이상 뛰면 풀림'};
  var sl=fmUgInfo(W, me, p, now).left; if(sl<=1) return {u:1.5, why:'이번에도 못 뛰면 출전 불만'}; if(sl<=2) return {u:.5, why:'2경기 안에 뛰어야 불만 없음'}; return {u:0, why:''}; }
var FM_ROT_U=.035, FM_ROT_KEEP=1.012, FM_ROT_CHEM=.011;      /* 출전 필요도 1당 +3.5% (약속이 위태로우면 +10%) · 지금 그 자리 선수 +1.2% */
function fmRotScore(p, pos, u, keep){ if(!p || p.inj || p.sus) return -1; var s=fmCaAt(p.a,pos)*fmFam(p.pos,pos)*(0.72+0.28*p.cond/100)*(0.96+0.05*(p.sp!=null?p.sp:70)/100); if(p.cond<65) s*=0.94; if(p.rec) s*=0.98; s*=1+FM_ROT_U*(u||0); if(keep) s*=FM_ROT_KEEP; return s; }
/* L: {slots, xi, bn, sq} (화면의 lineup() 과 같은 모양) → {xi, bn, rows:[{i, pos, out, inn, why, whyOut, d}], bench:[{id, why}], left:[{id, why}]} */
function fmRotPlan(W, me, L, now){ var sq=(L.sq||[]).filter(function(p){ return !p.inj && !p.sus; }), by={}, need={}, used={}, xi=[], left=L.slots.map(function(_,i){ return i; });
  (L.sq||[]).forEach(function(p){ by[p.id]=p; }); sq.forEach(function(p){ need[p.id]=fmRotNeed(W, me, p, now); });
  /* v0.17 팀 케미: 지금 선발의 국적 · 클럽 묶음에 들어가는(또는 들어갈) 선수는 그 단계만큼 조금 더 쳐준다 — 추천이 케미를 쉽게 깨지 않게 */
  var chemK={}, hasChem=typeof fmChemCount==='function'; if(hasChem){ var cur=(L.xi||[]).filter(Boolean), cc=fmChemCount(cur); sq.forEach(function(p){ var b=fmChemB(p.id); if(!b) return; var inX=cur.indexOf(p.id)>=0?0:1, t=fmChemNatOk(b)?fmChemTier((cc.nat[b.nat]||0)+inX):0; fmCls(b).forEach(function(c){ t=Math.max(t, fmChemTierC((cc.club[c]||0)+inX, c)); }); if(t) chemK[p.id]=1+FM_ROT_CHEM*t; }); }
  while(left.length){ var bs=-1, bi=-1, bp=null; left.forEach(function(si){ var pos=L.slots[si][0]; sq.forEach(function(p){ if(used[p.id]) return; var s=fmRotScore(p, pos, need[p.id].u, L.xi[si]===p.id)*(chemK[p.id]||1); if(s>bs){ bs=s; bi=si; bp=p; } }); }); if(!bp) break; xi[bi]=bp.id; used[bp.id]=1; left.splice(left.indexOf(bi),1); }
  for(var i=0;i<L.slots.length;i++) if(!xi[i]) xi[i]=null;
  var rest=sq.filter(function(p){ return !used[p.id]; }), bn=[], gk=rest.filter(function(p){ return p.pos[0]==='GK'; }).sort(function(a,b){ return b.ca-a.ca; })[0], bench=[];
  if(gk) bn.push(gk.id);
  rest.filter(function(p){ return need[p.id].u>0 && p.pos[0]!=='GK'; }).sort(function(a,b){ return need[b.id].u-need[a.id].u || b.ca-a.ca; }).forEach(function(p){ if(bn.length<9 && bn.indexOf(p.id)<0){ bn.push(p.id); bench.push({id:p.id, why:need[p.id].why}); } });
  rest.slice().sort(function(a,b){ return b.ca*(0.7+0.3*b.cond/100)-a.ca*(0.7+0.3*a.cond/100); }).forEach(function(p){ if(bn.length<9 && bn.indexOf(p.id)<0 && p.pos[0]!=='GK') bn.push(p.id); });
  var rows=[]; L.slots.forEach(function(s,i){ var o=L.xi[i], n=xi[i]; if(o===n || !n) return; var po=o?by[o]:null, pn=by[n], pos=s[0], w=need[n].u>0?need[n].why:'';
    var wo=!po?'빈 자리':(po.inj?'부상':(po.sus?'징계':(po.cond<65?'컨디션 '+Math.round(po.cond)+'% — 쉬게':(xi.indexOf(o)>=0?'다른 자리로':''))));
    var ca0=po?Math.round(fmCaAt(po.a,pos)*fmFam(po.pos,pos)):0, ca1=Math.round(fmCaAt(pn.a,pos)*fmFam(pn.pos,pos)), moved=!!(po && xi.indexOf(o)>=0), from=L.xi.indexOf(n);
    if(w && po && !po.inj && !po.sus) w+=' · 이 자리 능력 '+ca0+'→'+ca1;
    if(!w) w=from>=0?'자리 이동 ('+L.slots[from][0]+' → '+pos+')':(!po||po.inj||po.sus?'빈 자리를 채움 (이 자리 능력 '+ca1+')':(pn.cond>po.cond+6?'더 쌩쌩함 (컨디션 '+Math.round(po.cond)+'→'+Math.round(pn.cond)+'%)':(moved?'옮긴 선수 자리를 채움 (이 자리 능력 '+ca1+')':(ca1>ca0?'이 자리에 더 맞음 (능력 '+ca0+'→'+ca1+')':'컨디션 · 경기 감각 반영'))));
    rows.push({i:i, pos:pos, out:o||null, inn:n, why:w, whyOut:wo, d:po?Math.round(fmCaAt(pn.a,pos)*fmFam(pn.pos,pos)-fmCaAt(po.a,pos)*fmFam(po.pos,pos)):0}); });
  var lf=sq.filter(function(p){ return need[p.id].u>=1.5 && xi.indexOf(p.id)<0; }).map(function(p){ return {id:p.id, why:need[p.id].why}; });
  var chem=hasChem?{b:fmChemGroups((L.xi||[]).filter(Boolean), 5), a:fmChemGroups(xi.filter(Boolean), 5)}:null;
  return {xi:xi, bn:bn, rows:rows, bench:bench, left:lf, chem:chem}; }

/* ── 3. 마감 알림 ── */
var FM_DUE_EARLY=24, FM_DUE_LATE=3, FM_DUE_AU=60;      /* 공식 경기: 마감 24시간 · 3시간 전 / 경매: 마감 60분 전 */
/* 밤에 조용히(한국 시간 0~8시)에 걸리면 그 전날 밤 11시로 당긴다 — 알림을 켠 기기 대부분이 밤에는 받지 않는다 */
function fmDueAt(t){ var x=new Date(t+9*3600000), h=x.getUTCHours(); if(h>=8) return t; return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate())-9*3600000-3600000; }
function fmDueFmt(t){ var x=new Date(t+9*3600000); return (x.getUTCMonth()+1)+'/'+x.getUTCDate()+' '+('0'+x.getUTCHours()).slice(-2)+':'+('0'+x.getUTCMinutes()).slice(-2); }
function fmDueLeft(ms){ var h=Math.floor(ms/3600000), m=Math.round((ms%3600000)/60000); return h>=1?h+'시간'+(m>=10&&h<6?' '+m+'분':''):Math.max(1,m)+'분'; }
function fmDueAlerts(W, now){ var w=W.world; if(!w || !w.clubs) return []; var sn=w.sn||1, out=[], dl=(w.sAt||0)+(w.set&&w.set.days||21)*86400000, C=null, S=null, cup=null;
  try{ C=fmCLOn(W)?fmCL(W):null; }catch(e){} try{ S=typeof fmSuper==='function'?fmSuper(W):null; }catch(e){} try{ cup=fmCup(W); }catch(e){ cup=[]; }
  var fx=fmFixtures(W), au=fmAuctions(W,true);
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt) return; var ib={}, inb=c.inbox||{}, add=function(key, k, x){ if(!inb[key] && !ib[key]) ib[key]={t:now, k:k, x:x}; };
    /* 공식 경기 마감 — 이른 알림(24시간 전)과 늦은 알림(3시간 전). 늦은 알림 시각이 되면 이른 알림은 건너뛴다 */
    var due=function(tag, dead, txt){ if(!(dead>now)) return; var r2=fmDueAt(dead-FM_DUE_LATE*3600000), r1=fmDueAt(dead-FM_DUE_EARLY*3600000);
      if(now>=r2) add('mdue'+sn+tag+'2', 'match', '⏰ '+txt+' — '+fmDueLeft(dead-now)+' 뒤 마감 ('+fmDueFmt(dead)+'). 지나면 코치가 저장된 전술로 치릅니다');
      else if(now>=r1) add('mdue'+sn+tag+'1', 'match', '📅 '+txt+' — 마감 '+fmDueFmt(dead)+' (약 '+fmDueLeft(dead-now)+' 남음)'); };
    if(C && C.rk[cid]!=null){ var mine=C.all.filter(function(f){ return (f.h===cid||f.a===cid) && !f.res && f.ready && f.h && f.a; });
      if(mine.length){ var st=mine[0].st, n=mine.filter(function(f){ return f.st===st; }).length; due('E'+st, fmCLDead(W, st), '챔피언스리그 '+FM_CL_KR[st]+(n>1?' '+n+'경기가':' 경기가')+' 남았습니다'); } }
    if(S && (S.h===cid||S.a===cid) && !S.res) due('S', S.due, '슈퍼컵이 아직 치러지지 않았습니다');
    var nL=fx.filter(function(f){ return (f.h===cid||f.a===cid) && !fmRes(W,f.fid); }).length, nC=0; (cup||[]).forEach(function(rd){ rd.forEach(function(t){ if((t.h===cid||t.a===cid) && t.h && t.a && !t.res && !t.bye) nC++; }); });
    if(nL+nC) due('L', dl, (nL?'리그 '+nL+'경기':'')+(nL&&nC?' · ':'')+(nC?'컵 '+nC+'경기':'')+'가 남았습니다 (시즌 마감)');
    /* 경매: 마감 60분 전에 아직 밀려 있으면 */
    au.forEach(function(a){ if(!a.b[cid] || !a.top || a.top.cid===cid || !(a.end>now)) return; if(now<fmDueAt(a.end-FM_DUE_AU*60000)) return; var nm=(fmBase(a.pid)||{n:'선수'}).n;
      add('mdueau'+a.key, 'transfer', '⏰ '+nm+' 경매 '+fmDueLeft(a.end-now)+' 뒤 마감 ('+fmDueFmt(a.end)+') — 아직 밀려 있습니다 · 최고 '+fmMoney(a.top.amt)+' / 내 입찰 '+fmMoney(a.b[cid][0])); });
    /* 계약: 시즌 끝(마감 3일 전 또는 내 리그 경기 3개 이하)에 만료되는 선수 — 시즌에 한 번, 밤에는 미룸 */
    var hh=new Date(now+9*3600000).getUTCHours();
    if(hh>=8 && (dl-now<=72*3600000 || nL<=3)){ var ex=fmSquad(W, cid, now).filter(function(p){ return p.ct<=1 && !p.d.loan; }).sort(function(a,b){ return b.ca-a.ca; });
      if(ex.length) add('mdue'+sn+'ct', 'contract', '📝 이번 시즌이 끝나면 계약이 끝나는 선수 '+ex.length+'명 — '+ex.slice(0,3).map(function(p){ return p.n; }).join(', ')+(ex.length>3?' 외 '+(ex.length-3)+'명':'')+'. 재계약하지 않으면 시즌 끝에 떠납니다'); }
    if(Object.keys(ib).length) out.push({coll:'fm_club', id:cid, patch:{inbox:ib}}); });
  return out; }

/* ── 4. 파트너 · 조합 효과 (v0.14.2 듀오 → v0.49.0 조합 · 파트너 / 라인 / 팀) ──
   실제로 함께 큰 성공을 거둔 선수들이 같은 팀에서 함께 선발로 나오면, 그 경기 동안 함께 나온 선수마다 「자기 특성 능력치」 4가지가 오른다(카드 100점 눈금).
   · 파트너 p (듀오 · 트리오): 모두 선발이면 +FM_PT_B.p
   · 라인 l (그 시즌의 수비 · 중원 · 공격 20개): 3명 이상 선발이면 +2 (FM_PT_L)
   · 팀 t (트레블 · 챔스 · 월드컵 · 유로 · 리그 우승 …): 포지션과 상관없이 그 팀 선수가 3 · 5 · 7명 이상 선발이면 +1 · +2 · +3 (FM_PT_T)
     (0.75.0 은 팀을 라인으로 나눴고 0.75.1 은 2 · 4 · 6명 · 라인 없음 → 0.75.2 에서 0.74 의 기준으로 되돌림)
   겹치면 모두 더한다(한 선수가 여러 조합). 한 능력치에 더해지는 조합 몫은 모두 더한다(0.50.2 — 예전 최대 +10). 능력치 한도는 없다 — 팀 케미처럼 맨 마지막에 그대로 얹혀 100을 넘는다(v15 fmChemAllOn).
   특성 능력치(fmPtAt) = 선수의 특성(스피드 · 골 결정력 · 패스 마스터 …)이 올리는 능력치를 큰 순서로 4가지 — 선수마다 다르다(부스케츠: 위치 선정 · 예측력 · 패스 · 판단력).
   모든 구단(감독 · AI · 해외)에 똑같이. 이름은 선수 팩 이름과 같아야 한다(test/v49.js 가 확인) — 팩에 없는 선수는 빼고, 남은 인원이 조건보다 적으면 그 조합은 쓰지 않는다 */
var FM_PT_B={p:3}, FM_PT_L=[[3,2]], FM_PT_T=[[7,3],[5,2],[3,1]], FM_PT_ALL=0.2;      /* FM_PT_ALL: 카드 점수 1 = 세부 능력치 +0.2 (팀 케미 FM_CHEM_ALL 과 같은 눈금) */
var FM_PT_KR={p:'파트너', l:'라인', t:'팀'};
var FM_PT=[
  /* 파트너 — 듀오 · 트리오 (모두 선발) */
  ['p','손케 듀오','토트넘 — 프리미어리그 합작 47골(역대 최다)',['손흥민','해리 케인']],
  ['p','MSN','바르셀로나 — 2015 트레블',['리오넬 메시','루이스 수아레스','네이마르']],
  ['p','메시 · 수아레스','바르셀로나 MSN — 2015 트레블',['리오넬 메시','루이스 수아레스']],['p','메시 · 네이마르','바르셀로나 MSN — 2015 트레블',['리오넬 메시','네이마르']],['p','수아레스 · 네이마르','바르셀로나 MSN — 2015 트레블',['루이스 수아레스','네이마르']],
  ['p','세 얼간이','바르셀로나 중원 — 챔스 우승 2009 · 2011 · 2015, 스페인 2010 월드컵 우승',['차비 에르난데스','안드레스 이니에스타','세르히오 부스케츠']],
  ['p','제토라인','리버풀 — 2007 ~ 2010 제라드와 토레스',['스티븐 제라드','페르난도 토레스']],
  ['p','BBC','레알 마드리드 — 챔스 우승 2014 · 2016 · 2017 · 2018',['가레스 베일','카림 벤제마','크리스티아누 호날두']],
  ['p','호날두 · 벤제마','레알 마드리드 — 챔스 우승 4회',['크리스티아누 호날두','카림 벤제마']],
  ['p','비니시우스 · 벤제마','레알 마드리드 — 2022 챔스 우승',['비니시우스 주니오르','카림 벤제마']],['p','비니시우스 · 벨링엄','레알 마드리드 — 2024 리그 · 챔스 더블',['비니시우스 주니오르','주드 벨링엄']],
  ['p','KCM 중원','레알 마드리드 — 크로스 · 모드리치 · 카세미루, 챔스 3연패(2016 ~ 2018)',['토니 크로스','루카 모드리치','카세미루']],
  ['p','모드리치 · 카세미루','레알 마드리드 중원 — 챔스 3연패',['루카 모드리치','카세미루']],
  ['p','라모스 · 바란','레알 마드리드 센터백 — 챔스 우승 4회',['세르히오 라모스','라파엘 바란']],
  ['p','피케 · 푸욜','바르셀로나 · 스페인 센터백 — 챔스 2009 · 2011, 2010 월드컵 우승',['헤라르드 피케','카를레스 푸욜']],
  ['p','2009 트레블 공격','바르셀로나 — 앙리 · 에투 · 메시',['티에리 앙리','사무엘 에투','리오넬 메시']],
  ['p','앙리 · 베르캄프','아스널 — 2003-04 무패 우승',['티에리 앙리','데니스 베르캄프']],
  ['p','퍼디난드 · 비디치','맨체스터 유나이티드 센터백 — 2008 챔스 우승',['리오 퍼디난드','네마냐 비디치']],
  ['p','2008 맨유 공격','맨체스터 유나이티드 — 호날두 · 루니 · 테베스, 2008 챔스 · 리그 우승',['크리스티아누 호날두','웨인 루니','카를로스 테베스']],
  ['p','램파드 · 드로그바','첼시 — 2012 챔스 우승',['프랭크 램파드','디디에 드로그바']],
  ['p','말디니 · 네스타','AC 밀란 수비 — 챔스 2003 · 2007 우승',['파올로 말디니','알레산드로 네스타']],
  ['p','피를로 · 가투소','AC 밀란 · 이탈리아 중원 — 챔스 2003 · 2007, 2006 월드컵 우승',['안드레아 피를로','젠나로 가투소']],
  ['p','네덜란드 삼총사','AC 밀란 1989 · 1990 유러피언컵, 네덜란드 유로 88 우승',['마르코 판 바스턴','루드 굴리트','프랑크 레이카르트']],
  ['p','3R','브라질 — 2002 월드컵 우승',['호나우두','히바우두','호나우지뉴']],
  ['p','인테르 2010 공격','인테르 — 스네이더르 · 밀리토 · 에투, 2010 트레블',['베슬리 스네이더르','디에고 밀리토','사무엘 에투']],
  ['p','유벤투스 철벽','유벤투스 — 부폰 · 보누치 · 키엘리니, 세리에 A 9연패',['잔루이지 부폰','레오나르도 보누치','조르조 키엘리니']],
  ['p','로베리','바이에른 뮌헨 — 로번 · 리베리, 2013 트레블',['아르연 로번','프랑크 리베리']],
  ['p','레반도프스키 · 뮐러','바이에른 뮌헨 — 2020 트레블',['로베르트 레반도프스키','토마스 뮐러']],
  ['p','홀란 · 더 브라위너','맨체스터 시티 — 2023 트레블',['엘링 홀란','케빈 더 브라위너']],
  ['p','로드리 · 베르나르두','맨체스터 시티 — 2023 트레블',['로드리','베르나르두 실바']],
  ['p','살라 · 마네','리버풀 — 2019 챔스 · 2020 리그 우승',['모하메드 살라','사디오 마네']],
  ['p','반 다이크 · 알리송','리버풀 수비 — 2019 챔스 우승',['반 다이크','알리송']],
  ['p','리버풀 풀백 듀오','리버풀 — 2019 챔스 · 2020 리그 우승',['트렌트 알렉산더아놀드','앤드류 로버트슨']],
  ['p','페드리 · 가비','바르셀로나 중원 — 2023 리그 우승',['페드리','가비']],
  ['p','사카 · 외데고르','아스널 오른쪽 공격 — 에이스와 주장',['부카요 사카','마르틴 외데고르']],
  ['p','오시멘 · 크바라츠헬리아','나폴리 — 2023 세리에 A 우승',['빅터 오시멘','흐비차 크바라츠헬리아']],
  ['p','박지성 · 이영표','PSV 에인트호번 2005 챔스 4강 · 2002 월드컵 4강',['박지성','이영표']],
  ['p','디 스테파노 · 푸스카시','레알 마드리드 — 1960 유러피언컵 결승 7 : 3 (둘이 7골)',['알프레도 디 스테파노','페렌츠 푸스카시']],
  ['p','크루이프 · 네스켄스','아약스 유러피언컵 3연패(1971 ~ 1973) · 토털 풋볼',['요한 크루이프','요한 네스켄스']],
  ['p','펠레 · 가린샤','브라질 — 1958 · 1962 월드컵 우승',['펠레','가린샤']],
  /* 라인 — 그 시즌의 수비 · 중원 · 공격 (3명 이상 선발) */
  ['l','레알 수비 (챔스 3연패)','레알 마드리드 2016 ~ 2018',['케일러 나바스','다니 카르바할','세르히오 라모스','라파엘 바란','마르셀루']],
  ['l','바르사 수비 (2015 트레블)','바르셀로나 2014-15',['테어 슈테겐','다니엘 알베스','헤라르드 피케','하비에르 마스체라노','조르디 알바']],
  ['l','맨유 수비 (2008 챔스)','맨체스터 유나이티드 2007-08',['에드윈 판 데르 사르','웨스 브라운','리오 퍼디난드','네마냐 비디치','파트리스 에브라']],
  ['l','인테르 수비 (2010 트레블)','인테르 2009-10',['줄리우 세자르','마이콩','루시우','월테르 사무엘','하비에르 사네티']],
  ['l','밀란 수비 (2003 · 2007 챔스)','AC 밀란',['디다','카푸','알레산드로 네스타','파올로 말디니']],
  ['l','리버풀 수비 (2019 챔스)','리버풀 2018-19',['알리송','트렌트 알렉산더아놀드','반 다이크','앤드류 로버트슨','조 고메스']],
  ['l','아스널 무패 수비','아스널 2003-04',['옌스 레만','솔 캠벨','콜로 투레','애슐리 콜']],
  ['l','첼시 수비 (무리뉴 2005 · 2006)','첼시 리그 2연패',['페트르 체흐','존 테리','히카르두 카르발류','윌리엄 갈라스']],
  ['l','이탈리아 수비 (2006 월드컵)','이탈리아 2006',['잔루이지 부폰','지안루카 잠브로타','파비오 칸나바로','마르코 마테라치','알레산드로 네스타']],
  ['l','맨유 중원 (1999 트레블)','맨체스터 유나이티드 1998-99',['데이비드 베컴','로이 킨','폴 스콜스','라이언 긱스']],
  ['l','밀란 중원 (2007 챔스)','AC 밀란 2006-07',['안드레아 피를로','젠나로 가투소','클라렌스 세도르프','카카']],
  ['l','아스널 무패 중원','아스널 2003-04',['파트리크 비에이라','질베르투 실바','로베르 피레스','프레드리크 융베리']],
  ['l','첼시 중원 (무리뉴)','첼시 2004 ~ 2006',['클로드 마켈렐레','프랭크 램파드','마이클 에시엔','조 콜']],
  ['l','맨시티 중원 (2023 트레블)','맨체스터 시티 2022-23',['로드리','케빈 더 브라위너','베르나르두 실바','일카이 귄도안']],
  ['l','독일 중원 (2014 월드컵)','독일 2014',['바스티안 슈바인슈타이거','토니 크로스','사미 케디라','메수트 외질']],
  ['l','PSG 중원 (2025 트레블)','파리 생제르맹 2024-25',['비티냐','주앙 네베스','파비안 루이스']],
  ['l','PSG 공격 (2025 트레블)','파리 생제르맹 2024-25',['우스만 뎀벨레','흐비차 크바라츠헬리아','데지레 두에']],
  ['l','바이에른 공격 (2013 트레블)','바이에른 뮌헨 2012-13',['아르연 로번','프랑크 리베리','토마스 뮐러']],
  ['l','레알 공격 (2024 더블)','레알 마드리드 2023-24',['비니시우스 주니오르','주드 벨링엄','호드리구']],
  ['l','바이에른 유러피언컵 3연패','바이에른 뮌헨 1974 ~ 1976',['프란츠 베켄바워','게르트 뮐러','제프 마이어','카를하인츠 루메니게']]];
/* 우승 · 기억할 만한 팀 [이름, 기록, 선수들(골키퍼 → 공격수 순)] */
var FM_PT_SQ=[
  ['2009 바르셀로나 트레블','라리가 · 코파 델 레이 · 챔스','빅토르 발데스,카를레스 푸욜,헤라르드 피케,다니엘 알베스,에리크 아비달,라파엘 마르케스,차비 에르난데스,안드레스 이니에스타,세르히오 부스케츠,야야 투레,리오넬 메시,티에리 앙리,사무엘 에투,페드로'],
  ['2011 바르셀로나 챔스','라리가 · 챔스','빅토르 발데스,다니엘 알베스,헤라르드 피케,하비에르 마스체라노,카를레스 푸욜,에리크 아비달,세르히오 부스케츠,차비 에르난데스,안드레스 이니에스타,리오넬 메시,다비드 비야,페드로'],
  ['2015 바르셀로나 트레블','라리가 · 코파 델 레이 · 챔스','테어 슈테겐,다니엘 알베스,헤라르드 피케,하비에르 마스체라노,조르디 알바,세르히오 부스케츠,안드레스 이니에스타,차비 에르난데스,리오넬 메시,루이스 수아레스,네이마르,페드로'],
  ['2006 바르셀로나 챔스','라리가 · 챔스','빅토르 발데스,카를레스 푸욜,라파엘 마르케스,조반니 판 브롱크호르스트,데쿠,차비 에르난데스,안드레스 이니에스타,마르크 판 보멀,호나우지뉴,사무엘 에투,리오넬 메시,헨리크 라르손'],
  ['2014 레알 라 데시마','챔스 10번째 우승','이케르 카시야스,다니 카르바할,세르히오 라모스,라파엘 바란,페페,마르셀루,사비 알론소,루카 모드리치,앙헬 디 마리아,사미 케디라,이스코,크리스티아누 호날두,카림 벤제마,가레스 베일,알바로 모라타'],
  ['레알 챔스 3연패','레알 마드리드 2016 · 2017 · 2018 챔스','케일러 나바스,다니 카르바할,세르히오 라모스,라파엘 바란,마르셀루,페페,카세미루,토니 크로스,루카 모드리치,이스코,마테오 코바치치,크리스티아누 호날두,카림 벤제마,가레스 베일,루카스 바스케스'],
  ['2022 레알 더블','라리가 · 챔스','쿠르투아,다니 카르바할,에데르 밀리탕,다비드 알라바,페를랑 멘디,마르셀루,루카스 바스케스,카세미루,토니 크로스,루카 모드리치,페데리코 발베르데,에두아르도 카마빙가,다니 세바요스,이스코,카림 벤제마,비니시우스 주니오르,호드리구,에덴 아자르,가레스 베일'],
  ['2024 레알 더블','라리가 · 챔스','쿠르투아,안드리 루닌,다니 카르바할,안토니오 뤼디거,에데르 밀리탕,다비드 알라바,페를랑 멘디,프란 가르시아,루카스 바스케스,오렐리앵 추아메니,에두아르도 카마빙가,토니 크로스,루카 모드리치,페데리코 발베르데,다니 세바요스,비니시우스 주니오르,주드 벨링엄,호드리구,브라힘 디아스,아르다 귈러,호셀루'],
  ['갈락티코','레알 마드리드 2002-03 라리가 우승','이케르 카시야스,페르난도 이에로,호베르투 카를루스,클로드 마켈렐레,구티,지네딘 지단,루이스 피구,라울,호나우두'],
  ['1999 맨유 트레블','프리미어리그 · FA컵 · 챔스','피터 슈마이켈,게리 네빌,야프 스탐,웨스 브라운,데이비드 베컴,로이 킨,폴 스콜스,라이언 긱스,드와이트 요크,올레 군나르 솔샤르'],
  ['2008 맨유 챔스','프리미어리그 · 챔스','에드윈 판 데르 사르,웨스 브라운,리오 퍼디난드,네마냐 비디치,파트리스 에브라,게리 네빌,존 오셰이,폴 스콜스,마이클 캐릭,라이언 긱스,박지성,오언 하그리브스,대런 플레처,크리스티아누 호날두,웨인 루니,카를로스 테베스,나니'],
  ['아스널 무패 우승','2003-04 프리미어리그 38경기 무패','옌스 레만,솔 캠벨,콜로 투레,애슐리 콜,파트리크 비에이라,질베르투 실바,로베르 피레스,프레드리크 융베리,데니스 베르캄프,티에리 앙리'],
  ['무리뉴의 첼시','2005 · 2006 프리미어리그 2연패','페트르 체흐,존 테리,히카르두 카르발류,윌리엄 갈라스,클로드 마켈렐레,프랭크 램파드,마이클 에시엔,조 콜,다미앵 더프,아르연 로번,디디에 드로그바'],
  ['2012 첼시 챔스','챔스 첫 우승','페트르 체흐,브라니슬라프 이바노비치,존 테리,애슐리 콜,존 오비 미켈,프랭크 램파드,마이클 에시엔,플로랑 말루다,페르난도 토레스,디디에 드로그바'],
  ['이스탄불의 기적','리버풀 2005 챔스 우승 (0 : 3 → 3 : 3)','제이미 캐러거,사미 히피아,존 아르네 리세,스티븐 제라드,사비 알론소'],
  ['2019 리버풀 챔스','챔스 · 2020 프리미어리그','알리송,트렌트 알렉산더아놀드,반 다이크,앤드류 로버트슨,조 고메스,모하메드 살라,사디오 마네'],
  ['2023 맨시티 트레블','프리미어리그 · FA컵 · 챔스','에데르송,카일 워커,후벵 디아스,존 스톤스,네이선 아케,마누엘 아칸지,리코 루이스,로드리,케빈 더 브라위너,일카이 귄도안,베르나르두 실바,칼빈 필립스,엘링 홀란,잭 그릴리쉬,리야드 마레즈,필 포든,훌리안 알바레스'],
  ['2013 바이에른 트레블','분데스리가 · DFB 포칼 · 챔스','마누엘 노이어,필립 람,제롬 보아텡,다비드 알라바,바스티안 슈바인슈타이거,토니 크로스,아르연 로번,프랑크 리베리,토마스 뮐러'],
  ['2020 바이에른 트레블','분데스리가 · DFB 포칼 · 챔스','마누엘 노이어,뱅자맹 파바르,제롬 보아텡,다비드 알라바,알폰소 데이비스,뤼카 에르난데스,조슈아 키미히,레온 고레츠카,코랑탱 톨리소,로베르트 레반도프스키,토마스 뮐러,세르주 그나브리,킹슬레 코망,이반 페리시치'],
  ['2010 인테르 트레블','세리에 A · 코파 이탈리아 · 챔스','줄리우 세자르,마이콩,루시우,월테르 사무엘,하비에르 사네티,마르코 마테라치,에스테반 캄비아소,베슬리 스네이더르,디에고 밀리토,사무엘 에투'],
  ['2003 밀란 챔스','AC 밀란 챔스 우승','디다,알레산드로 네스타,파올로 말디니,안드레아 피를로,젠나로 가투소,클라렌스 세도르프,후이 코스타,안드리 셰브첸코,필리포 인자기,히바우두'],
  ['2007 밀란 챔스','AC 밀란 챔스 우승','디다,카푸,알레산드로 네스타,파올로 말디니,안드레아 피를로,젠나로 가투소,클라렌스 세도르프,카카,필리포 인자기'],
  ['사키의 밀란','AC 밀란 1989 · 1990 유러피언컵 2연패','프랑코 바레시,파올로 말디니,프랑크 레이카르트,루드 굴리트,마르코 판 바스턴'],
  ['유벤투스 9연패','2012 ~ 2020 세리에 A','잔루이지 부폰,조르조 키엘리니,레오나르도 보누치,마테이스 더 리흐트,주앙 칸셀루,보이치에흐 슈체스니,안드레아 피를로,아르투로 비달,클라우디오 마르키시오,사미 케디라,로드리고 벤탄쿠르,카를로스 테베스,파울로 디발라,곤살로 이과인,크리스티아누 호날두'],
  ['1995 아약스 챔스','챔스 우승','에드윈 판 데르 사르,프랑크 레이카르트,클라렌스 세도르프,에드가 다비즈,야리 리트마넨,파트리크 클라위버르트'],
  ['2014 아틀레티코','라리가 우승','쿠르투아,디에고 고딘,필리페 루이스,코케,다비드 비야'],
  ['클롭의 도르트문트','2011 · 2012 분데스리가 2연패','마츠 후멜스,일카이 귄도안,로베르트 레반도프스키,이반 페리시치'],
  ['2024 레버쿠젠 무패','분데스리가 무패 우승 · DFB 포칼','루카스 흐라데키,알레한드로 그리말도,제레미 프림퐁,요나탄 타,에드몽 탑소바,피에로 인카피에,오딜롱 코수누,요시프 스타니시치,그라니트 자카,플로리안 비르츠,로베르트 안드리히,엑세키엘 팔라시오스,빅토르 보니페이스,파트리크 시크,보르하 이글레시아스'],
  ['2023 나폴리 스쿠데토','세리에 A 우승 (33년 만)','알렉스 메렛,조반니 디 로렌초,김민재,아미르 라흐마니,마티아스 올리베라,스타니슬라프 로보트카,잠보 앙귀사,피오트르 지엘린스키,빅터 오시멘,흐비차 크바라츠헬리아,마테오 폴리타노,자코모 라스파도리'],
  ['2025 PSG 트레블','리그 1 · 쿠프 드 프랑스 · 챔스','돈나룸마,아슈라프 하키미,마르키뉴스,윌리안 파초,누누 멘데스,루카스 베랄두,뤼카 에르난데스,비티냐,주앙 네베스,파비안 루이스,워렌 자이르에메리,이강인,세니 마율루,우스만 뎀벨레,흐비차 크바라츠헬리아,데지레 두에,브래들리 바르콜라,곤살루 하무스'],
  ['2025 토트넘 유로파','유로파리그 우승 (17년 만의 트로피)','굴리엘모 비카리오,페드로 포로,크리스티안 로메로,미키 판 더 펜,데스티니 우도기,케빈 단조,로드리고 벤탄쿠르,파페 마타르 사르,제임스 매디슨,루카스 베리발,아치 그레이,손흥민,도미닉 솔랑케,브레넌 존슨,데얀 쿨루셉스키,히샬리송,마티스 텔'],
  ['2010 스페인 월드컵','월드컵 우승','이케르 카시야스,세르히오 라모스,헤라르드 피케,카를레스 푸욜,페페 레이나,빅토르 발데스,세르히오 부스케츠,사비 알론소,차비 에르난데스,안드레스 이니에스타,세스크 파브레가스,다비드 실바,다비드 비야,페르난도 토레스,페드로,헤수스 나바스'],
  ['유로 2008 스페인','유로 우승','이케르 카시야스,세르히오 라모스,카를레스 푸욜,페페 레이나,마르코스 세나,차비 에르난데스,안드레스 이니에스타,다비드 실바,세스크 파브레가스,사비 알론소,다비드 비야,페르난도 토레스'],
  ['유로 2012 스페인','유로 2연패','이케르 카시야스,세르히오 라모스,헤라르드 피케,조르디 알바,페페 레이나,빅토르 발데스,세르히오 부스케츠,사비 알론소,차비 에르난데스,안드레스 이니에스타,세스크 파브레가스,다비드 실바,페르난도 토레스,페드로,헤수스 나바스'],
  ['유로 2024 스페인','유로 우승','우나이 시몬,다비드 라야,알렉스 레미로,다니 카르바할,로뱅 르 노르망,아이메릭 라포르트,마르크 쿠쿠레야,다니 비비안,알레한드로 그리말도,헤수스 나바스,로드리,파비안 루이스,페드리,다니 올모,마르틴 수비멘디,미켈 메리노,페르민 로페스,알렉스 바에나,라민 야말,니코 윌리엄스,알바로 모라타,미켈 오야르사발,페란 토레스,호셀루,아요세 페레스'],
  ['2014 독일 월드컵','월드컵 우승','마누엘 노이어,필립 람,마츠 후멜스,제롬 보아텡,페어 메르테자커,바스티안 슈바인슈타이거,토니 크로스,사미 케디라,메수트 외질,토마스 뮐러,미로슬라프 클로제,루카스 포돌스키'],
  ['1998 프랑스 월드컵','월드컵 우승','파비앵 바르테즈,릴리앙 튀랑,마르셀 드사이,로랑 블랑,비센테 리자라쥐,디디에 데샹,엠마뉘엘 프티,지네딘 지단,파트리크 비에이라,티에리 앙리,다비드 트레제게,로베르 피레스'],
  ['2018 프랑스 월드컵','월드컵 우승','라파엘 바란,뤼카 에르난데스,뱅자맹 파바르,은골로 캉테,코랑탱 톨리소,앙투안 그리즈만,킬리안 음바페,우스만 뎀벨레,플로리앙 토뱅'],
  ['2022 아르헨티나 월드컵','월드컵 우승','에밀리아노 마르티네스,나우엘 몰리나,크리스티안 로메로,니콜라스 오타멘디,리산드로 마르티네스,니콜라스 탈리아피코,헤로니모 룰리,로드리고 데 파울,엔소 페르난데스,알렉시스 맥알리스터,엑세키엘 팔라시오스,리오넬 메시,앙헬 디 마리아,훌리안 알바레스,라우타로 마르티네스,파울로 디발라'],
  ['2006 이탈리아 월드컵','월드컵 우승','잔루이지 부폰,지안루카 잠브로타,파비오 칸나바로,마르코 마테라치,알레산드로 네스타,안드레아 피를로,젠나로 가투소,다니엘레 데 로시,마우로 카모라네시,프란체스코 토티,알레산드로 델 피에로,루카 토니,필리포 인자기'],
  ['유로 2020 이탈리아','유로 우승','돈나룸마,조반니 디 로렌초,레오나르도 보누치,조르조 키엘리니,레오나르도 스피나촐라,알레산드로 바스토니,프란체스코 아체르비,알렉스 메렛,조르지뉴,니콜로 바렐라,마누엘 로카텔리,브라이언 크리스탄테,페데리코 키에사,치로 임모빌레,도메니코 베라르디,자코모 라스파도리'],
  ['2002 브라질 월드컵','월드컵 우승','카푸,루시우,호베르투 카를루스,디다,질베르투 실바,카카,호나우두,히바우두,호나우지뉴'],
  ['유로 2016 포르투갈','유로 우승','페페,히카르두 카르발류,라파엘 게헤이루,안토니 로페스,크리스티아누 호날두,나니'],
  ['유로 88 네덜란드','유로 우승','로날트 쿠만,프랑크 레이카르트,루드 굴리트,마르코 판 바스턴'],
  ['1990 서독 월드컵','월드컵 우승','로타어 마테우스,안드레아스 브레메,위르겐 클린스만'],
  ['2002 월드컵 4강 신화','대한민국 — 월드컵 4강','이운재,홍명보,최진철,김태영,이영표,송종국,김병지,이민성,박지성,유상철,김남일,이을용,안정환,설기현,황선홍,이천수,차두리,최용수']];
FM_PT_SQ.forEach(function(q){ FM_PT.push(['t', q[0], q[1], q[2].split(',')]); });
var FM_DUO_AT={GK:['ref','han','one','com'], DF:['pos','ant','mar','tea'], MF:['pas','vis','dec','tea'], FW:['fin','otb','fir','tea']};      /* 특성이 모자랄 때 채우는 자리별 핵심 능력치 */
var FM_PT_IX=null;
function fmPtIx(){ var ids=((typeof FM_PACK_IDS!=='undefined'&&FM_PACK_IDS)||[]).concat((typeof FM_LEG_IDS!=='undefined'&&FM_LEG_IDS)||[]);      /* 전설로 옮긴 선수도 */
  if(FM_PT_IX && FM_PT_IX.n===ids.length) return FM_PT_IX; var by={}, ix={n:ids.length, list:[], of:{}, miss:[]};
  ids.forEach(function(id){ var b=FM_BASE[id]; if(b && !by[b.n]) by[b.n]=id; });
  FM_PT.forEach(function(d){ var m=d[3].map(function(nm){ return by[nm]; }), ok=m.filter(Boolean); d[3].forEach(function(nm, j){ if(!m[j]) ix.miss.push(d[1]+': '+nm); });
    if(d[0]==='p'?(ok.length<m.length || ok.length<2):ok.length<fmPtSt({k:d[0]}).slice(-1)[0][0]) return;
    var c={i:ix.list.length, k:d[0], n:d[1], w:d[2], ids:ok}; ix.list.push(c); ok.forEach(function(id){ (ix.of[id]=ix.of[id]||[]).push(c.i); }); });
  FM_PT_IX=ix; return ix; }
/* 이 선수가 속한 조합 [{i,k,n,w,ids}] */
function fmPtOf(id){ var ix=fmPtIx(); return (ix.of[id]||[]).map(function(i){ return ix.list[i]; }); }
/* 함께 선발로 나온 인원 n → 한 사람이 받는 몫 (0이면 발동 안 함) · 다음 단계 인원 */
function fmPtSt(c){ return c.k==='l'?FM_PT_L:FM_PT_T; }
function fmPtVal(c, n){ if(c.k==='p') return n>=c.ids.length?FM_PT_B.p:0; var S=fmPtSt(c); for(var i=0;i<S.length;i++) if(n>=S[i][0]) return S[i][1]; return 0; }
function fmPtNeed(c, n){ if(c.k==='p') return c.ids.length; var S=fmPtSt(c); for(var i=S.length-1;i>=0;i--) if(n<S[i][0] && S[i][0]<=c.ids.length) return S[i][0]; return 0; }
function fmPtMax(c){ return fmPtVal(c, c.ids.length); }
/* 특성 능력치: 선수 특성(FM_TR)이 올리는 능력치를 큰 순서로 4가지(앞 특성일수록 조금 더 무겁게). 골키퍼는 골키퍼 능력치에서, 필드 선수는 골키퍼 전용을 빼고. 모자라면 자리별 핵심 능력치로 채운다 */
var FM_PT_GKX=['ref','han','one','aer','kic','com'], FM_PT_GKOK=['ref','han','one','aer','kic','com','cmp','ant','dec','agi','pas','ldr'], FM_PT_AT={};
function fmDuoGrp(pos){ return pos==='GK'?'GK':(['CB','LB','RB'].indexOf(pos)>=0?'DF':(['DM','CM'].indexOf(pos)>=0?'MF':'FW')); }
function fmPtAt(id){ if(FM_PT_AT[id]) return FM_PT_AT[id]; var b=fmBase(id); if(!b) return []; var gk=b.pos[0]==='GK', sc={}, ord=[];
  (b.tr||[]).forEach(function(t, j){ var m=FM_TR[t], f=[1,.85,.7,.6][j]||.5, k; if(!m) return; for(k in m){ if(gk?FM_PT_GKOK.indexOf(k)<0:FM_PT_GKX.indexOf(k)>=0) continue; if(sc[k]==null){ sc[k]=0; ord.push(k); } sc[k]+=m[k]*f; } });
  var L=ord.slice().sort(function(a,c){ return (sc[c]-sc[a]) || (ord.indexOf(a)-ord.indexOf(c)); }).slice(0,4);
  FM_DUO_AT[fmDuoGrp(b.pos[0])].forEach(function(k){ if(L.length<4 && L.indexOf(k)<0) L.push(k); });
  return (FM_PT_AT[id]=L); }
/* 경기용 선발 목록(엔진 fmSide 의 on)에 조합 효과를 정한다: x.pt={c:[{i,v,n}], add:{능력치:카드 점수}} — 능력치에 얹는 것은 fmChemAllOn(맨 마지막 · 한도 없음) */
function fmPtOn(on){ var ids={}, done={}, n=0; on.forEach(function(x){ if(x){ ids[x.id]=x; x.pt=null; } });
  on.forEach(function(x){ if(!x) return; fmPtOf(x.id).forEach(function(c){ if(done[c.i]) return; done[c.i]=1; var here=c.ids.filter(function(id){ return ids[id]; }), v=fmPtVal(c, here.length); if(!v) return;
    here.forEach(function(id){ var y=ids[id], P=y.pt||(y.pt={c:[], add:{}}); P.c.push({i:c.i, v:v, n:here.length}); fmPtAt(id).forEach(function(k){ P.add[k]=(P.add[k]||0)+v;      /* v0.50.2 합 한도 없음 */ }); }); }); });
  on.forEach(function(x){ if(x && x.pt) n++; }); return n; }
/* 한 구단의 조합 현황(화면용): 선수단에 2명 이상 모인 조합 [{c, sq:[선수단 인원], xi:[선발 인원], v:지금 몫, max:모두 선발이면 몫, need:다음 단계 인원}] — 발동 중 · 큰 순 */
function fmPtClub(W, cid, xi, now){ var sq=fmSquad(W, cid, now), has={}, inXi={}, seen={}, out=[]; sq.forEach(function(p){ has[p.id]=1; }); (xi||[]).forEach(function(id){ if(id) inXi[id]=1; });
  sq.forEach(function(p){ fmPtOf(p.id).forEach(function(c){ if(seen[c.i]) return; seen[c.i]=1; var s=c.ids.filter(function(id){ return has[id]; }); if(s.length<2) return; var x=s.filter(function(id){ return inXi[id]; });
    out.push({c:c, sq:s, xi:x, v:fmPtVal(c, x.length), max:fmPtVal(c, s.length), need:fmPtNeed(c, x.length)}); }); });
  return out.sort(function(a,b){ return (b.v>0)-(a.v>0) || b.v-a.v || b.max-a.max || b.xi.length-a.xi.length; }); }

/* ───────── v0.16: 팀 케미 (같은 국가대표 · 같은 실제 소속 클럽) · 능력치 변화 계산 ─────────
   선발 11명 가운데 국적이 같은 실존 선수 5명 이상 / 8명 이상 / 11명이면 그 선수들의 '그 나라 스타일' 능력치 +1 / +2 / +3,
   실제 소속 클럽(선수 팩 9번째 칸)이 같은 선수 5 / 8 / 11명이면 그 선수들의 호흡 능력치 +1 / +2 / +3.
   v0.24: 클럽은 지금 소속뿐 아니라 거쳐 간 클럽(10번째 칸)도 모두 센다 — 베컴은 맨유 · 레알 · 밀란 · PSG 선수 모두와 한 묶음이 되고,
   레알 5명 + 맨유 5명 + 베컴이면 두 클럽 모두 6명이라 양쪽 케미가 켜지며 베컴은 두 케미를 다 받는다(한 능력치 최대 +FM_CHEM_MAX 는 그대로).
   두 케미가 겹치면 모두 더한다(v0.47). 파트너 · 조합 효과(v0.49)와는 따로 더해지고, v0.49 부터 능력치 한도는 없다.
   모든 구단(감독 · AI · 해외)에 똑같이 적용. 실존 선수 팩 선수만 센다(유스 · 해외 구단의 가상 선수는 국가대표 · 실제 소속이 없음)
   v0.38: 케미 숫자만큼 「전체」가 오른다 — 그 선수가 받는 케미 단계의 합 N(국가대표 + 켜진 클럽들, 최대 FM_CHEM_MAX · 재미로 팀컬러가 끼면 FM_CHEM_MAXJ)만큼
   카드 능력치 여섯 개와 종합이 모두 +N (세부 능력치 33개에 +0.2N — 강화 +N 과 같은 눈금 · 이 몫은 능력치 한도 위로도 얹힌다).
   v0.39: 팀별 특성도 같은 눈금(카드 100점 기준)으로 — 스타일 · 호흡 능력치 네 가지는 케미 단계만큼 「따로 더」 오른다(+1 · +2 · +3 카드 점수 = 세부 능력치 +0.2 · +0.4 · +0.6, 한 능력치 최대 +FM_CHEM_MAX).
   예) 강화 +1 카드 · 팀 케미 +3 · 클럽 특성 +3 → 모든 능력치 +4, 특성 네 가지는 +7. (0.38 까지는 특성만 1~20 눈금의 +1 · +2 · +3 = 카드 점수로 +5 · +10 · +15 였다) */
var FM_CHEM_T=[[11,3],[8,2],[5,1]], FM_CHEM_MAX=3;      /* FM_CHEM_MAX: 한 묶음의 최고 단계(+3) — v0.47부터 여러 묶음은 모두 더한다(상한 없음) */
var FM_CHEM_GK=['com','cmp','dec','tea'];
var FM_CLUB_AT={DF:['tea','ant','dec','pos'], MF:['tea','ant','dec','pas'], FW:['tea','ant','dec','otb']};      /* 스타일이 없는 클럽: 손발이 맞는 동료(자리별) */
/* v0.49 클럽 스타일: 유럽 5대 리그의 이름난 구단은 팀 색깔에 맞는 능력치 4가지가 오른다(국가대표 스타일처럼 — 골키퍼는 골키퍼 능력치). 여러 클럽 케미를 받으면 클럽마다 자기 스타일로 더한다 */
var FM_CLUB_ST={
  MUN:['측면 돌파 · 퍼기 타임',['cro','pac','fin','sta']], MCI:['포지셔널 플레이',['pas','fir','pos','dec']], LIV:['게겐프레싱',['wor','sta','agg','acc']], ARS:['패스 앤 무브',['pas','tec','otb','agi']],
  CHE:['단단한 수비 · 피지컬',['str','tck','pos','hea']], TOT:['빠른 역습',['pac','acc','otb','fin']], NEW:['투지 · 측면 크로스',['agg','wor','cro','hea']], EVE:['투지 · 공중전',['agg','str','hea','jum']],
  WHU:['세트피스 · 공중전',['set','hea','str','cro']], BHA:['빌드업 · 데이터 축구',['pas','cmp','fir','dec']],
  BAR:['티키타카 · 라 마시아',['pas','fir','vis','cmp']], RMA:['큰 경기 DNA',['cmp','fin','pac','dec']], ATM:['촐리스모 · 철벽 수비',['agg','tck','wor','tea']], SEV:['유로파 DNA · 측면 공격',['cro','sta','wor','cmp']],
  VAL:['역습 · 측면',['pac','cro','tea','ant']], VIL:['노란 잠수함 · 짧은 패스',['pas','tec','pos','tea']], RSO:['유스 · 기술 축구',['tec','pas','vis','agi']], ATH:['바스크 투지 · 공중전',['agg','hea','str','wor']], BET:['화려한 기술',['tec','dri','agi','vis']],
  BAY:['미아 잔 미아 · 지배',['ldr','dec','fin','pas']], BVB:['노란 벽 · 젊은 속도',['pac','acc','wor','dri']], LEV:['유기적 패스 · 무패',['pas','otb','tec','cmp']], RBL:['고강도 압박 · 빠른 전환',['acc','wor','ant','otb']],
  BMG:['망아지 군단 · 빠른 공격',['pac','otb','dri','fin']],
  JUV:['피노 알라 피네 · 승리의 수비',['mar','pos','ldr','cmp']], MIL:['압박 수비 · 우아함',['ant','pos','tea','vis']], INT:['견고한 수비 · 역습',['str','pos','pac','fin']], NAP:['사리볼 · 측면 드리블',['dri','pas','agi','otb']],
  ROM:['열정 · 중원 장악',['agg','lon','pas','wor']], LAZ:['롱패스 · 중원',['pas','lon','vis','tea']], ATA:['대인 압박',['mar','wor','sta','agg']], FIO:['판타지스타',['lon','fin','tec','vis']],
  PSG:['스타 개인기',['dri','tec','pac','fin']], OM:['곧장 골문으로 · 투지',['agg','wor','pac','fin']], OL:['아카데미 · 프리킥',['set','lon','tec','pas']], ASM:['젊은 재능 · 빠른 공격',['pac','acc','dri','otb']], LIL:['조직 · 역습',['tea','wor','pac','pos']]};
function fmClubSt(k){ return FM_CLUB_ST[k]||null; }
var FM_NAT_ST={KR:['활동량 · 압박',['wor','sta','acc','tea']], EN:['압박 · 세트피스',['wor','str','hea','set']], ES:['점유 · 짧은 패스',['pas','fir','tec','vis']], FR:['스피드 · 운동 능력',['pac','acc','str','dri']],
  BR:['개인기 · 드리블',['dri','tec','fir','agi']], DE:['조직력 · 전환',['tea','wor','dec','pos']], IT:['수비 조직',['mar','tck','pos','ant']], PT:['기술 · 측면 돌파',['tec','dri','cro','lon']],
  NL:['토털 풋볼',['pas','otb','vis','pos']], JP:['패스 · 조직력',['pas','tec','wor','tea']], AR:['투지 · 기술',['agg','wor','dri','cmp']], BE:['창의성',['vis','pas','dri','cmp']],
  HR:['중원 장악',['pas','cmp','vis','sta']], UY:['투지 · 수비',['agg','tck','hea','ldr']]};
var FM_NAT_ST0=['팀워크',['tea','dec','ant','cmp']];
function fmChemB(id){ var b=id && fmBase(id); return (b && b.real)?b:null; }
function fmClubNm(k){ var c=FM_CLT.c[k]; return c?c[0]:(k||''); }
function fmClubLg(k){ var c=FM_CLT.c[k]; return c?(FM_CLT.l[c[1]]||c[1]):''; }
function fmNatSt(nat){ return FM_NAT_ST[nat]||FM_NAT_ST0; }
function fmChemTier(n){ for(var i=0;i<FM_CHEM_T.length;i++) if(n>=FM_CHEM_T[i][0]) return FM_CHEM_T[i][1]; return 0; }
/* 클럽 케미 단계: 재미로(FC JEMIRO) 팀컬러는 5 · 8 · 11명에 +3 · +4 · +5 (v0.19.2), 그 밖의 클럽은 +1 · +2 · +3 */
var FM_CHEM_JM=2, FM_CHEM_MAXJ=5;
function fmChemJm(k){ return typeof FM_HP_CL!=='undefined' && k===FM_HP_CL; }
function fmChemTierC(n, k){ var t=fmChemTier(n); return (t && fmChemJm(k))?t+FM_CHEM_JM:t; }
function fmChemNext(n){ for(var i=FM_CHEM_T.length-1;i>=0;i--) if(n<FM_CHEM_T[i][0]) return FM_CHEM_T[i][0]; return 0; }      /* 다음 단계 인원 (없으면 0) */
function fmChemNatAt(nat, pos){ return pos==='GK'?FM_CHEM_GK:fmNatSt(nat)[1]; }
function fmChemClubAt(pos, k){ var g=fmDuoGrp(pos), st=k && FM_CLUB_ST[k]; return g==='GK'?FM_CHEM_GK:(st?st[1]:FM_CLUB_AT[g]); }      /* v0.49 클럽마다 스타일(없으면 자리별 호흡) */
/* 선발 id 목록 → 국적 · 클럽별 인원 */
/* v0.47.1 재미로 선수(팀원 · 아마추어)는 국적은 대한민국이어도 국가대표로 등록된 적이 없어 국가대표 케미에 넣지 않는다(세지도 받지도 않음) — 재미로 팀컬러(클럽 케미)는 그대로 */
/* v0.50 국가대표 경험(A매치 출전)이 없는 실존 선수도 국가대표 케미에서 뺀다(세지도 받지도 않음 · 클럽 케미는 그대로). 이름으로 적는다.
   v0.50.1 웹으로 다시 확인(위키백과 국가대표 명단 · 11v11 · fbref · 2025 동아시안컵 기사, 2026-12 기준):
     빠짐 확인 — 디 그레고리오 · 카르네세키(이탈리아 명단에 없음), 보트만(네덜란드 명단에 없음), 일류첸코(독일), 콤파뇨, 김준홍 · 이기혁 · 하창래(대표 출전 0)
     목록에서 뺌(출전 확인) — 루이스 홀 4 · 뤼케바 1 · 바리오스 3 · 토마스 아라우주 · 누누 타바레스, 조현택 · 강상윤 · 이승원 · 정승원(2025 동아시안컵 데뷔)
     나머지는 자료에서 출전 기록을 찾지 못한 선수(어린 선수 · K리그 외국인 · 소집만 된 선수) — 틀린 이름은 여기서 고친다.
   국가대항전(휴식기, cid 'N:…')은 그 경기 자체가 국가대표 경기라 모두 센다(fmChemOn 의 o). */
var FM_NOCAP=['일란 메슬리에','레니 요로','캉탱 메를랭','사샤 보이','엔조 르페',
  '하비 엘리엇','아치 그레이','제이컵 머피','제이미 기튼스','리암 델랍',
  '알렉스 레미로','프란 가르시아','아르나우 마르티네스','이반 프레스네다','마르크 카사도',
  '미켈레 디 그레고리오','마르코 카르네세키','콤파뇨','스벤 보트만','일류첸코','무릴루','루카스 베랄두',
  '오베르단','세징야','안데르손','완델손','말컹','티아고','모따',
  '양형모','이광연','강현무','황인재','김준홍','하창래','이기혁','김지수','최우진','권혁규','한찬희','김동현','황도윤','이수빈','정재희','이희균','윤도영','이영준','허율',
  '미켈 아르테타',
  /* v0.75 0.74 에서 넣은 새 선수(위키백과 대표팀 명단 · 선수 문서, 2026년 9~12월 저장본): 프랑스 · 스페인 · 잉글랜드 · 독일 · 이탈리아 · 네덜란드 · 브라질 · 아르헨티나 · 포르투갈 · 벨기에 — 다른 나라의 새 선수는 확인하지 않아 경험이 있는 것으로 둔다 */
  '로뱅 리세르','장 뷔테','루시앙 아구메','마티스 아블린','마티스 텔','마티외 위돌','막상스 카케레','막심 에스테브','바포데 디아키테','벵자맹 앙드레','아르노 칼리뮈앵도','아르망 로리앙테','아르튀르 아타','에단 음바페','우마르 솔레','윌송 오도베르','이스마엘 두쿠레','장마테오 바호야','제이디 캉보','조르지니오 뤼터','조안 가두','캉탱 은잔투','크리스티앙 마위사','크리슬랭 마치마','티에르노 바리',
  '니코 곤살레스','다비드 멜라','드로 페르난데스','디에고 로페스','라울 아센시오','로드리고 멘도사','마리오 힐라','미겔 구티에레스','미켈 하우레기사르','베냐트 프라도스','산티 코메사냐','샤비 에스파르트','세사르 타레가','아드리안 베르나베','아이마르 오로스','알렉스 바예','알렉스 베렝게르','알바로 바예스','알베르토 몰레이로','앙헬리뇨','엑토르 포르트','엘리에제르 마옌다','예레마이 에르난데스','이고르 수벨디아','이니고 루이스 데 갈라레타','이시 팔라손','제라르 마르틴','존 고로차테기','카를로스 로메로','카를로스 알바레스','카를로스 에스피','티아고 피타르치','페프 차바리아','하코보 라몬','호세 앙헬 카르모나','후안루 산체스','다비드 소리아',
  '로이드 켈리','루이스 마일리','마이키 무어','마커스 태버니어','알렉스 스콧','에이든 헤븐','오마리 허친슨','이선 은와네리','잭 힌셜우드','제이컵 램지','제임스 힐','조너선 로우','조브 벨링엄','조시 아챔퐁','조시 킹','크리스 리그','키어넌 듀스버리홀','타이리크 조지','타일러 디블링','타일러 모튼','토신 아다라비오요','트레이 뇨니','헤이든 해크니',
  '노아 아투볼루','사이드 엘 말라','요나스 우르비히','데니스 자이먼','로코 라이츠','미오 바크하우스','브라얀 그루다','제프 샤보','케네트 아이히호른','파울 네벨','핀 옐치','제난 페이치노비치',
  '마테오 가비아','엘리아 카프릴레','니콜로 사보나','로렌초 베르나스코니','블라디미로 팔코네','이반 프로베델','조반니 레오니','체사레 카사데이',
  '셉 판덴베르흐','다닐류 두키','라마르 보하르데','샘 뵈케마','제이든 아다이','파스칼 스트라위크',
  '나탄','도도','루이스 엔히키','루이스 주니오르','알리송 산투스','이고르 파이샹','카우아 산투스','케빈','호물루',
  '아우구스토 바타야','페데리코 레돈도','훌리오 솔레르',
  '로드리구 모라','디오구 레이트','아폰소 모레이라','파비우 비에이라','마이크 펜더스','스타니스 이둠보'], FM_NOCAP_S=null, FM_CHEM_NALL=0;
function fmNoCap(b){ if(!FM_NOCAP_S){ FM_NOCAP_S={}; FM_NOCAP.forEach(function(n){ FM_NOCAP_S[n]=1; }); } return !!(b && b.real && FM_NOCAP_S[b.n]); }
function fmChemNatOk(b){ return !!(b && b.nat && !b.hp && (FM_CHEM_NALL || !fmNoCap(b))); }
function fmChemCount(ids){ var n={nat:{}, club:{}}; (ids||[]).forEach(function(id){ var b=fmChemB(id); if(!b) return; if(fmChemNatOk(b)) n.nat[b.nat]=(n.nat[b.nat]||0)+1; fmCls(b).forEach(function(k){ n.club[k]=(n.club[k]||0)+1; }); }); return n; }
/* 한 선수가 받는 케미 {nat:{k,n,t}|null, club:{k,n,t}|null(가장 센 클럽), clubs:[{k,n,t} …](켜진 클럽 모두 · 센 순), add:{특성 능력치:+카드 점수}, all:N(전체에 얹는 케미 숫자 · 카드 점수)} — 없으면 null */
var FM_CHEM_ALL=0.2;      /* 케미 숫자 1 = 세부 능력치(1~20)마다 +0.2 = 카드 능력치 · 종합 +1 */
function fmChemFor(id, cnt){ var b=fmChemB(id); if(!b) return null; var pos=b.pos[0], nn=fmChemNatOk(b)?(cnt.nat[b.nat]||0):0, tn=fmChemTier(nn), cs=[], tc=0, jm=false;
  fmCls(b).forEach(function(c){ var n=cnt.club[c]||0, t=fmChemTierC(n, c); if(t){ cs.push({k:c, n:n, t:t}); tc+=t; if(fmChemJm(c)) jm=true; } }); cs.sort(function(x,y){ return y.t-x.t || y.n-x.n; });
  if(!tn && !tc) return null; var add={};
  if(tn) fmChemNatAt(b.nat, pos).forEach(function(k){ add[k]=(add[k]||0)+tn; });
  cs.forEach(function(cc){ fmChemClubAt(pos, cc.k).forEach(function(k){ add[k]=(add[k]||0)+cc.t; }); });      /* v0.49 켜진 클럽마다 그 클럽 스타일 능력치에 그 단계만큼 */
  return {nat:tn?{k:b.nat, n:nn, t:tn}:null, club:cs[0]||null, clubs:cs, add:add, all:tn+tc}; }      /* v0.47 조건을 채운 케미는 모두 더한다(예전: 한 선수 최대 +FM_CHEM_MAX) */
/* 경기용 선발 목록(엔진 fmSide 의 on)에 팀 케미를 얹는다 — 능력치 사본에 더하고 x.chem 에 내역 */
function fmChemOn(on, o){ FM_CHEM_NALL=(o && typeof o.cid==='string' && o.cid.indexOf('N:')===0)?1:0; var cnt=fmChemCount(on.map(function(x){ return x && x.id; })), n=0, et=fmEnChemOn(on);
  on.forEach(function(x){ if(!x) return; var c=fmChemFor(x.id, cnt); if(et){ c=c||{nat:null, club:null, clubs:[], add:{}, all:0}; c.en=et; c.all+=et; } if(!c) return; x.chem=c; n++; }); FM_CHEM_NALL=0;      /* 누가 무엇을 받는지만 정한다 — 능력치에 얹는 것은 fmChemAllOn(다른 효과가 붙은 뒤 마지막) */
  return n; }
/* v0.47 강화 케미: 선발 11명이 모두 +3 이상(0.50.2, 예전 +1)이면 11명 모두의 전체(모든 능력치 · 종합) +1, 모두 +5 이상 +2, 모두 +8 이상 +3 — 팀 케미와 함께 더한다(경기 동안 · 선발만) */
var FM_EN_CHEM=[[8,3],[5,2],[3,1]];
/* 화면 · 도움말 글: 「+3 이상 +1 · +5 이상 +2 · +8 이상 +3」 (sep 사이) */
function fmEnChemTxt(sep){ return FM_EN_CHEM.slice().reverse().map(function(t){ return '+'+t[0]+' 이상 +'+t[1]; }).join(sep||' · '); }
function fmEnChemT(lv){ if(!lv || lv.length<11) return 0; var m=Math.min.apply(null, lv); for(var i=0;i<FM_EN_CHEM.length;i++) if(m>=FM_EN_CHEM[i][0]) return FM_EN_CHEM[i][1]; return 0; }
function fmEnChemLv(c, ids){ return (ids||[]).filter(Boolean).map(function(id){ var d=c&&c.pl&&c.pl[id]; return (d && typeof fmEnOf==='function')?fmEnOf(d):0; }); }      /* 구단 선수 자료로 (화면용) */
function fmEnChemOn(on){ var L=on.filter(Boolean); if(L.length<11 || typeof fmEnOf!=='function') return 0; return fmEnChemT(L.map(function(x){ return fmEnOf(x.p && x.p.d); })); }
/* 다음 단계까지: {t 지금 단계, need 다음 단계 기준(+3 · +5 · +8 또는 0), short 기준에 못 미친 선발 수} */
function fmEnChemSt(lv){ var t=fmEnChemT(lv), nx=0, i; for(i=FM_EN_CHEM.length-1;i>=0;i--) if(FM_EN_CHEM[i][1]>t){ nx=FM_EN_CHEM[i][0]; break; } return {t:t, need:nx, short:nx?(lv||[]).filter(function(g){ return g<nx; }).length+Math.max(0, 11-(lv||[]).length):0}; }
/* 케미를 능력치에 얹는다(v0.38 전체 · v0.39 특성도 같은 눈금): 모든 능력치에 케미 숫자만큼, 특성 능력치에는 그 단계만큼 더 — 카드 점수 1 = 세부 능력치 +FM_CHEM_ALL.
   한도 위로도 얹는다. 다른 효과(인폼 · 파트너 · 주발 · 키)가 한도까지 붙은 「뒤」 맨 마지막에 얹어야(엔진 fmSide) 그 효과들이 한도에 막혀 줄지 않고, 숫자만큼 정확히 오른다 */
function fmChemPts(c){ var pts=[], i, k; for(i=0;i<33;i++) pts[i]=c.all||0; for(k in c.add){ i=FM_AI[k]; if(i!=null) pts[i]+=c.add[k]; } return pts; }      /* 능력치별로 얹히는 카드 점수 */
function fmChemAllOn(on){ var n=0; on.forEach(function(x){ if(!x || !(x.chem || x.pt) || x.chemAll) return; var pts=x.chem?fmChemPts(x.chem):[], qp=[], k; if(x.pt) for(k in x.pt.add){ var j=FM_AI[k]; if(j!=null) qp[j]=(qp[j]||0)+x.pt.add[k]; }      /* v0.49 파트너 · 조합 몫도 여기서(한도 없이 · 같은 카드 점수 눈금 FM_PT_ALL) */
    var a=x.p.a.map(function(v,i){ return Math.round((v+(pts[i]||0)*FM_CHEM_ALL+(qp[i]||0)*FM_PT_ALL)*100)/100; }); x.p=Object.assign({}, x.p, {a:a}); x.p.ca=fmCA(x.p); x.chemAll=1; n++; }); return n; }
/* 선발 기준 케미 현황 (화면용): 3명 이상 모인 국적 · 클럽 묶음 [{kind,k,n,t,next,ids}] — 많은 순 */
function fmChemGroups(ids, min){ var cnt=fmChemCount(ids), out=[], by={nat:{}, club:{}}; min=min==null?3:min;
  (ids||[]).forEach(function(id){ var b=fmChemB(id); if(!b) return; if(fmChemNatOk(b)) (by.nat[b.nat]=by.nat[b.nat]||[]).push(id); fmCls(b).forEach(function(c){ (by.club[c]=by.club[c]||[]).push(id); }); });
  ['nat','club'].forEach(function(kind){ for(var k in cnt[kind]){ var n=cnt[kind][k]; if(n>=min) out.push({kind:kind, k:k, n:n, t:kind==='club'?fmChemTierC(n,k):fmChemTier(n), next:fmChemNext(n), ids:by[kind][k]}); } });
  return out.sort(function(a,b){ return b.n-a.n || (a.kind<b.kind?-1:1); }); }
/* 경기 때 실제로 쓰이는 능력치 — 선수 창 ± 표시용.
   선발이면 그 구단의 지금 선발(fmSideOf, 엔진과 같은 계산)에서 파트너 · 팀 케미를 더하고, 컨디션 · 사기 · 경기 감각 배율을 곱한다.
   배율 기준(=0%): 컨디션 100 · 사기 50 · 경기 감각 80. 돌려주는 값 {base[], eff[], d[] (반올림한 차이), duo:[], chem, m:{c,m,s,all}, xi} */
function fmEffAttrs(W, cid, pid, now){ var c=cid && W.clubs[cid]; if(!c || !c.pl || !c.pl[pid]) return null; var p=fmPlayer(pid, c.pl[pid], now, W.world.sn); if(!p) return null; var x=null;
  try{ var S=fmSideOf(W, cid, now, {}); S.on.forEach(function(y){ if(y && y.id===pid) x=y; }); }catch(e){ x=null; }
  var cond=x?x.cond:p.cond, mor=x?x.mor:p.mor, sp=x?x.p.sp:p.sp, a1=x?x.p.a:p.a, inj=!x && (p.inj || p.sus);
  var mc=0.72+0.28*cond/100, mm=0.96+0.08*mor/100, ms=sp!=null?0.96+0.05*sp/100:1, mt=mc*mm*ms, base=[], eff=[], d=[];
  for(var i=0;i<33;i++){ base[i]=Math.round(p.a[i]); eff[i]=a1[i]*mt; d[i]=Math.round(eff[i])-base[i]; }
  /* v0.39 화면은 100점 눈금(카드와 같은 눈금 · 세부 능력치 ×5): raw = 강화를 뺀 기본값, add = 더해지는 것의 합(강화 + 팀 케미 전체 · 특성 + 파트너 + 인폼 + 주발 + 키) — 컨디션 · 사기 · 경기 감각 배율은 넣지 않는다 */
  var en=typeof fmEnCa==='function'?fmEnCa(c.pl[pid]):0, raw=[], add=[]; for(i=0;i<33;i++){ raw[i]=Math.round((p.a[i]-en*0.2)*5); add[i]=Math.round(a1[i]*5)-raw[i]; }
  var pt=(x && x.pt)?{c:x.pt.c.slice(), add:Object.assign({}, x.pt.add)}:null;      /* v0.49 파트너 · 조합 */
  return {base:base, eff:eff, d:d, raw:raw, add:add, en:en, tw:!!(x && x.tw), pt:pt, chem:x?x.chem||null:null, foot:x?x.foot||null:null, body:x?x.body||null:null, m:{c:mc, m:mm, s:ms, all:mt, cond:cond, mor:mor, sp:sp}, xi:!!x, out:!!inj}; }

/* ───────── v0.16.1: 구단 지원금 (관리자) ─────────
   관리자가 구단(감독 · AI) 예산에 돈을 넣거나(+) 회수한다(−, v0.18). 시작 자금(bud0)에 더할 뿐 장부 줄 · 소식 · 알림 · 리그 기록은 남기지 않는다
   (관리자가 리그 밖 단톡방에서 직접 공지하는 운영 방식 — v0.16.2) */
var FM_GR_MAX=1000;
function fmGrant(W, me, list, now){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; var lg=fmLg(W), seen={}, L=[], i;
  (list||[]).forEach(function(x){ var a=Math.round((+x.amt||0)*10)/10; if(a) L.push({cid:x.cid, amt:a}); });
  if(!L.length) return {err:'지원할 금액을 적어 주세요'};
  for(i=0;i<L.length;i++){ var x=L[i]; if(!W.clubs[x.cid] || lg.indexOf(x.cid)<0 || W.clubs[x.cid].virt) return {err:'리그 구단에만 지원할 수 있습니다'}; if(seen[x.cid]) return {err:'같은 구단이 두 번 들어 있습니다'}; seen[x.cid]=1; if(Math.abs(x.amt)>FM_GR_MAX) return {err:'한 번에 ±'+fmMoney(FM_GR_MAX)+'까지 넣거나 뺄 수 있습니다'}; if(x.amt<0 && fmBudget(W.clubs[x.cid])+x.amt<0) return {err:W.clubs[x.cid].nm+'의 예산('+fmMoney(fmBudget(W.clubs[x.cid]))+')보다 많이 회수할 수 없습니다'}; }      /* v0.18: 음수 = 회수 */
  var out=L.map(function(x){ var c=W.clubs[x.cid]; return {coll:'fm_club', id:x.cid, patch:{bud0:Math.round(((+c.bud0||0)+x.amt)*10)/10}}; });
  return {patches:out, list:L, txt:L.map(function(x){ return W.clubs[x.cid].nm+' '+fmMoney(x.amt); }).join(' · '), total:L.reduce(function(s,x){ return s+x.amt; }, 0)}; }

/* ───────── v0.17: 리그 확장 — AI 구단 추가 (관리자) ─────────
   시즌이 너무 빨리 끝날 때 구단 수를 늘린다(예: 16 → 20구단, 30 → 38경기). 감독 없는 AI 구단을 새로 만들어 붙인다.
   · 시즌 도중이면 world.xclubs 로 붙어 모든 구단 일정에 홈·원정 2경기씩 덧붙고(v0.8 확장과 같은 방식), 컵 · 챔스는 다음 시즌부터.
   · 새 구단 전력은 기존 AI 구단 가운데값에 맞춘다: 소속 없는 실제 선수(스타 · 경매 중 제외)를 먼저 쓰고, 전력이 모자란 자리는 가상 선수.
   · 되돌릴 수 없다(구단을 빼는 기능은 없음). 새 구단은 다른 AI 구단처럼 나중에 감독이 맡을 수 있다 */
var FM_XAI_START={GK:1,CB:2,LB:1,RB:1,DM:1,CM:2,AM:1,LW:1,RW:1,ST:1}, FM_XAI_REAL=12, FM_XAI_AGE=32;      /* 주전 자리 수 · 한 구단에 넣는 실제 선수 한도(이적시장에 선수가 남게) · 나이 한도 */
function fmExpandAISquad(W, no, T, now){ var sn=W.world.sn, P=[], k, i, best=null, own=fmOwner(W), au={}, all=FM_PACK_IDS.map(fmBase).sort(function(a,b){ return b.ca-a.ca; }), stars={}, pool={}; for(k in FM_NEED) for(i=0;i<FM_NEED[k];i++) P.push(k);
  var caOf=function(id){ var p=fmPlayer(id, fmFreeDyn(id, now, sn), now, sn); return p?p.ca:0; }, cache={}, ca=function(id){ return cache[id]!=null?cache[id]:(cache[id]=caOf(id)); };
  all.slice(0,Math.round(all.length*0.17)).forEach(function(b){ stars[b.id]=1; }); fmAuctions(W,true).forEach(function(a){ au[a.pid]=1; });
  all.forEach(function(b){ if(stars[b.id] || own[b.id] || au[b.id] || fmAge(b, sn)>FM_XAI_AGE) return; (pool[b.pos[0]]=pool[b.pos[0]]||[]).push(b.id); });      /* 소속 없는 실제 선수 (스타 · 경매 중 · 노장 제외) */
  for(var d=0; d<=8; d++){ var ids=[], seen={}, nth={}, nReal=0;
    P.forEach(function(pos, s){ var st=(nth[pos]=(nth[pos]||0)+1)<=FM_XAI_START[pos], want=(st?T+0.5:T-5)+d, pick=null, err=99;
      if(nReal<FM_XAI_REAL) (pool[pos]||[]).forEach(function(id){ if(seen[id]) return; var e=Math.abs(ca(id)-want); if(e<=2.5 && e<err){ err=e; pick=id; } });      /* 실제 선수: 바라는 능력에 가까운 선수가 있으면 먼저 */
      if(!pick){ for(var j=0;j<16;j++){ var gid='g'+sn+'_'+no+'_'+(s+22*j); if(seen[gid]) continue; var e2=Math.abs(ca(gid)-want); if(e2<err){ err=e2; pick=gid; } } } else nReal++;
      seen[pick]=1; ids.push(pick); });
    var top=ids.map(ca).sort(function(a,b){ return b-a; }).slice(0,14), str=top.reduce(function(a,b){ return a+b; },0)/14; best={ids:ids, str:str, real:nReal};
    if(str>=T-0.6) break; }
  return best; }
function fmExpandAI(W, me, n, now){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; n=Math.round(+n||0); var lg0=fmLg(W); if(!(n>=1)) return {err:'추가할 구단 수를 골라 주세요'}; if(lg0.length+n>FM_CLUB_MAX) return {err:'리그는 최대 '+FM_CLUB_MAX+'구단까지입니다'};
  var w=W.world, ai=lg0.filter(function(c){ return W.clubs[c].ai && !W.clubs[c].virt; }).map(function(c){ return fmStrength(W,c,now); }).sort(function(a,b){ return a-b; }), all=lg0.map(function(c){ return fmStrength(W,c,now); }).sort(function(a,b){ return a-b; }), src=ai.length?ai:all, T=src[Math.floor(src.length/2)];
  var W2={world:Object.assign({}, w, {xclubs:(w.xclubs||[]).slice()}), clubs:Object.assign({}, W.clubs), market:W.market, res:W.res, fr:W.fr}, out=[], made=[], used={}, k, forms=['4-4-2','4-2-3-1','4-3-3','4-1-4-1','4-4-2','4-2-3-1','3-5-2','4-3-1-2'];
  for(k in W.clubs) used[W.clubs[k].nm]=1;
  for(var i=0;i<n;i++){ var no=fmLg(W2).length+1, cid='c'+no; while(W2.clubs[cid]){ no++; cid='c'+no; }
    var r=fmRng('xai|'+w.seed+'|'+cid), free=FM_AI_CLUBS.filter(function(x){ return !used[x[0]]; }), pick=free.length?free[r.i(free.length)]:['FC '+no, ['#C8102E','#1F5ECE','#0E8F5A','#E08A1E','#6B4BD8','#12A5C8','#D2386C','#2B2E3A'][r.i(8)]]; used[pick[0]]=1;
    var sq=fmExpandAISquad(W2, no, T, now), pl={}; sq.ids.forEach(function(id){ pl[id]=fmFreeDyn(id, now, w.sn); });
    var club={id:cid, nm:pick[0], col:pick[1], ai:true, bud0:FM_BUD0, led:{}, tac:Object.assign({}, FM_TAC0, {form:forms[r.i(forms.length)], ment:1+r.i(3), press:r.i(3), tempo:r.i(3)}), xi:[], bn:[], pl:pl, inbox:{}, at:now, exp:w.sn, agf:FM_AGF};
    W2.clubs[cid]=club; W2.world.xclubs.push(cid); W2._fx=null; made.push({cid:cid, nm:club.nm, str:sq.str}); out.push({coll:'fm_club', id:cid, patch:club}); }
  out.push({coll:'fm_world', id:'main', patch:{xclubs:W2.world.xclubs.slice()}});
  var nms=made.map(function(x){ return x.nm; }).join(' · '), tot=lg0.length+n, msg='리그 확장 — 새 구단 '+n+'곳('+nms+')이 합류해 '+tot+'구단이 됐습니다. 이번 시즌 내 일정에 '+(2*n)+'경기(새 구단마다 홈 · 원정)가 추가됩니다. 컵 · 챔피언스리그는 다음 시즌부터 함께합니다.', ik='mxai'+now.toString(36);
  lg0.forEach(function(c){ if(!fmHuman(W,c)) return; var ib={}; ib[ik]={t:now, k:'league', x:msg}; out.push({coll:'fm_club', id:c, patch:{inbox:ib}}); });
  return {patches:out, made:made, total:tot, T:T}; }

/* ───────── v0.18: 나이 · 에이징 커브 변경에 따른 기존 선수 맞춤 ─────────
   나이 먹는 속도(core.js FM_AGE_STEP)와 능력 하락 시작 나이(FM_VET · FM_VET_TECH)가 바뀌면, 이미 지난 시즌 넘김에서 깎인 값을
   '처음부터 새 규칙이었다면' 의 값으로 맞춘다. 나이 자체는 저장하지 않고 태어난 해 · 시즌으로 계산하므로 규칙이 바뀌는 순간 모든 선수에게 바로 적용된다.
   규칙 번호(구단 문서 agf): 0 = ~0.17 (시즌마다 한 살 · 신체 31 · 기술 34) / 1 = 0.18.0 (시즌마다 한 살 · 34 · 37)
                            2 = 0.18.1~ (두 시즌에 한 살 · 신체 33 · 기술 35 — 지금 FM_AGE_STEP · FM_VET · FM_VET_TECH)
   규칙별 하락량 = 한 살 먹은 시즌마다 그때 나이로 신체 (나이-시작+1)×0.22 + 0.1(무작위 평균) · 기술 0.2 를 더한 값. (옛 규칙 하락량 − 새 규칙 하락량)만큼 더한다.
     0 → 2: 되돌림(+) / 1 → 2: 0.18.0 이 3살치를 되돌려 둔 상태에서 새 규칙과의 차이만큼 더하거나 뺀다 — 두 길의 결과는 같다
   젊은 선수가 이미 받은 성장은 건드리지 않는다.
   0.18.0 에서 리그 확장으로 만든 구단은 선수가 처음부터 0.18.0 규칙으로 만들어졌는데도 복구가 한 번 더 들어갔다(0.18.0 의 실수) — 그만큼 도로 뺀다.
     0.18.0 이 처음 돈 때(T1) = 감독 구단 소식 magf1 의 시각. 그 뒤에 생긴 확장 구단(exp · at > T1)이 여기에 해당. 0.18.1 부터는 만들 때 agf 를 찍는다.
   구단 문서마다 한 번(agf=FM_AGF). 능력치는 1~20. 감독 구단에는 소식 한 줄 */
/* v0.50.3 능력치 다시 계산: 만들 때의 100 제한을 없애고 장단점을 뚜렷하게 바꾼 방식(fmGenAttrs)을 이미 리그에 있는 모든 선수(감독 · AI · 해외 구단)에.
   그동안 쌓인 변화(성장 · 훈련 · 특성 · 나이 · 예전 맞춤)는 그대로 두고 「처음 만들 때의 모양」만 바꾼다: 새 a = 지금 a + (새 방식 − 예전 방식) → 종합(가중 평균)은 그대로.
   선수마다 agv 표시 — 이미 새 방식인 선수(새로 만든 선수 포함)는 건드리지 않아 두 번 바뀌지 않는다. 재미로 선수는 팀 앱 능력이 불러와진 뒤에만(그 전엔 다음에). */
function fmAgvA(pid, a){ var b=fmBase(pid); if(!b || !b.pos || !a) return null; var pos=b.pos[0], W=FM_W[pos], age=FM_YEAR-(b.by0!=null?b.by0:b.by), o=fmGenAttrs(pos, b.ca, b.tr, pid, age, 1), nw=fmGenAttrs(pos, b.ca, b.tr, pid, age),
    k=(fmCaAt(o, pos)-fmCaAt(nw, pos))*0.2;      /* 두 방식의 반올림 차이까지 맞춰 주 포지션 종합이 똑같게 */
  return a.map(function(v, i){ return Math.max(1, Math.round(((+v||0)+(nw[i]-o[i])+(W[i]?k:0))*100)/100); }); }
function fmAgvMig(W, now){ var out=[];
  for(var cid in W.clubs){ var c=W.clubs[cid]; if(!c || !c.pl) continue; var pl={}, n=0;
    for(var pid in c.pl){ var d=c.pl[pid]; if(!d || !d.a || (+d.agv||0)>=FM_AGV) continue; if(pid.charAt(0)==='h' && !(FM_BASE[pid] && FM_BASE[pid].hp)) continue;
      var a=fmAgvA(pid, d.a); if(!a) continue; pl[pid]={a:a, agv:FM_AGV}; if(d.ab) pl[pid].ab=null; n++; }      /* v0.51 능력치 변화(▲▼) 기준점도 새로 */
    if(!n) continue; var p={pl:pl};
    if(!c.ai && !c.virt && c.mgr && !(c.inbox && c.inbox.agv2) && typeof fmMsg==='function'){ var ib=fmMsg(now, 'squad', '선수 능력치 기준이 바뀌었습니다 — 만들 때의 100 제한을 없애고 장점 · 단점이 더 뚜렷해졌습니다(강점은 100을 넘고 약점은 조금 낮아짐). 종합은 그대로이고, 성장 · 훈련 · 특성으로 오른 몫도 그대로입니다.'), k0=Object.keys(ib)[0]; p.inbox={agv2:ib[k0]}; }
    out.push({coll:'fm_club', id:cid, patch:p}); }
  return out; }
var FM_AGF=2, FM_AGE_R=[[31,34],[34,37]];      /* 예전 규칙(시즌마다 한 살)의 하락 시작 나이 [신체, 기술] */
function fmAgeDecl(b, sn, k){ var ph=0, te=0, s, age;
  if(k<FM_AGE_R.length){ var R=FM_AGE_R[k], by0=b.by0!=null?b.by0:b.by; for(s=2;s<=sn;s++){ age=FM_YEAR+s-1-by0; if(age>=R[0]) ph+=(age-R[0]+1)*0.22+0.1; if(age>=R[1]) te+=0.2; } }
  else for(s=2;s<=sn;s++){ if(!fmAgeUp(s)) continue; age=fmAge(b, s); if(age>=FM_VET) ph+=(age-FM_VET+1)*0.22+0.1; if(age>=FM_VET_TECH) te+=0.2; }
  return {ph:ph, te:te}; }
/* from 규칙으로 깎인(또는 맞춰 둔) 선수를 지금 규칙으로: 더할 값 (음수면 뺀다). over=1 이면 0.18.0 의 덧복구(규칙 0 → 1)를 함께 뺀다 */
function fmAgeFix(b, sn, from, over){ var o=fmAgeDecl(b, sn, from||0), n=fmAgeDecl(b, sn, FM_AGF), ph=o.ph-n.ph, te=o.te-n.te;
  if(over){ var a0=fmAgeDecl(b, sn, 0), a1=fmAgeDecl(b, sn, 1); ph-=a0.ph-a1.ph; te-=a0.te-a1.te; }
  return {ph:Math.round(ph*100)/100, te:Math.round(te*100)/100}; }
function fmAgeMig(W, now){ var out=[], sn=W.world.sn, T1=0, k;
  for(k in W.clubs){ var m1=W.clubs[k] && W.clubs[k].inbox && W.clubs[k].inbox.magf1; if(m1 && m1.t && (!T1 || m1.t<T1)) T1=m1.t; }
  for(var cid in W.clubs){ var c=W.clubs[cid]; if(!c || c.virt || (+c.agf||0)>=FM_AGF) continue; var pl={}, n=0, nm=[], from=+c.agf||0, x18=!!(c.exp && T1 && c.at>T1), over=0;
    if(x18){ if(from<1) from=1; else over=1; }      /* 0.18.0 에서 만든 확장 구단: 아직 안 맞췄으면 규칙 1 그대로, 맞췄으면 덧복구를 뺀다 */
    for(var pid in (c.pl||{})){ var d=c.pl[pid]; if(!d || !d.a) continue; var b=fmBase(pid); if(!b) continue; var f=fmAgeFix(b, sn, from, over); if(!f.ph && !f.te) continue; var a=d.a.slice();
      var cp=fmACap(d); if(f.ph) FM_GRP.phys.forEach(function(j){ a[j]=Math.max(1, fmAUp(a[j], Math.round((a[j]+f.ph)*100)/100, cp)); }); if(f.te) FM_GRP.tech.forEach(function(j){ a[j]=Math.max(1, fmAUp(a[j], Math.round((a[j]+f.te)*100)/100, cp)); });
      pl[pid]={a:a}; n++; nm.push(b.n); }
    var p={agf:FM_AGF}; if(n) p.pl=pl;
    if(!c.ai && sn>=2){ var ib={}, who=n+'명('+nm.slice(0,5).join(', ')+(n>5?' 외':'')+')', rule='나이는 두 시즌에 한 살(홀수 시즌으로 넘어갈 때)만 먹고, 능력 하락은 신체 '+FM_VET+'세 · 기술 '+FM_VET_TECH+'세부터 시작합니다';
      ib['magf'+FM_AGF]={t:now, k:'league', x:(from>=1?'나이 · 에이징 커브가 다시 조정됐습니다 — '+rule+'(지난 조정은 34 · 37세).':'나이 · 에이징 커브가 바뀌었습니다 — '+rule+'.')+' 모든 선수의 나이를 새 기준으로 다시 계산했습니다.'+(n?(from>=1?' 우리 선수 '+who+'의 능력치를 새 기준에 맞췄습니다.':' 이미 깎였던 우리 선수 '+who+'의 능력치를 되돌렸습니다.'):'')}; p.inbox=ib; }
    out.push({coll:'fm_club', id:cid, patch:p}); }
  return out; }

/* ───────── v0.18 규칙: AI 구단 지능 · 승부 예측 · 라이벌/내기 · 시즌 사이 이벤트 대회 ───────── */

/* ══════════ 1. AI 구단 지능 (v0.18) ══════════
   경기: ① 선수단에 가장 잘 맞는 포메이션 ② 선수에게 맞는 역할 ③ 상대 전력 · 홈/원정에 맞춘 운영(강팀엔 선수비 후역습, 약팀엔 전방 압박)
         ④ 상대 에이스 · 플레이메이커에게 상대별 지시 ⑤ 경기 중 점수 · 시간에 따른 운영(engine.js fmAiCoach)
   시장: ① 쌓아 둔 예산으로 자유계약 선수를 직접 경매에 올려 영입(fmAiShop) ② 감독이 입찰하면 그 선수가 필요한 AI 구단이 맞받아침(fmAiCounter)
         ③ 주전 · 에이스는 비싸게, 남는 선수는 싸게 판다(fmAiAskMul) · 한 자리에 선수가 모자라면 팔지 않는다 */
var FM_AI_FORMS=['4-4-2','4-2-3-1','4-3-3','4-1-4-1','4-3-1-2','3-5-2','3-4-3','5-3-2'], FM_AIT_C={};
function fmTop14(pls){ var a=pls.map(function(p){ return p.ca; }).sort(function(x,y){ return y-x; }).slice(0,14); return a.reduce(function(s,v){ return s+v; },0)/(a.length||1); }
/* 선수단에 맞는 포메이션 · 역할 (선수단이 바뀔 때만 다시 계산) */
function fmAiShape(c, pls){ var key=pls.map(function(p){ return p.id+':'+Math.round(p.ca*2); }).join(','), h=FM_AIT_C[c.id]; if(h && h.k===key) return h; var by={}, best=null, base=(c.tac&&c.tac.form)||'4-4-2'; pls.forEach(function(p){ by[p.id]=p; });
  FM_AI_FORMS.forEach(function(f){ var sl=FM_FORM[f]; if(!sl) return; var au=fmAutoXI(pls, sl), s=0; au.xi.forEach(function(id,i){ var p=by[id]; if(p) s+=fmSlotScore(p, sl[i][0]); }); if(f===base) s*=1.004; if(!best || s>best.s) best={f:f, s:s, xi:au.xi, sl:sl}; });
  var roles={}; try{ roles=fmRoleSuggest(best.sl, best.xi.map(function(id){ return id?by[id]:null; })); }catch(e){ roles={}; }
  return (FM_AIT_C[c.id]={k:key, form:best.f, roles:roles}); }
/* AI 구단의 이번 경기 전술 — vs: 상대 구단, home: 홈이면 true */
function fmAiTac(W, c, pls, vs, now, home){ var sh=fmAiShape(c, pls), ms=fmTop14(pls), os=ms; if(vs && W.clubs[vs]){ try{ os=fmStrength(W, vs, now); }catch(e){ os=ms; } } var d=ms-os+(home?0.4:-0.4), b=c.tac||{};
  var t=Object.assign({}, FM_TAC0, {form:sh.form, roles:sh.roles, tempo:b.tempo==null?1:b.tempo, width:b.width==null?1:b.width, pass:b.pass==null?1:b.pass});
  if(d>=2){ t.ment=3; t.press=2; t.line=2; t.trans=1; t.dtrans=0; t.tempo=Math.max(1,t.tempo); }             /* 한 수 위: 전방 압박 · 라인 올림 · 즉시 압박 */
  else if(d<=-2){ t.ment=1; t.press=1; t.line=0; t.trans=0; t.dtrans=2; t.pass=0; }      /* 한 수 아래: 내려서서 역습(0.63 — 전에는 번호를 잘못 넣어 지공이었다). 긴 패스 · 혼합 역습은 승점이 0.04~0.15 낮아져(같은 팀끼리 896경기씩) 짧은 패스로 잇는다: 승점은 전과 같고(+0.00~0.07) 득점만 조금 는다 */
  else { t.ment=2; t.press=d>=0?2:1; t.line=1; t.trans=1; t.dtrans=1; }
  return t; }
/* 상대별 지시: 상대 선발의 에이스(득점 위협)는 타이트 마크, 플레이메이커는 압박 */
function fmAiOi(O){ var on=(O&&O.on||[]).filter(function(x){ return x && x.pos!=='GK'; }), thr=null, cre=null, out={};
  on.forEach(function(x){ var a=x.p.a, t=fmAv(a,'fin','cmp','otb','pac','acc','dri')*(['ST','LW','RW','AM'].indexOf(x.pos)>=0?1:.8), k=fmAv(a,'vis','pas','dri','tec','otb','cro')*(['AM','CM','DM','LW','RW'].indexOf(x.pos)>=0?1:.8); if(!thr || t>thr.v) thr={id:x.id, v:t}; if(!cre || k>cre.v) cre={id:x.id, v:k}; });
  if(thr && thr.v>=13.5) out[thr.id]='mk'; if(cre && cre.id!==(thr&&thr.id) && cre.v>=13.5) out[cre.id]='pr'; return out; }

/* ── 시장 ── */
var FM_AIS_STEP=3600000, FM_AIS_MIN=300000, FM_AIS_SQ=25, FM_AIS_GAP=1.5, FM_AIS_FLOOR=84.5;      /* 1시간에 한 구단씩(v0.26 — 전에는 4시간) · 선수단 25명까지 · 가장 강한 감독 구단보다 1.5 낮은 전력까지만(최소 84.5) */
/* v0.26: 스타(86+)는 챔스 구단만 · 89+는 지난 시즌 상위권만 살 수 있던 제한을 없앴다 — 이제 AI 구단은 전력 상한(fmAiCapStr)과 예산만 따진다. 전설은 v20 에서 따로 막는다 */
function fmAiStars(W, cid, p){ return true; }
/* 이 AI 구단에 선수 p 가 얼마나 필요한가: {d: 주전보다 얼마나 나은가, cap: 낼 수 있는 최고가} — 필요 없으면 null */
function fmAiNeed(W, cid, p, now, sq){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return null; sq=sq||fmSquad(W,cid,now); if(sq.length>=FM_SQ_MAX-1 || !fmAiStars(W,cid,p)) return null; if(p.age>FM_VET+1) return null;
  var pos=p.pos[0], same=sq.filter(function(x){ return fmFam(x.pos,pos)>=0.97; }).sort(function(a,b){ return b.ca-a.ca; }), st=FM_XAI_START[pos]||1, ref=same.length>=st?same[st-1].ca:0, d=p.ca-ref; if(d<1.5) return null;
  var v=fmValue(p), mul=fmClamp(0.95+d*0.04, 0.95, 1.2), av=fmBudget(c)-fmCommitted(W,cid); return {d:d, cap:Math.floor(Math.min(v*mul, av*0.6)*2)/2, v:v}; }
/* 감독이 자유계약 선수에 입찰했을 때: 그 선수가 가장 필요한 AI 구단이 한 단계 높게 맞받아친다 (낼 수 있는 최고가까지) → {cid, amt} 또는 null */
function fmAiCounter(W, pid, amt, me, now, top){ var own=fmOwner(W); if(own[pid] || !/^p/.test(pid)) return null; var p=fmPlayer(pid, null, now, W.world.sn); if(!p) return null; var next=Math.ceil(amt*1.05*2)/2, best=null;
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt || cid===me) return; var sq=fmSquad(W,cid,now); if(fmTop14(sq)>=fmAiCapStr(W, now, cid)) return; var n=fmAiNeed(W,cid,p,now,sq); if(!n || n.cap<next) return; if(!best || n.cap>best.cap || (n.cap===best.cap && cid<best.cid)) best={cid:cid, cap:n.cap}; });
  return best?{cid:best.cid, amt:next, cap:best.cap}:null; }
function fmAiCapStr(W, now, cid){ var hs=fmLg(W).filter(function(c){ return fmHuman(W,c); }).map(function(c){ return fmStrength(W,c,now); }); return Math.max(FM_AIS_FLOOR, (hs.length?Math.max.apply(null,hs):FM_AIS_FLOOR+FM_AIS_GAP)-FM_AIS_GAP)+(cid && typeof fmTierOf==='function' && fmTierOf(W, cid)!=null?FM_TR_T[fmTierOf(W, cid)].buy+FM_AIS_GAP:0); }      /* v0.76 체급마다 다른 상한 */
/* AI 구단의 영입: 1시간마다 한 구단이 자기 팀을 가장 많이 끌어올릴 자유계약 선수를 경매에 올린다(최소 입찰가로 시작 — 감독이 더 부르면 뺏을 수 있다).
   선수단이 너무 많으면 후보 선수를 내보낸다. 같은 시간대에는 누가 계산해도 같은 결과(시드 고정)라 서버 · 화면이 겹쳐도 한 번만 반영된다.
   v0.26 포지션 정원(FM_NEED)을 지킨다:
   · 내보내기 — 정원보다 많은 자리의 후보만(골키퍼가 3명 이상이면 가장 약한 골키퍼부터). 전에는 '가장 약한 후보'를 내보내다 보니 백업 골키퍼 · 풀백이 먼저 나가 골키퍼 1명 구단이 생겼다
   · 빈 자리 먼저 — 정원보다 모자란 자리가 있으면 스타보다 그 자리를 채울 만한 선수(후보급 이상 · 가장 싼 선수)를 먼저 데려온다 */
function fmAiCnt(sq){ var c={}; sq.forEach(function(x){ c[x.pos[0]]=(c[x.pos[0]]||0)+1; }); return c; }
function fmAiShort(sq){ var c=fmAiCnt(sq); return Object.keys(FM_NEED).filter(function(k){ return (c[k]||0)<FM_NEED[k]; }); }
/* 내보낼 후보: 선발이 아니고 임대와 얽히지 않았으며, 그 자리에 정원보다 많은 선수 → 없으면 null */
function fmAiDrop(W, cid, sq){ var c=W.clubs[cid], cnt=fmAiCnt(sq), xi=fmAutoXI(sq, (FM_FORM[fmAiShape(c,sq).form]||FM_FORM['4-4-2'])).xi;
  var cand=sq.filter(function(x){ return xi.indexOf(x.id)<0 && !x.d.loan && !x.d.lo && (cnt[x.pos[0]]||0)>(FM_NEED[x.pos[0]]||0) && !(typeof fmIsLeg==='function' && fmIsLeg(x.id)); }),      /* v0.78 전설은 내보내지 않는다 */
      gk=(cnt.GK||0)>FM_NEED.GK, pro=function(x){ return x.age<=21 && x.pa-x.ca>=6; };
  if(cand.some(function(x){ return !pro(x); })) cand=cand.filter(function(x){ return !pro(x); });      /* v0.27: 잠재력이 큰 21세 이하(드래프트 유망주 등)는 다른 후보가 있는 한 내보내지 않는다 */
  return cand.sort(function(a,b){ return (gk?((b.pos[0]==='GK')-(a.pos[0]==='GK')):0) || a.ca-b.ca || b.age-a.age || (a.id<b.id?-1:1); })[0]||null; }
/* 모자란 자리를 채울 선수: 그 자리 · 후보급(선수단 16번째 능력 −3, 최소 74) 이상 · 낼 수 있는 값 안에서 가장 싼 선수(같으면 능력 높은 쪽) */
function fmAiFill(W, cid, sq, free, now){ var short=fmAiShort(sq); if(!short.length || sq.length>=FM_SQ_MAX-1) return null; var c=W.clubs[cid], cas=sq.map(function(x){ return x.ca; }).sort(function(a,b){ return b-a; }), lo=Math.max(74, (cas[Math.min(15,cas.length-1)]||74)-3), av=(fmBudget(c)-fmCommitted(W,cid))*0.6, best=null;
  free.forEach(function(p){ if(short.indexOf(p.pos[0])<0 || p.ca<lo || p.age>FM_VET+1 || (typeof fmIsLeg==='function' && fmIsLeg(p.id))) return; var min=fmMinBid(W,p.id,now); if(min>av) return; if(!best || min<best.min || (min===best.min && (p.ca>best.p.ca || (p.ca===best.p.ca && p.id<best.p.id)))) best={p:p, min:min, fill:1}; });
  return best; }
function fmAiShop(W, now){ if(!W || !W.world || !fmWindow(W,now).open) return []; var b78=typeof fmB78==='function' && fmB78(W), step=b78?Math.max(FM_AIS_MIN, Math.round(FM_AIS_STEP*fmDm(W)/86400000)):FM_AIS_STEP, bk=Math.floor(now/step), mk=W.market||{}; if(b78?(+mk.ais8||0)>=bk*step:(+mk.ais||0)>=bk) return []; if(!fmLg(W).some(function(c){ return fmHuman(W,c); })) return [];      /* v0.78 한 구단의 차례가 시즌 달력으로 한 시간(시즌이 빨리 돌면 더 자주 — 가장 짧게 5분). 표시는 그 차례의 시작 시각(ais8) */
  var tB=bk*step, out=b78?{ais8:tB}:{ais:bk}, clubP=null, own=fmOwner(W), au={}, bidder={}, H=(W.world.set.aucH||12)*3600000;
  fmAuctions(W,true).forEach(function(a){ au[a.pid]=1; if(a.top) bidder[a.top.cid]=1; });
  var ais=fmLg(W).filter(function(cid){ var c=W.clubs[cid]; return c && c.ai && !c.virt && !bidder[cid]; }), r=fmRng('ais|'+W.world.seed+'|'+(b78?tB:bk)), order=fmShuffle(ais, r), free=fmFreeIds(W).filter(function(id){ return id.charAt(0)==='p' && !au[id]; }).map(function(id){ return fmPlayer(id, null, now, W.world.sn); }).filter(function(p){ return p && p.ca>=74; });
  for(var i=0;i<order.length;i++){ var cid=order[i], c=W.clubs[cid], sq=fmSquad(W,cid,now), best=fmAiFill(W, cid, sq, free, now);      /* 빈 자리는 전력 상한과 상관없이 채운다 */
    if(!best){ if(fmTop14(sq)>=fmAiCapStr(W, now, cid)) continue;
      free.forEach(function(p){ var n=fmAiNeed(W,cid,p,now,sq); if(!n) return; var min=fmMinBid(W,p.id,now); if(n.cap<min) return; var sc=n.d-min/250; if(!best || sc>best.sc) best={p:p, sc:sc, min:min}; }); }
    if(!best) continue; var k=best.p.id+'~'+tB.toString(36), e={pid:best.p.id, sel:'', min:best.min, st:tB, end:tB+H, b:{}, ai:1}; e.b[cid]=[best.min, tB]; out.au={}; out.au[k]=e;
    if(sq.length>=FM_AIS_SQ){ var rel=fmAiDrop(W, cid, sq); if(rel){ clubP={coll:'fm_club', id:cid, patch:{pl:{}}}; clubP.patch.pl[rel.id]=null; out.log={}; out.log['x'+tB.toString(36)+rel.id]={t:tB, pid:rel.id, from:cid, to:'', amt:0, ai:1}; } }
    break; }
  return [{coll:'fm_market', id:'main', patch:out}].concat(clubP?[clubP]:[]); }
/* AI 구단이 자기 선수를 팔 때 부르는 값의 배율: 에이스(상위 3명) 1.8 · 주전(상위 11명) 1.5 · 준주전(16명까지) 1.25 · 그 밖 1.05, 노장은 15% 싸게 */
var FM_AIR_C={};
function fmAiAskMul(W, pid, now){ var cid=fmOwner(W)[pid], c=cid&&W.clubs[cid]; if(!c || !c.ai || c.virt) return 1.25; var ids=Object.keys(c.pl||{}).filter(function(k){ return c.pl[k]; }), key=ids.length+'|'+ids.join(','), h=FM_AIR_C[cid];
  if(!h || h.k!==key){ var sq=fmSquad(W,cid,now).sort(function(a,b){ return b.ca-a.ca; }), m={}; sq.forEach(function(p,i){ m[p.id]=i; }); h=FM_AIR_C[cid]={k:key, m:m}; }
  var rk=h.m[pid]; if(rk==null) return 1.25; var mul=rk<3?1.8:(rk<11?1.5:(rk<16?1.25:1.05)), b=fmBase(pid); if(b && fmAge(b, W.world.sn)>=FM_VET) mul*=0.85; return mul; }
/* AI 구단은 한 자리에 선수가 너무 적어지면 팔지 않는다 (골키퍼 2명 · 그 밖 자리는 정원보다 1명 적은 수까지) */
function fmAiKeeps(W, pid, now){ var cid=fmOwner(W)[pid], c=cid&&W.clubs[cid]; if(!c || !c.ai || c.virt) return false; var b=fmBase(pid), pos=b.pos[0], n=fmSquad(W,cid,now).filter(function(p){ return p.pos[0]===pos; }).length; return n<=Math.max(1, (FM_NEED[pos]||1)-1); }

/* ══════════ 2. 승부 예측 (v0.18) ══════════
   다른 감독이 낀 아직 안 치른 경기(리그 · 컵 · 챔스)의 결과(홈 승 · 무 · 원정 승)를 미리 찍는다. 맞히면 배당 × 1억 + 경험치.
   배당은 두 팀 전력 차로 정한다(찍은 순간의 배당으로 고정). 내 경기는 찍을 수 없고, 경기가 시작되면(진행 중 표시) 잠긴다. 한 번에 FM_PD_MAX 경기까지.
   club.pd[fid]={p:'H'|'D'|'A', od, t, h, a, k} · club.pdS={sn, n, hit, earn} · club.pdL=[최근 결과 6개] · 장부 pd|시즌|fid */
var FM_PD_MAX=6, FM_PD_BASE=1, FM_PD_XP=5;
function fmPdProb(W, h, a, now, neutral){ var d=fmStrength(W,h,now)-fmStrength(W,a,now)+(neutral?0:0.5), pd=0.27*Math.exp(-Math.pow(d/6,2)), ph=(1/(1+Math.exp(-d/4.2)))*(1-pd); return {H:ph, D:pd, A:Math.max(0.01, 1-ph-pd)}; }
function fmPdOdds(W, h, a, now, neutral){ var p=fmPdProb(W,h,a,now,neutral), o={}; ['H','D','A'].forEach(function(k){ o[k]=fmClamp(Math.round(0.9/Math.max(.01,p[k])*10)/10, 1.1, 9); }); return o; }
/* 예상 확률(%) — 셋의 합이 100 */
function fmPdPct(W, h, a, now, neutral){ var p=fmPdProb(W,h,a,now,neutral), H=Math.round(p.H*100), A=Math.round(p.A*100); return {H:H, A:A, D:Math.max(0, 100-H-A)}; }
/* 찍을 수 있는 경기 [{fid, k, h, a, lab, od, live}] — 다른 감독이 낀 다음 경기들 (내 경기 제외) */
function fmPdList(W, me, now){ var out=[], seen={}, hu=fmLg(W).filter(function(c){ return fmHuman(W,c) && c!==me; }), live=(W.res&&W.res.live)||{}, add=function(f, k, lab, neutral){ if(!f || seen[f.fid] || f.h===me || f.a===me || !W.clubs[f.h] || !W.clubs[f.a]) return; seen[f.fid]=1; var lv=live[f.fid]; out.push({fid:f.fid, k:k, h:f.h, a:f.a, lab:lab, od:fmPdOdds(W,f.h,f.a,now,neutral), pr:fmPdPct(W,f.h,f.a,now,neutral), live:!!(lv && now-(lv.at||0)<3*3600000)}); };
  var fx=fmFixtures(W); hu.forEach(function(c){ var n=0; for(var i=0;i<fx.length && n<2;i++){ var f=fx[i]; if((f.h===c||f.a===c) && !fmRes(W,f.fid)){ n++; add(f, 'L', f.x?'리그 추가 경기':'리그 '+(f.r+1)+'R'); } } });
  fmCup(W).forEach(function(rd, ri){ rd.forEach(function(t){ if(t.bye || t.res || !t.h || !t.a) return; if(hu.indexOf(t.h)<0 && hu.indexOf(t.a)<0) return; add(t, 'C', '컵'); }); });
  if(fmCLOn(W)){ var C=fmCL(W), cnt={}; C.all.forEach(function(f){ if(f.res || !f.ready || !f.h || !f.a) return; var hh=hu.indexOf(f.h)>=0?f.h:(hu.indexOf(f.a)>=0?f.a:''); if(!hh) return; cnt[hh]=(cnt[hh]||0)+1; if(cnt[hh]>2) return; add(f, 'E', '챔스 '+(typeof fmCLName==='function'?fmCLName(f):''), f.st==='F'); }); }
  return out; }
/* v0.19 참가비: 찍을 때 참가비(억 단위 값, 1원 = 1e-8)를 건다 — 예산에서 바로 빠지고(장부 pds|시즌|경기), 맞히면 참가비 × 배당을 받는다(pd|시즌|경기), 틀리면 잃는다.
   예측을 지우거나 시즌이 바뀌어 무효가 되면 돌려받는다. 참가비 범위는 관리자가 정한다(world.set.pdMin · pdMax, 기본 1원 ~ 5억 — 0.80). 참가비 없이 찍어 둔 예전 예측은 예전 방식(배당 × 1억)으로 정산 */
var FM_PD_MIN=1e-8, FM_PD_TOP=5, FM_PD_CEIL=1000;      /* v0.80 기본 상한 1억 → 5억 */
function fmWonR(v){ return Math.round((+v||0)*1e8)/1e8; }
function fmWon(v){ v=+v||0; var w=Math.round(Math.abs(v)*1e8), s=v<0?'-':''; if(w>=1e8) return s+(Math.round(w/1e6)/100).toLocaleString('ko-KR')+'억'; if(w>=1e4) return s+(Math.round(w/100)/100).toLocaleString('ko-KR')+'만'; return s+w.toLocaleString('ko-KR')+'원'; }
function fmPdLim(W){ var st=(W.world&&W.world.set)||{}, mn=+st.pdMin>0?+st.pdMin:FM_PD_MIN, mx=+st.pdMax>0?+st.pdMax:FM_PD_TOP; if(mx<mn) mx=mn; return {min:mn, max:mx}; }
function fmPdSet(W, me, mn, mx){ if(fmAdmin(W)!==me) return {err:'관리자만 바꿀 수 있습니다'}; mn=fmWonR(mn); mx=fmWonR(mx); if(!(mn>=FM_PD_MIN)) return {err:'최소 참가비는 1원 이상입니다'}; if(!(mx>=mn)) return {err:'최대 참가비는 최소 참가비 이상이어야 합니다'}; if(mx>FM_PD_CEIL) return {err:'최대 참가비는 '+fmWon(FM_PD_CEIL)+'까지입니다'};
  return {patches:[{coll:'fm_world', id:'main', patch:{set:{pdMin:mn, pdMax:mx}}}]}; }
function fmPdPick(W, me, fid, pick, now, amt){ var c=W.clubs[me]; if(!c || c.ai) return {err:'감독만 할 수 있습니다'}; var pd=c.pd||{}, q={pd:{}}, cur=pd[fid], sk=function(x){ return 'pds|'+x.sn+'|'+fid; };
  if(!pick){ if(!cur) return {err:'찍은 경기가 아닙니다'}; if(fmResAny(W,fid)) return {err:'이미 끝난 경기입니다'}; var lv0=(W.res&&W.res.live||{})[fid]; if(cur.st && lv0 && now-(lv0.at||0)<3*3600000) return {err:'이미 시작된 경기입니다'}; q.pd[fid]=null; if(cur.st){ q.led={}; q.led[sk(cur)]=null; } return {patches:[{coll:'fm_club', id:me, patch:q}], back:cur.st||0}; }
  if(['H','D','A'].indexOf(pick)<0) return {err:'홈 승 · 무승부 · 원정 승 중에서 고르세요'}; var f=fmPdList(W,me,now).filter(function(x){ return x.fid===fid; })[0]; if(!f) return {err:'지금은 찍을 수 없는 경기입니다'}; if(f.live) return {err:'이미 시작된 경기입니다'};
  var n=Object.keys(pd).filter(function(k){ return pd[k] && k!==fid; }).length; if(n>=FM_PD_MAX) return {err:'한 번에 '+FM_PD_MAX+'경기까지 찍을 수 있습니다'};
  var lim=fmPdLim(W); amt=amt==null?lim.max:fmWonR(amt); if(!(amt>=lim.min-1e-12) || amt>lim.max+1e-12) return {err:'참가비는 '+fmWon(lim.min)+' ~ '+fmWon(lim.max)+'입니다'};
  var free=fmBudget(c)-fmCommitted(W,me)+((cur&&cur.st)||0); if(free<amt) return {err:'예산이 부족합니다'};
  q.pd[fid]={p:pick, od:f.od[pick], pr:f.pr[pick], st:amt, t:now, h:f.h, a:f.a, k:f.k, sn:W.world.sn}; q.led={}; if(cur && cur.st && cur.sn!==W.world.sn) q.led[sk(cur)]=null; q.led['pds|'+W.world.sn+'|'+fid]=-amt;
  return {patches:[{coll:'fm_club', id:me, patch:q}], od:f.od[pick], st:amt, win:fmWonR(amt*f.od[pick])}; }
/* 어느 대회든 fid 의 결과 (리그 · 컵 · 챔스는 모두 res.r 에 있다) */
function fmResAny(W, fid){ return (W.res && W.res.r && W.res.r[fid]) || null; }
/* 정산: 결과가 나온 예측을 맞혔는지 보고 상금 · 경험치 · 기록. 시즌이 바뀌면 남은 예측은 지운다 */
function fmPdSettle(W, now){ var out=[], sn=W.world.sn; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || !c.pd) return; var q={pd:{}, led:{}, inbox:{}}, S=(c.pdS && c.pdS.sn===sn)?{sn:sn, n:c.pdS.n||0, hit:c.pdS.hit||0, earn:c.pdS.earn||0}:{sn:sn, n:0, hit:0, earn:0}, L=(c.pdL||[]).slice(), any=false, xp=0;
    Object.keys(c.pd).sort().forEach(function(fid){ var x=c.pd[fid]; if(!x) return; if(x.sn!==sn){ q.pd[fid]=null; if(x.st) q.led['pds|'+x.sn+'|'+fid]=null; any=true; return; } var r=fmResAny(W,fid); if(!r) return; any=true; var res=r.hg>r.ag?'H':(r.hg<r.ag?'A':'D'), ok=res===x.p, st=+x.st||0, pay=ok?(st?fmWonR(st*x.od):Math.round(x.od*FM_PD_BASE*10)/10):0, net=fmWonR(pay-st);
      q.pd[fid]=null; S.n++; S.earn=fmWonR(S.earn+net); if(ok){ S.hit++; q.led['pd|'+sn+'|'+fid]=pay; xp+=FM_PD_XP; }
      var hn=(W.clubs[r.h]||{}).nm||'?', an=(W.clubs[r.a]||{}).nm||'?'; L.unshift({fid:fid, h:r.h, a:r.a, hg:r.hg, ag:r.ag, p:x.p, ok:ok?1:0, amt:net, st:st, t:r.at||now});
      q.inbox['mpd'+sn+fid]={t:(r.at||now)+1, k:'league', x:'승부 예측 '+(ok?'적중! ':'빗나감 — ')+hn+' '+r.hg+' : '+r.ag+' '+an+(ok?' · '+fmWon(pay)+'을 받았습니다 ('+(st?'참가비 '+fmWon(st)+' × ':'')+'배당 '+x.od+'배)':(st?' · 참가비 '+fmWon(st)+'을 잃었습니다':''))}; });
    if(!any) return; if(!Object.keys(q.led).length) delete q.led; if(!Object.keys(q.inbox).length) delete q.inbox; q.pdS=S; q.pdL=L.slice(0,6); if(xp) q.xp=(+c.xp||0)+xp; out.push({coll:'fm_club', id:cid, patch:q}); });
  return out; }
/* 이번 시즌 예측 순위 [{cid, n, hit, earn}] */
function fmPdRank(W){ var sn=W.world.sn; return fmLg(W).filter(function(c){ return fmHuman(W,c); }).map(function(c){ var s=W.clubs[c].pdS; s=(s && s.sn===sn)?s:{n:0, hit:0, earn:0}; return {cid:c, n:s.n||0, hit:s.hit||0, earn:s.earn||0}; }).sort(function(a,b){ return b.hit-a.hit || b.earn-a.earn || a.n-b.n; }); }

/* ══════════ 3. 라이벌 · 내기 (v0.18) ══════════
   라이벌: 감독이 다른 감독 구단 하나를 라이벌로 정한다(club.rv={cid, sn}). 라이벌과의 공식 경기를 이기면 보너스 FM_RV_WIN억 + 통산 전적(club.rvr).
   내기: 두 감독이 맞대결 한 경기에 같은 금액을 건다. 상대가 수락하면 양쪽 예산에서 빠지고(장부 bet|id), 이긴 쪽이 모두 가져간다(betw|id). 비기면 돌려받는다.
   market.bet[id]={a(건 사람), b(받은 사람), fid, k, amt, st:'p'(대기) · 'on'(성립) · 'no'(거절) · 'x'(취소 · 만료) · 'done', t, win} */
var FM_RV_WIN=3, FM_BET_MAX=50, FM_BET_OPEN=3, FM_BET_TTL=48*3600000;
function fmRvSet(W, me, cid, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'감독만 할 수 있습니다'}; if(!cid) return {patches:[{coll:'fm_club', id:me, patch:{rv:null, rvr:null}}]}; if(cid===me || !fmHuman(W,cid) || fmLg(W).indexOf(cid)<0) return {err:'다른 감독의 구단만 라이벌로 정할 수 있습니다'};
  if(c.rv && c.rv.cid===cid) return {err:'이미 라이벌입니다'}; return {patches:[{coll:'fm_club', id:me, patch:{rv:{cid:cid, sn:W.world.sn, t:now||0}, rvr:{w:0, d:0, l:0}}}]}; }
/* 두 구단 사이의 아직 안 치른 경기 [{fid, k, lab, h, a}] */
function fmVsFx(W, x, y){ var out=[], both=function(f){ return (f.h===x&&f.a===y)||(f.h===y&&f.a===x); }; fmFixtures(W).forEach(function(f){ if(both(f) && !fmRes(W,f.fid)) out.push({fid:f.fid, k:'L', h:f.h, a:f.a, lab:(f.x?'리그 추가 경기':'리그 '+(f.r+1)+'R')}); });
  fmCup(W).forEach(function(rd){ rd.forEach(function(t){ if(!t.bye && !t.res && t.h && t.a && both(t)) out.push({fid:t.fid, k:'C', h:t.h, a:t.a, lab:'컵'}); }); });
  if(fmCLOn(W)) fmCL(W).all.forEach(function(f){ if(!f.res && f.ready && f.h && f.a && both(f)) out.push({fid:f.fid, k:'E', h:f.h, a:f.a, lab:'챔스'}); });
  return out; }
/* 두 구단의 이번 시즌 맞대결 결과 [{fid, h, a, hg, ag, pk, at}] */
function fmVsRes(W, x, y){ var R=(W.res&&W.res.r)||{}, out=[]; for(var f in R){ var r=R[f]; if(r && ((r.h===x&&r.a===y)||(r.h===y&&r.a===x)) && /^[LCES]/.test(f)) out.push({fid:f, h:r.h, a:r.a, hg:r.hg, ag:r.ag, pk:r.pk||null, at:r.at||0}); } return out.sort(function(p,q){ return p.at-q.at; }); }
function fmResWin(r){ return r.hg>r.ag?r.h:(r.hg<r.ag?r.a:(r.pk?(r.pk[0]>r.pk[1]?r.h:r.a):'')); }
function fmBets(W){ var b=(W.market&&W.market.bet)||{}; return Object.keys(b).filter(function(k){ return b[k]; }).map(function(k){ var x=b[k]; return {id:k, a:x.a, b:x.b, fid:x.fid, k:x.k, amt:+x.amt||0, st:x.st, t:x.t||0, win:x.win||'', lab:x.lab||''}; }); }
function fmBetFree(W, cid){ return fmBudget(W.clubs[cid])-fmCommitted(W,cid); }
function fmBetNew(W, me, opp, fid, amt, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'감독만 할 수 있습니다'}; if(opp===me || !fmHuman(W,opp)) return {err:'다른 감독과만 내기할 수 있습니다'}; amt=Math.round((+amt||0)*2)/2; if(!(amt>=1) || amt>FM_BET_MAX) return {err:'내기 금액은 1억 ~ '+fmMoney(FM_BET_MAX)+'입니다'};
  var f=fmVsFx(W,me,opp).filter(function(x){ return x.fid===fid; })[0]; if(!f) return {err:'두 구단의 남은 경기가 아닙니다'}; var lv=(W.res&&W.res.live||{})[fid]; if(lv && now-(lv.at||0)<3*3600000) return {err:'이미 시작된 경기입니다'};
  var L=fmBets(W); if(L.some(function(b){ return b.fid===fid && (b.st==='p'||b.st==='on'); })) return {err:'이 경기에는 이미 내기가 있습니다'}; if(L.filter(function(b){ return b.a===me && b.st==='p'; }).length>=FM_BET_OPEN) return {err:'답을 기다리는 내기가 '+FM_BET_OPEN+'개입니다 — 먼저 정리하세요'};
  if(fmBetFree(W,me)<amt) return {err:'예산이 부족합니다'}; var id='b'+now.toString(36)+me, q={bet:{}}, ib={}; q.bet[id]={a:me, b:opp, fid:fid, k:f.k, lab:f.lab, amt:amt, st:'p', t:now};
  ib['mbet'+id]={t:now, k:'league', x:c.mgr.n+' 감독이 내기를 걸었습니다 — '+f.lab+' '+W.clubs[f.h].nm+' vs '+W.clubs[f.a].nm+', '+fmMoney(amt)+'. 도전 › 라이벌에서 수락 · 거절하세요'};
  return {id:id, patches:[{coll:'fm_market', id:'main', patch:q}, {coll:'fm_club', id:opp, patch:{inbox:ib}}]}; }
function fmBetAct(W, me, id, act, now){ var b=fmBets(W).filter(function(x){ return x.id===id; })[0]; if(!b) return {err:'없는 내기입니다'}; if(b.st!=='p') return {err:'이미 정리된 내기입니다'}; var q={bet:{}}, out=[];
  if(act==='cancel'){ if(b.a!==me) return {err:'내가 건 내기만 취소할 수 있습니다'}; q.bet[id]={st:'x'}; return {patches:[{coll:'fm_market', id:'main', patch:q}]}; }
  if(b.b!==me) return {err:'내게 온 내기가 아닙니다'}; var ib={};
  if(act==='no'){ q.bet[id]={st:'no'}; ib['mbetn'+id]={t:now, k:'league', x:W.clubs[me].mgr.n+' 감독이 내기를 거절했습니다 ('+fmMoney(b.amt)+')'}; return {patches:[{coll:'fm_market', id:'main', patch:q}, {coll:'fm_club', id:b.a, patch:{inbox:ib}}]}; }
  if(fmResAny(W,b.fid)) { q.bet[id]={st:'x'}; return {err:'이미 끝난 경기입니다', patches:[{coll:'fm_market', id:'main', patch:q}]}; } var lv=(W.res&&W.res.live||{})[b.fid]; if(lv && now-(lv.at||0)<3*3600000) return {err:'이미 시작된 경기입니다'};
  if(fmBetFree(W,me)<b.amt) return {err:'예산이 부족합니다'}; if(fmBetFree(W,b.a)<b.amt){ q.bet[id]={st:'x'}; return {err:'상대 감독의 예산이 모자라 내기가 취소됐습니다', patches:[{coll:'fm_market', id:'main', patch:q}]}; }
  q.bet[id]={st:'on', at:now}; var la={}, lb={}; la['bet|'+id]=-b.amt; lb['bet|'+id]=-b.amt; ib['mbeto'+id]={t:now, k:'league', x:W.clubs[me].mgr.n+' 감독이 내기를 받았습니다 — '+fmMoney(b.amt)+'씩 걸렸습니다. 이긴 쪽이 '+fmMoney(b.amt*2)+'을 가져갑니다'};
  return {patches:[{coll:'fm_market', id:'main', patch:q}, {coll:'fm_club', id:b.a, patch:{led:la, inbox:ib}}, {coll:'fm_club', id:me, patch:{led:lb}}]}; }
/* 정산: 성립한 내기의 경기가 끝났으면 승자에게 · 대기 중인 내기가 오래됐거나 경기가 끝났으면 만료 · 라이벌전 결과 */
function fmBetSettle(W, now){ var q={bet:{}}, P=fmPatchMap(), any=false, ibx={}, ib=function(cid, k, x){ (ibx[cid]=ibx[cid]||{})[k]={t:now, k:'league', x:x}; };
  fmBets(W).forEach(function(b){ var r=fmResAny(W,b.fid);
    if(b.st==='p'){ if(r || now-b.t>FM_BET_TTL){ q.bet[b.id]={st:'x'}; any=true; } return; } if(b.st!=='on' || !r) return; any=true; var w=fmResWin(r), sc=W.clubs[r.h].nm+' '+r.hg+' : '+r.ag+' '+W.clubs[r.a].nm;
    if(!w){ P.c(b.a).led['betw|'+b.id]=b.amt; P.c(b.b).led['betw|'+b.id]=b.amt; [b.a,b.b].forEach(function(c){ ib(c, 'mbetr'+b.id, '내기 무승부 — '+sc+'. '+fmMoney(b.amt)+'을 돌려받았습니다'); }); }
    else { var l=w===b.a?b.b:b.a; P.c(w).led['betw|'+b.id]=b.amt*2; ib(w, 'mbetr'+b.id, '내기 승리! '+sc+' — '+fmMoney(b.amt*2)+'을 가져갑니다'); ib(l, 'mbetr'+b.id, '내기 패배 — '+sc+'. 건 돈 '+fmMoney(b.amt)+'을 잃었습니다'); }
    q.bet[b.id]={st:'done', win:w, at2:now}; });
  /* 라이벌전 */
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || !c.rv || !c.rv.cid || !W.clubs[c.rv.cid]) return; var done=(c.rvd && c.rvd.sn===W.world.sn)?c.rvd:{sn:W.world.sn}, add={}, R=c.rvr||{w:0,d:0,l:0}, T={w:R.w||0, d:R.d||0, l:R.l||0}, n=0;
    fmVsRes(W, cid, c.rv.cid).forEach(function(r){ if(done[r.fid] || (r.at||0)<(c.rv.t||0)) return; n++; add[r.fid]=1; var w=fmResWin(r), sc=W.clubs[r.h].nm+' '+r.hg+' : '+r.ag+' '+W.clubs[r.a].nm;
      if(w===cid){ T.w++; P.c(cid).led['rv|'+W.world.sn+'|'+r.fid]=FM_RV_WIN; ib(cid, 'mrv'+r.fid, '라이벌전 승리! '+sc+' — 보너스 '+fmMoney(FM_RV_WIN)); } else if(!w) T.d++; else { T.l++; ib(cid, 'mrv'+r.fid, '라이벌전 패배 — '+sc); } });
    if(n){ any=true; var p=P.c(cid); p.rvr=T; p.rvd=Object.assign({sn:W.world.sn}, add); } });
  if(!any) return []; var out=P.out(Object.keys(q.bet).length?[{coll:'fm_market', id:'main', patch:q}]:[]); out.forEach(function(p){ if(p.coll==='fm_club'){ if(!Object.keys(p.patch.pl).length) delete p.patch.pl; if(!Object.keys(p.patch.led).length) delete p.patch.led; if(ibx[p.id]){ p.patch.inbox=ibx[p.id]; delete ibx[p.id]; } } });
  Object.keys(ibx).forEach(function(cid){ out.push({coll:'fm_club', id:cid, patch:{inbox:ibx[cid]}}); }); return out; }

/* ══════════ 4. 시즌 사이 이벤트 대회 — 국가대항전 (v0.18) ══════════
   시즌이 끝나면 새 시즌 전까지 휴식기(world.set.evH 시간 — 0 · 6 · 12 · 24 · 48, 기본 FM_EV_H=6, 0 이면 없음)를 두고 8개국 단판 토너먼트를 연다.
   · 팀: 선수 팩의 실존 선수로 짠 8개 나라(전력 상위 7 + 대한민국), 나라마다 18명. 능력치는 지금 소속 구단에서의 값(자유계약이면 기본값), 컨디션은 모두 100.
   · 감독은 나라 하나를 골라 맡는다(먼저 고른 사람 차지, 고르기 시간 pkEnd 까지). 전술은 그 감독의 구단 전술, 선발은 자동. 안 고른 나라는 AI.
   · 8강 → 4강 → 결승. 고르기 시간이 지나면 AI 끼리의 경기는 자동, 감독이 낀 경기는 감독이 시작(결과는 바로 계산)하거나 마감(end) 때 자동.
   · 우승 FM_EV_PZ[0]억 · 준우승 [1]억 · 4강 [2]억(감독이 맡은 나라만), 기록은 world.hist.s{시즌}.ev. 구단 선수의 컨디션 · 부상 · 기록에는 영향 없음.
   world.ev={sn, at, pkEnd, end, st:'on'|'done', pk:{cid:nat}, r:{fid:{h,a,hg,ag,pk,sc,at,by}}, champ} */
var FM_EV_H=6, FM_EV_HS=[0,6,12,24,36,48], FM_EV_PZ=[30,15,5], FM_EV_NEED={GK:2,CB:3,LB:1,RB:1,DM:2,CM:3,AM:1,LW:1,RW:1,ST:2}, FM_EV_N=18;
function fmEvH(W){ var h=W.world.set&&W.world.set.evH; return h==null?FM_EV_H:(+h||0); }
/* 나라 고르기 시간: 휴식기의 4분의 1, 2시간 ~ 6시간 (6시간 → 2 · 12 → 3 · 24 이상 → 6), 휴식기의 절반을 넘지 않는다 */
function fmEvPkH(H){ return Math.min(6, Math.max(2, H*0.25), H/2); }
function fmSetEvH(W, me, h){ if(fmAdmin(W)!==me) return {err:'관리자만 바꿀 수 있습니다'}; h=+h||0; if(FM_EV_HS.indexOf(h)<0) return {err:'없음 · 24 · 36 · 48시간 중에서 고르세요'}; return {patches:[{coll:'fm_world', id:'main', patch:{set:{evH:h, evV:57}}}]}; }      /* evV: 0.57 뒤에 관리자가 직접 고른 값이라는 표시(fmEvH) */
/* 참가국과 선수 명단: v0.56 부터 v56.js 의 fmEvTeams(W) — 대회 종류(월드컵 · 유로 · 코파 아메리카 · 아시안컵)에 따라, 모든 구단에서 지금 능력순으로 소집 */
function fmEvNow(W){ var e=W.world.ev; return (e && e.sn===W.world.sn)?e:null; }
/* 대진과 진행 상황 {ev, teams, rounds:[[{fid, h, a, res, win, ready}]], champ, of:{nat:cid}} */
function fmEvSt(W){ var e=fmEvNow(W); if(!e) return null; var T=fmEvTeams(W), r=fmRng('ev|'+W.world.seed+'|'+e.sn), ord=fmShuffle(T.map(function(t){ return t.nat; }), r), R=e.r||{}, of={}, k; for(k in (e.pk||{})) if(e.pk[k]) of[e.pk[k]]=k;
  var mk=function(rd, i, h, a){ var fid='N'+e.sn+'_'+rd+'_'+i, res=R[fid]||null, win=res?(res.hg>res.ag?res.h:(res.hg<res.ag?res.a:(res.pk&&res.pk[0]>res.pk[1]?res.h:res.a))):''; return {fid:fid, rd:rd, h:h||'', a:a||'', res:res, win:win, ready:!!(h&&a)}; };
  var q=[0,1,2,3].map(function(i){ return mk(0,i,ord[2*i],ord[2*i+1]); }), s=[0,1].map(function(i){ return mk(1,i,q[2*i].win,q[2*i+1].win); }), f=[mk(2,0,s[0].win,s[1].win)];
  return {ev:e, teams:T, rounds:[q,s,f], champ:f[0].win||'', of:of, ord:ord}; }
function fmEvDyn(W, id, now){ var o=fmOwner(W)[id], d=o&&W.clubs[o]?W.clubs[o].pl[id]:null; return d?{a:d.a.slice()}:{a:fmFreeDyn(id, now, W.world.sn).a}; }
/* 한 나라의 경기용 한쪽 — 감독이 맡았으면 그 감독의 구단 전술(표준 포메이션일 때), 아니면 선수단에 맞춘 AI 전술 */
function fmEvSide(W, nat, now, vsStr){ var T=fmEvTeams(W).filter(function(t){ return t.nat===nat; })[0]; if(!T) return null; var E=fmEvSt(W), mgr=E&&E.of[nat], c=mgr&&W.clubs[mgr];
  var pls=T.ids.map(function(id){ var d=fmEvDyn(W,id,now); d.c=[100,now]; d.m=75; var p=fmPlayer(id, d, now, W.world.sn); p.cond=100; p.inj=0; p.sus=0; p.sp=90; return p; });
  var fake={id:'N:'+nat, tac:{form:'4-3-3'}}, tac; if(c && c.tac && FM_FORM[c.tac.form] && !(typeof fmIsCustom==='function' && fmIsCustom(c.tac))){ tac=Object.assign({}, FM_TAC0, c.tac); delete tac.roles; delete tac.fp; delete tac.oop; delete tac.cap; delete tac.tk; }
  else { var sh=fmAiShape(fake, pls), d=fmTop14(pls)-(vsStr||fmTop14(pls)); tac=Object.assign({}, FM_TAC0, {form:sh.form, roles:sh.roles, ment:d>=2?3:(d<=-2?1:2), press:d>=0?2:1, line:d>=2?2:(d<=-2?0:1)}); }
  var S=fmSide({cid:'N:'+nat, name:T.nm, col:FM_EV_COL[nat]||'#3C4A6B', tac:tac, players:pls, xi:[], bn:[], auto:true, autoPick:true}); S.famT=0.9; S.nat=nat; return S; }
var FM_EV_COL={KR:'#C8102E',EN:'#E9EDF5',ES:'#C60B1E',FR:'#1F3A93',BR:'#F7D117',DE:'#2B2E3A',IT:'#1F5ECE',PT:'#0E8F5A',NL:'#E0661C',AR:'#6CB4EE',BE:'#B3122D',JP:'#1B2B5E',HR:'#D2386C',UY:'#4FA8FF'};
function fmEvRun(W, f, now, by){ var M=fmTnMatch(W, 'N', f, now), sc=[]; if(!M) return null; fmMatchRun(M);      /* v0.77 fmTnMatch(v77.js): 컨디션 화살표 · 능력 차 완화 · 조별리그는 90분 */
  (M.ev||[]).forEach(function(e){ if(e && e.t==='goal' && e.p) sc.push([e.m||0, e.p, e.s||0]); }); fmEvRun.M=M;      /* v0.56: 뛴 선수의 성장을 계산하려고 방금 경기를 남겨 둔다 */
  return fmTnKeep(W, 'N', f, {h:f.h, a:f.a, hg:M.score[0], ag:M.score[1], pk:M.pk||null, sc:sc.slice(0,14), at:now, by:by||''}); }
function fmEvStart(W, now){ var H=fmEvH(W), w=W.world, pkH=fmEvPkH(H), ev={sn:w.sn, at:now, pkEnd:now+pkH*3600000, end:now+H*3600000, st:'on', pk:{}, r:{}}, out=[{coll:'fm_world', id:'main', patch:{ev:ev}}], T=(typeof fmMulti==='function' && fmMulti(W))?[]:fmTable(W), ch=T[0]?W.clubs[T[0].cid].nm:'';
  fmLg(W).forEach(function(c){ if(!fmHuman(W,c)) return; var ib={}; ib['mev'+w.sn]={t:now, k:'season', x:'시즌 '+w.sn+' 종료'+(ch?' — 우승 '+ch:'')+'. 새 시즌 전까지 '+H+'시간 동안 국가대항전이 열립니다. 도전 › 대회에서 나라를 고르세요('+(Math.round(pkH*10)/10)+'시간 안에). 우승 상금 '+fmMoney(FM_EV_PZ[0])}; out.push({coll:'fm_club', id:c, patch:{inbox:ib}}); });
  return out; }
function fmEvPick(W, me, nat, now){ var E=fmEvSt(W); if(!E || E.ev.st!=='on') return {err:'지금은 대회 기간이 아닙니다'}; if(!fmHuman(W,me)) return {err:'감독만 고를 수 있습니다'}; if(!E.teams.some(function(t){ return t.nat===nat; })) return {err:'참가국이 아닙니다'};
  if(E.of[nat] && E.of[nat]!==me) return {err:'다른 감독이 먼저 골랐습니다'}; var cur=E.ev.pk&&E.ev.pk[me]; if(cur===nat) return {err:'이미 맡은 나라입니다'};
  var played=function(n){ return E.rounds[0].some(function(f){ return (f.h===n||f.a===n) && f.res; }); }; if(played(nat)) return {err:'이미 경기를 치른 나라입니다'}; if(cur && played(cur)) return {err:'맡은 나라가 이미 경기를 치러 바꿀 수 없습니다'};
  var q={ev:{pk:{}}}; q.ev.pk[me]=nat; return {patches:[{coll:'fm_world', id:'main', patch:q}]}; }
/* 감독이 자기 나라 경기를 시작 (결과는 바로 계산) */
function fmEvPlay(W, me, fid, now){ var E=fmEvSt(W); if(!E || E.ev.st!=='on') return {err:'지금은 대회 기간이 아닙니다'}; var nat=E.ev.pk&&E.ev.pk[me], f=null; E.rounds.forEach(function(rd){ rd.forEach(function(x){ if(x.fid===fid) f=x; }); });
  if(!f || !f.ready) return {err:'아직 상대가 정해지지 않았습니다'}; if(f.res) return {err:'이미 끝난 경기입니다'}; if(!nat || (f.h!==nat && f.a!==nat)) return {err:'내가 맡은 나라의 경기가 아닙니다'}; if(now<E.ev.pkEnd) return {err:'나라 고르기 시간이 끝난 뒤에 시작할 수 있습니다'};
  var res=fmEvRun(W, f, now, me), q={ev:{r:{}}}; q.ev.r[fid]=res; return {res:res, patches:[{coll:'fm_world', id:'main', patch:q}].concat(typeof fmEvGrow==='function'?fmEvGrow(W, fmEvRun.M, fid, now):[])}; }
/* 자동 진행 · 마무리: 고르기 시간이 지나면 AI 끼리의 경기, 마감이 지나면 남은 경기 모두. 결승이 끝나면 상금 · 기록 */
function fmEvTick(W, now){ var e=fmEvNow(W); if(!e || e.st!=='on' || now<e.pkEnd) return []; var add={}, any=false, GR={}, W2={world:Object.assign({}, W.world, {ev:Object.assign({}, e, {r:Object.assign({}, e.r||{})})}), clubs:W.clubs, market:W.market, res:W.res};
  for(var pass=0;pass<3;pass++){ var E=fmEvSt(W2), did=false; E.rounds.forEach(function(rd){ rd.forEach(function(f){ if(!f.ready || f.res) return; var hu=E.of[f.h]||E.of[f.a]; if(hu && now<e.end) return; var res=fmEvRun(W2, f, now, 'auto'); if(!res) return; add[f.fid]=res; W2.world.ev.r[f.fid]=res; did=true; any=true; if(typeof fmEvGrow==='function') fmEvGrow(W, fmEvRun.M, f.fid, now).forEach(function(g){ GR[g.id]=GR[g.id]?fmMerge(GR[g.id], g.patch):g.patch; }); }); }); if(!did) break; }
  var E2=fmEvSt(W2), out=[], wp={ev:{}}; if(any) wp.ev.r=add;
  if(E2.champ){ any=true; wp.ev.st='done'; wp.ev.champ=E2.champ; var fin=E2.rounds[2][0], ru=fin.win===fin.h?fin.a:fin.h, semi=[]; E2.rounds[1].forEach(function(f){ semi.push(f.win===f.h?f.a:f.h); }); var nmOf=function(n){ return FM_NAT[n]||n; }, hist={}; hist['s'+e.sn]={ev:{champ:E2.champ, mgr:E2.of[E2.champ]?W.clubs[E2.of[E2.champ]].mgr.n:''}}; wp.hist=hist;
    fmLg(W).forEach(function(c){ if(!fmHuman(W,c)) return; var nat=(e.pk||{})[c], amt=nat?(nat===E2.champ?FM_EV_PZ[0]:(nat===ru?FM_EV_PZ[1]:(semi.indexOf(nat)>=0?FM_EV_PZ[2]:0))):0, p={inbox:{}};
      p.inbox['mevd'+e.sn]={t:now, k:'season', x:'국가대항전 우승 — '+nmOf(E2.champ)+(E2.of[E2.champ]?' ('+W.clubs[E2.of[E2.champ]].mgr.n+' 감독)':'')+'. 결승 '+nmOf(fin.h)+' '+fin.res.hg+' : '+fin.res.ag+' '+nmOf(fin.a)+(fin.res.pk?' (PK '+fin.res.pk[0]+'-'+fin.res.pk[1]+')':'')+(amt?' · 내 상금 '+fmMoney(amt):'')};
      if(amt){ p.led={}; p.led['ev|'+e.sn]=amt; } out.push({coll:'fm_club', id:c, patch:p}); }); }
  if(!any) return []; Object.keys(GR).forEach(function(cid){ var ex=null; out.forEach(function(p){ if(p.coll==='fm_club' && p.id===cid) ex=p; }); if(ex) ex.patch=fmMerge(GR[cid], ex.patch); else out.push({coll:'fm_club', id:cid, patch:GR[cid]}); });      /* v0.56 뛴 선수의 성장 */
  out.unshift({coll:'fm_world', id:'main', patch:wp}); return out; }
/* 시즌 넘김 문지기: 휴식기 대회를 시작 · 진행시키고, 끝나기 전에는 새 시즌을 미룬다 → null(넘겨도 됨) · {patches} · {wait} */
function fmEvGate(W, now){ var H=fmEvH(W); if(!(H>0)) return null; var e=fmEvNow(W); if(!e) return {patches:fmEvStart(W, now)}; var ps=fmEvTick(W, now); if(ps.length) return {patches:ps}; if(e.st==='done' && now>=e.end) return null; if(e.st!=='done' && now>=e.end+3600000) return null; return {wait:1, end:e.end}; }

/* ══════════ v0.19: 재미로 선수 — 팀 앱 「팀원 관리」의 팀원을 본뜬 선수 ══════════
   팀원 관리의 팀원(탈퇴 제외) 모두가 선수가 된다 (0.19.1 — 0.19.0 은 감독 본인만).
   · 배정: 리그의 모든 구단(감독 · AI)에 한 명씩 무작위로. 구단 수보다 팀원이 많으면 남는 팀원은 자유계약 선수로 이적시장에 나온다.
     나중에 생긴 구단(리그 확장)은 아직 어느 구단에도 배정된 적 없는 자유계약 재미로 선수 중 한 명을 무작위로 받는다. 나중에 팀원 관리에 추가된 팀원은 자유계약 선수.
   · 능력: 리그 첫 시즌 기준 25세 · 능력 80 · 잠재력 별 4개(86). 이미 진행된 리그는 지난 시즌을 반영(나이는 두 시즌에 한 살, 능력은 지난 시즌마다 +1, 잠재력까지).
     나중에 추가된 팀원은 추가된 시즌 기준. 포지션은 팀원 관리의 선호 포지션(첫째가 주 포지션), 능력치는 그 포지션에 맞게 나눈다.
   · 그 뒤로는 여느 선수와 같다(급여 · 계약 3시즌 · 성장 · 판매 · 방출 → 자유계약).
   · 재미로 팀컬러: 실제 소속 클럽이 「FC JEMIRO」(JMR)인 것으로 쳐서, 선발에 재미로 선수가 5 · 8 · 11명이면 팀 케미(클럽) +3 · +4 · +5 (v0.19.2 — 다른 클럽은 +1 · +2 · +3, 한 능력치 최대 +5). 국적은 대한민국.
   기본 정보는 world.hp[선수 ID]={n, pos, by, ca, sn(기준 시즌), cid(처음 배정된 구단, 없으면 ''), num, mid(팀원 ID), t, pf(사진 올림)} — 모든 화면 · 서버 정산이 여기서 선수를 알아본다.
   world.hpd = 처음 배정한 시즌. 팀원 명단을 읽는 일은 화면 쪽(v19_ui.js)이 하고, 팀원 사진은 선수 사진(fm_face)으로 올린다. */
/* v0.20.1 명단에서 빼기: FM_HP_BAN(이름)과 world.hpx[선수 ID](관리자가 지운 선수)는 만들지 않고, 이미 만들어졌으면 fmHpClean 이 지운다
   (구단에 있으면 선수단에서 빼고 그 구단은 다음 배정 때 다른 재미로 선수를 받는다 · 열려 있는 경매도 닫는다) */
var FM_HP_BAN=['동축왕'];
function fmHpOut(W, id, name){ var x=W.world.hpx; return !!((x && x[id]) || FM_HP_BAN.indexOf(String(name||'').trim())>=0); }
/* v0.21: 기준 능력 80 → 82, 잠재력 별 4개(86) → 4.5개(91). 팀원별 포지션 · 스타일 지정(FM_HP_FIX — 팀원 관리의 선호 포지션보다 먼저).
   스타일은 특성으로: 육각형(철인 · 패스) / 침투형(스피드 · 골 결정력) / 연계형(패스 · 플레이메이커). 이미 만든 선수는 fmHpMig 가 한 번 맞춘다(world.hp[id].v=2) */
var FM_HP_AGE=25, FM_HP_CA=82, FM_HP_PA=91, FM_HP_UP=1, FM_HP_CT=3, FM_HP_CL='JMR', FM_HP_V=2, FM_HP_CA_ADD=2;
var FM_HP_FIX=(function(){ var o={}, add=function(names, pos, tr){ names.split(',').forEach(function(n){ o[n]={pos:pos, tr:tr||[]}; }); };
  add('김준호',['ST'],['sta','pas']); add('황민수',['ST'],['spd','fin']); add('김진혁',['ST'],['pas','cre']);
  add('홍승현,전호집',['LW','AM']); add('박진수,이창열',['RW','AM']);
  add('전종근,박병준,백용선,이성훈',['DM','CM']); add('정명호,이동우,안경호',['AM','CM']);
  add('황창원,유성안,임광희',['CB']); add('박정우',['CB','CM']); add('최진호,김진세,이상민,최현국',['RB','LB']); add('전형만',['RB','CM']); add('류현우',['LB','CM']);
  add('박재욱',['GK']); return o; })();
function fmHpShape(name, pos){ var f=FM_HP_FIX[String(name||'').trim()]; return f?{pos:f.pos.slice(), tr:f.tr.slice()}:{pos:fmHpPos(pos), tr:[]}; }
var FM_HP_POS={GK:'GK',CB:'CB',LB:'LB',RB:'RB',DM:'DM',CDM:'DM',CM:'CM',AM:'AM',CAM:'AM',LW:'LW',RW:'RW',ST:'ST',CF:'ST',SS:'ST',LWB:'LB',RWB:'RB',LM:'LW',RM:'RW',DF:'CB',MF:'CM',FW:'ST'};
function fmHpId(name){ return 'h'+fmHash('hp|'+String(name||'').trim()).toString(36); }
function fmHpPos(list){ var out=[]; (Array.isArray(list)?list:[]).forEach(function(x){ var k=FM_HP_POS[String(x||'').trim().toUpperCase()]; if(k && out.indexOf(k)<0) out.push(k); }); return out.length?out.slice(0,3):['CM']; }
function fmHpBase(id, h){ var b={id:id, n:h.n, pos:h.pos.slice(), by:h.by, nat:'KR', cl:FM_HP_CL, ca:h.ca, pa:FM_HP_PA, tr:(h.tr||[]).slice(), hp:1, num:h.num||''}; if(h.ap && h.ap.length>=3) b.ap=h.ap.slice(0,4); if(h.ht) b.ht=h.ht; if(h.cm) b.cm=h.cm; if(h.kg) b.kg=h.kg; return b; }
/* v0.23 재미로 선수의 3D 모습: 관리자가 팀원과 비슷하게 맞춘다 — world.hp[id].ap=[피부 톤 1~5, 머리 모양 0~7, 머리 색 0~4, 수염 0~2] · ht=키(1 작은 ~ 5 큰). 능력에는 아무 영향이 없다 */
function fmHpLook(W, me, pid, ap, ht){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; var h=W.world.hp&&W.world.hp[pid]; if(!h) return {err:'재미로 선수가 아닙니다'}; ap=ap||[];
  var hp={}; hp[pid]={ap:[fmClamp(ap[0]|0,1,5), fmClamp(ap[1]|0,0,7), fmClamp(ap[2]|0,0,4), fmClamp(ap[3]|0,0,2)], ht:fmClamp(ht|0,1,5)}; return {patches:[{coll:'fm_world', id:'main', patch:{hp:hp}}], n:h.n}; }
function fmHpClub(){ try{ if(FM_CLT && FM_CLT.c && !FM_CLT.c[FM_HP_CL]){ FM_CLT.c[FM_HP_CL]=['FC JEMIRO','JM']; FM_CLT.l.JM='재미로'; } }catch(e){} }
function fmHpInject(W){ fmHpClub(); var hp=W&&W.world&&W.world.hp; if(!hp) return; for(var id in hp){ var h=hp[id]; if(h && h.n && Array.isArray(h.pos) && h.pos.length) FM_BASE[id]=fmHpBase(id, h); } }
var _xi19=fmXInject; fmXInject=function(W){ try{ fmHpInject(W); }catch(e){} return _xi19(W); };
/* 팀 케미: 재미로 선수도 센다 (실존 선수 팩 선수 + 재미로 선수) */
fmChemB=function(id){ var b=id && fmBase(id); return (b && (b.real || b.hp))?b:null; };
/* 팀원 명단 mem=[{mid, name, num, pos}] 으로 선수를 만들고 구단에 나눠 준다 → 패치들 (할 일이 없으면 []).
   같은 상태에서는 어느 기기가 해도 같은 결과(시드 고정) */
/* v0.29.1 팀원 관리에 적힌 키(cm) · 몸무게(kg)를 재미로 선수에 옮긴다 — 값이 바뀌었거나 새로 적혔을 때만 world.hp 를 고친다. 말이 안 되는 값(키 140~215 · 몸무게 40~160 밖)은 버린다 */
function fmHpNum(v, lo, hi){ v=Math.round(+v); return (v>=lo && v<=hi)?v:0; }
function fmHpBody(W, mem){ var hp=(W.world&&W.world.hp)||{}, wp={hp:{}}, n=0; (mem||[]).forEach(function(m){ var nm=String((m&&m.name)||'').trim(), id=nm&&fmHpId(nm), h=id&&hp[id]; if(!h) return; var cm=fmHpNum(m.cm, 140, 215), kg=fmHpNum(m.kg, 40, 160), o={};
    if(cm && cm!==h.cm) o.cm=cm; if(kg && kg!==h.kg) o.kg=kg; if(o.cm||o.kg){ wp.hp[id]=o; n++; } }); return n?[{coll:'fm_world', id:'main', patch:wp}]:[]; }
function fmHpDeal(W, mem, now){ fmHpClub(); var w=W.world, hp=w.hp||{}, add={}, own=fmOwner(W), first=!w.hpd, js=first?1:w.sn, seen={};
  (mem||[]).forEach(function(m){ var nm=String((m&&m.name)||'').trim(); if(!nm) return; var id=fmHpId(nm); if(hp[id] || add[id] || seen[nm] || fmHpOut(W, id, nm)) return; seen[nm]=1;
    var shp=fmHpShape(nm, m.pos); add[id]={n:nm, pos:shp.pos, tr:shp.tr, v:FM_HP_V, by:FM_YEAR+fmAgeYr(js)-FM_HP_AGE, ca:Math.min(FM_HP_PA, FM_HP_CA+FM_HP_UP*Math.max(0, w.sn-js)), sn:js, cid:'', num:String(m.num==null?'':m.num).slice(0,3), mid:String(m.mid||''), t:now}; var cm0=fmHpNum(m.cm, 140, 215), kg0=fmHpNum(m.kg, 40, 160); if(cm0) add[id].cm=cm0; if(kg0) add[id].kg=kg0; });
  var all={}, id; for(id in hp) if(hp[id]) all[id]=hp[id]; for(id in add) all[id]=add[id];
  var clubs=fmLg(W).filter(function(c){ var x=W.clubs[c]; return x && !x.virt && !x.hp; }).sort(), pool=Object.keys(all).filter(function(k){ return !all[k].cid && !own[k]; }).sort();
  if(!Object.keys(add).length && !(clubs.length && pool.length)) return [];
  var r=fmRng('hpd|'+w.seed+'|'+clubs.join()+'|'+pool.join()), cs=fmShuffle(clubs, r), ps=fmShuffle(pool, r), n=Math.min(cs.length, ps.length), out=[], wp={hp:{}}; if(first) wp.hpd=w.sn;
  for(id in add) wp.hp[id]=add[id];
  for(var i=0;i<n;i++){ var cid=cs[i], pid=ps[i], h=Object.assign({}, all[pid], {cid:cid}); wp.hp[pid]=add[pid]?h:{cid:cid}; FM_BASE[pid]=fmHpBase(pid, h);
    var d=fmNewDyn(pid, now); d.ct=FM_HP_CT; var p=fmPlayer(pid, d, now, w.sn); d.w=fmWage(p); var cp={hp:pid, pl:{}}; cp.pl[pid]=d;
    if(!W.clubs[cid].ai) cp.inbox=fmMsg(now, 'hello', 'FC JEMIRO 팀원을 본뜬 재미로 선수 '+h.n+'('+h.pos[0]+' · '+p.age+'세 · 능력 '+Math.round(p.ca)+')이 무작위 배정으로 선수단에 합류했습니다. 구단마다 한 명씩 받고, 남은 재미로 선수는 이적시장(자유계약)에 있습니다.');
    out.push({coll:'fm_club', id:cid, patch:cp}); }
  for(id in add) if(!FM_BASE[id]) FM_BASE[id]=fmHpBase(id, add[id]);
  out.unshift({coll:'fm_world', id:'main', patch:wp}); return out; }
/* 구단에 없는 재미로 선수도 자유계약 선수 */
var _free19=fmFreeIds; fmFreeIds=function(W){ var ids=_free19(W), hp=W.world.hp; if(hp){ var o=fmOwner(W); for(var id in hp) if(hp[id] && !o[id] && FM_BASE[id]) ids.push(id); } return ids; };
/* 빼야 할 재미로 선수 지우기 → 패치들 */
function fmHpClean(W, now){ var hp=W.world.hp; if(!hp) return []; var own=fmOwner(W), wp={hp:{}}, cps={}, mp=null, n=0;
  for(var id in hp){ var h=hp[id]; if(!h || !fmHpOut(W, id, h.n)) continue; n++; wp.hp[id]=null; var o=own[id];
    if(o){ var c=W.clubs[o], cp=cps[o]||(cps[o]={pl:{}}); cp.pl[id]=null; if(c.hp===id) cp.hp=null; if(!c.ai) cp.inbox=Object.assign(cp.inbox||{}, fmMsg(now+n, 'league', '재미로 선수 '+h.n+'은(는) 팀원 명단에 없는 이름이라 삭제했습니다.'+(c.hp===id?' 다른 재미로 선수를 새로 받습니다.':''))); }
    else for(var k in W.clubs){ if(W.clubs[k] && W.clubs[k].hp===id) (cps[k]=cps[k]||{}).hp=null; }
    var a=fmAuctionOf(W, id); if(a){ mp=mp||{au:{}}; mp.au[a.key]=null; } }
  if(!n) return []; var out=[{coll:'fm_world', id:'main', patch:wp}]; for(var cid in cps) out.push({coll:'fm_club', id:cid, patch:cps[cid]}); if(mp) out.push({coll:'fm_market', id:'main', patch:mp}); return out; }
/* 관리자: 재미로 선수 한 명 지우기 (다시 만들지 않는다) */
function fmHpDrop(W, me, pid, now){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; var h=W.world.hp&&W.world.hp[pid]; if(!h) return {err:'재미로 선수가 아닙니다'};
  var W2={world:Object.assign({}, W.world, {hpx:Object.assign({}, W.world.hpx||{})}), clubs:W.clubs, market:W.market, res:W.res}; W2.world.hpx[pid]=1; var ps=fmHpClean(W2, now), x={}; x[pid]=1; ps[0].patch.hpx=x; return {patches:ps, n:h.n}; }
/* v0.21 이미 만든 재미로 선수 맞추기: 기준 능력 +2 · 지정 포지션/스타일. 구단에 있는 선수는 그동안 오른 만큼을 얹어 능력치를 새 포지션에 맞게 다시 나눈다 */
function fmHpMig(W, now){ var hp=W.world.hp; if(!hp) return []; var own=fmOwner(W), wp={hp:{}}, cps={}, n=0;
  for(var id in hp){ var h=hp[id]; if(!h || h.v===FM_HP_V || !h.n || !Array.isArray(h.pos)) continue; n++; var shp=FM_HP_FIX[String(h.n).trim()], nh=Object.assign({}, h, {ca:Math.min(FM_HP_PA, (+h.ca||FM_HP_CA-FM_HP_CA_ADD)+FM_HP_CA_ADD), v:FM_HP_V}); if(shp){ nh.pos=shp.pos.slice(); nh.tr=shp.tr.slice(); }
    wp.hp[id]={ca:nh.ca, pos:nh.pos, tr:nh.tr||[], v:FM_HP_V}; var o=own[id], d=o&&W.clubs[o].pl[id];
    if(d && d.a){ FM_BASE[id]=fmHpBase(id, h); var cur=fmPlayer(id, d, now, W.world.sn), grown=cur?Math.max(0, cur.ca-(+h.ca||0)):0; FM_BASE[id]=fmHpBase(id, Object.assign({}, nh, {ca:Math.min(FM_HP_PA, nh.ca+grown)})); var a=fmNewDyn(id, now).a; (cps[o]=cps[o]||{pl:{}}).pl[id]={a:a, agv:typeof FM_AGV!=='undefined'?FM_AGV:0}; }
    FM_BASE[id]=fmHpBase(id, nh); }
  if(!n) return []; var out=[{coll:'fm_world', id:'main', patch:wp}]; for(var cid in cps) out.push({coll:'fm_club', id:cid, patch:cps[cid]}); return out; }

/* ══════════ v0.20: 전설 선수 ══════════
   은퇴한 전설 · 동시대 스타 97명(legends.txt 와 같은 목록). 능력은 전성기 기준 추정. 소속이 없는 동안은 늘 25세이고, 구단에 들어간 시즌부터 여느 선수처럼 나이를 먹는다(v0.20.2).
   · 선수 팩(FM_PACK_IDS)에는 넣지 않는다 — 새 리그의 선수단 배분 · AI 구단 보충 · 국가대항전 명단 · 스타 기준에 섞이지 않게. 기본 정보(FM_BASE)에만 real · lg 로 올린다.
   · 모두 자유계약 선수로 이적시장에 나오고, 경매로만 데려온다. 최소 입찰가 = v0.54 부터 같은 능력 · 나이 선수의 가치 × FMR.lg_prem(1.2) — fmLegMin(v54.js). (v0.22 ~ 0.53: 500억 + 능력 1마다 50억 — 능력 84 → 500억 … 94 → 1000억 … 97 → 1150억. 그전에는 1000억 + 100억)
   · 스타 · 월드클래스의 구단 선택 조건(챔스 · 상위권 · 주전 자리)과 데려온 뒤 만족도 판정은 받지 않는다. AI 구단은 전설 선수를 영입하지 않는다(경매 맞받아치기 · 직접 영입 · 비시즌 보충 모두).
   · 데려온 뒤에는 여느 선수와 같다(급여 · 계약 · 판매 · 방출 → 다시 자유계약, 최소 입찰가도 다시 위 값). 국적 케미는 그대로 받는다.
   ID 는 선수 팩과 같은 방식('p' + 이름|출생YY 해시). 실존 선수 팩을 쓸 때만 올린다(가짜 팩으로 도는 체험판에는 없음). */
/* v0.20.2 나이: 소속이 없는 동안은 늘 FM_LEG_AGE(25)세 — 처음 구단에 들어간 시즌에 태어난 해를 world.lgb[선수 ID] 에 굳히고 그때부터 나이를 먹는다.
   (ID 는 예전처럼 이름|99 로 만든다 — 바뀌지 않는다) */
var FM_LEG_AGE=25;
var FM_LEG_IDS=[];      /* v0.54: 최소 입찰가의 정해진 값(500억 + 능력 1마다 50억)은 없앴다 — 같은 능력 선수 가치 × 배수 (v54.js fmLegMin) */
/* v0.22 전설로 옮긴 선수: 예전에는 일반 선수 팩에 있었다. 팩에서는 빼고(오래된 fm-players.js 가 와도 뺀다), 이미 구단에 있으면 fmLegSwap 이 비슷한 자유계약 선수로 바꾼다 */
var FM_LEG_OLD=["루카 모드리치|CM|85|HR|81|81|pas,cre"], FM_LEG_OLD_IDS=[];
var FM_LEG=["펠레|ST,AM|99|BR|97|97|fin,dri,fla|52002|SAN", "디에고 마라도나|AM,ST|99|AR|97|97|dri,cre,fla|25001|NAP|BAR,BOC,SEV", "호나우두|ST|99|BR|96|96|fin,spd,dri|31003|RMA|BAR,INT,MIL,PSV,COR", "요한 크루이프|AM,ST|99|NL|96|96|cre,dri,pas|13103|AJA|BAR,FEY", "호나우지뉴|LW,AM|99|BR|95|95|dri,fla,cre|47013|BAR|PSG,MIL,FLA", "티에리 앙리|ST,LW|99|FR|95|95|spd,fin,dri|40014|ARS|BAR,ASM,JUV", "마르코 판 바스턴|ST|99|NL|95|95|fin,aer,fla|12104|MIL|AJA", "에우제비우|ST|99|PT|94|94|fin,spd,lon|52002|SLB", "게르트 뮐러|ST|99|DE|94|94|fin,pos|23002|BAY", "호마리우|ST|99|BR|94|94|fin,dri,pos|32001|BAR|PSV,FLA,FLU,VAL", "조지 베스트|RW,LW|99|NI|94|94|dri,spd,fla|17002|MUN|FUL", "로베르토 바조|AM,ST|99|IT|94|94|fla,set,fin|26112|JUV|FIO,MIL,INT,BOL,BRS", "루이스 피구|RW|99|PT|93|93|dri,cro,fla|22003|RMA|BAR,SCP,INT", "데니스 베르캄프|AM,ST|99|NL|93|93|fla,pas,fin|12204|ARS|AJA,INT", "라울|ST,AM|99|ES|93|93|fin,pos,ldr|22003|RMA|S04", "에덴 아자르|LW,AM|99|BE|93|93|dri,fla,cre|22112|CHE|RMA,LIL", "가브리엘 바티스투타|ST|99|AR|93|93|fin,lon,str|27114|FIO|ROM,INT,BOC,RIV", "안드리 셰브첸코|ST|99|UA|93|93|fin,spd,pos|12203|MIL|CHE", "사무엘 에투|ST|99|CM|93|93|spd,fin,dri|51003|BAR|INT,CHE,EVE,SAM", "아르연 로번|RW|99|NL|93|93|dri,spd,lon|10003|BAY|RMA,CHE,PSV", "알레산드로 델 피에로|AM,ST|99|IT|92|92|fla,set,fin|22002|JUV", "프란체스코 토티|AM,ST|99|IT|92|92|cre,lon,pas|23113|ROM", "뤼트 판 니스텔로이|ST|99|NL|92|92|fin,pos,aer|22004|MUN|RMA,PSV,HSV", "앨런 시어러|ST|99|EN|92|92|fin,aer,str|11103|NEW|BLA,SOU", "디디에 드로그바|ST|99|CI|92|92|str,aer,fin|56014|CHE|OM,GAL", "다비드 비야|ST,LW|99|ES|92|92|fin,dri,pos|22012|BAR|VAL,ATM,ZAR,KOB", "프랑크 리베리|LW|99|FR|92|92|dri,spd,cre|11111|BAY|OM,GAL,FIO", "웨인 루니|ST,AM|99|EN|92|92|fin,str,lon|11112|MUN|EVE", "라이언 긱스|LW|99|WA|92|92|dri,spd,cro|23003|MUN", "차범근|ST,RW|99|KR|92|92|spd,fin,str|23003|LEV|SGE", "에리크 칸토나|AM,ST|99|FR|91|91|fla,cre,ldr|22014|MUN|LEE,OM,BOR,MTP", "마이클 오언|ST|99|EN|91|91|spd,fin|12102|LIV|RMA,NEW,MUN,STK", "페르난도 토레스|ST|99|ES|91|91|spd,fin,pos|13204|LIV|ATM,CHE,MIL", "미로슬라프 클로제|ST|99|DE|91|91|aer,fin,pos|12103|BAY|SVW,LAZ", "안정환|ST,AM|99|KR|87|87|fla,fin,dri|27003|BUS|PER,SSP,SSB", "황선홍|ST|99|KR|86|86|fin,aer,pos|22003|POH|SSB,JNM", "이동국|ST|99|KR|85|85|fin,lon,str|23004|JBK|POH,SVW,MID,SNM", "박주영|ST|99|KR|85|85|fin,set,fla|23003|FCS|ASM,ARS,CEL,ULS", "설기현|LW,ST|99|KR|84|84|str,cro,sta|22004|ANR|WOL,FUL,POH,ULS,ICN", "이천수|RW,LW|99|KR|84|84|spd,set,dri|23102|ULS|RSO,FEY,SSB,JNM,ICN", "지네딘 지단|AM,CM|99|FR|96|96|fla,cre,pas|20004|RMA|JUV,BOR", "미셸 플라티니|AM|99|FR|95|95|cre,set,fin|25003|JUV", "차비 에르난데스|CM|99|ES|94|94|pas,cre,pos|22001|BAR", "안드레스 이니에스타|CM,AM|99|ES|94|94|dri,pas,fla|11001|BAR|KOB", "카카|AM|99|BR|94|94|spd,dri,lon|23004|MIL|RMA,SPA", "로타어 마테우스|CM,DM|99|DE|94|94|sta,lon,ldr|22102|BAY|INT,BMG", "안드레아 피를로|DM,CM|99|IT|93|93|pas,set,cre|27123|MIL|JUV,INT,BRS", "스티븐 제라드|CM|99|EN|93|93|lon,sta,ldr|12103|LIV|LAG", "토니 크로스|CM|99|DE|93|93|pas,set,cre|12203|RMA|BAY,LEV", "파벨 네드베드|LW,CM|99|CZ|93|93|sta,lon,dri|17203|JUV|LAZ", "파트리크 비에이라|CM,DM|99|FR|93|93|str,def,sta|51005|ARS|JUV,INT,MCI,MIL", "폴 스콜스|CM|99|EN|92|92|pas,lon,cre|12301|MUN", "프랭크 램파드|CM|99|EN|92|92|lon,fin,sta|12103|CHE|WHU,MCI", "세르히오 부스케츠|DM|99|ES|92|92|pos,pas,def|22014|BAR|MIA", "사비 알론소|DM,CM|99|ES|92|92|pas,lon,pos|22123|LIV|RMA,BAY,RSO", "클라렌스 세도르프|CM,AM|99|NL|92|92|str,lon,pas|51002|MIL|AJA,RMA,INT,SAM,BOT", "로이 킨|CM,DM|99|IE|92|92|ldr,def,sta|11003|MUN|NFO,CEC", "클로드 마켈렐레|DM|99|FR|92|92|def,pos,sta|51001|CHE|RMA,PSG,OM,FCN,CEL", "야야 투레|CM,DM|99|CI|92|92|str,lon,dri|51014|MCI|BAR,ASM,OLY", "바스티안 슈바인슈타이거|CM,DM|99|DE|92|92|sta,pas,ldr|12203|BAY|MUN", "미하엘 발라크|CM,AM|99|DE|92|92|lon,aer,ldr|23004|CHE|BAY,LEV", "데이비드 베컴|RW,CM|99|EN|92|92|cro,set,pas|13203|MUN|RMA,LAG,MIL,PSG", "에드가 다비즈|DM,CM|99|NL|91|91|def,sta,dri|47001|JUV|AJA,MIL,BAR,INT,TOT", "박지성|CM,LW|99|KR|89|89|sta,pos,def|23002|MUN|PSV,QPR", "유상철|CM,CB|99|KR|86|86|sta,lon,aer|22004|ULS", "구자철|AM,CM|99|KR|84|84|pas,lon,cre|23003|FCA|WOB,M05", "프란츠 베켄바워|CB,DM|99|DE|96|96|def,pas,ldr|23103|BAY|HSV", "파올로 말디니|LB,CB|99|IT|95|95|def,pos,ldr|23104|MIL", "프랑코 바레시|CB|99|IT|95|95|def,pos,ldr|21002|MIL", "알레산드로 네스타|CB|99|IT|94|94|def,pos,spd|23004|MIL|LAZ", "파비오 칸나바로|CB|99|IT|93|93|def,aer,pos|21002|PAR|JUV,RMA,INT,NAP", "카를레스 푸욜|CB,RB|99|ES|93|93|def,ldr,aer|27102|BAR", "필립 람|RB,LB|99|DE|93|93|pos,pas,sta|12101|BAY|STU", "호베르투 카를루스|LB|99|BR|93|93|spd,lon,set|40001|RMA|INT,PAL,FEN,COR", "카푸|RB|99|BR|93|93|sta,spd,cro|41002|MIL|ROM,SPA,PAL", "하비에르 사네티|RB,DM|99|AR|93|93|sta,def,ldr|22003|INT", "리오 퍼디난드|CB|99|EN|92|92|def,pas,spd|41005|MUN|WHU,LEE,QPR", "네마냐 비디치|CB|99|RS|92|92|def,aer,str|12104|MUN|INT,SPM", "존 테리|CB|99|EN|92|92|def,aer,ldr|12104|CHE|AVL", "릴리앙 튀랑|RB,CB|99|FR|92|92|def,str,spd|50004|JUV|PAR,BAR,ASM", "마르셀 드사이|CB,DM|99|FR|92|92|def,str,pos|51004|MIL|CHE,OM,FCN", "뱅상 콤파니|CB|99|BE|92|92|def,str,ldr|40015|MCI|HSV,ANR", "마르셀루|LB|99|BR|92|92|dri,cro,fla|45002|RMA|FLU,OLY", "애슐리 콜|LB|99|EN|91|91|def,spd,sta|41002|CHE|ARS,ROM,LAG", "솔 캠벨|CB|99|EN|91|91|def,str,aer|51004|ARS|TOT,NEW", "파트리스 에브라|LB|99|FR|90|90|sta,spd,def|51002|MUN|JUV,ASM,OM,WHU", "홍명보|CB,DM|99|KR|88|88|def,pas,ldr|22003|POH|LAG", "이영표|LB,RB|99|KR|87|87|sta,dri,spd|22002|PSV|TOT,BVB,FCS,HIL", "송종국|RB,CM|99|KR|85|85|sta,def,cro|23002|FEY|BUS,SSB", "레프 야신|GK|99|RU|96|96|ref,com,one|22004|DIN", "잔루이지 부폰|GK|99|IT|94|94|ref,han,com|23015|JUV|PAR,PSG", "올리버 칸|GK|99|DE|94|94|ref,com,one|13204|BAY", "이케르 카시야스|GK|99|ES|93|93|ref,one|22003|RMA|FCP", "피터 슈마이켈|GK|99|DK|93|93|ref,one,com|12205|MUN|SCP,AVL,MCI", "에드윈 판 데르 사르|GK|99|NL|93|93|kic,han,com|12105|MUN|AJA,JUV,FUL", "페트르 체흐|GK|99|CZ|93|93|ref,han|12105|CHE|ARS,REN", "이운재|GK|99|KR|86|86|ref,one,com|22003|SSB|JNM", "알프레도 디 스테파노|ST,AM|99|AR|96|96|fin,cre,ldr|11203|RMA|RIV", "페렌츠 푸스카시|ST,AM|99|HU|96|96|fin,lon,fla|22002|RMA", "가린샤|RW|99|BR|95|95|dri,fla,spd|42001|BOT|COR,FLA", "지쿠|AM|99|BR|94|94|cre,set,fin|25102|FLA|UDI", "즐라탄 이브라히모비치|ST|99|SE|93|93|str,fin,fla|26015|INT|MIL,BAR,JUV,PSG,MUN,AJA,LAG", "히바우두|LW,AM|99|BR|93|93|lon,dri,set|32004|BAR|MIL,PAL,DEP,OLY,COR,SPA", "루드 굴리트|AM,ST|99|NL|93|93|str,cre,ldr|47015|MIL|PSV,FEY,SAM,CHE", "카를하인츠 루메니게|ST,RW|99|DE|93|93|fin,dri,spd|13203|BAY|INT", "흐리스토 스토이치코프|LW,ST|99|BG|93|93|lon,set,dri|22003|BAR|PAR", "게오르게 하지|AM|99|RO|93|93|cre,lon,fla|22002|GAL|RMA,BAR,BRS", "위르겐 클린스만|ST|99|DE|92|92|fin,aer,spd|13203|INT|BAY,TOT,STU,ASM,SAM", "조지 웨아|ST|99|LR|92|92|spd,dri,str|51004|MIL|PSG,ASM,CHE,MCI,OM", "세르히오 아구에로|ST|99|AR|92|92|fin,dri,spd|22002|MCI|ATM,BAR", "로빈 판 페르시|ST|99|NL|92|92|fin,lon,fla|22004|ARS|MUN,FEY,FEN", "다비드 트레제게|ST|99|FR|92|92|fin,pos,aer|21004|JUV|ASM,RIV", "파올로 로시|ST|99|IT|91|91|fin,pos|22002|JUV|MIL,PER", "지안프랑코 졸라|AM,ST|99|IT|91|91|fla,set,dri|22001|CHE|PAR,NAP", "크리스티안 비에리|ST|99|IT|91|91|str,fin,aer|22014|INT|JUV,LAZ,ATM,MIL,ATA,FIO,ASM,TOR,SAM", "에르난 크레스포|ST|99|AR|91|91|fin,aer,pos|23004|PAR|INT,MIL,CHE,LAZ,RIV", "다보르 슈케르|ST|99|HR|91|91|fin,lon,fla|22003|SEV|RMA,ARS,WHU,DZG", "위고 산체스|ST|99|MX|91|91|fin,aer,fla|25002|RMA|ATM", "헨리크 라르손|ST|99|SE|91|91|fin,aer,pos|30002|CEC|BAR,FEY,MUN", "케니 달글리시|ST,AM|99|SC|91|91|cre,fin,pas|12102|LIV|CEC", "게리 리네커|ST|99|EN|90|90|fin,pos|22002|TOT|BAR,EVE,LEI", "이안 러시|ST|99|WA|90|90|fin,pos,sta|22013|LIV|JUV,NEW,LEE", "필리포 인자기|ST|99|IT|90|90|pos,fin|23003|MIL|JUV,ATA,PAR", "아드리아누|ST|99|BR|90|90|str,lon,fin|41004|INT|PAR,FIO,FLA,SPA,ROM,COR", "카를로스 테베스|ST|99|AR|90|90|sta,dri,str|37002|MCI|MUN,JUV,BOC,WHU,COR", "디에고 포를란|ST|99|UY|90|90|lon,set,fin|17203|ATM|VIL,MUN,INT", "베베투|ST|99|BR|90|90|fin,dri,spd|32002|DEP|FLA,BOT,SEV", "야리 리트마넨|AM,ST|99|FI|90|90|cre,fla,pas|13103|AJA|BAR,LIV", "올레 군나르 솔샤르|ST|99|NO|88|88|fin,pos|12103|MUN", "드와이트 요크|ST|99|TT|88|88|fin,dri|51003|MUN|AVL,BLA,BIR,SUN", "최순호|ST|99|KR|86|86|fin,dri,pas|22004|POH", "김도훈|ST|99|KR|85|85|fin,pos,aer|22003|JBK|KOB,SNM", "최용수|ST|99|KR|85|85|fin,str,aer|22004|FCS", "서정원|RW|99|KR|85|85|spd,dri,cro|22002|SSB|FCS", "고종수|AM,LW|99|KR|85|85|set,lon,cre|23002|SSB|JNM,DJN", "나카타 히데토시|AM,CM|99|JP|88|88|cre,pas,str|22003|ROM|PAR,PER,BOL,FIO,BWF", "나카무라 슌스케|AM,RW|99|JP|87|87|set,cre,cro|23003|CEC", "후안 로만 리켈메|AM|99|AR|92|92|cre,pas,fla|22003|BOC|BAR,VIL", "메수트 외질|AM|99|DE|92|92|cre,pas,fla|22003|ARS|RMA,SVW,S04,FEN", "다비드 실바|AM,CM|99|ES|92|92|cre,pas,dri|22011|MCI|VAL,RSO,CEL", "세스크 파브레가스|CM,AM|99|ES|91|91|pas,cre,lon|22013|ARS|BAR,CHE,ASM,COM", "후닝요 페르남부카누|CM,AM|99|BR|90|90|set,lon,pas|22003|OL", "데쿠|AM,CM|99|PT|91|91|cre,dri,pas|32002|FCP|BAR,CHE,FLU,SLB", "후이 코스타|AM|99|PT|91|91|cre,pas,fla|23003|FIO|MIL,SLB", "로베르 피레스|LW,AM|99|FR|91|91|dri,cre,fla|22014|ARS|OM,VIL,AVL", "프랑크 레이카르트|DM,CB|99|NL|93|93|def,pas,str|45014|MIL|AJA,SCP,ZAR", "요한 네스켄스|CM|99|NL|92|92|sta,def,lon|17103|AJA|BAR", "젠나로 가투소|DM|99|IT|90|90|sta,def,ldr|23022|MIL|PER", "다니엘레 데 로시|DM,CM|99|IT|90|90|def,pas,ldr|22123|ROM|BOC", "마이클 에시엔|CM,DM|99|GH|91|91|str,sta,lon|51002|CHE|OL,RMA,MIL", "마이클 캐릭|DM,CM|99|EN|89|89|pas,pos|12104|MUN|TOT,WHU", "폴 개스코인|AM,CM|99|EN|90|90|dri,fla,cre|12102|TOT|NEW,LAZ,MID,EVE", "엠마뉘엘 프티|DM,CM|99|FR|89|89|def,lon,pas|16204|ARS|ASM,BAR,CHE", "디디에 데샹|DM|99|FR|89|89|def,ldr,pos|22002|JUV|OM,FCN,CHE,VAL,BOR", "제이제이 오코차|AM|99|NG|90|90|fla,dri,cre|51002|BWF|PSG,FEN,SGE", "마티아스 자머|DM,CB|99|DE|92|92|ldr,def,pas|12303|BVB|INT,STU", "김남일|DM|99|KR|86|86|def,sta,str|22003|JNM|SSB,KOB,ICN,JBK", "이을용|CM,LB|99|KR|84|84|pas,lon,sta|22002|FCS|GWN", "세르히오 라모스|CB,RB|99|ES|94|94|def,aer,ldr|23124|RMA|SEV,PSG", "헤라르드 피케|CB|99|ES|92|92|def,pas,aer|22125|BAR|MUN,ZAR", "조르조 키엘리니|CB|99|IT|92|92|def,str,ldr|21014|JUV|FIO", "레오나르도 보누치|CB|99|IT|91|91|pas,def,ldr|22015|JUV|MIL,INT", "야프 스탐|CB|99|NL|92|92|def,str,aer|10005|MUN|LAZ,MIL,AJA,PSV", "로날트 쿠만|CB,DM|99|NL|92|92|set,lon,pas|12203|BAR|AJA,PSV,FEY", "페페|CB|99|PT|91|91|def,str,spd|31004|RMA|FCP,BJK", "히카르두 카르발류|CB|99|PT|91|91|def,pos|23003|CHE|FCP,RMA,ASM", "라파엘 바란|CB|99|FR|91|91|def,spd,aer|42005|RMA|MUN,RCL,COM", "마츠 후멜스|CB|99|DE|91|91|def,pas,pos|23015|BVB|BAY,ROM", "페르난도 이에로|CB,DM|99|ES|92|92|def,set,ldr|22004|RMA|BWF", "루시우|CB|99|BR|91|91|str,def,spd|41004|INT|BAY,LEV,JUV,SPA,PAL", "지안루카 잠브로타|RB,LB|99|IT|91|91|sta,cro,def|22003|JUV|BAR,MIL", "비센테 리자라쥐|LB|99|FR|91|91|def,sta,spd|22001|BAY|BOR,ATH,OM", "로랑 블랑|CB|99|FR|91|91|def,pas,aer|23005|MTP|BAR,OM,INT,MUN,NAP", "마이콩|RB|99|BR|91|91|spd,cro,str|41003|INT|MCI,ROM,ASM", "게리 네빌|RB|99|EN|89|89|cro,def,ldr|12102|MUN", "제이미 캐러거|CB|99|EN|89|89|def,ldr,pos|12104|LIV", "토니 애덤스|CB|99|EN|90|90|def,ldr,aer|12105|ARS", "안드레아스 브레메|LB|99|DE|90|90|set,cro,lon|13202|INT|BAY,ZAR", "다니엘 파사렐라|CB|99|AR|92|92|def,aer,ldr|23002|RIV|FIO,INT", "월테르 사무엘|CB|99|AR|90|90|def,str,aer|22003|INT|ROM,RMA,BOC,BAS", "로베르토 아얄라|CB|99|AR|90|90|def,aer,pos|23002|VAL|MIL,NAP,RIV,VIL,ZAR", "차두리|RB,RW|99|KR|85|85|spd,str,sta|20003|FCS|SGE,M05,CEC", "최진철|CB|99|KR|85|85|aer,def,str|22004|JBK", "김태영|CB|99|KR|84|84|def,ldr,str|22003|JNM", "이민성|CB|99|KR|84|84|def,lon|22003|BUS|POH,FCS", "하석주|LB|99|KR|84|84|cro,lon,set|22002|BUS|POH,KOB", "디노 조프|GK|99|IT|94|94|ref,com,han|22003|JUV|NAP,UDI", "고든 뱅크스|GK|99|EN|94|94|ref,one|12104|LEI|STK", "제프 마이어|GK|99|DE|93|93|ref,han,com|25003|BAY", "안도니 수비사레타|GK|99|ES|91|91|com,han|22004|BAR|ATH,VAL", "파비앵 바르테즈|GK|99|FR|91|91|ref,kic|20003|OM|MUN,ASM,FCN", "디다|GK|99|BR|91|91|ref,one|51005|MIL|COR", "줄리우 세자르|GK|99|BR|91|91|ref,one,han|32004|INT|FLA,QPR,SLB", "데이비드 시먼|GK|99|EN|90|90|han,com|16115|ARS|QPR,LEE,MCI,BIR", "옌스 레만|GK|99|DE|90|90|ref,com|12204|ARS|BVB,S04,MIL,STU", "리나트 다사예프|GK|99|RU|91|91|ref,han,one|22014|SPM|SEV", "김병지|GK|99|KR|85|85|ref,kic,com|26103|ULS|POH,FCS,JNM", "베슬리 스네이더르|AM,CM|99|NL|91|91|cre,lon,set|20001|INT|RMA,AJA,GAL,OGC", "파트리크 클라위버르트|ST|99|NL|90|90|fin,str,fla|41004|BAR|AJA,MIL,NEW,VAL,PSV,LIL", "하비에르 마스체라노|DM,CB|99|AR|90|90|def,sta,ldr|21012|BAR|LIV,RIV,COR,WHU", "디미타르 베르바토프|ST|99|BG|90|90|fla,fin,pas|23004|MUN|TOT,LEV,FUL,ASM", "니콜라 아넬카|ST|99|FR|89|89|spd,fin,dri|40004|CHE|ARS,RMA,PSG,LIV,MCI,BWF,FEN,JUV", "디에고 밀리토|ST|99|AR|89|89|fin,pos|22003|INT|ZAR", "에스테반 캄비아소|CM,DM|99|AR|89|89|pas,def,sta|20002|INT|RMA,RIV,LEI,OLY", "곤살로 이과인|ST|99|AR|89|89|fin,pos,str|22024|NAP|RMA,JUV,MIL,CHE,RIV,MIA", "라파엘 마르케스|CB,DM|99|MX|89|89|pas,set,def|33003|BAR|ASM", "사미 히피아|CB|99|FI|89|89|def,aer,ldr|12205|LIV|LEV", "빅토르 발데스|GK|99|ES|89|89|kic,one,ref|21003|BAR|MUN,MID", "페페 레이나|GK|99|ES|89|89|kic,han,com|20014|LIV|BAR,VIL,NAP,BAY,MIL,AVL,LAZ,COM", "조 콜|AM,LW|99|EN|88|88|dri,fla,cre|11102|CHE|WHU,LIV,LIL,AVL", "프레드리크 융베리|LW,CM|99|SE|88|88|sta,dri,fin|11002|ARS|WHU,CEC,SSP", "질베르투 실바|DM|99|BR|88|88|def,pos,pas|41004|ARS", "토마시 로시츠키|AM,CM|99|CZ|88|88|pas,cre,lon|13102|ARS|BVB", "구티|AM|99|ES|88|88|cre,pas,fla|17203|RMA|BJK", "페르난도 모리엔테스|ST|99|ES|88|88|aer,fin,pos|22003|RMA|ASM,LIV,VAL,OM,ZAR", "루카 토니|ST|99|IT|88|88|aer,fin,str|23005|FIO|BAY,ROM,JUV,BRS", "사미 케디라|CM|99|DE|88|88|sta,str,pos|32014|RMA|JUV,STU", "마르크 판 보멀|DM,CM|99|NL|88|88|def,ldr,pas|12104|PSV|BAY,BAR,MIL", "파블로 아이마르|AM|99|AR|88|88|cre,dri,fla|25001|VAL|RIV,ZAR,SLB", "오언 하그리브스|DM,CM|99|EN|87|87|sta,def,cro|15103|BAY|MUN,MCI", "루이 사아|ST|99|FR|87|87|fin,spd,dri|41004|MUN|FUL,EVE,NEW,TOT,SUN,LAZ", "안토니오 발렌시아|RB,RW|99|EC|87|87|spd,cro,str|41003|MUN|VIL", "다미앵 더프|LW|99|IE|87|87|dri,spd,cro|12102|CHE|BLA,NEW,FUL", "플로랑 말루다|LW|99|FR|87|87|dri,spd,lon|41003|CHE|OL", "콜로 투레|CB|99|CI|87|87|def,spd,str|51003|ARS|MCI,LIV,CEC", "안드레이 아르샤빈|LW,AM|99|RU|87|87|dri,fla,lon|12101|ARS", "에마뉘엘 아데바요르|ST|99|TG|87|87|aer,fin,str|55005|ARS|MCI,TOT,RMA,ASM,CRY", "사미르 나스리|AM,LW|99|FR|87|87|dri,cre,pas|32002|ARS|MCI,OM,SEV,WHU,ANR", "에리크 아비달|LB,CB|99|FR|87|87|def,spd,str|40004|BAR|OL,ASM,LIL,OLY", "조반니 판 브롱크호르스트|LB|99|NL|87|87|lon,cro,pas|31002|FEY|BAR,ARS", "마르코 마테라치|CB|99|IT|87|87|aer,def,str|21015|INT|PER,EVE", "마우로 카모라네시|RW|99|IT|87|87|dri,cro,sta|26002|JUV|STU", "페어 메르테자커|CB|99|DE|87|87|pos,aer,ldr|12105|ARS|SVW", "라파엘 판 데르 파르트|AM|99|NL|87|87|lon,set,fla|22002|HSV|AJA,RMA,TOT,BET", "마르코스 세나|DM|99|ES|87|87|pos,pas,lon|41002|VIL", "하비에르 사비올라|ST|99|AR|87|87|dri,fin,spd|23101|BAR|RIV,RMA,ASM,SEV,SLB,OLY", "대런 플레처|CM|99|SC|86|86|sta,pas,def|12103|MUN|STK", "존 오셰이|CB,RB|99|IE|86|86|def,pos|12105|MUN|SUN", "디르크 카이트|RW,ST|99|NL|86|86|sta,fin,pos|12204|LIV|FEY,FEN", "존 아르네 리세|LB|99|NO|86|86|lon,set,str|12304|LIV|ROM,FUL,ASM", "엔도 야스히토|CM|99|JP|86|86|pas,set,pos|23003|GAM", "이근호|ST,RW|99|KR|84|84|spd,sta,fin|22002|ULS|GAM,JBK,GWN", "염기훈|LW|99|KR|84|84|cro,set,lon|22003|SSB|JBK,ULS", "조재진|ST|99|KR|84|84|aer,str,fin|23004|SSP|SSB,JBK,GAM", "김정우|CM,DM|99|KR|84|84|pas,sta|22003|SNM|ULS,JBK", "조원희|DM,RB|99|KR|84|84|sta,def|22002|SSB|ULS", "이정수|CB|99|KR|84|84|aer,def,set|22004|SSB|ICN", "루카 모드리치|CM,AM|99|HR|93|93|pas,cre,dri|17202|RMA|TOT,DZG,MIL", "나니|RW,LW|99|PT|87|87|dri,spd,lon|41002|MUN|SCP,FEN,VAL,LAZ", "브라니슬라프 이바노비치|RB,CB|99|RS|87|87|def,str,aer|12104|CHE", "웨스 브라운|CB,RB|99|EN|85|85|def,spd,aer|31304|MUN|SUN,BLA", "존 오비 미켈|DM|99|NG|85|85|pos,def,pas|51004|CHE|MID,STK", "다니엘 알베스|RB|99|BR|92|92|cro,spd,sta|41013|BAR|SEV,JUV,PSG,SPA", "바카리 사냐|RB|99|FR|85|85|def,sta,cro|57003|ARS|MCI", "디에고 고딘|CB|99|UY|91|91|def,aer,ldr|21114|ATM|VIL,INT", "제롬 보아텡|CB|99|DE|90|90|def,pas,str|41015|BAY|MCI,HSV", "윌리엄 갈라스|CB,RB|99|FR|89|89|def,spd,aer|50003|CHE|ARS,TOT,OM", "얀 페르통언|CB,LB|99|BE|88|88|def,pas,aer|11104|TOT|AJA,SLB,ANR", "필리페 루이스|LB|99|BR|88|88|def,cro,pas|27113|ATM|CHE,FLA,DEP", "가엘 클리시|LB|99|FR|84|84|spd,sta,def|40003|ARS|MCI", "페르난지뉴|DM,CM|99|BR|89|89|def,pas,sta|31003|MCI", "후안 세바스티안 베론|CM,AM|99|AR|91|91|pas,lon,cre|20014|LAZ|MUN,CHE,INT,PAR,SAM", "아르투로 비달|CM,DM|99|CL|90|90|sta,str,def|32013|JUV|BAY,BAR,INT,LEV,FLA", "클라우디오 마르키시오|CM|99|IT|88|88|pas,sta,lon|11114|JUV", "미켈 아르테타|CM|99|ES|86|86|pas,set,pos|11103|ARS|EVE,RSO,PSG", "가레스 베일|RW,LW|99|WA|92|92|spd,lon,fin|11114|RMA|TOT,SOU,LAF", "헤수스 나바스|RW,RB|99|ES|87|87|spd,cro,sta|11102|SEV|MCI", "페드로|RW,LW|99|ES|87|87|fin,dri,sta|21012|BAR|CHE,ROM,LAZ", "호비뉴|LW,ST|99|BR|89|89|dri,fla,spd|41003|RMA|MCI,MIL,SAN", "파울레타|ST|99|PT|88|88|fin,pos,aer|21103|PSG|BOR,DEP", "루카스 포돌스키|ST,LW|99|DE|87|87|lon,fin,str|11104|KOE|BAY,ARS,GAL,INT,KOB", "알렉시스 산체스|RW,ST|99|CL|89|89|dri,fin,sta|31012|ARS|BAR,MUN,INT,UDI,OM,SEV"];
FM_NAT.RU=FM_NAT.RU||'러시아'; FM_NAT.CL=FM_NAT.CL||'칠레';
function fmLoadLegends(){ FM_LEG_IDS=[]; FM_LEG_OLD_IDS=[];
  FM_LEG_OLD.forEach(function(line){ var f=line.split('|'), id='p'+fmHash(f[0]+'|'+f[2]).toString(36), i=FM_PACK_IDS.indexOf(id); if(i>=0) FM_PACK_IDS.splice(i,1);
    FM_BASE[id]={id:id, n:f[0], pos:f[1].split(','), by:+f[2]+1900, nat:f[3], ca:+f[4], pa:Math.max(+f[4],+f[5]), tr:f[6]?f[6].split(','):[], real:1, gone:1}; FM_LEG_OLD_IDS.push(id); });
  FM_LEG.forEach(function(line){ var f=line.split('|'); if(f.length<6) return; var id='p'+fmHash(f[0]+'|'+f[2]).toString(36); if(FM_BASE[id]) id+='x'; if(FM_BASE[id]) return;
  FM_BASE[id]={id:id, n:f[0], pos:f[1].split(','), by:FM_YEAR-FM_LEG_AGE, nat:f[3], ca:+f[4], pa:Math.max(+f[4],+f[5]), tr:f[6]?f[6].split(','):[], real:1, lg:1};
  if(/^\d{4,5}$/.test(f[7]||'')){ FM_BASE[id].ap=[+f[7][0],+f[7][1],+f[7][2],+f[7][3]]; if(f[7][4]) FM_BASE[id].ht=+f[7][4]; }      /* v0.23 8번째 칸: 널리 알려진 겉모습(피부 톤 · 머리 모양 · 머리 색 · 수염 · 키) — 선수 팩과 같은 형식 */
  if(f[8]) FM_BASE[id].cl=f[8]; if(f[9]) FM_BASE[id].cls=(f[8]?[f[8]]:[]).concat(f[9].split(','));      /* v0.24 9 · 10번째 칸: 대표 클럽 · 거쳐 간 클럽 (팀 케미) */
  FM_LEG_IDS.push(id); }); }
var _lp20=fmLoadPack; fmLoadPack=function(list, cl){ FM_LEG_IDS=[]; _lp20(list, cl); if(cl) fmLoadLegends(); };
function fmIsLeg(id){ var b=id && FM_BASE[id]; return !!(b && b.lg); }
/* 자유계약 목록에 전설 선수 */
var _free20=fmFreeIds; fmFreeIds=function(W){ var ids=_free20(W); if(FM_LEG_IDS.length){ var o=fmOwner(W); FM_LEG_IDS.forEach(function(id){ if(!o[id]) ids.push(id); }); } return ids; };
/* 최소 입찰가: 소속 없는 전설 선수는 정해진 값부터 (경매가 열려 있으면 그 경매의 규칙대로) */
var _mb20=fmMinBid; fmMinBid=function(W, pid, now){ if(fmIsLeg(pid) && !fmOwner(W)[pid] && !fmAuctionOf(W,pid)) return fmLegMin(pid, W, now); return _mb20(W, pid, now); };
/* 구단 선택 조건 · 만족도: 전설 선수는 보지 않는다 */
var _jn20=fmJoin; fmJoin=function(W, cid, pid, now, o){ if(fmIsLeg(pid)) return null; return _jn20(W, cid, pid, now, o); };
var _amb20=fmAmbCheck; fmAmbCheck=function(W, cid, p){ if(p && fmIsLeg(p.id)) return null; return _amb20(W, cid, p); };
/* AI 구단은 전설 선수를 영입하지 않는다 */
/* v0.78 AI 구단도 전설을 산다(다음 시즌부터 — world.b78): 낼 수 있는 값 = 최소 입찰가 × FM_LEG_AI.x(1.15), 쓸 수 있는 예산의 FM_LEG_AI.b(90%)까지. 전력 상한 · 급여 상한 · 필요한 자리 판단은 여느 선수와 같다 */
var _an20=fmAiNeed; fmAiNeed=function(W, cid, p, now, sq){ var leg=!!(p && fmIsLeg(p.id)), on=typeof fmB78==='function' && fmB78(W); if(leg && !on) return null; var n=_an20(W, cid, p, now, sq); if(n && leg){ var c=W.clubs[cid], av=fmBudget(c)-fmCommitted(W, cid); n.cap=Math.floor(Math.min(fmLegMin(p.id, W, now)*FM_LEG_AI.x, av*FM_LEG_AI.b)*2)/2; n.leg=1; } return n; };
var _ac20=fmAiCounter; fmAiCounter=function(W, pid, amt, me, now, top){ if(fmIsLeg(pid) && !(typeof fmB78==='function' && fmB78(W))) return null; return _ac20(W, pid, amt, me, now, top); };
/* 전설 선수의 태어난 해: 굳힌 값이 있으면 그 값, 없으면 지금 시즌에 25세가 되는 해 */
function fmLegBy(W){ return FM_YEAR+fmAgeYr(W.world.sn)-FM_LEG_AGE; }
function fmLegInject(W){ if(!W || !W.world || !FM_LEG_IDS.length) return; var g=W.world.lgb||{}, by=fmLegBy(W); FM_LEG_IDS.forEach(function(id){ var b=FM_BASE[id]; if(b) b.by=g[id]!=null?+g[id]:by; }); }
var _xi20=fmXInject; fmXInject=function(W){ try{ fmLegInject(W); }catch(e){} return _xi20(W); };
/* 경매가 끝나 전설 선수가 구단에 들어가면 그 시즌 기준으로 나이를 굳힌다 (어떤 길로든 구단에 있는데 굳힌 값이 없는 선수도 함께) */
var _st20=fmSettle; fmSettle=function(W, now){ var ps=_st20(W, now)||[]; if(!FM_LEG_IDS.length) return ps; var g=W.world.lgb||{}, add={}, n=0, by=fmLegBy(W), own=fmOwner(W);
  FM_LEG_IDS.forEach(function(id){ if(g[id]==null && own[id]){ add[id]=by; n++; } });
  ps.forEach(function(p){ if(!p || p.coll!=='fm_club' || !p.patch || !p.patch.pl) return; for(var id in p.patch.pl) if(p.patch.pl[id] && fmIsLeg(id) && g[id]==null && add[id]==null){ add[id]=by; n++; } });
  if(n) ps.push({coll:'fm_world', id:'main', patch:{lgb:add}}); return ps; };
/* v0.21 전설 선수 급여: 여느 선수의 FM_LEG_WAGE(60%) — 능력 97 이면 경기당 약 1.1억, 84 면 약 0.18억.
   급여 상한: 구단마다 급여가 높은 전설 선수 FM_LEG_FREE(3)명까지는 상한 계산에서 뺀다(급여는 그대로 나간다). 4명째부터는 상한에 든다 */
var FM_LEG_WAGE=0.6, FM_LEG_FREE=3;
var _wg20=fmWage; fmWage=function(p){ var w=_wg20(p); return (p && p.id && fmIsLeg(p.id))?Math.max(.01, Math.round(w*FM_LEG_WAGE*100)/100):w; };
/* 그 구단의 상한 제외 전설 선수 {n, w, ids, all} */
function fmLegOff(W, cid, now){ var L=fmSquad(W,cid,now).filter(function(p){ return fmIsLeg(p.id); }).sort(function(a,b){ return (b.w||0)-(a.w||0); }), top=L.slice(0, FM_LEG_FREE); return {n:top.length, all:L.length, w:fmR2(top.reduce(function(s,p){ return s+(p.w||0); },0)), ids:top.map(function(p){ return p.id; })}; }
var _wn20=fmWageNow; fmWageNow=function(W, cid, now){ var s=_wn20(W, cid, now); if(!FM_LEG_IDS.length) return s; return fmR2(s-fmLegOff(W, cid, now).w); };
var _wgt20=fmWageGate; fmWageGate=function(W, me, pid, now){ if(fmIsLeg(pid) && !fmOwner(W)[pid] && fmLegOff(W, me, now).all<FM_LEG_FREE) return ''; return _wgt20(W, me, pid, now); };
/* v0.22 전설로 옮긴 선수(FM_LEG_OLD)를 가진 구단: 같은 포지션 · 가장 비슷한 능력의 자유계약 선수(전설 · 경매 중 제외)로 바꾼다. 계약 · 급여 · 선발 자리는 그대로 */
function fmLegSwap(W, now){ if(!FM_LEG_OLD_IDS.length || !W || !W.clubs) return []; var own=fmOwner(W), out=[], used={};
  FM_LEG_OLD_IDS.forEach(function(oid){ var cid=own[oid]; if(!cid) return; var c=W.clubs[cid], d=c.pl[oid], cur=fmPlayer(oid, d, now, W.world.sn), b=FM_BASE[oid], ca=cur?cur.ca:b.ca;
    var cand=fmFreeIds(W).filter(function(id){ var x=FM_BASE[id]; return x && x.real && !x.lg && !x.gone && !used[id] && x.pos[0]===b.pos[0] && !fmAuctionOf(W,id); })
      .sort(function(a,z){ return Math.abs(FM_BASE[a].ca-ca)-Math.abs(FM_BASE[z].ca-ca) || (a<z?-1:1); }), nid=cand[0], p={pl:{}}; p.pl[oid]=null;
    if(nid){ used[nid]=1; var nd=fmNewDyn(nid, now); ['w','ct','pt','sr','m','c'].forEach(function(k){ if(d[k]!=null) nd[k]=d[k]; }); p.pl[nid]=nd;
      if((c.xi||[]).indexOf(oid)>=0) p.xi=c.xi.map(function(x){ return x===oid?nid:x; }); if((c.bn||[]).indexOf(oid)>=0) p.bn=c.bn.map(function(x){ return x===oid?nid:x; }); }
    if(!c.ai) p.inbox=fmMsg(now, 'league', b.n+'이(가) 전설 선수로 옮겨져 선수단에서 빠졌습니다.'+(nid?' 대신 비슷한 능력의 '+FM_BASE[nid].n+'('+FM_BASE[nid].pos[0]+' · 능력 '+Math.round(FM_BASE[nid].ca)+')이 같은 계약으로 합류했습니다.':'')+' 전설 '+b.n+'은(는) 이적시장 경매로 데려올 수 있습니다.');
    out.push({coll:'fm_club', id:cid, patch:p}); });
  return out; }

/* ───────── v0.27 규칙: 재미 요소 5가지 ─────────
   1. 주간 베스트 11 (인폼)   2. 출석 · 시즌 패스   3. 선수 강화   4. 스쿼드 챌린지   5. 유망주 드래프트
   구단 문서에 더한 것: inv{es 강화석, tt 훈련권} · att{d 날짜, n 연속, t 누적} · sp{sn, g{'시즌_단계':1}} · spx{ti 칭호, fr 금테, n 완주 횟수}
                       sq{w 주, d{키: 달성 시각}} · dr{sn, w[관심 순위]} · tkd{d, n 오늘 쓴 훈련권}
   선수 기록(pl[id])에 더한 것: en 강화 단계 · ef 연속 실패 · et 시도 횟수
   리그 문서: tw{wk, at, n, xi[[선수, 구단, 자리, 골, 도움, MOM]]} · hist.s시즌.dr[[선수, 구단, 라운드]] */

/* ══════════ 공통: 보관함 ══════════ */
function fmInv(c){ var v=(c&&c.inv)||{}; return {es:Math.max(0, Math.floor(+v.es||0)), tt:Math.max(0, Math.floor(+v.tt||0))}; }

/* ══════════ 1. 주간 베스트 11 ══════════
   월요일(한국 시간)마다 지난주(월~일)에 리그 구단이 치른 경기 기록으로 4-3-3 베스트 11을 뽑는다 (감독 구단 · AI 구단 모두).
   점수 = 골(수비수 · 골키퍼 3, 그 밖 2) + 도움 1.5 + 최우수 선수 2.5 + 팀 경기당 승점 × 1.2 + (수비수 · 골키퍼) 무실점 비율 × 2.5 + (능력 − 75) × 0.08
   한 구단에서 최대 4명(0.27.1 — 처음에는 2명). 뽑힌 선수는 그 주 동안 선발로 뛸 때 모든 능력치 +0.2(종합 +1). 감독 구단은 선수당 상금. 누가 먼저 열어도(서버 · 화면) 같은 결과 · 한 번만 */
var FM_TW_MIN=6, FM_TW_PRIZE=1, FM_TW_ADD=0.2, FM_TW_CLUB=4, FM_TW_NOW=null;      /* 한 구단에서 최대 FM_TW_CLUB 명 (여러 구단이 고루 뽑히게 — 자리를 채울 선수가 없을 때만 넘긴다) */
function fmTwStart(wk){ return new Date(wk+'T00:00:00+09:00').getTime(); }
function fmTwPick(W, now){ var wk=fmWeek(now), t1=fmTwStart(wk), t0=t1-7*86400000, RR=(W.res&&W.res.r)||{}, lg=fmLg(W), T={}, g={}, a={}, m={}, n=0, fid;
  lg.forEach(function(c){ T[c]={p:0, pts:0, cs:0}; });
  for(fid in RR){ var x=RR[fid]; if(!x || !(x.at>=t0 && x.at<t1) || (!T[x.h] && !T[x.a])) continue; n++;
    [[x.h,x.ag,0],[x.a,x.hg,1]].forEach(function(s){ var t=T[s[0]]; if(!t) return; t.p++; t.pts+=(x.win===s[2]?3:(x.win===-1?1:0)); if(s[1]===0) t.cs++; });
    (x.sc||[]).forEach(function(s){ g[s[2]]=(g[s[2]]||0)+1; if(s[3]) a[s[3]]=(a[s[3]]||0)+1; }); if(x.mom) m[x.mom]=(m[x.mom]||0)+1; }
  if(n<FM_TW_MIN) return {wk:wk, n:n, xi:[]};
  var L=[]; lg.forEach(function(cid){ var c=W.clubs[cid], t=T[cid]; if(!c || !t.p) return; var sq=fmSquad(W,cid,now).sort(function(x,y){ return y.ca-x.ca || (x.id<y.id?-1:1); }), gk1=sq.filter(function(p){ return p.pos[0]==='GK'; })[0];
    sq.forEach(function(p,i){ var gg=g[p.id]||0, as=a[p.id]||0, mm=m[p.id]||0, line=fmDrLine(p.pos[0]), df=line==='DF'||line==='GK'; if(!(gg||as||mm) && i>=11) return; if(line==='GK' && (!gk1 || gk1.id!==p.id)) return;
      L.push({id:p.id, cid:cid, pos:p.pos[0], line:line, g:gg, a:as, m:mm, s:gg*(df?3:2)+as*1.5+mm*2.5+(t.pts/t.p)*1.2+(df?(t.cs/t.p)*2.5:0)+(p.ca-75)*0.08}); }); });
  var used={}, per={}, best=function(f, cap){ var b=null; L.forEach(function(x){ if(used[x.id] || !f(x) || (cap && (per[x.cid]||0)>=FM_TW_CLUB)) return; if(!b || x.s>b.s || (x.s===b.s && x.id<b.id)) b=x; }); return b; };
  var xi=FM_AW_XI.map(function(pos){ var fam=(pos==='DM'||pos==='CM'||pos==='AM')?['DM','CM','AM']:[pos], f1=function(z){ return fam.indexOf(z.pos)>=0; }, f2=function(z){ return z.line===fmDrLine(pos); }, x=best(f1,1) || best(f2,1) || best(f1,0) || best(f2,0); if(!x) return null; used[x.id]=1; per[x.cid]=(per[x.cid]||0)+1; return [x.id, x.cid, pos, x.g, x.a, x.m]; }).filter(Boolean);
  return {wk:wk, n:n, xi:xi}; }
/* 이번 주 인폼 선수 {선수 id: 1} */
function fmTwSet(W, now){ var t=W&&W.world&&W.world.tw, o={}; if(!t || t.wk!==fmWeek(now)) return o; (t.xi||[]).forEach(function(x){ o[x[0]]=1; }); return o; }
function fmTwIs(W, pid, now){ return !!fmTwSet(W, now)[pid]; }
/* 주간 정산 (월요일마다 한 번): 주간 베스트 11 + AI 구단 강화 */
function fmWeekly27(W, now){ var w=W&&W.world, wk=fmWeek(now); if(!w || !w.clubs || (w.tw && w.tw.wk===wk)) return []; if(!fmLg(W).some(function(c){ return fmHuman(W,c); })) return [];
  var P=fmTwPick(W, now), club={}, nm={}, cp=function(cid){ return club[cid]||(club[cid]={}); }, out=[{coll:'fm_world', id:'main', patch:{tw:{wk:wk, at:now, n:P.n, xi:P.xi}}}];
  P.xi.forEach(function(x){ var c=W.clubs[x[1]]; if(!c || c.ai) return; var p=cp(x[1]); (p.led=p.led||{})['tw|'+wk+'|'+x[0]]=FM_TW_PRIZE; (nm[x[1]]=nm[x[1]]||[]).push(fmBase(x[0]).n); });
  Object.keys(nm).forEach(function(cid){ var p=cp(cid); p.inbox={}; p.inbox['mtw'+wk]={t:now, k:'season', x:'주간 베스트 11 선정 — '+nm[cid].join(', ')+' (선수당 '+fmMoney(FM_TW_PRIZE)+' · 이번 주 선발로 뛰면 능력 +1)'}; });
  if(!(typeof fmB78==='function' && fmB78(W))) fmEnAi(W, wk, now).forEach(function(q){ var p=cp(q.cid); p.pl=Object.assign(p.pl||{}, q.pl); });      /* v0.78 부터는 시즌마다 세 번(v78.js fmEnAi78) */
  Object.keys(club).sort().forEach(function(cid){ out.push({coll:'fm_club', id:cid, patch:club[cid]}); });
  return out; }
/* 경기용 선발에 인폼 보너스 (팀 케미와 같은 자리에서 · fmSideOf 가 FM_TW_NOW 를 잡아 준다) */
(function(){ var _so=fmSideOf; fmSideOf=function(W, cid, now, o){ var keep=FM_TW_NOW; FM_TW_NOW=fmTwSet(W, now); try{ return _so.apply(this, arguments); } finally { FM_TW_NOW=keep; } };
  var _co=typeof fmChemOn==='function'?fmChemOn:null; fmChemOn=function(on){ var n=_co?_co.apply(this, arguments):0, S=FM_TW_NOW; if(S) on.forEach(function(x){ if(!x || !S[x.id] || x.tw) return; var cap=fmACap(x.p.d), a=x.p.a.map(function(v){ return fmAUp(v, Math.round((v+FM_TW_ADD)*100)/100, cap); }); x.p=Object.assign({}, x.p, {a:a}); x.p.ca=fmCA(x.p); x.tw=1; }); return n; }; })();

/* ══════════ 2. 출석 · 시즌 패스 ══════════
   출석: 하루 한 번(한국 시간), 앱을 열면 자동. 연속 1~7일째 보상이 커지고 4일째 강화석 1개 · 7일째 2개(FM_ATT_ES, v0.27.3 — 그전에는 7일째 1개). 하루 거르면 1일째부터.
   시즌 패스: 포인트는 따로 쌓지 않고 이번 시즌 기록에서 센다 — 출석(장부 att|날짜) · 일일 미션(ms|날짜|…) · 공식 경기(결과 문서) · 주간 챌린지(wc|주|…) · 스쿼드 챌린지(sq|주|…).
   그래서 여러 기기에서 겹쳐 써도 점수가 사라지지 않고, 0.27 이전에 이번 시즌에 한 일도 그대로 들어간다. 60점마다 한 단계, 30단계 */
var FM_ATT=[0.5,0.5,1,1,1.5,1.5,3], FM_ATT_ES=[0,0,0,1,0,0,2], FM_SP_STEP=60, FM_SP_MAX=30, FM_SP_PT={att:20, ms:10, play:10, win:5, wc:30, sq:40}, FM_SP_KR={att:'출석', ms:'일일 미션', play:'공식 경기', win:'승리', wc:'주간 챌린지', sq:'스쿼드 챌린지'};
function fmAttSt(c, now){ var a=(c&&c.att)||{}, d=fmDay(now), y=fmDay(now-86400000), done=a.d===d; return {d:d, done:done, n:done?(+a.n||1):(+a.n||0), t:+a.t||0}; }      /* n: 지금까지 출석한 날(오늘 했으면 오늘 포함). 0.64 하루를 걸러도 이어진다 — 전에는 1일째로 돌아가 매일 해야 하는 숙제가 됐다 */
function fmAttend(W, me, now){ var c=W.clubs[me]; if(!c || c.ai) return null; var s=fmAttSt(c, now); if(s.done) return null; var n=s.n+1, i=(n-1)%7, es=FM_ATT_ES[i], p={att:{d:s.d, n:n, t:s.t+1}, led:{}}; p.led['att|'+s.d]=FM_ATT[i]; if(es) p.inv={es:fmInv(c).es+es};
  return {patches:[{coll:'fm_club', id:me, patch:p}], n:n, day:i+1, amt:FM_ATT[i], es:es}; }
function fmSpPts(W, cid){ var c=W.clubs[cid]||{}, w=W.world, d0=fmDay(w.sAt||0), wk0=fmWeek(w.sAt||0), L=c.led||{}, o={att:0, ms:0, play:0, win:0, wc:0, sq:0}, RR=(W.res&&W.res.r)||{}, k, pt=0;
  for(k in L){ if(L[k]==null) continue; var p=k.split('|'); if(p[0]==='att' && p[1]>=d0) o.att++; else if(p[0]==='ms' && p[1]>=d0) o.ms++; else if(p[0]==='wc' && p[1]>=wk0) o.wc++; else if(p[0]==='sq' && p[1]>=wk0) o.sq++; }
  for(k in RR){ var x=RR[k]; if(!x) continue; var si=x.h===cid?0:(x.a===cid?1:-1); if(si<0) continue; o.play++; if(x.win===si) o.win++; }
  for(k in o) pt+=o[k]*FM_SP_PT[k]; return {o:o, pt:pt, tier:Math.min(FM_SP_MAX, Math.floor(pt/FM_SP_STEP))}; }
/* 단계별 보상: m 억 · es 강화석 · tt 훈련권 · xp 경험치 · ti 칭호 · fr 금테 엠블럼 */
function fmSpReward(t){ if(t===30) return {m:15, es:6, fr:1, ti:'개근왕'}; if(t===25) return {m:5, es:2}; if(t===20) return {m:8, es:4}; if(t===15) return {m:5, es:2, ti:'성실한 감독'}; if(t===10) return {m:5, es:2};
  var r=t%3; return r===1?{m:2+Math.floor(t/8)}:(r===2?{tt:t>16?2:1}:(t%6===0?{es:2}:{xp:40})); }
function fmSpTxt(r){ var a=[]; if(r.m) a.push(fmMoney(r.m)); if(r.es) a.push('강화석 '+r.es); if(r.tt) a.push('훈련권 '+r.tt); if(r.xp) a.push('경험치 '+r.xp); if(r.ti) a.push('칭호 「'+r.ti+'」'); if(r.fr) a.push('금테 엠블럼'); return a.join(' · '); }
function fmSpSt(W, cid){ var c=W.clubs[cid]||{}, sn=W.world.sn, P=fmSpPts(W,cid), g=(c.sp&&c.sp.g)||{}, got={}, can=[], t; for(t=1;t<=FM_SP_MAX;t++) if(g[sn+'_'+t]) got[t]=1; for(t=1;t<=P.tier;t++) if(!got[t]) can.push(t);
  return {pt:P.pt, o:P.o, tier:P.tier, got:got, can:can, next:P.tier>=FM_SP_MAX?0:(P.tier+1)*FM_SP_STEP-P.pt}; }
function fmSpClaim(W, me, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; var S=fmSpSt(W,me); if(!S.can.length) return {err:'받을 보상이 없습니다'}; var sn=W.world.sn, inv=fmInv(c), p={sp:{sn:sn, g:{}}, led:{}}, sum={m:0, es:0, tt:0, xp:0, ti:'', fr:0}, k;
  for(k in ((c.sp&&c.sp.g)||{})) if(k.indexOf(sn+'_')!==0) p.sp.g[k]=null;      /* 지난 시즌 기록은 지운다 */
  S.can.forEach(function(t){ var r=fmSpReward(t); p.sp.g[sn+'_'+t]=1; if(r.m){ p.led['sp|'+sn+'|'+t+'|'+fmDay(now)]=r.m; sum.m+=r.m; } sum.es+=r.es||0; sum.tt+=r.tt||0; sum.xp+=r.xp||0; if(r.ti) sum.ti=r.ti; if(r.fr) sum.fr=1; });
  if(sum.es||sum.tt) p.inv={es:inv.es+sum.es, tt:inv.tt+sum.tt}; if(sum.xp) p.xp=(+c.xp||0)+sum.xp; if(sum.ti||sum.fr){ var x=c.spx||{}; p.spx={ti:sum.ti||x.ti||'', fr:(sum.fr||x.fr)?1:0, n:(+x.n||0)+(sum.fr?1:0)}; }
  return {patches:[{coll:'fm_club', id:me, patch:p}], sum:sum, tiers:S.can}; }
/* 훈련권: 오늘 훈련 횟수를 다 썼을 때 한 장으로 한 번 더 */
var FM_TRN_BONUS=0;
function fmTkToday(c, now){ var t=(c&&c.tkd)||{}; return t.d===fmDay(now)?(+t.n||0):0; }
(function(){ var _left=fmTrnLeft; fmTrnLeft=function(W, cid, now){ var c=W.clubs[cid]; return Math.max(0, FM_TRN_CAP+fmTkToday(c,now)+FM_TRN_BONUS-fmDly(c,now).trn-fmTrnOld(W,cid,now)); };
  var _start=fmTrnStart; fmTrnStart=function(W, me, slot, pid, prog, h, now){ var r=_start.apply(this, arguments), c=W.clubs[me]; if(!r || !r.err || !/오늘 훈련은 모두/.test(r.err) || !c || fmInv(c).tt<1) return r;
    FM_TRN_BONUS=1; try{ r=_start.apply(this, arguments); } finally { FM_TRN_BONUS=0; } if(r.err) return r; var mine=(r.patches||[]).filter(function(p){ return p.coll==='fm_club' && p.id===me; })[0]; if(!mine) return {err:'훈련권을 쓸 수 없습니다'};
    mine.patch.inv={tt:fmInv(c).tt-1}; mine.patch.tkd={d:fmDay(now), n:fmTkToday(c,now)+1}; r.ticket=1; return r; }; })();

/* ══════════ 3. 선수 강화 (+1 ~ +5) ══════════
   재료: 강화석 1개 또는 내 선수 1명(자유계약으로 풀려난다 — 리그에서 사라지지 않는다) + 수수료(선수 가치의 2 ~ 8%).
   성공 확률(화면에 그대로 보여 준다) = 단계 기본 90 · 80 · 70 · 60 · 50%(v0.27.3 — 그전에는 80 · 65 · 50 · 35 · 20) + 능력이 낮을수록 +(84 − 능력) × 1.5%p (−10 ~ +15)
                                      + 재료 선수가 좋을수록 (재료 능력 − (대상 능력 − 8)) × 2.5%p (−15 ~ +20) + 연속 실패마다 +5%p (최대 +25). 5 ~ 95%
   성공하면 모든 능력치가 단계 몫만큼(v0.37: 단계마다 0.2 — 카드 능력치로 +1) 올라 종합 능력이 누적 +1 · +2 · +3 · +4 · +5. (0.36 까지: 0.1 · 0.1 · 0.1 · 0.14 · 0.16 → 누적 +0.5 · +1 · +1.5 · +2.2 · +3)
   v0.27.3: 강화는 20을 넘길 수 있다 — 어떤 선수든 단계 몫을 그대로 받는다(+5 면 능력치 20 → 20.6). 다른 효과의 한도도 강화 몫만큼 올라간다(core.js fmACap).
   v0.27.2: 실패하면 한 단계 내려간다(+0에서는 그대로) — 그 단계에서 올랐던 능력치를 그대로 되돌린다.
   0.27.2 까지는 20에 막혀 덜 오른 몫을 d.enS 에 적어 두었다 — 지금은 그 몫을 돌려주고 기록을 지운다(fmEnFix · fmEnFixClub). 기록이 없던 0.27.0 ~ 0.27.1 의 강화는 그대로 둔다.
   결과는 '시도 횟수'로 시드가 고정돼 있어 다시 열어도 같다. AI 구단은 매주 구단마다 FM_EN_AI 번, 강화석과 같은 확률로 주전을 강화한다(무료) */
/* v0.37 강화 +N = 카드 능력치(100점 눈금: 스피드 · 슛 · 패스 · 드리블 · 수비 · 피지컬과 종합) 전부 +N.
   세부 능력치(1 ~ 20)로는 단계마다 +0.2 — +5 면 모든 세부 능력치 +1, 종합 +5. (0.36 까지: 누적 +0.5 · 1 · 1.5 · 2.2 · 3)
   이미 강화해 둔 선수는 능력치에 예전 몫이 들어 있다 — 선수 자료의 ev=2 가 '새 기준으로 맞췄다'는 표시이고, 표시가 없는 강화 선수는 모자란 만큼(새 몫 − 예전 몫)을 한 번 더해 준다(fmEnFix → fmEnMig · fmEnFixMe · 다음 강화 · AI 주간 정산) */
/* v0.47 강화 +1 ~ +8 (FC 온라인처럼 +1 ~ +4 동 · +5 ~ +7 은 · +8 금). 단계마다 카드 능력치 +1 은 그대로(+8 이면 +8).
   높은 단계일수록 어렵다(기본 확률 90 · 80 · 70 · 60 · 50 · 45 · 40 · 35% — 실패하면 한 단계 내려가므로 +8 은 능력 95 선수가 강화석만으로 평균 180개 안팎) — 대신 재료 선수를 최대 FM_EN_MATS 명까지 함께 넣어 확률을 올릴 수 있다(fmEnMatB) */
/* v0.80 한계 돌파: +8(금) 위로 끝없이. FM_EN_MAX 는 「금 강화」 단계(예전의 최고 단계), FM_EN_TOP 은 자료가 망가지지 않게 두는 기술적인 끝(사실상 닿지 않는다).
   +8 → +9 부터: 기본 확률 FM_EN_X.P(그 뒤로는 PMIN), 수수료는 선수 가치의 FEE + 단계마다 FEES(최대 FEEMAX), 실패해도 단계가 내려가지 않는다. 한 단계마다 +1 은 그대로.
   AI 구단은 평소(주간 강화)에는 +8 까지, 시즌 보강에서 목표 경기 전력에 못 미칠 때만 +FM_EN_X.AI 까지 */
var FM_EN_TOP=99, FM_EN_X={P:[30,25,20,15], PMIN:10, FEE:.18, FEES:.03, FEEMAX:.6, AI:12};
function fmEnOn(){ return !(typeof FMR!=='undefined' && FMR.en_x===0); }      /* 설정 「한계 돌파」 — 끄면 +8 이 끝(이미 넘은 선수는 그대로) */
function fmEnP0(g){ return g<FM_EN_MAX?FM_EN_P[g]:(FM_EN_X.P[g-FM_EN_MAX]||FM_EN_X.PMIN); }
function fmEnFeeR(g){ return g<FM_EN_MAX?FM_EN_FEE[g]:Math.min(FM_EN_X.FEEMAX, Math.round((FM_EN_X.FEE+FM_EN_X.FEES*(g-FM_EN_MAX))*100)/100); }
function fmEnCaN(g){ return g<FM_EN_CA.length?FM_EN_CA[g]:g; }
function fmEnDn(g){ return g>=FM_EN_MAX?g:Math.max(0, g-1); }      /* 실패하면 가는 단계 — 한계 돌파(+8 부터의 도전)는 내려가지 않는다. 내려가게 두면 +10 을 넘기가 사실상 불가능했다(능력 92 선수 +10 → +11 에 평균 213번) */
/* v0.81 행운: 시도마다 FMR.en_lk %(기본 FM_EN_LK) 로 「행운」이 붙는다 — 성공이면 두 단계(갈 수 있는 끝을 넘지 않을 때), 실패면 단계 유지. 성공 · 실패와는 따로 굴린다(리그 · 구단 · 선수 · 시도 번호로 정해져 다시 열어도 같다).
   AI 구단의 강화에는 없다 */
var FM_EN_LK=5;
function fmEnLkP(){ var v=typeof FMR!=='undefined'?+FMR.en_lk:FM_EN_LK; return v>=0?Math.min(50, v):FM_EN_LK; }
function fmEnLucky(W, me, pid, n){ var p=fmEnLkP(); return p>0 && fmRng('enl|'+W.world.seed+'|'+me+'|'+pid+'|'+n)()*100<p; }
function fmEnCap(){ return fmEnOn()?FM_EN_TOP:FM_EN_MAX; }      /* 지금 갈 수 있는 가장 높은 단계 */
function fmEnCls(g){ return 'e'+Math.min(g, FM_EN_MAX)+(g>FM_EN_MAX?' ex':''); }
var FM_EN_MAX=8, FM_EN_CA=[0,1,2,3,4,5,6,7,8], FM_EN_CA0=[0,0.5,1,1.5,2.2,3,6,7,8], FM_EN_P=[90,80,70,60,50,45,40,35], FM_EN_FEE=[0.02,0.03,0.04,0.06,0.08,0.10,0.12,0.15], FM_EN_PITY=5, FM_EN_PITY_MAX=25, FM_EN_AI=3;
var FM_EN_MATS=5, FM_EN_MW=[0.6,0.45,0.35,0.25], FM_EN_MB_MAX=45, FM_EN_MB_MIN=2;
function fmEnTier(g){ return g>8?'x':(g>=8?'g':(g>=5?'s':(g>=1?'b':''))); }      /* 강화 색: 동(+1 ~ +4) · 은(+5 ~ +7) · 금(+8) · 한계 돌파(+9 ~) */
function fmEnTierKr(g){ return {b:'동', s:'은', g:'금', x:'돌파'}[fmEnTier(g)]||''; }
function fmEnOf(d){ return fmClamp(Math.floor(+(d&&d.en)||0), 0, FM_EN_TOP); }
function fmEnFee(p, g){ return Math.max(1, Math.round(fmValue(p)*fmEnFeeR(g)*2)/2); }
/* 재료 한 명의 몫: (재료 능력 − (대상 능력 − 8)) × 2.5%p, −15 ~ +20 */
function fmEnMat1(p, m){ return fmClamp((m.ca-(p.ca-8))*2.5, -15, 20); }
/* v0.47 재료 여러 명(최대 FM_EN_MATS): 가장 좋은 재료는 제 몫 그대로(한 명일 때와 같다), 나머지는 몫이 큰 순서로 60 · 45 · 35 · 25% 만 더한다(약한 재료도 최소 +FM_EN_MB_MIN 의 비율만큼). 합은 최대 +FM_EN_MB_MAX%p */
function fmEnMatB(p, mats){ if(!mats) return 0; if(!Array.isArray(mats)) mats=[mats]; mats=mats.filter(Boolean).slice(0, FM_EN_MATS); if(!mats.length) return 0;
  var cs=mats.map(function(m){ return fmEnMat1(p, m); }).sort(function(a,b){ return b-a; }), t=cs[0]; for(var k=1;k<cs.length;k++) t+=Math.max(FM_EN_MB_MIN, cs[k])*FM_EN_MW[k-1]; return Math.min(FM_EN_MB_MAX, t); }
function fmEnChance(p, g, mat){ return fmEnParts(p, g, mat).ch; }
/* 확률이 어떻게 나왔는가 {base: 단계 기본, low: 능력 보정(84보다 높으면 −, 낮으면 +), mb: 재료 선수, pity: 연속 실패, ch} — v0.78 화면에 내역을 보여 준다 */
function fmEnParts(p, g, mat){ var low=fmClamp((84-p.ca)*1.5, -10, 15), mb=fmEnMatB(p, mat), pity=Math.min(FM_EN_PITY_MAX, (+(p.d&&p.d.ef)||0)*FM_EN_PITY); var b0=fmEnP0(g); return {base:b0, low:Math.round(low*10)/10, mb:mb, pity:pity, ch:Math.round(fmClamp(b0+low+mb+pity, 5, 95))}; }
function fmEnAdd(g){ return (fmEnCaN(g)-fmEnCaN(g-1))*0.2; }      /* g 단계에서 능력치마다 오르는 양 */
function fmEnAdd0(g){ return (FM_EN_CA0[g]-FM_EN_CA0[g-1])*0.2; }      /* 0.36 까지의 단계 몫 (예전 기록 정리용) */
function fmEnOld(d){ return !!(d && fmEnOf(d)>0 && d.ev!==2); }      /* 아직 예전 몫으로 남아 있는 강화 선수 */
/* +g → +(g+1): 모든 능력치가 단계 몫만큼 오른다 (v0.27.3 — 20에 막히지 않는다) */
function fmEnUp(a, g){ var add=fmEnAdd(g+1); return a.map(function(v){ return Math.round((v+add)*100)/100; }); }
/* +g → +(g−1): g 단계에서 오른 만큼 되돌린다 */
function fmEnDown(a, g){ var add=fmEnAdd(g); return a.map(function(v){ return Math.max(1, Math.round((v-add)*100)/100); }); }
function fmEnAttrs(a, g){ return fmEnUp(a, g); }
/* 0.27.2 까지는 강화가 20에서 막혔다 — 그때 덜 오른 몫(d.enS[단계−1] = {능력치 번호: 실제로 오른 양})을 돌려준 능력치. 돌려줄 것이 없으면 null */
function fmEnFix(d){ var S=d&&d.enS, g=fmEnOf(d), a=null; if(!d || !d.a) return null;
  if(Array.isArray(S)) for(var s=1; s<=Math.min(g, S.length); s++){ var x=S[s-1]; if(!x) continue; for(var i in x){ var miss=Math.round((fmEnAdd0(s)-(+x[i]||0))*100)/100; if(miss>0 && d.a[i]!=null){ a=a||d.a.slice(); a[i]=Math.round((a[i]+miss)*100)/100; } } }
  if(fmEnOld(d) && g<FM_EN_CA0.length){ var up=Math.round((FM_EN_CA[g]-FM_EN_CA0[g])*0.2*100)/100; if(up>0) a=(a||d.a).map(function(v){ return Math.round((v+up)*100)/100; }); }      /* v0.37 새 기준과의 차이 */
  return a; }
function fmEnD(d){ var a=fmEnFix(d); return (a || fmEnOld(d))?Object.assign({}, d, a?{a:a, ev:2}:{ev:2}):d; }      /* 덜 오른 몫을 돌려준(새 기준으로 맞춘) 선수 자료 */
/* 구단 선수단의 예전 기록을 정리한다 → {선수: {a?, enS:[]}} (없으면 null). 내 구단은 앱을 열 때, AI 구단은 주간 정산 때 */
function fmEnFixClub(W, cid){ var c=W.clubs[cid], pl={}, n=0; if(!c || !c.pl) return null; for(var id in c.pl){ var d=c.pl[id]; if(!d) continue; var rec=Array.isArray(d.enS) && d.enS.length, old=fmEnOld(d); if(!rec && !old) continue; var a=fmEnFix(d), o={}; if(a) o.a=a; if(rec) o.enS=[]; if(old) o.ev=2; pl[id]=o; n++; } return n?pl:null; }
/* v0.37 모든 구단의 강화 선수를 새 기준으로 한 번 맞춘다(선수마다 ev 표시가 있어 두 번 더해지지 않는다). 감독 구단에는 메일로 알린다 — 앱을 열 때 · 서버 정산에서 */
function fmEnMig(W, now){ var out=[]; for(var cid in W.clubs){ var c=W.clubs[cid]; if(!c || c.virt || !c.pl) continue; var pl=fmEnFixClub(W, cid); if(!pl) continue; var p={pl:pl}, nm=[];
    for(var id in pl) if(pl[id].ev===2 && pl[id].a){ var b=fmBase(id); nm.push((b?b.n:'선수')+' +'+fmEnOf(c.pl[id])); }
    if(!c.ai && nm.length){ p.inbox={men2:{t:now, k:'league', x:'강화 규칙이 바뀌었습니다 — +N 카드는 카드 능력치(스피드 · 슛 · 패스 · 드리블 · 수비 · 피지컬)와 종합이 모두 +N 입니다(전에는 +5 가 종합 +3). 강화해 둔 우리 선수 '+nm.length+'명('+nm.slice(0,6).join(', ')+(nm.length>6?' 외':'')+')의 능력치를 새 기준으로 올렸습니다.'}}; }
    out.push({coll:'fm_club', id:cid, patch:p}); } return out; }
function fmEnFixMe(W, me){ var c=W.clubs[me]; if(!c || c.ai) return null; var pl=fmEnFixClub(W, me); return pl?[{coll:'fm_club', id:me, patch:{pl:pl}}]:null; }
/* 재료로 쓸 수 없는 까닭 (없으면 '') */
function fmEnMatErr(W, me, mat, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[mat], b=fmBase(mat); if(!d || !fmPlOk(d) || !b) return '내 선수가 아닙니다'; if(d.loan) return '임대해 온 선수는 재료로 쓸 수 없습니다'; if(b.hp) return '재미로 선수(팀원)는 재료로 쓸 수 없습니다';
  if(fmAuctionOf(W, mat)) return '경매 중인 선수입니다'; var t=c.trn||{}, k; for(k in t) if(t[k] && t[k].pid===mat) return '훈련 중인 선수입니다'; if(fmSquad(W,me,now).length<=FM_SQ_MIN) return '선수가 '+FM_SQ_MIN+'명 이하라 재료로 쓸 수 없습니다'; return ''; }
/* 강화 미리 보기: {g 지금 단계, fee, ch 확률, gain 오를 종합 능력(대략)} */
/* 재료 목록 정리: 'es'(강화석) · 선수 id · 선수 id 배열 → 'es' 또는 [id …] (겹침 · 빈 값 제거) */
function fmEnMats(mat){ if(mat==='es') return 'es'; var L=Array.isArray(mat)?mat:(mat?[mat]:[]), seen={}; return L.filter(function(x){ if(!x || x==='es' || seen[x]) return false; seen[x]=1; return true; }); }
function fmEnInfo(W, me, pid, mat, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!d || !fmPlOk(d)) return null; d=fmEnD(d); var p=fmPlayer(pid, d, now, W.world.sn), g=fmEnOf(d); if(g>=FM_EN_TOP || (g>=FM_EN_MAX && !fmEnOn())) return {p:p, g:g, max:1};
  var ms=fmEnMats(mat), mps=ms==='es'?[]:ms.filter(function(x){ return c.pl[x] && fmPlOk(c.pl[x]); }).slice(0, FM_EN_MATS).map(function(x){ return fmPlayer(x, c.pl[x], now, W.world.sn); }), mp=mps.length?mps:null, a2=fmEnAttrs(d.a, g), ca2=fmCA(Object.assign({}, p, {a:a2})), loss=0, ca3=p.ca;
  var dn=fmEnDn(g); if(dn<g){ ca3=fmCA(Object.assign({}, p, {a:fmEnDown(d.a, g)})); loss=Math.round((p.ca-ca3)*10)/10; }      /* 실패하면 — v0.80 +8 부터의 도전은 내려가지 않는다 */
  var pt=fmEnParts(p, g, mp); return {p:p, g:g, fee:fmEnFee(p,g), ch:pt.ch, pt:pt, mb:Math.round(fmEnMatB(p, mp)*10)/10, gain:Math.round((ca2-p.ca)*10)/10, ca2:ca2, mat:mp, mats:mps, down:dn, loss:loss, ca3:ca3, x:g>=FM_EN_MAX, lk:fmEnLkP(), lk2:g+2<=fmEnCap(), lkKeep:dn<g}; }      /* lk: 행운 확률(%) · lk2: 행운 성공이면 두 단계가 되는가 · lkKeep: 행운 실패가 단계를 지켜 주는가 */
function fmEnhance(W, me, pid, mat, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; var d=c.pl&&c.pl[pid]; if(!d || !fmPlOk(d)) return {err:'내 선수가 아닙니다'}; if(d.fl) return {err:'해외 임대 중인 선수는 강화할 수 없습니다'}; if(d.loan) return {err:'임대해 온 선수는 강화할 수 없습니다'};
  var old=Array.isArray(d.enS) && d.enS.length, fx=fmEnFix(d); if(fx) d=Object.assign({}, d, {a:fx, ev:2});
  var p=fmPlayer(pid, d, now, W.world.sn), g=fmEnOf(d); if(g>=FM_EN_TOP || (g>=FM_EN_MAX && !fmEnOn())) return {err:'이미 최고 단계(+'+g+')입니다'}; var fee=fmEnFee(p,g); if(fmBudget(c)-fmCommitted(W,me)<fee) return {err:'예산이 부족합니다 ('+fmMoney(fee)+' 필요)'};
  var patch={pl:{}, led:{}}, np={}, mp=null, out=[], inv=fmInv(c);
  var ms=fmEnMats(mat);
  if(ms==='es'){ if(inv.es<1) return {err:'강화석이 없습니다'}; patch.inv={es:inv.es-1}; }
  else { if(!ms.length) return {err:'재료로 쓸 선수를 고르세요'}; if(ms.length>FM_EN_MATS) return {err:'재료 선수는 '+FM_EN_MATS+'명까지입니다'}; if(ms.indexOf(pid)>=0) return {err:'강화할 선수 자신은 재료가 될 수 없습니다'};
    for(var mi=0; mi<ms.length; mi++){ var e=fmEnMatErr(W, me, ms[mi], now); if(e) return {err:(ms.length>1?(fmBase(ms[mi])||{n:'선수'}).n+' — ':'')+e}; }
    if(fmSquad(W,me,now).length-ms.length<FM_SQ_MIN) return {err:'재료로 쓰고 나면 선수가 '+FM_SQ_MIN+'명보다 적어집니다'};      /* v0.47 여러 명: 쓰고 난 뒤에도 최소 인원 */
    mp=ms.map(function(x){ return fmPlayer(x, c.pl[x], now, W.world.sn); }); var lg={};
    ms.forEach(function(x, k){ patch.pl[x]=null; lg['x'+now.toString(36)+x]={t:now+k, pid:x, from:me, to:'', amt:0, en:1}; });
    patch.xi=(c.xi||[]).map(function(x){ return ms.indexOf(x)>=0?null:x; }); patch.bn=(c.bn||[]).filter(function(x){ return ms.indexOf(x)<0; });
    out.push({coll:'fm_market', id:'main', patch:Object.assign({log:lg}, (fmAcReg(ms)[0]||{patch:{}}).patch)}); }
  var ch=fmEnChance(p, g, mp), n=+d.et||0, ok=fmRng('en|'+W.world.seed+'|'+me+'|'+pid+'|'+n)()*100<ch;
  np.et=n+1; np.ev=2; if(old) np.enS=[]; if(fx) np.a=fx;      /* 예전 기록은 여기서 정리 · 새 기준 표시 */
  var lk=fmEnLucky(W, me, pid, n), up=(ok && lk && g+2<=fmEnCap())?2:1, keep=!ok && lk && fmEnDn(g)<g;      /* v0.81 행운 */
  if(ok){ np.en=g+up; np.a=fmEnUp(d.a, g); if(up===2) np.a=fmEnUp(np.a, g+1); np.ef=0; }
  else { np.ef=(+d.ef||0)+1; if(fmEnDn(g)<g && !keep){ np.en=g-1; np.a=fmEnDown(d.a, g); } }      /* v0.27.2 실패하면 한 단계 내려간다 · v0.80 +8 부터의 도전은 그대로 */
  var news=ok?fmEnNews(W, me, pid, p, d, g+up, now):null; if(news){ np.enB=[g+up, now]; news.forEach(function(x){ out.push(x); }); }      /* v0.48.1 +5 이상 성공 → 다른 감독 모두에게 소식 */
  patch.pl[pid]=np; patch.led['en|'+pid+'|'+now]=-fee; if(ok) patch.cnt={en:fmCnt(c,'en')+1};
  out.unshift({coll:'fm_club', id:me, patch:patch}); return {patches:out, ok:ok, ch:ch, from:g, g:ok?g+up:(keep?g:fmEnDn(g)), drop:!ok && !keep && fmEnDn(g)<g, lk:(up===2 || keep)?1:0, dbl:up===2?1:0, keep:keep?1:0, fee:fee, mat:mp?mp.map(function(x){ return x.n; }).join(', '):'강화석', nm:mp?mp.length:0, news:news?news.length:0}; }
/* v0.48.1 강화 소식: 감독 구단 선수가 +FM_EN_NEWS 이상으로 강화에 성공하면 다른 감독 구단 모두의 받은편지함에 한 줄(k:'en' · p: 선수) —
   종 › 내 소식 · 앱을 열고 있으면 위쪽 알림 띠 · 휴대폰 알림(종류 「선수 강화 소식」; 서버 함수를 다시 올리기 전에는 「구단 소식」으로 감).
   같은 선수가 하루 안에 같은 단계 이하를 다시 찍으면(실패로 내려갔다 다시 오름) 또 보내지 않는다 — 더 높은 단계는 바로 보낸다. */
var FM_EN_NEWS=5, FM_EN_NEWS_GAP=86400000;
function fmEnNewsOk(d, lv, now){ var b=d && d.enB; return lv>=FM_EN_NEWS && !(Array.isArray(b) && +b[0]>=lv && now-(+b[1]||0)<FM_EN_NEWS_GAP); }
function fmEnNewsText(c, p, lv){ var tr=fmEnTierKr(lv); return (c.nm||'한 구단')+(c.mgr&&c.mgr.n?'('+c.mgr.n+' 감독)':'')+' — '+p.n+' +'+lv+' 강화 성공! ('+(lv>FM_EN_MAX?'한계 돌파':tr+' 강화')+')'; }
function fmEnNews(W, me, pid, p, d, lv, now){ var c=W.clubs[me]; if(!c || c.ai || !p || !fmEnNewsOk(d, lv, now)) return null;
  var x=fmEnNewsText(c, p, lv), out=[];
  fmLg(W).forEach(function(cid){ var o=W.clubs[cid]; if(cid===me || !o || o.ai || !o.mgr) return; var m=fmMsg(now, 'en', x); for(var k in m){ m[k].p=pid; m[k].c=me; m[k].g=lv; } out.push({coll:'fm_club', id:cid, patch:{inbox:m}}); });
  return out; }
/* 평균 강화석 수 (안내용): 능력 ca 인 선수를 +0 에서 +tgt 까지 강화석으로 올릴 때 — 실패 하락 · 연속 실패 보너스까지 넣은 기댓값 */
function fmEnExp(ca, tgt){ var K=Math.ceil(FM_EN_PITY_MAX/FM_EN_PITY), E=[], g, e, it, LK=fmEnLkP()/100;
  for(g=0;g<=tgt;g++){ E[g]=[]; for(e=0;e<=K;e++) E[g][e]=0; }
  for(it=0; it<4000; it++){ var dmax=0; for(g=tgt-1; g>=0; g--) for(e=0;e<=K;e++){ var pr=fmEnChance({ca:ca+fmEnCaN(g), d:{ef:e}}, g, null)/100,      /* v0.37: 단계가 오르면 종합도 그만큼 올라 다음 확률이 조금 낮아진다 */ v=1+pr*((1-LK)*E[g+1][0]+LK*E[Math.min(tgt, g+2)][0])+(1-pr)*((1-LK)*E[fmEnDn(g)][Math.min(K,e+1)]+LK*E[g][Math.min(K,e+1)]);      /* v0.81 행운 */ dmax=Math.max(dmax, Math.abs(v-E[g][e])); E[g][e]=v; } if(dmax<1e-6) break; }
  return E[0][0]; }
/* AI 구단: 매주 구단마다 FM_EN_AI 번 — 선발급 11명 가운데 강화 단계가 낮은 선수부터 (같으면 능력 높은 선수) */
function fmEnAi(W, wk, now){ var out=[]; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return; var r=fmRng('aien|'+W.world.seed+'|'+wk+'|'+cid), sq=fmSquad(W,cid,now).sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }).slice(0,11), st={}, pl=fmEnFixClub(W, cid)||{};
    sq.forEach(function(p){ var g0=fmEnOf(p.d), a0=(pl[p.id] && pl[p.id].a)||p.d.a; st[p.id]={g:g0, a:a0.slice(), ca:fmCA(Object.assign({}, p, {a:a0})), ef:+p.d.ef||0}; });
    for(var i=0;i<FM_EN_AI;i++){ var T=sq.filter(function(p){ return st[p.id].g<FM_EN_MAX; }).sort(function(a,b){ return st[a.id].g-st[b.id].g || st[b.id].ca-st[a.id].ca || (a.id<b.id?-1:1); })[0]; if(!T) break; var s=st[T.id], ch=fmEnChance({ca:s.ca, d:{ef:s.ef}}, s.g, null);
      if(r()*100<ch){ s.a=fmEnUp(s.a, s.g); s.g++; s.ef=0; }
      else { s.ef++; if(s.g>=1){ s.a=fmEnDown(s.a, s.g); s.g--; } }      /* 감독 구단과 같이 실패하면 한 단계 아래로 */
      s.ca=fmCA(Object.assign({}, T, {a:s.a})); pl[T.id]=Object.assign(pl[T.id]||{}, {a:s.a, en:s.g, ef:s.ef, ev:2}); }
    if(Object.keys(pl).length) out.push({cid:cid, pl:pl}); }); return out; }

/* ══════════ 4. 스쿼드 챌린지 ══════════
   매주 월요일(한국 시간) 쉬움 · 보통 · 어려움 하나씩 — 모든 감독이 같은 과제. 조건에 맞는 선발(킥오프 때 11명)로 한 번 이기면 달성.
   세는 경기는 주간 챌린지와 같다: 내가 직접 치른 공식 경기 · 도전 래더 · 원정 투어. 보상: 강화석 2 · 2 · 4개(v0.27.3 — 그전에는 1 · 1 · 2) + 상금 */
var FM_SQC={
  kr3:{t:'국내파', d:'한국 선수 3명 이상 선발로 승리', lv:0}, u23:{t:'젊은 피', d:'23세 이하 3명 이상 선발로 승리', lv:0}, nat6:{t:'다국적 군단', d:'국적 6개 이상을 섞은 선발로 승리', lv:0}, noleg:{t:'전설 없이', d:'전설 선수 없이 승리', lv:0},
  avg2:{t:'알뜰 선발', d:'선발 평균 능력을 우리 최강 11명보다 2 이상 낮춰 승리', lv:1}, club4:{t:'옛 동료', d:'같은 클럽을 거친 선수 4명 이상 선발로 승리', lv:1}, vet3:{t:'베테랑의 품격', d:'31세 이상 3명 이상 선발로 승리', lv:1}, u21cs:{t:'무서운 신예', d:'21세 이하 2명 이상 선발로 무실점 승리', lv:1},
  avg4:{t:'2군의 반란', d:'선발 평균 능력을 우리 최강 11명보다 4 이상 낮춰 승리', lv:2}, kr5:{t:'토종 군단', d:'한국 선수 5명 이상 선발로 승리', lv:2}, nostar3:{t:'이름값 없이', d:'능력 88 이상 · 전설 없이 3골 이상 넣고 승리', lv:2}, nat9:{t:'지구 방위대', d:'국적 9개 이상을 섞은 선발로 승리', lv:2}};
var FM_SQC_LV=['쉬움','보통','어려움'], FM_SQC_ES=[2,2,4], FM_SQC_M=[2,3,5];
function fmSqList(W, now){ var wk=fmWeek(now), r=fmRng('sqc|'+W.world.seed+'|'+wk); return [0,1,2].map(function(lv){ var ks=Object.keys(FM_SQC).filter(function(k){ return FM_SQC[k].lv===lv; }), k=ks[r.i(ks.length)], d=FM_SQC[k]; return {k:k, w:wk, lv:lv, t:d.t, d:d.d, es:FM_SQC_ES[lv], m:FM_SQC_M[lv]}; }); }
function fmSqSt(c, now){ var x=(c&&c.sq)||{}, wk=fmWeek(now); return x.w===wk?(x.d||{}):{}; }
/* 선발 11명(ps)의 모습. top = 우리 최강 11명 평균 능력 */
function fmSqXI(W, cid, ps, now){ var top=fmSquad(W,cid,now).map(function(p){ return p.ca; }).sort(function(a,b){ return b-a; }).slice(0,11), n=ps.length||1, nat={}, cl={}, mx=0;
  ps.forEach(function(p){ nat[p.nat]=1; var b=fmBase(p.id); (typeof fmCls==='function'?fmCls(b):[]).forEach(function(k){ cl[k]=(cl[k]||0)+1; if(cl[k]>mx) mx=cl[k]; }); });
  return {n:ps.length, avg:ps.reduce(function(s,p){ return s+p.ca; },0)/n, top:top.reduce(function(s,v){ return s+v; },0)/(top.length||1), u23:ps.filter(function(p){ return p.age<=23; }).length, u21:ps.filter(function(p){ return p.age<=21; }).length, v31:ps.filter(function(p){ return p.age>=31; }).length,
    kr:ps.filter(function(p){ return p.nat==='KR'; }).length, nats:Object.keys(nat).length, club:mx, leg:ps.filter(function(p){ return typeof fmIsLeg==='function' && fmIsLeg(p.id); }).length, hi:ps.filter(function(p){ return p.ca>=88; }).length}; }
function fmSqCond(k, X){ switch(k){ case 'kr3': return X.kr>=3; case 'kr5': return X.kr>=5; case 'u23': return X.u23>=3; case 'nat6': return X.nats>=6; case 'nat9': return X.nats>=9; case 'noleg': return X.leg===0; case 'avg2': return X.avg<=X.top-2; case 'avg4': return X.avg<=X.top-4;
    case 'club4': return X.club>=4; case 'vet3': return X.v31>=3; case 'u21cs': return X.u21>=2; case 'nostar3': return X.leg===0 && X.hi===0; default: return false; } }
function fmSqCondTxt(k, X){ switch(k){ case 'kr3': return '한국 선수 '+X.kr+'/3명'; case 'kr5': return '한국 선수 '+X.kr+'/5명'; case 'u23': return '23세 이하 '+X.u23+'/3명'; case 'nat6': return '국적 '+X.nats+'/6개'; case 'nat9': return '국적 '+X.nats+'/9개'; case 'noleg': return '전설 '+X.leg+'명';
    case 'avg2': return '선발 평균 '+X.avg.toFixed(1)+' / 기준 '+(X.top-2).toFixed(1)+' 이하'; case 'avg4': return '선발 평균 '+X.avg.toFixed(1)+' / 기준 '+(X.top-4).toFixed(1)+' 이하'; case 'club4': return '같은 클럽 출신 '+X.club+'/4명'; case 'vet3': return '31세 이상 '+X.v31+'/3명';
    case 'u21cs': return '21세 이하 '+X.u21+'/2명 (무실점 승리)'; case 'nostar3': return '능력 88 이상 '+X.hi+'명 · 전설 '+X.leg+'명 (3골 이상 승리)'; default: return ''; } }
/* 결과 조건 (이겼을 때만 부른다) */
function fmSqRes(k, my, op){ return k==='u21cs'?op===0:(k==='nostar3'?my>=3:true); }
/* 끝난 경기 → 달성 패치 (내가 치른 경기만) */
function fmSqMatch(W, me, M, mi, kind, now){ if(!FM_WCH_KINDS[kind] || !M || !M.done || M.win!==mi) return null; var c=W.clubs[me]; if(!c || c.ai) return null; var S=M.T[mi], by={}; fmSquad(W,me,now).forEach(function(p){ by[p.id]=p; }); var ps=(S.xi0||[]).map(function(x){ return by[x.id]||x.p; }); if(ps.length<11) return null;      /* 케미 · 인폼이 얹히기 전 능력으로 본다 (화면의 「지금 선발」과 같게) */
  var X=fmSqXI(W, me, ps, now), st=fmSqSt(c, now), L=fmSqList(W, now), done=[], p={sq:{w:L[0].w, d:{}}, led:{}}, es=0, k;
  L.forEach(function(q){ if(st[q.k] || !fmSqCond(q.k, X) || !fmSqRes(q.k, M.score[mi], M.score[1-mi])) return; p.sq.d[q.k]=now; p.led['sq|'+q.w+'|'+q.k]=q.m; es+=q.es; done.push(q); });
  if(!done.length) return null; if(c.sq && c.sq.w!==L[0].w) for(k in (c.sq.d||{})) if(p.sq.d[k]==null) p.sq.d[k]=null;      /* 지난주 기록은 지운다 */
  p.inv={es:fmInv(c).es+es}; p.inbox=fmMsg(now+4, 'season', '스쿼드 챌린지 달성 — '+done.map(function(q){ return '「'+q.t+'」'; }).join(' · ')+' · 강화석 '+es+'개 · '+fmMoney(done.reduce(function(s,q){ return s+q.m; },0)));
  return {patch:p, done:done, es:es}; }
/* 이번 주 달성한 감독 */
function fmSqBoard(W, now){ var wk=fmWeek(now), out=[]; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || !c.sq || c.sq.w!==wk) return; for(var k in (c.sq.d||{})) if(c.sq.d[k]) out.push({cid:cid, k:k, t:c.sq.d[k]}); }); return out.sort(function(a,b){ return a.t-b.t; }); }

/* ══════════ 5. 유망주 드래프트 ══════════
   시즌마다 유망주 (구단 수 × 2)명 — 시즌의 60%가 지나면 명단 공개. 감독은 관심 순위를 예약해 둔다(최대 FM_RK_WISH명).
   시즌이 넘어갈 때 지난 시즌 순위의 역순(꼴찌부터)으로 2라운드 지명: 감독은 예약한 순서대로 남아 있는 선수, 예약이 없거나 다 나갔으면 남은 선수 중 순위가 가장 높은 선수.
   AI 구단은 남은 선수 중 가장 순위가 높은 선수. 선수단이 가득 찬 구단은 건너뛴다. 뽑히지 않은 유망주는 사라진다 */
var FM_RK_ROUNDS=2, FM_RK_OPEN=0.6, FM_RK_WISH=10;
function fmRkIds(W, sn){ sn=sn||W.world.sn; var out=[], n=fmLg(W).length*FM_RK_ROUNDS; for(var i=0;i<n;i++) out.push('r'+sn+'_'+i); return out; }
function fmRkOpenAt(W){ var w=W.world; return (w.sAt||0)+21*fmDm(W)*FM_RK_OPEN; }      /* v0.78 시즌 달력(fmDm) 기준 */
function fmRkOpen(W, now){ return now>=fmRkOpenAt(W) || fmSeasonDone(W); }
function fmRkOrder(W){ return (typeof fmMulti==='function' && fmMulti(W)?fmTableRoll(W):fmTable(W)).map(function(t){ return t.cid; }).reverse(); }      /* v0.56 리그 여러 개: 실구단을 리그 안 등수 차례로 세운 표의 거꾸로 */
function fmRkWish(c, sn){ var d=(c&&c.dr)||{}; return d.sn===sn?(d.w||[]).filter(Boolean):[]; }
function fmRkSet(W, me, ids, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; if(!fmRkOpen(W, now)) return {err:'아직 유망주 명단이 공개되지 않았습니다'}; var pool={}, seen={}, out=[]; fmRkIds(W).forEach(function(id){ pool[id]=1; });
  (ids||[]).forEach(function(id){ if(pool[id] && !seen[id]){ seen[id]=1; out.push(id); } }); if(out.length>FM_RK_WISH) return {err:'관심 순위는 '+FM_RK_WISH+'명까지 넣을 수 있습니다'}; return {patches:[{coll:'fm_club', id:me, patch:{dr:{sn:W.world.sn, w:out}}}], w:out}; }
/* 시즌 넘김 패치(ps)가 반영된 뒤의 선수단 크기를 보고 지명한다 → 덧붙일 패치 */
function fmRkRun(W, ps, now){ var w=W.world, sn=w.sn, wp=ps.filter(function(p){ return p.coll==='fm_world' && p.id==='main'; })[0], h=wp&&wp.patch.hist&&wp.patch.hist['s'+sn]; if(!h || !h.table) return [];
  var order=h.table.slice().reverse(), pool=fmRkIds(W, sn), taken={}, size={}, club={}, log={}, picks=[], no={}, out=[];
  order.forEach(function(cid){ var c=W.clubs[cid], pl={}, id; for(id in (c.pl||{})) if(fmPlOk(c.pl[id])) pl[id]=1;
    ps.forEach(function(p){ if(p.coll!=='fm_club' || p.id!==cid || !p.patch.pl) return; for(var k in p.patch.pl){ var v=p.patch.pl[k]; if(v===null) delete pl[k]; else if(!pl[k] && fmPlOk(v)) pl[k]=1; } });
    size[cid]=Object.keys(pl).length+((!c.ai && typeof fmLoOut==='function')?fmLoOut(W,cid).length:0); });
  for(var rd=1; rd<=FM_RK_ROUNDS; rd++) order.forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.virt) return; if(size[cid]>=FM_SQ_MAX){ no[cid]=1; return; }
    var pick=c.ai?null:fmRkWish(c, sn).filter(function(id){ return pool.indexOf(id)>=0 && !taken[id]; })[0]; if(!pick) pick=pool.filter(function(id){ return !taken[id]; })[0]; if(!pick) return;
    taken[pick]=1; size[cid]++; var d=fmNewDyn(pick, now); d.ct=3; d.w=fmWage(fmPlayer(pick, d, now, sn+1)); var p=club[cid]||(club[cid]={pl:{}, _n:[]}); p.pl[pick]=d; p._n.push([pick, picks.length+1]); picks.push([pick, cid, rd]);
    log['d'+now.toString(36)+pick]={t:now+2, pid:pick, from:'', to:cid, amt:0, dr:1}; if(c.ai) log['d'+now.toString(36)+pick].ai=1; });
  h.dr=picks;
  order.forEach(function(cid){ var c=W.clubs[cid], p=club[cid]; if(!p && !(no[cid] && !c.ai)) return; p=p||{_n:[]}; var names=p._n; delete p._n; if(!c.ai){ p.inbox=fmMsg(now+8, 'youth', names.length?'유망주 드래프트 — '+names.map(function(x){ var b=fmBase(x[0]); return '전체 '+x[1]+'순위 '+b.n+'('+b.pos[0]+' · 능력 '+b.ca+')'; }).join(', ')+' 지명. 선수단에 합류했습니다.':'유망주 드래프트 — 선수단이 가득 차 지명하지 못했습니다.'); p.dr={sn:0, w:[]}; }
    out.push({coll:'fm_club', id:cid, patch:p}); });
  if(Object.keys(log).length) out.push({coll:'fm_market', id:'main', patch:{log:log}});
  return out; }
/* AI 구단 유망주 성장 (시즌이 넘어갈 때): 감독 구단 선수는 경기 · 훈련으로 크지만 AI 구단 선수는 그럴 기회가 없어, 25세 이하 · 잠재력이 남은 선수를 한 시즌 벤치에서 큰 만큼 올려 준다 */
var FM_AIG=2.2;
function fmAiGrow(W, ps, now){ var sn=W.world.sn; ps.forEach(function(p){ if(p.coll!=='fm_club' || !p.patch.pl) return; var c=W.clubs[p.id]; if(!c || !c.ai || c.virt) return;
    fmSquad(W, p.id, now).forEach(function(pl){ var np=p.patch.pl[pl.id]; if(np===null) return; var a0=(np&&np.a)||pl.d.a, cur=Object.assign({}, pl, {a:a0}), ca=fmCA(cur), gap=pl.pa-(ca-fmEnCa(pl.d)), cap=fmACap(pl.d), age=fmAge(pl, sn+1); if(age>25 || gap<1) return;
      var af=age<=19?1.5:(age<=21?1.25:(age<=23?1:.7)), r=fmRng('aig|'+W.world.seed+'|'+sn+'|'+pl.id), gain=Math.min(gap, af*(Math.min(1,gap/10)+.15)*FM_AIG*(1+0.15*fmFacE(c,'tr'))*(0.7+r()*0.6)*(typeof fmGbAi==='function'?fmGbAi(pl):1))      /* v0.61 훈련장을 올린 AI 구단은 감독 구단과 같은 비율(+15%/단계)로 더 큰다 */, Wt=FM_W[pl.pos[0]], a=a0.map(function(v,i){ return Wt[i]?fmAUp(v, Math.round((v+gain*0.2)*100)/100, cap):v; });
      p.patch.pl[pl.id]=Object.assign(np||{}, {a:a}); }); }); }
(function(){ var _ro=fmRollover; fmRollover=function(W, now){ var ps=_ro.apply(this, arguments); try{ fmAiGrow(W, ps, now); }catch(e){ if(typeof console!=='undefined') console.error(e); } try{ ps=ps.concat(fmRkRun(W, ps, now)); }catch(e2){ if(typeof console!=='undefined') console.error(e2); } return ps; }; })();
/* 아직 지명되지 않은 드래프트 유망주는 경매로 살 수 없다 (구단을 떠난 유망주는 자유계약 선수 — world.js fmFreeBack) */
/* v0.77.1 시즌이 넘어가며 계약이 끝난 아카데미 출신도 명부에 적는다(승격이 명부보다 먼저였던 선수) */
(function(){ var _ro=fmRollover; fmRollover=function(W, now){ var ps=_ro.apply(this, arguments), ids=[]; ps.forEach(function(p){ var pl=p.coll==='fm_club' && p.patch.pl, k; if(pl) for(k in pl) if(pl[k]===null) ids.push(k); }); return ps.concat(fmAcReg(ids)); }; })();
(function(){ if(typeof fmBid!=='function') return; var _bid=fmBid; fmBid=function(W, me, pid){ if(/^r\d/.test(String(pid)) && !fmOwner(W)[pid] && !fmFreeBack(W)[pid]) return {err:'드래프트 유망주는 시즌이 넘어갈 때 드래프트로만 데려올 수 있습니다'}; return _bid.apply(this, arguments); }; })();

/* ══════════ v0.28 주발 · 약한 발 ══════════
   주발: 실존 · 전설 선수는 널리 알려진 주발(왼발잡이 목록 FM_FOOT_L — 없으면 오른발). 재미로 선수는 팀에서 알려 준 대로(FM_FOOT_HP_L 왼발 · FM_FOOT_HP_B 양발 · 그 밖 오른발).
   가상 선수(유스 · 유망주 · AI 보충)는 ID 로 정해진다(왼쪽 수비수 75% · 측면 35% · 그 밖 22% 왼발).
   약한 발 1~5: 양발로 알려진 선수는 목록(FM_FOOT_W), 나머지는 ID 로 2~4 (공격 쪽 자리일수록 높게). 주발은 늘 5.
   v0.28.1 경기 반영(fmFootOn — 팀 케미 · 파트너와 같은 자리에서 선발 11명의 능력치 사본에 더한다, 모든 구단 같은 규칙):
     ① 약한 발: (약한 발 − 3) × FM_FOOT_WK 를 결정력 · 중거리 슛 · 패스 · 크로스 · 퍼스트 터치에 (5 → +0.4, 4 → +0.2, 3 → 0, 2 → −0.2, 1 → −0.4). 골키퍼는 킥에만.
     ② 측면 자리(LB · RB · LW · RW)의 발 방향: 정발(왼쪽 자리의 왼발 · 오른쪽 자리의 오른발)이면 크로스 +0.5.
        반대발 윙어(LW 의 오른발 · RW 의 왼발)는 결정력 · 중거리 슛 +0.3, 크로스 −0.3 (안으로 접고 슛). 반대발 풀백은 크로스 −0.4.
        양발(약한 발 5)은 불이익 없이 좋은 쪽만: 풀백 크로스 +0.5, 윙어 크로스 +0.5 와 결정력 · 중거리 슛 +0.3 */
var FM_FOOT_HP_L=['백용선'], FM_FOOT_HP_B=['홍승현','최진호','정명호','전호집'], FM_FOOT_WK=0.2, FM_FOOT_AT=['fin','lon','pas','cro','fir'];
var FM_FOOT_L=('쿠르투아 에데르송 가브리엘 마갈량이스|알레산드로 바스토니|요슈코 그바르디올|미키 판 더 펜|니코 슐로터베크|윌리안 파초|리산드로 마르티네스|곤살루 이나시우|알레산드로 부온조르노|리바이 콜윌|피에로 인카피에|다비드 한츠코|아이메릭 라포르트|이니고 마르티네스|재러드 브랜스웨이트|스벤 보트만|네이선 아케|카스텔로 뤼케바|루카스 베랄두|프란체스코 아체르비|댄 번|마치다 고키|김주성|권경원|김영권|이기혁'
  + '|누누 멘데스|페데리코 디마르코|알폰소 데이비스|알레한드로 그리말도|테오 에르난데스|마르크 쿠쿠레야|알레한드로 발데|알바로 카레라스|앤드류 로버트슨|밀로시 케르케즈|다비드 라움|라파엘 게헤이루|라얀 아이트누리|페를랑 멘디|막시밀리안 미텔슈테트|안토니 로빈슨|데스티니 우도기|루이스 홀|마일스 루이스스켈리|누노 타바레스|이토 히로키|조렐 하토|루크 쇼|프란 가르시아|타이릭 미첼|뤼카 디뉴|파트리크 도르구|올렉산드르 진첸코|캉탱 메를랭|후안 미란다|니코 오라일리|조르디 알바|벤 칠웰|이태석|이명재|김진수|박민규|최우진|조현택'
  + '|그라니트 자카|에두아르도 카마빙가|아담 워튼|파비안 루이스|아드리앵 라비오|퇸 코프메이너르스|미켈 메리노|안젤로 슈틸러|페르민 로페스|하비 엘리엇|브라이스 멘데스|루카스 파케타|베르나르두 실바|홍현석|이영재'
  + '|마르틴 외데고르|콜 파머|필 포든|파울로 디발라|앙투안 그리즈만|아르다 귈러|니코 파스|샤를 데 케텔라에르|이강인|하메스 로드리게스|라얀 셰르키|마그네스 아클리우슈|이동경|루카 수치치|엔조 르페|이재성'
  + '|미켈 오야르사발|도디 루케바키오|페드루 네투|사비뉴|카림 아데예미|완델손|제르소'
  + '|라민 야말|우스만 뎀벨레|모하메드 살라|부카요 사카|하피냐|마이클 올리세|브라이언 음뵈모|리오넬 메시|재로드 보웬|데얀 쿨루셉스키|모하메드 쿠두스|레로이 자네|아마드 디알로|에스테방 윌리앙|구보 다케후사|노니 마두에케|마테오 폴리타노|리카르도 오르솔리니|프란시스코 콘세이상|안토니|프랑코 마스탄투오노|도안 리츠|무사 디아비|앙헬 디 마리아|리야드 마레즈|해리 윌슨|플로리앙 토뱅|요한 바카요코|아사니|윤도영'
  + '|엘링 홀란|두샨 블라호비치|로멜루 루카쿠|알렉산데르 쇠를로트|파트리크 시크|아르템 도우비크|카이 하베르츠|라스무스 호일룬|엔드릭|오세훈|무고사|말컹'
  + '|파우 토레스|뤼카 에르난데스|카를루스 아우구스투|로이드 켈리|욘 루쿠미|제라르 마르틴|파스칼 스트라위크|캘빈 배시|타리크 무하레모비치|스트라히냐 파블로비치|에반 은디카|나예프 아게르드|모하메드 살리수|크리스티앙 마위사|무사 니아카테|막심 에스테브|알비안 하이다리|다비드 알라바|아르튀르 테아테|디오구 레이트|마리오 에르모소|리카르도 칼라피오리|이안 마트센|마테오 루게리|아드리앵 트뤼페르|훌리오 솔레르|말리크 디우프|막심 더카위퍼|페프 차바리아|비탈리 미콜렌코|호세 가야|카를로스 로메로|앙헬리뇨|마티아스 올리베라|다비데 바르테사기|알렉스 바예|로빈 고젠스|나타니엘 브라운|라미 벤세바이니|다니엘 스벤손|미겔 구티에레스|파쿤도 메디나|니콜라스 탈리아피코|마티외 위돌'
  + '|지오바니 로셀소|일란 케발|발렌틴 바르코|마커스 태버니어|루카스 다쿠냐|루니 바르다지|얀쿠바 민테|니콜라 페페|이시 팔라손|파비우 비에이라|마티아스 소울레|에돈 제그로바|다비드 네레스|구스타브 이삭센|도메니코 베라르디|레나르트 카를|콘스탄티노스 카레차스|이선 은와네리|오마리 허친슨|브라얀 그루다|디에고 모레이라|타일러 디블링|오스카르 보브'
  + '|디에고 마라도나|페렌츠 푸스카시|히바우두|흐리스토 스토이치코프|게오르게 하지|아르연 로번|라이언 긱스|라울|호베르투 카를루스|마르셀루|애슐리 콜|파트리스 에브라|비센테 리자라쥐|존 아르네 리세|조반니 판 브롱크호르스트|에리크 아비달|하석주|이을용|염기훈|고종수|나카무라 슌스케|메수트 외질|다비드 실바|구티|로빈 판 페르시|아드리아누|크리스티안 비에리|다보르 슈케르|위고 산체스|루이 사아|에드가 다비즈|엠마뉘엘 프티|에스테반 캄비아소|월테르 사무엘|조르조 키엘리니|다미앵 더프|플로랑 말루다|라파엘 판 데르 파르트|필리페 루이스|가엘 클리시|얀 페르통언|가레스 베일|루카스 포돌스키').replace('쿠르투아 에데르송 ', '쿠르투아|에데르송|').split('|');
/* 약한 발이 널리 알려진 선수 (그 밖은 ID 로 2~4) */
var FM_FOOT_W={5:'손흥민|우스만 뎀벨레|해리 케인|케빈 더 브라위너|네이마르|이반 페리시치|라얀 셰르키|호나우두|지네딘 지단|펠레|요한 크루이프|조지 베스트|파벨 네드베드|박지성|다비드 비야|안드레아스 브레메|베슬리 스네이더르|브라힘 디아스|에딘 제코|흐비차 크바라츠헬리아|페드로',
  4:'리오넬 메시|킬리안 음바페|크리스티아누 호날두|주드 벨링엄|비니시우스 주니오르|루카 모드리치|호나우지뉴|에덴 아자르|티에리 앙리|플로리안 비르츠|자말 무시알라|페드리|라민 야말|로드리|부카요 사카|콜 파머|안드레스 이니에스타|차비 에르난데스|데이비드 베컴|카카|이강인',
  3:'엘링 홀란|모하메드 살라|디에고 마라도나|라이언 긱스|메수트 외질|앙헬 디 마리아|리야드 마레즈', 2:'아르연 로번|호베르투 카를루스|페렌츠 푸스카시|히바우두'};
var FM_FOOT_M=null;
function fmFootMap(){ if(FM_FOOT_M) return FM_FOOT_M; var m={L:{}, W:{}}; FM_FOOT_L.forEach(function(n){ m.L[n]=1; }); for(var k in FM_FOOT_W) FM_FOOT_W[k].split('|').forEach(function(n){ m.W[n]=+k; }); return FM_FOOT_M=m; }
/* {f:'L'|'R', l:왼발 1~5, r:오른발 1~5, wk:약한 발} */
function fmFoot(id){ var b=fmBase(id); if(!b) return null; var m=fmFootMap(), real=!!(b.real || b.lg), pos=b.pos[0], h=fmHash('foot|'+id)%100, h2=fmHash('weak|'+id)%100, f, wk;
  if(b.hp){ f=FM_FOOT_HP_L.indexOf(b.n)>=0?'L':'R'; if(FM_FOOT_HP_B.indexOf(b.n)>=0) return {f:f, wk:5, l:5, r:5, both:1}; }
  else if(real) f=m.L[b.n]?'L':'R'; else f=h<(pos==='LB'?75:((pos==='LW'||pos==='RW')?35:22))?'L':'R';
  if(real && m.W[b.n]) wk=m.W[b.n]; else { var att=['AM','LW','RW','ST','CM'].indexOf(pos)>=0, gk=pos==='GK'; wk=gk?(h2<50?2:(h2<90?3:4)):(att?(h2<18?2:(h2<68?3:4)):(h2<35?2:(h2<85?3:4))); }
  return {f:f, wk:wk, l:f==='L'?5:wk, r:f==='R'?5:wk}; }
/* 그 자리에 섰을 때 경기에서 더해지는 능력치 {add:{능력치:증감}, side:'nat' 정발 | 'inv' 반대발 | 'both' 양발 | ''} */
function fmFootFx(id, slot){ var F=fmFoot(id), add={}, side='', put=function(k, v){ if(v) add[k]=Math.round(((add[k]||0)+v)*100)/100; }; if(!F) return null;
  var w=(F.wk-3)*FM_FOOT_WK; if(slot==='GK') put('kic', w); else FM_FOOT_AT.forEach(function(k){ put(k, w); });
  var wide=slot==='LB'||slot==='RB'||slot==='LW'||slot==='RW', wing=slot==='LW'||slot==='RW';
  if(wide){ var nat=(slot.charAt(0)==='L')===(F.f==='L'); side=F.wk>=5?'both':(nat?'nat':'inv');
    if(side==='both'){ put('cro', .5); if(wing){ put('fin', .3); put('lon', .3); } }
    else if(nat) put('cro', .5);
    else if(wing){ put('fin', .3); put('lon', .3); put('cro', -.3); }
    else put('cro', -.4); }
  for(var k in add) if(!add[k]) delete add[k];
  return {f:F.f, wk:F.wk, side:side, add:add}; }
/* 경기용 선발 목록(엔진 fmSide 의 on)에 얹는다 — 능력치 사본에 더하고 x.foot 에 내역 */
function fmFootOn(on){ var n=0; on.forEach(function(x){ if(!x || x.foot) return; var fx=fmFootFx(x.id, x.pos); if(!fx) return; x.foot=fx; var ks=Object.keys(fx.add); if(!ks.length) return;
    var a=x.p.a.slice(), cap=fmACap(x.p.d); ks.forEach(function(k){ var i=FM_AI[k], v=Math.round((a[i]+fx.add[k])*100)/100; a[i]=fx.add[k]>0?fmAUp(a[i], v, cap):Math.max(1, v); }); x.p=Object.assign({}, x.p, {a:a}); x.p.ca=fmCA(x.p); n++; }); return n; }

/* ══════════ v0.29 키 · 몸무게 ══════════
   키: 널리 알려진 선수 362명은 목록(FM_BODY — 키/몸무게, 공개 프로필 기준 · 몸무게는 대략), 재미로 선수는 팀원 관리의 키 · 몸무게(world.hp[id].cm · kg), 나머지는 3D 모습에 쓰는 키 단계(fmHt 1~5: 작은 ~ 큰)에서 선수마다 정해진 값(164~198cm).
   몸무게: 목록에 없으면 키에 맞춘 기준 체중((키 − 100) × 0.94)에 자리 · 특성(피지컬 +, 스피드 · 드리블 −)과 선수마다 정해진 ±3kg.
   경기 반영(fmBodyOn — 선발 11명, 주발 · 케미와 같은 자리, 모든 구단 같은 규칙):
     ① 키: (키 − 182) ÷ 6 (−2.5 ~ +2.5) 을 헤더 × 0.2 · 점프 × 0.12 로 더하고 민첩에서 × 0.12 뺀다 (키가 크면 공중전 ↑ 민첩 ↓, 작으면 반대). 골키퍼는 헤더 대신 공중볼 처리.
     ② 체격: (BMI − 23.3) ÷ 1.2 (−2 ~ +2) 을 몸싸움(힘) × 0.2 로 더하고 가속에서 × 0.06 뺀다 (다부지면 몸싸움 ↑ 가속 ↓) */
var FM_BODY=(function(){ var m={}; ('쿠르투아:200/96|안드리 루닌:191/80|알리송:193/91|돈나룸마:196/90|오블락:188/87|마이크 메냥:191/89|에데르송:188/86|테어 슈테겐:187/85|다비드 라야:183/80|에밀리아노 마르티네스:195/88|디오구 코스타:186/82|우나이 시몬:190/88|그레고어 코벨:194/88|조르지 마마르다슈빌리:197/90|조던 픽포드:185/77|얀 조머:183/79|굴리엘모 비카리오:194/83|야신 부누:192/78|마누엘 노이어:193/93|닉 포프:198/76|안드레 오나나:190/93|케일러 나바스:185/80|조현우:189/75|김승규:187/84|송범근:194/88|반 다이크:195/92|윌리엄 살리바:192/92|후벵 디아스:187/82|가브리엘 마갈량이스:190/78|알레산드로 바스토니:190/75|요슈코 그바르디올:185/80|안토니오 뤼디거:190/85|마르키뉴스:183/75|이브라히마 코나테:194/95|크리스티안 로메로:185/79|브레메르:188/80|김민재:190/88|파우 쿠바르시:184/75|에데르 밀리탕:186/78|미키 판 더 펜:193/81|다요 우파메카노:186/90|요나탄 타:195/94|니코 슐로터베크:191/86|로날드 아라우호:188/79|리산드로 마르티네스:175/77|존 스톤스:188/70|마크 게히:182/82|마누엘 아칸지:188/91|마테이스 더 리흐트:189/89|해리 매과이어:194/100|스테판 더 프레이:189/78|아이메릭 라포르트:191/86|니콜라스 오타멘디:183/81|댄 번:201/87|김영권:186/83|권경원:188/83|홍정호:187/77|이한범:190/84|김주성:186/76|누누 멘데스:180/70|페데리코 디마르코:175/75|알폰소 데이비스:183/75|알레한드로 그리말도:171/69|테오 에르난데스:184/81|마르크 쿠쿠레야:172/66|알레한드로 발데:175/69|앤드류 로버트슨:178/64|루크 쇼:181/75|조르디 알바:170/68|김진수:177/67|설영우:180/72|이태석:174/65|아슈라프 하키미:181/73|트렌트 알렉산더아놀드:180/69|쥘 쿤데:180/75|율리엔 팀버르:179/79|리스 제임스:180/82|페드로 포로:173/71|제레미 프림퐁:171/63|덴젤 둠프리스:188/80|다니 카르바할:173/73|벤 화이트:186/78|카일 워커:183/83|키어런 트리피어:178/71|김문환:173/64|김태환:177/72|로드리:191/82|데클란 라이스:188/80|조슈아 키미히:177/75|모이세스 카이세도:178/73|브루노 기마랑이스:182/74|주앙 네베스:174/66|마르틴 수비멘디:181/74|라이언 흐라번베르흐:190/83|산드로 토날리:181/79|오렐리앵 추아메니:188/81|하칸 찰하놀루:178/76|에두아르도 카마빙가:182/68|그라니트 자카:186/82|카세미루:185/84|토마스 파티:185/77|엔도 와타루:178/76|조르지뉴:180/65|박용우:186/80|백승호:182/72|페드리:174/60|주드 벨링엄:186/75|비티냐:172/64|페데리코 발베르데:182/78|니콜로 바렐라:172/68|알렉시스 맥알리스터:176/72|프렝키 더 용:181/74|도미니크 소보슬라이:186/74|스콧 맥토미니:191/88|엔소 페르난데스:178/76|케빈 더 브라위너:181/70|베르나르두 실바:173/64|일카이 귄도안:180/80|마테오 코바치치:176/78|은골로 캉테:168/70|가비:173/70|레온 고레츠카:189/82|아드리앵 라비오:188/71|황인범:177/70|기성용:189/75|이재성:180/70|홍현석:177/67|자말 무시알라:184/72|플로리안 비르츠:177/71|마르틴 외데고르:178/68|브루누 페르난데스:179/69|콜 파머:185/71|필 포든:171/70|다니 올모:179/70|파울로 디발라:177/75|앙투안 그리즈만:176/73|이강인:173/68|토마스 뮐러:185/76|하메스 로드리게스:180/75|이스코:176/79|제임스 매디슨:175/73|이승우:173/63|이청용:180/69|비니시우스 주니오르:176/73|흐비차 크바라츠헬리아:183/76|하파엘 레앙:188/81|니코 윌리엄스:181/67|루이스 디아스:180/65|코디 각포:193/76|손흥민:183/78|크리스천 풀리식:177/73|가브리엘 마르티넬리:178/75|마커스 래시포드:185/70|잭 그릴리쉬:180/76|네이마르:175/68|세르주 그나브리:176/77|제이든 산초:180/76|사디오 마네:174/69|황희찬:177/77|미토마 가오루:178/73|이반 페리시치:186/80|라힘 스털링:170/69|라민 야말:180/72|우스만 뎀벨레:178/67|모하메드 살라:175/71|부카요 사카:178/72|하피냐:176/68|마이클 올리세:184/72|호드리구:174/64|리오넬 메시:170/72|재로드 보웬:175/70|데얀 쿨루셉스키:186/75|레로이 자네:183/75|구보 다케후사:173/67|앙헬 디 마리아:180/75|리야드 마레즈:179/67|엄원상:171/63|킬리안 음바페:178/75|엘링 홀란:195/88|해리 케인:188/86|라우타로 마르티네스:174/72|알렉산데르 이사크:192/77|훌리안 알바레스:170/71|빅터 오시멘:185/78|빅토르 요케레스:187/90|로베르트 레반도프스키:185/81|마르쿠스 튀람:192/90|올리 왓킨스:180/70|카이 하베르츠:193/82|벤야민 셰슈코:195/86|두샨 블라호비치:190/88|로멜루 루카쿠:191/94|알렉산데르 쇠를로트:195/90|다르윈 누녜스:187/81|크리스티아누 호날두:187/85|카림 벤제마:185/81|알바로 모라타:190/84|루이스 수아레스:182/86|에딘 제코:193/80|피에르에메리크 오바메양:187/80|니클라스 퓔크루크:189/83|크리스 우드:191/81|바우트 베호르스트:197/84|조규성:188/82|오현규:186/83|주민규:183/82|오세훈:193/85|무고사:189/80|펠레:173/70|디에고 마라도나:165/70|호나우두:183/82|요한 크루이프:178/71|호나우지뉴:182/80|티에리 앙리:188/83|마르코 판 바스턴:188/80|에우제비우:175/73|게르트 뮐러:176/77|호마리우:167/70|조지 베스트:175/65|로베르토 바조:174/73|루이스 피구:180/75|데니스 베르캄프:188/78|라울:180/68|에덴 아자르:175/74|가브리엘 바티스투타:185/73|안드리 셰브첸코:183/72|사무엘 에투:180/75|아르연 로번:180/80|알레산드로 델 피에로:173/73|프란체스코 토티:180/82|뤼트 판 니스텔로이:188/80|앨런 시어러:183/76|디디에 드로그바:188/91|다비드 비야:175/69|프랑크 리베리:170/72|웨인 루니:176/83|라이언 긱스:179/68|차범근:179/78|에리크 칸토나:188/88|마이클 오언:173/70|페르난도 토레스:186/78|미로슬라프 클로제:184/84|안정환:177/71|황선홍:183/79|이동국:187/83|박주영:182/75|설기현:184/78|이천수:172/62|지네딘 지단:185/80|미셸 플라티니:179/72|차비 에르난데스:170/68|안드레스 이니에스타:171/68|카카:186/82|로타어 마테우스:174/72|안드레아 피를로:177/68|스티븐 제라드:183/83|토니 크로스:183/76|파벨 네드베드:177/70|파트리크 비에이라:193/83|폴 스콜스:168/70|프랭크 램파드:184/88|세르히오 부스케츠:189/76|사비 알론소:183/80|클라렌스 세도르프:176/76|로이 킨:178/81|클로드 마켈렐레:170/66|야야 투레:188/90|바스티안 슈바인슈타이거:183/79|미하엘 발라크:189/80|데이비드 베컴:183/75|에드가 다비즈:169/68|박지성:178/73|유상철:184/78|구자철:182/73|프란츠 베켄바워:181/75|파올로 말디니:186/85|프랑코 바레시:176/70|알레산드로 네스타:187/79|파비오 칸나바로:176/75|카를레스 푸욜:178/78|필립 람:170/66|호베르투 카를루스:168/70|카푸:176/75|하비에르 사네티:178/75|리오 퍼디난드:189/87|네마냐 비디치:190/84|존 테리:187/90|릴리앙 튀랑:182/80|마르셀 드사이:185/85|뱅상 콤파니:190/85|마르셀루:174/75|애슐리 콜:176/66|솔 캠벨:188/91|파트리스 에브라:174/75|홍명보:181/73|이영표:176/66|송종국:175/71|레프 야신:189/82|잔루이지 부폰:192/92|올리버 칸:188/91|이케르 카시야스:182/84|피터 슈마이켈:191/96|에드윈 판 데르 사르:197/89|페트르 체흐:196/90|이운재:182/90|알프레도 디 스테파노:178/75|페렌츠 푸스카시:172/75|가린샤:169/72|지쿠:172/73|즐라탄 이브라히모비치:195/95|히바우두:186/75|루드 굴리트:191/88|흐리스토 스토이치코프:178/73|세르히오 아구에로:173/70|로빈 판 페르시:186/71|다비드 트레제게:190/80|크리스티안 비에리:185/82|아드리아누:189/86|카를로스 테베스:171/71|디에고 포를란:179/75|후안 로만 리켈메:182/75|메수트 외질:180/76|다비드 실바:170/67|세스크 파브레가스:179/74|세르히오 라모스:184/82|헤라르드 피케:194/85|조르조 키엘리니:187/85|레오나르도 보누치:190/85|야프 스탐:191/90|페페:188/81|라파엘 바란:191/81|마츠 후멜스:191/94|루카 모드리치:172/66|차두리:181/79|김남일:182/76|김병지:184/77|베슬리 스네이더르:170/67|하비에르 마스체라노:174/73|디미타르 베르바토프:189/79|니콜라 아넬카:185/77|곤살로 이과인:186/89|다니엘 알베스:172/70|바카리 사냐:176/72|디에고 고딘:187/78|제롬 보아텡:192/90|윌리엄 갈라스:181/72|얀 페르통언:189/86|필리페 루이스:182/73|가엘 클리시:176/72|페르난지뉴:179/67|후안 세바스티안 베론:186/80|아르투로 비달:180/75|클라우디오 마르키시오:179/76|미켈 아르테타:175/64|가레스 베일:185/82|헤수스 나바스:172/60|페드로:167/65|호비뉴:172/60|파울레타:180/76|루카스 포돌스키:182/83|알렉시스 산체스:169/62|이근호:176/73|염기훈:182/80').split('|').forEach(function(x){ var k=x.split(':'), v=k[1].split('/'); m[k[0]]=[+v[0], +v[1]]; }); return m; })();
var FM_BODY_CM=[[164,171],[172,177],[178,183],[184,189],[190,198]];
/* {cm, kg, bmi} */
function fmBody(id){ var b=fmBase(id); if(!b) return null; var k=FM_BODY[b.n], cm, kg; if(b.hp && b.cm){ cm=b.cm; kg=b.kg||Math.round((cm-100)*0.94); }      /* 재미로 선수: 팀원 관리에 적힌 키 · 몸무게 */
  else if(k && (b.real || b.lg)){ cm=k[0]; kg=k[1]; }
  else { var c=fmHt({id:id, pos:b.pos}), R=FM_BODY_CM[c-1], h=fmHash('cm|'+id)%1000/1000, pos=b.pos[0], tr=b.tr||[]; cm=Math.round(R[0]+h*(R[1]-R[0])); if(pos==='GK' && cm<185) cm=185+fmHash('gk|'+id)%6;
    var adj=(pos==='CB'||pos==='ST'||pos==='GK'||pos==='DM'?2:((pos==='LW'||pos==='RW'||pos==='AM')?-2:0))+(tr.indexOf('str')>=0?4:0)+(tr.indexOf('aer')>=0?1:0)-(tr.indexOf('spd')>=0?2:0)-(tr.indexOf('dri')>=0?1:0)+(fmHash('kg|'+id)%7-3); kg=Math.max(60, Math.round((cm-100)*0.94+adj)); }
  return {cm:cm, kg:kg, bmi:Math.round(kg/(cm*cm/10000)*10)/10}; }
function fmBodyFx(id, slot){ var B=fmBody(id), add={}, put=function(k, v){ v=Math.round(v*100)/100; if(Math.abs(v)>=0.05) add[k]=v; }; if(!B) return null;      /* 0.05 보다 작은 것은 버린다 */
  var dh=fmClamp((B.cm-182)/6, -2.5, 2.5), bk=fmClamp((B.bmi-23.3)/1.2, -2, 2);
  put(slot==='GK'?'aer':'hea', dh*0.2); put('jum', dh*0.12); put('agi', -dh*0.12); put('str', bk*0.2); put('acc', -bk*0.06);
  return {cm:B.cm, kg:B.kg, add:add}; }
function fmBodyOn(on){ var n=0; on.forEach(function(x){ if(!x || x.body) return; var fx=fmBodyFx(x.id, x.pos); if(!fx) return; x.body=fx; var ks=Object.keys(fx.add); if(!ks.length) return;
    var a=x.p.a.slice(), cap=fmACap(x.p.d); ks.forEach(function(k){ var i=FM_AI[k], v=Math.round((a[i]+fx.add[k])*100)/100; a[i]=fx.add[k]>0?fmAUp(a[i], v, cap):Math.max(1, v); }); x.p=Object.assign({}, x.p, {a:a}); x.p.ca=fmCA(x.p); n++; }); return n; }

/* ══════════ v0.35 파산: 급여를 줄 돈이 없으면 ══════════
   전에는 예산이 마이너스로 내려갈 뿐 아무 일도 없었다(이자 없는 외상).
   · 미리 알림: 공식 경기 뒤 예산이 「한 경기 급여 × FM_BK_WARN(3)」보다 적으면 받은편지함에 경고(3일에 한 번) — 구단 현황에도 표시.
   · 파산: 공식 경기 급여를 내고 예산이 마이너스가 되면, 가치가 가장 높은 선수부터 예산이 0 이상이 될 때까지 강제 판매한다.
     가치의 FM_BK_RATE(80%)만 받고(급매), 선수는 자유계약으로 이적시장에 나온다. 임대 온 선수 · 임대 보낸 선수는 빼고, 선수단이 FM_SQ_MIN 명 이하로는 내려가지 않는다.
   · 그 구단은 같은 시즌에 그 선수를 다시 데려올 수 없다(입찰 · 구해요 · 바이아웃 · 임대 · 트레이드). club.fsb[선수 ID] = 시즌 */
var FM_BK_WARN=3, FM_BK_RATE=0.8, FM_BK_GAP=3*86400000;
function fmBkBan(W, me, pid){ var c=W.clubs[me], b=c&&c.fsb; return !!(b && b[pid] && b[pid]===W.world.sn); }
function fmBkWage(W, cid, now){ var c=W.clubs[cid], s=0; fmSquad(W,cid,now).forEach(function(p){ s+=(p.w||0); }); return fmR1(s+(typeof fmStaffWage==='function'?fmStaffWage(c):0)); }      /* 한 경기에 나가는 급여(대략) */
function fmBkState(W, cid, now){ var c=W.clubs[cid]; if(!c || c.ai) return null; var b=fmBudget(c), w=fmBkWage(W,cid,now); return {bud:b, wage:w, left:w>0?Math.floor(Math.max(0,b)/w):99, warn:b<w*FM_BK_WARN, broke:b<0, wx:(typeof fmWxAmt==='function')?fmWxAmt(c):0}; }      /* wx: 급여 예산으로 옮겨 둔 돈(마이너스가 되면 먼저 되돌려 쓴다) */
(function(){ var _af=fmAfter; fmAfter=function(W, cid, si, sum, kind, fid, now){ var patch=_af.apply(this, arguments), c=W.clubs[cid]; if(!patch || !c || c.ai || kind==='F') return patch;
    var k, add=0, wk='w|'+kind+'|'+W.world.sn+'|'+fid, wage=-(patch.led&&patch.led[wk]||0); for(k in (patch.led||{})) add+=(+patch.led[k]||0); var bud=fmR1(fmBudget(c)+add);
    var wxL=(typeof fmWxAmt==='function')?fmWxAmt(c):0;      /* v0.40 급여 예산으로 옮겨 둔 돈: 마이너스가 되면 강제 판매보다 먼저 필요한 만큼(단위로 올림) 자동으로 되돌린다 */
    if(bud<0 && wxL>0){ var wu=+FMR.wx_u||10, back=Math.min(wxL, fmR1(Math.ceil(-bud/wu-1e-9)*wu)), cap1=fmWxCapOf(wxL), cap2=fmWxCapOf(fmR1(wxL-back)); patch.wx={amt:fmR1(wxL-back), t:now}; patch.led['wx|'+now+'|bk']=back; bud=fmR1(bud+back); wxL=fmR1(wxL-back);
      patch.inbox=Object.assign(patch.inbox||{}, fm12Msg(now+7, 'squad', '급여를 낼 이적 예산이 모자라 급여 예산으로 옮겨 둔 돈에서 '+fmMoney(back)+'을 자동으로 되돌렸습니다. 급여 상한이 '+fmPay(fmR2(cap1-cap2))+' 내려갑니다'+(wxL>0?' (급여 예산에 남은 돈 '+fmMoney(wxL)+')':'')+'.', 'wxb'+W.world.sn+fid)); }
    if(bud<0){ var sq=fmSquad(W,cid,now).filter(function(p){ return !p.d.loan && !p.d.lo; }).sort(function(a,b){ return fmValue(b)-fmValue(a); }), n=fmSquad(W,cid,now).length, sold=[], ban={}, i;
      for(i=0;i<sq.length && bud<0 && n>FM_SQ_MIN;i++){ var p=sq[i], amt=Math.max(.5, Math.floor(fmValue(p)*FM_BK_RATE*2)/2); patch.pl=patch.pl||{}; patch.pl[p.id]=null; patch.led['fs|'+W.world.sn+'|'+fid+'|'+p.id]=amt; if(typeof fmHxPut==='function') fmHxPut(patch, fmHxKey('fs',now,p.id), now, 'fs', p.id, '', amt, W.world.sn); ban[p.id]=W.world.sn; bud=fmR1(bud+amt); n--; sold.push(p.n+' ('+fmMoney(amt)+')'); }
      if(sold.length){ patch.fsb=ban; patch.xi=(c.xi||[]).map(function(id){ return ban[id]?null:id; }); patch.bn=(c.bn||[]).filter(function(id){ return !ban[id]; });
        patch.inbox=Object.assign(patch.inbox||{}, fm12Msg(now+8, 'squad', '파산 — 급여를 줄 돈이 없어 가장 비싼 선수부터 강제 판매됐습니다: '+sold.join(', ')+'. 가치의 '+Math.round(FM_BK_RATE*100)+'%만 받았고, 선수는 자유계약으로 이적시장에 나왔습니다. 이번 시즌에는 이 선수를 다시 영입할 수 없습니다.'+(bud<0?' 아직 예산이 마이너스입니다 — 선수단이 '+FM_SQ_MIN+'명이라 더 팔 수 없습니다.':''), 'bk'+W.world.sn+fid)); }
      else patch.inbox=Object.assign(patch.inbox||{}, fm12Msg(now+8, 'squad', '예산이 마이너스입니다 — 선수단이 '+FM_SQ_MIN+'명이라 강제 판매할 선수가 없습니다. 영입 · 계약금 · 시설에 돈을 쓸 수 없습니다.', 'bk'+W.world.sn+fid)); }
    else if(wage>0 && bud<wage*FM_BK_WARN && !(now-(+c.bkw||0)<FM_BK_GAP)){ patch.bkw=now; patch.inbox=Object.assign(patch.inbox||{}, fm12Msg(now+8, 'squad', '재정 경고 — 예산 '+fmMoney(bud)+', 한 경기 급여 '+fmMoney(wage)+'. 지금대로면 약 '+Math.max(0,Math.floor(bud/wage))+'경기 뒤 급여를 줄 수 없습니다. 예산이 마이너스가 되면 가장 비싼 선수부터 가치의 '+Math.round(FM_BK_RATE*100)+'%에 강제 판매되고, 그 선수는 이번 시즌에 다시 영입할 수 없습니다. 선수를 팔거나 급여를 줄이세요.'+(wxL>0?' 급여 예산으로 옮겨 둔 '+fmMoney(wxL)+'은 마이너스가 되면 먼저 자동으로 되돌려 씁니다.':''), 'bkw'+W.world.sn+fid)); }
    return patch; };
  var _wg=fmWageGate; fmWageGate=function(W, me, pid, now){ if(fmBkBan(W, me, pid)) return fmBase(pid).n+' 선수는 이번 시즌에 파산으로 강제 판매된 선수라 다시 영입할 수 없습니다 (다음 시즌부터 가능)'; return _wg.apply(this, arguments); };
  var _tc=fmTradeCheck; fmTradeCheck=function(W, t, now){ var e=_tc.apply(this, arguments); if(e) return e; if((t.get||[]).some(function(id){ return fmBkBan(W, t.from, id); }) || (t.give||[]).some(function(id){ return fmBkBan(W, t.to, id); })) return '이번 시즌에 파산으로 강제 판매된 선수는 그 구단이 다시 데려올 수 없습니다'; return e; };
})();

/* ───────── v0.51 FM 계약 · 에이전트 · 훈련 ─────────
   FM 의 계약 화면처럼 급여 · 계약금 말고도 「보너스」 · 「부대 조항」 · 「에이전트 수수료」를 주고받는다. 훈련은 「특정 능력치」 · 「역할」에 집중할 수 있다.
   난이도를 올리지 않는 것이 원칙이다 — 새 항목은 모두 고를 수 있는 것이고, 안 쓰면 예전과 똑같다.
   · 보너스(출장 수당 · 득점 · 무실점 · 올해의 팀 · 우승)는 선수가 「기대하는 만큼」 급여 요구를 낮춘다(최대 15%). 보너스는 급여 상한에 들지 않는다 — 상한에 걸린 구단이 숨을 쉴 틈.
     기대값은 선수 자신의 기록(출전 비율 · 득점률)과 팀 기록(무실점 비율 · 순위)으로 잡는다 — 그만큼 실제로 나갈 돈과 비슷하다.
   · 부대 조항: 매년 급여 인상(시작 급여가 낮아지고 시즌마다 오른다) · 출전 시 자동 연장(노장이 반긴다) · 구단 옵션(구단이 원하면 1년 연장, 선수는 조금 싫어한다).
   · 에이전트: 실제 선수마다 가상의 에이전트가 정해져 있다(실존 인물 아님). 재계약 때 수수료를 바라고(이적 때는 작게), 성향에 따라 「바라는 조건」이 있다 — 맞춰 주면 급여 요구 −3%.
     구단과 에이전트 사이의 관계가 쌓인다(계약 성사 +, 결렬 −). 관계가 좋으면 그 에이전트의 다른 선수와도 협상이 쉬워진다.
   · 훈련: 개인 훈련 초점에 특정 능력치 · 역할을 고를 수 있고, 선수단 훈련 현황 · 최근 능력치 변화(▲▼) · 훈련 반응(정보)을 본다. */

/* ── 에이전트 (모두 지어낸 이름 · 실존 인물 아님) ── [이름, 성향] — 앞의 몇 명은 스타 선수를 많이 맡는 큰손 */
var FM_AG_TY={gr:['탐욕형','수수료를 많이 바랍니다. 바라는 만큼 주면 협상이 부드러워집니다',4], ca:['커리어형','돈보다 선수의 지위 · 출전 · 우승을 먼저 챙깁니다',2], ea:['원만형','무리한 요구가 적고 말이 잘 통합니다',1.5], ha:['강경형','정한 조건 하나는 끝까지 챙깁니다',3]};
var FM_AGS_KR=[['한도윤','gr'],['서재겸','ha'],['남궁태호','ca'],['윤시헌','ca'],['백하람','ea'],['표지운','ca'],['도경모','ea'],['주이안','ha'],['성한결','ea'],['기선우','ca'],['마준혁','gr'],['여태린','ea']];
var FM_AGS_IN=[['레오 카스텔라니','gr'],['마티아스 볼크하르트','ha'],['라파엘 모렌타','gr'],['세바스티앙 뒤프렌','ea'],['오스카 렌달','ca'],['다리오 페렌티','ha'],['토비아스 렌호프','ea'],['에밀 소른달','ca'],['휴고 마르상','ea'],['알레산드로 크레미','ha'],['페드루 알바랑','ca'],['브루누 칸타르','ea'],['요나스 헬베크','ca'],['크리스티안 다르보','gr'],['루벤 아스케르','ea'],['사무엘 크로프트','ca'],['해리슨 웨일','ha'],['피터 반 드렐','ea'],['마르크 하일리거','ca'],['엔조 로마넬리','gr'],['가브리엘 소테로','ea'],['다니엘 오크런','ca'],['케네스 마로','ea'],['루이스 바르세나','ha'],['야코프 슈텐','ca'],['다카미 료스케','ea']];
var FM_AG_BIG={KR:3, IN:6}, FM_AG_STAR=88;      /* 큰손 에이전트 수 · 이 능력(기본) 이상 선수는 큰손이 맡는다 */
var FM_AGS={}; FM_AGS_KR.forEach(function(x,i){ FM_AGS['k'+i]={id:'k'+i, n:x[0], ty:x[1]}; }); FM_AGS_IN.forEach(function(x,i){ FM_AGS['i'+i]={id:'i'+i, n:x[0], ty:x[1]}; });
/* 이 선수의 에이전트 (없으면 null — 재미로 팀원 · 유스 · 드래프트 유망주 · 가상 선수는 가족이 대리한다) */
function fmAgentOf(pid){ var s=String(pid||''); if(s.charAt(0)!=='p') return null; var b=FM_BASE[s]; if(!b || b.hp) return null;
  var kr=b.nat==='KR', pool=kr?FM_AGS_KR:FM_AGS_IN, big=kr?FM_AG_BIG.KR:FM_AG_BIG.IN, h=fmHash('ag|'+s), i=(+b.ca||0)>=FM_AG_STAR?h%big:h%pool.length; return FM_AGS[(kr?'k':'i')+i]||null; }
function fmAgRel(c, ag){ return ag?fmClamp(Math.round(+((c&&c.agr&&c.agr[ag.id])||0)), -100, 100):0; }
function fmAgRelNm(v){ return v>=40?'아주 좋음':(v>=15?'좋음':(v<=-40?'아주 나쁨':(v<=-15?'나쁨':'보통'))); }
/* 관계가 협상에 주는 영향: 처음 부르는 금액(pad) · 인내심 · 첫 분위기 */
function fmAgRelFx(v){ return v>=40?{pad:-.02, pat:1, mood:6}:(v>=15?{pad:-.01, pat:0, mood:3}:(v<=-40?{pad:.02, pat:-1, mood:-6}:(v<=-15?{pad:.01, pat:0, mood:-3}:{pad:0, pat:0, mood:0}))); }
/* 관계 패치 조각: {agr:{id:새 값}} */
function fmAgRelPatch(c, ag, dv){ if(!ag || !dv) return null; var o={}; o[ag.id]=fmClamp(fmAgRel(c, ag)+Math.round(dv), -100, 100); return o; }
/* 재계약 수수료(바라는 만큼) · 이적 수수료 — 비슷한 능력 선수의 경기당 급여 몇 경기분 */
var FM_AGF_TR=1.5, FM_AF_PEN=.04;      /* 이적 때 수수료(경기분) · 바라는 수수료를 하나도 안 주면 급여 요구 +4% (덜 준 만큼 비례) */
function fmAgUnit(p){ return fmR2(Math.max(.01, fmWage(p))); }
function fmAgFee(p){ var ag=fmAgentOf(p.id); return ag?fmR1(Math.max(.1, fmAgUnit(p)*FM_AG_TY[ag.ty][2])):0; }
function fmAgTrFee(p){ return (FM_AGF_TR>0 && fmAgentOf(p.id))?fmR1(Math.max(.1, fmAgUnit(p)*FM_AGF_TR)):0; }

/* ── 보너스 ── [출장 수당(경기마다) · 득점(골마다) · 무실점(경기마다, 골키퍼 · 수비수가 60분 이상) · 올해의 팀(시즌 베스트 XI) · 우승(리그 우승)] */
var FM_BO_K=['ap','g','cs','xi','ti'], FM_BO_KR={ap:'출장 수당', g:'득점 보너스', cs:'무실점 보너스', xi:'올해의 팀 보너스', ti:'우승 보너스'};
var FM_BO_TIP={ap:'공식 경기에 나설 때마다', g:'공식 경기 골마다', cs:'골키퍼 · 수비수가 60분 이상 뛴 무실점 공식 경기마다', xi:'시즌 시상식의 올해의 팀(11명)에 뽑히면 (시즌 끝)', ti:'리그 우승하면 (시즌 끝)'};
var FM_BO_LV={ap:[0,.05,.1,.2], g:[0,.1,.2,.4], cs:[0,.1,.2,.3], xi:[0,2,4,8], ti:[0,3,6,10]}, FM_BO_LVN=['없음','작게','보통','크게'];      /* 비슷한 능력 선수 경기당 급여의 몇 배 */
var FM_BO_MAX=.15, FM_BO_CSPOS={GK:1, CB:1, LB:1, RB:1}, FM_SR_SH={core:.75, key:.67, rot:.4, back:.2, yth:.25}, FM_BO_PG={ST:.45, LW:.25, RW:.25, AM:.25, CM:.1, DM:.05, LB:.04, RB:.04, CB:.04, GK:0};
function fmBoAmt(k, lv, unit){ var v=(FM_BO_LV[k]||[0])[lv]*unit; return (k==='xi'||k==='ti')?fmR1(v):fmR2(v); }
function fmBoOk(k, pos){ return k==='cs'?!!FM_BO_CSPOS[pos]:(k==='g'?pos!=='GK':true); }
function fmBoSnN(W){ return 2*Math.max(1, fmLg(W).length-1)+8; }      /* 한 시즌 공식 경기 수(대략) — 시즌 끝 보너스를 경기당 가치로 나눌 때 */
/* 이번 시즌 팀 기록: 공식 경기 수 · 무실점 · 리그 순위(1부터, 5경기 미만이면 0) */
function fmTeamSn(W, cid){ var rr=(W.res&&W.res.r)||{}, n=0, cs=0, ln=0, f, x; for(f in rr){ x=rr[f]; if(!x || !/^[LCE]/.test(f) || (x.h!==cid && x.a!==cid)) continue; n++; if((x.h===cid?x.ag:x.hg)===0) cs++; if(f.charAt(0)==='L') ln++; }
  var rk=0; if(ln>=5){ try{ var T=fmTable(W, fmLi(W,cid)); for(var i=0;i<T.length;i++) if(T[i].cid===cid){ rk=i+1; break; } }catch(e){ rk=0; } } return {n:n, cs:cs, rk:rk}; }
/* 선수가 보는 보너스 가치(경기당, 억) */
function fmBoEq(W, cid, p, t, sr){ var o={ap:0, g:0, cs:0, xi:0, ti:0, sum:0}, any=false; FM_BO_K.forEach(function(k){ if(+t[k]>0) any=true; }); if(!any) return o;
  var TS=fmTeamSn(W, cid), st=p.d&&p.d.st||{}, car=p.d&&p.d.car||{}, sh=FM_SR_SH[sr]||.5, pos=p.pos[0], SN=fmBoSnN(W);
  if(TS.n>=5) sh=Math.max(sh, Math.min(1, (+st.ap||0)/TS.n));
  var AP=(+st.ap||0)+(+car.ap||0), G=(+st.g||0)+(+car.g||0), gpa=(G+(FM_BO_PG[pos]||.1)*4)/(AP+4), csr=TS.n>=5?TS.cs/TS.n:.3, px=fmClamp((p.ca-86)/16, 0, .6), pt=TS.rk?([.5,.25,.12,.06][TS.rk-1]||.02):.1;
  o.ap=(+t.ap||0)*sh; o.g=fmBoOk('g',pos)?(+t.g||0)*gpa*sh:0; o.cs=fmBoOk('cs',pos)?(+t.cs||0)*csr*sh*.9:0; o.xi=(+t.xi||0)*px/SN; o.ti=(+t.ti||0)*pt/SN;
  FM_BO_K.forEach(function(k){ o[k]=Math.round(o[k]*1000)/1000; o.sum+=o[k]; }); o.sum=Math.round(o.sum*1000)/1000; o.sh=sh; o.gpa=gpa; o.csr=csr; o.px=px; o.pt=pt; o.SN=SN; return o; }
/* 시즌 예상 지출(억) — 화면 안내용 */
function fmBoSeason(W, B){ return fmR1((B.ap+B.g+B.cs)*fmBoSnN(W)+(B.xi+B.ti)*fmBoSnN(W)); }

/* ── 부대 조항 ── [매년 급여 인상 %, 출전 시 자동 연장 0/1, 구단 옵션 0/1] */
var FM_WR_LV=[0,5,10], FM_WR_MAX=.12, FM_AX_N=20, FM_CO_UP=.1;      /* 인상 단계 · 인상 조항이 낮춰 주는 시작 급여 최대 · 자동 연장에 필요한 마지막 시즌 공식 경기 수 · 구단 옵션을 쓸 때 급여 인상 */
function fmWrAvg(wr, y){ var s=0, n=0, r=1+(+wr||0)/100; for(var k=0;k<=y;k++){ s+=Math.pow(r, k); n++; } return s/n; }
function fmAxFx(p){ return p.age>=30?.03:(p.age>=27?.015:0); }      /* 노장일수록 자동 연장을 반긴다 */
function fmCoFx(k){ return ({amb:.05, tmp:.05, loy:0}[k]!=null)?{amb:.05, tmp:.05, loy:0}[k]:.03; }      /* 구단 옵션 — 선수는 묶이는 것을 싫어한다 */

/* ── 선수 측이 바라는 조건 (FM 의 노란 칸) ── 협상마다 0~2개. 맞춰 주면 하나마다 급여 요구 −3% (안 맞춰도 불이익은 없다) */
var FM_INS_CUT=.03, FM_INS_KR={af:'에이전트 수수료', ap:'출장 수당', g:'득점 보너스', cs:'무실점 보너스', xi:'올해의 팀 보너스', ti:'우승 보너스', wr:'매년 급여 인상', ax:'출전 시 자동 연장'};
function fmNgInsPick(W, me, p, P, ag){ var r=fmRng('ngi|'+p.id+'|'+W.world.sn+'|'+(P.n||0)), q=[r(),r(),r()], pos=p.pos[0], L=[], add=function(k){ if(L.indexOf(k)<0 && L.length<2) L.push(k); }, fw=pos==='ST'||pos==='LW'||pos==='RW'||pos==='AM', df=!!FM_BO_CSPOS[pos], old=p.age>=30;
  if(!ag){ if(q[0]<.5){ if(P.k==='amb') add('ti'); else if(old || P.k==='loy') add('ax'); else if(fw) add('g'); } return L; }      /* 가족이 대리: 하나 정도 */
  var ty=ag.ty;
  if(ty==='gr'){ add('af'); if(q[1]<.5) add(fw?'g':(P.rk<=5?'xi':'ap')); }
  else if(ty==='ca'){ add(q[1]<.6?'ap':(P.rk<=8?'ti':'ap')); if(q[2]<.35 && old) add('ax'); }
  else if(ty==='ha'){ var c=[old?'ax':'wr', df?'cs':(fw?'g':'wr'), 'wr']; add(c[Math.floor(q[1]*c.length)]); if(q[2]<.3) add('af'); }
  else if(q[1]<.5) add(old?'ax':'ap');
  return L; }
/* 그 조건을 맞췄는가 (lv: 바라는 최소 — 보너스 「보통」 · 인상 5% · 수수료는 바라는 만큼) */
function fmInsMin(k, unit, afW){ return k==='af'?afW:(k==='wr'?5:(k==='ax'?1:fmBoAmt(k, 2, unit))); }
function fmInsMet(k, t, unit, afW){ if(k==='af') return t.af!=null && afW>0 && +t.af>=afW-1e-9; var v=+t[k]||0; return v>0 && v>=fmInsMin(k, unit, afW)-1e-9; }

/* ── 새 조건을 협상 계산에 넣기 (ct.js fmNgCalc 에서 부름) ──
   돌려주는 것: m(급여 요구에 곱함 — 보너스 빼고) · bo(보너스 가치와 낮춰 주는 비율 — 요구가 정해진 뒤 따로 곱함) · 안내용 값 */
function fmNgX(W, me, p, t, P, unit, sr){ var ag=fmAgentOf(p.id), afW=ag?fmAgFee(p):0, k=(P&&P.k)||'bal', y=t.y||1, X={m:1, afW:afW, afPen:0, wr:0, ax:0, co:0, ins:{met:[], miss:[]}, insCut:0, B:fmBoEq(W, me, p, t, sr), ag:ag};
  if(+t.wr>0) X.wr=Math.min(FM_WR_MAX, 1-1/fmWrAvg(t.wr, y));
  if(+t.ax>0) X.ax=fmAxFx(p);
  if(+t.co>0) X.co=fmCoFx(k);
  if(t.af!=null && afW>0) X.afPen=FM_AF_PEN*Math.max(0, afW-(+t.af||0))/afW;
  ((P&&P.wx)||[]).forEach(function(key){ if(fmInsMet(key, t, unit, afW)){ X.ins.met.push(key); X.insCut+=FM_INS_CUT; } else X.ins.miss.push(key); });
  X.m=(1-X.wr)*(1-X.ax)*(1+X.co)*(1+X.afPen)*(1-X.insCut); return X; }
/* 보너스가 낮춰 주는 비율: 선수가 보는 가치 ÷ 보너스 빼고 바라는 급여 (최대 15%) */
function fmBoCut(B, tgt0){ return (B && B.sum>0 && tgt0>0)?Math.min(FM_BO_MAX, B.sum/tgt0):0; }

/* 계약 조건 비교 · 제안 목록 (협상 기록) 읽고 쓰기 — 예전 기록 [급여, 계약금, 지위, 기간, 바이아웃] 도 그대로 읽힌다 */
var FM_NGX_K=['ap','g','cs','xi','ti','wr','ax','co'];
function fmNgHasX(t){ if(!t) return false; if(t.af!=null) return true; for(var i=0;i<FM_NGX_K.length;i++) if(+t[FM_NGX_K[i]]>0) return true; return false; }
function fmNgArr(t){ var a=[t.w, t.bn, t.sr, t.y, t.rc]; if(!fmNgHasX(t)) return a; return a.concat(FM_NGX_K.map(function(k){ return +t[k]||0; }), [t.af==null?-1:+t.af]); }
function fmNgFromArr(o){ var t={w:o[0], bn:o[1], sr:o[2], y:o[3], rc:o[4]}; if(o.length>5){ FM_NGX_K.forEach(function(k,i){ t[k]=+o[5+i]||0; }); var af=o[5+FM_NGX_K.length]; t.af=(af==null || +af<0)?null:+af; } return t; }
function fmNgSameX(a, b){ for(var i=0;i<FM_NGX_K.length;i++){ var k=FM_NGX_K[i]; if((+a[k]||0)!==(+b[k]||0)) return false; } var x=a.af==null?null:+a.af, y=b.af==null?null:+b.af; return x===y; }
function fmNgEq(a, b){ return a.w===b.w && a.bn===b.bn && a.sr===b.sr && a.y===b.y && a.rc===b.rc && fmNgSameX(a, b); }
/* 선수 기록에 남길 보너스 · 조항 (배열 — 저장할 때 통째로 바뀐다. 없으면 null 로 지운다) */
function fmBoArr(t){ var a=FM_BO_K.map(function(k){ return +t[k]||0; }); return a.some(function(v){ return v>0; })?a:null; }
function fmClArr(t){ var a=[+t.wr||0, +t.ax?1:0, +t.co?1:0]; return (a[0]||a[1]||a[2])?a:null; }
function fmBoOf(d){ var b=d&&d.bo, o={}; FM_BO_K.forEach(function(k,i){ o[k]=Array.isArray(b)?(+b[i]||0):0; }); return o; }
function fmClOf(d){ var c=d&&d.cl; return Array.isArray(c)?{wr:+c[0]||0, ax:+c[1]?1:0, co:+c[2]?1:0}:{wr:0, ax:0, co:0}; }

/* ── 경기마다 보너스 지급 · 에이전트 연락 · 능력치 변화 기준점 (공식 경기 뒤 fmAfterExtra 끝에서) ── */
var FM_AB_T=7*86400000;      /* 능력치 변화(▲▼)를 견주는 기준점 — 이보다 오래되면 다음 성장 때 새로 잡는다 */
function fmAbMark(d, np, now){ if(!np || !np.a || !d || !Array.isArray(d.a) || !now) return; var ab=d.ab; if(Array.isArray(ab) && ab.length===d.a.length+2 && now-(+ab[0]||0)<FM_AB_T) return; np.ab=[now, fmEnCa(d)].concat(d.a.map(function(v){ return Math.round((+v||0)*100)/100; })); }
/* 기준점과 견준 변화: {up, dn, d:[능력치별 변화(1~20 눈금)], ca, t} — 기준점이 없으면 null */
function fmAbDiff(p){ var d=p&&p.d, ab=d&&d.ab; if(!Array.isArray(ab) || !Array.isArray(p.a) || ab.length!==p.a.length+2) return null; var e0=+ab[1]||0, e1=fmEnCa(d), up=0, dn=0, D=p.a.map(function(v,i){ var x=Math.round(((+v||0)-e1*.2-((+ab[i+2]||0)-e0*.2))*100)/100; if(x>=.1) up++; else if(x<=-.1) dn++; return x; });
  var a0=ab.slice(2), ca0=fmCA(Object.assign({}, p, {a:a0}))-e0, ca1=p.ca-e1; return {up:up, dn:dn, d:D, ca:Math.round((ca1-ca0)*100)/100, t:+ab[0]||0}; }
var FM_AG_CALL={
  req:{gr:'에이전트 {a}이(가) 연락해 왔습니다 — 「{n} 선수는 더 나은 대우를 원합니다. 좋은 조건을 내는 구단이라면 어디든 이야기하겠습니다」', ca:'에이전트 {a}이(가) 연락해 왔습니다 — 「{n} 선수는 뛰고 싶어 합니다. 출전 약속이 없으면 이적을 알아보겠습니다」', ea:'에이전트 {a}이(가) 조심스럽게 연락해 왔습니다 — 「{n} 선수가 많이 지쳐 있습니다. 출전 약속을 해 주시면 제가 잘 달래 보겠습니다」', ha:'에이전트 {a}이(가) 강하게 항의했습니다 — 「{n} 선수를 이렇게 쓰실 거면 보내 주십시오」'},
  cf:{gr:'에이전트 {a}이(가) {n} 선수의 출전 문제로 구단에 불만을 전했습니다', ca:'에이전트 {a}이(가) {n} 선수의 출전 시간을 걱정하며 연락해 왔습니다 — 「선수의 경력이 걸린 문제입니다」', ea:'에이전트 {a}이(가) {n} 선수 이야기를 꺼냈습니다 — 「조금만 더 뛰게 해 주시면 좋겠습니다」', ha:'에이전트 {a}이(가) {n} 선수의 출전 시간을 두고 강하게 항의했습니다'}};
function fmAfter51(W, c, si, sum, kind, patch, fid, now){ if(!c || c.ai || !now || !patch) return; var cid=c.id||(si?sum.a:sum.h), sn=W.world.sn, op=si?sum.hg:sum.ag, ofc=typeof fm12Ofc==='function'?fm12Ofc(kind):/^[LCE]$/.test(kind), tot=0, ib={};
  fmSquad(W, cid, now).forEach(function(p){ var d=p.d, np=patch.pl&&patch.pl[p.id]; if(np) fmAbMark(d, np, now);
    if(!ofc || d.loan) return; var x=sum.pl[si][p.id], b=d.bo;
    if(Array.isArray(b) && x && x.mn>0){ tot+=(+b[0]||0)+(+b[1]||0)*(+x.g||0)+((op===0 && x.mn>=60 && FM_BO_CSPOS[p.pos[0]])?(+b[2]||0):0); }
    var ag=np?fmAgentOf(p.id):null; if(!ag) return; var tx=null;
    if(np.req===1 && !d.req) tx=FM_AG_CALL.req[ag.ty]; else if(np.cp && np.cp[1]>=2 && !(d.cp && d.cp[1]>=2) && !np.req && !d.req) tx=FM_AG_CALL.cf[ag.ty];
    if(tx) ib['mag'+p.id+sn+fid]={t:now+2, k:'squad', x:fmJosa(tx.replace('{a}', ag.n).replace('{n}', p.n))}; });
  if(tot>0){ patch.led=patch.led||{}; patch.led['bo|'+kind+'|'+sn+'|'+fid]=-fmR2(tot); }
  if(Object.keys(ib).length) patch.inbox=Object.assign(patch.inbox||{}, ib); }
(function(){ var prev=typeof fmAfterExtra==='function'?fmAfterExtra:null; fmAfterExtra=function(W, c, si, sum, kind, patch, fid, now){ if(prev) prev.apply(this, arguments); try{ fmAfter51(W, c, si, sum, kind, patch, fid, now); }catch(e){ if(typeof console!=='undefined') console.error(e); } }; })();
/* 훈련을 받을 때도 능력치 변화 기준점 */
(function(){ var _col=fmTrnCollect; fmTrnCollect=function(W, me, slot, now){ var r=_col.apply(this, arguments); try{ if(r && r.patches && r.out && r.out.pid){ var c=W.clubs[me], d=c&&c.pl&&c.pl[r.out.pid], np=r.patches[0].patch.pl&&r.patches[0].patch.pl[r.out.pid]; if(d && np) fmAbMark(d, np, now); } }catch(e){} return r; }; })();

/* ── 시즌 넘김: 출전 시 자동 연장 · 매년 급여 인상 · 시즌 보너스(우승 · 올해의 팀) ── */
function fmAxDue(W){ var ext={}; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai) return; for(var pid in (c.pl||{})){ var d=c.pl[pid]; if(!fmPlOk(d) || d.loan || !Array.isArray(d.cl) || !+d.cl[1]) continue; if((d.ct==null?2:d.ct)!==1) continue; if((+(d.st&&d.st.ap)||0)>=FM_AX_N) (ext[cid]=ext[cid]||{})[pid]=1; } }); return ext; }
function fmRoll51(W, ps, now, ext){ var sn=W.world.sn, wp=(ps||[]).filter(function(p){ return p && p.coll==='fm_world' && p.patch && p.patch.hist; })[0], h=wp?wp.patch.hist['s'+sn]:null, champ=h?h.champ:'', xi={};
  ((h && h.aw && h.aw.xi)||[]).forEach(function(x){ if(x) xi[x[0]]=1; });
  ps.forEach(function(q){ if(!q || q.coll!=='fm_club' || !q.patch || !q.patch.pl) return; var c=W.clubs[q.id]; if(!c || c.ai) return; var E=(ext&&ext[q.id])||{}, sb=0, sbL=[], rs=[], ax=[];
    for(var pid in (c.pl||{})){ var d=c.pl[pid]; if(!fmPlOk(d) || d.loan) continue; var np=q.patch.pl[pid], ct=d.ct==null?2:d.ct, cl=Array.isArray(d.cl)?d.cl:null, bo=Array.isArray(d.bo)?d.bo:null, nm=(fmBase(pid)||{}).n||pid;
      if(bo){ var v=0; if(champ===q.id && +bo[4]>0) v+=+bo[4]; if(xi[pid] && +bo[3]>0) v+=+bo[3]; if(v>0){ sb+=v; sbL.push(nm+' '+fmMoney(v)); } }
      if(!np) continue;
      if(np.a) fmAbMark(d, np, now);
      if(E[pid]){ np.cl=[cl?+cl[0]||0:0, 0, cl?+cl[2]||0:0]; ax.push(nm); }
      else if(ct===1 && np.ct===1){ if(bo) np.bo=null; if(cl) np.cl=null; continue; }      /* 선수가 모자라 1시즌 자동으로 남긴 선수: 새 계약이라 보너스 · 조항은 끝 */
      if(cl && +cl[0]>0 && (ct>1 || E[pid])){ var w0=+d.w||0, w1=fmR2(w0*(1+(+cl[0])/100)); if(w1>w0){ np.w=w1; rs.push(nm+' '+fmPay2(w0)+' → '+fmPay2(w1)); } } }
    var ib={};
    if(sb>0){ q.patch.led=q.patch.led||{}; q.patch.led['bos|'+sn]=-fmR1(sb); ib['mbos'+sn]={t:now+9, k:'contract', x:'시즌 '+sn+' 계약 보너스(우승 · 올해의 팀) 지급 — '+sbL.join(' · ')+' (합계 '+fmMoney(fmR1(sb))+')'}; }
    if(rs.length) ib['mwr'+sn]={t:now+10, k:'contract', x:'계약의 매년 급여 인상 조항 — '+rs.join(' · ')};
    if(ax.length) ib['max'+sn]={t:now+11, k:'contract', x:'마지막 시즌에 공식 경기 '+FM_AX_N+'경기 이상 뛰어 계약이 1시즌 자동 연장됐습니다 — '+ax.join(', ')};
    if(Object.keys(ib).length){ for(var k in ib) ib[k].x=fmJosa(ib[k].x); q.patch.inbox=Object.assign(q.patch.inbox||{}, ib); } }); }
(function(){ var _ro=fmRollover; fmRollover=function(W, now){ var ext=fmAxDue(W), W2=W, cid, pid;
  if(Object.keys(ext).length){ W2=Object.assign({}, W); W2.clubs=Object.assign({}, W.clubs); for(cid in ext){ var c2=Object.assign({}, W.clubs[cid]); c2.pl=Object.assign({}, c2.pl); for(pid in ext[cid]) c2.pl[pid]=Object.assign({}, c2.pl[pid], {ct:2}); W2.clubs[cid]=c2; } }      /* 자동 연장 선수는 계약이 한 시즌 더 남은 것으로 보고 넘긴다 */
  var ps=_ro.call(this, W2, now); try{ fmRoll51(W, ps, now, ext); }catch(e){ if(typeof console!=='undefined') console.error(e); } return ps; }; })();

/* ── 구단 옵션: 계약 마지막 시즌에 구단이 1시즌 연장 (급여 +10%, 급여 상한 안에서) ── */
function fmCoUse(W, me, pid, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!d || !fmPlOk(d)) return {err:'내 선수가 아닙니다'}; if(d.loan) return {err:'임대 선수입니다'}; var cl=fmClOf(d); if(!cl.co) return {err:'구단 옵션 조항이 없습니다'};
  var p=fmPlayer(pid, d, now, W.world.sn); if(p.ct>1) return {err:'구단 옵션은 계약 마지막 시즌에만 쓸 수 있습니다 (지금 '+p.ct+'시즌 남음)'};
  var nw=fmR2(Math.max(.01, p.w*(1+FM_CO_UP))), we=fmWageErr(W, me, fmR2(nw-p.w), now); if(we) return {err:we};
  var q={pl:{}}; q.pl[pid]={ct:p.ct+1, w:nw, cl:[cl.wr, cl.ax, 0]}; q.inbox=fmMsg(now, 'contract', p.n+' 선수의 계약을 구단 옵션으로 1시즌 연장했습니다 — 경기당 '+fmPay2(p.w)+' → '+fmPay2(nw));
  if(typeof fmHxPut==='function') fmHxPut(q, fmHxKey('co',now,pid), now, 'co', pid, '', nw, W.world.sn, [p.w]);
  return {patches:[{coll:'fm_club', id:me, patch:q}], w:nw}; }

/* ── 이적 때 에이전트 수수료 (영입한 감독 구단이 낸다 · 작게 · 예산이 모자라면 남은 만큼만) ── */
function fmAgtFee(W, ps, now){ (ps||[]).forEach(function(q){ if(!q || q.coll!=='fm_club' || !q.patch) return; var c=W.clubs[q.id]; if(!c || c.ai) return; var L=q.patch.led||{}, pl=q.patch.pl||{}, rem=fmBudget(c), k, done={};
    for(k in L) rem+=(+L[k]||0);
    Object.keys(L).forEach(function(lk){ if(lk.indexOf('buy|')!==0 || !(+L[lk]<0)) return; var parts=lk.split('|');
      Object.keys(pl).forEach(function(pid){ if(done[pid] || !pl[pid] || pl[pid].loan || parts.indexOf(pid)<0) return; var d0=(c.pl&&fmPlOk(c.pl[pid]))?c.pl[pid]:pl[pid]; if(!fmPlOk(d0)) return; var p=fmPlayer(pid, d0, now, W.world.sn), ag=p?fmAgentOf(pid):null; if(!ag) return;
        var fee=Math.min(fmAgTrFee(p), Math.floor(Math.max(0, rem)*10+1e-9)/10); done[pid]=1; if(!(fee>0)) return;      /* 예산이 모자라면 남은 만큼만 (0.1억 단위로 내림 — 예산이 마이너스로 가지 않게) */ rem-=fee; q.patch.led=q.patch.led||{}; q.patch.led['agt|'+W.world.sn+'|'+pid+'|'+now.toString(36)]=-fee;
        q.patch.inbox=Object.assign(q.patch.inbox||{}, fmMsg(now+3, 'transfer', p.n+' 영입 — 에이전트 '+ag.n+'에게 수수료 '+fmMoney(fee)+'을 냈습니다')); }); }); }); return ps; }
function fmAgtWrap(r, W, now){ try{ if(Array.isArray(r)) fmAgtFee(W, r, now); else if(r && r.patches) fmAgtFee(W, r.patches, now); }catch(e){ if(typeof console!=='undefined') console.error(e); } return r; }
(function(){ var _st=fmSettle; fmSettle=function(W, now){ return fmAgtWrap(_st.apply(this, arguments), W, now); };
  var _bo=fmBuyout; fmBuyout=function(W, me, pid, now){ return fmAgtWrap(_bo.apply(this, arguments), W, now); };
  var _lb=fmLoanBuy; fmLoanBuy=function(W, me, pid, now){ return fmAgtWrap(_lb.apply(this, arguments), W, now); };
  if(typeof fmRqAccept==='function'){ var _rq=fmRqAccept; fmRqAccept=function(W, me, rqId, pitchId, insOpt, now){ return fmAgtWrap(_rq.apply(this, arguments), W, now); }; } })();

/* ── 훈련: 특정 능력치 · 역할 집중 ── 개인 훈련 초점(선수 기록 tr)과 훈련 세션 분야에 'a:능력치' · 'r:역할' 을 쓸 수 있다 */
var FM_FOC_W={a:10, r:4.5};      /* 집중하는 능력치가 성장에서 뽑힐 무게 (분야 훈련은 3.5) */
function fmRoleByK(k){ for(var f in FM_ROLES){ var L=FM_ROLES[f]; for(var i=0;i<L.length;i++) if(L[i].k===k) return L[i]; } return null; }
function fmFocusOf(trn){ if(!trn || trn==='auto') return null; if(FM_FOCUS[trn]) return {keys:FM_FOCUS[trn], w:3.5}; var s=String(trn);
  if(s.indexOf('a:')===0){ var k=s.slice(2); return FM_AI[k]!=null?{keys:[k], w:FM_FOC_W.a}:null; }
  if(s.indexOf('r:')===0){ var R=fmRoleByK(s.slice(2)); return R?{keys:R.key, w:FM_FOC_W.r}:null; } return null; }
function fmTrnProgOk(prog, pos){ if(FM_TRN_PROG.indexOf(prog)>=0) return prog!=='gk' || pos==='GK'; var s=String(prog||'');
  if(s.indexOf('a:')===0){ var i=FM_AI[s.slice(2)]; return i!=null && !!FM_W[pos] && FM_W[pos][i]>0; }
  if(s.indexOf('r:')===0){ var k=s.slice(2); return fmRoleList(pos).some(function(R){ return R.k===k; }); } return false; }
/* 특성 경험치가 쌓일 분야: 능력치 · 역할 집중은 그 능력치가 가장 많이 든 분야로 */
function fmTrnGrp(prog){ if(!prog || FM_FOCUS[prog]!==undefined) return prog||'auto'; var F=fmFocusOf(prog); if(!F) return 'auto'; var best='auto', bn=0;
  ['att','def','phy','tec','men','gk'].forEach(function(g){ var n=F.keys.filter(function(k){ return FM_FOCUS[g].indexOf(k)>=0; }).length; if(n>bn){ bn=n; best=g; } }); return best; }
function fmFocusNm(k){ if(!k || k==='auto') return FM_FOCUS_KR.auto; if(FM_FOCUS_KR[k]) return FM_FOCUS_KR[k]; var s=String(k); if(s.indexOf('a:')===0) return (FM_AT_KR[s.slice(2)]||s.slice(2))+' 집중'; if(s.indexOf('r:')===0){ var R=fmRoleByK(s.slice(2)); return R?R.n+' 역할':'역할'; } return k; }
/* 훈련 반응 (정보용 — 성장 계산에는 들어가지 않는다): 불만 · 반응 · 관심 · 성장 끝 */
function fmTrnReact(W, cid, p, now){ var d=p.d||{}, rs=typeof fmRsOf==='function'?fmRsStage(fmRsOf(d)):0, ug=0; try{ ug=(typeof fmUgInfo==='function' && !d.loan)?fmUgInfo(W, cid, p, now).st:0; }catch(e){ ug=0; }
  if(rs>=1 || ug>=1) return {k:'unh', t:rs>=1?'계약 문제로 마음이 떠 있습니다':'출전 시간에 불만이 있습니다', n:'불만'};
  var D=fmAbDiff(p), gap=p.pa-(p.ca-fmEnCa(d));
  if(D && (D.ca>=.2 || D.up>=2) && D.dn===0) return {k:'up', t:'최근 능력치가 오르고 있습니다', n:'반응'};
  if(p.age>=30 || gap<=.2) return {k:'end', t:'더 크지 않습니다 — 훈련은 특성 경험치만', n:'성장 끝'};
  if(p.age<=23 && gap>3) return {k:'int', t:'성장 여유가 커서 훈련에 적극적입니다', n:'관심'};
  return {k:'', t:'', n:''}; }

/* ───────── v0.52 해외 임대 — 리그 밖 가상의 해외 2부 구단(우리 리그를 1부로 치면 챔피언십 수준)으로 유망주를 보낸다 ─────────
   · 리그 AI 구단 임대(FM_LO_MAX 3명 · v12.js)와 따로: 동시에 FMR.fl_n(기본 5)명 · 나이 제한 없음(v0.53 — 24세 이상은 급여 절반을 우리가 낸다 · fmLoPay) · 이적시장이 열렸을 때 보내고 불러온다
   · 그 구단에서는 우리 팀 지위보다 한 단계 위로 뛴다(유망주 · 백업 → 로테이션, 로테이션 → 주전, 주전 · 핵심 → 핵심)
   · 성장은 리그 임대와 같은 규칙(fmLoGrow): 그 구단이 치렀을 경기 수 × 출전 비중만큼, 경기마다 fmGrow — 성장 배율 FMR.fl_g(기본 1)
   · 급여는 그 구단이 낸다(우리 장부 0). 선수는 우리 구단 문서(pl)에 그대로 두고 d.fl 로 표시 → fmSquad 에서 빠진다(경기 · 급여 · 훈련 · 불만 없음).
     선수단 한도(fmSqN)에는 들어간다. 시즌이 넘어갈 때(fmRollover) 성장을 붙여 돌아온 뒤 새 시즌 처리(계약 −1 · 나이 · 기록 초기화)를 그대로 받는다
   d.fl = {c:구단 열쇠, at:보낸 시각, sn:시즌, sr:그 구단 지위, sr0:우리 팀 지위, sh:출전 비중} */
var FM_FLC={      /* 지어낸 구단 이름 · 실제 구단이 아니다. [이름, 나라, 색, 2부 리그 수준(평균 능력)] */
  v1:['브라이어웰 타운','EN','#7A2E3B',77], v2:['로든마이어 시티','EN','#1F4E79',76], v3:['킬브레넌 FC','SC','#0B6E4F',73], v4:['SV 에델발트','DE','#2B3A67',77],
  v5:['FC 로젠브뤼크','DE','#8C1C13',75], v6:['US 몬테칼라','IT','#1A5E9A',76], v7:['AC 피에바로사','IT','#5B2A86',74], v8:['CD 알타레냐','ES','#C8102E',76],
  v9:['AS 벨로르주','FR','#123C69',75], v10:['SC 히베이라노바','PT','#0E7C3A',74], v11:['FC 데벤호르스트','NL','#E07A1F',75], v12:['KV 오스테르브뤼흐','BE','#C9A227',73]};
var FM_FL_UP={yth:'rot', back:'rot', rot:'key', key:'core', core:'core'}, FM_FL_SH={core:.9, key:.85, rot:.55}, FM_FL_OFFERS=4;
/* 보상 설정(관리 › 보상 설정)에 「해외 임대」 묶음 */
if(typeof FM_RW_G!=='undefined' && typeof FM_RW_D!=='undefined' && !FM_RW_D.fl_n){ FM_RW_U['명']=[0,20,1];
  var _flG=['fl','해외 임대','가상의 해외 2부 구단으로 보내는 임대 — 리그 AI 구단 임대와 따로 셉니다',[['fl_n','동시에 보낼 수 있는 인원','명',5,'리그 AI 구단 임대('+(typeof FM_LO_MAX!=='undefined'?FM_LO_MAX:3)+'명)와 따로. 줄여도 이미 보낸 선수는 그대로'],['fl_g','경기당 성장 배율','배',1,'1이면 리그 임대와 같은 성장. 보낼 때가 아니라 돌아올 때의 값으로 계산']]];
  var _flAt=-1; FM_RW_G.forEach(function(g, i){ if(g[0]==='dr') _flAt=i; }); FM_RW_G.splice(_flAt>=0?_flAt:FM_RW_G.length, 0, _flG);
  _flG[3].forEach(function(it){ FM_RW_D[it[0]]={k:it[0], g:_flG[0], n:it[1], u:it[2], def:it[3], note:it[4]||''}; if(typeof FMR!=='undefined') FMR[it[0]]=it[3]; }); }
function fmFlMax(){ var v=(typeof FMR!=='undefined')?FMR.fl_n:null; return v>=0?v:5; }
function fmFlMul(){ var v=(typeof FMR!=='undefined')?FMR.fl_g:null; return v>=0?v:1; }
function fmFlNm(k){ return (FM_FLC[k]||['해외 구단'])[0]; }
/* 해외 임대 중인 선수: 구단 문서 그대로(fmFlAll) · 감독 구단만(fmFlOut) */
function fmFlAll(c){ var out=[]; for(var id in ((c&&c.pl)||{})){ var d=c.pl[id]; if(fmPlOk(d) && d.fl) out.push({id:id, d:d}); } return out; }
function fmFlOut(W, me){ var c=W.clubs[me]; return (!c || c.ai)?[]:fmFlAll(c); }
/* 이번 시즌 남은(또는 지난) 경기 수 — fmLoGrow 와 같은 셈 */
function fmFlGames(W, from, to){ var dm=fm12Day(W), end=Math.min(to, (W.world.sAt||0)+21*dm); return Math.min(30, Math.max(0, Math.round((end-from)/dm*30/21))); }
/* 보낼 수 있는가 — 안 되면 까닭 */
function fmFlWhy(W, me, pid, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!c || c.ai || !d || !fmPlOk(d)) return '내 선수가 아닙니다'; var p=fmPlayer(pid, d, now, W.world.sn);
  if(d.fl) return '이미 해외 임대 중입니다'; if(d.loan) return '임대해 온 선수입니다';
  if(!fmWindow(W,now).open) return '이적시장이 열렸을 때만 보낼 수 있습니다'; if(fmAuctionOf(W,pid)) return '경매가 진행 중인 선수입니다';
  if(fmFlOut(W,me).length>=fmFlMax()) return '해외 임대는 '+fmFlMax()+'명까지 보낼 수 있습니다';
  if((d.ct==null?2:d.ct)<=1) return '계약이 이번 시즌에 끝나는 선수는 재계약한 뒤에 보낼 수 있습니다'; if(+d.inj>now) return '부상 중인 선수는 보낼 수 없습니다';
  if(d.prom) return '출전 약속이 진행 중인 선수입니다'; if(typeof fmTrnList==='function' && fmTrnList(W,me,now).some(function(s){ return s.pid===pid; })) return '훈련 중인(또는 받지 않은) 선수입니다 — 훈련을 마치고 받은 뒤 보내세요';
  if(fmSquad(W,me,now).length<=FM_SQ_MIN) return '선수가 '+FM_SQ_MIN+'명 이하라 보낼 수 없습니다'; return ''; }
/* 받아 줄 해외 구단 FM_FL_OFFERS 곳(선수 · 시즌마다 같은 구단): 모두 한 단계 위 지위 */
function fmFlOffers(W, me, pid, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!d) return []; var p=fmPlayer(pid, d, now, W.world.sn), sr0=(typeof fmSrOf==='function')?fmSrOf(W, me, p, now):'rot', sr=FM_FL_UP[sr0]||'rot', sh=FM_FL_SH[sr], left=fmFlGames(W, now, now+400*86400000);
  var keys=fmShuffle(Object.keys(FM_FLC), fmRng('flo|'+W.world.seed+'|'+W.world.sn+'|'+pid)).slice(0, FM_FL_OFFERS);
  return keys.map(function(k){ var X=FM_FLC[k]; return {k:k, nm:X[0], nat:X[1], col:X[2], lv:X[3], sr:sr, sr0:sr0, sh:sh, left:left, exp:Math.round(left*sh)}; }).sort(function(a,b){ return b.lv-a.lv || (a.k<b.k?-1:1); }); }
function fmFlSend(W, me, pid, k, now){ var why=fmFlWhy(W, me, pid, now); if(why) return {err:why}; var O=fmFlOffers(W, me, pid, now), t=O.filter(function(x){ return x.k===k; })[0]||(k?null:O[0]); if(!t) return {err:'그 구단은 이 선수를 원하지 않습니다'};
  var c=W.clubs[me], p=fmPlayer(pid, c.pl[pid], now, W.world.sn), pl={}; pl[pid]={fl:{c:t.k, at:now, sn:W.world.sn, sr:t.sr, sr0:t.sr0, sh:t.sh}, ask:0, askAt:0};
  var mine={pl:pl, xi:(c.xi||[]).map(function(x){ return x===pid?null:x; }), bn:(c.bn||[]).filter(function(x){ return x!==pid; })};
  mine.inbox=fm12Msg(now,'transfer',p.n+' 해외 임대 — '+t.nm+'('+(FM_NAT[t.nat]||t.nat)+' 2부)에서 '+FM_SR[t.sr][0]+'(으)로 시즌 끝까지 뜁니다. '+(fmLoPay(p)?'급여의 절반(경기당 '+fmMoney(fmLoPay(p))+')은 우리 구단이 계속 냅니다':'급여는 그쪽이 냅니다'));
  return {patches:[{coll:'fm_club', id:me, patch:mine}], t:t}; }
/* 임대 동안의 성장: 리그 임대(fmLoGrow)와 같은 규칙 — 시드 고정이라 도중에 보는 값과 돌아올 때 값이 이어진다. 출전 경기 · 골은 안내용 */
var FM_FL_GR={ST:.42, LW:.26, RW:.26, AM:.24, CM:.1, DM:.05, LB:.04, RB:.04, CB:.05, GK:0};
function fmFlGrow(W, pid, d, now){ var lo=d.fl, dm=fm12Day(W), n=lo.sn===W.world.sn?fmFlGames(W, lo.at, now):Math.min(30, Math.max(0, Math.round(((W.world.sAt||0)-lo.at)/dm*30/21)));      /* 시즌이 이미 넘어갔으면 그 시즌 끝까지만 */
  var r=fmRng('fl|'+pid+'|'+lo.at), rg=fmRng('flg|'+pid+'|'+lo.at), p=fmPlayer(pid, d, now, W.world.sn), a=p.a.slice(), q=Object.assign({}, p), ap=0, gl=0, gr=FM_FL_GR[p.pos[0]]||.05, mul=fmFlMul();
  for(var i=0;i<n;i++){ if(r()>lo.sh) continue; ap++; if(rg()<gr) gl++; if(rg()<gr*0.3) gl++; q.a=a; q.ca=fmCA(q); var g=fmGrow(q, 85, 6.6+r()*0.6, r, mul); if(g) a=g; }
  return {a:a, n:n, ap:ap, g:gl, ca0:fmCA({a:p.a, pos:p.pos}), ca1:fmCA({a:a, pos:p.pos})}; }
/* 불러오기(이적시장) · 시즌 넘김 전 안전망(force) */
function fmFlBack(W, me, pid, now, force){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!d || !d.fl) return {err:'해외 임대 중인 선수가 아닙니다'}; if(!force && !fmWindow(W,now).open) return {err:'이적시장이 열렸을 때만 불러올 수 있습니다 (시즌이 끝나면 저절로 돌아옵니다)'};
  var g=fmFlGrow(W, pid, d, now), p0=fmPlayer(pid, d, now, W.world.sn), pl={}; pl[pid]={fl:null, a:g.a, c:[100,now]};
  var mine={pl:pl, inbox:fm12Msg(now,'transfer',fmFlBackTxt(p0.n, d.fl, g), 'flb'+pid+(d.fl.at||0))};
  return {patches:[{coll:'fm_club', id:me, patch:mine}], ca0:g.ca0, ca1:g.ca1, g:g}; }
function fmFlBackTxt(nm, fl, g){ return nm+' 해외 임대 복귀 — '+fmFlNm(fl.c)+'에서 '+g.ap+'경기'+(g.g?' · '+g.g+'골':'')+' · 능력 '+Math.round(g.ca0)+' → '+Math.round(g.ca1); }
/* 안전망: 시즌이 넘어갔는데 아직 해외에 있는 선수(예전 버전이 시즌을 넘긴 경우) — 내 기기가 열릴 때 돌아온다 */
function fmFlAuto(W, me, now){ var out=[]; fmFlOut(W, me).forEach(function(x){ if(x.d.fl.sn<W.world.sn){ var r=fmFlBack(W, me, x.id, now, true); if(!r.err) out=out.concat(r.patches); } }); return out; }
/* 시즌 넘김: 해외 임대 선수를 성장시켜 먼저 돌려놓고(메모리에서만) 원래 처리를 그대로 받게 한다 → 계약 −1 · 나이 · 기록 초기화 · 만료 */
var _fmRollover52=fmRollover; fmRollover=function(W, now){ var bk=[];
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.virt) return; fmFlAll(c).forEach(function(x){      /* 감독이 떠나 AI 구단이 된 경우도 돌려놓는다 */ var g=fmFlGrow(W, x.id, x.d, now), nd=JSON.parse(JSON.stringify(x.d)), s=null; nd.fl=null; nd.a=g.a; if(typeof fmBkReturn==='function'){ try{ s=fmBkReturn(W, x.id, x.d, nd, g.ap, now, null, ''); }catch(e){ s=null; } }      /* v0.53 임대 중에 포텐이 터졌는가 */ bk.push({cid:cid, id:x.id, d0:x.d, g:g, fl:x.d.fl, nd:nd, bk:s}); c.pl[x.id]=nd; }); });
  if(!bk.length) return _fmRollover52(W, now); var out;
  try{ out=_fmRollover52(W, now); } finally { bk.forEach(function(b){ W.clubs[b.cid].pl[b.id]=b.d0; }); }
  bk.forEach(function(b){ var q=null; out.forEach(function(o){ if(o.coll==='fm_club' && o.id===b.cid && !q) q=o; }); if(!q){ q={coll:'fm_club', id:b.cid, patch:{}}; out.push(q); } var P=q.patch; P.pl=P.pl||{};
    if(P.pl[b.id]===null) return; var np=P.pl[b.id]||{}; np.fl=null; if(!np.a) np.a=b.nd.a; ['dv','px','bk'].forEach(function(k){ if(b.nd[k]!=null && JSON.stringify(b.nd[k])!==JSON.stringify(b.d0[k])) np[k]=b.nd[k]; }); P.pl[b.id]=np; if(b.bk && !W.clubs[b.cid].ai) P.inbox=Object.assign(P.inbox||{}, fm12Msg(now+9,'season',fmBkTxt(b.bk.info, fmFlNm(b.fl.c)+' 임대 중'), 'mbk'+b.id)); if(!W.clubs[b.cid].ai) P.inbox=Object.assign(P.inbox||{}, fm12Msg(now+8,'transfer',fmFlBackTxt(fmBase(b.id).n, b.fl, b.g), 'flb'+b.id+(b.fl.at||0))); });
  return out; };

/* ───────── v0.53 포텐 터짐 — 유망주 가운데 드물게 「숨은 재능」이 있고, 경기를 뛰다 어느 순간 잠재력이 스타 · 월드클래스 급으로 뛴다 ─────────
   · 누가: 리그 시드와 선수 ID 로 정해진다(다시 뽑을 수 없다). 스타형 FMR.bk_s % · 월드클래스형 FMR.bk_w % (보상 설정 「포텐 터짐」). 전설 선수는 뺀다.
     v0.73.1: 타고난 잠재력이 FM_BK_LOW(85) 이하인 선수만 — 이미 스타 · 월드클래스급(86 이상)으로 태어난 유망주는 터지지 않는다. 이름 없는 유망주가 스타가 되는 일이어야 한다(HM).
     (0.73 까지는 모두 대상이라 모의 리그에서 터진 11명 중 10명이 원래 85 이상이었다.) 대상이 절반쯤으로 줄어 비율은 6 · 2% → 12 · 4% 로 올렸다. 강한 유망주와 달리 저절로 선발에 들지 않으니, 교체로 15분 이상 뛴 경기도 0.5경기로 센다
   · 언제: 성장 경기(d.dv — 공식 경기 30분 이상 출전 1 · 교체로 15~29분 0.5(v0.73.1) + 임대에서 뛴 경기)가 선수마다 정해진 수(FM_BK_AT 10~40)에 닿는 순간, 그때 FM_BK_AGE(23)세 이하일 때만.
     감독 구단 선수만(AI 구단끼리의 경기는 선수 기록이 없다). 임대(리그 · 해외) 중에 닿으면 돌아올 때 터진다.
   · 무엇이: 잠재력 d.px(스타형 88~91 · 월드클래스형 92~95, 적어도 +4 · +7 — v0.73.1 까지는 86~89 · 90~94 라 다 자라도 겨우 그 급이었다) · 능력 즉시 상승(새 여유의 35% · 40%, 5~10 · 7~14 — v0.73.1 까지는 22% · 28%, 3~6 · 4~8). 능력은 새 잠재력을 넘지 않는다(v0.73.1)
     · 급성장기 d.bk.sg(FM_BK_SG_N 경기 동안 성장 ×FM_BK_SG — fmGrow 가 본다: 경기 · 훈련 · 임대 모두). v0.73.2: 20 → 60경기, 그 뒤에도 새 잠재력에 거의(−1) 닿을 때까지 이어진다 — 등급에 겨우 턱걸이하지 않게.
       급성장기에는 나이(24~29세도 23세처럼) · 85 이상 성장 둔화(v68) · 성장 균형(v71)으로 느려지지 않는다 — 전성기(24~32세)를 그 등급으로 보내게(HM). 예전에 터진 강한 유망주(원래 잠재력 86 이상)는 이 두 가지를 받지 않는다. 모의: 후보 23명 모두 23~24세에 등급에 닿고, 다 자라면 스타 88~91 · 월드클래스 92~95
   · 기록: d.bk={t, k:'s'|'w', p0, p1, c0, c1, sg, sn}. 선수 기록(d)에 있어 이적 · 트레이드로 구단을 옮겨도 따라간다(방출되어 자유계약이 되면 다른 성장과 함께 사라진다)
   · 누가 재능인지는 어디에도 보여 주지 않는다(v0.54 — 스카우트 귀띔 · 성장 경기 수 표시를 없앴다). 키우다 보니 터지는 일이어야 하고, 미리 알아보고 먼저 데려가는 일은 없어야 한다.
     0.53 에서 스카우트가 알려 준 선수가 그대로 재능이면 이미 본 감독만 유리하므로, 0.54 에서 재능을 정하는 값(해시 앞말)을 바꿔 다시 정했다(이미 터진 선수는 그대로) */
/* v0.81 0.73.3 의 「지정 후보」(잠재력 86 이상인데도 터질 수 있던 여덟 명)를 없앴다 — 기준은 하나다: 타고난 잠재력 FM_BK_LOW 이하 · 터지는 순간 FM_BK_AGE 세 이하.
   그 규칙으로 이미 터진 선수가 있으면 급성장기는 그대로 이어지게 명단만 남겨 둔다(fmBkNew). FM_BK_ADDMAX · FM_BK_ADDUP 은 「지금 잠재력이 이미 FM_BK_LOW 를 넘은 선수가 터질 때」의 값으로 남는다 */
var FM_BK_ADD0=['pzj7cef','p14uvo14','p1azd9py','pdf1w73','p12jhctl','pzegjnm','p1fr88a0','p6k7amb'], FM_BK_ADDMAX=95, FM_BK_ADDUP={s:2, w:3};
function fmBkOld(p){ return p.age>FM_BK_AGE; }      /* 이제 포텐이 터질 수 없는 나이인가 */
var FM_BK_AGE=23, FM_BK_AT=[10,40], FM_BK_PA={s:[88,91], w:[92,95]}, FM_BK_LOW=85, FM_BK_SUB=15, FM_BK_UP={s:4, w:7}, FM_BK_JUMP={s:[.35,5,10], w:[.4,7,14]}, FM_BK_SG=2.5, FM_BK_SG_N=60, FM_BK_PAMAX=97, FM_BK_KR={s:'스타', w:'월드클래스'};
if(typeof FM_RW_G!=='undefined' && typeof FM_RW_D!=='undefined' && !FM_RW_D.bk_s){ FM_RW_U['%']=[0,50,1];
  var _bkG=['bk','포텐 터짐','23세 이하이고 잠재력이 85 이하인 선수 중 숨은 재능을 가진 비율 — 이미 스타급(86 이상)인 유망주는 터지지 않습니다. 올리면 재능 있는 선수가 더해지고(이미 재능인 선수는 그대로), 이미 터진 선수는 바뀌지 않습니다. 누가 재능인지는 관리자에게도 보이지 않습니다',[['bk_s','스타형 비율 (잠재력 88~91)','%',12],['bk_w','월드클래스형 비율 (잠재력 92~95)','%',4]]];
  var _bkAt=-1; FM_RW_G.forEach(function(g, i){ if(g[0]==='fl') _bkAt=i; }); FM_RW_G.splice(_bkAt>=0?_bkAt+1:FM_RW_G.length, 0, _bkG);
  _bkG[3].forEach(function(it){ FM_RW_D[it[0]]={k:it[0], g:_bkG[0], n:it[1], u:it[2], def:it[3], note:it[4]||''}; if(typeof FMR!=='undefined') FMR[it[0]]=it[3]; }); }
/* 숨은 재능: '' · 's' · 'w' */
function fmBkType(W, pid){ var b=fmBase(pid); if(!b || b.lg || Math.round(b.pa)>FM_BK_LOW) return ''; var h=fmHash('bk54|'+W.world.seed+'|'+pid)%1000, w=Math.round((FMR.bk_w>=0?FMR.bk_w:4)*10), s=Math.round((FMR.bk_s>=0?FMR.bk_s:12)*10); return h<w?'w':(h<w+s?'s':''); }
function fmBkAt(W, pid){ return FM_BK_AT[0]+fmHash('bkn54|'+W.world.seed+'|'+pid)%(FM_BK_AT[1]-FM_BK_AT[0]+1); }
/* 능력치를 고르게 올려 능력(CA)을 up 만큼 */
function fmBkLift(a, pos, up){ var W=FM_W[pos[0]], out=a.slice(), c0=fmCA({a:a, pos:pos}), i, g; for(g=0; g<400 && fmCA({a:out, pos:pos})<c0+up; g++) for(i=0;i<33;i++) if(W[i]) out[i]=Math.round((out[i]+0.02+0.01*Math.min(W[i],5))*100)/100; return out; }
/* 성장 경기 add 를 더했을 때: {dv} 또는 터지면 {dv, px, bk, a, info} — a 는 방금까지의 능력치(성장 반영 뒤) */
function fmBkStep(W, pid, d, a, add, now){ if(!(add>0) || !d || d.bk) return null; var b=fmBase(pid); if(!b) return null; var p=fmPlayer(pid, d, now, W.world.sn); if(!p || fmBkOld(p)) return null;
  var dv=(+d.dv||0)+add, out={dv:dv}, k=fmBkType(W, pid); if(!k || dv<fmBkAt(W, pid)) return out;
  var R=FM_BK_PA[k], tg=R[0]+fmHash('bkp|'+W.world.seed+'|'+pid)%(R[1]-R[0]+1), hi=Math.round(p.pa)>FM_BK_LOW, p1=Math.min(hi?FM_BK_ADDMAX:FM_BK_PAMAX, Math.max(tg, p.pa+(hi?FM_BK_ADDUP:FM_BK_UP)[k])), en=(typeof fmEnCa==='function')?fmEnCa(d):0, c0=fmCA({a:a, pos:p.pos}), J=FM_BK_JUMP[k], up=Math.max(0, Math.min(p1-(c0-en), fmClamp(Math.round((p1-(c0-en))*J[0]), J[1], J[2]))), a1=fmBkLift(a, p.pos, up), c1=fmCA({a:a1, pos:p.pos});
  out.px=p1; out.a=a1; out.bk={t:now, k:k, p0:p.pa, p1:p1, c0:fmR1(c0), c1:fmR1(c1), sg:FM_BK_SG_N, sn:W.world.sn}; out.info={n:p.n, age:p.age, k:k, p0:p.pa, p1:p1, c0:c0, c1:c1}; return out; }
function fmBkTxt(I, where){ return '포텐 폭발! '+I.n+'('+I.age+'세)'+(where?' — '+where:'')+' · 잠재력 '+Math.round(I.p0)+' → '+Math.round(I.p1)+'('+FM_BK_KR[I.k]+'급) · 능력 '+Math.round(I.c0)+' → '+Math.round(I.c1)+'. 앞으로 '+FM_BK_SG_N+'경기 동안 빠르게 성장합니다(급성장기)'; }
/* 급성장기: fmGrow 한 곳에서 (경기 · 훈련 · 임대) */
var _fmGrow53=fmGrow; fmGrow=function(p, mins, rt, r, mul){ return fmBkSurge(p)?_fmGrow53(p.age>FM_BK_AGE && p.age<30 && fmBkFree(p)?Object.assign({}, p, {age:FM_BK_AGE}):p, mins, rt, r, (mul||1)*FM_BK_SG):_fmGrow53(p, mins, rt, r, mul||1); };
/* 급성장기인가 · 그동안 둔화를 받지 않는가(무명에서 터진 선수와, 0.73.3 ~ 0.80 의 규칙으로 터진 그때의 여덟 명만 — 예전 규칙으로 95를 넘겨 터진 기록은 빼고) */
function fmBkNew(p, b){ return Math.round(+b.p0||0)<=FM_BK_LOW || (FM_BK_ADD0.indexOf(String(p.id))>=0 && (+b.p1||0)<=FM_BK_ADDMAX); }
function fmBkFree(p){ var b=p && p.d && p.d.bk; return !!(b && b.k && fmBkNew(p, b) && fmBkSurge(p)); }
function fmBkSurge(p){ var b=p && p.d && p.d.bk; return !!(b && b.k && (b.sg>0 || (fmBkNew(p, b) && p.ca-fmEnCa(p.d)<p.pa-1))); }
/* 공식 경기 뒤: 23세 이하 선수의 성장 경기 +1(30분 이상) · +0.5(15~29분) → 닿으면 터진다 · 급성장기 남은 경기 −1 */
(function(){ var prev=typeof fmAfterExtra==='function'?fmAfterExtra:null; fmAfterExtra=function(W, c, si, sum, kind, patch, fid, now){ if(prev) prev.apply(this, arguments);
  try{ if(!c || c.ai || !(kind==='L' || kind==='C' || kind==='E')) return; var cid=c.id, ib={};
    fmSquad(W, cid, now).forEach(function(p){ var x=sum.pl[si][p.id], np=patch.pl[p.id]; var g=x?(x.mn>=30?1:(x.mn>=FM_BK_SUB?.5:0)):0; if(!g || !np) return; var d=p.d;
      if(d.bk){ if(g===1 && d.bk.sg>0) np.bk={sg:d.bk.sg-1}; return; } if(fmBkOld(p)) return;
      var s=fmBkStep(W, p.id, d, np.a||p.a, g, now); if(!s) return; np.dv=s.dv; if(!s.bk) return; np.px=s.px; np.a=s.a; np.bk=s.bk; ib['mbk'+p.id]={t:now, k:'season', x:fmBkTxt(s.info, '')}; });
    if(Object.keys(ib).length) patch.inbox=Object.assign(patch.inbox||{}, ib); }catch(e){ if(typeof console!=='undefined') console.error(e); } }; })();
/* 임대에서 돌아올 때: 뛴 경기만큼 성장 경기를 더한다 — nd 는 돌아오는 선수 기록(또는 그 조각), base 는 지금 기록 */
function fmBkReturn(W, pid, base, nd, ap, now, P, where){ var b=base&&base.bk; if(b){ if(b.sg>0 && ap>0) nd.bk={sg:Math.max(0, b.sg-ap)}; return null; }
  var s=fmBkStep(W, pid, base, nd.a||base.a, ap, now); if(!s) return null; nd.dv=s.dv; if(!s.bk) return null; nd.px=s.px; nd.a=s.a; nd.bk=s.bk; if(P) P.inbox=Object.assign(P.inbox||{}, fm12Msg(now+9,'season',fmBkTxt(s.info, where), 'mbk'+pid)); return s; }
var _fmLoanBack53=fmLoanBack; fmLoanBack=function(W, me, pid, now, force){ var x=fmLoOut(W,me).filter(function(y){ return y.id===pid; })[0], r=_fmLoanBack53(W, me, pid, now, force); if(r.err || !x || !r.g) return r;
  try{ var P=r.patches[0].patch, nd=P.pl[pid], s=fmBkReturn(W, pid, x.d, nd, r.g.ap||0, now, P, W.clubs[x.at].nm+' 임대 중'); if(s){ r.ca1=s.info.c1; r.bk=s.info; } }catch(e){ if(typeof console!=='undefined') console.error(e); } return r; };
var _fmFlBack53=fmFlBack; fmFlBack=function(W, me, pid, now, force){ var d0=W.clubs[me]&&W.clubs[me].pl&&W.clubs[me].pl[pid], r=_fmFlBack53(W, me, pid, now, force); if(r.err || !d0) return r;
  try{ var P=r.patches[0].patch, nd=P.pl[pid], s=fmBkReturn(W, pid, d0, nd, r.g.ap||0, now, P, fmFlNm(d0.fl.c)+' 임대 중'); if(s){ r.ca1=s.info.c1; r.bk=s.info; } }catch(e){ if(typeof console!=='undefined') console.error(e); } return r; };
/* 리그 소식: 최근 3일 안에 터진 선수(모든 감독 구단) */
var _fmNews53=fmNews; fmNews=function(W, me, now){ var out=_fmNews53(W, me, now), add=[];
  try{ fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt) return; for(var id in (c.pl||{})){ var d=c.pl[id], b=d&&d.bk; if(!b || !b.t || now-b.t>3*86400000 || !fmPlOk(d)) continue; var nb=fmBase(id); if(!nb) continue;
      add.push({t:b.t, k:'b:'+id+':'+W.world.sn, o:[cid], me:cid===me, bk:1, x:'[포텐 폭발] '+c.nm+(c.mgr&&c.mgr.n?' ('+c.mgr.n+')':'')+'의 '+nb.n+' — 잠재력 '+Math.round(b.p0)+' → '+Math.round(b.p1)+' ('+FM_BK_KR[b.k]+'급)'}); } }); }catch(e){}
  return add.length?add.concat(out).sort(function(p,q){ return q.t-p.t; }).slice(0,9):out; };

/* ───────── v0.54 리그 균형 · 전설 선수 가격 ─────────
   감독의 체감: 「리그가 길어지면 유지될지 모르겠고, 처음 우승한 팀이 앞서 나가면 따라잡을 방법이 없어 보인다」
   시뮬레이션(감독 6 · 구단 12 · 코치 자동 진행 4시즌)으로 본 한 시즌 돈 흐름(일일 활동 수입 제외):
     관중 수입 150~176억 · 리그 상금 50~300억 · 챔스 30~370억 · 승리 수당 11~36억 ↔ 급여 70~120억.
     → 1위와 꼴찌의 상금 차이만 시즌마다 250억 + 챔스 최대 340억. 이 차이가 해마다 쌓인다.
     → AI 구단 시즌 보강은 「가장 강한 감독 구단」 기준이라, 선두가 달아나면 AI 구단도 따라 세지고 뒤처진 감독 구단만 AI 구단보다도 아래로 밀린다.
   그래서 0.54 에서 (모두 경기 밖의 장치 — 경기 결과 계산은 건드리지 않는다. 가이드 「돈 · 리그 균형」에 그대로 적는다):
     ① 상금 격차 완화: 리그 1위 300 → 260억 · 꼴찌 50 → 100억, 챔스 배율 6 → 5 (rw.js 기본값 — 리그에서 따로 바꿔 둔 값은 그대로)
     ② 급여 상한 순위 보정 뒤집기: 지난 시즌 순위가 낮을수록 여유가 크다 (v12.js FM_WC_RK)
     ③ 추격 성장: 전력(주전 14명 평균)이 가장 강한 감독 구단보다 낮으면, 차이 1마다 경기 · 훈련 성장 +bal_g % (차이 FM_BAL_FREE 까지는 없음 · 최대 +bal_gx %)
     ④ AI 시즌 보강 기준: 「최강 감독 구단」 → 「최강과 감독 구단 중앙값 사이(bal_ai %)」 (diff.js)
   (꼴찌부터 지명하는 유망주 드래프트(v0.27)는 이미 있다 — 잠재력이 가장 높은 유망주가 하위 구단에 간다. 그래서 따로 「유스 우선 지명」은 만들지 않았다)
   전설 선수: 최소 입찰가를 「정해진 값(500억 + 능력 1마다 50억)」에서 「같은 능력 · 나이 선수의 가치 × lg_prem(1.2)」로. 급여 비율 · 급여 상한 제외 인원도 보상 설정으로 뺐다(기본값은 예전 그대로 60% · 3명) */
var FM_BAL_FREE=1;
if(typeof FM_RW_G!=='undefined' && typeof FM_RW_D!=='undefined' && !FM_RW_D.bal_g){ FM_RW_U['비중']=[0,100,5]; if(!FM_RW_U['%']) FM_RW_U['%']=[0,50,1]; if(!FM_RW_U['명']) FM_RW_U['명']=[0,20,1];
  var _balG=['bal','리그 균형','앞서 나간 구단을 따라잡을 수 있게 하는 장치 — 모두 경기 밖에서만 작동합니다(경기 결과 계산은 그대로)',[
      ['bal_g','추격 성장 — 전력 1 차이마다 성장 +','%',10,'전력(주전 14명 평균 능력)이 가장 강한 감독 구단보다 낮은 감독 구단은 경기 · 훈련 성장이 빨라집니다. 차이 '+FM_BAL_FREE+'까지는 없음. 0이면 끔'],
      ['bal_gx','추격 성장 — 최대 +','%',50],
      ['bal_ai','AI 시즌 보강 기준 — 감독 구단 중앙값 쪽으로','비중',50,'AI 구단 시즌 보강의 기준 전력. 0이면 가장 강한 감독 구단(0.53까지의 방식), 100이면 감독 구단 중앙값. 50이면 그 가운데']]];
  var _lgG=['lg','전설 선수','이적시장의 전설 선수 — 가격 · 급여',[
      ['lg_prem','최소 입찰가 — 같은 능력 선수 가치의 몇 배','배',1.2,'0.54부터 여느 선수와 같은 기준(능력 · 나이로 정해지는 가치)에 이 배수를 곱합니다. 예전의 500억 + 능력 1마다 50억은 없어졌습니다'],
      ['lg_wage','급여 — 여느 선수의 몇 %','비중',60,'새로 맺는 계약부터. 이미 맺은 계약의 급여는 그대로'],
      ['lg_free','급여 상한에서 빼는 전설 선수 수','명',3,'구단마다 급여가 높은 전설 선수부터 이만큼은 상한 계산에서 뺍니다(급여는 그대로 나감)']]];
  var _balAt=-1; FM_RW_G.forEach(function(g, i){ if(g[0]==='season') _balAt=i; }); FM_RW_G.splice(_balAt>=0?_balAt+1:FM_RW_G.length, 0, _balG, _lgG);
  [_balG, _lgG].forEach(function(G){ G[3].forEach(function(it){ FM_RW_D[it[0]]={k:it[0], g:G[0], n:it[1], u:it[2], def:it[3], note:it[4]||''}; if(typeof FMR!=='undefined') FMR[it[0]]=it[3]; }); }); }
/* 보상 설정 → 예전 상수 (전설 선수 급여 비율 · 상한 제외 인원) */
var _fmRwApply54=fmRwApply; fmRwApply=function(W){ _fmRwApply54(W); if(typeof FM_LEG_WAGE!=='undefined'){ FM_LEG_WAGE=(FMR.lg_wage>=0?FMR.lg_wage:60)/100; FM_LEG_FREE=FMR.lg_free>=0?FMR.lg_free:3; } };

/* ── ③ 추격 성장 ── {gap: 최강 감독 구단과의 전력 차이, add: 성장 + %, mul, top: 최강 전력, my} — 감독 구단이 둘 이상일 때만 */
function fmChase(W, cid, now){ var g=+FMR.bal_g||0, out={gap:0, add:0, mul:1, top:0, my:0}; if(!(g>0) || !W || !W.clubs || !fmHuman(W,cid)) return out;
  var hu=fmLg(W).filter(function(h){ return fmHuman(W,h); }); if(hu.length<2) return out;
  var S={}, top=0; hu.forEach(function(h){ S[h]=fmStrength(W,h,now); if(S[h]>top) top=S[h]; }); out.top=fmR1(top); out.my=fmR1(S[cid]||0); out.gap=fmR1(Math.max(0, top-(S[cid]||0)));
  out.add=Math.round(fmClamp((out.gap-FM_BAL_FREE)*g, 0, FMR.bal_gx>=0?FMR.bal_gx:50)); out.mul=1+out.add/100; return out; }
function fmChaseMul(W, cid, now){ return fmChase(W, cid, now).mul; }

/* ── 전설 선수 최소 입찰가: 같은 능력 · 나이 선수의 가치 × lg_prem (0.5억 단위 올림) ── */
function fmLegMin(id, W, now){ var p=fmPlayer(id, null, now||0, (W&&W.world&&W.world.sn)||1); if(!p) return 0; return Math.max(.5, Math.ceil(fmValue(p)*(FMR.lg_prem>0?FMR.lg_prem:1.2)*2)/2); }

/* ───────── v0.56 리그 선택제 — 리그 여러 개 · 리그 간 대회 · 다 함께 시즌 넘김 ─────────
   감독님 요청(2026-12-19): 새로 시작하는 리그부터 감독이 리그를 고른다(프리미어리그 · 라리가 …). 리그가 다르면 리그 경기에서는 못 만나고
   컵 · 챔피언스리그 · 시즌 뒤 대회에서 만난다. 리그마다 구단 수(16) · 경기 수(30) · 상금은 같다. 모든 리그가 끝나야 다 함께 다음 시즌으로.
   정한 것: 리그는 관리자가 목록에서 골라 연다 · 구단 이름은 실제 구단, 선수는 지금처럼 고르게 · 실제 선수가 모자라는 자리는 가상 구단.

   구조 — world.lgs 가 있으면 「리그 여러 개」, 없으면 예전과 똑같다(예전 리그 · 예전 화면 그대로).
   · world.lgs=[{k:'EPL', c:[실구단 id…]}] — 리그마다 실구단 몇 곳 + 가상 구단으로 FM_LG_N(16)곳.
     world.clubs 는 지금처럼 「선수 기록이 있는 구단(실구단)」 전부 → fmLg(W) 도 그대로 실구단만(이적시장 · AI 영입 · 소식 · 보강은 손대지 않는다).
   · 가상 구단: id 'v{리그}_{자리}', 선수 'v{시즌}_{리그}_{자리}_{k}'. 저장하지 않고 화면 · 서버가 그때그때 만든다(챔피언스리그 해외 구단 fmXInject 와 같은 방식, virt:1).
     전력은 world.vs['s'+시즌](시즌 1 = 실구단 평균, 그 뒤로는 감독 구단을 천천히 따라감) + 구단마다 정해진 차이(±3). 이적시장에는 나오지 않는다.
   · 일정: 리그마다 16구단 홈 · 원정 30경기. fid 'L{라운드}_{리그×100+번호}', f.lg=리그 번호.
   · 순위: fmTable(W, 리그 번호) — 가상 구단도 함께 선다. 상금 · 이사회 목표 · 급여 상한 보정은 「내 리그 안의 등수」로.
   · 가상 구단끼리의 경기는 엔진을 돌리지 않고 전력으로 빠르게 정한다(시드 고정 · 작은 기록). 실구단이 낀 경기는 지금처럼.
   · 컵은 지금 그대로 실구단 전체가 치른다 → 리그가 달라도 만나는 「인터리그 컵」. 챔피언스리그도 그대로(각 리그 등수로 뽑은 실구단 12 + 해외 12).
   · 창단(리그 확장)은 리그 여러 개에서는 쓰지 않는다 — 감독은 리그를 고르고 그 리그의 빈 실구단을 맡는다. */
var FM_LG_N=16, FM_LG_MIN=2, FM_LG_MAX=8, FM_V_BASE=79, FM_V_TIER=6, FM_V_UP=2.5, FM_VS=FM_V_BASE, FM_VKEY='';
/* 리그 목록: [열쇠, 이름, 나라, '구단#색|…'] — 구단 이름은 실제 구단(글자만 · 엠블럼 · 유니폼 그림은 쓰지 않는다). 리그마다 16곳 */
var FM_LGS=[
 ['EPL','프리미어리그','EN','아스널#EF0107|애스턴 빌라#7A1A46|브라이턴#0057B8|첼시#034694|크리스털 팰리스#1B458F|에버턴#003399|풀럼#8A8F98|리버풀#C8102E|맨체스터 시티#6CABDD|맨체스터 유나이티드#DA291C|뉴캐슬 유나이티드#3A3A3F|노팅엄 포리스트#DD0000|토트넘 홋스퍼#132257|웨스트햄 유나이티드#7A263A|울버햄튼#FDB913|본머스#B50E12'],
 ['LAL','라리가','ES','레알 마드리드#C9A227|바르셀로나#A50044|아틀레티코 마드리드#CB3524|아틀레틱 클루브#EE2523|레알 소시에다드#0067B1|비야레알#E6C200|레알 베티스#0BB363|지로나#CD2534|세비야#F43333|셀타 비고#8AC3EE|발렌시아#F18E00|에스파뇰#007FC8|마요르카#E20613|오사수나#B01E2E|라요 바예카노#E53027|헤타페#005999'],
 ['SEA','세리에 A','IT','인테르#0068A8|AC 밀란#FB090B|유벤투스#2E2E33|나폴리#12A0D7|아탈란타#1E71B8|AS 로마#8E1F2F|라치오#87D8F7|피오렌티나#482E92|볼로냐#1A2F48|코모#1D4E9E|파르마#E8C400|우디네세#7F7F85|사수올로#00A752|토리노#8A1E03|제노아#AE1919|칼리아리#A21D34'],
 ['BUN','분데스리가','DE','바이에른 뮌헨#DC052D|보루시아 도르트문트#F2D400|바이어 레버쿠젠#E32221|RB 라이프치히#DD0741|VfB 슈투트가르트#D9261C|아인트라흐트 프랑크푸르트#2E2E33|호펜하임#1961B5|마인츠#C3141E|베르더 브레멘#1D9053|우니온 베를린#EB1923|묀헨글라트바흐#009E3D|함부르크 SV#0A3F86|볼프스부르크#65B32E|아우크스부르크#BA3733|프라이부르크#5B5B60|쾰른#ED1C24'],
 ['L1','리그 1','FR','파리 생제르맹#004170|마르세유#2FAEE0|AS 모나코#E51B22|리옹#1A3E8F|니스#C1272D|랑스#E8B800|렌#E13327|낭트#F5C800|스트라스부르#009FE3|파리 FC#14387F|릴#E01E13|툴루즈#3E2C56|브레스트#E30613|르아브르#5BBCE4|오세르#2B6CB0|앙제#3A3A3F'],
 ['KL1','K리그1','KR','울산 HD#1B4F9C|전북 현대#0B6B3A|포항 스틸러스#C8102E|FC 서울#B5191A|대전 하나시티즌#7A1F3D|강원 FC#F26522|광주 FC#F2C400|대구 FC#6CB4EE|수원 FC#D62828|FC 안양#5B2C83|김천 상무#A51C30|제주 SK#F58220|인천 유나이티드#004B9C|수원 삼성#1D4EA3|부천 FC#B01E2E|성남 FC#2E2E33'],
 ['J1','J1리그','JP','FC 도쿄#1F3A93|산프레체 히로시마#5D2E8C|마치다 젤비아#0B3D91|나고야 그램퍼스#D80C18|비셀 고베#A6192E|감바 오사카#0A3F86|시미즈 S펄스#F39800|가시마 앤틀러스#B8193F|우라와 레즈#E6002D|요코하마 F. 마리노스#0033A0|가와사키 프론탈레#36B3E5|세레소 오사카#DC0073|가시와 레이솔#F2D400|교토 상가#7A1F8A|아비스파 후쿠오카#002B5C|알비렉스 니가타#F37021'],
 ['SAU','사우디 프로리그','SA','알 나스르#E9C400|알 힐랄#0057B8|알 이티하드#D9A800|알 아흘리#0B7A3E|알 카디시야#C8102E|알 샤밥#3A3A3F|알 에티파크#0E8F5A|알 타아운#F2C400|알 파테#1E5AA8|알 파이하#F37021|알 칼리즈#E0B000|알 리야드#B5191A|다막#A51C30|알 오크두드#5BBCE4|알 웨흐다#8E1F2F|알 하즘#D62828'],
 ['MLS','MLS','US','인터 마이애미#E88AB0|LAFC#C39E6D|밴쿠버 화이트캡스#00245E|미네소타 유나이티드#8CD2F4|DC 유나이티드#EF3E42|시애틀 사운더스#5D9741|LA 갤럭시#00245D|뉴욕 시티 FC#6CABDD|뉴욕 레드불스#ED1E36|애틀랜타 유나이티드#80000A|콜럼버스 크루#E8C800|FC 신시내티#F05323|포틀랜드 팀버스#0B6B3A|필라델피아 유니언#B19B69|토론토 FC#B81137|올랜도 시티#633492']
].map(function(x){ return {k:x[0], nm:x[1], nat:x[2], cl:x[3].split('|').map(function(s){ var p=s.split('#'); return [p[0], '#'+p[1]]; })}; });
function fmLgDef(k){ for(var i=0;i<FM_LGS.length;i++) if(FM_LGS[i].k===k) return FM_LGS[i]; return null; }
function fmMulti(W){ return !!(W && W.world && W.world.lgs && W.world.lgs.length); }
function fmIsV(cid){ return /^v\d+_\d+$/.test(cid||''); }
/* 이 구단의 리그 번호 (리그 하나짜리 세계에서는 늘 0) */
function fmLi(W, cid){ if(!fmMulti(W)) return 0; var m=/^v(\d+)_/.exec(cid||''); if(m) return +m[1]; var L=W.world.lgs, i; for(i=0;i<L.length;i++) if(L[i].c.indexOf(cid)>=0) return i; return 0; }
function fmLgNm(W, li){ var L=fmMulti(W)&&W.world.lgs[li], d=L&&fmLgDef(L.k); return d?d.nm:''; }
/* 리그의 구단 이름 차례(세계마다 다르게 섞는다) — 앞의 몇 곳이 실구단, 나머지가 가상 구단의 이름 */
function fmLgNames(seed, k){ var d=fmLgDef(k); return d?fmShuffle(d.cl, fmRng('lgn|'+seed+'|'+k)):[]; }
/* 리그의 구단 16곳: 실구단 + 가상 구단 */
function fmLgAll(W, li){ var L=W.world.lgs[li], out=L.c.slice(), j; for(j=L.c.length;j<FM_LG_N;j++) out.push('v'+li+'_'+j); return out; }
/* 가상 구단 선수 — 리그 나라 선수가 많다. 능력은 그 시즌의 가상 구단 기준(FM_VS) + 구단마다 정해진 차이 */
function fmVirtBase(id, wseed, sn, li, j, k){ var pos=FM_XPOS[k]; if(!pos) return null; var r=fmRng('vb'+wseed+id), rc=fmRng('vc'+wseed+'|'+li+'|'+j), tier=(rc()-.5)*FM_V_TIER, nat0=FM_V_NAT[li]||'', kr=nat0==='KR' && r()<.8, nm, nat;
  if(kr){ nm=r.pick(FM_YN_L)+r.pick(FM_YN_F); nat='KR'; } else { var a=r.pick(FM_YN_X), b=r.pick(FM_YN_X); nm=a[0].split(' ')[0]+' '+b[0].split(' ').slice(1).join(' '); nat=(nat0 && FM_NAT[nat0] && r()<.55)?nat0:a[1]; }
  var vb=(typeof FM_VSL!=='undefined' && FM_VSL && FM_VSL[li]>0)?+FM_VSL[li]:FM_VS, age=21+r.i(11), ca=Math.round(fmClamp(vb+tier+r.g()*2.4-(k>=13?5:0)+(k===11||k===8?1.5:0), 55, 99));      /* v0.78 리그마다 기준 능력이 다를 수 있다(world.vsl) */
  return {id:id, n:nm, pos:[pos], by:FM_YEAR+fmAgeYr(sn)-age, by0:FM_YEAR+sn-1-age, nat:nat, ca:ca, pa:ca, tr:r()<.4?[r.pick(pos==='GK'?['ref','han','one']:['spd','fin','pas','dri','def','aer','str','sta','cre'])]:[], fx:1}; }
var FM_V_NAT={};
var _fmRegenBase56=fmRegenBase; fmRegenBase=function(id, wseed){ var m=/^v(\d+)_(\d+)_(\d+)_(\d+)$/.exec(id); return m?fmVirtBase(id, wseed, +m[1], +m[2], +m[3], +m[4]):_fmRegenBase56(id, wseed); };
/* 가상 구단을 세계에 얹는다(저장하지 않는다 · 시즌마다 선수단이 새로 만들어진다) */
function fmVsOf(W){ var w=W.world, v=w.vs&&w.vs['s'+w.sn]; return v>0?v:FM_V_BASE; }
function fmVInject(W){ if(!fmMulti(W)) return; var w=W.world, sn=w.sn, vs=fmVsOf(W), vl=typeof fmVslOf==='function'?fmVslOf(W):null, key=w.seed+'|'+sn+'|'+vs+'|'+w.lgs.map(function(L){ return L.k+L.c.length; }).join(',')+(vl?'|'+vl.join(','):'');
  if(FM_VKEY!==key){ for(var id in FM_BASE) if(/^v\d+_\d+_\d+_\d+$/.test(id)) delete FM_BASE[id]; FM_VKEY=key; FM_VS=vs; if(typeof FM_VSL!=='undefined') FM_VSL=vl; FM_V_NAT={}; w.lgs.forEach(function(L,li){ var d=fmLgDef(L.k); FM_V_NAT[li]=d?d.nat:''; }); }
  if(W._vk===key && W.clubs._v56) return; W._vk=key;
  w.lgs.forEach(function(L,li){ var nms=fmLgNames(w.seed, L.k), d=fmLgDef(L.k), j, k; for(j=L.c.length;j<FM_LG_N;j++){ var cid='v'+li+'_'+j, pl={}, nm=nms[j]||['가상 구단 '+j,'#3A3A3F']; for(k=0;k<FM_XPOS.length;k++){ var pid='v'+sn+'_'+li+'_'+j+'_'+k; pl[pid]=fmNewDyn(pid,0); }
      W.clubs[cid]={id:cid, nm:nm[0], col:nm[1], nat:d?d.nat:'', ai:true, virt:1, lgv:1, bud0:0, led:{}, tac:{form:['4-3-3','4-2-3-1','4-4-2','4-1-4-1'][(li+j)%4]}, xi:[], bn:[], pl:pl, mgr:{n:''}}; } });
  Object.defineProperty(W.clubs, '_v56', {value:1, enumerable:false, configurable:true}); }
/* 새 세계: lgs(리그 열쇠 둘 이상)를 주면 리그 여러 개 — 실구단을 리그에 차례로 나누고 그 리그의 실제 구단 이름을 붙인다 */
var _fmNewWorld56=fmNewWorld; fmNewWorld=function(seed, size, now, lgs){ var D=_fmNewWorld56(seed, size, now); lgs=(lgs||[]).filter(function(k,i,a){ return fmLgDef(k) && a.indexOf(k)===i; }).slice(0, FM_LG_MAX); if(lgs.length<FM_LG_MIN) return D;
  var L=lgs.map(function(k){ return {k:k, c:[]}; }), st=[]; D.clubs.forEach(function(c,i){ var li=i%L.length, nm=fmLgNames(D.world.seed, L[li].k)[L[li].c.length]; if(nm){ c.nm=nm[0]; c.col=nm[1]; } L[li].c.push(c.id);
    var a=Object.keys(c.pl).map(function(id){ return fmBase(id).ca; }).sort(function(x,y){ return y-x; }).slice(0,14); st.push(a.reduce(function(s,v){ return s+v; },0)/(a.length||1)); });
  D.world.lgs=L; D.world.vn=FM_LG_N; D.world.vs={s1:Math.round((st.reduce(function(s,v){ return s+v; },0)/(st.length||1)-0.5)*10)/10}; return D; };
/* 일정: 리그마다 따로(가상 구단 포함) — 라운드 차례로 섞어 내보낸다 */
function fmFixturesM(W){ fmVInject(W); var w=W.world, key='m'+w.sn+'|'+w.lgs.map(function(L){ return L.k+':'+L.c.join(','); }).join('|'); if(W._fx && W._fxk===key) return W._fx;
  var per=w.lgs.map(function(L,li){ var ids=fmShuffle(fmLgAll(W,li), fmRng('lgo|'+w.seed+'|'+w.sn+'|'+li)); return fmRounds(ids.length).map(function(rd){ return rd.map(function(p){ return [ids[p[0]], ids[p[1]]]; }); }); }), out=[], R=per[0]?per[0].length:0, r;
  for(r=0;r<R;r++) per.forEach(function(rs,li){ (rs[r]||[]).forEach(function(p,i){ out.push({fid:'L'+r+'_'+(li*100+i), r:r, h:p[0], a:p[1], lg:li}); }); });
  W._fx=out; W._fxk=key; return out; }
/* 시즌 넘김 · 드래프트 차례에 쓰는 표: 실구단만, 리그 안 등수(rk) 차례 → 승점. 줄마다 rk(0부터) · n(리그 구단 수) · lg */
function fmTableRoll(W){ var out=[]; W.world.lgs.forEach(function(L,li){ fmTable(W,li).forEach(function(t,i){ var c=W.clubs[t.cid]; if(!c || c.virt) return; t.rk=i; t.n=FM_LG_N; t.lg=li; out.push(t); }); });
  return out.sort(function(a,b){ return a.rk-b.rk || b.pts-a.pts || (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf || (a.cid<b.cid?-1:1); }); }
/* 어느 구단의 리그 표와 등수 {T, i(0부터 · 없으면 -1), n} — 리그 하나짜리 세계에서도 쓴다 */
function fmRankOf(W, cid){ var T=fmTable(W, fmLi(W,cid)), i=-1; T.forEach(function(t,k){ if(t.cid===cid) i=k; }); return {T:T, i:i, n:T.length}; }
/* 가상 구단끼리의 경기: 전력 차이로 빠르게(엔진 없이 · 시드가 같으면 늘 같은 결과) */
function fmVQuick(W, f, now){ var r=fmRng('vq|'+W.world.seed+'|'+W.world.sn+'|'+f.fid), d=fmStrength(W,f.h,0)-fmStrength(W,f.a,0), po=function(l){ var L=Math.exp(-l), k=0, p=1; do{ k++; p*=r(); }while(p>L && k<9); return k-1; },
    hg=po(fmClamp(1.5*Math.exp(d*0.07), .3, 4)), ag=po(fmClamp(1.15*Math.exp(-d*0.07), .25, 4)); return {h:f.h, a:f.a, hg:hg, ag:ag, pk:null, win:hg>ag?0:(hg<ag?1:-1), at:now, by:'v'}; }
var FM_VQ_MAX=600;
var _fmAutoSim56=fmAutoSim; fmAutoSim=function(W, now, limit){ if(!fmMulti(W)) return _fmAutoSim56(W, now, limit); fmVInject(W); var w=W.world, fx=fmFixtures(W), maxR=-1, late=now>(w.sAt||0)+(w.set.days||21)*86400000, q={}, nq=0;
  if(!fmLg(W).some(function(c){ return fmHuman(W,c); })) return [];
  fx.forEach(function(f){ if(fmRes(W,f.fid) && (fmHuman(W,f.h)||fmHuman(W,f.a)) && f.r>maxR) maxR=f.r; });
  fx.forEach(function(f){ if(nq>=FM_VQ_MAX || fmRes(W,f.fid) || !fmIsV(f.h) || !fmIsV(f.a)) return; if(f.r<=maxR || late){ q[f.fid]=fmVQuick(W, f, now); nq++; } });
  var W2=nq?Object.assign({}, W, {res:Object.assign({}, W.res, {r:Object.assign({}, (W.res&&W.res.r)||{}, q)})}):W, out=_fmAutoSim56(W2, now, limit);
  if(nq){ var rp=null; out.forEach(function(p){ if(p.coll==='fm_res' && p.id==='s'+w.sn) rp=p; }); if(rp) rp.patch.r=Object.assign({}, q, rp.patch.r||{}); else out.unshift({coll:'fm_res', id:'s'+w.sn, patch:{r:q}}); }
  return out; };
/* 리그 여러 개에서는 창단(리그 확장)을 쓰지 않는다 */
var _fmCanExpand56=fmCanExpand; fmCanExpand=function(W){ return fmMulti(W)?false:_fmCanExpand56(W); };
/* 다음 시즌 가상 구단 기준 전력: AI 보강과 같은 기준(가장 강한 감독 구단과 감독 구단 중앙값 사이 − FM_AIBST_GAP)을 한 시즌에 FM_V_UP 까지만 따라간다 */
function fmVsNext(W, now){ var cur=fmVsOf(W), hu=fmLg(W).filter(function(c){ return fmHuman(W,c); }); if(!hu.length) return cur;
  var HS=hu.map(function(c){ return fmStrength(W,c,now); }).sort(function(x,y){ return y-x; }), top=HS[0], med=HS.length%2?HS[(HS.length-1)/2]:(HS[HS.length/2-1]+HS[HS.length/2])/2, bw=(typeof FMR!=='undefined' && FMR.bal_ai>=0?FMR.bal_ai:50)/100, tgt=top-(top-med)*bw-(typeof FM_AIBST_GAP!=='undefined'?FM_AIBST_GAP:5);
  return Math.round(fmClamp(tgt, cur, cur+FM_V_UP)*10)/10; }

/* ══════════ v0.56 시즌 뒤 대회 — 국가대항전(월드컵 ↔ 대륙컵) · 클럽 월드컵 ══════════
   감독님 요청: 리그가 3~4일이면 끝나므로 그 뒤 1~2일은 이벤트 대회. 성장한 선수들로 국가대표가 꾸려지고(다른 감독의 선수도 함께 쓴다) 이때도 성장한다.
   · 국가대항전(v0.18)을 넓혔다 — 대회는 시즌마다 월드컵 → 유로 → 월드컵 → 코파 아메리카 → 월드컵 → 아시안컵 차례(FM_EV_ROT).
     소집: 모든 실구단(감독 · AI) 선수 + 자유계약 실존 선수 가운데 그 나라 선수를 「지금 능력」이 높은 순으로 18명(포지션 정원). 대회가 시작될 때 명단을 정해 world.ev.t 에 적는다.
     실존 선수가 모자란 나라(대륙컵에 많다)는 가상 선수('n{시즌}_{나라}_{자리}')로 채운다 — 수준은 world.ev.nv.
     뛴 선수는 공식 경기처럼 성장하고(fmGrow), 30분 이상 뛰면 성장 경기로도 센다(포텐 터짐). 컨디션 · 부상 · 기록에는 영향 없음(그대로).
   · 클럽 월드컵: world.cw — 8구단 단판(8강 → 4강 → 결승). 리그 여러 개면 리그마다 상위 구단(실 · 가상 모두), 리그 하나면 상위 4 + 챔피언스리그 해외 구단 4.
     나라 고르기가 없으므로 바로 시작. 감독 구단의 경기는 감독이 시작(결과는 바로 계산)하거나 마감 때 자동. 선수는 자기 구단 선수 그대로(컨디션 100으로 맞춤), 뛴 선수는 성장.
   · 휴식기 길이: world.set.evH(없음 · 6 · 12 · 24 · 36 · 48시간). 리그 여러 개로 만든 세계는 기본 36시간. */
(function(){ var add={SA:'사우디아라비아',AU:'호주',IR:'이란',QA:'카타르',CN:'중국',PY:'파라과이',PE:'페루'}, k; for(k in add) if(!FM_NAT[k]) FM_NAT[k]=add[k];
  var col={CO:'#F2C400',CL:'#D62828',EC:'#F2D400',PY:'#C8102E',PE:'#D62828',SA:'#0B7A3E',AU:'#F2C400',IR:'#D9D9DE',QA:'#7A1F3D',UZ:'#1E5AA8',CN:'#D62828',US:'#1F3A93',MX:'#0E8F5A'}; for(k in col) if(!FM_EV_COL[k]) FM_EV_COL[k]=col[k]; })();
var FM_EV_KINDS={WC:{nm:'월드컵'}, EU:{nm:'유로', nats:['EN','ES','FR','DE','IT','PT','NL','BE']}, CA:{nm:'코파 아메리카', nats:['BR','AR','UY','CO','CL','EC','PY','PE']}, AS:{nm:'아시안컵', nats:['KR','JP','SA','AU','IR','QA','UZ','CN']}}, FM_EV_ROT=['WC','EU','WC','CA','WC','AS'];
var FM_EV_POS=['GK','GK','CB','CB','CB','LB','RB','DM','DM','CM','CM','CM','AM','LW','RW','ST','ST','CM'], FM_NV=74, FM_NVKEY='', FM_EV_MULTI_H=36, FM_CW_PZ=[40,20,8];
function fmEvKind(W){ var w=W.world, e=w.ev; if(e && e.sn===w.sn && e.k && FM_EV_KINDS[e.k]) return e.k; return FM_EV_ROT[(w.sn-1)%FM_EV_ROT.length]; }
function fmEvKindNm(W){ return FM_EV_KINDS[fmEvKind(W)].nm; }
/* 국가대표 가상 선수(실존 선수가 모자란 자리) */
function fmNatBase(id, wseed, sn, nat, k){ var pos=FM_EV_POS[k%FM_EV_POS.length], r=fmRng('nb'+wseed+id), nm; if(nat==='KR') nm=r.pick(FM_YN_L)+r.pick(FM_YN_F); else { var a=r.pick(FM_YN_X), b=r.pick(FM_YN_X); nm=a[0].split(' ')[0]+' '+b[0].split(' ').slice(1).join(' '); }
  var age=22+r.i(10), ca=Math.round(fmClamp(FM_NV+r.g()*2.2, 55, 95)); return {id:id, n:nm, pos:[pos], by:FM_YEAR+fmAgeYr(sn)-age, by0:FM_YEAR+sn-1-age, nat:nat, ca:ca, pa:ca, tr:[], fx:1}; }
var _fmRegenBase56n=fmRegenBase; fmRegenBase=function(id, wseed){ var m=/^n(\d+)_([A-Z]{2})_(\d+)$/.exec(id); return m?fmNatBase(id, wseed, +m[1], m[2], +m[3]):_fmRegenBase56n(id, wseed); };
function fmNvSet(W, nv){ var key=W.world.seed+'|'+W.world.sn+'|'+nv; if(FM_NVKEY===key) return; for(var id in FM_BASE) if(/^n\d+_[A-Z]{2}_\d+$/.test(id)) delete FM_BASE[id]; FM_NVKEY=key; FM_NV=nv; }
/* 나라별 선수(지금 능력): 실구단 선수 모두 + 자유계약 실존 선수 */
function fmEvPool(W, now){ var own=fmOwner(W), by={}, seen={}, sn=W.world.sn, add=function(id, d){ if(seen[id] || (typeof fmIsLeg==='function' && fmIsLeg(id))) return;      /* 전설 선수는 소집하지 않는다(v0.20 부터의 규칙 그대로) */ var b=fmBase(id); if(!b || !b.nat) return; seen[id]=1; var p=fmPlayer(id, d, now, sn); if(p) (by[b.nat]=by[b.nat]||[]).push({id:id, ca:p.ca, pos:b.pos[0]}); };
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.virt) return; for(var id in (c.pl||{})) if(fmPlOk(c.pl[id])) add(id, c.pl[id]); });
  FM_PACK_IDS.forEach(function(id){ if(!own[id] && FM_BASE[id] && FM_BASE[id].real) add(id, null); }); return by; }
/* 이번 대회의 참가국 · 명단을 짠다 → {k, nv, t:[{nat, ids}]} */
function fmEvBuild(W, now){ var k=fmEvKind(W), K=FM_EV_KINDS[k], pool=fmEvPool(W, now), sn=W.world.sn, avg=function(L){ var a=L.map(function(x){ return x.ca; }).sort(function(x,y){ return y-x; }).slice(0,14); return a.length?a.reduce(function(s,v){ return s+v; },0)/a.length:0; };
  var pick=function(nat){ var L=(pool[nat]||[]).slice().sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }), sel=[], used={}, need=Object.assign({}, FM_EV_NEED), pos;
      for(pos in need) L.forEach(function(x){ if(need[pos]>0 && !used[x.id] && x.pos===pos){ used[x.id]=1; sel.push(x); need[pos]--; } });
      var lack=0; for(pos in need) lack+=need[pos];      /* 모자란 포지션은 가상 선수가 채우므로 그만큼 자리를 남긴다 */
      L.forEach(function(x){ if(sel.length<FM_EV_N-lack && !used[x.id] && x.pos!=='GK'){ used[x.id]=1; sel.push(x); } });
      return {nat:nat, sel:sel, need:need, str:avg(sel)}; };
  var teams; if(K.nats) teams=K.nats.map(pick); else { var all=Object.keys(pool).map(pick).filter(function(t){ return t.sel.length>=16 && t.need.GK<FM_EV_NEED.GK; }).sort(function(a,b){ return b.str-a.str || (a.nat<b.nat?-1:1); }); teams=all.slice(0,8); if(!teams.some(function(t){ return t.nat==='KR'; })){ var kr=all.filter(function(t){ return t.nat==='KR'; })[0]; if(kr) teams[7]=kr; } }
  var full=teams.filter(function(t){ return t.sel.length>=14; }).map(function(t){ return t.str; }).sort(function(a,b){ return a-b; }), nv=Math.round(fmClamp((full.length?full[Math.floor(full.length/2)]:78)-4, 66, 90));
  return {k:k, nv:nv, t:teams.map(function(t){ var ids=t.sel.map(function(x){ return x.id; }), usedK={}, pos, j; for(pos in t.need) for(j=0;j<FM_EV_POS.length && t.need[pos]>0;j++) if(FM_EV_POS[j]===pos && !usedK[j]){ usedK[j]=1; ids.push('n'+sn+'_'+t.nat+'_'+j); t.need[pos]--; }
      for(j=0;j<FM_EV_POS.length && ids.length<FM_EV_N;j++) if(!usedK[j] && FM_EV_POS[j]!=='GK'){ usedK[j]=1; ids.push('n'+sn+'_'+t.nat+'_'+j); } return {nat:t.nat, ids:ids}; })}; }
/* 참가국 [{nat, nm, ids, str}] — 대회 중에는 시작할 때 정한 명단(world.ev.t), 그 밖에는 지금 짠 명단 */
var fmEvTeams=function(W){ var w=W.world, e=w.ev&&w.ev.sn===w.sn?w.ev:null, B=(e&&e.t)?{k:e.k, nv:e.nv, t:e.t}:null, key=w.sn+'|'+(B?'e':'p')+'|'+Object.keys(W.clubs).length; if(W._evT && W._evTk===key) return W._evT;
  if(!B) B=fmEvBuild(W, 0); fmNvSet(W, B.nv||74); var own=fmOwner(W);
  var T=(B.t||[]).map(function(t){ var cas=t.ids.map(function(id){ var o=own[id], d=o&&W.clubs[o]?W.clubs[o].pl[id]:null, p=fmPlayer(id, d, 0, w.sn); return p?p.ca:60; }).sort(function(a,b){ return b-a; }).slice(0,14); return {nat:t.nat, nm:FM_NAT[t.nat]||t.nat, ids:t.ids, str:cas.reduce(function(a,b){ return a+b; },0)/(cas.length||1)}; });
  W._evT=T; W._evTk=key; return T; };
/* 시작할 때 명단 · 대회 종류를 적는다 */
var _fmEvStart56=fmEvStart; fmEvStart=function(W, now){ var B=fmEvBuild(W, now), out=_fmEvStart56(W, now), nm=FM_EV_KINDS[B.k].nm; out.forEach(function(p){ if(p.coll==='fm_world' && p.patch.ev){ p.patch.ev.k=B.k; p.patch.ev.nv=B.nv; p.patch.ev.t=B.t; p.patch.cw=fmCwNew(W, now, p.patch.ev.end); }
    if(p.coll==='fm_club' && p.patch.inbox) for(var k in p.patch.inbox){ var m=p.patch.inbox[k]; if(m && m.x) m.x=m.x.replace('국가대항전이 열립니다', '국가대항전('+nm+')과 클럽 월드컵이 열립니다'); } }); return out; };
/* 뛴 선수의 성장: 소속 구단(실구단)의 선수 기록에 */
function fmEvGrow(W, M, fid, now){ if(!M) return []; var s=fmSummary(M), own=fmOwner(W), by={}, sn=W.world.sn; [0,1].forEach(function(si){ var pl=(s.pl&&s.pl[si])||{}; for(var id in pl){ var x=pl[id], o=own[id], c=o&&W.clubs[o]; if(!c || c.virt || !x || !(x.mn>0)) continue; var d=c.pl[id]; if(!fmPlOk(d)) continue;
      var p=fmPlayer(id, d, now, sn), a2=fmGrow(p, x.mn, x.rt||6, fmRng('evg|'+W.world.seed+'|'+fid+'|'+id), 1), np={}; if(a2) np.a=a2;
      if(typeof fmBkStep==='function' && !c.ai && x.mn>=30 && !d.bk && !fmBkOld(p)){ var st=fmBkStep(W, id, d, a2||p.a, 1, now); if(st){ np.dv=st.dv; if(st.bk){ np.px=st.px; np.a=st.a; np.bk=st.bk; } } }
      if(Object.keys(np).length) (by[o]=by[o]||{pl:{}}).pl[id]=np; } });
  return Object.keys(by).map(function(cid){ return {coll:'fm_club', id:cid, patch:by[cid]}; }); }
/* 리그 여러 개로 만든 세계: 휴식기 기본 36시간 */
var _fmNewWorld56e=fmNewWorld; fmNewWorld=function(seed, size, now, lgs){ var D=_fmNewWorld56e(seed, size, now, lgs); if(D.world.lgs) D.world.set.evH=FM_EV_MULTI_H; return D; };

/* ── 클럽 월드컵 ── world.cw={sn, at, end, st:'on'|'done', t:[구단 id 8], r:{fid:{h,a,hg,ag,pk,sc,at,by}}, champ} */
function fmCwNow(W){ var c=W.world.cw; return (c && c.sn===W.world.sn)?c:null; }
function fmCwTeams(W){ var out=[], w=W.world; if(fmMulti(W)){ fmVInject(W); var Ts=w.lgs.map(function(L,li){ return fmTable(W,li); }), rk=0; while(out.length<8 && rk<FM_LG_N){ Ts.forEach(function(T){ if(out.length<8 && T[rk]) out.push(T[rk].cid); }); rk++; } }
  else { fmTable(W).slice(0,4).forEach(function(t){ out.push(t.cid); }); if(typeof fmXInject==='function') fmXInject(W); for(var i=0;out.length<8 && i<FM_XC.length;i++) out.push('x'+i); }
  return out.slice(0,8); }
function fmCwNew(W, now, end){ return {sn:W.world.sn, at:now, end:end, st:'on', t:fmCwTeams(W), r:{}}; }
function fmCwSt(W){ var c=fmCwNow(W); if(!c || !c.t || c.t.length<8) return null; if(fmMulti(W)) fmVInject(W); else if(typeof fmXInject==='function') fmXInject(W); var ord=fmShuffle(c.t, fmRng('cw|'+W.world.seed+'|'+c.sn)), R=c.r||{};
  var mk=function(rd, i, h, a){ var fid='K'+c.sn+'_'+rd+'_'+i, res=R[fid]||null, win=res?(res.hg>res.ag?res.h:(res.hg<res.ag?res.a:(res.pk&&res.pk[0]>res.pk[1]?res.h:res.a))):''; return {fid:fid, rd:rd, h:h||'', a:a||'', res:res, win:win, ready:!!(h&&a)}; };
  var q=[0,1,2,3].map(function(i){ return mk(0,i,ord[2*i],ord[2*i+1]); }), s=[0,1].map(function(i){ return mk(1,i,q[2*i].win,q[2*i+1].win); }), f=[mk(2,0,s[0].win,s[1].win)]; return {cw:c, rounds:[q,s,f], champ:f[0].win||'', ord:ord}; }
function fmCwSide(W, cid, now, f){ var c=W.clubs[cid], L=c&&fmTnLu(W, cid, 'K'), on=f&&fmTnNew(W, 'K'); if(!c) return null; var W2={world:W.world, clubs:Object.assign({}, W.clubs), res:W.res, market:W.market}, pl={}; for(var id in (c.pl||{})){ var d=c.pl[id]; if(!fmPlOk(d)) continue; pl[id]=Object.assign({}, d, {c:[100,now], inj:0, sus:0}); if(on && d.a) pl[id].a=fmTnLift(d.a, fmTnArr(W, 'K', f.s, id)); } W2.clubs[cid]=Object.assign({}, c, {pl:pl, tpo:{}}, L?{tac:Object.assign({}, L.tac, {gp:(c.tac||{}).gp}), xi:L.xi, bn:L.bn||[]}:{});
  return fmSideOf(W2, cid, now, f?{auto:1, vs:f.h===cid?f.a:f.h}:{auto:1}); }      /* v0.77 감독의 구단도 교체 · 대응을 코치가 한다(전에는 감독 구단만 교체 없이 뛰었다) */
function fmCwRun(W, f, now, by){ var M=fmTnMatch(W, 'K', f, now), sc=[]; if(!M) return null; fmMatchRun(M);
  (M.ev||[]).forEach(function(e){ if(e && e.t==='goal' && e.p) sc.push([e.m||0, e.p, e.s||0]); }); fmCwRun.M=M; return fmTnKeep(W, 'K', f, {h:f.h, a:f.a, hg:M.score[0], ag:M.score[1], pk:M.pk||null, sc:sc.slice(0,14), at:now, by:by||''}); }
function fmCwPlay(W, me, fid, now){ var S=fmCwSt(W); if(!S || S.cw.st!=='on') return {err:'지금은 대회 기간이 아닙니다'}; var f=null; S.rounds.forEach(function(rd){ rd.forEach(function(x){ if(x.fid===fid) f=x; }); });
  if(!f || !f.ready) return {err:'아직 상대가 정해지지 않았습니다'}; if(f.res) return {err:'이미 끝난 경기입니다'}; if(f.h!==me && f.a!==me) return {err:'내 구단의 경기가 아닙니다'};
  var res=fmCwRun(W, f, now, me), q={cw:{r:{}}}; if(!res) return {err:'경기를 시작할 수 없습니다'}; q.cw.r[fid]=res; return {res:res, patches:[{coll:'fm_world', id:'main', patch:q}].concat(fmEvGrow(W, fmCwRun.M, fid, now))}; }
/* 자동 진행 · 마무리: AI 끼리는 바로, 감독 구단이 낀 경기는 마감이 지나면. 결승이 끝나면 상금 */
function fmCwTick(W, now){ var c=fmCwNow(W); if(!c || c.st!=='on') return []; var add={}, any=false, GR={}, W2={world:Object.assign({}, W.world, {cw:Object.assign({}, c, {r:Object.assign({}, c.r||{})})}), clubs:W.clubs, market:W.market, res:W.res};
  for(var pass=0;pass<3;pass++){ var S=fmCwSt(W2), did=false; if(!S) return []; S.rounds.forEach(function(rd){ rd.forEach(function(f){ if(!f.ready || f.res) return; var hu=fmHuman(W,f.h)||fmHuman(W,f.a); if(hu && now<c.end) return; var res=fmCwRun(W2, f, now, 'auto'); if(!res) return; add[f.fid]=res; W2.world.cw.r[f.fid]=res; did=true; any=true; fmEvGrow(W, fmCwRun.M, f.fid, now).forEach(function(g){ GR[g.id]=GR[g.id]?fmMerge(GR[g.id], g.patch):g.patch; }); }); }); if(!did) break; }
  var S2=fmCwSt(W2), out=[], wp={cw:{}}; if(any) wp.cw.r=add;
  if(S2.champ){ any=true; wp.cw.st='done'; wp.cw.champ=S2.champ; var fin=S2.rounds[2][0], ru=fin.win===fin.h?fin.a:fin.h, semi=[]; S2.rounds[1].forEach(function(f){ semi.push(f.win===f.h?f.a:f.h); }); var nmOf=function(id){ return (W.clubs[id]||{nm:id}).nm; }, hist={}; hist['s'+c.sn]={cw:{champ:S2.champ, nm:nmOf(S2.champ)}}; wp.hist=hist;
    fmLg(W).forEach(function(cid){ if(!fmHuman(W,cid)) return; var amt=cid===S2.champ?FM_CW_PZ[0]:(cid===ru?FM_CW_PZ[1]:(semi.indexOf(cid)>=0?FM_CW_PZ[2]:0)), p={inbox:{}}; p.inbox['mcwd'+c.sn]={t:now, k:'season', x:'클럽 월드컵 우승 — '+nmOf(S2.champ)+'. 결승 '+nmOf(fin.h)+' '+fin.res.hg+' : '+fin.res.ag+' '+nmOf(fin.a)+(fin.res.pk?' (PK '+fin.res.pk[0]+'-'+fin.res.pk[1]+')':'')+(amt?' · 내 상금 '+fmMoney(amt):'')}; if(amt){ p.led={}; p.led['cw|'+c.sn]=amt; } GR[cid]=GR[cid]?fmMerge(GR[cid], p):p; }); }
  if(!any) return []; Object.keys(GR).forEach(function(cid){ out.push({coll:'fm_club', id:cid, patch:GR[cid]}); }); out.unshift({coll:'fm_world', id:'main', patch:wp}); return out; }
/* 국가대항전의 자동 진행에 클럽 월드컵을 얹는다 · 시즌 넘김 문지기는 둘 다 끝나야 연다 */
var _fmEvTick56=fmEvTick; fmEvTick=function(W, now){ var a=_fmEvTick56(W, now), b=fmCwTick(W, now); if(!b.length) return a; if(!a.length) return b;
  var out=a.slice(), wa=out[0], wb=b[0]; if(wa && wb && wa.coll==='fm_world' && wb.coll==='fm_world'){ out[0]={coll:'fm_world', id:'main', patch:fmMerge(wa.patch, wb.patch)}; b=b.slice(1); }
  b.forEach(function(p){ var ex=null; out.forEach(function(q){ if(q.coll===p.coll && q.id===p.id) ex=q; }); if(ex) ex.patch=fmMerge(ex.patch, p.patch); else out.push(p); }); return out; };
var _fmEvGate56=fmEvGate; fmEvGate=function(W, now){ var g=_fmEvGate56(W, now); if(g) return g; var c=fmCwNow(W); if(c && c.st==='on' && now<c.end+3600000){ var ps=fmCwTick(W, now); return ps.length?{patches:ps}:{wait:1, end:c.end}; } return null; };


/* ══════════ v0.57 — 휴식기 대회를 실제 대회 틀로 · 대표팀을 감독이 직접 · 리그마다 리그컵 · 경기 수에 맞춘 속도 ══════════
   1) 휴식기는 24시간(없음 · 24 · 36 · 48 가운데 관리자가 고름 — 0.57 전에 정해져 있던 값은 「없음」만 빼고 모두 24시간으로 읽는다). 국가대항전과 클럽 월드컵이 모두 끝나면 남은 시간을 기다리지 않고 바로 새 시즌.
   2) 대회 틀(조별리그 + 토너먼트 · 실제 대회와 같은 참가 수):
        월드컵 48개국(12조 · 조 1 · 2위 + 3위 8팀 → 32강) · 유로 24개국(6조 · 조 1 · 2위 + 3위 4팀 → 16강) · 코파 아메리카 16개국(4조 → 8강) · 아시안컵 24개국(6조 → 16강)
        클럽 월드컵 32구단(8조 → 16강). 리그가 하나뿐이면 리그 전 구단 + 해외 구단으로 16 · 24 · 32구단.
      진행(0.57.1): 조별리그 3경기는 순서 없이 내 속도로, 토너먼트 경기는 두 팀이 정해지면 바로(같은 라운드의 다른 경기를 기다리지 않는다). 마감은 조별리그 한 번 + 토너먼트 라운드마다 —
        깨어 있는 시간(한국 시각 8~24시)만 세어 나누므로 밤에는 마감이 없다. AI 끼리의 경기는 준비되는 대로 자동, 감독이 낀 경기는 「경기 시작」(결과는 바로 계산)하거나 그 마감이 지나면 자동.
        → 감독들이 일찍 치르면 대회도 일찍 끝나고, 아무도 안 눌러도 휴식기 끝에는 결승까지 끝난다.
   3) 대표팀: 나라마다 26명(실제 대회와 같은 수) — 모든 실구단 선수 + 자유계약 실존 선수 가운데 지금 능력순 · 포지션별. 모자란 자리는 가상 선수(능력은 그 나라의 축구 수준 FM_NT 에 따라).
        감독은 1~3지망을 내고(순위가 낮은 감독부터 배정) 맡은 나라의 포메이션 · 전술 · 선발 11명을 정한다(club.nt). 정하지 않으면 구단 전술 + 자동 선발.
        배정 뒤에도 아직 탈락하지 않은 AI 나라는 언제든 맡을 수 있다.
      성장: 대회에서 뛴 선수는 공식 경기의 FM_EV_GK(절반)만큼 성장한다 — 경기 수가 많이 늘어난 만큼 한 경기 몫을 줄였다.
   4) 리그 여러 개(world.cupL): 리그마다 리그컵(world.js fmCupLg) — 가상 구단끼리의 컵 경기는 여기서 빠른 결과로.
   world.ev={v:2, sn, k, nv, at, pkEnd, end, st, pf:{cid:[지망 나라]}, asg:배정 시각(0 = 아직), pk:{cid:nat}, t:[{nat, r:[실존 선수 id], k:[가상 선수 자리]}] (전력순), r:{fid:{h,a,hg,ag,pk,sc?,at,by}}, champ}
   world.cw={v:2, sn, at, end, st, t:[구단 id] (전력순), r:{...}, champ}
   예전 틀(v 없음 — 8개국 · 8구단 단판)로 시작해 아직 끝나지 않은 대회는 예전 규칙 그대로 끝까지 간다. */
FM_EV_H=24; FM_EV_HS=[0,24,36,48]; FM_EV_MULTI_H=24;
fmEvH=function(W){ var s=W.world.set||{}, h=s.evH; if(h==null) return FM_EV_H; h=+h||0; if(!(h>0)) return 0; return s.evV===57?Math.max(24, h):FM_EV_H; };      /* 0.57 전에 정해진 값(6 · 12 · 36 · 48 — 자동으로 들어간 36 포함)은 모두 24시간으로 읽고, 0.57 뒤에 관리자가 고른 값(set.evV)만 그대로 쓴다. 0(없음)은 그대로 */
var FM_EV_GK=0.5, FM_EV_CAP=16, FM_EV_PKH2=2, FM_EV_N2=26;
var FM_EV_POS2=['GK','GK','GK','CB','CB','CB','CB','LB','LB','RB','RB','DM','DM','CM','CM','CM','AM','LW','LW','RW','RW','ST','ST','CM','ST','CB'];      /* 0~22 포지션별 23명 + 23~25 자유 3명 */
/* 나라: [대륙(E 유럽 · S 남미 · A 아시아 · F 아프리카 · N 북중미 · O 오세아니아), 축구 수준 0(최상) ~ 5] — 가상 선수의 능력과 참가국 고르기에 쓴다 */
var FM_NT={FR:['E',0],ES:['E',0],EN:['E',0],DE:['E',0],PT:['E',0],NL:['E',0],IT:['E',0],BE:['E',1],HR:['E',1],CH:['E',2],DK:['E',2],AT:['E',2],UA:['E',2],TR:['E',2],SE:['E',2],NO:['E',2],PL:['E',2],RS:['E',2],SC:['E',2],CZ:['E',2],HU:['E',2],RU:['E',2],WA:['E',3],RO:['E',3],GR:['E',3],SK:['E',3],SI:['E',3],IE:['E',3],BA:['E',3],GE:['E',3],AL:['E',3],FI:['E',4],NI:['E',4],BG:['E',4],ME:['E',4],AM:['E',4],IS:['E',3],XK:['E',3],
  BR:['S',0],AR:['S',0],UY:['S',1],CO:['S',1],EC:['S',2],PY:['S',3],CL:['S',3],PE:['S',3],VE:['S',3],BO:['S',4],
  JP:['A',1],KR:['A',1],IR:['A',2],AU:['A',2],SA:['A',3],QA:['A',3],UZ:['A',3],JO:['A',3],IQ:['A',3],AE:['A',3],CN:['A',4],SY:['A',4],OM:['A',4],BH:['A',4],VN:['A',4],TH:['A',4],ID:['A',4],PS:['A',4],MY:['A',5],KG:['A',5],TJ:['A',5],LB:['A',5],IN:['A',5],HK:['A',5],
  MA:['F',1],SN:['F',1],NG:['F',2],EG:['F',2],DZ:['F',2],CI:['F',2],CM:['F',2],TN:['F',2],GH:['F',3],CD:['F',3],GN:['F',3],BF:['F',3],ML:['F',3],ZA:['F',3],GA:['F',4],GW:['F',4],TG:['F',4],CV:['F',3],GM:['F',4],LR:['F',5],
  US:['N',2],MX:['N',2],CA:['N',2],CR:['N',3],PA:['N',3],JM:['N',3],HN:['N',4],TT:['N',4], NZ:['O',4]};
var FM_CONF_NM={E:'유럽', S:'남미', A:'아시아', F:'아프리카', N:'북중미', O:'오세아니아'};
(function(){ var add={VE:'베네수엘라',BO:'볼리비아',IQ:'이라크',AE:'아랍에미리트',OM:'오만',BH:'바레인',VN:'베트남',TH:'태국',ID:'인도네시아',PS:'팔레스타인',MY:'말레이시아',KG:'키르기스스탄',TJ:'타지키스탄',LB:'레바논',IN:'인도',HK:'홍콩',TN:'튀니지',ML:'말리',ZA:'남아프리카공화국',PA:'파나마',JM:'자메이카',HN:'온두라스',IS:'아이슬란드',XK:'코소보',CV:'카보베르데',GM:'감비아'}, k; for(k in add) if(!FM_NAT[k]) FM_NAT[k]=add[k];
  var col={SC:'#1B3A8C',WA:'#C8102E',NI:'#0E8F5A',IE:'#169B62',RS:'#C6363C',SI:'#2B6CB0',SK:'#1F4FA3',CZ:'#D7141A',HU:'#C8102E',PL:'#DC143C',CH:'#D52B1E',AT:'#C8102E',DK:'#C60C30',NO:'#BA0C2F',SE:'#F2C400',GE:'#D9D9DE',TR:'#E30A17',GR:'#1F5ECE',UA:'#F2D400',AM:'#D62828',BA:'#1F3A93',ME:'#C8A951',AL:'#C8102E',BG:'#0E8F5A',RO:'#F2C400',FI:'#E9EDF5',RU:'#B3122D',
    MA:'#C1272D',DZ:'#0E8F5A',EG:'#C8102E',SN:'#0B7A3E',NG:'#0E8F5A',GH:'#F2C400',CI:'#F77F00',CM:'#0B7A3E',CD:'#2E86DE',GN:'#C8102E',GA:'#F2C400',BF:'#0E8F5A',GW:'#C8102E',TG:'#F2C400',LR:'#1F3A93',TN:'#D62828',ML:'#F2C400',ZA:'#0B7A3E',
    CA:'#D52B1E',CR:'#C8102E',TT:'#C8102E',PA:'#C8102E',JM:'#F2C400',HN:'#2E86DE',NZ:'#D9D9DE',JO:'#C8102E',SY:'#C8102E',VE:'#7A1F3D',BO:'#0E8F5A',IQ:'#0E8F5A',AE:'#D9D9DE',OM:'#C8102E',BH:'#C8102E',VN:'#D62828',TH:'#1F3A93',ID:'#D62828',PS:'#0B7A3E',MY:'#F2C400',KG:'#D62828',TJ:'#C8102E',LB:'#C8102E',IN:'#2E86DE',HK:'#D62828',IS:'#1F3A93',XK:'#1F5ECE',CV:'#1F3A93',GM:'#C8102E'}; for(k in col) if(!FM_EV_COL[k]) FM_EV_COL[k]=col[k]; })();
var FM_EV_Q={WC:{n:48, q:{E:16,F:9,A:8,S:6,N:6,O:1}}, EU:{n:24, q:{E:24}}, CA:{n:16, q:{S:10,N:6}}, AS:{n:24, q:{A:24}}};
function fmNtOff(nat){ var d=FM_NT[nat]; return d?-3*d[1]:-12; }

/* ── v0.58 휴식기 대회 상금: 실제 대회의 상금 구조(FM 처럼 대회마다 상금 규정) ──
   p 참가 · w/d 조별리그 승/무 · r32 r16 qf sf 그 라운드에 오르면 더함(누적) · 결승에서 지면 ru, 우승하면 ru 대신 ch
   v0.58.1 게임 환율: 실제 상금(백만 달러) × FM_TN_FX. 게임의 리그 1위 상금 260억 ≈ 실제 프리미어리그 우승팀이 리그에서 받는 중앙 배분금
     (2024/25 리버풀 £174.9M ≈ 2.3억 달러) → 1백만 달러 ≈ 1.1억. 유로 표는 1유로 = 1.08달러로 바꾼 뒤 곱한다.
     그래서 실제처럼 클럽 월드컵 우승(최대 약 124억)은 리그 1위 상금의 절반쯤이고(첼시 2025 1.146억 달러 ÷ 리버풀 리그 배분금 ≈ 0.5), 경기당으로는 리그보다 크다.
     (0.58.0 은 1백만 달러 = 1억 · 클럽 월드컵 참가비를 유럽 밖 구단 기준 9.55 로 잡아 우승 최대 97.5억 — 리그 1위의 37% 로 실제보다 작았다)
   클럽 월드컵 = FIFA 클럽 월드컵 2025. 참가비는 유럽 구단 범위(12.81~38.19)의 가운데 25.5 — 리그마다 상금이 같은 게임이라 모든 구단 같게.
     리그의 실구단(감독 · AI) 모두 받는다(가상 · 해외 구단은 장부가 없음)
   월드컵 = FIFA 월드컵 2026 순위별 상금(조별 탈락 10.5 → 10 · 32강 11 · 16강 15 · 8강 19 · 4강 27~29 → 28 · 준우승 33 · 우승 50) — 누적으로 바꿔 적었다
   유로 · 아시안컵(24개국) = UEFA 유로 2024(유로) · 코파 아메리카(16개국 · 8강부터) = 같은 표에서 16강을 뺀 것 — 대회 크기에 맞춤(실제 아시안컵 · 코파 상금은 이보다 훨씬 적다)
   국가대항전 상금은 실제로는 축구협회가 받는다. 게임에서는 그 나라를 맡은 감독의 구단에 준다 */
var FM_TN_FX=1.1, FM_EUR_USD=1.08;
var FM_TN_REAL={CW:{cur:'USD', p:25.5, w:2, d:1, r16:7.5, qf:13.125, sf:21, ru:30, ch:40}, WC:{cur:'USD', p:10, w:0, d:0, r32:1, r16:4, qf:4, sf:9, ru:5, ch:22}, EU:{cur:'EUR', p:9.25, w:1, d:0.5, r16:1.5, qf:2.5, sf:4, ru:5, ch:8}};
function fmTnGame(R){ var k=FM_TN_FX*(R.cur==='EUR'?FM_EUR_USD:1), o={}; for(var x in R) if(x!=='cur') o[x]=fmR1(R[x]*k); return o; }      /* 실제 상금표 → 게임 억 */
var FM_CW_PZ2=fmTnGame(FM_TN_REAL.CW);
var FM_EV_PZ2={WC:fmTnGame(FM_TN_REAL.WC), EU:fmTnGame(FM_TN_REAL.EU)};
FM_EV_PZ2.AS=FM_EV_PZ2.EU; FM_EV_PZ2.CA=FM_EV_PZ2.EU;
var FM_TN_STK={'32강':'r32', '16강':'r16', '8강':'qf', '준결승':'sf'};
/* 한 팀의 상금 {amt, p, w, d, wd, st:[[단계, 금액]], fin:'ru'|'ch'|'', reach:마지막 단계 이름} — TN: fmTnBuild 결과 */
function fmTnPrize(TN, id, T){ var o={amt:0, p:T.p||0, w:0, d:0, wd:0, st:[], fin:'', reach:'조별리그'}; if(!TN || !id) return o; var nSt=TN.stages.length;
  TN.stages.slice(0,3).forEach(function(rd){ rd.forEach(function(f){ if(!f.res || (f.h!==id && f.a!==id)) return; var my=f.h===id?f.res.hg:f.res.ag, op=f.h===id?f.res.ag:f.res.hg; if(my>op) o.w++; else if(my===op) o.d++; }); });
  o.wd=o.w*(T.w||0)+o.d*(T.d||0);
  for(var s=3;s<nSt;s++){ var f=TN.stages[s].filter(function(x){ return x.h===id || x.a===id; })[0]; if(!f) break; var nm=fmTnStageNm(nSt, s); o.reach=nm;
    if(s===nSt-1){ if(f.res){ o.fin=f.win===id?'ch':'ru'; o.st.push([o.fin==='ch'?'우승':'준우승', T[o.fin]||0]); } }
    else if(FM_TN_STK[nm] && T[FM_TN_STK[nm]]) o.st.push([nm, T[FM_TN_STK[nm]]]); }
  o.amt=fmR1(o.p+o.wd+o.st.reduce(function(a,x){ return a+x[1]; },0)); return o; }
function fmEvPzT(k){ return FM_EV_PZ2[k]||FM_EV_PZ2.EU; }
/* 우승까지 갔을 때(조별리그 전승)의 상금 — 안내용 */
function fmTnPzMax(T, n){ var nSt=fmTnStages(n), a=(T.p||0)+3*(T.w||0); for(var s=3;s<nSt-1;s++){ var k=FM_TN_STK[fmTnStageNm(nSt, s)]; if(k) a+=T[k]||0; } return fmR1(a+(T.ch||0)); }
function fmTnPzTxt(T, n){ var nSt=fmTnStages(n), L=['참가 '+fmMoney(T.p)]; if(T.w) L.push('조별리그 승 '+fmMoney(T.w)+' · 무 '+fmMoney(T.d)); for(var s=3;s<nSt-1;s++){ var nm=fmTnStageNm(nSt, s), k=FM_TN_STK[nm]; if(k && T[k]) L.push(nm+' +'+fmMoney(T[k])); } L.push('준우승 +'+fmMoney(T.ru)+' · 우승 +'+fmMoney(T.ch)); return L.join(' · '); }

/* ── 대회 틀: 조별리그 + 토너먼트 ── */
var FM_TN_FMT={48:[12,8], 32:[8,0], 24:[6,4], 16:[4,0], 8:[2,0]};      /* 참가 수: [조 수, 3위로 올라가는 팀 수] */
function fmTnKo(n){ var F=FM_TN_FMT[n]; return F[0]*2+F[1]; }
function fmTnStages(n){ var k=0, ko=fmTnKo(n); while((1<<k)<ko) k++; return 3+k; }
function fmTnSeedOrd(K){ var o=[1,2]; while(o.length<K){ var n=o.length*2, x=[]; o.forEach(function(s){ x.push(s, n+1-s); }); o=x; } return o; }
function fmTnWin(res){ return res?(res.hg>res.ag?res.h:(res.hg<res.ag?res.a:(res.pk&&res.pk[0]>res.pk[1]?res.h:res.a))):''; }
function fmTnCmp(a, b){ return b.pts-a.pts || (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf || a.k-b.k || (a.gi||0)-(b.gi||0); }
function fmTnStageNm(nSt, s){ if(s<3) return '조별리그 '+(s+1)+'차전'; var left=nSt-s; return left===1?'결승':left===2?'준결승':left===3?'8강':left===4?'16강':'32강'; }
/* v0.57.1 마감: 조별리그는 한 구간(3경기 몫 — 순서 없이 내 속도로), 토너먼트는 라운드마다 1 몫. 밤(한국 시각 0~8시)은 세지 않는다 —
   깨어 있는 시간(8~24시)만 이어 붙여 나누므로 마감이 밤에 걸리지 않는다. 마지막 마감은 휴식기 끝(end)을 넘지 않는다 */
var FM_EV_WAKE=[8,24], FM_EV_WISH=3;
function fmKst0(t){ return Math.floor((t+9*3600000)/86400000)*86400000-9*3600000; }      /* 그 시각이 든 한국 날짜의 0시(UTC ms) */
function fmAwakeIn(a, b){ var s=0; for(var d=fmKst0(a); d<b; d+=86400000){ var x=Math.max(a, d+FM_EV_WAKE[0]*3600000), y=Math.min(b, d+FM_EV_WAKE[1]*3600000); if(y>x) s+=y-x; } return s; }
function fmAwakeAt(a, ms){ var d=fmKst0(a); for(var i=0;i<60;i++, d+=86400000){ var x=Math.max(a, d+FM_EV_WAKE[0]*3600000), y=d+FM_EV_WAKE[1]*3600000; if(y<=x) continue; if(y-x>=ms-60000) return Math.min(y, x+ms); ms-=y-x; } return a+ms; }      /* 1분 안쪽의 차이로 다음 날 아침으로 넘어가지 않게 */
function fmIsNight(t){ var h=((t+9*3600000)%86400000)/3600000; return h<FM_EV_WAKE[0] || h>=FM_EV_WAKE[1]; }
function fmTnUnits(s){ return s<3?3:s+1; }
function fmTnDl(t0, end, nSt, s){ var A=fmAwakeIn(t0, end); if(!(A>0)) return Math.round(t0+(end-t0)*fmTnUnits(s)/nSt); var t=Math.round(fmAwakeAt(t0, A*fmTnUnits(s)/nSt)); if(fmIsNight(t) && !fmIsNight(t-60000)) t-=60000; return t; }      /* 깨어 있는 시간이 끝나는 자정 정각이면 23:59 로 */
/* ids: 참가자(강한 순 — 앞에서부터 포트 1 · 2 · 3 · 4) · pre: 경기 id 앞머리 · R: 결과 · seed: 조 추첨
   → {n, G, groups:[{ids, fx, tb, done}], stages:[[{fid, s, rd, gi, h, a, res, win, ready}]], open(열려 있는 단계 · 끝났으면 -1), champ, alive:{id:1}} */
function fmTnBuild(ids, pre, R, seed){ var n=ids.length, F=FM_TN_FMT[n]; if(!F) return null; R=R||{}; var G=F[0], r=fmRng(seed), pots=[0,1,2,3].map(function(p){ return fmShuffle(ids.slice(p*G, p*G+G), r); }), groups=[], stages=[[],[],[]], gi, s, i;
  var mk=function(s, i, h, a, gi){ var fid=pre+s+'_'+i, res=(h&&a)?(R[fid]||null):null; if(res && !(res.h===h && res.a===a)) res=null; return {fid:fid, s:s, rd:s, gi:gi, h:h||'', a:a||'', res:res, win:gi==null?fmTnWin(res):'', ready:false}; };
  var PR=[[[0,1],[2,3]],[[0,2],[3,1]],[[3,0],[1,2]]];
  for(gi=0;gi<G;gi++){ var g=[pots[0][gi],pots[1][gi],pots[2][gi],pots[3][gi]], fx=[]; for(s=0;s<3;s++) PR[s].forEach(function(p, j){ var f=mk(s, gi*2+j, g[p[0]], g[p[1]], gi); stages[s].push(f); fx.push(f); });
    var tb=g.map(function(id, k){ return {id:id, k:k, gi:gi, p:0, w:0, d:0, l:0, gf:0, ga:0, pts:0}; }), by={}; tb.forEach(function(t){ by[t.id]=t; });
    fx.forEach(function(f){ var x=f.res; if(!x) return; var H=by[f.h], A=by[f.a]; H.p++; A.p++; H.gf+=x.hg; H.ga+=x.ag; A.gf+=x.ag; A.ga+=x.hg; if(x.hg>x.ag){ H.w++; H.pts+=3; A.l++; } else if(x.hg<x.ag){ A.w++; A.pts+=3; H.l++; } else { H.d++; A.d++; H.pts++; A.pts++; } });
    tb.sort(fmTnCmp); groups.push({ids:g, fx:fx, tb:tb, done:fx.every(function(f){ return !!f.res; })}); }
  var gDone=groups.every(function(g){ return g.done; }), K=fmTnKo(n), seeds=[], third=[];
  var tier=function(pos){ return groups.map(function(g){ return g.tb[pos]; }).sort(fmTnCmp); };
  if(F[1]) third=tier(2).map(function(t){ return t.id; });
  if(gDone){ seeds=tier(0).concat(tier(1)).map(function(t){ return t.id; }); if(F[1]) seeds=seeds.concat(third.slice(0, F[1])); }
  var ord=fmTnSeedOrd(K), cur=[], st=3; for(i=0;i<K;i+=2) cur.push([gDone?seeds[ord[i]-1]:'', gDone?seeds[ord[i+1]-1]:'']);
  while(cur.length){ var rd=cur.map(function(p, j){ return mk(st, j, p[0], p[1], null); }); stages.push(rd); if(cur.length===1) break; var nx=[]; for(i=0;i<rd.length;i+=2) nx.push([rd[i].win, rd[i+1].win]); cur=nx; st++; }
  var open=-1; for(s=0;s<stages.length;s++) if(stages[s].some(function(f){ return !f.res; })){ open=s; break; }
  stages.forEach(function(rd){ rd.forEach(function(f){ f.ready=!!(f.h && f.a) && !f.res; }); });      /* v0.57.1: 조별리그 3경기는 순서 없이 · 토너먼트는 두 팀이 정해지면 바로(같은 라운드의 다른 경기를 기다리지 않는다) */
  var alive={}; if(!gDone) ids.forEach(function(id){ alive[id]=1; }); else { seeds.forEach(function(id){ alive[id]=1; }); for(s=3;s<stages.length;s++) stages[s].forEach(function(f){ if(f.win){ delete alive[f.win===f.h?f.a:f.h]; } }); }
  var fin=stages[stages.length-1][0]; return {n:n, G:G, wild:F[1], groups:groups, stages:stages, open:open, champ:fin.win||'', gDone:gDone, third:third, alive:alive}; }
function fmTnFind(TN, fid){ var f=null; TN.stages.forEach(function(rd){ rd.forEach(function(x){ if(x.fid===fid) f=x; }); }); return f; }
/* 결과를 줄여 적는다: 감독이 낀 경기 · 결승만 득점 기록을 남긴다 */
function fmTnPack(res, keep){ if(!keep){ res=Object.assign({}, res); delete res.sc; } return res; }

/* ── 국가대표 가상 선수(v2): 자리 FM_EV_POS2 · 능력은 기준(FM_NV) + 나라 수준 ── */
function fmNatBase2(id, wseed, sn, nat, k){ var pos=FM_EV_POS2[k%FM_EV_POS2.length], r=fmRng('nb2'+wseed+id), nm; if(nat==='KR') nm=r.pick(FM_YN_L)+r.pick(FM_YN_F); else { var a=r.pick(FM_YN_X), b=r.pick(FM_YN_X); nm=a[0].split(' ')[0]+' '+b[0].split(' ').slice(1).join(' '); }
  var age=22+r.i(10), ca=Math.round(fmClamp(FM_NV+fmNtOff(nat)+r.g()*2.2, 50, 95)); return {id:id, n:nm, pos:[pos], by:FM_YEAR+fmAgeYr(sn)-age, by0:FM_YEAR+sn-1-age, nat:nat, ca:ca, pa:ca, tr:[], fx:1}; }
var _fmRegenBase57=fmRegenBase; fmRegenBase=function(id, wseed){ var m=/^m(\d+)_([A-Z]{2})_(\d+)$/.exec(id); return m?fmNatBase2(id, wseed, +m[1], m[2], +m[3]):_fmRegenBase57(id, wseed); };
fmNvSet=function(W, nv){ var key=W.world.seed+'|'+W.world.sn+'|'+nv; if(FM_NVKEY===key) return; for(var id in FM_BASE) if(/^[nm]\d+_[A-Z]{2}_\d+$/.test(id)) delete FM_BASE[id]; FM_NVKEY=key; FM_NV=nv; };

/* ── 참가국 · 명단(v2) ── */
function fmEvBuild2(W, now){ var k=fmEvKind(W), Q=FM_EV_Q[k], pool=fmEvPool(W, now), nat, cand=[];
  var pick=function(nat){ var L=(pool[nat]||[]).slice().sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }), used={}, r=[], vk=[], j;
      for(j=0;j<23;j++){ var hit=null; for(var i=0;i<L.length;i++) if(!used[L[i].id] && L[i].pos===FM_EV_POS2[j]){ hit=L[i]; break; } if(hit){ used[hit.id]=1; r.push(hit); } else vk.push(j); }
      for(j=23;j<FM_EV_N2;j++){ var h2=null; for(var i2=0;i2<L.length;i2++) if(!used[L[i2].id] && L[i2].pos!=='GK'){ h2=L[i2]; break; } if(h2){ used[h2.id]=1; r.push(h2); } else vk.push(j); }
      return {nat:nat, r:r, k:vk}; };
  for(nat in FM_NT) if(Q.q[FM_NT[nat][0]] || k==='WC') cand.push(pick(nat));
  var full=cand.filter(function(t){ return t.r.length>=18; }).map(function(t){ var a=t.r.map(function(x){ return x.ca; }).sort(function(x,y){ return y-x; }).slice(0,14); return a.reduce(function(s,v){ return s+v; },0)/a.length; }).sort(function(a,b){ return a-b; });
  var nv=Math.round(fmClamp((full.length?full[Math.floor(full.length/2)]:81)-3, 66, 90));
  cand.forEach(function(t){ var v=nv+fmNtOff(t.nat), a=t.r.map(function(x){ return x.ca; }).concat(t.k.map(function(){ return v; })).sort(function(x,y){ return y-x; }).slice(0,14); t.est=a.reduce(function(s,x){ return s+x; },0)/a.length; });
  cand.sort(function(a,b){ return b.est-a.est || (a.nat<b.nat?-1:1); });
  var left=Object.assign({}, Q.q), sel=[], rest=[], kr=cand.filter(function(t){ return t.nat==='KR'; })[0]; if(kr && left.A>0){ left.A--; sel.push(kr); }      /* 대한민국은 아시아 몫으로 늘 나간다(월드컵 · 아시안컵) */
  cand.forEach(function(t){ if(t===kr && sel.indexOf(kr)>=0) return; var cf=FM_NT[t.nat][0]; if(left[cf]>0 && sel.length<Q.n){ left[cf]--; sel.push(t); } else rest.push(t); });
  rest.forEach(function(t){ if(sel.length<Q.n && (k==='WC' || Q.q[FM_NT[t.nat][0]])) sel.push(t); });
  sel.sort(function(a,b){ return b.est-a.est || (a.nat<b.nat?-1:1); });
  return {k:k, nv:nv, t:sel.slice(0, Q.n).map(function(t){ return {nat:t.nat, r:t.r.map(function(x){ return x.id; }), k:t.k}; })}; }
var _fmEvTeams57=fmEvTeams;
fmEvTeams=function(W){ var w=W.world, e=w.ev&&w.ev.sn===w.sn?w.ev:null; if(e && e.v!==2) return _fmEvTeams57(W);
  var key=w.sn+'|'+(e?'e'+(e.t?e.t.length:0):'p')+'|'+Object.keys(W.clubs).length; if(W._evT2 && W._evT2k===key) return W._evT2;
  var B=(e && e.t)?e:fmEvBuild2(W, 0); fmNvSet(W, B.nv||78); var own=fmOwner(W);
  var T=(B.t||[]).map(function(t){ var ids=t.r.concat((t.k||[]).map(function(j){ return 'm'+w.sn+'_'+t.nat+'_'+j; })), cas=ids.map(function(id){ var o=own[id], d=o&&W.clubs[o]?W.clubs[o].pl[id]:null, p=fmPlayer(id, d, 0, w.sn); return p?p.ca:60; }).sort(function(a,b){ return b-a; }).slice(0,14);
      return {nat:t.nat, nm:FM_NAT[t.nat]||t.nat, ids:ids, nr:t.r.length, str:cas.reduce(function(a,b){ return a+b; },0)/(cas.length||1)}; });
  W._evT2=T; W._evT2k=key; return T; };
function fmEvTeam(W, nat){ var T=fmEvTeams(W); for(var i=0;i<T.length;i++) if(T[i].nat===nat) return T[i]; return null; }
/* 한 나라의 선수들(경기용 — 컨디션 100 · 부상 없음) */
function fmEvPls(W, T, now, s){ var own=fmOwner(W), sn=W.world.sn, on=s!=null && fmTnNew(W, 'N'); return T.ids.map(function(id){ var o=own[id], src=o&&W.clubs[o]?W.clubs[o].pl[id]:null, d=src?{a:src.a.slice()}:{a:fmFreeDyn(id, now, sn).a}; d.c=[100,now]; d.m=75; var p=fmPlayer(id, d, now, sn); p.cond=100; p.inj=0; p.sus=0; p.sp=90; if(on) fmTnMark(W, 'N', s, p); return p; }).filter(Boolean); }
function fmEvIs2(W){ var e=fmEvNow(W); return !!(e && e.v===2); }
function fmEvOf(e){ var of={}, k; for(k in (e.pk||{})) if(e.pk[k]) of[e.pk[k]]=k; return of; }
/* v0.57.1 나라 고르기: 지망 → 배정. 고르기 시간(깨어 있는 시간으로 FM_EV_PKH2 시간) 동안 감독마다 1~3지망(ev.pf)을 내고,
   그 시간이 끝나거나 감독이 모두 내면 방금 끝난 시즌 순위가 낮은 감독부터 지망 차례대로 배정(ev.pk · ev.asg=배정 시각). 같은 순위(다른 리그)끼리는 추첨.
   지망이 모두 먼저 배정됐거나 지망을 내지 않은 감독은, 배정 뒤 남은 나라를 직접 맡을 수 있다(먼저 고른 감독 차지 · 탈락 전까지).
   ev.asg 가 없는 대회(0.57.0 에서 시작)는 예전 규칙(처음부터 먼저 고른 감독 차지) */
function fmEvNew(e){ return !!(e && e.asg!=null); }
function fmEvWishOver(W, e, now){ if(now>=e.pkEnd) return true; var hu=fmLg(W).filter(function(c){ return fmHuman(W,c); }); return hu.length>0 && hu.every(function(c){ var L=(e.pf||{})[c]; return !!(L && L.length); }); }
/* 경기를 시작해도 되는가(나라 배정이 끝났는가) */
function fmEvPkOver(W, e, now){ if(fmEvNew(e)) return e.asg>0; if(now>=e.pkEnd) return true; var hu=fmLg(W).filter(function(c){ return fmHuman(W,c); }); return hu.every(function(c){ return !!(e.pk||{})[c]; }); }
function fmEvRkIdx(W, cid){ try{ if(typeof fmMulti==='function' && fmMulti(W)) return fmRankOf(W, cid).i; return fmTable(W).findIndex(function(t){ return t.cid===cid; }); }catch(x){ return -1; } }
function fmEvAssign(W, e){ var hu=fmLg(W).filter(function(c){ return fmHuman(W,c); }), ok={}, tie={}, pk={}, got={}, taken={}; fmEvTeams(W).forEach(function(t){ ok[t.nat]=1; });
  fmShuffle(hu, fmRng('evasg|'+W.world.seed+'|'+e.sn)).forEach(function(c, i){ tie[c]=i; });
  var rk={}; hu.forEach(function(c){ rk[c]=fmEvRkIdx(W, c); }); var ord=hu.slice().sort(function(a,b){ return rk[b]-rk[a] || tie[a]-tie[b]; });
  ord.forEach(function(c){ var L=((e.pf||{})[c]||[]).filter(function(n){ return ok[n]; }); got[c]=L.length?-1:0; for(var i=0;i<L.length;i++) if(!taken[L[i]]){ taken[L[i]]=1; pk[c]=L[i]; got[c]=i+1; break; } });
  return {pk:pk, got:got, ord:ord}; }
function fmEvWish(W, me, nat, now){ var e=fmEvNow(W); if(!e || e.v!==2 || e.st!=='on' || !fmEvNew(e)) return {err:'지금은 지망을 낼 수 없습니다'}; if(e.asg>0) return {err:'배정이 끝났습니다 — 남은 나라를 직접 고르세요'}; if(!fmHuman(W,me)) return {err:'감독만 고를 수 있습니다'}; if(!fmEvTeam(W, nat)) return {err:'참가국이 아닙니다'};
  var L=((e.pf||{})[me]||[]).slice(), i=L.indexOf(nat); if(i>=0) L.splice(i,1); else { if(L.length>=FM_EV_WISH) return {err:'지망은 '+FM_EV_WISH+'개까지입니다 — 하나를 빼고 고르세요'}; L.push(nat); }
  var q={ev:{pf:{}}}; q.ev.pf[me]=L; return {list:L, patches:[{coll:'fm_world', id:'main', patch:q}]}; }
/* 같은 나라를 지망한 감독 수 {nat:n} */
function fmEvWishCnt(e){ var o={}, k; for(k in (e.pf||{})) ((e.pf||{})[k]||[]).forEach(function(n){ o[n]=(o[n]||0)+1; }); return o; }
var _fmEvSt57=fmEvSt;
fmEvSt=function(W){ var e=fmEvNow(W); if(!e) return null; if(e.v!==2) return _fmEvSt57(W); var T=fmEvTeams(W), TN=fmTnBuild(T.map(function(t){ return t.nat; }), 'N'+e.sn+'_', e.r||{}, 'ev|'+W.world.seed+'|'+e.sn);
  return {v:2, ev:e, teams:T, tn:TN, rounds:TN.stages, champ:TN.champ, of:fmEvOf(e), nSt:TN.stages.length, t0:(e.asg>0 && e.asg<e.pkEnd)?e.asg:e.pkEnd}; };
function fmEvDl(E, s){ return fmTnDl(E.t0, E.ev.end, E.nSt, s); }      /* 배정이 일찍 끝나면 그때부터 */

/* ── 대표팀 관리(club.nt): 포메이션 · 전술 · 선발 ── */
function fmNtNat(W, cid){ var e=fmEvNow(W); return (e && e.v===2 && e.pk && e.pk[cid])||''; }
function fmNtOf(W, cid){ var c=W.clubs[cid], e=fmEvNow(W), nat=fmNtNat(W, cid), t=c&&c.nt; return (nat && t && t.sn===e.sn && t.nat===nat)?t:null; }
/* 저장이 없을 때의 기본 전술: 구단 전술 그대로(v0.77 — 직접 만든 포메이션 · 역할도). 화면이 쓰는 모습 · 저장은 v77.js(fmTnView · fmTnSave) */
function fmNtTac0(W, cid){ var c=W.clubs[cid], t=Object.assign({}, FM_TAC0, (c&&c.tac)||{}); if(!FM_FORM[t.form] && !fmIsCustom(t)) t.form='4-3-3'; t.roles=Object.assign({}, FM_TN_ROLE0, t.roles||{}); t.tk={pk:'',fk:'',ck:''}; t.cap=''; delete t.gp; return t; }      /* 키커 · 주장은 구단 선수라 비운다 */
var _fmEvSide57=fmEvSide;
fmEvSide=function(W, nat, now, vsStr, f){ var e=fmEvNow(W); if(!e || e.v!==2) return _fmEvSide57(W, nat, now, vsStr); var T=fmEvTeam(W, nat); if(!T) return null; var mgr=fmEvOf(e)[nat], c=mgr&&W.clubs[mgr], pls=fmEvPls(W, T, now, f?f.s:null), nt=(c && c.nt && c.nt.sn===e.sn && c.nt.nat===nat)?c.nt:null, tac, xi=[], bn=[], by={};
  pls.forEach(function(p){ by[p.id]=p; });
  if(nt && nt.tac && (FM_FORM[nt.tac.form] || fmIsCustom(nt.tac))) tac=Object.assign({}, FM_TAC0, nt.tac);
  else if(c && !c.ai) tac=fmNtTac0(W, mgr);
  else { var sh=fmAiShape({id:'N:'+nat, tac:{form:'4-3-3'}}, pls), d=fmTop14(pls)-(vsStr||fmTop14(pls)); tac=Object.assign({}, FM_TAC0, {form:sh.form, roles:sh.roles, ment:d>=2?3:(d<=-2?1:2), press:d>=0?2:1, line:d>=2?2:(d<=-2?0:1)}); }
  if(nt && nt.xi){ xi=nt.xi.map(function(id){ return by[id]?id:null; }); if(xi.filter(Boolean).length>=8){ var inXi={}; xi.forEach(function(id){ if(id) inXi[id]=1; }); var rest=pls.filter(function(p){ return !inXi[p.id]; }).sort(function(a,b){ return b.ca-a.ca; }), gk=rest.filter(function(p){ return p.pos[0]==='GK'; })[0]; if(gk) bn.push(gk.id); rest.forEach(function(p){ if(bn.length<9 && p.pos[0]!=='GK') bn.push(p.id); }); if(nt.bn && nt.bn.length){ var bs={}; bn=nt.bn.filter(function(id){ if(!by[id] || inXi[id] || bs[id]) return false; bs[id]=1; return true; }).concat(bn.filter(function(id){ return nt.bn.indexOf(id)<0; })).slice(0,9); } } else xi=[]; }
  var S=fmSide({cid:'N:'+nat, name:T.nm, col:FM_EV_COL[nat]||'#3C4A6B', tac:tac, players:pls, xi:xi, bn:bn, auto:true, autoPick:!xi.length}); S.famT=0.9; S.nat=nat; return S; };

/* ── 시작 ── */
var _fmEvStart57=fmEvStart;
fmEvStart=function(W, now){ var H=fmEvH(W), w=W.world, B=fmEvBuild2(W, now), nm=FM_EV_KINDS[B.k].nm, end=now+H*3600000, pkEnd=Math.min(end-12*3600000, fmAwakeAt(now, FM_EV_PKH2*3600000)), ev={v:2, r77:1, sn:w.sn, k:B.k, nv:B.nv, at:now, pkEnd:pkEnd, end:end, st:'on', pk:{}, pf:{}, asg:0, r:{}, t:B.t}, when=typeof fmDueFmt==='function'?fmDueFmt(pkEnd):'';      /* 고르기 시간도 깨어 있는 시간으로 센다 */
  var cw=fmCwNew2(W, now, end), out=[{coll:'fm_world', id:'main', patch:{ev:ev, cw:cw}}];
  fmLg(W).forEach(function(c){ if(!fmHuman(W,c)) return; var ib={}; ib['mev'+w.sn]={t:now, k:'season', x:'시즌 '+w.sn+' 종료. 새 시즌 전까지 최대 '+H+'시간 동안 국가대항전('+nm+' · '+B.t.length+'개국 · 맡은 나라 우승 '+fmMoney(fmTnPzMax(fmEvPzT(B.k), B.t.length))+')과 클럽 월드컵(우승 최대 '+fmMoney(fmTnPzMax(FM_CW_PZ2, cw.t.length))+')이 열립니다. 도전 › 시즌 뒤 대회에서 맡고 싶은 나라를 1~'+FM_EV_WISH+'지망으로 고르세요'+(when?'('+when+'까지)':'')+' — 이번 시즌 순위가 낮은 감독부터 배정합니다. 두 대회가 모두 끝나면 바로 새 시즌이 시작됩니다.'}; out.push({coll:'fm_club', id:c, patch:{inbox:ib}}); });
  return out; };
/* 뛴 선수의 성장(v2): 공식 경기의 FM_EV_GK 만큼 */
function fmEvGrow2(W, M, fid, now){ if(!M) return []; var s=fmSummary(M), own=fmOwner(W), by={}, sn=W.world.sn; [0,1].forEach(function(si){ var pl=(s.pl&&s.pl[si])||{}; for(var id in pl){ var x=pl[id], o=own[id], c=o&&W.clubs[o]; if(!c || c.virt || !x || !(x.mn>0)) continue; var d=c.pl[id]; if(!fmPlOk(d)) continue;
      var p=fmPlayer(id, d, now, sn), a2=fmGrow(p, x.mn, x.rt||6, fmRng('evg|'+W.world.seed+'|'+fid+'|'+id), FM_EV_GK), np={}; if(a2) np.a=a2;
      if(typeof fmBkStep==='function' && !c.ai && x.mn>=30 && !d.bk && !fmBkOld(p)){ var st=fmBkStep(W, id, d, a2||p.a, FM_EV_GK, now); if(st){ np.dv=st.dv; if(st.bk){ np.px=st.px; np.a=st.a; np.bk=st.bk; } } }
      if(Object.keys(np).length) (by[o]=by[o]||{pl:{}}).pl[id]=np; } });
  return Object.keys(by).map(function(cid){ return {coll:'fm_club', id:cid, patch:by[cid]}; }); }
function fmGrMerge(GR, list){ list.forEach(function(g){ GR[g.id]=GR[g.id]?fmMerge(GR[g.id], g.patch):g.patch; }); }

/* ── 나라 맡기 · 경기 시작 · 자동 진행(v2) ── */
var _fmEvPick57=fmEvPick;
fmEvPick=function(W, me, nat, now){ var e=fmEvNow(W); if(e && e.v!==2) return _fmEvPick57(W, me, nat, now); if(fmEvNew(e) && !(e.asg>0)) return {err:'지금은 지망을 내는 시간입니다 — 배정이 끝난 뒤 남은 나라를 고를 수 있습니다'}; var E=fmEvSt(W); if(!E || E.ev.st!=='on') return {err:'지금은 대회 기간이 아닙니다'}; if(!fmHuman(W,me)) return {err:'감독만 고를 수 있습니다'}; if(!fmEvTeam(W, nat)) return {err:'참가국이 아닙니다'};
  if(E.of[nat] && E.of[nat]!==me) return {err:'다른 감독이 먼저 골랐습니다'}; var cur=E.ev.pk&&E.ev.pk[me]; if(cur===nat) return {err:'이미 맡은 나라입니다'};
  var played=function(n){ return E.rounds.some(function(rd){ return rd.some(function(f){ return (f.h===n||f.a===n) && f.res; }); }); }; if(cur && played(cur)) return {err:'맡은 나라가 이미 경기를 치러 바꿀 수 없습니다'}; if(!E.tn.alive[nat]) return {err:'이미 탈락한 나라입니다'};
  var q={ev:{pk:{}, pt:{}}}; q.ev.pk[me]=nat; q.ev.pt[me]=played(nat)?now:null; return {patches:[{coll:'fm_world', id:'main', patch:q}], late:played(nat)?fmEvLate(E, nat):null}; };      /* v0.78 pt: 이미 경기를 치른 나라를 도중에 맡은 시각 — 그 전 경기(코치 진행)는 내 기록에 넣지 않는다 */
/* 이 나라가 이미 치른 경기 {n, w, d, l} — 도중에 맡기 전에 보여 준다 */
function fmEvLate(E, nat){ var o={n:0, w:0, d:0, l:0}; E.rounds.forEach(function(rd){ rd.forEach(function(f){ if(!f.res || (f.h!==nat && f.a!==nat)) return; var h=f.h===nat, r=f.res, d=(h?1:-1)*(r.hg-r.ag); if(!d && r.pk) d=(r.pk[0]-r.pk[1])*(h?1:-1); o.n++; o[d>0?'w':(d<0?'l':'d')]++; }); }); return o; }
var _fmEvPlay57=fmEvPlay;
fmEvPlay=function(W, me, fid, now){ var e=fmEvNow(W); if(e && e.v!==2) return _fmEvPlay57(W, me, fid, now); var E=fmEvSt(W); if(!E || E.ev.st!=='on') return {err:'지금은 대회 기간이 아닙니다'}; var nat=E.ev.pk&&E.ev.pk[me], f=fmTnFind(E.tn, fid);
  if(!f || !f.h || !f.a) return {err:'아직 상대가 정해지지 않았습니다'}; if(f.res) return {err:'이미 끝난 경기입니다'}; if(!fmEvPkOver(W, E.ev, now)) return {err:'나라 배정이 끝난 뒤에 시작할 수 있습니다'}; if(!nat || (f.h!==nat && f.a!==nat)) return {err:'내가 맡은 나라의 경기가 아닙니다'}; if(!f.ready) return {err:'아직 상대가 정해지지 않았습니다'};
  var bz=fmTnBusy(E.ev, fid, me, now); if(bz) return bz; var res=fmEvRun(W, f, now, me); if(!res) return {err:'경기를 시작할 수 없습니다'}; var q={ev:{r:{}}}; q.ev.r[fid]=res; return {res:res, patches:[{coll:'fm_world', id:'main', patch:q}].concat(fmEvGrow2(W, fmEvRun.M, fid, now))}; };
/* 국가대항전 자동 진행 → {wp:{ev:…, hist?}, clubs:{cid:patch}, any} */
function fmEvTick2(W, now, cap){ var e=fmEvNow(W), out={wp:{}, clubs:{}, any:false, n:0}; if(!e || e.v!==2 || e.st!=='on') return out; var add={}, W2={world:Object.assign({}, W.world, {ev:Object.assign({}, e, {r:Object.assign({}, e.r||{})})}), clubs:W.clubs, market:W.market, res:W.res}, E=null, guard=0;
  if(fmEvNew(e) && !(e.asg>0)){ if(!fmEvWishOver(W, e, now)) return out; var A=fmEvAssign(W, e); W2.world.ev.pk=A.pk; W2.world.ev.asg=now; out.wp.ev={pk:A.pk, asg:now}; out.any=true;      /* 지망 → 배정 */
    A.ord.forEach(function(c){ var g=A.got[c], nat=A.pk[c], p={inbox:{}}; p.inbox['mevp'+e.sn]={t:now, k:'season', x:g>0?'국가대항전 배정 — '+(FM_NAT[nat]||nat)+'('+g+'지망)을 맡았습니다. 도전 › 시즌 뒤 대회 › 전술 · 선발에서 포메이션과 선발을 정하세요.':(g<0?'국가대항전 배정 — 지망한 나라를 모두 순위가 더 낮은 감독이 먼저 배정받았습니다. 참가국에서 남은 나라를 직접 고를 수 있습니다.':'국가대항전 배정이 끝났습니다 — 지망을 내지 않았습니다. 참가국에서 남은 나라를 직접 고를 수 있습니다.')}; out.clubs[c]=p; }); }
  else if(!fmEvPkOver(W, e, now)) return out;
  while(guard++<12){ E=fmEvSt(W2); if(E.tn.open<0) break; var did=false;
    E.rounds.forEach(function(rd, s){ var dl=fmEvDl(E, s), last=s===E.nSt-1; rd.forEach(function(f){ if(!f.ready || f.res || out.n>=cap) return; var hu=E.of[f.h]||E.of[f.a]; if(hu && (fmTnHot(e, f.fid, now) || (now<dl && !fmTnGone(e, f.fid, now)))) return; var res=fmEvRun(W2, f, now, 'auto'); if(!res) return; res=fmTnPack(res, !!hu || last); add[f.fid]=res; W2.world.ev.r[f.fid]=res; did=true; out.n++; fmGrMerge(out.clubs, fmEvGrow2(W, fmEvRun.M, f.fid, now)); }); });
    if(!did || out.n>=cap) break; }
  if(out.n){ out.any=true; out.wp.ev=Object.assign(out.wp.ev||{}, {r:add}); }
  E=fmEvSt(W2);
  if(E && E.champ){ out.any=true; out.wp.ev=Object.assign(out.wp.ev||{}, {st:'done', champ:E.champ}); var S=E.rounds, fin=S[S.length-1][0], ru=fin.win===fin.h?fin.a:fin.h, semi=[]; S[S.length-2].forEach(function(f){ semi.push(f.win===f.h?f.a:f.h); }); var nmOf=function(n){ return FM_NAT[n]||n; }, hist={}; hist['s'+e.sn]={ev:{champ:E.champ, k:e.k, mgr:E.of[E.champ]?W.clubs[E.of[E.champ]].mgr.n:''}, evr:fmEvrHist(W, 'N', E)}; out.wp.hist=hist;
    fmLg(W).forEach(function(c){ if(!fmHuman(W,c)) return; var nat=(e.pk||{})[c], P=nat?fmTnPrize(E.tn, nat, fmEvPzT(e.k)):null, amt=P?P.amt:0, p={inbox:{}};      /* v0.58 실제 대회 상금 구조 */
      p.inbox['mevd'+e.sn]={t:now, k:'season', x:FM_EV_KINDS[e.k].nm+' 우승 — '+nmOf(E.champ)+(E.of[E.champ]?' ('+W.clubs[E.of[E.champ]].mgr.n+' 감독)':'')+'. 결승 '+nmOf(fin.h)+' '+fin.res.hg+' : '+fin.res.ag+' '+nmOf(fin.a)+(fin.res.pk?' (PK '+fin.res.pk[0]+'-'+fin.res.pk[1]+')':'')+(amt?' · '+nmOf(nat)+' '+P.reach+(P.fin==='ch'?' 우승':(P.fin==='ru'?' 준우승':''))+' — 내 상금 '+fmMoney(amt):'')};
      if(amt){ p.led={}; p.led['ev|'+e.sn]=amt; } out.clubs[c]=out.clubs[c]?fmMerge(out.clubs[c], p):p; }); }
  return out; }

/* ── 클럽 월드컵(v2) ── */
function fmCwTeams2(W){ var w=W.world, out=[]; if(fmMulti(W)){ fmVInject(W); var Ts=w.lgs.map(function(L, li){ return fmTable(W, li); }), rk=0; while(out.length<32 && rk<FM_LG_N){ Ts.forEach(function(T){ if(out.length<32 && T[rk]) out.push(T[rk].cid); }); rk++; } }
  else { var T=fmTable(W).map(function(t){ return t.cid; }), nx=(typeof FM_XC!=='undefined')?FM_XC.length:0, size=T.length+nx>=32?32:(T.length+nx>=24?24:(T.length+nx>=16?16:8)), xn=Math.min(nx, Math.max(4, size-T.length)); if(typeof fmXInject==='function') fmXInject(W); out=T.slice(0, size-xn); for(var i=0;i<xn && out.length<size;i++) if(W.clubs['x'+i]) out.push('x'+i); }
  var n=out.length>=32?32:(out.length>=24?24:(out.length>=16?16:(out.length>=8?8:0))), st={}; out=out.slice(0, n); out.forEach(function(id){ st[id]=fmStrength(W, id, 0); });
  return out.sort(function(a,b){ return st[b]-st[a] || (a<b?-1:1); }); }
function fmCwNew2(W, now, end){ return {v:2, r77:1, sn:W.world.sn, at:now, end:end, st:'on', t:fmCwTeams2(W), r:{}}; }
var _fmCwSt57=fmCwSt;
fmCwSt=function(W){ var c=fmCwNow(W); if(!c) return null; if(c.v!==2) return _fmCwSt57(W); if(!c.t || !FM_TN_FMT[c.t.length]) return null; if(fmMulti(W)) fmVInject(W); else if(typeof fmXInject==='function') fmXInject(W);
  var TN=fmTnBuild(c.t, 'K'+c.sn+'_', c.r||{}, 'cw|'+W.world.seed+'|'+c.sn); return {v:2, cw:c, tn:TN, rounds:TN.stages, champ:TN.champ, nSt:TN.stages.length}; };
function fmCwDl(S, s){ return fmTnDl(S.cw.at, S.cw.end, S.nSt, s); }
var _fmCwPlay57=fmCwPlay;
fmCwPlay=function(W, me, fid, now){ var c=fmCwNow(W); if(c && c.v!==2) return _fmCwPlay57(W, me, fid, now); var S=fmCwSt(W); if(!S || S.cw.st!=='on') return {err:'지금은 대회 기간이 아닙니다'}; var f=fmTnFind(S.tn, fid);
  if(!f || !f.h || !f.a) return {err:'아직 상대가 정해지지 않았습니다'}; if(f.res) return {err:'이미 끝난 경기입니다'}; if(f.h!==me && f.a!==me) return {err:'내 구단의 경기가 아닙니다'}; if(!f.ready) return {err:'아직 상대가 정해지지 않았습니다'};
  var bz=fmTnBusy(S.cw, fid, me, now); if(bz) return bz; var res=fmCwRun(W, f, now, me); if(!res) return {err:'경기를 시작할 수 없습니다'}; var q={cw:{r:{}}}; q.cw.r[fid]=res; return {res:res, patches:[{coll:'fm_world', id:'main', patch:q}].concat(fmEvGrow2(W, fmCwRun.M, fid, now))}; };
function fmCwTick2(W, now, cap){ var c=fmCwNow(W), out={wp:{}, clubs:{}, any:false, n:0}; if(!c || c.v!==2 || c.st!=='on') return out; var add={}, W2={world:Object.assign({}, W.world, {cw:Object.assign({}, c, {r:Object.assign({}, c.r||{})})}), clubs:W.clubs, market:W.market, res:W.res}, S=null, guard=0;
  while(guard++<12){ S=fmCwSt(W2); if(!S) return out; if(S.tn.open<0) break; var did=false;
    S.rounds.forEach(function(rd, s){ var dl=fmCwDl(S, s), last=s===S.nSt-1; rd.forEach(function(f){ if(!f.ready || f.res || out.n>=cap) return; var hu=fmHuman(W,f.h)||fmHuman(W,f.a); if(hu && (fmTnHot(c, f.fid, now) || (now<dl && !fmTnGone(c, f.fid, now)))) return; var res=fmCwRun(W2, f, now, 'auto'); if(!res) return; res=fmTnPack(res, hu || last); add[f.fid]=res; W2.world.cw.r[f.fid]=res; did=true; out.n++; fmGrMerge(out.clubs, fmEvGrow2(W, fmCwRun.M, f.fid, now)); }); });
    if(!did || out.n>=cap) break; }
  if(out.n){ out.any=true; out.wp.cw={r:add}; S=fmCwSt(W2); }
  if(S && S.champ){ out.any=true; out.wp.cw=Object.assign(out.wp.cw||{}, {st:'done', champ:S.champ}); var R=S.rounds, fin=R[R.length-1][0], ru=fin.win===fin.h?fin.a:fin.h, semi=[]; R[R.length-2].forEach(function(f){ semi.push(f.win===f.h?f.a:f.h); }); var nmOf=function(id){ return (W.clubs[id]||{nm:id}).nm; }, hist={}; hist['s'+c.sn]={cw:{champ:S.champ, nm:nmOf(S.champ)}, evr:fmEvrHist(W, 'K', S)}; out.wp.hist=hist;
    fmLg(W).forEach(function(cid){ var cl=W.clubs[cid]; if(!cl || cl.virt) return; var inIt=c.t.indexOf(cid)>=0, P=inIt?fmTnPrize(S.tn, cid, FM_CW_PZ2):null, amt=P?P.amt:0, p={};      /* v0.58 실제 대회 상금 구조 · 참가한 실구단 모두(AI 포함) */
      if(amt){ p.led={}; p.led['cw|'+c.sn]=amt; }
      if(fmHuman(W,cid)){ p.inbox={}; p.inbox['mcwd'+c.sn]={t:now, k:'season', x:'클럽 월드컵 우승 — '+nmOf(S.champ)+'. 결승 '+nmOf(fin.h)+' '+fin.res.hg+' : '+fin.res.ag+' '+nmOf(fin.a)+(fin.res.pk?' (PK '+fin.res.pk[0]+'-'+fin.res.pk[1]+')':'')+(amt?' · 내 구단 '+P.reach+(P.fin==='ch'?' 우승':(P.fin==='ru'?' 준우승':''))+' — 상금 '+fmMoney(amt)+'(참가 '+fmMoney(P.p)+(P.wd?' · 승무 '+fmMoney(P.wd):'')+(P.st.length?' · '+P.st.map(function(x){ return x[0]+' '+fmMoney(x[1]); }).join(' · '):'')+')':'')}; }
      if(Object.keys(p).length) out.clubs[cid]=out.clubs[cid]?fmMerge(out.clubs[cid], p):p; }); }
  return out; }
/* 두 대회의 자동 진행을 한 묶음으로(한 번에 최대 FM_EV_CAP 경기씩 — 화면이 멈추지 않게 나눠서) */
var _fmEvTick57=fmEvTick;
fmEvTick=function(W, now){ var e=fmEvNow(W); if(!e || e.v!==2) return _fmEvTick57(W, now); var a=fmEvTick2(W, now, FM_EV_CAP), b=fmCwTick2(W, now, FM_EV_CAP); if(!a.any && !b.any) return [];
  var wp=fmMerge(fmMerge({}, a.wp), b.wp), out=[{coll:'fm_world', id:'main', patch:wp}], cl={}, k; for(k in a.clubs) cl[k]=a.clubs[k]; for(k in b.clubs) cl[k]=cl[k]?fmMerge(cl[k], b.clubs[k]):b.clubs[k];
  for(k in cl) out.push({coll:'fm_club', id:k, patch:cl[k]}); return out; };
/* 시즌 넘김 문지기(v2): 두 대회가 모두 끝나면 바로 넘긴다 */
var _fmEvGate57=fmEvGate;
fmEvGate=function(W, now){ var H=fmEvH(W); if(!(H>0)) return null; var e=fmEvNow(W); if(!e) return {patches:fmEvStart(W, now)}; if(e.v!==2) return _fmEvGate57(W, now);
  var ps=fmEvTick(W, now); if(ps.length) return {patches:ps}; var c=fmCwNow(W); if(e.st==='done' && (!c || c.st==='done' || !fmCwSt(W))) return null; if(now>=e.end+3600000) return null; return {wait:1, end:e.end}; };
/* 내가 지금 치를 수 있는 대회 경기 [{k:'N'|'K', f, dl}] */
function fmEvMine(W, me, now){ var out=[], E=fmEvSt(W); if(E && E.v===2 && E.ev.st==='on' && fmEvPkOver(W, E.ev, now)){ var nat=(E.ev.pk||{})[me]; if(nat) E.rounds.forEach(function(rd){ rd.forEach(function(f){ if(f.ready && !f.res && (f.h===nat||f.a===nat)) out.push({k:'N', f:f, dl:fmEvDl(E, f.s)}); }); }); }
  var S=fmCwSt(W); if(S && S.v===2 && S.cw.st==='on') S.rounds.forEach(function(rd){ rd.forEach(function(f){ if(f.ready && !f.res && (f.h===me||f.a===me)) out.push({k:'K', f:f, dl:fmCwDl(S, f.s)}); }); }); return out; }
/* 내 구단 선수의 대표팀 차출 [{nat, nm, ids, alive, mine}] */
function fmEvCalls(W, me){ var e=fmEvNow(W); if(!e || e.v!==2) return []; var c=W.clubs[me], E=fmEvSt(W), out=[]; if(!c) return out; E.teams.forEach(function(t){ var ids=t.ids.filter(function(id){ return c.pl && fmPlOk(c.pl[id]); }); if(ids.length) out.push({nat:t.nat, nm:t.nm, ids:ids, alive:!!E.tn.alive[t.nat] && !E.champ || E.champ===t.nat, mgr:E.of[t.nat]||''}); }); return out.sort(function(a,b){ return b.ids.length-a.ids.length; }); }

/* ── 리그 여러 개: 리그마다 리그컵 ── */
var _fmNewWorld57=fmNewWorld; fmNewWorld=function(seed, size, now, lgs){ var D=_fmNewWorld57(seed, size, now, lgs); if(D.world.lgs && D.world.lgs.length){ var W0={world:D.world, clubs:{}}; D.world.cup=fmCupOrderM(W0, fmRng('cup|'+D.world.seed+'|1')); D.world.cupL=1; } return D; };
/* 가상 구단끼리의 컵 경기: 빠른 결과(비기면 승부차기) */
function fmVQuickCup(W, t, now){ var x=fmVQuick(W, {fid:t.fid, h:t.h, a:t.a}, now); if(x.win===-1){ var r=fmRng('vqc|'+W.world.seed+'|'+W.world.sn+'|'+t.fid), hw=r()<0.5; x.pk=hw?[5,4]:[4,5]; x.win=hw?0:1; } return x; }
var _fmAutoSim57=fmAutoSim; fmAutoSim=function(W, now, limit){ if(!fmCupMulti(W) || !fmLg(W).some(function(c){ return fmHuman(W,c); })) return _fmAutoSim57(W, now, limit); fmVInject(W); var q={}, nq=0, w=W.world;
  fmCup(W).forEach(function(rd){ rd.forEach(function(t){ if(nq>=FM_VQ_MAX || t.bye || t.res || !t.h || !t.a || !fmIsV(t.h) || !fmIsV(t.a)) return; q[t.fid]=fmVQuickCup(W, t, now); nq++; }); });
  var W2=nq?Object.assign({}, W, {res:Object.assign({}, W.res, {r:Object.assign({}, (W.res&&W.res.r)||{}, q)})}):W, out=_fmAutoSim57(W2, now, limit);
  if(nq){ var rp=null; out.forEach(function(p){ if(p.coll==='fm_res' && p.id==='s'+w.sn) rp=p; }); if(rp) rp.patch.r=Object.assign({}, q, rp.patch.r||{}); else out.unshift({coll:'fm_res', id:'s'+w.sn, patch:{r:q}}); }
  return out; };

/* ── 데이터 허브: 리그 경기 기록으로 본 내 팀(경기당) — 리그 평균 · 순위와 견준다 ── */
var FM_DH=[['gf','득점',1],['ga','실점',-1],['xg','기대 득점',1],['xga','기대 실점',-1],['sh','슈팅',1],['sot','유효 슈팅',1],['sha','허용 슈팅',-1],['pos','점유율 %',1],['co','코너킥',1],['fo','파울',-1]];
function fmDataHub(W, cid){ var li=(typeof fmMulti==='function' && fmMulti(W))?fmLi(W, cid):null, ids=(li!=null)?fmLgAll(W, li):fmLg(W), R=(W.res&&W.res.r)||{}, S={}, z=function(){ return {n:0, gf:0, ga:0, xg:0, xga:0, sh:0, sot:0, sha:0, pos:0, co:0, fo:0}; }; ids.forEach(function(id){ S[id]=z(); });
  for(var fid in R){ if(fid.charAt(0)!=='L') continue; var x=R[fid], st=x&&x.st; if(!x || !Array.isArray(st) || st.length<11) continue; [[x.h,0],[x.a,1]].forEach(function(p){ var s=S[p[0]], a=p[1]; if(!s) return; s.n++; s.gf+=a?x.ag:x.hg; s.ga+=a?x.hg:x.ag; s.xg+=st[5+a]/100; s.xga+=st[6-a]/100; s.sh+=a?st[3]:st[1]; s.sot+=a?st[4]:st[2]; s.sha+=a?st[1]:st[3]; s.pos+=a?100-st[0]:st[0]; s.co+=st[7+a]; s.fo+=st[9+a]; }); }
  var me=S[cid]; if(!me || !me.n) return {n:0, rows:[], li:li};
  var has=ids.filter(function(id){ return S[id].n>0; }), rows=FM_DH.map(function(d){ var k=d[0], v=me[k]/me.n, vals=has.map(function(id){ return S[id][k]/S[id].n; }), avg=vals.reduce(function(a,b){ return a+b; },0)/vals.length, better=vals.filter(function(o){ return d[2]>0?o>v+1e-9:o<v-1e-9; }).length;
      return {k:k, nm:d[1], dir:d[2], v:v, avg:avg, rk:better+1, of:has.length, min:Math.min.apply(null, vals), max:Math.max.apply(null, vals)}; });
  return {n:me.n, rows:rows, li:li, of:has.length, fin:(me.gf-me.xg)/me.n, def:(me.xga-me.ga)/me.n}; }

/* ───────── v0.60 경기 체감: 코치 리뷰 · 운 지표 · 지시 효과 · AI 구단 컨디션 · 코치 대행 ─────────
   경기 결과를 계산하는 식은 바꾸지 않는다 — 엔진이 실제로 쓰는 값을 모아 보여 줄 뿐이다(engine.js fmDrainMin · fmChWs 는 원래 식을 함수로 뺀 것).
   규칙이 바뀌는 것은 둘: ① AI 구단 컨디션(감독과 맞붙는 공식 경기에서 일정대로 지친다) ② 코치 대행(서버가 경기권으로 다음 공식 경기를 치른다).
   둘 다 가이드 · 업데이트 표에 알린다. */

/* ══════════ 1. 코치 리뷰 ══════════
   결과에 rv(작은 숫자 묶음)를 같이 저장해 지난 경기에서도 볼 수 있다 — AI 끼리의 경기(by 'ai')에는 넣지 않는다.
   rv = [중원H, 중원A, 공격H, 공격A, 수비H, 수비A (경기 평균 ×10), 킥오프 컨디션H, 종료 컨디션H, 킥오프A, 종료A (필드 선수 평균),
         지시H, 지시A (FM_TAC_KEYS 순서 숫자열), 슈팅 유형H, 골 유형H, 슈팅 유형A, 골 유형A (FM_CH_TYPES 순서 36진수 한 글자씩)] */
var FM_RV_KR={through:'스루패스', cross:'크로스', dribble:'드리블 돌파', long:'중거리 슛', counter:'역습', corner:'코너킥', fk:'프리킥', pen:'페널티킥'};
var FM_RV_SHOT={goal:1, save:1, block:1, post:1, miss:1};
function fmRvPack(M){ if(!M || !M.rs || !M.rn || !M.c0) return null; var n=M.rn, r10=function(v){ return Math.round(v*10); }, z=function(){ return [0,0,0,0,0,0,0,0]; }, sh=[z(),z()], gl=[z(),z()];
  M.ev.forEach(function(e){ if(!FM_RV_SHOT[e.t] || e.ty==null || (e.s!==0 && e.s!==1)) return; var i=FM_CH_TYPES.indexOf(e.ty); if(i<0) return; sh[e.s][i]++; if(e.t==='goal') gl[e.s][i]++; });
  var d36=function(a){ return a.map(function(v){ return Math.min(35, v).toString(36); }).join(''); }, tac=function(S){ return FM_TAC_KEYS.map(function(k){ return fmClamp(Math.round(+S.tac[k]||0), 0, 9); }).join(''); };
  return [r10(M.rs[0][0]/n), r10(M.rs[1][0]/n), r10(M.rs[0][1]/n), r10(M.rs[1][1]/n), r10(M.rs[0][2]/n), r10(M.rs[1][2]/n), Math.round(M.c0[0]), Math.round(fmOnCond(M.T[0])), Math.round(M.c0[1]), Math.round(fmOnCond(M.T[1])), tac(M.T[0]), tac(M.T[1]), d36(sh[0]), d36(gl[0]), d36(sh[1]), d36(gl[1])]; }
function fmRvRead(x){ var v=x&&x.rv; if(!Array.isArray(v) || v.length<16) return null; var d=function(s){ var o=[]; s=String(s||''); for(var i=0;i<FM_CH_TYPES.length;i++) o.push(parseInt(s.charAt(i),36)||0); return o; }, t=function(s){ var o={}; s=String(s||''); FM_TAC_KEYS.forEach(function(k,i){ o[k]=+s.charAt(i)||0; }); return o; };
  return {ctrl:[v[0]/10,v[1]/10], att:[v[2]/10,v[3]/10], def:[v[4]/10,v[5]/10], c0:[+v[6]||0,+v[8]||0], c1:[+v[7]||0,+v[9]||0], tac:[t(v[10]),t(v[11])], sh:[d(v[12]),d(v[14])], gl:[d(v[13]),d(v[15])]}; }
var _ro60=fmResOf; fmResOf=function(M, fid, now, by){ var o=_ro60(M, fid, now, by); if(by!=='ai'){ try{ var rv=fmRvPack(M); if(rv) o.rv=rv; }catch(e){} } return o; };

/* 내용 기준 기대 승률: 두 팀의 기대 득점을 평균으로 하는 푸아송 분포끼리 견준다 → [승, 무, 패] */
function fmXp(a, b){ a=Math.max(.02, +a||0); b=Math.max(.02, +b||0); var pa=[], pb=[], fa=Math.exp(-a), fb=Math.exp(-b), i, j, w=0, d=0, l=0;
  for(i=0;i<=10;i++){ pa.push(fa); fa=fa*a/(i+1); pb.push(fb); fb=fb*b/(i+1); }
  for(i=0;i<=10;i++) for(j=0;j<=10;j++){ var p=pa[i]*pb[j]; if(i>j) w+=p; else if(i===j) d+=p; else l+=p; }
  var t=w+d+l; return [w/t, d/t, l/t]; }
/* 한 경기의 기대 승점 · 실제 승점 (si: 0 홈 · 1 원정) */
function fmXpts(x, si){ var st=x&&x.st; if(!st || st[5]==null || st[6]==null) return null; var xg=[st[5]/100, st[6]/100], p=fmXp(xg[si], xg[1-si]); return {p:p, x:3*p[0]+p[1], pts:x.win===si?3:(x.win===-1?1:0), xg:xg}; }
/* 리그 표의 운: 구단마다 실제 승점 − 기대 승점 (리그 경기만) */
function fmLuckTable(W, li){ var T={}, fx=fmFixtures(W); if(W.world.lgs && W.world.lgs.length){ li=li>0?li:0; fx=fx.filter(function(f){ return f.lg===li; }); }
  fx.forEach(function(f){ var x=fmRes(W, f.fid); if(!x) return; [x.h, x.a].forEach(function(cid, si){ var q=fmXpts(x, si); if(!q) return; var t=T[cid]||(T[cid]={cid:cid, n:0, pts:0, x:0, xgf:0, xga:0}); t.n++; t.pts+=q.pts; t.x+=q.x; t.xgf+=q.xg[si]; t.xga+=q.xg[1-si]; }); });
  return Object.keys(T).map(function(k){ var t=T[k]; t.luck=t.pts-t.x; return t; }).sort(function(a,b){ return b.x-a.x || (a.cid<b.cid?-1:1); }); }

/* 리뷰 내용: {res, p:[승,무,패], luck(골), sum, lines:[{s:+1 좋음 · -1 나쁨 · 0, t}], tips:[문장]} — 문장의 수치는 모두 엔진 식 그대로(test/v60.js 가 엔진과 견준다) */
function fmRvView(x, si){ if(!x || !x.st || x.st[5]==null) return null; var st=x.st, oi=1-si, pos=si?100-st[0]:st[0], sh=si?[st[3],st[1]]:[st[1],st[3]], xg=[st[5]/100, st[6]/100], g=[x.hg, x.ag], rc=[+st[13]||0, +st[14]||0], p=fmXp(xg[si], xg[oi]), V=fmRvRead(x), L=[], tips=[];
  var f1=function(v){ return (Math.round(v*10)/10).toFixed(1); }, res=x.win===si?'w':(x.win===-1?'d':'l'), fin=g[si]-xg[si], kp=xg[oi]-g[oi], luck=fin+kp, add=function(w, s, t){ L.push({w:Math.abs(w), s:s, t:t}); }, pc=function(c){ return Math.round((0.72+0.28*c/100)*100); };
  if(pos>=55) add((pos-50)/7, 1, '중원을 장악했습니다 — 점유율 '+pos+'%'+(V?' (중원 지표 '+Math.round(V.ctrl[si])+' : '+Math.round(V.ctrl[oi])+')':''));
  else if(pos<=45) add((50-pos)/7, -1, '중원 싸움에서 밀렸습니다 — 점유율 '+pos+'%'+(V?' (중원 지표 '+Math.round(V.ctrl[si])+' : '+Math.round(V.ctrl[oi])+')':''));
  var dx=xg[si]-xg[oi];
  if(dx>=.35) add(dx/.45, 1, '더 좋은 기회를 만들었습니다 — 기대 득점 '+f1(xg[si])+' : '+f1(xg[oi])+' (슈팅 '+sh[0]+' : '+sh[1]+')');
  else if(dx<=-.35) add(-dx/.45, -1, '상대에게 더 좋은 기회를 내줬습니다 — 기대 득점 '+f1(xg[si])+' : '+f1(xg[oi])+' (슈팅 '+sh[0]+' : '+sh[1]+')');
  if(fin<=-.7) add(-fin/.6, -1, '결정력이 아쉬웠습니다 — 기대 득점 '+f1(xg[si])+'에서 '+g[si]+'골'); else if(fin>=.7) add(fin/.6, 1, '결정력이 좋았습니다 — 기대 득점 '+f1(xg[si])+'에서 '+g[si]+'골');
  if(kp<=-.7) add(-kp/.6, -1, '상대의 마무리가 날카로웠습니다 — 내준 기대 득점 '+f1(xg[oi])+', 실점 '+g[oi]+'골'); else if(kp>=.7) add(kp/.6, 1, '골키퍼와 수비가 버텼습니다 — 내준 기대 득점 '+f1(xg[oi])+', 실점 '+g[oi]+'골');
  if(V){ var cm=V.c1[si], co=V.c1[oi];
    if(cm>0 && co>0 && cm<=64 && cm<=co-6) add((co-cm)/7, -1, '후반 체력에서 밀렸습니다 — 평균 컨디션 '+V.c0[si]+' → '+cm+' (상대 '+V.c0[oi]+' → '+co+'). 컨디션 '+cm+'이면 능력의 '+pc(cm)+'%만 나옵니다');
    else if(cm>0 && co>0 && co<=64 && co<=cm-6) add((cm-co)/9, 1, '체력에서 앞섰습니다 — 평균 컨디션 '+V.c0[si]+' → '+cm+' (상대 '+V.c0[oi]+' → '+co+')');
    var top=function(a){ var bi=-1, bv=0; a.forEach(function(v,i){ if(v>bv){ bv=v; bi=i; } }); return bi<0?null:{k:FM_CH_TYPES[bi], n:bv}; }, tc=top(V.gl[oi]), ts=top(V.gl[si]);
    if(tc && tc.n>=2) add(tc.n*.9, -1, '실점 '+g[oi]+'골 중 '+tc.n+'골이 '+FM_RV_KR[tc.k]+'에서 나왔습니다');
    if(ts && ts.n>=2) add(ts.n*.6, 1, '득점 '+g[si]+'골 중 '+ts.n+'골이 '+FM_RV_KR[ts.k]+'에서 나왔습니다'); }
  if(rc[si]>0) add(2.2, -1, '퇴장으로 수적 열세였습니다 — 한 명이 빠지면 우리 기회 −7% · 상대 기회 +9%');
  else if(rc[oi]>0) add(1.6, 1, '상대 퇴장으로 수적 우세였습니다 — 상대 기회 −7% · 우리 기회 +9%');
  L.sort(function(a,b){ return b.w-a.w; }); L=L.slice(0, 4);
  if(!L.length) L.push({w:0, s:0, t:'팽팽한 경기였습니다 — 점유율 '+pos+'% · 기대 득점 '+f1(xg[si])+' : '+f1(xg[oi])});
  var sum= res==='l'?(p[0]>=.45?'내용은 앞섰지만 결과가 따르지 않았습니다.':(p[2]>=.5?'내용에서도 밀린 경기였습니다.':'작은 차이가 승부를 갈랐습니다.'))
         : res==='w'?(p[0]<.3?'내용에서는 밀렸지만 결과를 가져왔습니다.':(p[0]>=.45?'내용도 결과도 앞선 경기였습니다.':'근소한 차이를 살려 이겼습니다.'))
         : (p[0]>=.5?'이길 만한 내용이었지만 비겼습니다.':(p[2]>=.5?'밀리는 내용에서 승점을 지켰습니다.':'서로 비슷했던 경기입니다.'));
  if(V){ var tm=V.tac[si], cg=V.gl[oi], cs=V.sh[oi], KR=FM_TAC_KR;
    if((cg[4]>=1 || cs[4]>=3) && tm.dtrans!==2) tips.push((cg[4]?'상대 역습에 실점했습니다(슈팅 '+cs[4]+'회 · '+cg[4]+'골)':'상대에게 역습을 여러 번 내줬습니다(슈팅 '+cs[4]+'회)')+'. 수비 전환 「'+KR.dtrans[1][2]+'」는 상대 기회 가운데 역습의 비중을 약 40% 줄입니다'+(tm.dtrans===0?' — 지금의 「'+KR.dtrans[1][0]+'」은 약 12% 늘립니다':'')+'.');
    if((cg[0]>=1 || cs[0]>=4) && tm.line===2) tips.push('수비 라인 「'+KR.line[1][2]+'」는 상대 기회 가운데 스루패스의 비중을 약 30% 늘립니다(슈팅 '+cs[0]+'회'+(cg[0]?' · '+cg[0]+'골':'')+'). 「'+KR.line[1][1]+'」으로 내려 보세요.');
    if((cg[3]>=1 || cs[3]>=4) && tm.line===0) tips.push('수비 라인 「'+KR.line[1][0]+'」는 상대 기회 가운데 중거리 슛의 비중을 약 50% 늘립니다(슈팅 '+cs[3]+'회'+(cg[3]?' · '+cg[3]+'골':'')+').');
    if(pos<=44){ if(tm.pass===2) tips.push('패스 「'+KR.pass[1][2]+'」는 중원 지표를 5% 낮춥니다 — 「'+KR.pass[1][0]+'」는 4% 올립니다.'); else if(tm.press<2 && V.c1[si]>=68) tips.push('압박을 한 단계 올리면 중원 지표가 5% 오릅니다(분당 체력 소모 +0.05).'); }
    if(V.c1[si]>0 && V.c1[si]<=60){ var sv=(tm.press===2?4.5:0)+(tm.tempo===2?3.6:0)+(tm.dtrans===0?3.15:0); if(sv>0) tips.push('체력이 바닥났습니다(종료 때 평균 '+V.c1[si]+'). '+[tm.press===2?'압박':'', tm.tempo===2?'템포':'', tm.dtrans===0?'수비 전환':''].filter(Boolean).join(' · ')+'을 한 단계 낮추면 90분 동안 컨디션을 약 '+f1(sv)+' 덜 씁니다.'); }
    if(xg[si]<.9 && tm.ment<=2 && res!=='w') tips.push('기회가 적었습니다. 멘탈리티를 한 단계 올리면 공격 지표 +5%(우리 기회 약 +15%) · 수비 지표 −4%(상대 기회 약 +12%)입니다.');
    if(rc[si]>0 && tm.tackle===2) tips.push('태클 「'+KR.tackle[1][2]+'」는 파울을 30%, 경고 확률을 35% 늘립니다.'); }
  if(!tips.length){ if(luck<=-.8 && res!=='w') tips.push(p[0]>=p[2]?'전술보다 결정력과 운의 문제였습니다 — 같은 내용이면 이길 때가 더 많습니다.':'운이 따르지 않은 면이 큽니다 — 같은 내용이라면 보통은 이보다 나은 결과가 나옵니다.'); else if(res==='w' && p[0]>=.45) tips.push('지금 전술이 잘 맞았습니다.'); }
  return {res:res, p:p, luck:luck, sum:sum, lines:L, tips:tips.slice(0, 2), pos:pos, xg:[xg[si], xg[oi]], g:[g[si], g[oi]], full:!!V}; }

/* ══════════ 2. 지시 효과 (화면 이름 — 0~100 점수인 「전술 효과」와 구분) ══════════
   S1: 지금 지시로 만든 내 팀 · S0: 같은 선수 · 같은 자리에 지시만 「균형」(FM_TAC0)으로 둔 팀 (둘 다 fmRate 를 거친 것).
   상대는 나와 같은 전력 · 균형 전술이라고 보고(S0 을 상대 자리에 세운다) 엔진 식으로 견준다 */
function fmTacBase(tac){ var t=Object.assign({}, tac||{}); FM_TAC_KEYS.forEach(function(k){ t[k]=FM_TAC0[k]; }); return t; }
function fmTacFx(S1, S0){ var R1=S1.R, R0=S0.R, t=S1.tac, gkF=function(v){ return v===0?1.03:(v===2?0.985:1); }, rc=R1.ctrl/R0.ctrl*gkF(t.gk), ra=R1.att/R0.att, rd=R1.def/R0.def;
  var dr=function(S){ var s=0, n=0; S.on.forEach(function(x){ if(x && x.pos!=='GK'){ s+=fmDrainMin(S, x); n++; } }); return n?s/n*90:0; }, nz=function(a){ var s=0; a.forEach(function(v){ s+=v; }); return a.map(function(v){ return v/(s||1); }); };
  var fin=t.final===0?0.93:(t.final===2?1.07:1), q=t.final===0?1.09:(t.final===2?0.95:1), pe=Math.pow(rc, FM_K.pe);
  var mine=fmChWs(S1, S0), mine0=fmChWs(S0, S0), opp=fmChWs(S0, S1);
  return {ctrl:rc, att:ra, def:rd, poss:pe/(pe+1), myCh:Math.pow(ra, FM_K.ce)*fin*(FM_E2?1-FM_E2K.MY*fmBlk(S1):1), opCh:Math.pow(1/rd, FM_K.ce)*(FM_E2?1-FM_E2K.OF*fmBlk(S1):1), q:q, drain:[dr(S1), dr(S0)],
    foul:1+(t.tackle-1)*.3+(t.press-1)*.1, card:1+(t.tackle-1)*.35, pace:(FM_K.pos+(t.tempo-1)*.07)/FM_K.pos,
    blk:FM_E2?fmBlk(S1):0, mix:nz(mine), mix0:nz(mine0), opp:opp.map(function(v,i){ return mine0[i]>0?v/mine0[i]:1; })}; }

/* ══════════ 3. AI 구단 컨디션 ══════════
   0.59 까지 AI 구단 선수는 늘 컨디션 97(부상 없음)이었다 — 감독만 체력을 관리해야 했다.
   0.60: 감독과 맞붙는 공식 경기에서는 AI 구단도 일정대로 지친다. 그 구단이 이번 시즌 치른 공식 경기 시각(결과의 at)을 차례로 따라가며
     ① 지난 시간만큼 회복(감독과 같은 시간당 FM_REC × 리그 속도, 최대 97)
     ② 그때 컨디션으로 고른 선발 11명이 FM_AIC_L(22) 만큼 소모(골키퍼는 1/4) → 경기 후 회복(리그 설정 rec, 감독과 같은 식)
   을 되풀이한 값이다. 선수별 값이라 지친 선수는 다음 경기 선발에서 밀린다(로테이션).
   AI 끼리의 경기는 그대로 97 — 둘 다 같아 공정성과 무관하고, 서버 · 기기가 다른 시각에 돌려도 같은 결과가 나와야 한다.
   친선전 · 래더 · 원정 투어(fresh · cmap)도 그대로 */
var FM_AIC_MAX=97, FM_AIC_L=22, FM_AIC_C={};      /* FM_AIC_L: 필드 선발이 90분에 잃는 컨디션의 평균(AI 끼리 120경기 측정 21.7 · 골키퍼 6.4) */
function fmAicTimes(W, cid){ var R=(W.res&&W.res.r)||{}, n=0, k; for(k in R) n++; var I=W._aic;
  if(!I || I.r!==R || I.n!==n){ I={r:R, n:n, m:{}}; for(k in R){ var x=R[k]; if(!x || !(x.at>0)) continue; (I.m[x.h]=I.m[x.h]||[]).push(+x.at); (I.m[x.a]=I.m[x.a]||[]).push(+x.at); } for(k in I.m) I.m[k].sort(function(a,b){ return a-b; }); W._aic=I; }
  return I.m[cid]||[]; }
function fmAicConds(W, cid, pls, now){ var c=W.clubs[cid], T=fmAicTimes(W, cid).filter(function(t){ return t<=now; }); if(!c || !T.length) return null;
  var rk=fmRecK(W), per=FM_REC*fmPaceK(W)/3600000, sk=String(W.world.seed)+'|'+W.world.sn+'|'+rk+'|'+per+'|'+pls.map(function(p){ return p.id; }).join(','), h=FM_AIC_C[cid];
  if(!h || h.sk!==sk || h.n>T.length || (h.n && T[h.n-1]!==h.last)){ h=FM_AIC_C[cid]={sk:sk, n:0, last:T[0], cp:pls.map(function(p){ var q=Object.assign({}, p); q.cond=FM_AIC_MAX; q.inj=0; return q; })}; }
  if(h.n<T.length){ var sl=FM_FORM[(typeof fmAiShape==='function')?fmAiShape(c, pls).form:'']||FM_FORM['4-4-2'];
    for(var i=h.n;i<T.length;i++){ var t=T[i], dt=t-h.last; if(dt>0) h.cp.forEach(function(q){ q.cond=Math.min(FM_AIC_MAX, q.cond+dt*per); }); h.last=t;
      var xi=fmAutoXI(h.cp, sl).xi, on={}; xi.forEach(function(id, k){ if(id) on[id]=k+1; });
      h.cp.forEach(function(q){ if(!on[q.id]) return; var e=Math.max(5, q.cond-FM_AIC_L*(on[q.id]===1?.25:1)); q.cond=fmClamp(rk?e+(100-e)*rk:e-5, 5, FM_AIC_MAX); }); }
    h.n=T.length; }
  var out={}, d2=Math.max(0, now-h.last); h.cp.forEach(function(q){ out[q.id]=Math.min(FM_AIC_MAX, q.cond+d2*per); }); return out; }
/* fmSideOf 가 부른다: AI 구단 · 상대가 감독 구단인 공식 경기일 때만 */
function fmAicApply(W, cid, pls, now, o){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt || !o || !o.vs || !fmHuman(W, o.vs)) return; var m=null; try{ m=fmAicConds(W, cid, pls, now); }catch(e){ m=null; } if(!m) return;
  pls.forEach(function(p){ if(m[p.id]!=null) p.cond=Math.round(m[p.id]*10)/10; }); }

/* ══════════ 4. 코치 대행 ══════════
   감독이 「코치에게 맡기기」를 켜거나(club.cp.on) 마지막 접속일(출석 기록) 뒤로 FM_CP_DAYS 일이 넘게 지나면, 서버 정산(5분)이 그 구단의 다음 공식 경기를 코치가 치르게 한다.
   · 경기권을 1장 쓴다. 경기권이 가득 찼으면 바로, 아니면 선발 필드 선수 평균 컨디션이 FM_CP_COND 이상일 때.
   · 상대가 AI 구단이거나 대행 중인 구단일 때만 — 직접 뛰는 감독과의 경기는 그 감독이 치르도록 남겨 둔다(마감이 지나면 예전처럼 한꺼번에).
   · 결과 · 급여 · 수입 · 성장은 마감 뒤 코치 진행(fmAutoSim)과 같은 fmCommit(…,'auto').
   · 다시 접속하면(출석이 찍히면) 자동 대행은 꺼진다. 직접 켠 대행은 끌 때까지.
   서버만 돌린다(기기는 돌리지 않는다 — 두 기기가 다른 시각으로 같은 경기를 치르지 않게) */
var FM_CP_DAYS=3, FM_CP_COND=88, FM_CP_MAX=8;
function fmDayN(d){ var t=Date.parse(String(d)+'T00:00:00Z'); return isFinite(t)?Math.round(t/86400000):0; }
function fmCpAway(c, now){ if(!c || c.ai) return 0; var d=(c.att&&c.att.d)||((c.mgr&&+c.mgr.at)?fmDay(+c.mgr.at):''); if(!d) return 0; return Math.max(0, fmDayN(fmDay(now))-fmDayN(d)); }      /* 마지막 접속일부터 지난 날 수 */
function fmCpState(W, cid, now){ var c=W&&W.clubs&&W.clubs[cid]; if(!c || c.ai || c.virt) return {on:false, man:false, auto:false, away:0}; var man=!!(c.cp && c.cp.on), away=fmCpAway(c, now), auto=away>FM_CP_DAYS; return {on:man||auto, man:man, auto:!man&&auto, away:away, at:(c.cp&&+c.cp.at)||0}; }
function fmCpOn(W, cid, now){ return fmCpState(W, cid, now).on; }
function fmCpSet(W, me, on, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; return {patches:[{coll:'fm_club', id:me, patch:{cp:{on:on?1:0, at:now}}}]}; }
function fmCpPick(W, cid, now){ var live=(W.res&&W.res.live)||{}, ok=function(h, a, fid){ if(fmRes(W, fid)) return false; var lv=live[fid]; if(lv && lv.by && now-(+lv.at||0)<30*60000) return false; var oid=h===cid?a:h, o=W.clubs[oid]; return !!(o && (o.ai || fmCpOn(W, oid, now))); };
  var cup=null; fmCup(W).forEach(function(rd){ rd.forEach(function(t){ if(cup || t.bye || t.res || !t.h || !t.a || (t.h!==cid && t.a!==cid)) return; if(ok(t.h, t.a, t.fid)) cup={kind:'C', f:t}; }); }); if(cup) return cup;      /* 컵은 몇 경기 안 되고, 밀리면 다음 라운드 추첨이 막힌다 — 먼저 */
  var w=W.world, days=(w.set&&w.set.days)||21, dayMs=86400000*days/21, lgEnd=(w.sAt||0)+days*86400000, fx=fmFixtures(W), lg=null, remL=0, i, f;
  for(i=0;i<fx.length;i++){ f=fx[i]; if(f.h!==cid && f.a!==cid) continue; if(fmRes(W, f.fid)) continue; remL++; if(!lg && ok(f.h, f.a, f.fid)) lg={kind:'L', f:f}; }
  var cl=null, remE=0, clEnd=lgEnd;
  if(typeof fmCLOn==='function' && fmCLOn(W)){ var e=fmCLNext(W, cid); if(e && ok(e.h, e.a, e.fid)){ cl={kind:'E', f:e}; var C=fmCL(W); (C&&C.all||[]).forEach(function(g){ if((g.h===cid || g.a===cid) && !g.res && g.st===e.st) remE++; }); if(typeof FM_CL_DAYS!=='undefined' && FM_CL_DAYS[e.st]) clEnd=Math.min(lgEnd, (w.sAt||0)+FM_CL_DAYS[e.st]*dayMs); } }
  if(cl && lg) return (clEnd-now)/Math.max(1, remE) < (lgEnd-now)/Math.max(1, remL) ? cl : lg;      /* 남은 시간 ÷ 남은 경기 수가 더 빠듯한 대회부터 */
  return cl||lg; }
function fmCpTick(W0, now){ var w=W0&&W0.world; if(!w || !w.clubs) return []; if(typeof fmSeasonDone==='function' && fmSeasonDone(W0)) return []; if(now>(w.sAt||0)+((w.set&&w.set.days)||21)*86400000) return [];      /* 마감 뒤에는 fmAutoSim 이 남은 경기를 모두 치른다 */
  var W=Object.assign({}, W0); W.clubs=Object.assign({}, W0.clubs); W.res={r:Object.assign({}, (W0.res&&W0.res.r)||{}), live:(W0.res&&W0.res.live)||{}};
  var res={r:{}}, extra=[], played={}, n=0;
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(n>=FM_CP_MAX || played[cid] || !c || c.ai || c.virt || !fmCpOn(W, cid, now)) return; if(c.pend && c.pend.fid && now-(+c.pend.at||0)<30*60000) return;      /* 감독이 방금 직접 시작한 경기가 있으면 건드리지 않는다 */
    var tk=fmTk(W, cid, now); if(!(tk.n>0)) return; var pk=fmCpPick(W, cid, now); if(!pk) return; var f=pk.f, home=f.h===cid, opp=home?f.a:f.h;
    if(tk.n<tk.cap && fmOnCond(fmSideOf(W, cid, now, {auto:1, vs:opp, home:home}))<FM_CP_COND) return;
    var M=pk.kind==='E'?fmPlayE(W, f, now):fmPlay(W, f.fid, f.h, f.a, now, pk.kind==='C'), ps=fmCommit(W, M, pk.kind, f.fid, 'auto', now), use=fmTkUse(W, cid, now);
    ps.forEach(function(p){ if(p.coll==='fm_res'){ res.r[f.fid]=p.patch.r[f.fid]; W.res.r[f.fid]=p.patch.r[f.fid]; } else { if(p.coll==='fm_club' && p.id===cid && use) p.patch.tk=use; extra.push(p); fmAsKeep(W, p); } });
    played[f.h]=1; played[f.a]=1; n++; });
  return n?[{coll:'fm_res', id:'s'+w.sn, patch:res}].concat(extra):[]; }

/* ───────── v0.61 선수 · 시장: 은퇴 · 신인 유입 · 레전드 재생성 / AI 구단 재정 / AI 구단과 직접 협상 ─────────
   HM 결정: 36세부터 시즌 끝에 은퇴(30 · 60 · 100%) — 시즌 내내 예고 · 보상 없음 · 진행 중인 리그는 다음 시즌 끝부터.
            은퇴한 수만큼 유망주 추가, 전성기 능력 86 이상은 레전드로 다시 나온다.
            AI 구단 재정은 감독과 같게(급여 · 관중 · 수당 · 급여 상한 · 적자 급매), 번 돈은 경기장 · 훈련장에.
            AI 구단과 직접 협상 → 합의가로 6시간 공개 경쟁. */

/* ══════════ A. 은퇴 · 신인 · 레전드 ══════════
   · world.ret0  은퇴가 처음 적용되는 시즌(그 시즌이 끝날 때부터). 새 리그 1 · 진행 중이던 리그는 0.61 을 처음 만난 시즌 + 1.
   · world.ret   {선수: 은퇴한 시즌} — 선수 팩에서 빠진다(자유계약 · AI 보충 · 리그 확장 · 대표팀 명단에 다시 나오지 않는다).
   · world.lgx   {선수: {ca: 전성기 능력, sn: 나온 시즌}} — 같은 선수 ID 가 전설 선수로 다시 나온다(소속이 없으면 25세 · 경매 전용 · 전설 가격).
   · world.yx    {시즌: 수} — 그 시즌에 더 나오는 자유계약 유망주(y시즌_번호, 번호는 FM_YOUTH 부터).
   · club.pl[선수].pk  이 리그에서 기록한 최고 능력(강화 몫 제외) — 시즌이 넘어갈 때 올려 적는다.
   누가 은퇴하는지는 시드로 정해져 시즌 내내 같다(fmRetSoon) — 화면에 「이번 시즌 뒤 은퇴」로 미리 보인다. */
var FM_RET_P=[[38,1],[37,.6],[36,.3]], FM_LGX_MIN=86, FM_LGX_BACK=8, FM_LGX_FROM=31, FM_LGX_MAX=97;
var FM_RET_NOW=null;      /* 시즌 넘김을 계산하는 동안: 지금 은퇴하는 선수 {id:1} — 자유계약 목록 · AI 비시즌 보충에서 뺀다 */
var FM_PACK_ALL=null, FM_RET_ST={key:'', lgx:{}};      /* 선수 팩 원본 순서 · 지금 덮어쓴 리그의 표시(lgx: 선수 → 원래 기본 정보) */
function fmRetKind(id){ return !!id && /^[pyarg]/.test(String(id)); }      /* 선수 팩 · 유망주 · 아카데미 · 드래프트 · 보충 선수. 재미로 선수(h) · 가상 해외 구단(f) · 가상 구단은 은퇴하지 않는다 */
function fmRetOn(W){ var w=W&&W.world, r=w&&+w.ret0; return !!(r>0 && w.sn>=r); }
function fmRetP(age){ for(var i=0;i<FM_RET_P.length;i++) if(age>=FM_RET_P[i][0]) return FM_RET_P[i][1]; return 0; }
function fmRetRoll(W, pid, age, sn){ var p=fmRetP(age); if(!(p>0)) return false; if(p>=1) return true; return fmRng('ret|'+W.world.seed+'|'+pid+'|'+(sn||W.world.sn))()<p; }
/* 이번 시즌이 끝나면 은퇴하는가 (p: fmPlayer 로 만든 선수 — 나이는 이번 시즌 나이). 전설 선수도 같은 기준 — v0.78 부터는 전설 명단으로 돌아가지 않고 감독 · 코치 · 은퇴(v78.js) */
function fmRetSoon(W, p){ if(!p || !fmRetOn(W) || !fmRetKind(p.id)) return false; return fmRetRoll(W, p.id, p.age); }
function fmRetSoonId(W, pid, now){ if(!fmRetOn(W) || !fmRetKind(pid)) return false; var o=fmOwner(W)[pid], p=fmPlayer(pid, o?W.clubs[o].pl[pid]:null, now, W.world.sn); return !!(p && fmRetSoon(W, p)); }
/* 전성기 능력: 이 리그에서 기록한 최고(강화 몫 제외) · 지금 능력 · 선수 팩 능력에 31세 뒤 하락분을 되돌린 추정치 가운데 가장 큰 값 */
function fmRetPeak(p){ var st=FM_RET_ST.lgx[p.id], b=st||FM_BASE[p.id]||{}, cur=p.ca-fmEnCa(p.d||{}), rec=+((p.d||{}).pk)||0, est=0; if(b.real && !b.lg && b.ca>0 && b.by>0) est=Math.max(b.ca+Math.min(FM_LGX_BACK, Math.max(0, (FM_YEAR-b.by)-FM_LGX_FROM)), typeof fmLgxPk==='function'?fmLgxPk(b):0); return Math.min(FM_LGX_MAX, Math.max(cur, rec, est)); }      /* v0.78 널리 알려진 선수는 원래 전설과 같은 눈금으로 직접 매긴 값(v78.js FM_LGX_PK) */

/* 이번 시즌 끝에 은퇴하는 선수 목록 — 시즌 넘김 전의 W 로 계산한다 */
function fmRetList(W, now){ if(!fmRetOn(W)) return null; var sn=W.world.sn, L=[], all={}, n=0, add=function(p, at){ if(all[p.id] || !fmRetSoon(W, p)) return; var leg=typeof fmIsLeg==='function' && fmIsLeg(p.id), own=at?((p.d && p.d.loan && p.d.loan.from)||at):''; all[p.id]=1; n++; L.push({pid:p.id, n:p.n, age:p.age, at:at, own:own, leg:leg, pos:p.pos[0], ca:Math.round(fmBase(p.id).ca), pk:leg?0:Math.round(fmRetPeak(p))}); };
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.virt) return; fmSquad(W, cid, now).forEach(function(p){ add(p, cid); }); });
  var lgb=W.world.lgb||{}; fmFreeIds(W).forEach(function(id){ if(!fmRetKind(id) || (typeof fmIsLeg==='function' && fmIsLeg(id) && lgb[id]==null)) return; var p=fmPlayer(id, null, now, sn); if(p) add(p, ''); });      /* 소속이 없는 전설은 늘 25세 — 한 번 구단에 있다가 풀려나 나이를 먹은 전설(lgb)만 본다 */
  return {list:L, all:all, n:n}; }
/* 시즌 넘김 패치에 은퇴를 얹는다: 구단에서 빼고(선발 · 교체 명단도), 세계 문서에 기록하고, 진행 중이던 그 선수 경매는 닫는다 */
function fmRetPatch(W, out, R, now){ var sn=W.world.sn, wp=null, main={}, fin={}, ret={}, lgx={}, lgb={}, lgo={}, mk={}, nNew=0, hxOk=typeof fmHxPut==='function', wl=W.world.lgx||{};
  out.forEach(function(p){ if(!p) return; if(p.coll==='fm_world' && p.id==='main' && p.patch && p.patch.sn===sn+1) wp=p; if(p.coll==='fm_club' && p.patch && p.patch.aged===sn) main[p.id]=p; });
  if(!wp) return;
  R.list.forEach(function(x){ ret[x.pid]=sn; nNew++; if(x.leg){ lgb[x.pid]=null; if(wl[x.pid]) lgx[x.pid]=null; x.f=typeof fmLgoFate==='function'?fmLgoFate(W, x.pid):'r'; lgo[x.pid]={f:x.f, sn:sn+1, n:x.n, pos:x.pos, ca:x.ca}; } else if(x.pk>=FM_LGX_MIN) lgx[x.pid]={ca:x.pk, sn:sn+1};      /* v0.78 전설(원래 전설 · 돌아온 전설)은 다시 나오지 않는다 — 감독 · 코치 · 은퇴 */
    if(x.own && W.clubs[x.own]) (fin[x.own]=fin[x.own]||[]).push(x); });
  Object.keys(fin).forEach(function(cid){ var c=W.clubs[cid], q={pl:{}}, m=main[cid], gone={}, names=[], back=[]; fin[cid].forEach(function(x){ q.pl[x.pid]=null; gone[x.pid]=1; if(m && m.patch.pl) m.patch.pl[x.pid]=null; (x.leg?back:names).push(x.n+'('+x.age+'세'+(x.pk>=FM_LGX_MIN && !x.leg?' · 다음 시즌 전설로 등록':'')+(x.leg?' · '+(x.f==='m'?'감독으로 돌아옵니다':(x.f==='c'?'코치로 돌아옵니다':'축구계를 떠납니다')):'')+')'); if(!c.ai && hxOk) fmHxPut(q, fmHxKey('rt', now, x.pid), now, 'rt', x.pid, '', 0, sn, {age:x.age, leg:x.leg?1:0, pk:x.pk}); });
    var xi=(m && m.patch.xi)||c.xi, bn=(m && m.patch.bn)||c.bn; if(Array.isArray(xi) && xi.some(function(id){ return gone[id]; })) q.xi=xi.map(function(id){ return gone[id]?null:id; }); if(Array.isArray(bn) && bn.some(function(id){ return gone[id]; })) q.bn=bn.filter(function(id){ return !gone[id]; });
    if(m && q.xi) m.patch.xi=q.xi; if(m && q.bn) m.patch.bn=q.bn;
    if(!c.ai){ if(names.length) q.inbox=Object.assign(q.inbox||{}, fmMsg(now+9, 'contract', '은퇴 — '+names.join(', ')+'. 선수 생활을 마치고 팀을 떠났습니다.')); if(back.length) q.inbox=Object.assign(q.inbox||{}, fmMsg(now+10, 'contract', '전설 선수 은퇴 — '+back.join(', ')+'. 전설 선수는 은퇴하면 다시 선수로 나오지 않습니다.')); }
    out.push({coll:'fm_club', id:cid, patch:q}); });
  var au=(W.market&&W.market.au)||{}; for(var k in au){ var a=au[k]; if(a && a.pid && !a.done && R.all[a.pid]){ mk.au=mk.au||{}; mk.au[k]={done:1, win:'', amt:0, ret:1}; } }
  if(mk.au) out.push({coll:'fm_market', id:'main', patch:mk});
  var add={}; if(Object.keys(ret).length) add.ret=ret; if(Object.keys(lgx).length) add.lgx=lgx; if(Object.keys(lgb).length) add.lgb=Object.assign({}, wp.patch.lgb||{}, lgb); if(Object.keys(lgo).length) add.lgo=lgo; if(nNew){ add.yx={}; add.yx[sn+1]=nNew; if(typeof fmYsSpec==='function'){ add.ys={}; add.ys[sn+1]=fmYsSpec(R); } }      /* v0.81 후계 유망주: 은퇴한 선수의 자리 · 전성기 능력을 적어 둔다(v81.js) */
  wp.patch=Object.assign(wp.patch, add);
  /* 모든 감독에게: 이번 시즌 은퇴 선수 요약 */
  var big=R.list.filter(function(x){ return !x.leg && x.pk>=FM_LGX_MIN; }).map(function(x){ return x.n; }), tot=R.list.length, lg2=R.list.filter(function(x){ return x.leg; }).map(function(x){ return x.n+'('+(x.f==='m'?'감독':(x.f==='c'?'코치':'은퇴'))+')'; });
  if(tot) fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt) return; out.push({coll:'fm_club', id:cid, patch:{inbox:fmMsg(now+11, 'season', '시즌 '+sn+' 은퇴 — 리그에서 '+tot+'명이 은퇴했습니다'+(big.length?'. 전설로 다시 나오는 선수: '+big.slice(0,8).join(', ')+(big.length>8?' 외':''):'')+(lg2.length?'. 은퇴한 전설: '+lg2.slice(0,8).join(', ')+(lg2.length>8?' 외':''):'')+'. 은퇴한 수만큼 새 유망주가 자유계약 시장에 나옵니다'+(typeof fmYsSpec==='function'?' — 은퇴한 선수와 같은 포지션, 그 선수의 전성기 능력에 맞춘 잠재력을 가진 「후계 유망주」입니다(이적 시장 › 자유계약).':'.'))}}); }); }
/* 새 시즌 예고: 시즌이 넘어갈 때 감독마다 「이번 시즌이 끝나면 은퇴 예정」인 자기 선수를 받은편지함으로 알린다(규칙이 처음 적용되는 시즌 포함) */
function fmRetNotice(W, out, R, now){ var w=W.world, sn=w.sn, nx=sn+1; if(!(+w.ret0>0) || nx<+w.ret0) return; var gone=(R&&R.all)||{};
  out.forEach(function(p){ if(!p || p.coll!=='fm_club' || !p.patch || p.patch.aged!==sn) return; var c=W.clubs[p.id]; if(!c || c.ai || c.virt) return; var L=[];
    fmSquad(W, p.id, now).forEach(function(pl){ if(gone[pl.id] || !fmRetKind(pl.id) || (p.patch.pl && p.patch.pl[pl.id]===null) || (pl.d && pl.d.loan)) return; var age=fmAge(pl, nx); if(fmRetRoll(W, pl.id, age, nx)) L.push(pl.n+'('+age+'세)'); });
    if(L.length) p.patch.inbox=Object.assign(p.patch.inbox||{}, fmMsg(now+12, 'contract', '은퇴 예고 — 이번 시즌(시즌 '+nx+')이 끝나면 은퇴합니다: '+L.join(', ')+'. 선수 카드에 「은퇴 예정」으로 표시됩니다. AI 구단은 은퇴 예정 선수를 사지 않습니다.')); }); }
/* 시즌이 넘어갈 때 최고 능력 기록(pk) — 은퇴 때 전성기 능력으로 쓴다 */
function fmPkPatch(W, out, now){ var sn=W.world.sn; out.forEach(function(p){ if(!p || p.coll!=='fm_club' || !p.patch || p.patch.aged!==sn || !p.patch.pl) return; var c=W.clubs[p.id]; if(!c || c.virt) return;
    fmSquad(W, p.id, now).forEach(function(pl){ var np=p.patch.pl[pl.id]; if(!np || !fmRetKind(pl.id)) return; var v=Math.round((pl.ca-fmEnCa(pl.d))*10)/10; if(v>(+pl.d.pk||0)) np.pk=v; }); }); }
(function(){ var _ro=fmRollover; fmRollover=function(W, now){ var R=null; try{ R=fmRetList(W, now); }catch(e){ R=null; }
    FM_RET_NOW=(R && R.n)?R.all:null; var out; try{ out=_ro.apply(this, arguments); } finally { FM_RET_NOW=null; }
    try{ fmPkPatch(W, out, now); }catch(e1){ if(typeof console!=='undefined') console.error(e1); }
    if(R && R.n){ try{ fmRetPatch(W, out, R, now); }catch(e2){ if(typeof console!=='undefined') console.error(e2); } }
    try{ fmRetNotice(W, out, R, now); }catch(e3){ if(typeof console!=='undefined') console.error(e3); }
    return out; }; })();
if(typeof FM_HX_K!=='undefined') FM_HX_K.rt=['rel','은퇴',-1];

/* 리그마다 선수 팩 덮어쓰기: 은퇴한 선수는 팩에서 빼고, 전설로 다시 나온 선수는 전설 명단에 올린다. 리그가 바뀌면(시드 · 은퇴 수) 원래대로 되돌린 뒤 다시 */
function fmRetReset(){ var S=FM_RET_ST; for(var id in S.lgx){ if(FM_BASE[id] && FM_BASE[id].lgx) FM_BASE[id]=S.lgx[id]; var i=FM_LEG_IDS.indexOf(id); if(i>=0) FM_LEG_IDS.splice(i,1); } FM_RET_ST={key:'', lgx:{}}; if(FM_PACK_ALL) FM_PACK_IDS=FM_PACK_ALL.slice(); if(typeof FM_FREE_C!=='undefined') FM_FREE_C={}; }
function fmRetInject(W){ var w=W&&W.world; if(!w || !FM_PACK_ALL) return; var ret=w.ret||{}, lgx=w.lgx||{}, rk=Object.keys(ret).filter(function(k){ return ret[k]; }), lk=Object.keys(lgx).filter(function(k){ return lgx[k] && lgx[k].ca>0; });
  var key=String(w.seed)+'|'+rk.length+'|'+lk.length+'|'+lk.map(function(k){ return k+':'+lgx[k].ca; }).join(','); if(!rk.length && !lk.length){ if(FM_RET_ST.key) fmRetReset(); return; } if(FM_RET_ST.key===key) return;
  fmRetReset(); var gone={}; rk.forEach(function(k){ gone[k]=1; }); lk.forEach(function(k){ gone[k]=1; }); FM_PACK_IDS=FM_PACK_ALL.filter(function(id){ return !gone[id]; });
  lk.forEach(function(id){ var b=FM_BASE[id]||fmRegenBase(id, String(w.seed)); if(!b) return; FM_RET_ST.lgx[id]=b; FM_BASE[id]=Object.assign({}, b, {ca:+lgx[id].ca, pa:Math.max(+lgx[id].ca, 0), lg:1, lgx:1, real:1, by:FM_YEAR-FM_LEG_AGE}); delete FM_BASE[id].by0; delete FM_BASE[id].yg; if(FM_LEG_IDS.indexOf(id)<0) FM_LEG_IDS.push(id); });
  FM_RET_ST.key=key; }
(function(){ var _lp=fmLoadPack; fmLoadPack=function(list, cl){ var r=_lp.apply(this, arguments); FM_PACK_ALL=FM_PACK_IDS.slice(); FM_RET_ST={key:'', lgx:{}}; return r; };
  var _xi=fmXInject; fmXInject=function(W){ try{ fmRetInject(W); }catch(e){} return _xi.apply(this, arguments); };
  var _nw=fmNewWorld; fmNewWorld=function(){ fmRetReset(); var D=_nw.apply(this, arguments); if(D && D.world) D.world.ret0=1; return D; };
  /* 자유계약 목록: 은퇴한 선수 · 지금 은퇴하는 선수는 빼고, 은퇴한 수만큼의 유망주를 더한다 */
  var _fr=fmFreeIds; fmFreeIds=function(W){ var ids=_fr.apply(this, arguments), w=W.world, ret=w.ret||{}, lgx=w.lgx||{}, yx=w.yx||{}, own=null, seen={}, out=[];
    for(var s in yx){ var n=Math.min(200, +yx[s]||0); if(!(n>0) || +s>w.sn) continue; own=own||fmOwner(W); for(var i=0;i<n;i++){ var id='y'+s+'_'+(FM_YOUTH+i); if(!own[id]) ids.push(id); } }
    ids.forEach(function(id){ if(seen[id]) return; seen[id]=1; if(ret[id] && !(lgx[id] && lgx[id].ca>0)) return; if(FM_RET_NOW && FM_RET_NOW[id]) return; out.push(id); }); return out; };
  /* AI 구단은 은퇴 예정 선수를 사지 않는다 — 은퇴 직전에 떠넘기지 못하게 */
  var _an=fmAiNeed; fmAiNeed=function(W, cid, p, now, sq){ if(p && fmRetSoon(W, p)) return null; return _an.apply(this, arguments); };
  var _af=fmAiFill; fmAiFill=function(W, cid, sq, free, now){ return _af.call(this, W, cid, sq, (free||[]).filter(function(p){ return !fmRetSoon(W, p); }), now); };
  if(typeof fmAibWant==='function'){ var _aw=fmAibWant; fmAibWant=function(W, cid, p, now){ var o=_aw.apply(this, arguments); if(o && p && fmRetSoon(W, p)){ o.gain=0; o.ret=1; } return o; }; }
  var _of=fmOffers; fmOffers=function(W, me, now){ var L=_of.apply(this, arguments); if(!L.length || !fmRetOn(W)) return L; return L.filter(function(o){ return !fmRetSoonId(W, o.pid, now); }); }; })();
/* 진행 중이던 리그: 은퇴가 처음 적용되는 시즌을 한 번 정한다(다음 시즌 끝부터) */
function fmRetMig(W, now){ var w=W&&W.world; if(!w || !w.clubs || w.ret0>0) return []; return [{coll:'fm_world', id:'main', patch:{ret0:w.sn+1}}]; }

/* ══════════ B. AI 구단 재정 — 감독과 같게 ══════════
   감독 구단은 공식 경기마다 급여가 나가고 홈 관중 수입 · 승리/무승부 수당이 들어온다(world.js fmAfter). AI 구단은 0.60 까지 상금과 이적료만 오갔다.
   0.61: AI 구단도 같은 값으로 계산한다. 경기마다 구단 문서를 고치면 모든 기기가 그 문서를 다시 받아야 하므로(데이터),
   이번 시즌 결과에서 그때그때 계산해 예산에 더하고(fmAiFin), 시즌이 넘어갈 때 장부 한 줄(aif|시즌)로 확정한다.
   · 급여: 강화 몫을 뺀 능력 기준 — 감독의 급여가 계약 때 정해져 강화로 오르지 않는 것과 같게(AI 시즌 보강은 그대로 둔다).
   · 이사회 급여 상한: 감독과 같은 식(기본 + 경기장 + 지난 시즌 순위). 넘으면 더 영입하지 않고, 협상에서 값을 낮춘다(C).
   · 적자: 예산(경기 손익 포함)이 마이너스면 감독과 같은 급매 — 가치가 가장 높은 선수부터 가치의 80%, 선수는 자유계약으로.
   · 지출: 예산이 다음 단계 비용의 FM_AIF_KEEP 배 이상이면 하루 한 번 경기장 · 훈련장 가운데 낮은 쪽을 한 단계(감독과 같은 비용 · 효과).
     경기장 → 홈 관중 수입 · 급여 상한 / 훈련장 → 25세 이하 선수의 시즌 성장(v27.js fmAiGrow) */
var FM_AIF_X=null, FM_AIF_KEEP=2.5, FM_AIF_FAC=['st','tr'], FM_AIF_STEP=3600000, FM_AIF_FS=2;
function fmAiWageOf(p){ return fmWage({id:p.id, ca:p.ca-fmEnCa(p.d||{})}); }
function fmAiWage(W, cid, now){ var X=FM_AIF_X; if(X && X.W===W && X.wg[cid]!=null) return X.wg[cid]; var s=0; fmSquad(W, cid, now).forEach(function(p){ s+=fmAiWageOf(p); }); s=fmR2(s); if(X && X.W===W) X.wg[cid]=s; return s; }
function fmAiCap(W, cid){ var c=W.clubs[cid]; if(!c || !(FMR.wc_b>0)) return 0; var h=W.world.hist&&W.world.hist['s'+(W.world.sn-1)], rk=(h&&h.table&&typeof fmHistRk==='function')?fmHistRk(h, cid):-1; return fmR2(FMR.wc_b+fmR1(FMR.wc_st*fmFacE(c,'st'))+fmWcRank(rk)+(typeof fmTierCap==='function'?fmTierCap(W, cid):0)); }
/* 이번 시즌 결과를 구단별로: [{k: 대회(L · C · E), home, r: w · d · l}] */
function fmResIdx(W){ var R=(W.res&&W.res.r)||{}, n=0, k; for(k in R) n++; var I=W._ri; if(I && I.r===R && I.n===n) return I.m; var m={};
  for(k in R){ var x=R[k]; if(!x) continue; var ch=k.charAt(0), kind=ch==='E'?'E':((ch==='C'||ch==='S')?'C':'L'); [x.h, x.a].forEach(function(cid, si){ if(!cid) return; (m[cid]=m[cid]||[]).push({k:kind, home:si===0, r:x.win===si?'w':(x.win===-1?'d':'l'), gf:+(si?x.ag:x.hg)||0, ga:+(si?x.hg:x.ag)||0}); }); }
  W._ri={r:R, n:n, m:m}; return m; }
/* 이번 시즌 지금까지의 경기 손익: {n 경기 수, w 급여, g 관중 수입, b 수당, v 합계, wage 한 경기 급여} */
function fmAiFin(W, cid, now){ var c=W.clubs[cid], o={n:0, w:0, g:0, b:0, v:0, wage:0}; if(!c || !c.ai || c.virt) return o; var L=fmResIdx(W)[cid]||[], st=fmR1(FMR.gate_st*fmFacE(c,'st')), tg=typeof fmTierG==='function'?fmTierG(W, cid):1; o.wage=fmAiWage(W, cid, now);
  L.forEach(function(x){ o.n++; if(x.home) o.g+=((x.k==='E'?FMR.gate_E:(x.k==='C'?FMR.gate_C:FMR.gate_L))+st)*tg; if(typeof fmThCash==='function') o.b+=fmThCash(x.gf, x.ga, x.home?(x.k==='E'?FMR.gate_E:(x.k==='C'?FMR.gate_C:FMR.gate_L))+st:0); if(x.r==='w') o.b+=(x.k==='L'?FMR.win_L:FMR.win_CE); else if(x.r==='d') o.b+=FMR.draw; });
  o.w=fmR1(o.wage*o.n); o.g=fmR1(o.g); o.b=fmR1(o.b); o.v=fmR1(o.g+o.b-o.w); return o; }
var fmBudget0=fmBudget;
fmBudget=function(c){ var b=fmBudget0(c), X=FM_AIF_X; if(X && c && c.ai && !c.virt && c.id && X.W.clubs[c.id]===c){ if(X.m[c.id]==null) X.m[c.id]=fmAiFin(X.W, c.id, X.now).v; return Math.round((b+X.m[c.id])*10)/10; } return b; };
function fmAiBud(W, cid, now){ var c=W.clubs[cid]; return c?fmR1(fmBudget0(c)+fmAiFin(W, cid, now).v):0; }
/* AI 구단의 돈 계산(영입 · 맞받아치기 · 경매 정산)을 하는 동안 fmBudget 이 경기 손익을 더한 값을 돌려주게 한다 */
function fmAifWith(W, now, f){ var keep=FM_AIF_X; FM_AIF_X=(keep && keep.W===W)?keep:{W:W, now:now, m:{}, wg:{}}; try{ return f(); } finally { FM_AIF_X=keep; } }
function fmAiWageRoom(W, cid, p, now){ var cap=fmAiCap(W, cid); if(!(cap>0)) return true; return fmAiWage(W, cid, now)+fmAiWageOf(p)<=cap+1e-9; }
(function(){ var _sh=fmAiShop; fmAiShop=function(W, now){ var a=arguments, t=this; if(!W || !W.world) return _sh.apply(t, a); return fmAifWith(W, now, function(){ return _sh.apply(t, a); }); };
  if(typeof fmAiBuys==='function'){ var _by=fmAiBuys; fmAiBuys=function(W, now){ var a=arguments, t=this; if(!W || !W.world) return _by.apply(t, a); return fmAifWith(W, now, function(){ return _by.apply(t, a); }); }; }
  var _ct=fmAiCounter; fmAiCounter=function(W, pid, amt, me, now, top){ var a=arguments, t=this; return fmAifWith(W, now, function(){ return _ct.apply(t, a); }); };
  /* 급여 상한: 그 선수의 급여를 더하면 상한을 넘는 AI 구단은 영입하지 않는다 */
  var _an=fmAiNeed; fmAiNeed=function(W, cid, p, now, sq){ var n=_an.apply(this, arguments); if(n && !fmAiWageRoom(W, cid, p, now)) return null; return n; };
  var _af=fmAiFill; fmAiFill=function(W, cid, sq, free, now){ return _af.call(this, W, cid, sq, (free||[]).filter(function(p){ return fmAiWageRoom(W, cid, p, now); }), now); }; })();
/* 한 시간에 한 번: 적자 급매 · 시설 투자 */
function fmAiFinTick(W, now){ if(!W || !W.world || !W.world.clubs) return []; var bk=Math.floor(now/FM_AIF_STEP), mk=W.market||{}; if((+mk.aif||0)>=bk) return []; if(!fmLg(W).some(function(c){ return fmHuman(W, c); })) return [];
  var out=[], log={}, tB=bk*FM_AIF_STEP, day=Math.floor((tB+9*3600000)/86400000), au={}; fmAuctions(W, true).forEach(function(a){ au[a.pid]=1; });
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return; var F=fmAiFin(W, cid, tB), bud=fmR1(fmBudget0(c)+F.v-fmCommitted(W, cid)), q={}, ch=false;
    if(bud<0){ var sq=fmSquad(W, cid, tB), L=sq.filter(function(p){ return !p.d.loan && !p.d.lo && !au[p.id]; }).sort(function(a,b){ return fmValue(b)-fmValue(a) || (a.id<b.id?-1:1); }), cnt=sq.length;
      for(var i=0, k=0;i<L.length && bud<0 && cnt>FM_SQ_MIN && k<FM_AIF_FS;i++){ var p=L[i], amt=Math.max(.5, Math.floor(fmValue(p)*FM_BK_RATE*2)/2); q.pl=q.pl||{}; q.led=q.led||{}; q.pl[p.id]=null; q.led['fs|'+W.world.sn+'|'+tB.toString(36)+'|'+p.id]=amt; log['x'+tB.toString(36)+p.id]={t:tB, pid:p.id, from:cid, to:'', amt:0, ai:1, fs:1}; bud=fmR1(bud+amt); cnt--; k++; ch=true; } }
    else if(c.aiv!==day){ var ks=FM_AIF_FAC.slice().sort(function(a,b){ return fmFac(c,a)-fmFac(c,b) || FM_AIF_FAC.indexOf(a)-FM_AIF_FAC.indexOf(b); }), fk=ks[0], lv=fmFac(c, fk);
      if(lv<FM_FAC_MAX){ var cost=FM_FAC_COST[lv+1]; if(bud>=cost*FM_AIF_KEEP){ q.fac={}; q.fac[fk]=lv+1; q.led={}; q.led['fac|'+fk+'|'+(lv+1)]=-cost; q.aiv=day; ch=true; } } }
    if(ch) out.push({coll:'fm_club', id:cid, patch:q}); });
  var mp={aif:bk}; if(Object.keys(log).length) mp.log=log; return [{coll:'fm_market', id:'main', patch:mp}].concat(out); }
/* 시즌이 넘어갈 때: 그 시즌의 경기 손익을 장부 한 줄로 확정 (시즌 넘김 전의 W 로 계산해 둔 값) */
function fmAifClose(W, now){ var o={}; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(c && c.ai && !c.virt){ var F=fmAiFin(W, cid, now); if(F.n) o[cid]=F.v; } }); return o; }
(function(){ var _ro=fmRollover; fmRollover=function(W, now){ var sn=W.world.sn, A=null; try{ A=fmAifClose(W, now); }catch(e){ A=null; } var out=_ro.apply(this, arguments);
    if(A) out.forEach(function(p){ if(p && p.coll==='fm_club' && p.patch && p.patch.aged===sn && A[p.id]!=null){ p.patch.led=p.patch.led||{}; p.patch.led['aif|'+sn]=A[p.id]; } }); return out; }; })();

/* ══════════ C. AI 구단과 직접 협상 → 공개 경쟁 ══════════
   0.60 까지 AI 구단 선수는 「가치 × 정해진 배율」(fmMinBid)부터 시작하는 경매로만 데려올 수 있었다.
   0.61: 이적료 · 셀온 조항 · 끼워 줄 선수를 묶어 제안하면 AI 구단이 수락 · 역제안 · 거절한다(이유를 알려 준다). 선수마다 한 이적시장에 FM_NEG_MAX(3)번.
   · AI 구단이 받아들이는 가장 낮은 값(속마음)은 부르는 값의 약 90% — 급여 상한을 넘겼거나 예산이 마이너스인 구단은 더 낮고(약 80%), 주전 밖 선수는 조금 더 낮다.
   · 셀온 조항은 선수 가치 × 비율의 절반, 끼워 주는 선수는 그 구단에 필요한 만큼(필요하면 가치의 90%, 자리가 비면 70%, 아니면 40%)으로 쳐 준다.
   · 부르는 값의 FM_NEG_LOW(70%)에 못 미치는 제안은 협상을 깨고, 그 이적시장 동안 다시 협상할 수 없다(경매 입찰은 그대로 가능).
   · 합의하면 그 이적료로 FM_NEG_H(6)시간 경매가 열린다 — 다른 감독은 5% 이상 높은 현금으로 끼어들 수 있다(공개 경쟁).
     내가 이기면 합의 조건(셀온 · 끼워 준 선수)대로, 다른 감독이 이기면 일반 경매와 같다.
   club.neg[선수] = {sn, w: 이적시장 번호, r: 쓴 횟수, ask: AI 의 마지막 요구(현금), so, sw, x: 1 결렬}
   market.au[경매].neg = {by, so, sw, sv} */
var FM_NEG_H=6, FM_NEG_MAX=3, FM_NEG_SO=[0,10,20,30], FM_NEG_LOW=.7, FM_NEG_K=.9, FM_NEG_K_SURPLUS=.86, FM_NEG_K_PRESS=.8, FM_NEG_STEP=[1.06, 1.03, 1];
function fmNegHalf(v){ return Math.ceil(v*2-1e-9)/2; }
function fmNegOf(W, me, pid, now){ var c=W.clubs[me], g=c&&c.neg&&c.neg[pid], win=fmWindow(W, now); if(!g || g.sn!==W.world.sn || g.w!==win.i) return {r:0, ask:0, x:0}; return {r:+g.r||0, ask:+g.ask||0, x:+g.x||0, so:+g.so||0, sw:g.sw||''}; }
/* 협상할 수 있는가 — 경매 입찰과 같은 조건 */
function fmNegErr(W, me, pid, now){ var c=W.clubs[me], o=fmOwner(W)[pid], oc=o&&W.clubs[o]; if(!c || c.ai) return '구단이 없습니다'; if(!oc || !oc.ai || oc.virt || o===me) return 'AI 구단 소속 선수와만 협상할 수 있습니다';
  if(!fmWindow(W, now).open) return '이적시장이 닫혀 있습니다'; if(fmAuctionOf(W, pid)) return '이미 경매가 진행 중입니다 — 경매에 입찰하세요'; var d=oc.pl[pid]; if(d.loan || d.lo) return '임대와 얽힌 선수입니다';
  if(fmSquad(W, o, now).length<=FM_SQ_MIN+2) return '상대 구단의 선수가 부족해 팔지 않습니다'; if(typeof fmAiKeeps==='function' && fmAiKeeps(W, pid, now)) return '그 자리 선수가 모자라 상대 구단이 팔지 않습니다';
  if(typeof fmJoinErr==='function'){ var je=fmJoinErr(W, me, pid, now); if(je) return je; } if(fmSqN(W, me, now)>=FM_SQ_MAX) return '선수단이 가득 찼습니다 ('+FM_SQ_MAX+'명)';
  if(typeof fmWageGate==='function'){ var wg=fmWageGate(W, me, pid, now); if(wg) return wg; } return ''; }
/* AI 구단의 사정: 급여 상한을 넘겼거나 예산이 마이너스면 값을 낮춘다 */
function fmNegPress(W, cid, now){ var cap=fmAiCap(W, cid), wg=fmAiWage(W, cid, now), bud=fmAiBud(W, cid, now); return {over:cap>0 && wg>cap+1e-9, broke:bud<0, cap:cap, wage:wg, bud:bud}; }
/* 속마음(받아들이는 가장 낮은 현금 환산값) — 시드로 정해져 같은 이적시장 동안 같다 */
function fmNegReserve(W, me, pid, now){ var ask=fmMinBid(W, pid, now), o=fmOwner(W)[pid], P=fmNegPress(W, o, now), mul=(typeof fmAiAskMul==='function')?fmAiAskMul(W, pid, now):1.25, k=(P.over||P.broke)?FM_NEG_K_PRESS:(mul<=1.1?FM_NEG_K_SURPLUS:FM_NEG_K), j=0.97+0.06*fmRng('ngr|'+W.world.seed+'|'+W.world.sn+'|'+fmWindow(W, now).i+'|'+pid+'|'+me)();
  return {ask:ask, R:fmNegHalf(ask*k*j), press:P, k:k}; }
/* 끼워 주는 선수를 AI 구단이 얼마로 쳐 주는가 → {v, why} 또는 {err} */
function fmNegSwap(W, me, to, sw, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[sw]; if(!d || !fmPlOk(d)) return {err:'끼워 줄 선수가 내 선수가 아닙니다'}; if(d.loan || d.lo || d.fl) return {err:'임대와 얽힌 선수는 끼워 줄 수 없습니다'}; if(fmAuctionOf(W, sw)) return {err:'경매 중인 선수는 끼워 줄 수 없습니다'};
  var p=fmPlayer(sw, d, now, W.world.sn), sq=fmSquad(W, to, now); if(typeof fmIsLeg==='function' && fmIsLeg(sw)) return {err:'AI 구단은 전설 선수를 받지 않습니다'}; if(fmRetSoon(W, p)) return {err:'은퇴 예정 선수는 받지 않습니다'}; if(sq.length>=FM_SQ_MAX-1) return {err:'상대 구단의 선수단이 가득 찼습니다'};
  if(fmSquad(W, me, now).length<=FM_SQ_MIN) return {err:'선수단이 '+FM_SQ_MIN+'명 아래로 내려갈 수 없습니다'}; if(!fmAiWageRoom(W, to, p, now)) return {err:'상대 구단의 급여 상한 때문에 받을 수 없습니다'};
  var v=fmValue(p), pos=p.pos[0], same=sq.filter(function(x){ return fmFam(x.pos, pos)>=0.97; }).sort(function(a,b){ return b.ca-a.ca; }), st=(typeof FM_XAI_START!=='undefined' && FM_XAI_START[pos])||1, ref=same.length>=st?same[st-1].ca:0, short=fmAiShort(sq).indexOf(pos)>=0;
  var k=(p.ca-ref>=1.5)?.9:(short?.7:.4); return {v:fmNegHalf(v*k-.25), k:k, why:k>=.9?'주전감으로 봅니다':(k>=.7?'빈 자리를 채울 선수로 봅니다':'꼭 필요한 선수는 아닙니다'), n:p.n}; }
/* 제안 → {patches, res:'ok'|'counter'|'broke'|'end', …} 또는 {err}. offer = {fee, so, sw} */
function fmNegOffer(W, me, pid, offer, now){ var e=fmNegErr(W, me, pid, now); if(e) return {err:e}; var S=fmNegOf(W, me, pid, now); if(S.x) return {err:'이번 이적시장에서는 이 선수의 협상이 끝났습니다 — 경매로 입찰할 수 있습니다'}; if(S.r>=FM_NEG_MAX) return {err:'협상 기회 '+FM_NEG_MAX+'번을 모두 썼습니다 — 경매로 입찰할 수 있습니다'};
  var c=W.clubs[me], o=fmOwner(W)[pid], fee=Math.round((+offer.fee||0)*2)/2, so=FM_NEG_SO.indexOf(+offer.so)>=0?+offer.so:0, sw=offer.sw||'', p=fmPlayer(pid, W.clubs[o].pl[pid], now, W.world.sn), v=fmValue(p), Q=fmNegReserve(W, me, pid, now), win=fmWindow(W, now);
  if(!(fee>=.5)) return {err:'이적료를 0.5억 이상 넣어 주세요'}; if(fmBudget(c)-fmCommitted(W, me)<fee) return {err:'예산이 부족합니다 (다른 입찰에 묶인 금액 포함)'};
  var SW=sw?fmNegSwap(W, me, o, sw, now):{v:0}; if(SW.err) return {err:SW.err}; var soV=fmNegHalf(v*so/100*.5-.25), eq=fee+soV+SW.v, r=S.r+1, tn={}, P=[], nm=p.n;
  var note=function(x){ tn[pid]=Object.assign({sn:W.world.sn, w:win.i, r:r, so:so, sw:sw}, x); P.push({coll:'fm_club', id:me, patch:{neg:tn}}); };
  if(eq>=Q.R || (S.ask>0 && fee>=S.ask && so===S.so && sw===S.sw)){      /* 합의 → 합의가로 공개 경쟁(경매) */
    var end=Math.min(now+(win.dd?2:FM_NEG_H)*3600000, win.end), k=pid+'~'+now.toString(36), au={}; au[k]={pid:pid, sel:o, min:fee, st:now, end:end, b:{}, neg:{by:me, so:so, sw:sw, sv:SW.v||0}}; au[k].b[me]=[fee, now];
    note({ask:fee, ok:1}); P.push({coll:'fm_market', id:'main', patch:{au:au}}); return {patches:P, res:'ok', fee:fee, end:end, so:so, sw:sw, txt:W.clubs[o].nm+'이(가) 제안을 받아들였습니다 — '+fmMoney(fee)+(so?' · 셀온 '+so+'%':'')+(sw?' · '+SW.n+' 포함':'')+'. '+(win.dd?2:FM_NEG_H)+'시간 동안 다른 감독이 더 높은 값을 부르지 않으면 영입됩니다.'}; }
  if(eq<Q.ask*FM_NEG_LOW){ note({ask:0, x:1}); return {patches:P, res:'broke', txt:W.clubs[o].nm+': 「'+nm+'의 가치를 모르는 제안입니다.」 협상이 깨졌습니다 — 이번 이적시장에서는 경매로만 입찰할 수 있습니다.'}; }
  if(r>=FM_NEG_MAX){ note({ask:0, x:1}); return {patches:P, res:'end', txt:W.clubs[o].nm+': 「더 이야기할 것이 없습니다.」 협상 기회를 모두 썼습니다 — 경매로 입찰할 수 있습니다.'}; }
  var need=fmNegHalf(Math.max(.5, Math.min(Math.max(Q.R, Q.ask-.5), Q.R*FM_NEG_STEP[Math.min(r-1, FM_NEG_STEP.length-1)])-soV-SW.v)); note({ask:need});      /* 역제안은 부르는 값보다 낮다(받아들이는 값이 부르는 값과 같은 아주 싼 선수만 같다) */
  return {patches:P, res:'counter', ask:need, left:FM_NEG_MAX-r, txt:W.clubs[o].nm+'의 역제안 — 같은 조건에 이적료 '+fmMoney(need)+(Q.press.over?' (급여 상한을 넘겨 선수를 정리해야 하는 구단입니다)':(Q.press.broke?' (예산이 마이너스인 구단입니다)':''))+'. 남은 협상 '+(FM_NEG_MAX-r)+'번.'}; }
/* 관리자 지원금 · 회수: AI 구단의 「지금 예산」은 경기 손익을 더한 값(구단 보기 › 재정과 같은 값)으로 따진다 */
(function(){ if(typeof fmGrant!=='function') return; var _gr=fmGrant; fmGrant=function(W, me, list, now){ var a=arguments, t=this; if(!W || !W.world) return _gr.apply(t, a); return fmAifWith(W, now, function(){ return _gr.apply(t, a); }); }; })();
/* 화면용: 지금 상태 */
function fmNegView(W, me, pid, now){ var e=fmNegErr(W, me, pid, now), S=fmNegOf(W, me, pid, now), o=fmOwner(W)[pid], ask=o?fmMinBid(W, pid, now):0, P=(o && W.clubs[o] && W.clubs[o].ai && !W.clubs[o].virt)?fmNegPress(W, o, now):null;
  return {err:e, ask:ask, r:S.r, left:Math.max(0, FM_NEG_MAX-S.r), x:S.x, last:S.ask, so:S.so||0, sw:S.sw||'', press:P, seller:o||''}; }
/* 경매 정산: 협상으로 연 경매를 합의한 감독이 이기면 합의 조건(셀온 · 끼워 준 선수)을 적용한다 */
(function(){ var _st=fmSettle; fmSettle=function(W, now){ var a0=arguments, t0=this, ps=fmAifWith(W, now, function(){ return _st.apply(t0, a0); })||[]; var raw=(W.market&&W.market.au)||{}, mk=null; ps.forEach(function(p){ if(p && p.coll==='fm_market' && p.patch && p.patch.au) mk=p; }); if(!mk) return ps;
    var add={}, cp=function(cid){ var q=null; ps.forEach(function(p){ if(p && p.coll==='fm_club' && p.id===cid) q=p.patch; }); if(!q){ q=add[cid]=add[cid]||{pl:{}, led:{}, inbox:{}}; } q.pl=q.pl||{}; q.led=q.led||{}; q.inbox=q.inbox||{}; return q; };
    Object.keys(mk.patch.au).forEach(function(key){ var e=mk.patch.au[key], a=raw[key], g=a&&a.neg; if(!e || !e.done || !g || !e.win || e.win!==g.by || !a.sel || !W.clubs[a.sel]) return; var me=g.by, w=cp(me), s=cp(a.sel), tx=a.pid+'|'+a.st, nm=fmBase(a.pid).n, txt=[];
      if(g.so>0 && w.pl[a.pid]){ w.pl[a.pid].so={cid:a.sel, pct:g.so}; txt.push('셀온 '+g.so+'%'); }
      if(g.sw){ var d=W.clubs[me].pl&&W.clubs[me].pl[g.sw];
        if(d && fmPlOk(d) && !d.loan && !d.lo && !d.fl && Object.keys(W.clubs[a.sel].pl||{}).length<FM_SQ_MAX){ var nd=JSON.parse(JSON.stringify(d)); nd.ask=0; nd.askAt=0; nd.req=0; ['sr','ug','ugT','pt','cp','prom','ng','ngX','rs','rsD','rsW','upQ','bo','cl','so','soA','w'].forEach(function(k){ delete nd[k]; }); nd.ct=3; nd.st={ap:0,mn:0,g:0,as:0,rs:0,yc:0,rc:0,mom:0};
          w.pl[g.sw]=null; s.pl[g.sw]=nd; var c=W.clubs[me]; if((c.xi||[]).indexOf(g.sw)>=0) w.xi=(w.xi||c.xi).map(function(id){ return id===g.sw?null:id; }); if((c.bn||[]).indexOf(g.sw)>=0) w.bn=(w.bn||c.bn).filter(function(id){ return id!==g.sw; });
          mk.patch.log=mk.patch.log||{}; mk.patch.log['t'+a.st.toString(36)+g.sw]={t:now, pid:g.sw, from:me, to:a.sel, amt:0, ng:1}; if(typeof fmHxPut==='function') fmHxPut(w, fmHxKey('trd_out', now, g.sw), now, 'trd_out', g.sw, a.sel, 0, W.world.sn); txt.push(fmBase(g.sw).n+' 포함'); }
        else if(g.sv>0){ w.led['buy|'+tx+'|sw']=-g.sv; s.led['sell|'+tx+'|sw']=g.sv; txt.push('끼워 줄 선수를 보낼 수 없어 그 몫 '+fmMoney(g.sv)+'을 현금으로'); } }
      if(txt.length) Object.assign(w.inbox, fmMsg(now+1, 'transfer', nm+' — 협상 조건 적용: '+txt.join(' · '))); });
    Object.keys(add).forEach(function(cid){ ps.push({coll:'fm_club', id:cid, patch:add[cid]}); }); return ps; }; })();

/* ══════════ v0.62 데이터 — 규칙 한 곳 · 형식 변경 등록부 ══════════
   (기기에 저장해 두는 리그 자료는 store.js FMS.idb)

   A. 알림 함수가 읽는 값(world.pub)
      알림 함수(kt-fm-push)는 경기권 최대 · 충전 간격 · 이적시장 일정 · 리그 마감을 「앱과 똑같은 식」으로 따로 계산해 왔다.
      규칙이 바뀔 때마다 함수도 고쳐 다시 배포해야 했고(0.57 · 0.59.1 · 0.59.2), 빼먹으면 알림과 화면이 어긋났다.
      0.62: 그 값을 앱(이 파일 — 서버 정산도 같은 fm-core.js)이 계산해 리그 문서 world.pub 에 적어 두고, 함수는 읽기만 한다.
      함수에는 예전 계산이 안전장치로 남는다 — pub 이 없거나, pub 을 만들 때의 설정(in · sAt · 구단 수)이 지금과 다르면 그쪽을 쓴다.
      · pub = {v, fv, in:[[설정 이름, 값]…], sAt, n, lg, tk:{cap, H}, sch:[{id, at, un, cat, title, body, tag}…], day:{body, mon}}
      · 서버 정산(5분마다) · 기기(앱을 열 때)가 값이 달라졌을 때만 고쳐 쓴다. 나보다 새 버전이 적은 값은 건드리지 않는다.

   B. 형식 변경(마이그레이션) 등록부 + 완료 기록(world.mig)
      「한 번만 하면 되는」 자료 형식 변경이 서버(tick.js)와 기기(ui2.js housekeep)에 따로 적혀 있었고, 끝난 뒤에도 매번 모든 구단 · 선수를 훑었다.
      0.62: 목록은 FM_MIGS 하나. 서버와 기기가 같은 목록을 순서대로 돌리고, 「할 일이 없다」고 확인된 것은 world.mig 에 적어 다시 훑지 않는다.
      · 두 단계: 할 일이 있으면 그 패치만 내고(기록하지 않음), 다음에 훑어 할 일이 없을 때 기록한다 — 저장이 중간에 끊겨도 빠뜨리지 않는다.
      · 새 형식 변경은 새 이름으로 목록에 넣는다(기록에 없으니 돈다). 관리자는 관리 › 운영에서 기록을 지워 다시 점검시킬 수 있다(다시 돌아도 결과는 같다).
      · 계속 필요한 정리(떠난 선수 정리 · 전설 이동 선수 교체 · 재미로 선수 맞춤)는 형식 변경이 아니라 등록부에 넣지 않는다. */

/* ── A. world.pub ── */
function fmVer62Lt(a, b){ var x=String(a||'0').split('.'), y=String(b||'0').split('.'); for(var i=0;i<Math.max(x.length,y.length);i++){ var d=(+x[i]||0)-(+y[i]||0); if(d) return d<0; } return false; }
var FM_PUB_V=1, FM_PUB_IN=['perDay','tkH','tkM','days'];      /* 경기권 · 일정이 기대는 리그 설정 — 알림 함수가 「지금 설정과 같은가」를 보는 데 쓴다 */
function fmPubWhen(t){ var d=new Date(t+9*3600000); return (d.getUTCMonth()+1)+'/'+d.getUTCDate()+' '+d.getUTCHours()+':'+('0'+d.getUTCMinutes()).slice(-2); }
function fmPubOf(W){ var w=W&&W.world; if(!w || !w.clubs) return null; var set=w.set||{}, sAt=+w.sAt||0, days=+set.days||21, dm=86400000*days/21, dl=sAt+days*86400000, sch=[];
  if(sAt){ FM_WIN.forEach(function(x, i){ var op=sAt+x[0]*dm, cl=sAt+x[1]*dm, nm=FM_WIN_KR[i];
      sch.push({id:'win|'+sAt+'|'+i+'|o', at:Math.round(op), un:Math.round(cl), cat:'lg', title:nm+' 열림', body:nm+'이 열렸어요 — '+fmPubWhen(cl)+'까지 다른 구단 선수도 영입할 수 있습니다', tag:'win'});
      if(cl-op>86400000) sch.push({id:'win|'+sAt+'|'+i+'|d', at:Math.round(cl-86400000), un:Math.round(cl), cat:'lg', title:'데드라인 데이', body:nm+'이 '+fmPubWhen(cl)+'에 닫혀요 — 이제 구단 소속 선수 경매는 2시간입니다', tag:'win'}); });
    sch.push({id:'lgdl|'+sAt, at:dl-86400000, un:dl, cat:'lg', title:'리그 마감 하루 전', body:fmPubWhen(dl)+'에 리그 마감 — 그 뒤 남은 경기는 코치가 저장된 선발로 치릅니다', tag:'lgdl'}); }
  return {v:FM_PUB_V, fv:(typeof FM_VER!=='undefined' && FM_VER)||'', in:FM_PUB_IN.map(function(k){ return [k, set[k]==null?null:set[k]]; }), sAt:sAt, n:(w.clubs||[]).length, lg:(w.lgs||[]).length,
    tk:{cap:fmTkCap(W), H:fmTkMs(W)}, sch:sch,
    day:{body:'오늘의 미션 '+FM_MS_N+'개 · 훈련 '+FM_TRN_CAP+'회가 새로 열렸어요', mon:'이번 주 주간 챌린지 '+((typeof FM_WCH_PRIZE!=='undefined' && FM_WCH_PRIZE.length)||2)+'개가 새로 나왔어요 · '}}; }
/* 키 순서와 상관없이 같은 값인가 (서버는 문서의 키 순서를 바꿔 돌려준다) */
function fmPubSame(a, b){ if(a===b) return true; if(a==null || b==null || typeof a!=='object' || typeof b!=='object') return false; if(Array.isArray(a)!==Array.isArray(b)) return false;
  if(Array.isArray(a)){ if(a.length!==b.length) return false; for(var i=0;i<a.length;i++) if(!fmPubSame(a[i], b[i])) return false; return true; }
  var ka=Object.keys(a), kb=Object.keys(b); if(ka.length!==kb.length) return false; for(var j=0;j<ka.length;j++) if(!Object.prototype.hasOwnProperty.call(b, ka[j]) || !fmPubSame(a[ka[j]], b[ka[j]])) return false; return true; }
/* 값이 달라졌을 때만 고쳐 쓴다 → 패치들 */
function fmPubTick(W, now){ var P=fmPubOf(W); if(!P) return []; var cur=W.world.pub;
  if(cur && cur.fv && P.fv && fmVer62Lt(P.fv, cur.fv)) return [];      /* 나보다 새 버전이 적어 둔 값 */
  if(cur && fmPubSame(cur, P)) return [];
  return [{coll:'fm_world', id:'main', patch:{pub:P}}]; }
/* 알림 함수와 같은 확인: 이 pub 을 지금 리그 설정에 그대로 써도 되는가 (점검 · 관리 화면용) */
function fmPubOk(w){ var P=w&&w.pub, set=(w&&w.set)||{}; if(!P || P.v!==FM_PUB_V || !P.tk || !(+P.tk.cap>0) || !(+P.tk.H>0) || !Array.isArray(P.sch) || !Array.isArray(P.in)) return false;
  if((+P.sAt||0)!==(+w.sAt||0) || (+P.n||0)!==((w.clubs||[]).length) || (+P.lg||0)!==((w.lgs||[]).length)) return false;
  return P.in.every(function(x){ return Array.isArray(x) && (set[x[0]]==null?null:set[x[0]])===x[1]; }); }

/* ── B. 형식 변경 등록부 ── [이름, 설명, 들어온 버전, 함수(W, now) → 패치들]. 순서대로 돈다(앞의 것이 고친 자료를 뒤의 것이 본다) */
var FM_MIGS=[
  ['inj', '부상 기준 변경', '0.12', function(W, now){ return typeof fmInjMig==='function'?fmInjMig(W, now):[]; }],
  ['age', '에이징 커브 복구', '0.18', function(W, now){ return typeof fmAgeMig==='function'?fmAgeMig(W, now):[]; }],
  ['agv', '능력치 다시 계산', '0.50.2', function(W, now){ return typeof fmAgvMig==='function'?fmAgvMig(W, now):[]; }],
  ['en', '강화 기준 변경', '0.37', function(W, now){ return typeof fmEnMig==='function'?fmEnMig(W, now):[]; }],
  ['tp', '프리셋 선발 통일', '0.40', function(W, now){ return typeof fmTpMig==='function'?fmTpMig(W, now):[]; }],
  ['ret', '은퇴 규칙 시작 시즌', '0.61', function(W, now){ return typeof fmRetMig==='function'?fmRetMig(W, now):[]; }]];
var FM_MIG_CLEAN={};      /* 이번에 훑어 「할 일 없음」을 확인한 것: 이름 → 리그 시드 */
function fmMigDone(W, k){ var m=W&&W.world&&W.world.mig; return !!(m && m[k]); }
function fmMigLeft(W){ return FM_MIGS.filter(function(x){ return !fmMigDone(W, x[0]); }).map(function(x){ return x[0]; }); }
/* 형식 변경 하나: 끝난 것으로 적혀 있으면 건너뛰고, 아니면 훑는다 → 그 패치들(없으면 「할 일 없음」으로 기억) */
function fmMigRun(W, now, k){ var w=W&&W.world; if(!w || !w.clubs || fmMigDone(W, k)) return []; var x=null; FM_MIGS.forEach(function(m){ if(m[0]===k) x=m; }); if(!x) return [];
  var ps=(x[3](W, now)||[]).filter(Boolean); if(ps.length){ delete FM_MIG_CLEAN[k]; return ps; } FM_MIG_CLEAN[k]=String(w.seed); return []; }
/* 「할 일 없음」이 확인된 것을 한 번에 기록 → 패치들 */
function fmMigMark(W, now){ var w=W&&W.world, m={}, n=0; if(!w || !w.clubs) return []; var ver=(typeof FM_VER!=='undefined' && FM_VER)||'1';
  FM_MIGS.forEach(function(x){ var k=x[0]; if(!fmMigDone(W, k) && FM_MIG_CLEAN[k]===String(w.seed)){ m[k]=ver; n++; } }); FM_MIG_CLEAN={};
  return n?[{coll:'fm_world', id:'main', patch:{mig:m}}]:[]; }
/* 관리자: 기록을 지워 모두 다시 점검시킨다 */
function fmMigReset(W, me){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; var m={}, n=0; FM_MIGS.forEach(function(x){ if(fmMigDone(W, x[0])){ m[x[0]]=null; n++; } }); if(!n) return {err:'지울 기록이 없습니다 — 지금도 모두 점검하고 있습니다'};
  return {patches:[{coll:'fm_world', id:'main', patch:{mig:m}}], n:n}; }
/* 화면용 */
function fmMigView(W){ var m=(W&&W.world&&W.world.mig)||{}; return FM_MIGS.map(function(x){ return {k:x[0], nm:x[1], v:x[2], done:m[x[0]]||''}; }); }

/* ══════════ v0.63 순위 다툼 소식 — 추월 · 1위 · 라이벌 ══════════
   리그 순위가 바뀌어도 아무도 알려 주지 않아, 앞지른 감독도 밀린 감독도 모르고 지나갔다.
   · 추월: 감독끼리 순위가 뒤집히면 밀린 감독에게 — 누가, 몇 위로, 승점 차, 우리가 덜 치른 경기 수
   · 1위: 리그 1위 감독이 바뀌면 그 리그 감독 모두에게(오른 감독에게는 축하)
   · 라이벌: 도전 › 라이벌에서 정한 상대가 공식 경기(리그)를 이기거나 지면
   경기 결과 · 순위에는 손대지 않는다. 마지막으로 본 순서(world.rk)와 지금 순서를 견주기만 한다.
   기기(경기 뒤 housekeep)와 서버 정산(5분)이 같은 함수를 쓰고, 소식 이름(키)이 날짜 · 상대로 정해져 있어 둘이 함께 돌아도 한 번만 간다.
   world.rk = {sn, at:마지막으로 본 결과 시각, o:[리그마다 감독 구단 순서], t:[리그마다 1위 구단]} */
var FM_RK_MINP=2, FM_RK_DAY=4;      /* 두 팀 모두 이만큼 치른 뒤부터 · 한 감독에게 하루(한국 날짜) 이만큼까지 */
function fmRkLast(W){ var R=(W.res&&W.res.r)||{}, m=0, f; for(f in R){ var x=R[f]; if(x && f.charAt(0)==='L' && (+x.at||0)>m) m=+x.at; } return m; }
function fmRkMgr(W, cid){ var c=W.clubs[cid]||{}; return ((c.mgr&&c.mgr.n)||'')+' 감독의 '+(c.nm||'구단'); }
function fmRkTick(W, now){ var w=W&&W.world; if(!w || !w.clubs || !W.res) return []; var last=fmRkLast(W), old=w.rk, sn=+w.sn||1, same=old && old.sn===sn && Array.isArray(old.o);
  if(same && (+old.at||0)>=last) return [];
  var nL=(w.lgs && w.lgs.length)||1, O=[], T1=[], ib={}, day=fmDay(now).replace(/-/g,''), li, cnt={};
  var room=function(cid){ if(cnt[cid]==null){ var x=(W.clubs[cid].inbox)||{}, n=0; for(var k in x) if(x[k] && k.indexOf('rv63'+day)===0) n++; cnt[cid]=n; } return cnt[cid]<FM_RK_DAY; };
  var put=function(cid, key, x, more){ var k='rv63'+day+key, c=W.clubs[cid]; if((c.inbox||{})[k] || !room(cid)) return; cnt[cid]++; (ib[cid]=ib[cid]||{})[k]=Object.assign({t:now, k:'rival', x:typeof fmJosa==='function'?fmJosa(x):x}, more||{}); };
  for(li=0;li<nL;li++){ var T=fmTable(W, li), at={}, hu=[]; T.forEach(function(r, i){ at[r.cid]=i; if(fmHuman(W, r.cid)) hu.push(r.cid); }); O.push(hu); T1.push(T.length && T[0].p>0?T[0].cid:'');
    if(!same || !Array.isArray(old.o[li])) continue; var pos={}; old.o[li].forEach(function(c, i){ pos[c]=i; });
    /* 추월 */
    hu.forEach(function(me){ var my=T[at[me]]; if(pos[me]==null || my.p<FM_RK_MINP) return; var by=hu.filter(function(o){ return pos[o]!=null && pos[o]>pos[me] && at[o]<at[me] && T[at[o]].p>=FM_RK_MINP; }); if(!by.length) return; var o=by[0], t=T[at[o]], gap=t.pts-my.pts, less=t.p-my.p;
      put(me, 'o'+by.join('_'), fmRkMgr(W, o)+(by.length>1?' 외 '+(by.length-1)+'명':'')+'이(가) 우리를 제치고 '+(at[o]+1)+'위로 올라섰습니다 — 우리는 '+(at[me]+1)+'위, '+(gap?'승점 '+gap+'점 차':'득실 차')+(less>0?' · 우리가 '+less+'경기 덜 치렀습니다':''), {by:o, ty:'ov'}); });
    /* 1위 교체 */
    var t0=(old.t||[])[li], t1=T1[li]; if(t0 && t1 && t0!==t1 && fmHuman(W, t1) && T[0].p>FM_RK_MINP) hu.forEach(function(me){ if(me===t1) put(me, 't'+t1, '리그 1위에 올라섰습니다! 승점 '+T[0].pts+'점'+(T[1]?' · 2위 '+(W.clubs[T[1].cid]||{nm:'가상 구단'}).nm+'과(와) '+(T[0].pts-T[1].pts)+'점 차':''), {by:t1, ty:'top'}); else if(!(ib[me] && Object.keys(ib[me]).some(function(k){ return ib[me][k].by===t1; }))) put(me, 't'+t1, fmRkMgr(W, t1)+'이(가) 리그 1위로 올라섰습니다 — 승점 '+T[0].pts+'점', {by:t1, ty:'top'}); });
    /* 라이벌의 리그 경기 */
    hu.forEach(function(me){ var rv=W.clubs[me].rv, r=rv&&rv.cid; if(!r || at[r]==null || !fmHuman(W, r)) return; var R=W.res.r, f, rn=(W.clubs[r]||{}).nm; for(f in R){ var x=R[f]; if(!x || f.charAt(0)!=='L' || (+x.at||0)<=(+old.at||0) || (x.h!==r && x.a!==r) || x.h===me || x.a===me) continue; var win=fmResWin(x), g=x.h===r?x.hg+' : '+x.ag:x.ag+' : '+x.hg, op=(W.clubs[x.h===r?x.a:x.h]||{nm:'상대'}).nm, d=T[at[r]].pts-T[at[me]].pts, gap=d>0?'우리보다 승점 '+d+'점 앞':(d<0?'우리보다 승점 '+(-d)+'점 뒤':'우리와 승점이 같습니다');
        if(win===r) put(me, 'w'+f, '라이벌 '+rn+'이(가) '+op+'을(를) '+g+'(으)로 이겼습니다 — '+gap, {by:r, ty:'rw'}); else if(win) put(me, 'l'+f, '라이벌 '+rn+'이(가) '+op+'에게 '+g+'(으)로 졌습니다 — 달아날 기회입니다 · '+gap, {by:r, ty:'rl'}); } }); }
  var out=Object.keys(ib).map(function(cid){ return {coll:'fm_club', id:cid, patch:{inbox:ib[cid]}}; }); out.push({coll:'fm_world', id:'main', patch:{rk:{sn:sn, at:last, o:O, t:T1}}}); return out; }
/* 아직 되찾지 못한 추월: 하루 안에 나를 제쳤고 지금도 내 위에 있는 감독 → {by, my, op(순위표 줄), gap, less} 또는 null (홈 · 경기 뒤 화면) */
function fmRkOver(W, me, now){ var c=W.clubs[me]; if(!c || c.ai) return null; var x=c.inbox||{}, best=null, k; for(k in x) if(x[k] && x[k].ty==='ov' && now-x[k].t<86400000 && (!best || x[k].t>best.t)) best=x[k]; if(!best || !fmHuman(W, best.by)) return null;
  var T=fmTable(W, fmLi(W, me)), a=-1, b=-1; T.forEach(function(r, i){ if(r.cid===me) a=i; if(r.cid===best.by) b=i; }); if(a<0 || b<0 || b>a) return null; return {by:best.by, t:best.t, my:a+1, op:b+1, gap:T[b].pts-T[a].pts, less:T[b].p-T[a].p}; }

/* ══════════ v0.64 선수 쟁탈 — 잔류 의지 · 쟁탈전 · 사전계약 · 난발 방지 ══════════
   다른 감독의 선수를 데려올 길이 판매 등록 · 바이아웃 조항 · 트레이드뿐이라, 주인이 내놓지 않으면 끝이었다.
   원칙(감독님 결정): 강한 팀이 아니라 「선수를 잘 관리한 팀」이 유리하다. 경기 승부로 정하지 않는다.

   A. 잔류 의지(0~100): 사기 · 출전 · 급여 · 남은 계약 · 앙금 · 구단 수준 · 재계약에서 나온다. 모두 이미 있던 값이고 화면에 항목마다 보인다.
      80 이상이면 누구도 쟁탈전을 걸 수 없다 → 잘 돌본 선수는 애초에 흔들리지 않는다.
   B. 쟁탈전: 이적시장 기간에 다른 감독 선수에게 이적료(가치의 1.5배)를 예치하고 급여를 제시 → 24시간.
      그동안 주인은 보내거나, 면담 · 출전 약속 · 급여 맞추기 · 잔류 보너스로 의지를 올린다(의지 60 이상이면 온전히, 40~59는 70%, 그 아래는 40%만 듣는다).
      끝날 때 「잔류 의지 ≥ 상대의 끌림」이면 남는다. 답이 없어도 같은 식 — 잘 관리했으면 접속하지 못해도 지켜진다.
   C. 사전계약: 계약 마지막 시즌, 겨울 이적시장이 열린 날부터. 의지 60 이상이면 시즌 끝까지 원 소속 구단의 재계약을 기다리고, 아래면 48시간 뒤 서명한다. 옮기는 때는 시즌이 넘어갈 때.
   D. 난발 방지: 주전으로 쓸 선수만 · 전액 예치 · 철회 없음 · 이적시장마다 2건, 같은 구단에는 1건 · 실패하면 10%가 상대 구단에 위로금 · 보호 선수 5명 · 한 구단이 받는 도전은 이적시장마다 2건 ·
      데려온 선수의 출전 의무(8경기. 그때까지 판매 · 트레이드 · 방출 · 임대 불가) — 치른 공식 경기의 절반(최대 8경기)을 뛰게 하지 않으면 다음 신청을 할 수 없다. 관리자는 신청을 무효로 할 수 있다.
   자료: world.rdAt(시작 시각) · market.rd[id] · market.pc[선수] · club.prot[] · club.duty{선수:{t,p,at,sn}} · 선수 기록 d.pc(서명한 사전계약) */
var FM_RD={TTL:24*3600000, MIN:6*3600000, NOTICE:24*3600000, MUL:1.5, BACK:.10, NEW:2, SAME:1, TAKE:2, PROT:5, LOCK:80, LOW:40, DUTY:8, HID:4};
var FM_RD_W=[[1,'지금 급여 그대로'],[1.15,'+15%'],[1.3,'+30%'],[1.5,'+50%']];
var FM_RD_ACT={talk:[4,'면담','한 번 더 마음을 나눕니다'], prom:[6,'출전 약속','다음 공식 경기 6번 중 4번 뛰게 합니다(어기면 이적 요청)'], wage:[0,'급여 맞추기','상대가 부른 급여로 올립니다 — 상대 끌림의 급여 몫만큼'], bon1:[5,'잔류 보너스','가치의 10%'], bon2:[10,'큰 잔류 보너스','가치의 20%']};
function fmRdMul(v){ return v>=60?1:(v>=FM_RD.LOW?.7:.4); }      /* 평소에 돌보지 않은 선수일수록 급히 붙잡아도 잘 듣지 않는다 (급여 맞추기는 그대로) */
var FM_PC={DAY:12, WAIT:48*3600000, HOLD:60, DEP:.10, BACK:.10, NEW:2, SAME:1};

/* ── A. 잔류 의지 ── */
function fmStay(W, cid, p, now, B){ var c=W.clubs[cid], d=p.d||{}, L=[], add=function(t, v, tip){ v=Math.round(v); if(v) L.push({t:t, d:v, tip:tip||''}); }, U=null, w0=fmWage(p), r=(+p.w||0)/(w0||.01), pe=fmPers(p.id)[0], st=d.st||{}, rs=fmRsOf(d);
  try{ U=fmUgInfo(W, cid, p, now, B); }catch(e){}
  add('사기 '+Math.round(p.mor), fmClamp((p.mor-60)*.5, -20, 20), '이기고, 뛰게 하고, 칭찬하면 오릅니다');
  if(d.req && !d.ambR) add('이적 요청 중', -30, '출전 약속을 지키면 마음을 돌립니다'); else if(U && U.st>=2) add('감독과 갈등', -20, '뛰게 하거나 훈련 · 대화로 풀어 주세요'); else if(U && U.st===1) add('출전 불만', -12, '30분 이상 뛰면 풀립니다'); else if(U) add('출전 만족', U.pct<=25 && (+st.ap||0)>=3?8:-Math.min(8, U.pct*.08), '지위만큼 꾸준히 뛰게 하세요');
  add(r>=1.1?'넉넉한 급여':(r>=.95?'제값 받는 급여':(r>=.8?'조금 모자란 급여':'헐값 급여')), r>=1.1?8:(r>=.95?4:(r>=.8?-2:(r>=.6?-9:-15))), '비슷한 능력 선수의 급여와 견줍니다 — 재계약으로 올립니다');
  add('남은 계약 '+p.ct+'시즌', p.ct>=3?8:(p.ct===2?3:-8), '재계약하면 오릅니다');
  add('쌓인 앙금', -Math.min(25, rs*.25), '면담 · 재계약으로 풉니다');
  add('구단 수준에 실망', d.ambR?-25:(d.amb>0?-10:0), '챔스 · 상위권 성적이 필요합니다');
  if(d.rnAt>0 && now-d.rnAt<21*86400000) add('최근 재계약', 6, '');
  if((+st.ap||0)>=10) add('이번 시즌 '+st.ap+'경기 출전', 5, '');
  if(pe==='loy') add('충성파', 8, '타고난 성격'); else if(pe==='amb') add('야망가', -5, '타고난 성격');
  var v=50; L.forEach(function(x){ v+=x.d; }); return {v:fmClamp(Math.round(v), 0, 100), base:50, parts:L}; }
function fmStayOf(W, pid, now){ var o=fmOwner(W)[pid]; if(!o || !fmHuman(W, o)) return null; var p=fmPlayer(pid, W.clubs[o].pl[pid], now, W.world.sn); return p?fmStay(W, o, p, now):null; }
function fmStayNm(v){ return v>=FM_RD.LOCK?['확고','ok']:(v>=60?['안정','b']:(v>=FM_RD.LOW?['흔들림','y']:['마음이 떠남','r'])); }

/* ── 상대의 끌림: 급여 · 주전 자리 · 구단 수준(작게) · 성격 ── */
function fmPull(W, me, own, p, w, now){ var L=[], add=function(t, v){ v=Math.round(v); if(v) L.push({t:t, d:v}); }, r=w/Math.max(.01, +p.w||.01), pe=fmPers(p.id)[0], want='', lv=0;
  add('제시 급여 '+(r>1.005?'+'+Math.round((r-1)*100)+'%':'그대로'), Math.min(15, (r-1)*35));
  try{ want=fmSrOf(W, own, p, now); }catch(e){} add('주전 자리', (want==='core'||want==='key')?2:8);
  try{ var C=fmCLOn(W)?fmCL(W).rk:null; if(C) lv+=(C[me]!=null?1:0)-(C[own]!=null?1:0); var T=fmTable(W, fmLi(W,me)), T2=fmTable(W, fmLi(W,own)), a=-1, b=-1; T.forEach(function(x,i){ if(x.cid===me) a=i; }); T2.forEach(function(x,i){ if(x.cid===own) b=i; }); if(T[0].p>=4){ if(a<=b-4) lv+=1; else if(b<=a-4) lv-=1; } }catch(e){}
  add(lv>0?'더 높은 구단 수준':'구단 수준', lv*(pe==='amb'?4:2)); if(pe==='loy') add('충성파', -4);
  var v=50; L.forEach(function(x){ v+=x.d; }); return {v:Math.round(v), base:50, parts:L}; }

/* ── 창 · 신청 세기 · 보호 · 출전 의무 ── */
function fmRdOn(W, now){ var t=+(W.world&&W.world.rdAt)||0; return t>0 && now>=t; }
function fmRdWk(W, now){ var w=fmWindow(W, now); return w.open?W.world.sn+'|'+w.i:''; }
function fmRds(W){ var m=(W.market&&W.market.rd)||{}, out=[]; for(var k in m) if(m[k] && m[k].pid) out.push(Object.assign({id:k}, m[k])); return out.sort(function(a,b){ return b.t-a.t; }); }
function fmRdOpen(W, pid){ return fmRds(W).filter(function(x){ return x.pid===pid && x.st==='on'; })[0]||null; }
function fmPcs(W){ var m=(W.market&&W.market.pc)||{}, out=[]; for(var k in m) if(m[k] && m[k].of) out.push(Object.assign({pid:k}, m[k])); return out; }
/* 보호 선수: 감독이 고른 것(내 선수단에 있는 것만), 고르지 않았으면 가치가 높은 5명 */
function fmProt(W, cid, now){ var c=W.clubs[cid]; if(!c) return []; if(Array.isArray(c.prot)) return c.prot.filter(function(id){ return id && c.pl && fmPlOk(c.pl[id]); }).slice(0, FM_RD.PROT);
  return fmSquad(W, cid, now).filter(function(p){ return !p.d.loan && !fmBase(p.id).hp; }).sort(function(a,b){ return fmValue(b)-fmValue(a) || (a.id<b.id?-1:1); }).slice(0, FM_RD.PROT).map(function(p){ return p.id; }); }
function fmProtSet(W, me, pid, now){ var c=W.clubs[me], L=fmProt(W, me, now), i=L.indexOf(pid); if(!c || c.ai || !c.pl || !fmPlOk(c.pl[pid])) return {err:'내 선수가 아닙니다'}; if(i>=0) L=L.filter(function(x){ return x!==pid; }); else { if(L.length>=FM_RD.PROT) return {err:'보호 선수는 '+FM_RD.PROT+'명까지입니다 — 한 명을 먼저 풀어 주세요'}; if(fmRdOpen(W, pid)) return {err:'이미 쟁탈전이 걸린 선수입니다'}; L=L.concat([pid]); }
  return {on:i<0, patches:[{coll:'fm_club', id:me, patch:{prot:L}}]}; }
/* 이번 시즌에 이 구단으로 옮겨 온 선수인가 (이적 기록) */
function fmNewIn(W, cid, pid){ var lg=(W.market&&W.market.log)||{}, s=+W.world.sAt||0; for(var k in lg){ var x=lg[k]; if(x && x.pid===pid && x.to===cid && (+x.t||0)>=s) return true; } return false; }
function fmDutyNeed(x){ return Math.min(FM_RD.DUTY, Math.ceil((+x.t||0)/2)); }      /* 데려온 뒤 치른 공식 경기의 절반(최대 8) — 시즌 끝에 데려와 남은 경기가 몇 번뿐이어도 그 절반이면 된다. 시즌이 넘어가도 이어서 센다 */
function fmDutyList(W, cid){ var c=W.clubs[cid]||{}, q=c.duty||{}, out=[]; for(var k in q) if(q[k] && c.pl && c.pl[k]) out.push({pid:k, t:+q[k].t||0, p:+q[k].p||0, need:fmDutyNeed(q[k]), ok:(+q[k].p||0)>=fmDutyNeed(q[k])}); return out; }
/* 옮길 수 없는 선수: 출전 의무가 남았거나 사전계약에 서명한 선수 → 까닭('' = 괜찮음) */
function fmHoldWhy(W, cid, pid){ var c=W.clubs[cid], q=c&&c.duty&&c.duty[pid], d=c&&c.pl&&c.pl[pid]; if(!d) return ''; if(d.pc && d.pc.to) return fmBase(pid).n+' 선수는 '+((W.clubs[d.pc.to]||{}).nm||'다른 구단')+'와(과) 사전계약을 맺어 시즌이 끝나면 떠납니다'; if(q && (+q.p||0)<FM_RD.DUTY) return fmBase(pid).n+' 선수는 쟁탈전 · 사전계약으로 데려와 공식 경기 '+FM_RD.DUTY+'번 뛸 때까지 팔거나 보낼 수 없습니다 (지금 '+(+q.p||0)+'번)'; return ''; }
/* 우리 팀에서 주전으로 뛸 선수인가: 그 자리에서 우리 주전보다 능력이 높아야 한다 */
function fmRdNeed(W, me, p, now){ var pos=p.pos[0], st=FM_XAI_START[pos]||1, same=fmSquad(W, me, now).filter(function(x){ return !x.d.loan && fmFam(x.pos, pos)>=0.97; }).sort(function(a,b){ return b.ca-a.ca; }), ref=same.length>=st?same[st-1]:null; return {ok:!ref || p.ca>ref.ca+1e-9, pos:pos, st:st, ref:ref}; }
/* 두 신청에 함께 쓰는 확인 → [{ok, t, why}] */
function fmRdCommon(W, me, own, p, now, S){ var c=W.clubs[me], L=[], N=fmRdNeed(W, me, p, now), bad=fmDutyList(W, me).filter(function(x){ return !x.ok; });
  L.push({ok:N.ok, t:'우리 팀 주전급 ('+N.pos+')', why:N.ok?'':(N.ref?'우리 '+N.pos+' 주전 '+N.ref.n+'('+Math.round(N.ref.ca)+')보다 능력이 높아야 합니다 — 뛰게 할 선수만 신청할 수 있습니다':'')});
  L.push({ok:!bad.length, t:'지난 신청 선수의 출전 의무', why:bad.length?bad.map(function(x){ return fmBase(x.pid).n+' '+x.p+'/'+x.need+'경기'; }).join(' · ')+' — 채운 뒤 신청할 수 있습니다':''});
  var je=''; if(S.v>=FM_RD.LOW && typeof fmJoinErr==='function') je=fmJoinErr(W, me, p.id, now); L.push({ok:!je, t:S.v>=FM_RD.LOW?'선수의 구단 선택':'마음이 떠난 선수 — 구단 수준을 따지지 않음', why:je});
  if(fmSqN(W, me, now)>=FM_SQ_MAX) L.push({ok:false, t:'선수단 자리', why:'선수단이 가득 찼습니다 ('+FM_SQ_MAX+'명)'}); return L; }

/* ── B. 쟁탈전 ── */
function fmRdPrice(p){ return Math.max(1, Math.round(fmValue(p)*FM_RD.MUL*2)/2); }
function fmRdWage(p, k){ return fmR2(Math.max(+p.w||0, fmWage(p))*(FM_RD_W[k]||FM_RD_W[0])[0]); }
/* 걸 수 있는가 → {ok, L:[확인 항목], p, own, S, price, end} */
function fmRdInfo(W, me, pid, now){ var c=W.clubs[me], own=fmOwner(W)[pid], o=own&&W.clubs[own], L=[], win=fmWindow(W, now), wk=fmRdWk(W, now); if(!c || c.ai || !own || own===me || !o || o.ai || o.virt) return {ok:false, na:1, L:L};
  var d=o.pl[pid], p=fmPlayer(pid, d, now, W.world.sn), S=fmStay(W, own, p, now), R=fmRds(W), price=fmRdPrice(p), put=function(ok, t, why){ L.push({ok:!!ok, t:t, why:ok?'':why}); };
  put(fmRdOn(W, now) && win.open && win.end-now>=FM_RD.MIN, '이적시장 기간', !fmRdOn(W, now)?'쟁탈전은 '+fm12Fmt(+W.world.rdAt||0)+'부터 시작합니다':(win.open?'마감이 '+Math.round(FM_RD.MIN/3600000)+'시간도 남지 않았습니다':'이적시장이 닫혀 있습니다'));
  put(!fmBase(pid).hp, '대상 선수', '재미로 넣은 우리 팀원 선수는 쟁탈전 대상이 아닙니다'); if(!L[L.length-1].ok || fmBase(pid).hp) return {ok:false, L:L, p:p, own:own, S:S, price:price};
  put(fmProt(W, own, now).indexOf(pid)<0, '보호 선수 아님', '상대 감독의 보호 선수 '+FM_RD.PROT+'명 가운데 한 명입니다');
  put(S.v<FM_RD.LOCK, '흔들릴 여지', '지금 팀에 마음을 굳힌 선수입니다 (잔류 의지 '+FM_RD.LOCK+' 이상) — 잘 관리된 선수는 걸 수 없습니다');
  put(!(d.loan || d.lo || d.fl || (d.pc && d.pc.to)) && !fmAuctionOf(W, pid) && !fmRdOpen(W, pid), '다른 거래 없음', d.pc&&d.pc.to?'이미 사전계약을 맺은 선수입니다':(fmRdOpen(W, pid)?'이미 쟁탈전이 진행 중입니다':'임대 · 경매 중인 선수입니다'));
  put(!fmNewIn(W, own, pid) && !(o.duty && o.duty[pid]) && !(d.rdS===W.world.sn), '이번 시즌 이적 · 방어 없음', d.rdS===W.world.sn?'이번 시즌에 이미 지켜 낸 선수입니다':'이번 시즌에 옮겨 온 선수입니다');
  var gk=p.pos[0]==='GK'?fmSquad(W, own, now).filter(function(x){ return x.pos[0]==='GK'; }).length:9; put(fmSquad(W, own, now).length>FM_SQ_MIN+1 && gk>1, '상대 선수단 여유', '상대 구단에 뛸 선수가 모자라게 됩니다');
  put(R.filter(function(x){ return x.b===own && x.wk===wk && x.st!=='void'; }).length<FM_RD.TAKE, '상대가 받은 도전 '+FM_RD.TAKE+'건 미만', '이 구단은 이번 이적시장에 이미 '+FM_RD.TAKE+'번 도전받았습니다');
  var my=R.filter(function(x){ return x.a===me && x.wk===wk && x.st!=='void'; }); put(my.length<FM_RD.NEW, '내 신청 '+my.length+'/'+FM_RD.NEW+'건', '이적시장마다 '+FM_RD.NEW+'건까지 신청할 수 있습니다'); put(!my.some(function(x){ return x.b===own; }), '같은 구단 1건', '이번 이적시장에 이미 이 구단에 신청했습니다');
  put(!(c.rdBan && c.rdBan===wk), '신청 제한 없음', '관리자가 이번 이적시장의 신청을 막았습니다');
  L=L.concat(fmRdCommon(W, me, own, p, now, S)); put(fmBudget(c)-fmCommitted(W, me)>=price, '예치금 '+fmMoney(price), '예산이 부족합니다 (이적료 전액을 예치합니다)');
  return {ok:L.every(function(x){ return x.ok; }), L:L, p:p, own:own, S:S, price:price, wk:wk, end:Math.min(now+FM_RD.TTL, win.end||0)}; }
function fmRdNew(W, me, pid, k, y, now){ var I=fmRdInfo(W, me, pid, now); if(I.na) return {err:'다른 감독의 선수에게만 걸 수 있습니다'}; if(!I.ok) return {err:I.L.filter(function(x){ return !x.ok; })[0].why}; k=FM_RD_W[+k]?+k:0; y=fmClamp(Math.round(+y||3), 1, 4); var w=fmRdWage(I.p, k), we=fmWageErr(W, me, w, now); if(we) return {err:we};
  var id='r'+now.toString(36)+me, q={rd:{}}, led={}, ib={}, c=W.clubs[me]; q.rd[id]={pid:pid, a:me, b:I.own, pr:I.price, w:w, y:y, t:now, end:I.end, wk:I.wk, st:'on', act:{}}; led['rd|'+id]=-I.price;
  ib['mrd'+id]={t:now, k:'transfer', x:c.mgr.n+' 감독('+c.nm+')이 '+I.p.n+' 선수를 두고 쟁탈전을 걸었습니다 — 이적료 '+fmMoney(I.price)+' · 잔류 의지 '+I.S.v+'. '+fm12Fmt(I.end)+'까지 이적시장 › 쟁탈에서 마음을 붙잡으세요', p:pid, go:'rd'};
  return {id:id, end:I.end, price:I.price, patches:[{coll:'fm_market', id:'main', patch:q}, {coll:'fm_club', id:me, patch:{led:led}}, {coll:'fm_club', id:I.own, patch:{inbox:ib}}]}; }
/* 지금 판세 → {S(잔류 의지 + 붙잡기), P(끌림), act 몫, half} */
function fmRdNow(W, x, now){ var o=W.clubs[x.b], d=o&&o.pl&&o.pl[x.pid]; if(!d) return null; var p=fmPlayer(x.pid, d, now, W.world.sn), S=fmStay(W, x.b, p, now), P=fmPull(W, x.a, x.b, p, x.w, now), a=x.act||{}, mul=fmRdMul(S.v), add=0, wg=P.parts.filter(function(q){ return /^제시 급여/.test(q.t); })[0], L=[];
  Object.keys(FM_RD_ACT).forEach(function(k){ if(!a[k]) return; var v=k==='wage'?(wg?wg.d:0):FM_RD_ACT[k][0]; if(k!=='wage') v=Math.round(v*mul); add+=v; L.push({t:FM_RD_ACT[k][1], d:v}); });
  return {p:p, S:S, P:P, sv:fmClamp(S.v+add, 0, 100), add:add, L:L, mul:mul, wage:wg?wg.d:0}; }
function fmRdHid(W, x){ return Math.round((fmRng('rdh|'+W.world.seed+'|'+x.id)()*2-1)*FM_RD.HID); }      /* 선수의 속마음 ±4 — 끝날 때까지 아무도 모른다 */
function fmRdCost(p, k){ return k==='bon1'?Math.max(.5, fmR1(fmValue(p)*.10)):(k==='bon2'?Math.max(1, fmR1(fmValue(p)*.20)):0); }
/* 주인의 대응 */
function fmRdAct(W, me, id, act, now){ var x=fmRds(W).filter(function(q){ return q.id===id; })[0]; if(!x || x.st!=='on') return {err:'이미 끝난 쟁탈전입니다'}; if(x.b!==me) return {err:'내 선수의 쟁탈전이 아닙니다'}; if(now>=x.end) return {err:'시간이 끝났습니다 — 곧 결과가 나옵니다'}; var N=fmRdNow(W, x, now), c=W.clubs[me], q={rd:{}}, out=[]; if(!N) return {err:'선수가 팀에 없습니다'};
  if(act==='send') return {patches:fmRdEnd(W, x, now, 'send'), msg:N.p.n+' 선수를 보내고 이적료 '+fmMoney(x.pr)+'을 받았습니다'};
  var A=FM_RD_ACT[act]; if(!A) return {err:'알 수 없는 대응입니다'}; if((x.act||{})[act]) return {err:'이미 했습니다'}; if((act==='bon1' && x.act.bon2) || (act==='bon2' && x.act.bon1)) return {err:'잔류 보너스는 한 번만 줄 수 있습니다'};
  var cost=fmRdCost(N.p, act), p={}; if(cost && fmBudget(c)-fmCommitted(W, me)<cost) return {err:'예산이 부족합니다 ('+fmMoney(cost)+')'}; if(act==='wage'){ if(!(x.w>N.p.w+1e-9)) return {err:'상대가 부른 급여가 지금 급여와 같습니다'}; var we=fmWageErr(W, me, x.w-N.p.w, now); if(we) return {err:we}; }
  if(act==='prom' && N.p.d.prom) return {err:'이미 출전 약속이 진행 중입니다'};
  q.rd[id]={act:{}}; q.rd[id].act[act]=now; out.push({coll:'fm_market', id:'main', patch:q}); if(cost){ p.led={}; p.led['rdo|'+id+'|'+act]=-cost; out.push({coll:'fm_club', id:me, patch:p}); }
  var nx=fmRdNow(W, Object.assign({}, x, {act:Object.assign({}, x.act, q.rd[id].act)}), now); return {patches:out, msg:A[1]+' — 잔류 의지 '+N.sv+' → '+nx.sv, sv:nx.sv}; }
/* 결과: how = '' 시간이 다 됨 · 'send' 주인이 보냄 → 패치들 */
function fmRdEnd(W, x, now, how){ var P=fmPatchMap(), q={rd:{}}, lg={}, A=W.clubs[x.a], B=W.clubs[x.b], N=fmRdNow(W, x, now), nm=fmBase(x.pid).n, id=x.id, ib=function(cid, k, tx){ var c=P.c(cid); c.inbox=c.inbox||{}; c.inbox['mrd'+k+id]={t:now, k:'transfer', x:fmJosa(tx), p:x.pid}; }, back=function(r){ P.c(x.a).led['rdb|'+id]=fmR1(x.pr*(1-r)); if(r) P.c(x.b).led['rdc|'+id]=fmR1(x.pr*r); };
  if(!A || A.ai || !B || B.ai || !N || fmAuctionOf(W, x.pid)){ if(A && !A.ai){ back(0); ib(x.a, 'v', nm+' 쟁탈전이 취소됐습니다 — 선수의 소속이 바뀌었습니다. 예치금을 모두 돌려받았습니다'); } q.rd[id]={st:'void', at:now}; return fmRdOut(P, q); }
  var hid=how?0:fmRdHid(W, x), pv=N.P.v+hid, win=how==='send' || N.sv<pv, je='';
  if(win && (fmSqN(W, x.a, now)>=FM_SQ_MAX || (je=fmWageErr(W, x.a, x.w, now)))){ win=false; je='자리 · 급여 상한'; }      /* 신청 뒤 스스로 자리를 채웠다 → 신청한 쪽 책임(위로금 나감) */
  if(win){ var d=fmMovePl(W, P, x.pid, x.b, x.a, now); d.ct=x.y; d.w=x.w; d.so=null; d.soA=0; d.m=Math.max(70, +d.m||70); delete d.rdS; delete d.pc; P.c(x.a).duty={}; P.c(x.a).duty[x.pid]={t:0, p:0, at:now, sn:W.world.sn}; P.c(x.a).led['rd|'+id]=0; P.c(x.a).led['buy|rd|'+id]=-x.pr; P.c(x.b).led['sell|rd|'+id]=x.pr; if(typeof fmSoPay==='function') fmSoPay(W, P, x.pid, x.b, x.pr, 'rd|'+id, now, x.a); if(Array.isArray(B.prot)) P.c(x.b).prot=B.prot.filter(function(z){ return z!==x.pid; });
    lg['r'+now.toString(36)+x.pid]={t:now, pid:x.pid, from:x.b, to:x.a, amt:x.pr}; q.log=lg; ib(x.a, 'w', '쟁탈전 승리! '+nm+' 선수가 우리 팀을 골랐습니다 — 이적료 '+fmMoney(x.pr)+' · '+(how?'상대 감독이 보내 주기로 했습니다':'끌림 '+pv+' 대 잔류 의지 '+N.sv)+'. 공식 경기 '+FM_RD.DUTY+'번 뛸 때까지 팔 수 없습니다'); if(!how) ib(x.b, 'l', nm+' 선수가 '+A.nm+'(으)로 떠났습니다 — 잔류 의지 '+N.sv+' 대 끌림 '+pv+'. 이적료 '+fmMoney(x.pr)+'을 받았습니다'); }
  else { back(FM_RD.BACK); var np={rdS:W.world.sn}, a=x.act||{}; if(a.wage) np.w=Math.max(N.p.w, x.w); if(a.prom) np.prom={need:4, left:6, got:0, at:now}; np.m=Math.min(100, Math.round(N.p.mor)+5); P.c(x.b).pl[x.pid]=np;
    ib(x.a, 'l', nm+' 쟁탈전 실패 — '+(je?'우리 구단의 '+je+' 때문에 데려올 수 없었습니다':'선수가 남기로 했습니다 (잔류 의지 '+N.sv+' 대 끌림 '+pv+')')+'. 예치금 가운데 '+fmMoney(fmR1(x.pr*(1-FM_RD.BACK)))+'을 돌려받았습니다(위로금 '+fmMoney(fmR1(x.pr*FM_RD.BACK))+')'); ib(x.b, 'w', nm+' 선수를 지켰습니다! 잔류 의지 '+N.sv+' 대 끌림 '+pv+' — 위로금 '+fmMoney(fmR1(x.pr*FM_RD.BACK))+' · 이번 시즌에는 다시 걸 수 없습니다'); }
  q.rd[id]={st:win?'won':'kept', at:now, sv:N.sv, pv:pv, how:how||''}; return fmRdOut(P, q); }
function fmRdOut(P, q){ var out=P.out([{coll:'fm_market', id:'main', patch:q}]); out.forEach(function(p){ if(p.coll==='fm_club'){ if(p.patch.pl && !Object.keys(p.patch.pl).length) delete p.patch.pl; if(p.patch.led && !Object.keys(p.patch.led).length) delete p.patch.led; } }); return out; }
/* 관리자: 악의적인 신청을 무효로 — 예치금은 모두 돌려주고, ban 이면 이번 이적시장에는 그 감독이 다시 신청할 수 없다 */
function fmRdVoid(W, me, id, ban, now){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; var x=fmRds(W).filter(function(q){ return q.id===id; })[0]; if(!x || x.st!=='on') return {err:'진행 중인 쟁탈전이 아닙니다'}; var q={rd:{}}, pa={led:{}, inbox:{}}, pb={inbox:{}}, nm=fmBase(x.pid).n; q.rd[id]={st:'void', at:now, adm:1}; pa.led['rdb|'+id]=x.pr; if(ban) pa.rdBan=x.wk; pa.inbox['mrdv'+id]={t:now, k:'transfer', x:'관리자가 '+nm+' 쟁탈전을 무효로 했습니다 — 예치금을 모두 돌려받았습니다'+(ban?'. 이번 이적시장에는 다시 신청할 수 없습니다':'')}; pb.inbox['mrdv'+id]={t:now, k:'transfer', x:'관리자가 '+nm+' 선수에게 걸린 쟁탈전을 무효로 했습니다'};
  return {patches:[{coll:'fm_market', id:'main', patch:q}, {coll:'fm_club', id:x.a, patch:pa}, {coll:'fm_club', id:x.b, patch:pb}]}; }
/* 5분마다 · 앱을 열 때: 시작 공지 → 끝난 쟁탈전 정리 → 사전계약 서명 · 정리. 한 번에 하나씩(앞의 결과를 다음이 보게) */
function fmRdTick(W, now){ var w=W.world; if(!w || !w.clubs) return []; if(!(+w.rdAt>0)){ if(!fmLg(W).some(function(cid){ return fmHuman(W, cid); })) return [];      /* 새 리그: 첫 감독이 온 뒤부터 */ var out=[{coll:'fm_world', id:'main', patch:{rdAt:now+FM_RD.NOTICE}}]; fmLg(W).forEach(function(cid){ if(!fmHuman(W, cid)) return; var ib={}; ib['mrd0']={t:now, k:'notice', x:'새 규칙 「선수 쟁탈」 — 24시간 뒤('+fm12Fmt(now+FM_RD.NOTICE)+')부터 이적시장 기간에 다른 감독의 흔들리는 선수를 데려올 수 있습니다. 이적시장 › 쟁탈에서 보호 선수 '+FM_RD.PROT+'명을 골라 두세요(고르지 않으면 가치가 높은 '+FM_RD.PROT+'명). 잘 돌본 선수는 흔들리지 않습니다', go:'rd'}; out.push({coll:'fm_club', id:cid, patch:{inbox:ib}}); }); return out; }
  var x=fmRds(W).filter(function(q){ return q.st==='on' && now>=q.end; }).sort(function(a,b){ return a.end-b.end; })[0]; if(x) return fmRdEnd(W, x, now, ''); return fmPcTick(W, now); }

/* ── C. 사전계약 ── */
function fmPcOn(W, now){ var w=W.world, dm=86400000*((w.set&&w.set.days)||21)/21; return fmRdOn(W, now) && now>=(+w.sAt||0)+FM_PC.DAY*dm && !(typeof fmSeasonDone==='function' && fmSeasonDone(W)); }
function fmPcDep(p){ return Math.max(1, fmR1(fmValue(p)*FM_PC.DEP)); }
function fmPcInfo(W, me, pid, now){ var c=W.clubs[me], own=fmOwner(W)[pid], o=own&&W.clubs[own], L=[]; if(!c || c.ai || !own || own===me || !o || o.ai || o.virt || fmBase(pid).hp) return {ok:false, na:1, L:L}; var d=o.pl[pid], p=fmPlayer(pid, d, now, W.world.sn); if(p.ct>1 || d.loan) return {ok:false, na:1, L:L};
  var S=fmStay(W, own, p, now), M=((W.market&&W.market.pc)||{})[pid], put=function(ok, t, why){ L.push({ok:!!ok, t:t, why:ok?'':why}); }, sn=W.world.sn, mine=fmPcs(W).filter(function(x){ return x.sn===sn && x.of[me]; }), dep=fmPcDep(p), cur=M && M.sn===sn?M:null;
  put(fmPcOn(W, now), '겨울 이적시장이 열린 날부터 시즌 끝까지', '사전계약은 겨울 이적시장이 열리는 날(시즌 '+(FM_PC.DAY+1)+'일째)부터 할 수 있습니다'); put(!(cur && cur.st==='sign') && !(d.pc && d.pc.to), '아직 서명 전', '이미 다른 구단과 사전계약을 맺었습니다'); put(!(cur && cur.of[me]), '첫 제안', '이미 제안했습니다 — 한 번 낸 조건은 바꾸거나 거둘 수 없습니다');
  put(mine.length<FM_PC.NEW, '내 제안 '+mine.length+'/'+FM_PC.NEW+'건', '한 시즌에 '+FM_PC.NEW+'명까지 제안할 수 있습니다'); put(!mine.some(function(x){ return x.b===own && x.pid!==pid; }), '같은 구단 1명', '이번 시즌에 이미 이 구단의 선수에게 제안했습니다'); put(!fmRdOpen(W, pid) && !fmAuctionOf(W, pid), '다른 거래 없음', '쟁탈전 · 경매가 진행 중인 선수입니다');
  L=L.concat(fmRdCommon(W, me, own, p, now, S)); put(fmBudget(c)-fmCommitted(W, me)>=dep, '계약금 '+fmMoney(dep), '예산이 부족합니다 (계약금을 먼저 맡깁니다)'); return {ok:L.every(function(x){ return x.ok; }), L:L, p:p, own:own, S:S, dep:dep, cur:cur}; }
function fmPcNew(W, me, pid, k, y, now){ var I=fmPcInfo(W, me, pid, now); if(I.na) return {err:'이번 시즌에 계약이 끝나는 다른 감독의 선수에게만 제안할 수 있습니다'}; if(!I.ok) return {err:I.L.filter(function(x){ return !x.ok; })[0].why}; k=FM_RD_W[+k]?+k:0; y=fmClamp(Math.round(+y||3), 1, 4); var w=fmRdWage(I.p, k), we=fmWageErr(W, me, w, now); if(we) return {err:we}; var q={pc:{}}, led={}, ib={}, sn=W.world.sn, wait=I.S.v>=FM_PC.HOLD, sg=I.cur?I.cur.sg:now+FM_PC.WAIT;
  q.pc[pid]={b:I.own, sn:sn, st:'open', t:I.cur?I.cur.t:now, sg:sg, of:{}}; if(W.market&&W.market.pc&&W.market.pc[pid]&&W.market.pc[pid].sn!==sn) Object.keys(W.market.pc[pid].of||{}).forEach(function(z){ q.pc[pid].of[z]=null; }); q.pc[pid].of[me]={w:w, y:y, t:now, dep:I.dep}; led['pc|'+sn+'|'+pid]=-I.dep;
  ib['mpc'+sn+pid+me]={t:now, k:'contract', x:fmJosa('계약이 끝나는 '+I.p.n+' 선수에게 다른 구단이 사전계약을 제안했습니다 — '+(wait?'선수는 우리 재계약을 먼저 기다립니다. 시즌이 끝나기 전에 재계약하세요':'마음이 흔들려 '+fm12Fmt(sg)+'에 서명합니다. 그 전에 재계약하면 막을 수 있습니다')), p:pid};
  return {patches:[{coll:'fm_market', id:'main', patch:q}, {coll:'fm_club', id:me, patch:{led:led}}, {coll:'fm_club', id:I.own, patch:{inbox:ib}}], wait:wait, sg:sg, dep:I.dep}; }
function fmPcBest(W, x, skip){ var b=null, k; for(k in (x.of||{})){ var o=x.of[k]; if(!o || (skip && skip(k))) continue; if(!b || o.w>b.w || (o.w===b.w && o.t<b.t)) b=Object.assign({cid:k}, o); } return b; }
function fmPcTick(W, now){ var L=fmPcs(W), sn=W.world.sn, i; for(i=0;i<L.length;i++){ var x=L[i]; if(x.sn!==sn || (x.st!=='open' && x.st!=='sign')) continue; var o=W.clubs[x.b], d=o&&o.pl&&o.pl[x.pid], P=fmPatchMap(), q={pc:{}}, nm=fmBase(x.pid).n, k, tag=sn+'|'+x.pid;
    var msg=function(cid, tx){ var c=P.c(cid); c.inbox=c.inbox||{}; c.inbox['mpr'+sn+x.pid+cid]={t:now, k:'contract', x:fmJosa(tx), p:x.pid}; };
    if(x.st==='open' && (!d || !fmPlOk(d) || (+d.ct||0)>1)){ var ren=!!(d && (+d.ct||0)>1), sum=0; for(k in x.of) if(x.of[k]){ var cut=ren?FM_PC.BACK:0; P.c(k).led['pcb|'+tag]=fmR1(x.of[k].dep*(1-cut)); sum+=x.of[k].dep*cut; msg(k, nm+' 선수와의 사전계약이 무산됐습니다 — '+(ren?'원 소속 구단과 재계약했습니다. 계약금의 '+Math.round((1-FM_PC.BACK)*100)+'%를 돌려받았습니다':'선수의 소속이 바뀌었습니다. 계약금을 모두 돌려받았습니다')); } if(sum>0){ P.c(x.b).led['pcc|'+tag]=fmR1(sum); msg(x.b, nm+' 선수를 재계약으로 지켰습니다 — 사전계약을 제안한 구단의 위로금 '+fmMoney(fmR1(sum))); } q.pc[x.pid]={st:'void'}; return fmRdOut(P, q); }
    if(x.st==='open' && now>=x.sg && d){ var p=fmPlayer(x.pid, d, now, sn), S=fmStay(W, x.b, p, now); if(S.v>=FM_PC.HOLD) continue; var b=fmPcBest(W, x, function(cid){ return !fmHuman(W, cid); }); if(!b) continue; P.c(x.b).pl[x.pid]={pc:{to:b.cid, sn:sn, w:b.w, y:b.y}, ask:0};
      for(k in x.of) if(x.of[k] && k!==b.cid){ P.c(k).led['pcb|'+tag]=x.of[k].dep; msg(k, nm+' 선수가 다른 구단을 골랐습니다 — 계약금을 모두 돌려받았습니다'); } msg(b.cid, nm+' 선수와 사전계약을 맺었습니다! 시즌이 끝나면 합류합니다 (급여 '+fmPay(b.w)+' · '+b.y+'시즌)'); msg(x.b, nm+' 선수가 '+W.clubs[b.cid].nm+'와(과) 사전계약을 맺었습니다 — 시즌이 끝나면 이적료 없이 떠납니다 (잔류 의지 '+S.v+')'); q.pc[x.pid]={st:'sign', to:b.cid}; return fmRdOut(P, q); } }
  return []; }
/* 시즌이 넘어갈 때: 계약이 끝나 떠나는 선수를 사전계약 구단으로 (0.61 은퇴 · 드래프트까지 모두 끝난 마지막 패치에 얹는다) */
function fmPcRoll(W, ps, now){ var sn=W.world.sn, by={}, wp=null, L=fmPcs(W).filter(function(x){ return x.sn===sn && (x.st==='open' || x.st==='sign'); }), q={pc:{}}, lg={}, any=false; if(!L.length) return ps; ps.forEach(function(p){ if(p && p.coll==='fm_club'){ (by[p.id]=by[p.id]||[]).push(p); } if(p && p.coll==='fm_world' && p.patch && p.patch.sn) wp=p.patch; }); var last=function(cid, pid){ var v; (by[cid]||[]).forEach(function(p){ if(p.patch.pl && pid in p.patch.pl) v=p.patch.pl[pid]; }); return v; };
  var size=function(cid){ var ids={}, pl=W.clubs[cid].pl||{}, k; for(k in pl) if(fmPlOk(pl[k])) ids[k]=1; (by[cid]||[]).forEach(function(p){ for(var z in (p.patch.pl||{})) if(p.patch.pl[z]===null) delete ids[z]; else if(p.patch.pl[z] && Array.isArray(p.patch.pl[z].a) && p.patch.pl[z].tr!=null) ids[z]=1; }); return Object.keys(ids).length; };
  var put=function(cid){ var p={coll:'fm_club', id:cid, patch:{pl:{}, led:{}, inbox:{}}}; ps.push(p); (by[cid]=by[cid]||[]).push(p); return p.patch; };
  L.forEach(function(x){ var o=W.clubs[x.b], d=o&&o.pl&&o.pl[x.pid], nm=fmBase(x.pid).n, tag=sn+'|'+x.pid, ret=!!(wp && wp.ret && wp.ret[x.pid]!=null), gone=d && !ret && (last(x.b, x.pid)===null || x.st==='sign'), b=null, k; any=true;      /* 서명했으면 원 소속 구단의 자동 연장(선수 부족)보다 먼저 */
    if(gone) b=x.st==='sign'?Object.assign({cid:x.to}, x.of[x.to]):fmPcBest(W, x, function(cid){ return !fmHuman(W, cid); }); if(b && (!fmHuman(W, b.cid) || size(b.cid)>=FM_SQ_MAX)) b=null;
    for(k in x.of) if(x.of[k] && !(b && k===b.cid) && !(x.st==='sign' && k!==x.to)){ var y=put(k); y.led['pcb|'+tag]=x.of[k].dep; y.inbox['mpr'+sn+x.pid+k]={t:now, k:'contract', x:fmJosa(nm+' 선수를 데려오지 못했습니다 — '+(gone?(b?'다른 구단의 조건이 더 좋았습니다':'선수단에 자리가 없었습니다'):'선수가 원 소속 구단에 남거나 은퇴했습니다')+'. 계약금을 돌려받았습니다'), p:x.pid}; }
    if(b){ var p0=fmPlayer(x.pid, d, now, sn), n=JSON.parse(JSON.stringify(d)), st=d.st||{}, cr=d.car||{}, a2=fmSeasonAge(p0, fmRng('age|'+W.world.seed+'|'+sn+'|'+x.pid), sn+1); ['sr','ug','ugT','pt','cp','prom','ng','ngX','rs','rsD','rsW','upQ','fl','pc','rdS','bo','cl','so','amb','ambR','lp'].forEach(function(z){ delete n[z]; }); if(a2) n.a=a2; n.car={ap:(cr.ap||0)+(st.ap||0), g:(cr.g||0)+(st.g||0), as:(cr.as||0)+(st.as||0)}; n.st={ap:0,mn:0,g:0,as:0,rs:0,yc:0,rc:0,mom:0}; n.c=[100,now]; n.sus=0; n.ask=0; n.soA=0; n.req=0; n.loan=null; n.rc=0; n.ct=b.y; n.w=b.w; n.m=80;
      var t=put(b.cid); t.pl[x.pid]=n; t.duty={}; t.duty[x.pid]={t:0, p:0, at:now, sn:sn+1}; t.inbox['mpj'+sn+x.pid]={t:now+1, k:'transfer', x:nm+' 선수가 사전계약으로 합류했습니다 — 급여 '+fmPay(b.w)+' · '+b.y+'시즌', p:x.pid}; var f=put(x.b); if(last(x.b, x.pid)!==null) f.pl[x.pid]=null; f.inbox['mpj'+sn+x.pid]={t:now+1, k:'transfer', x:fmJosa(nm+' 선수가 사전계약대로 '+W.clubs[b.cid].nm+'(으)로 떠났습니다'), p:x.pid}; lg['p'+now.toString(36)+x.pid]={t:now, pid:x.pid, from:x.b, to:b.cid, amt:0}; }
    q.pc[x.pid]=null; });
  if(any){ q.log=lg; ps.push({coll:'fm_market', id:'main', patch:q}); ps.forEach(function(p){ if(p && p.coll==='fm_club') ['pl','led','inbox'].forEach(function(z){ if(p.patch[z] && !Object.keys(p.patch[z]).length) delete p.patch[z]; }); }); } return ps; }

/* ── 다른 규칙에 잇기 ── */
(function(){
  /* 출전 의무 세기: 공식 경기마다. 다치거나 징계로 못 뛰는 경기는 세지 않는다 */
  var _af=fmAfter; fmAfter=function(W, cid, si, sum, kind, fid, now){ var patch=_af.apply(this, arguments), c=W.clubs[cid], q=c&&c.duty, k; if(!patch || !c || c.ai || !q || !fm12Ofc(kind)) return patch; for(k in q){ var x=q[k], d=c.pl&&c.pl[k]; if(!x) continue; patch.duty=patch.duty||{}; if(!d || !fmPlOk(d) || (patch.pl && patch.pl[k]===null)){ patch.duty[k]=null; continue; } var m=sum.pl[si][k], played=!!(m && m.mn>=30), out=+d.inj>now || +d.sus>0; if(out && !played) { delete patch.duty[k]; continue; } var n=(+x.p||0)+(played?1:0);
      if(n>=FM_RD.DUTY){ patch.duty[k]=null; patch.inbox=Object.assign(patch.inbox||{}, fm12Msg(now+9, 'squad', fmBase(k).n+' 선수가 공식 경기 '+FM_RD.DUTY+'번을 채웠습니다 — 이제 팔거나 보낼 수 있습니다', 'dty'+k)); } else patch.duty[k]={t:(+x.t||0)+1, p:n}; } if(patch.duty && !Object.keys(patch.duty).length) delete patch.duty; return patch; };
  /* 의무가 남은 선수 · 사전계약을 맺은 선수는 옮기지 못한다 */
  var _tc=fmTradeCheck; fmTradeCheck=function(W, t, now){ var e=_tc.apply(this, arguments); if(e) return e; var y=''; (t.give||[]).some(function(id){ return !!(y=fmHoldWhy(W, t.from, id)); }) || (t.get||[]).some(function(id){ return !!(y=fmHoldWhy(W, t.to, id)); }); if(y) return fmJosa(y); if((t.give||[]).concat(t.get||[]).some(function(id){ return !!fmRdOpen(W, id); })) return '쟁탈전이 진행 중인 선수는 트레이드할 수 없습니다'; return ''; };
  var _lo=fmLoanOut; fmLoanOut=function(W, me, pid){ var y=fmHoldWhy(W, me, pid)||(fmRdOpen(W, pid)?'쟁탈전이 진행 중인 선수입니다':''); return y?{err:fmJosa(y)}:_lo.apply(this, arguments); };
  var _fw=fmFlWhy; fmFlWhy=function(W, me, pid){ var y=fmHoldWhy(W, me, pid)||(fmRdOpen(W, pid)?'쟁탈전이 진행 중인 선수입니다':''); return y?fmJosa(y):_fw.apply(this, arguments); };
  var _of=fmOffers; fmOffers=function(W, me){ return (_of.apply(this, arguments)||[]).filter(function(x){ return !fmHoldWhy(W, me, x.pid) && !fmRdOpen(W, x.pid); }); };
  var _rn=fmRpNew; fmRpNew=function(W, me, rq, pid){ var y=fmHoldWhy(W, me, pid)||(fmRdOpen(W, pid)?'쟁탈전이 진행 중인 선수입니다':''); return y?{err:fmJosa(y)}:_rn.apply(this, arguments); };
  var _bo=fmBuyout; fmBuyout=function(W, me, pid){ if(fmRdOpen(W, pid)) return {err:'쟁탈전이 진행 중인 선수입니다'}; var o=fmOwner(W)[pid], d=o&&W.clubs[o].pl[pid]; if(d && d.pc && d.pc.to) return {err:'사전계약을 맺은 선수입니다'}; return _bo.apply(this, arguments); };
  var _bd=fmBid; fmBid=function(W, me, pid){ if(fmRdOpen(W, pid)) return {err:'쟁탈전이 진행 중인 선수입니다'}; return _bd.apply(this, arguments); };
  var _nb=fmNgBlock; fmNgBlock=function(W, me, p){ var d=p.d||{}; if(d.pc && d.pc.to) return fmJosa(p.n+' 선수는 '+((W.clubs[d.pc.to]||{}).nm||'다른 구단')+'와(과) 사전계약을 맺어 재계약할 수 없습니다'); return _nb.apply(this, arguments); };
  var _ro=fmRollover; fmRollover=function(W, now){ return fmPcRoll(W, _ro.apply(this, arguments), now); };
  var _mt=fmMarketTrim; fmMarketTrim=function(W, now){ var out=_mt.apply(this, arguments), rd=(W.market&&W.market.rd)||{}, k; for(k in rd) if(rd[k] && rd[k].st!=='on' && now-(+rd[k].end||0)>2*86400000) (out.rd=out.rd||{})[k]=null; return out; };
})();

/* ══════════ v0.64 돌발 사건 · 팬심 · 명예의 전당 · 선수 도감 ══════════
   매일 되풀이되는 할 일은 많은데 예상 못 한 일은 적고, 리그를 새로 시작하면 남는 것이 없었다.

   A. 돌발 사건 — 감독마다 하루(한국 날짜) 한 번쯤(75%). 날짜 · 구단 · 리그 시드로 정해져 다시 열어도 같다. 고르기 전에 효과와 확률을 모두 보여 준다.
      효과는 작게: 선수 사기 ±3~8 · 팀 사기 ±1~3 · 컨디션 ±2~6 · 돈 −2~+3억 · 팬심 ±1~5. 며칠에 걸쳐 이어지는 이야기(3편)도 있다. 하지 않아도 불이익은 없다.
      club.ev6 = {d:날짜, k:사건, o:고른 것, r:갈래 결과(a/b)}  ·  club.ev6c = {k:이야기, s:다음 편, o:지난 선택, d:지난 날짜}
   B. 팬심 — 구단마다 0~100(처음 50). 공식 경기 결과 · 사건으로 오르내리고 천천히 50 으로 돌아온다. 홈 관중 수입에 0.90~1.10배. club.fan = {v}
   C. 명예의 전당 — fm_hall/main. 시즌이 끝날 때마다 우승 · 컵 · 챔스 · 감독 순위를 적는다. 리그를 초기화해도 지우지 않는다(store.js FMS.replace). world.hall = {시즌:1} 은 적은 표시.
   D. 선수 도감 — fm_hall/d…(감독 이름마다). 내 선수가 된 적이 있는 실제 선수 · 전설을 모은다. 리그가 바뀌어도 감독 이름으로 이어진다. club.dx = {선수:1} 은 적은 표시. 보상은 없고 칭호만 */

/* ── A. 돌발 사건 ── 효과: m 그 선수 사기 · tm 팀 사기 · co 그 선수 컨디션 · tc 팀 컨디션 · $ 돈(억) · f 팬심 · ug 출전 불만(−면 줄어듦)
   o: [글, 효과] 또는 [글, {p:확률, a:좋은 쪽, b:나쁜 쪽}] */
var FM_E6_P=.75, FM_E6={
  row:{t:'라커룸의 고성', who:'star', q:'훈련이 끝난 라커룸에서 {n} 선수와 동료가 목소리를 높였습니다. 모두가 감독님의 얼굴만 보고 있습니다.', o:[['둘을 따로 불러 끝까지 듣는다',{m:4,tm:1,tc:-1}],['모두 앞에서 팀 규율을 다시 말한다',{p:.6,a:{tm:3},b:{tm:-2,m:-3}}],['주장에게 맡긴다',{m:1}]]},
  spon:{t:'동네 업체의 제안', q:'훈련장 옆 국밥집이 유니폼 소매 광고를 제안했습니다. 조건은 시즌 내내 시식회 참석입니다.', o:[['받는다',{$:2,tc:-2}],['대신 팬 무료 시식회를 연다',{f:4}],['정중히 거절한다',{tm:1}]]},
  fan:{t:'팬 미팅 요청', who:'star', q:'서포터스가 {n} 선수와의 팬 미팅을 요청했습니다. 경기 준비로 바쁜 시기입니다.', o:[['{n} 선수를 보낸다',{f:4,co:-6,m:2}],['선수단 모두 참석한다',{f:5,tc:-3}],['다음으로 미룬다',{f:-2}]]},
  yth:{t:'유망주의 부탁', who:'youth', q:'{n} 선수가 문을 두드렸습니다. 「감독님, 훈련이 끝나고 30분만 더 봐 주실 수 있나요?」', o:[['함께 남아 가르친다',{m:7,co:-4}],['코치를 붙여 준다',{m:4,$:-.5}],['쉬는 것도 훈련이라고 말한다',{p:.5,a:{m:3,co:4},b:{m:-3}}]]},
  bench:{t:'벤치의 한숨', who:'bench', q:'요즘 출전이 적은 {n} 선수가 혼자 슈팅 연습을 하고 있습니다.', o:[['옆에 서서 이야기를 들어 준다',{m:5,ug:-15}],['연습 경기에서 기회를 준다',{ug:-25,co:-5,m:3}],['지켜보기만 한다',{}]]},
  vet:{t:'노장의 저녁 초대', who:'vet', q:'{n} 선수가 후배들을 데리고 저녁을 사겠다고 합니다. 내일도 훈련이 있습니다.', o:[['구단 카드를 준다',{$:-1,tm:3}],['짧게 끝내라고 한다',{tm:1}],['함께 간다',{p:.7,a:{tm:4,tc:-2},b:{tc:-5,tm:1}}]]},
  weath:{t:'폭우 예보', q:'내일 훈련장에 큰비가 온다고 합니다.', o:[['실내에서 전술 영상을 본다',{tc:4}],['빗속에서도 훈련한다',{p:.5,a:{tm:3},b:{tc:-4,tm:-1}}],['하루 쉰다',{tc:3,tm:1}]]},
  press:{t:'기자의 도발', q:'한 기자가 「이 팀은 운이 좋을 뿐」이라고 썼습니다. 선수들도 읽었습니다.', o:[['기사를 라커룸 벽에 붙인다',{p:.65,a:{tm:3},b:{tm:-2}}],['공개적으로 반박한다',{f:3,tm:-1}],['무시한다',{}]]},
  kit:{t:'유니폼이 바뀌어 왔다', q:'세탁소가 옆 동네 팀 유니폼을 보냈습니다. 훈련까지 한 시간.', o:[['그냥 입고 훈련한다',{p:.6,a:{tm:3,f:1},b:{f:-2}}],['급히 새로 산다',{$:-1}],['조끼만 입고 한다',{tm:1}]]},
  dog:{t:'훈련장에 온 강아지', q:'길 잃은 강아지가 훈련장을 뛰어다닙니다. 선수들이 웃음을 멈추지 못합니다.', o:[['주인을 찾을 때까지 돌본다',{f:4,$:-.5}],['오늘의 마스코트로 삼는다',{tm:3,tc:-1}],['보호소에 연락한다',{f:2}]]},
  vid:{t:'화제가 된 영상', who:'any', q:'{n} 선수의 훈련 중 묘기가 인터넷에서 화제입니다.', o:[['구단 채널에 올린다',{f:4,m:2}],['경기에서 보여 달라고 한다',{p:.55,a:{m:6,f:2},b:{m:-4}}],['훈련에 집중하라고 한다',{m:-2,tm:1}]]},
  bus:{t:'고장 난 원정 버스', q:'원정 버스가 고속도로 한가운데에서 멈췄습니다.', o:[['택시를 부른다',{$:-1.5}],['내려서 가볍게 몸을 푼다',{p:.6,a:{tm:3},b:{tc:-4}}],['정비사를 기다린다',{tc:-2}]]},
  don:{t:'이름 모를 기부', q:'「우리 동네 팀을 응원합니다」라는 쪽지와 함께 봉투가 도착했습니다.', o:[['시설에 쓴다',{$:1.5}],['어린이 축구교실을 연다',{f:5}],['선수단 회식을 한다',{tm:3}]]},
  gk:{t:'골키퍼의 징크스', who:'gk', q:'{n} 선수가 늘 신던 양말을 잃어버렸다며 불안해합니다.', o:[['같은 양말을 구해 온다',{$:-.5,m:6}],['징크스는 깨라고 있는 것이라 말한다',{p:.5,a:{m:7},b:{m:-5}}],['웃어넘긴다',{m:-1}]]},
  food:{t:'식단 논쟁', q:'영양사가 라면 금지령을 제안했습니다. 선수들의 눈빛이 흔들립니다.', o:[['금지한다',{tc:5,tm:-2}],['이긴 날만 허락한다',{tm:2,tc:1}],['자율에 맡긴다',{tm:3,tc:-3}]]},
  old:{t:'옛 선수의 편지', q:'동네에서 오래 뛰었던 어르신이 응원 편지를 보냈습니다.', o:[['경기 전에 읽어 준다',{tm:3}],['홈 경기에 초대한다',{f:4,$:-.5}],['답장을 쓴다',{f:2}]]},
  c1_1:{ch:'c1', s:1, t:'이야기 — 방황 ①', who:'youth', q:'{n} 선수가 훈련에 두 번 연속 늦었습니다. 눈이 부어 있습니다.', o:[['이유를 묻는다',{m:4}],['벌금을 매긴다',{$:1,m:-6}],['모른 척 지켜본다',{}]]},
  c1_2:{ch:'c1', s:2, t:'이야기 — 방황 ②', who:'same', q:['「할머니가 편찮으세요. 새벽마다 병원에 다녀와요.」 {n} 선수가 어렵게 털어놓았습니다.','{n} 선수가 짐을 챙겨 나가려다 감독님과 마주쳤습니다. 새벽마다 병원에 다녀왔다고 합니다.','동료가 귀띔했습니다. {n} 선수가 새벽마다 할머니 병원에 다녀온다고 합니다.'], o:[['훈련 시간을 바꿔 준다',{m:7,tc:-1}],['구단이 병원비를 돕는다',{$:-2,m:9,f:3}],['며칠 쉬게 한다',{m:4,co:8}]]},
  c1_3:{ch:'c1', s:3, t:'이야기 — 방황 ③', who:'same', q:'할머니가 휠체어를 타고 훈련장에 오셨습니다. {n} 선수가 오늘 유난히 열심히 뜁니다.', o:[['홈 경기 맨 앞자리를 드린다',{m:8,tm:3,f:4}],['{n} 선수에게 주장 완장을 하루 맡긴다',{m:9,tm:1}]]},
  c2_1:{ch:'c2', s:1, t:'이야기 — 카메라 ①', q:'방송국이 우리 팀의 며칠을 다큐멘터리로 찍고 싶다고 합니다.', o:[['모두 공개한다',{f:3,tm:-1}],['경기만 허락한다',{f:1}],['거절한다',{tm:1}]]},
  c2_2:{ch:'c2', s:2, t:'이야기 — 카메라 ②', who:'star', q:['카메라가 라커룸까지 들어왔습니다. {n} 선수가 마이크를 찬 채 불평을 했습니다.','감독 인터뷰를 부탁합니다. 「이 팀에서 가장 믿는 선수는 누구입니까?」','거절했는데도 방송국이 훈련장 밖에서 망원 렌즈로 찍고 있습니다. {n} 선수가 손을 흔듭니다.'], o:[['있는 그대로 내보내게 한다',{p:.5,a:{f:6},b:{f:2,m:-5}}],['{n} 선수를 칭찬한다',{m:6,f:1}],['선수들을 먼저 감싼다',{tm:3}]]},
  c2_3:{ch:'c2', s:3, t:'이야기 — 카메라 ③', q:'방송이 나갔습니다. 동네 식당마다 우리 팀 이야기입니다.', o:[['선수들과 함께 다시 본다',{tm:4}],['시청자들을 홈 경기에 초대한다',{f:7,$:-1}],['출연료를 받는다',{$:2.5}]]}};
var FM_E6_CH={c1:{who:'youth', p:.07}, c2:{p:.05}};
function fmE6Pick(W, me, who, r, now, keep){ var sq=fmSquad(W, me, now).filter(function(p){ return !p.d.loan && !p.inj; }), by=function(f){ return sq.slice().sort(function(a,b){ return f(b)-f(a) || (a.id<b.id?-1:1); })[0]||null; }; if(who==='same' && keep) return sq.filter(function(p){ return p.id===keep; })[0]||null; if(!who) return null;
  if(who==='star') return by(function(p){ return p.ca; }); if(who==='gk') return sq.filter(function(p){ return p.pos[0]==='GK'; }).sort(function(a,b){ return b.ca-a.ca; })[0]||null; if(who==='youth'){ var y=sq.filter(function(p){ return p.age<=22; }); return y.length?y[r.i(y.length)]:null; } if(who==='vet'){ var v=sq.filter(function(p){ return p.age>=31; }); return v.length?v[r.i(v.length)]:null; }
  if(who==='bench'){ var B=fmSrBoard(W, me, now), b=sq.filter(function(p){ return p.pos[0]!=='GK' && fmUgOf(W, me, p, now, B)>=20; }); return b.length?b[r.i(b.length)]:null; } return sq.length?sq[r.i(sq.length)]:null; }
/* 오늘의 사건 → {k, d, t, q, p(선수), o:[{t, e|{p,a,b}}], done, sel, r} 또는 null */
function fmE6(W, me, now){ var c=W.clubs[me]; if(!c || c.ai || !W.world) return null; var d=fmDay(now), z=c.ev6||{}, ch=c.ev6c, r=fmRng('ev64|'+W.world.seed+'|'+me+'|'+d), gate=r(), k='', pick=r(), v=0, keep=null, r2=fmRng('ev64p|'+W.world.seed+'|'+me+'|'+d), P=null;
  if(z.d===d && FM_E6[z.k]){ k=z.k; keep=z.p||null; v=+z.v||0; }
  else if(ch && ch.k && ch.s<=3 && FM_E6[ch.k+'_'+ch.s]){ k=ch.k+'_'+ch.s; keep=ch.p||null; v=+ch.o||0; }      /* 이어지는 이야기는 다음 날(며칠 뒤에 열어도) 반드시 */
  else { if(gate>=FM_E6_P) return null; var chs=Object.keys(FM_E6_CH), acc=0, i; for(i=0;i<chs.length;i++){ acc+=FM_E6_CH[chs[i]].p; if(!k && pick<acc) k=chs[i]+'_1'; } if(k && (c.ev6h||{})[FM_E6[k].ch]===W.world.sn) k='';      /* 같은 이야기는 한 시즌에 한 번 */ var L=Object.keys(FM_E6).filter(function(x){ return !FM_E6[x].ch; }); if(!k) k=L[r.i(L.length)]; }
  var E=FM_E6[k]; if(E.who){ P=keep?fmE6Pick(W, me, 'same', r2, now, keep):null; if(!P) P=fmE6Pick(W, me, E.who==='same'?'youth':E.who, r2, now); if(!P){ if(z.d===d) P=null; else { k='press'; E=FM_E6[k]; } } }
  var nm=P?P.n:'선수', tx=function(s){ return String(s).replace(/\{n\}/g, nm); }, q=Array.isArray(E.q)?E.q[Math.min(E.q.length-1, v)]:E.q;
  return {k:k, d:d, t:E.t, q:tx(q), p:P?P.id:null, v:v, ch:E.ch||'', s:E.s||0, o:E.o.map(function(x){ return {t:tx(x[0]), e:x[1]}; }), done:z.d===d && z.o!=null, sel:z.d===d?z.o:null, r:z.d===d?(z.r||''):''}; }
function fmE6Tx(e, nm){ var L=[], s=function(v){ return (v>0?'+':'−')+Math.abs(v); }; if(e.m) L.push((nm||'선수')+' 사기 '+s(e.m)); if(e.tm) L.push('팀 사기 '+s(e.tm)); if(e.co) L.push((nm||'선수')+' 컨디션 '+s(e.co)); if(e.tc) L.push('팀 컨디션 '+s(e.tc)); if(e.ug) L.push('출전 불만 '+s(e.ug)); if(e.f) L.push('팬심 '+s(e.f)); if(e.$) L.push((e.$>0?'+':'−')+fmMoney(Math.abs(e.$))); return L.length?L.join(' · '):'변화 없음'; }
function fmE6Act(W, me, i, now){ var E=fmE6(W, me, now), c=W.clubs[me]; if(!E) return {err:'오늘은 사건이 없습니다'}; if(E.done) return {err:'오늘은 이미 골랐습니다'}; var o=E.o[i]; if(!o) return {err:'없는 선택입니다'}; var e=o.e, br='', p={pl:{}, led:{}, ev6:null};
  if(e.p!=null && e.a){ br=fmRng('ev64r|'+W.world.seed+'|'+me+'|'+E.d+'|'+i)()<e.p?'a':'b'; e=e[br]; }
  if(e.$<0 && fmBudget(c)-fmCommitted(W, me)<-e.$) return {err:'예산이 부족합니다 ('+fmMoney(-e.$)+')'};
  var sq=fmSquad(W, me, now), np=function(id){ return p.pl[id]||(p.pl[id]={}); }; if(e.tm || e.tc) sq.forEach(function(x){ if(e.tm) np(x.id).m=fmClamp(Math.round(x.mor+e.tm), 15, 100); if(e.tc) np(x.id).c=[fmClamp(Math.round((x.cond+e.tc)*10)/10, 20, 100), now]; });
  if(E.p){ var t=sq.filter(function(x){ return x.id===E.p; })[0]; if(t){ if(e.m) np(t.id).m=fmClamp(Math.round((np(t.id).m!=null?np(t.id).m:t.mor)+e.m), 15, 100); if(e.co) np(t.id).c=[fmClamp(Math.round(((np(t.id).c?np(t.id).c[0]:t.cond)+e.co)*10)/10, 20, 100), now]; if(e.ug) np(t.id).ug=Math.max(0, fmUgOf(W, me, t, now)+e.ug); } }
  if(e.$) p.led['ev6|'+E.d]=e.$; if(e.f) p.fan={v:fmFanTo(c, e.f)}; p.ev6={d:E.d, k:E.k, o:i, r:br, p:E.p, v:E.v}; if(E.ch){ if(E.s<3) p.ev6c={k:E.ch, s:E.s+1, o:i, p:E.p, d:E.d}; else p.ev6c=null; if(E.s===1){ p.ev6h={}; p.ev6h[E.ch]=W.world.sn; } }
  if(!Object.keys(p.pl).length) delete p.pl; if(!Object.keys(p.led).length) delete p.led; return {patches:[{coll:'fm_club', id:me, patch:p}], e:e, r:br, nm:E.p?fmBase(E.p).n:''}; }

/* ── B. 팬심 ── */
var FM_FAN={W:2, D:0, L:-1.5, BIG:1.5, HU:1, BACK:.03, MUL:.10};
function fmFan(c){ var v=c&&c.fan&&+c.fan.v; return v>=0?fmClamp(v, 0, 100):50; }
function fmFanTo(c, d){ return Math.round(fmClamp(fmFan(c)+d, 0, 100)*10)/10; }
function fmFanMul(c){ return 1+(fmFan(c)-50)/50*FM_FAN.MUL; }
function fmFanNm(v){ return v>=80?'열광':(v>=62?'들뜸':(v>=42?'보통':(v>=22?'실망':'분노'))); }
function fmFanMatch(W, cid, si, sum, kind){ var g=si===0?[sum.hg,sum.ag]:[sum.ag,sum.hg], w=sum.win===si, dr=sum.win===-1, opp=si===0?sum.a:sum.h, d=w?FM_FAN.W:(dr?FM_FAN.D:FM_FAN.L), v=fmFan(W.clubs[cid]); if(Math.abs(g[0]-g[1])>=3) d+=g[0]>g[1]?FM_FAN.BIG:-FM_FAN.BIG; if(fmHuman(W, opp)) d+=w?FM_FAN.HU:(dr?0:-FM_FAN.HU); d+=(50-v)*FM_FAN.BACK; return Math.round(d*10)/10; }
(function(){ var _af=fmAfter; fmAfter=function(W, cid, si, sum, kind, fid, now){ var patch=_af.apply(this, arguments), c=W.clubs[cid]; if(!patch || !c || c.ai || c.virt || !fm12Ofc(kind)) return patch; var k='g|'+kind+'|'+W.world.sn+'|'+fid; if(patch.led && patch.led[k]>0) patch.led[k]=fmR1(patch.led[k]*fmFanMul(c)); patch.fan={v:fmFanTo(c, fmFanMatch(W, cid, si, sum, kind))}; return patch; }; })();
/* 경기 뒤 팬 반응 두 줄 (지어낸 별명) */
var FM_FAN_NM=['남쪽스탠드','잔디지기','열두번째선수','북소리','막차타고홈으로','도시락부대','시즌권3년차','비오는날의응원','골대뒤명당','목이쉰아저씨','응원가작곡가','파란우산'], FM_FAN_TX={
  bw:['오늘은 {m} 하나로 다 했다. 표값 두 배로 내도 아깝지 않다','이런 경기는 녹화해서 평생 본다','{o} 팬 친구한테 전화했는데 안 받네'],
  w:['이기는 게 이렇게 좋다. 내일 출근도 괜찮다','{m} 오늘 눈빛이 달랐다','승점 3점 챙겼으면 된 거다. 다음!','경기 끝나고 다 같이 응원가 불렀다'],
  d:['비겼는데 왜 진 기분이지','한 골만 더 넣었으면…','원정 온 보람은 있었다. 다음엔 꼭'],
  l:['괜찮다. 그래도 다음 경기에 간다','감독님, 교체가 너무 늦었어요','{o}한테 지는 건 유독 아프다','집에 가는 버스가 조용했다'],
  bl:['오늘은 할 말이 없다','환불은 바라지도 않는다. 다음엔 뛰기라도 하자','그래도 {m}은(는) 끝까지 뛰더라']};
function fmFanTalk(key, res, diff, opp, mom){ var g=res==='w'?(diff>=3?'bw':'w'):(res==='d'?'d':(diff<=-3?'bl':'l')), r=fmRng('fan|'+key), T=FM_FAN_TX[g].slice(), N=FM_FAN_NM.slice(), out=[]; for(var i=0;i<2 && T.length;i++){ var t=T.splice(r.i(T.length),1)[0], n=N.splice(r.i(N.length),1)[0]; out.push({n:n, x:fmJosa(t.replace(/\{m\}/g, mom||'우리 선수').replace(/\{o\}/g, opp||'상대'))}); } return out; }

/* ── C. 명예의 전당 ── */
function fmHallOf(W, h, sn){ var nm=function(cid){ var c=W.clubs[cid]; return c?c.nm:(typeof cid==='string'?cid:''); }, mg=function(cid){ var i=(h.table||[]).indexOf(cid); return i>=0?((h.mgr||[])[i]||''):''; }, two=function(cid){ return cid?[mg(cid), nm(cid)]:null; }, tb=[]; (h.table||[]).forEach(function(cid, i){ var m=(h.mgr||[])[i]; if(!m) return; tb.push([m, nm(cid), (h.rk && h.rk[cid]!=null?+h.rk[cid]:i)+1, (h.pts||[])[i]||0]); });
  var o={sn:sn, at:h.at||0, ch:two(h.champ), cup:two(h.cup), cl:two(h.cl), n:h.lgs?FM_LG_N:(h.table||[]).length, tb:tb}; if(h.rk && h.table) o.chs=h.table.filter(function(c){ return +h.rk[c]===0; }).map(two);
  if(Array.isArray(h.lgs) && h.lgs.length && h.lgs[0] && h.lgs[0].t){ o.chs=h.lgs.map(function(L){ var c=L.t[0], d=typeof fmLgDef==='function'?fmLgDef(L.k):null; return [W.clubs[c] && !W.clubs[c].virt?mg(c):'', nm(c), d?d.nm:L.k]; }); }      /* v0.78 가상 구단이 우승한 리그도 — 리그마다 [감독, 구단, 리그] */ if(h.cups) o.cups=h.cups.map(two); if(h.top && fmBase(h.top)) o.top=[fmBase(h.top).n, +h.topG||0]; var er=fmEvrAll(W).filter(function(r){ return r.sn===sn && !r.live; }); if(er.length) o.er=er.map(function(r){ return [r.m, r.nm, r.tm, r.n==null?-1:r.w, r.d||0, r.l||0, r.reach, r.fin]; }); return o; }
/* 끝난 시즌 가운데 아직 적지 않은 것 + 감독마다 새로 모은 선수 → 패치들 (서버 · 기기 함께) */
function fmHallTick(W, now){ var w=W.world, out=[]; if(!w || !w.clubs || !w.seed) return out; var h=w.hist||{}, done=w.hall||{}, s={}, m={}, k, n=0; for(k in h){ if(!h[k] || !h[k].table || done[k]===3) continue; s[k]=fmHallOf(W, h[k], +k.slice(1)||0); m[k]=3; n++; }      /* v0.77.1 시즌 뒤 대회의 우승이 순위표보다 먼저 hist 에 적혀 빈 시즌이 새겨지던 것 — 순위표가 있을 때만 적고, 전에 적은 시즌(1)은 한 번 다시 적는다(2) */ if(n){ var L={}; L[w.seed]={s:s}; if(!Object.keys(done).length) L[w.seed].t=now; out.push({coll:'fm_hall', id:'main', patch:{L:L}}, {coll:'fm_world', id:'main', patch:{hall:m}}); }
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || !c.mgr || !c.mgr.n) return; var dx=c.dx||{}, add={}, a=0, d=fmDay(now); for(var id in (c.pl||{})){ var x=c.pl[id]; if(dx[id] || !fmPlOk(x) || x.loan || !fmDexIn(id)) continue; add[id]=d; a++; } if(!a) return; var mk={}; Object.keys(add).forEach(function(z){ mk[z]=1; }); out.push({coll:'fm_hall', id:fmDexId(c.mgr.n), patch:{n:c.mgr.n, p:add}}, {coll:'fm_club', id:cid, patch:{dx:mk}}); }); return out; }
/* 초기화 직전: 끝났지만 아직 넘어가지 않은 시즌(또는 절반 넘게 치른 시즌)도 남긴다 */
function fmHallLast(W, now){ var w=W.world, out=fmHallTick(W, now); if(!w || !w.clubs || (w.hist||{})['s'+w.sn]) return out; var fin=false; try{ fin=fmSeasonDone(W); }catch(e){} var MLG=!!(w.lgs && w.lgs.length), T=MLG?fmTableRoll(W):fmTable(W), pl=T.reduce(function(a,t){ return a+t.p; },0)/(T.length||1), tot=MLG?30:2*(T.length-1); if(!fin && !(pl>=tot/2)) return out; var cup='', cl=''; try{ var C=fmCup(W); cup=C[C.length-1][0].win||''; }catch(e){} try{ cl=fmCLOn(W)?fmCL(W).champ||'':''; }catch(e){}
  var h={champ:T[0].cid, cup:cup, cl:cl, table:T.map(function(t){ return t.cid; }), pts:T.map(function(t){ return t.pts; }), mgr:T.map(function(t){ var c=W.clubs[t.cid]; return c.ai?'':c.mgr.n; }), at:now}; if(MLG){ h.rk={}; T.forEach(function(t){ h.rk[t.cid]=t.rk; }); h.lgs=[1]; } var o=fmHallOf(W, h, w.sn), s={}, L={}; if(!fin) o.cut=Math.round(pl)+'/'+tot; s['s'+w.sn]=o; L[w.seed]={s:s}; out.push({coll:'fm_hall', id:'main', patch:{L:L}}); return out; }
/* 관리자가 직접 적는 지난 기록 */
function fmHallAdd(W, me, o, now){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; var t=function(x, n){ return String(x||'').trim().slice(0, n||20); }, lab=t(o.lab), ch=t(o.ch); if(!lab || !ch) return {err:'시즌 이름과 리그 우승 감독을 적어 주세요'}; var x={}; x['x'+now.toString(36)]={lab:lab, at:now, ch:[ch, t(o.chc)], cup:o.cup?[t(o.cup), t(o.cupc)]:null, cl:o.cl?[t(o.cl), t(o.clc)]:null}; return {patches:[{coll:'fm_hall', id:'main', patch:{X:x}}]}; }
function fmHallDel(W, me, k){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; if(!/^x[a-z0-9]+$/.test(k)) return {err:'직접 적은 기록만 지울 수 있습니다'}; var x={}; x[k]=null; return {patches:[{coll:'fm_hall', id:'main', patch:{X:x}}]}; }
/* 보기: 시즌 목록(최근 먼저) · 감독 통산 */
function fmHallView(doc){ var L=(doc&&doc.L)||{}, X=(doc&&doc.X)||{}, S=[], M={}, get=function(n){ return M[n]||(M[n]={n:n, ch:0, cup:0, cl:0, sn:0, best:99, pts:0, ec:0, ew:0, ed:0, el:0}); }; Object.keys(L).forEach(function(k){ var l=L[k]; if(!l || !l.s) return; Object.keys(l.s).forEach(function(z){ if(l.s[z]) S.push(Object.assign({lg:k, t0:+l.t||0}, l.s[z])); }); }); Object.keys(X).forEach(function(k){ if(X[k]) S.push(Object.assign({k:k, man:1}, X[k])); });
  S.forEach(function(s){ var c=function(p, f, v){ if(p && p[0]){ var g=get(p[0]); g[f]++; g.pts+=v; } }; if(!s.cut){ (s.chs||[s.ch]).forEach(function(p){ c(p, 'ch', 10); }); (s.cups||[s.cup]).forEach(function(p){ c(p, 'cup', 5); }); c(s.cl, 'cl', 8); } (s.tb||[]).forEach(function(r){ var g=get(r[0]); g.sn++; if(r[2]<g.best) g.best=r[2]; if(r[2]===2) g.pts+=3; else if(r[2]===3) g.pts+=1; }); (s.er||[]).forEach(function(r){ var g=get(r[0]); if(r[7]==='ch'){ g.ec++; g.pts+=5; } else if(r[7]==='ru') g.pts+=2; if(r[3]>=0){ g.ew+=+r[3]||0; g.ed+=+r[4]||0; g.el+=+r[5]||0; } }); });
  /* 리그마다 몇 번째 리그인지: 먼저 시작한 순서 */ var o=Object.keys(L).filter(function(k){ return L[k] && L[k].s; }).sort(function(a,b){ var f=function(k){ return Math.min.apply(null, Object.keys(L[k].s).map(function(z){ return (L[k].s[z]&&+L[k].s[z].at)||9e15; })); }; return f(a)-f(b); }); S.forEach(function(s){ if(s.lg) s.no=o.indexOf(s.lg)+1; });
  return {S:S.sort(function(a,b){ return (b.at||0)-(a.at||0); }), M:Object.keys(M).map(function(k){ return M[k]; }).sort(function(a,b){ return b.pts-a.pts || b.ch-a.ch || a.best-b.best || (a.n<b.n?-1:1); })}; }

/* ── D. 선수 도감 ── */
function fmDexIn(id){ var b=fmBase(id); return !!(b && (/^p/.test(id) || b.lg || b.hp)); }      /* 실제 선수 팩 · 전설 · 재미로 선수. 가상 유망주 · 유스는 세지 않는다 */
function fmDexId(n){ return 'd'+fmHash('dex|'+n).toString(36); }
var FM_DEX_T=[[0,'새내기 스카우트'],[40,'눈 밝은 스카우트'],[90,'수집가'],[160,'큰손'],[260,'전설의 단장'],[400,'살아 있는 도감']];
function fmDexRank(n){ var i=0; FM_DEX_T.forEach(function(x, k){ if(n>=x[0]) i=k; }); return {nm:FM_DEX_T[i][1], next:FM_DEX_T[i+1]||null}; }
/* 묶음: 전설 · 나라(12명 이상) · 클럽(9명 이상) → [{k, nm, ids, n}] */
function fmDexSets(have){ var N={}, C={}, L=[], all=FM_PACK_IDS.slice(); Object.keys(FM_BASE).forEach(function(id){ var b=FM_BASE[id]; if(b && b.lg && all.indexOf(id)<0) all.push(id); }); all.forEach(function(id){ var b=FM_BASE[id]; if(!b) return; if(b.lg){ L.push(id); return; } if(b.nat) (N[b.nat]=N[b.nat]||[]).push(id); fmCls(b).slice(0,1).forEach(function(c){ (C[c]=C[c]||[]).push(id); }); });
  var out=[], put=function(k, nm, ids, t){ out.push({k:k, nm:nm, ids:ids, t:t, n:ids.filter(function(x){ return have[x]; }).length}); }; if(L.length) put('L', '전설', L, '전설'); Object.keys(N).forEach(function(k){ if(N[k].length>=12) put('N'+k, FM_NAT[k]||k, N[k], '나라'); }); Object.keys(C).forEach(function(k){ if(C[k].length>=9) put('C'+k, (((FM_CLT&&FM_CLT.c)||{})[k]||[k])[0], C[k], '클럽'); }); return {all:all, sets:out}; }

/* ══════════ v0.67 AI 감독 · 멘토링 · 라커룸(리더 · 친한 선수) ══════════
   A. AI 구단의 감독 — 지어낸 이름 · 여섯 유형(압박 · 점유 · 역습 · 실리 · 육성 · 스타). 유형은 전술 색깔과 영입 취향만 바꾼다. 능력 · 돈 · 확률 보너스는 없다.
      유형마다 지금까지의 AI 전술과 2,160경기씩 붙여 승점/경기 차이가 ±0.03 안인 지시 묶음만 골랐다(기준 1.357 · 압박 1.342 · 점유 1.362 · 역습 1.388 · 실리 1.363 · 육성 1.354 · 스타 1.369, 표준오차 0.03).
      이름 · 유형은 리그 시드 · 구단 · 세대(world.aim[구단].g)로 정해져 누가 계산해도 같다. 시즌이 끝나 기대보다 크게 못 하면 경질되고 세대가 하나 오른다.
      club.vs[상대] = {k:감독, w, d, l} — 감독끼리 · AI 감독과의 통산 상대 전적. 감독이 바뀌면 새로 센다.
   B. 멘토링 — club.mt = {a:{m:멘토, y:유망주, t:시작, n:함께한 경기}, b:…}. 나이만이 아니라 궁합 점수(0~100)로 효과가 5~20% 달라진다.
   C. 라커룸 — club.room = {t, L:[리더 셋], F:[[친구, 친구]…], ids:'지난번 선수단', j:{선수: 온 시즌}}. 하루 한 번 또는 선수단이 바뀌면 다시 계산하고, 떠난 선수의 친구 · 팀 사기에 반영한다. */

/* ── A. AI 감독 ── */
var FM_AIM_FN='윤서차백임강오한류문신정고배조하송권유노표엄탁석봉추염변길남도진곽민성방인지채'.split(''), FM_AIM_GN=['태서','지한','민혁','도윤','하준','시우','건우','도겸','지안','태오','하람','은찬','서준','윤재','태경','도현','채운','시안','건호','재윤','하늘','서율','도하','태하','로운','주원','다온','규민','찬영','선우','승현','라온'];
var FM_AIM_K={
  press:{nm:'압박형', d:'앞에서부터 거칠게 몰아붙입니다', tip:'강한 압박 · 높은 라인 · 빠른 템포 · 거친 태클', buy:'많이 뛰는 선수', q:['숨 쉴 틈을 주지 않겠습니다','90분 내내 뛸 각오를 하십시오','뒤로 물러서는 축구는 하지 않습니다']},
  poss:{nm:'점유형', d:'천천히, 짧게 만들어 갑니다', tip:'지공 · 짧은 골킥 · 넓게 · 압박은 약하게', buy:'패스가 좋은 선수', q:['공은 저희가 갖겠습니다','서두르지 않습니다. 결과는 따라옵니다','오늘도 저희 축구를 할 뿐입니다']},
  cnt:{nm:'역습형', d:'내려서서 기다리다 단번에 나갑니다', tip:'역습 · 낮은 라인 · 짧은 패스 · 빠른 템포', buy:'빠른 선수', q:['한 번이면 충분합니다','공은 가져가셔도 좋습니다','빈틈은 언젠가 나옵니다']},
  prag:{nm:'실리형', d:'지지 않는 경기를 합니다', tip:'수비적으로 · 낮은 라인 · 조심스러운 태클', buy:'값에 비해 좋은 선수', q:['1 대 0이면 만족합니다','재미는 다른 데서 찾으시죠','승점은 아름다움으로 주지 않습니다']},
  youth:{nm:'육성형', d:'젊은 선수로 넓고 빠르게 뜁니다', tip:'넓게 · 빠르게 · 박스 안까지 파고들기', buy:'23세 이하 유망주', q:['우리 아이들을 지켜봐 주십시오','오늘 또 한 명이 자랄 겁니다','이름값은 경기장 밖에 두고 왔습니다']},
  star:{nm:'스타형', d:'이름난 선수에게 공격을 맡깁니다', tip:'공격적으로 · 과감한 슛 · 잘하는 쪽 측면으로', buy:'능력 85 이상 스타', q:['결국 큰 선수가 해결합니다','저희 벤치가 부럽지 않으십니까','관중은 스타를 보러 옵니다']}};
var FM_AIM_KS=Object.keys(FM_AIM_K), FM_AIM_C={};
function fmAimAll(W){ var w=W.world, A=w.aim||{}, key=w.seed+'|'+JSON.stringify(A)+'|'+fmLg(W).length, C=FM_AIM_C; if(C.k===key && C.W) return C.W; var used={}, out={}; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(c && !c.ai && c.mgr) used[c.mgr.n]=1; });
  fmLg(W).slice().sort().forEach(function(cid, i){ var g=A[cid]?+A[cid].g||0:0, h=fmHash('aim|'+w.seed+'|'+cid+'|'+g), n, k=0, lp=A[cid]&&A[cid].p, lo=lp&&w.lgo&&w.lgo[lp]; if(lo && lo.n && W.clubs[cid] && W.clubs[cid].ai){ used[lo.n]=1; out[cid]={n:lo.n, k:(typeof FM_LGO_K!=='undefined' && FM_LGO_K[lo.pos])||'prag', g:g, sn:+A[cid].sn||1, p:lp, leg:1}; return; }      /* v0.78 은퇴한 전설이 맡은 구단: 이름은 그 선수, 유형은 선수 시절 자리로 */
    do{ n=FM_AIM_FN[(h+k*7)%FM_AIM_FN.length]+FM_AIM_GN[(Math.floor(h/97)+k)%FM_AIM_GN.length]; k++; }while(used[n] && k<80); used[n]=1; out[cid]={n:n, k:FM_AIM_KS[Math.floor(h/7919)%FM_AIM_KS.length], g:g, sn:A[cid]?+A[cid].sn||1:1}; }); C.k=key; C.W=out; return out; }
/* AI 구단의 감독 {n:이름, k:유형, g:세대, sn:부임 시즌} — 감독이 사람인 구단 · 가상 구단은 null */
function fmAim(W, cid){ var c=W&&W.clubs&&W.clubs[cid]; if(!c || !c.ai || c.virt || !W.world || !W.world.seed) return null; return fmAimAll(W)[cid]||null; }
function fmAimTac(k, t, pls){ var u=function(x, v, lo, hi){ t[x]=Math.max(lo, Math.min(hi, (+t[x]||0)+v)); };
  if(k==='press'){ u('press',1,0,2); u('line',1,0,2); t.dtrans=0; t.tempo=2; t.tackle=2; } else if(k==='poss'){ t.trans=2; t.gk=0; t.width=2; u('press',-1,0,2); } else if(k==='cnt'){ t.trans=0; u('line',-1,0,2); t.dtrans=2; t.tempo=2; t.pass=0; }
  else if(k==='prag'){ u('ment',-1,0,4); u('line',-1,0,2); t.tackle=0; } else if(k==='youth'){ t.final=0; t.width=2; t.tempo=2; } else if(k==='star'){ u('ment',1,0,4); t.final=2; var L=0, R=0; (pls||[]).forEach(function(p){ if(p.pos[0]==='LW'||p.pos[0]==='LB') L=Math.max(L,p.ca); if(p.pos[0]==='RW'||p.pos[0]==='RB') R=Math.max(R,p.ca); }); t.focus=L>=R?0:2; } return t; }
(function(){ if(typeof fmAiTac!=='function') return; var _t=fmAiTac; fmAiTac=function(W, c, pls){ var t=_t.apply(this, arguments), m=null; try{ m=fmAim(W, c.id); }catch(e){} return m?fmAimTac(m.k, t, pls):t; };
  /* 영입 취향: 필요한 정도(d)만 조금 달라진다. 예산 · 낼 수 있는 최고가는 그대로 */
  var _n=fmAiNeed; fmAiNeed=function(W, cid, p){ var r=_n.apply(this, arguments); if(!r) return r; var m=fmAim(W, cid); if(!m) return r; var a=p.a||[], v=0, g=function(k){ return +a[FM_AI[k]]||0; };
    if(m.k==='youth') v=p.age<=23?1.6:(p.age>=29?-1.2:0); else if(m.k==='star') v=p.ca>=85?1.6:-.3; else if(m.k==='press') v=((g('sta')+g('wor'))/2-14)*.35; else if(m.k==='poss') v=((g('pas')+g('tec'))/2-14)*.35; else if(m.k==='cnt') v=((g('pac')+g('acc'))/2-14)*.35; else if(m.k==='prag') v=fmClamp((60-(r.v||0))/60, -1, 1)*.8;
    r.d=Math.max(.5, r.d+fmClamp(v, -1.6, 1.6)); return r; }; })();
/* 상대 전적 */
function fmVsKey(W, cid){ var c=W.clubs[cid]; if(!c) return ''; if(!c.ai) return 'h:'+(c.mgr&&c.mgr.n||''); var m=fmAim(W, cid); return m?'a:'+m.g+':'+m.n:''; }
function fmVs(W, me, opp){ var v=((W.clubs[me]||{}).vs||{})[opp]; return v && v.k===fmVsKey(W, opp)?{w:+v.w||0, d:+v.d||0, l:+v.l||0}:{w:0, d:0, l:0}; }
function fmVsTx(v){ return v.w+v.d+v.l?v.w+'승 '+v.d+'무 '+v.l+'패':'첫 만남'; }
/* 경기 전 한마디: 상대 전적 · 순위 차이가 뚜렷하면 그 이야기, 아니면 유형의 말 */
function fmAimSay(W, cid, me, fid){ var m=fmAim(W, cid); if(!m) return ''; var v=fmVs(W, me, cid), h=fmHash('aimq|'+W.world.seed+'|'+fid+'|'+cid), K=FM_AIM_K[m.k], T=fmTable(W, fmLi(W, cid)), a=-1, b=-1, n=(W.clubs[me]||{}).nm||''; T.forEach(function(x,i){ if(x.cid===cid) a=i; if(x.cid===me) b=i; }); var P=[];
  if(v.l>=2 && v.l>v.w) P.push(n+' 상대로는 늘 좋은 기억뿐입니다','또 뵙습니다. 이번에도 승점은 저희가 가져가겠습니다'); if(v.w>=2 && v.w>v.l) P.push('지난번 결과는 잊지 않았습니다','같은 상대에게 계속 질 수는 없습니다'); if(a>=0 && b>=0 && T[0].p>=4){ if(b<=1 && a>b+3) P.push('선두권 팀을 잡는 것만큼 즐거운 일은 없지요'); if(a<=1 && b>a+3) P.push('방심은 없습니다. 정상은 지키는 자리니까요'); }
  if(P.length && h%10<6) return P[h%P.length]; return K.q[h%K.q.length]; }
/* 시즌 끝: 전력 순위보다 크게 못 하면 경질 */
function fmAimRoll(W, now){ var w=W.world, out={}, L=[], sn=w.sn; fmLg(W).length; var li={}; fmLg(W).forEach(function(cid){ var k=fmLi(W, cid); (li[k==null?0:k]=li[k==null?0:k]||[]).push(cid); });
  Object.keys(li).forEach(function(k){ var ids=li[k], T=fmTable(W, fmLi(W, ids[0])), S=ids.map(function(c){ return [c, fmStrength(W, c, now)]; }).sort(function(a,b){ return b[1]-a[1]; }), sr={}; S.forEach(function(x,i){ sr[x[0]]=i; }); T.forEach(function(t, i){ var cid=t.cid, m=fmAim(W, cid); if(!m) return; var df=i-(sr[cid]!=null?sr[cid]:i), p=i>=T.length-1?.5:(df>=5?.45:(df>=3?.2:0)), r=fmHash('aimf|'+w.seed+'|'+sn+'|'+cid)%1000/1000; if(r>=p) return; out[cid]={g:m.g+1, sn:sn+1}; L.push({cid:cid, was:m.n, rk:i+1}); }); });
  return L.length?{aim:out, L:L}:null; }
(function(){ if(typeof fmRollover!=='function') return; var _r=fmRollover; fmRollover=function(W, now){ var X=null; try{ X=fmAimRoll(W, now); }catch(e){ if(typeof console!=='undefined') console.error(e); } var ps=_r.apply(this, arguments); if(!X || !ps || !ps.length) return ps; var sn=W.world.sn, W2=Object.assign({}, W, {world:Object.assign({}, W.world, {aim:Object.assign({}, W.world.aim||{}, X.aim)})}), tx=X.L.map(function(x){ var m=fmAim(W2, x.cid); return W.clubs[x.cid].nm+' '+x.was+' → '+(m?m.n+'('+FM_AIM_K[m.k].nm+')':''); }).join(' · ');
    ps=ps.concat([{coll:'fm_world', id:'main', patch:{aim:X.aim}}]); fmLg(W).forEach(function(c){ if(!fmHuman(W, c)) return; var ib={}; ib['maim'+sn]={t:now+12, k:'league', x:'AI 구단 감독 교체 — '+tx}; ps.push({coll:'fm_club', id:c, patch:{inbox:ib}}); }); return ps; }; })();

/* ── B. 멘토링 ── */
var FM_MT={M_AGE:30, Y_AGE:22, KEEP:23, N:2, MIN:25, LO:5, HI:20, WARM:3, FAC:2}, FM_MT_L={GK:'G', CB:'D', LB:'D', RB:'D', DM:'M', CM:'M', AM:'M', LW:'A', RW:'A', ST:'A'}, FM_MT_CTX=null;
/* 궁합: {ok, why, s:점수, eff:성장 %, parts:[{t, d}], keys:[잘 가르치는 능력치 번호]} */
function fmMtInfo(W, cid, m, y, now){ var L=[], no=function(t){ return {ok:false, why:t, s:0, eff:0, parts:[], keys:[]}; }, add=function(t, d){ if(d) L.push({t:t, d:d}); }; if(!m || !y || m.id===y.id) return no('두 선수를 고르세요'); var md=m.d||{}, yd=y.d||{}, mp=m.pos[0], yp=y.pos[0];
  if(m.age<FM_MT.M_AGE) return no('멘토는 '+FM_MT.M_AGE+'세부터입니다'); if(y.age>FM_MT.KEEP) return no('유망주는 '+FM_MT.Y_AGE+'세까지입니다'); if((mp==='GK')!==(yp==='GK')) return no('골키퍼는 골키퍼끼리만 됩니다'); if(md.lo || yd.lo || md.loan) return no('임대로 오가는 선수는 할 수 없습니다'); if(md.req || (md.cp && md.cp[1]>=2)) return no('마음이 떠난 선수는 가르칠 생각이 없습니다'); if(m.mor<40) return no('멘토의 사기가 너무 낮습니다');
  var pk=Math.round(typeof fmRetPeak==='function'?fmRetPeak(m):m.ca), yc=y.ca-(typeof fmEnCa==='function'?fmEnCa(yd):0), g=pk-yc; if(g<3) return no('멘토의 전성기 능력('+pk+')이 유망주('+Math.round(yc)+')보다 충분히 높지 않습니다');
  add('전성기 능력 '+pk+' — '+Math.round(g)+' 높음', Math.round(fmClamp(8+(g-3)*1.85, 8, 30)));
  var same=mp===yp, line=FM_MT_L[mp]===FM_MT_L[yp], near=fmFam(m.pos, yp)>=.9; add(same?'같은 자리('+yp+')':(near?'비슷한 자리':(line?'같은 라인':'다른 라인')), same?30:(near?24:(line?16:5)));
  var pe=fmPers(m.id)[0], pt={pro:16, loy:12, cal:10, bal:7, amb:4, tmp:-6}[pe], ye=fmPers(y.id)[0]; add('멘토 성격 '+fmPers(m.id)[1], pt); if(ye==='pro'||ye==='cal') add('유망주 성격 '+fmPers(y.id)[1], 4); else if(ye==='tmp') add('유망주 성격 '+fmPers(y.id)[1], -4);
  add('멘토 사기 '+Math.round(m.mor), Math.round(fmClamp((m.mor-65)*.4, -10, 8))); if((+((md.st||{}).ap)||0)>=5) add('멘토가 경기에 나섬', 4); if(m.nat===y.nat) add('같은 국적', 6); var c=W.clubs[cid], F=(c&&c.room&&c.room.F)||[]; if(F.some(function(f){ return f && ((f[0]===m.id&&f[1]===y.id)||(f[1]===m.id&&f[0]===y.id)); })) add('친한 사이', 5);
  var s=0; L.forEach(function(x){ s+=x.d; }); s=fmClamp(Math.round(s), 0, 100); var w=FM_W[yp], K=[]; for(var i=0;i<33;i++) if(w[i]>=2){ var df=(+m.a[i]||0)-(+y.a[i]||0); if(df>.5) K.push([i, df*w[i]]); } K=K.sort(function(a,b){ return b[1]-a[1] || a[0]-b[0]; }).slice(0,3).map(function(x){ return x[0]; });
  if(s<FM_MT.MIN) return {ok:false, why:'궁합이 맞지 않습니다('+s+'점 — '+FM_MT.MIN+'점부터)', s:s, eff:0, parts:L, keys:K}; return {ok:true, why:'', s:s, eff:Math.round((FM_MT.LO+(s-FM_MT.MIN)/(100-FM_MT.MIN)*(FM_MT.HI-FM_MT.LO))*10)/10, parts:L, keys:K}; }
/* 0.68 유소년 캠퍼스: 1단계 알아 가는 경기 3 → 2 · 2단계 세 번째 자리 · 3단계 2 → 1 */
function fmMtCmp(W, cid, now){ return typeof fmPjLv==='function'?fmPjLv(W.clubs[cid], 'campus', now):0; }
function fmMtSlots(W, cid, now){ return fmMtCmp(W, cid, now)>=2?['a','b','c']:['a','b']; }
function fmMtWarm(W, cid, now){ var l=fmMtCmp(W, cid, now); return Math.max(1, FM_MT.WARM-(l>=1?1:0)-(l>=3?1:0)); }
function fmMtNm(s){ return s>=75?['환상의 짝','ok']:(s>=55?['좋은 짝','b']:(s>=FM_MT.MIN?['무난한 짝','y']:['맞지 않음','r'])); }
/* 지금 짝 [{k, m, y, n, I}] — 떠났거나 나이가 지난 짝은 뺀다 */
function fmMtList(W, cid, now){ var c=W.clubs[cid], M=(c&&c.mt)||{}, o=[], sn=W.world.sn; fmMtSlots(W, cid, now).forEach(function(k){ var x=M[k]; if(!x || !x.m || !x.y || !c.pl[x.m] || !c.pl[x.y] || !fmPlOk(c.pl[x.m]) || !fmPlOk(c.pl[x.y])) return; var m=fmPlayer(x.m, c.pl[x.m], now, sn), y=fmPlayer(x.y, c.pl[x.y], now, sn); if(!m || !y) return; o.push({k:k, m:m, y:y, n:+x.n||0, t:+x.t||0, I:fmMtInfo(W, cid, m, y, now)}); }); return o; }
function fmMtSet(W, me, k, mid, yid, now){ var c=W.clubs[me]; if(!c || fmMtSlots(W, me, now).indexOf(k)<0) return {err:'다시 해 주세요'}; var sn=W.world.sn, p=function(id){ return c.pl[id]&&fmPlOk(c.pl[id])?fmPlayer(id, c.pl[id], now, sn):null; }, m=p(mid), y=p(yid); if(!m || !y) return {err:'우리 선수가 아닙니다'}; if(y.age>FM_MT.Y_AGE) return {err:'유망주는 '+FM_MT.Y_AGE+'세까지입니다'}; var I=fmMtInfo(W, me, m, y, now); if(!I.ok) return {err:I.why};
  if(fmMtList(W, me, now).some(function(x){ return x.k!==k && (x.m.id===mid || x.y.id===yid); })) return {err:'이미 다른 짝이 있는 선수입니다'}; var q={}; q[k]={m:mid, y:yid, t:now, n:0}; return {I:I, patches:[{coll:'fm_club', id:me, patch:{mt:q}}]}; }
function fmMtEnd(W, me, k){ var q={}; q[k]=null; return {patches:[{coll:'fm_club', id:me, patch:{mt:q}}]}; }
/* 이 구단에서 멘토링을 받는 선수의 성장 배수 · 잘 오르는 능력치. 처음 3경기는 절반(서로 알아 가는 시간) */
function fmMtCtx(W, cid, now){ var o={}, any=0; fmMtList(W, cid, now).forEach(function(x){ if(!x.I.ok) return; o[x.y.id]={mul:1+x.I.eff/100*(x.n>=fmMtWarm(W, cid, now)?1:.5), keys:x.I.keys}; any=1; }); return any?o:null; }
(function(){ if(typeof fmGrow!=='function') return; var _g=fmGrow; fmGrow=function(p, mins, rt, r, mul){ var x=FM_MT_CTX&&FM_MT_CTX[p.id]; if(!x) return _g.apply(this, arguments); return _g.call(this, p.trn && p.trn!=='auto'?p:(x.keys.length?Object.assign({}, p, {trn:'mt:'+x.keys.join(',')}):p), mins, rt, r, (mul||1)*x.mul); };
  var _f=fmFocusOf; fmFocusOf=function(t){ if(t && String(t).indexOf('mt:')===0) return {keys:String(t).slice(3).split(',').map(function(i){ return FM_AT[+i]; }), w:FM_MT.FAC}; return _f.apply(this, arguments); };
  var _c=fmTrnCollect; fmTrnCollect=function(W, me, slot, now){ FM_MT_CTX=null; try{ FM_MT_CTX=fmMtCtx(W, me, now); return _c.apply(this, arguments); } finally { FM_MT_CTX=null; } }; })();

/* ── C. 라커룸 ── */
var FM_RM={DAY:86400000, F_MIN:5, F_MAX:10, HI:80, LO:50, SELL:-5, LEAD:-2, STAY:3};
function fmFrSc(W, a, b, J, sn){ var s=0, ba=fmBase(a.id)||{}, bb=fmBase(b.id)||{}; if(a.nat===b.nat) s+=2; try{ var ca=fmCls(ba), cb=fmCls(bb); if(ca.some(function(x){ return x && cb.indexOf(x)>=0; })) s+=2; }catch(e){} s+=Math.min(3, Math.max(0, sn-Math.max(+J[a.id]||sn, +J[b.id]||sn))); if((+((a.d.st||{}).ap)||0)>=8 && (+((b.d.st||{}).ap)||0)>=8) s+=1; if(Math.abs(a.age-b.age)<=2) s+=1; if(FM_MT_L[a.pos[0]]===FM_MT_L[b.pos[0]]) s+=1; if(fmPers(a.id)[0]==='tmp' || fmPers(b.id)[0]==='tmp') s-=1; return s; }
function fmLdSc(W, c, p, J, sn, rk){ var pe=fmPers(p.id)[0]; return Math.max(0, Math.min(8, p.age-25))*1.1+Math.min(4, (sn-(+J[p.id]||sn))*2)+Math.min(4, (+((p.d.st||{}).ap)||0)/4)+Math.max(0, 5-rk*.4)+({pro:2.5, loy:2, cal:1.5, bal:.5, amb:0, tmp:-1.5}[pe]||0)+((c.tac&&c.tac.cap)===p.id?4:0)+(+p.a[FM_AI.ldr]||0)*.25; }
/* 지금 선수단으로 다시 계산: 친한 사이는 둘 다 남아 있으면 그대로 두고 새로 더한다(한 선수에 둘까지) */
function fmRoomSq(W, cid, now){ var c=W.clubs[cid], o=[], id; for(id in (c.pl||{})){ if(!fmPlOk(c.pl[id]) || c.pl[id].loan) continue; var p=fmPlayer(id, c.pl[id], now, W.world.sn); if(p) o.push(p); } (typeof fmLoOut==='function'?fmLoOut(W, cid):[]).forEach(function(x){ var p=fmPlayer(x.id, x.d, now, W.world.sn); if(p) o.push(p); }); return o; }      /* 임대로 온 선수는 빼고, 임대 보낸 선수(해외 포함)는 넣는다 — 임대는 떠난 것이 아니다 */
function fmRoomCalc(W, cid, now){ var c=W.clubs[cid], sn=W.world.sn, old=c.room||{}, sq=fmRoomSq(W, cid, now), by={}, J={}, i, j; sq.forEach(function(p){ by[p.id]=p; J[p.id]=+((old.j||{})[p.id])||sn; });
  var rk={}; sq.slice().sort(function(a,b){ return b.ca-a.ca; }).forEach(function(p, n){ rk[p.id]=n; }); var L=sq.filter(function(p){ return !p.d.fl && !p.d.lo; }).map(function(p){ return [p.id, fmLdSc(W, c, p, J, sn, rk[p.id])]; }).sort(function(a,b){ return b[1]-a[1] || (a[0]<b[0]?-1:1); }).slice(0,3).map(function(x){ return x[0]; });
  var F=((old.F)||[]).filter(function(f){ return f && by[f[0]] && by[f[1]]; }), n={}, C=[]; F.forEach(function(f){ n[f[0]]=(n[f[0]]||0)+1; n[f[1]]=(n[f[1]]||0)+1; }); for(i=0;i<sq.length;i++) for(j=i+1;j<sq.length;j++){ var a=sq[i], b=sq[j]; if(F.some(function(f){ return (f[0]===a.id&&f[1]===b.id)||(f[0]===b.id&&f[1]===a.id); })) continue; var s=fmFrSc(W, a, b, J, sn); if(s>=FM_RM.F_MIN) C.push([a.id<b.id?a.id:b.id, a.id<b.id?b.id:a.id, s]); }
  C.sort(function(x,y){ return y[2]-x[2] || fmHash('fr|'+W.world.seed+x[0]+x[1])-fmHash('fr|'+W.world.seed+y[0]+y[1]); }); C.forEach(function(x){ if(F.length>=FM_RM.F_MAX || (n[x[0]]||0)>=2 || (n[x[1]]||0)>=2) return; F.push([x[0], x[1]]); n[x[0]]=(n[x[0]]||0)+1; n[x[1]]=(n[x[1]]||0)+1; });
  return {t:now, L:L, F:F, ids:sq.map(function(p){ return p.id; }).sort().join(','), j:J}; }
function fmRoomFr(W, cid, pid){ var c=W.clubs[cid], F=(c&&c.room&&c.room.F)||[]; return F.filter(function(f){ return f && (f[0]===pid||f[1]===pid); }).map(function(f){ return f[0]===pid?f[1]:f[0]; }).filter(function(x){ return c.pl[x]; }); }
function fmRoomLd(W, cid){ var c=W.clubs[cid]; return ((c&&c.room&&c.room.L)||[]).filter(function(x){ return c.pl[x]; }); }
/* 떠난 선수 반영 + 다시 계산 → 패치. 감독 구단만. 같은 상태에서 누가 돌려도 같은 결과 */
function fmRoomTick(W, now, only){ var out=[]; if(!W || !W.world || !W.world.clubs) return out; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || (only && cid!==only)) return; var R=c.room, ids=fmRoomSq(W, cid, now).map(function(p){ return p.id; }).sort().join(','); if(R && R.t && R.ids===ids && now-R.t<FM_RM.DAY) return; var P={room:null}, pl={}, miss=[], had=R&&R.ids?String(R.ids).split(','):[], cur={}, N={}; ids.split(',').forEach(function(x){ cur[x]=1; });
    var gone=had.filter(function(x){ return x && !cur[x] && !(W.world.ret||{})[x]; }), hit={}, lead=[]; gone.forEach(function(g){ (R.F||[]).forEach(function(f){ if(!f) return; var o=f[0]===g?f[1]:(f[1]===g?f[0]:null); if(o && cur[o] && c.pl[o]) (hit[o]=hit[o]||[]).push(g); }); if((R.L||[]).indexOf(g)>=0) lead.push(g); });
    var nm=function(x){ return (fmBase(x)||{n:'?'}).n; }, dm=function(id, v){ var d=c.pl[id]; if(!fmPlOk(d)) return; var m=pl[id]&&pl[id].m!=null?pl[id].m:(d.m==null?70:d.m); pl[id]={m:Math.max(15, Math.round(m+v))}; };
    if(lead.length) Object.keys(cur).forEach(function(x){ if(x && c.pl[x]) dm(x, FM_RM.LEAD); }); Object.keys(hit).forEach(function(x){ dm(x, FM_RM.SELL); pl[x].fgo=now; });
    var X=fmRoomCalc(W, cid, now), pj={}; for(var q in ((R&&R.j)||{})) if(!X.j[q]) pj[q]=null; P.room=Object.assign({}, X, {j:Object.assign(pj, X.j)}); if(Object.keys(pl).length) P.pl=pl;
    if(Object.keys(hit).length || lead.length){ var H=Object.keys(hit), ib={}; ib['mrm'+fmHash(gone.join(',')).toString(36)]={t:now, k:'transfer', go:'room', x:(lead.length?'라커룸 리더 '+lead.map(nm).join(' · ')+' 선수가 떠나 팀 사기가 조금 떨어졌습니다. ':'')+(H.length?'친한 동료를 보낸 '+H.slice(0,4).map(nm).join(' · ')+(H.length>4?' 외 '+(H.length-4)+'명':'')+' 선수의 사기가 떨어졌습니다.':'')}; P.inbox=ib; }
    out.push({coll:'fm_club', id:cid, patch:P}); }); return out; }
/* 라커룸 분위기: 리더 셋의 사기 → 경기 뒤 나머지 선수의 사기에 ±1 */
function fmRoomMood(W, cid, now){ var c=W.clubs[cid], L=fmRoomLd(W, cid).map(function(id){ return fmPlayer(id, c.pl[id], now, W.world.sn); }).filter(Boolean); if(!L.length) return {v:null, d:0}; var v=Math.round(L.reduce(function(s,p){ return s+p.mor; },0)/L.length); return {v:v, d:v>=FM_RM.HI?1:(v<=FM_RM.LO?-1:0)}; }

(function(){ if(typeof fmAfter!=='function') return; var _a=fmAfter; fmAfter=function(W, cid, si, sum, kind, fid, now){ var c=W.clubs[cid], P=null; if(!c || c.ai) return _a.apply(this, arguments); FM_MT_CTX=null; try{ FM_MT_CTX=fmMtCtx(W, cid, now); P=_a.apply(this, arguments); } finally { FM_MT_CTX=null; } if(!P || c.virt) return P;
    try{ if(fm12Ofc(kind)){ var opp=sum.h===cid?sum.a:sum.h, k=fmVsKey(W, opp); if(k && W.clubs[opp] && !W.clubs[opp].virt){ var v=fmVs(W, cid, opp); P.vs={}; P.vs[opp]={k:k, w:v.w+(sum.win===si?1:0), d:v.d+(sum.win===-1?1:0), l:v.l+(sum.win===1-si?1:0), t:now}; }
        fmMtList(W, cid, now).forEach(function(x){ var pp=sum.pl[si]||{}, q={}; if(!x.I.ok) return; if((pp[x.y.id]&&pp[x.y.id].mn>0) || (pp[x.m.id]&&pp[x.m.id].mn>0)){ q[x.k]={n:x.n+1}; P.mt=Object.assign(P.mt||{}, q); var np=P.pl&&P.pl[x.m.id]; if(np && np.m!=null) np.m=Math.min(100, np.m+1); } }); }
      var M=fmRoomMood(W, cid, now), LD=fmRoomLd(W, cid); if(M.d && P.pl) for(var id in P.pl){ var y=P.pl[id]; if(y && y.m!=null && LD.indexOf(id)<0) y.m=fmClamp(y.m+M.d, 15, 100); } }catch(e){ if(typeof console!=='undefined') console.error(e); } return P; };
  if(typeof fmStay==='function'){ var _s=fmStay; fmStay=function(W, cid, p, now){ var X=_s.apply(this, arguments), add=function(t, d, tip){ X.parts.push({t:t, d:d, tip:tip||''}); X.v=fmClamp(X.v+d, 0, 100); }; try{ var n=fmRoomFr(W, cid, p.id).length; if(n) add('친한 동료 '+n+'명', Math.min(2,n)*FM_RM.STAY, '친한 선수를 보내면 사라집니다'); if(p.d && p.d.fgo && now-p.d.fgo<14*FM_RM.DAY) add('친한 동료가 떠남', -5, '2주가 지나면 잊습니다'); if(fmRoomLd(W, cid).indexOf(p.id)>=0) add('라커룸 리더', 4, ''); fmMtList(W, cid, now).forEach(function(x){ if(!x.I.ok) return; if(x.m.id===p.id) add('후배를 가르치는 보람', 3, ''); if(x.y.id===p.id) add('믿고 따르는 선배', 3, ''); }); }catch(e){} return X; }; } })();

/* ══════════ v0.68 스타 희소성 — 높은 능력의 성장 둔화 · 시즌 TOP 20 · 카드 등급 상대평가 ══════════
   A. 성장 둔화: 강화를 뺀 능력이 85를 넘으면 경기 · 훈련으로 오르는 폭이 줄고, 90을 넘으면 더 준다. 이미 오른 능력은 내리지 않는다. 잠재력 · 유망주 분포도 그대로.
      진행 중인 리그는 다음 시즌부터(world.sc = {sn: 시작 시즌}), 새 리그는 처음부터.
   B. TOP 20: 시즌이 시작할 때 리그 구단 소속 선수를 능력(강화 제외) 순으로 20명 뽑아 한 시즌 동안 배지를 단다. world.t20 = {sn, ids:[…], pv:[지난 시즌]}. 재미로 넣은 선수는 뺀다.
   C. 카드 등급: 시즌이 시작할 때 리그 구단 선수의 능력 분포로 이번 시즌의 기준을 정한다(world.ct = {sn, q:[레전드, 블랙, 골드, 실버]}). 레전드는 상위 2%, 블랙까지 10%, 골드까지 45%, 실버까지 80%를 넘지 않게.
      예전 기준(90 · 85 · 78 · 70)보다 낮아지지는 않는다. 성장 둔화와 같은 시즌부터(world.sc). 능력은 바뀌지 않는다.
      8시즌 시뮬레이션: 성장 둔화만으로는 85 이상 213 → 215명, 90 이상 66 → 62명으로 거의 그대로였다(시장에 남은 스타 · 신인이 더 크다) → 그래서 등급을 순위로 매긴다. */
var FM_SC={A:85, B:90, MA:.55, MB:.3, N:20}, FM_SC_ON=false, FM_CT={Q:[.02,.10,.45,.80], LO:[90,85,78,70]};
/* 성장 배수: 85까지 1 → 85부터 MA → 90부터 MB. 경계에서 뚝 끊기지 않게 2점에 걸쳐 바뀐다 */
function fmScMul(ca){ if(!(ca>FM_SC.A-1)) return 1; var L=function(x, a, b, u, v){ return u+(v-u)*Math.max(0, Math.min(1, (x-a)/(b-a))); }; return ca<=FM_SC.A+1?L(ca, FM_SC.A-1, FM_SC.A+1, 1, FM_SC.MA):(ca<=FM_SC.B-1?FM_SC.MA:L(ca, FM_SC.B-1, FM_SC.B+1, FM_SC.MA, FM_SC.MB)); }
function fmScBase(p){ return p.ca-(typeof fmEnCa==='function'?fmEnCa(p.d):0); }
function fmScOn(W){ var s=W&&W.world&&W.world.sc; return !!(s && +s.sn>0 && +W.world.sn>=+s.sn); }
(function(){ if(typeof fmGrow!=='function') return; var _g=fmGrow; fmGrow=function(p, mins, rt, r, mul){ if(!FM_SC_ON || fmBkFree(p)) return _g.apply(this, arguments); var k=fmScMul(fmScBase(p)); return _g.call(this, p, mins, rt, r, (mul||1)*k); };
  var _x=fmXInject; fmXInject=function(W){ FM_SC_ON=fmScOn(W); return _x.apply(this, arguments); };
  var _n=fmNewWorld; fmNewWorld=function(){ var D=_n.apply(this, arguments); if(D && D.world) D.world.sc={sn:1}; return D; }; })();
/* 진행 중인 리그: 다음 시즌부터 */
function fmScMig(W, now){ var w=W&&W.world; if(!w || !w.clubs || w.sc) return []; return [{coll:'fm_world', id:'main', patch:{sc:{sn:(+w.sn||1)+1}}}]; }
if(typeof FM_MIGS!=='undefined') FM_MIGS.push(['sc', '능력 85 이상 성장 둔화 시작 시즌', '0.68', function(W, now){ return fmScMig(W, now); }]);
/* ── TOP 20 ── */
function fmT20Calc(W, now){ var L=[]; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.virt) return; fmSquad(W, cid, now).forEach(function(p){ if((fmBase(p.id)||{}).hp || (p.d&&p.d.loan&&p.d.loan.from===cid)) return; L.push([p.id, fmScBase(p), fmValue(p)]); }); }); var seen={}; return L.sort(function(a,b){ return b[1]-a[1] || b[2]-a[2] || (a[0]<b[0]?-1:1); }).filter(function(x){ if(seen[x[0]]) return false; seen[x[0]]=1; return true; }).slice(0, FM_SC.N).map(function(x){ return x[0]; }); }
function fmT20(W){ var t=W&&W.world&&W.world.t20; return t && +t.sn===+W.world.sn && t.ids?t:null; }
function fmT20Rk(W, pid){ var t=fmT20(W); return t?t.ids.indexOf(pid)+1:0; }
/* 시즌마다 한 번. 서버 · 기기 아무나 먼저 — 같은 상태면 같은 결과 */
function fmT20Tick(W, now){ var w=W&&W.world; if(!w || !w.clubs || (w.t20 && +w.t20.sn===+w.sn)) return []; var ids=fmT20Calc(W, now); if(!ids.length) return []; var old=w.t20&&w.t20.ids||[], out=[{coll:'fm_world', id:'main', patch:{t20:{sn:+w.sn, ids:ids, pv:old, at:now}}}], own={}; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(c) for(var id in (c.pl||{})) if(fmPlOk(c.pl[id])) own[id]=cid; });
  fmLg(W).forEach(function(cid){ if(!fmHuman(W, cid)) return; var my=ids.filter(function(id){ return own[id]===cid; }), ib={}; ib['t20'+w.sn]={t:now, k:'season', go:'t20', x:'시즌 '+w.sn+' 리그 TOP '+FM_SC.N+' 발표 — '+(my.length?my.slice(0,3).map(function(id){ return fmBase(id).n+'('+(ids.indexOf(id)+1)+'위)'; }).join(' · ')+(my.length>3?' 외 '+(my.length-3)+'명':'')+' 선수가 이름을 올렸습니다':'이번에는 우리 선수가 없습니다. 1위는 '+fmBase(ids[0]).n+' 선수입니다')}; out.push({coll:'fm_club', id:cid, patch:{inbox:ib}}); });
  return out; }
/* ── 카드 등급 기준 ── 능력(강화 포함 · 반올림)이 기준 이상인 선수가 정한 비율을 넘지 않는 가장 낮은 정수. 예전 기준 아래로는 내려가지 않는다 */
function fmCtCalc(W, now){ var L=[]; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.virt) return; fmSquad(W, cid, now).forEach(function(p){ if(!(fmBase(p.id)||{}).hp) L.push(Math.round(p.ca)); }); }); if(L.length<50) return FM_CT.LO.slice(); return FM_CT.Q.map(function(q, i){ var t=FM_CT.LO[i], mx=Math.floor(L.length*q); while(t<120 && L.filter(function(v){ return v>=t; }).length>mx) t++; return t; }); }
function fmCt(W){ var w=W&&W.world, t=w&&w.ct; return t && +t.sn===+w.sn && t.q && t.q.length===4?t.q:FM_CT.LO; }
function fmCtOn(W){ var w=W&&W.world, t=w&&w.ct; return !!(t && +t.sn===+w.sn); }
function fmCtTick(W, now){ var w=W&&W.world; if(!w || !w.clubs || !fmScOn(W) || (w.ct && +w.ct.sn===+w.sn)) return []; return [{coll:'fm_world', id:'main', patch:{ct:{sn:+w.sn, q:fmCtCalc(W, now)}}}]; }

/* ══════════ v0.68 구단 프로젝트 — 남는 돈으로 구단 전경을 짓는다 ══════════
   club.pj = {l:{plaza:단계, …}, b:{k, lv, t:시작, end:완공, id:동상 선수, n:이름}, st:{a|b|c:{id, n, at, sn, on}}, h:{'plaza1':완공 시각, …}}
   한 번에 하나만 짓는다. 완공 시각이 지나면 정리(fmPjTick) 전이라도 효과가 난다. 짓지 않아도 불이익은 없고, 되팔 수 없다.
   v0.70: 효과를 3배 안팎으로 키우고 건물마다 새 효과를 하나씩 더했다(0.68 은 팬 광장 880억에 시즌 약 20억 — 지을 까닭이 없었다). 단계별 값은 FM_PJ_E 의 [0,1,2,3단계]
   시뮬레이션(0.68): 감독 구단 평균 예산이 1시즌 약 370억 → 4시즌 약 710억 → 8시즌 약 800~900억으로 쌓여(급여 상한이 차면 살 것이 없다) 쓸 곳을 만든다. 모두 지으면 4,260억. */
var FM_PJ={
  plaza:{nm:'팬 광장', d:'경기장 단계가 높을수록 많이 법니다', ef:'홈 경기 관중 수입', c:[120,280,480], h:[12,24,48], s:['분수 광장','푸드 트럭 거리','대형 전광판']},
  museum:{nm:'구단 박물관', d:'우승컵과 유니폼을 전시합니다', ef:'관람 수입 · 팬심', c:[100,250,450], h:[12,24,48], s:['트로피 전시실','역사관','유리 돔']},
  club:{nm:'클럽하우스', d:'선수들이 함께 지내는 집입니다', ef:'컨디션 회복 · 진 뒤 사기', c:[120,280,480], h:[12,24,48], s:['라운지','테라스','스카이 라운지']},
  campus:{nm:'유소년 캠퍼스', d:'선배와 유망주가 함께 훈련합니다', ef:'어린 선수 성장 · 멘토링', c:[150,350,600], h:[12,24,48], s:['연습 구장','기숙사','실내 돔 구장']},
  statue:{nm:'선수 동상', d:'광장에 우리 선수를 세웁니다', ef:'주인공의 잔류 의지 · 사기', c:[200,200,200], h:[24,24,24], s:['첫 번째 동상','두 번째 동상','세 번째 동상']}};
var FM_PJ_K=Object.keys(FM_PJ), FM_PJ_MAX=3, FM_PJ_E={gate:[0,.12,.25,.40], mus:[0,1.5,3.5,6], fan:[0,.25,.50,.75], rec:[0,.05,.10,.15], mor:[0,.25,.50,.75], yg:[0,.10,.20,.30], YA:22, stay:15, floor:60, sold:-6, ap:10}, FM_PJ_ST=['a','b','c'];
function fmPjOf(c){ return (c&&c.pj)||{}; }
function fmPjLv(c, k, now){ if(!c || c.ai) return 0; var P=fmPjOf(c), l=+((P.l||{})[k])||0, b=P.b; if(b && b.k===k && b.end && now>=b.end) l=Math.max(l, +b.lv||0); return Math.min(FM_PJ_MAX, l); }
/* 짓는 중인 것(아직 안 끝난 것만) */
function fmPjNow(c, now){ var b=fmPjOf(c).b; return b && b.k && FM_PJ[b.k] && b.end>now?b:null; }
function fmPjSum(c, now){ var n=0, v=0; FM_PJ_K.forEach(function(k){ var l=fmPjLv(c, k, now); n+=l; for(var i=0;i<l;i++) v+=FM_PJ[k].c[i]; }); return {n:n, v:v}; }
/* 그 단계에서 나는 효과(앞 단계 효과까지 합친 것) — [첫 줄, 둘째 줄] */
function fmPjEffL(k, lv){ var E=FM_PJ_E, pc=function(x){ return Math.round(x[lv]*100)+'%'; }; if(!lv) return ['효과 없음'];
  if(k==='plaza') return ['홈 관중 수입 +'+pc(E.gate)]; if(k==='museum') return ['홈 경기마다 관람 수입 +'+fmMoney(E.mus[lv]), '팬심이 '+pc(E.fan)+' 덜 떨어짐']; if(k==='club') return ['컨디션 회복 +'+pc(E.rec), '진 뒤 사기가 '+pc(E.mor)+' 덜 떨어짐'];
  if(k==='campus') return [E.YA+'세 이하 성장 속도 +'+pc(E.yg), ['','멘토링 알아 가는 경기 2번','멘토링 세 쌍 · 알아 가는 경기 2번','멘토링 세 쌍 · 알아 가는 경기 1번'][lv]]; return ['주인공 '+lv+'명의 잔류 의지 +'+E.stay, '주인공의 사기가 '+E.floor+' 아래로 떨어지지 않음']; }
function fmPjEff(k, lv){ return fmPjEffL(k, lv).join(' · '); }
/* 한 시즌에 더 버는 돈 어림(리그 홈 경기만 · 지금 경기장과 팬심 기준). 광장 · 박물관만 */
function fmPjSea(W, cid, k, lv){ if(!lv || (k!=='plaza' && k!=='museum')) return 0; var c=W.clubs[cid], n=fmFixtures(W).filter(function(f){ return f.h===cid && String(f.fid).charAt(0)==='L'; }).length; return Math.round(n*(k==='museum'?FM_PJ_E.mus[lv]:(FMR.gate_L+fmR1(FMR.gate_st*fmFacE(c,'st')))*(typeof fmFanMul==='function'?fmFanMul(c):1)*FM_PJ_E.gate[lv])); }
/* 동상의 주인공이 될 수 있는 선수: 우리 선수(임대로 온 선수 빼고) 가운데 이번 시즌 공식 10경기 이상이거나 한 시즌 넘게 함께한 선수 */
function fmPjStOk(W, cid, p){ var c=W.clubs[cid], d=p&&p.d, P=fmPjOf(c); if(!d || d.loan || d.fl) return false; if(FM_PJ_ST.some(function(x){ var s=(P.st||{})[x]; return s && s.id===p.id; })) return false; var j=c.room&&c.room.j&&+c.room.j[p.id]; return (+((d.st||{}).ap)||0)>=FM_PJ_E.ap || (j>0 && j<+W.world.sn); }
function fmPjCan(W, me, k, now){ var c=W.clubs[me], X=FM_PJ[k]; if(!c || c.ai || !X) return {err:'지을 수 없습니다'}; var lv=fmPjLv(c, k, now), b=fmPjNow(c, now); if(lv>=FM_PJ_MAX) return {err:'모두 지었습니다', done:1}; if(b) return {err:FM_PJ[b.k].nm+' 공사가 끝난 뒤에 지을 수 있습니다', busy:1}; var cost=X.c[lv], free=fmBudget(c)-fmCommitted(W, me); if(free<cost) return {err:'예산이 부족합니다 ('+fmMoney(cost)+' 필요)', cost:cost, lv:lv+1}; return {ok:1, cost:cost, lv:lv+1, h:X.h[lv]}; }
function fmPjBuild(W, me, k, now, pid){ var c=W.clubs[me], I=fmPjCan(W, me, k, now); if(I.err) return I; var b={k:k, lv:I.lv, t:now, end:now+I.h*3600000, id:null, n:null}, p; if(k==='statue'){ p=c.pl[pid] && fmPlOk(c.pl[pid])?fmPlayer(pid, c.pl[pid], now, W.world.sn):null; if(!p) return {err:'우리 선수가 아닙니다'}; if(!fmPjStOk(W, me, p)) return {err:'이번 시즌 공식 '+FM_PJ_E.ap+'경기 이상 뛰었거나 한 시즌 넘게 함께한 선수만 세울 수 있습니다'}; b.id=pid; b.n=p.n; }
  var done=fmPjDone(W, me, now), q=done?done.pj:{}; q.b=b; var led={}; led['pj|'+k+'|'+I.lv]=-I.cost; var P={pj:q, led:led}; if(done && done.inbox) P.inbox=done.inbox; return {I:I, patches:[{coll:'fm_club', id:me, patch:P}]}; }
/* 끝난 공사를 정리하는 조각 {pj, inbox} — 없으면 null */
function fmPjDone(W, cid, now){ var c=W.clubs[cid], P=fmPjOf(c), b=P.b; if(!b || !b.k || !FM_PJ[b.k] || !(b.end<=now)) return null; var X=FM_PJ[b.k], lv=+b.lv||1, q={l:{}, h:{}, b:null}, ib={}; q.l[b.k]=Math.max(lv, +((P.l||{})[b.k])||0); q.h[b.k+lv]=b.end; if(b.k==='statue' && b.id){ q.st={}; q.st[FM_PJ_ST[lv-1]]={id:b.id, n:b.n, at:b.end, sn:+W.world.sn, on:c.pl[b.id]?1:0}; } ib['mpj'+b.k+lv]={t:b.end, k:'notice', go:'pj', x:'완공 — '+(b.k==='statue'?b.n+' 선수의 동상이 광장에 섰습니다':X.nm+' '+lv+'단계 「'+X.s[lv-1]+'」. '+fmPjEff(b.k, lv))}; return {pj:q, inbox:ib}; }
/* 완공 정리 + 동상의 주인공이 떠났는지. 감독 구단만 */
function fmPjTick(W, now, only){ var out=[]; if(!W || !W.world || !W.world.clubs) return out; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || !c.pj || (only && cid!==only)) return; var D=fmPjDone(W, cid, now), P=D||{}, st=fmPjOf(c).st||{}, fan=0, gone=[]; FM_PJ_ST.forEach(function(x){ var s=st[x]; if(!s || !s.id) return; var here=!!(c.pl[s.id] && fmPlOk(c.pl[s.id])) || (typeof fmLoOut==='function' && fmLoOut(W, cid).some(function(q){ return q.id===s.id; })); if(here===!!s.on) return; P.pj=P.pj||{}; P.pj.st=P.pj.st||{}; P.pj.st[x]={on:here?1:0}; if(!here && !(W.world.ret||{})[s.id]){ fan+=FM_PJ_E.sold; gone.push(s.n); } });
    if(gone.length){ if(typeof fmFanTo==='function') P.fan={v:fmFanTo(c, fan)}; P.inbox=P.inbox||{}; P.inbox['mpjs'+fmHash(gone.join()+W.world.sn).toString(36)]={t:now, k:'notice', go:'pj', x:'동상의 주인공 '+gone.join(' · ')+' 선수가 떠났습니다. 팬심이 '+(-fan)+' 떨어졌습니다. 동상은 광장에 남습니다'}; }
    fmPjHero(c).forEach(function(id){ var m=c.pl[id].m; if(m!=null && m<FM_PJ_E.floor){ P.pl=P.pl||{}; P.pl[id]={m:FM_PJ_E.floor}; } });      /* v0.70 주인공의 사기 바닥 */
    if(P.pj || P.pl) out.push({coll:'fm_club', id:cid, patch:P}); }); return out; }
/* 지금 우리 팀에 있는 동상의 주인공들 */
function fmPjHero(c){ var st=fmPjOf(c).st||{}; return !c || c.ai?[]:FM_PJ_ST.map(function(x){ return st[x]; }).filter(function(s){ return s && s.id && s.on && c.pl && c.pl[s.id] && fmPlOk(c.pl[s.id]); }).map(function(s){ return s.id; }); }
/* ── 효과 ── */
(function(){ var _r=fmRecMul, _y=fmYgMul; fmRecMul=function(c, now){ return _r(c, now)+FM_PJ_E.rec[fmPjLv(c, 'club', now)]; }; fmYgMul=function(c, p, now){ var l=p.age<=FM_PJ_E.YA?fmPjLv(c, 'campus', now):0; return _y(c, p, now)*(1+FM_PJ_E.yg[l]); }; })();
(function(){ if(typeof fmAfter!=='function') return; var _a=fmAfter; fmAfter=function(W, cid, si, sum, kind, fid, now){ var P=_a.apply(this, arguments), c=W.clubs[cid]; if(!P || !c || c.ai || c.virt || !c.pj) return P; try{
      var g='g|'+kind+'|'+W.world.sn+'|'+fid, pz=fmPjLv(c, 'plaza', now), mu=fmPjLv(c, 'museum', now), ch=fmPjLv(c, 'club', now); if(pz && P.led && P.led[g]>0) P.led[g]=fmR1(P.led[g]*(1+FM_PJ_E.gate[pz])); if(mu && P.led && P.led[g]>0) P.led['pjm|'+kind+'|'+W.world.sn+'|'+fid]=FM_PJ_E.mus[mu];
      if(mu && P.fan && P.fan.v<fmFan(c)) P.fan={v:Math.round((fmFan(c)-(fmFan(c)-P.fan.v)*(1-FM_PJ_E.fan[mu]))*10)/10};
      if(ch && sum.win===1-si && P.pl) for(var id in P.pl){ var y=P.pl[id], d=c.pl[id]; if(!y || y.m==null || !d) continue; var m0=d.m==null?70:d.m; if(y.m<m0) y.m=Math.round(m0-(m0-y.m)*(1-FM_PJ_E.mor[ch])); }
      if(P.pl) fmPjHero(c).forEach(function(id){ var y=P.pl[id]; if(y && y.m!=null && y.m<FM_PJ_E.floor) y.m=FM_PJ_E.floor; }); }catch(e){ if(typeof console!=='undefined') console.error(e); } return P; };
  if(typeof fmStay==='function'){ var _s=fmStay; fmStay=function(W, cid, p, now){ var X=_s.apply(this, arguments), st=fmPjOf(W.clubs[cid]).st||{}; if(p && FM_PJ_ST.some(function(x){ return st[x] && st[x].id===p.id; })){ X.parts.push({t:'광장에 선 내 동상', d:FM_PJ_E.stay, tip:''}); X.v=fmClamp(X.v+FM_PJ_E.stay, 0, 100); } return X; }; }
  if(typeof fmNews==='function'){ var _n=fmNews; fmNews=function(W, me, now){ var out=_n.apply(this, arguments), add=[]; fmLg(W).forEach(function(cid){ var c=W.clubs[cid], P=fmPjOf(c); if(!c || c.ai || !c.pj) return; var T=[]; for(var k in (P.h||{})) if(P.h[k]) T.push([k, +P.h[k]]); if(P.b && P.b.k && P.b.end<=now) T.push([P.b.k+P.b.lv, P.b.end]); T.forEach(function(x){ if(!(now-x[1]<3*86400000)) return; var k=x[0].slice(0,-1), lv=+x[0].slice(-1), X=FM_PJ[k]; if(!X) return; var s=(P.st||{})[FM_PJ_ST[lv-1]], n=k==='statue'?((s&&s.n)||(P.b&&P.b.n)||''):''; add.push({t:x[1], k:'p:'+cid+':'+x[0], o:[cid], me:cid===me, x:c.nm+(c.mgr&&c.mgr.n?' ('+c.mgr.n+')':'')+(k==='statue'?', 광장에 '+n+' 선수의 동상을 세웠습니다':', '+X.nm+' '+lv+'단계 「'+X.s[lv-1]+'」 완공')}); }); }); return add.length?out.concat(add).sort(function(a,b){ return b.t-a.t; }):out; }; } })();

/* ══════════ v0.71 성장 균형 · 홈 관중 · 코너킥 작전 · 감독 특성 ══════════
   A. 성장 균형: 시즌이 시작할 때 리그 구단 선수 가운데 능력(강화 제외) 85 이상의 비율(s)을 잰다. 정한 비율(T)을 넘으면 그 시즌 동안 능력 78부터 성장 폭을 줄이고 84에서 k 배가 된다.
      유망주 잠재력 · 이미 오른 능력 · 나이 하락은 건드리지 않는다. 감독 구단 · AI 구단 같은 배수. world.gb = {sn, s, k} · world.gb0 = {sn:시작 시즌} (진행 중인 리그는 다음 시즌부터, 새 리그는 처음부터)
      시뮬레이션(16구단 · 8시즌 · 씨앗 3개 평균): 90 이상 55명 → 33~36명, 85 이상 47% → 44%. 85 이상은 성장보다 시장의 스타(시작 때 자유계약 347명)가 구단에 들어오는 것이 더 크다.
   B. 홈 관중: 팬심이 만석률을 정하고(80 이상 만원), 공식 홈 경기에서 공격 기회가 달라진다. 만원이면 경기장 단계만큼 더. AI 구단은 늘 80%(예전 홈 이점 그대로).
   C. 코너킥 작전(engine.js FM_CK): 공격 셋 · 수비 셋의 맞물림. AI 구단은 선수단 · 감독 유형에 맞춰 고른다.
   D. 감독 특성: 레벨 3 · 6 · 10 · 15 · 20 · 25에 1점. 세 갈래 3단계(club.gt = {n:{neg,dev,tac}, rs:다시 고른 시즌}). 시즌마다 한 번 다시 고른다. */
/* ── E. 상대의 비밀 칸 ── 서버에 읽기 잠금이 있으면 다른 감독 구단에는 이 칸들이 없고 _m 표시가 있다(store.js). 화면용 계산은 지난 경기 기록으로 짐작하고,
      결과를 저장하는 계산(FM_FT 가 켜진 동안)에서 필요해지면 그 구단을 적어 둔다 — 받아 온 뒤 다시 계산한다. 짐작으로 만든 경기는 저장하지 않는다 */
var FM_PRV=['tac','xi','bn','tps','tpo','oi','prep','sc','dr'], FM_FT=null;
function fmPrvMiss(c){ if(!c || !c._m) return false; if(FM_FT) FM_FT[c.id]=1; return true; }
function fmPrvGuess(c){ var x=c.lx||{}, tf=c.tf||{}, f=FM_FORM[x.f]?x.f:'', n=-1, k; if(!f){ f=FM_TAC0.form; for(k in tf) if(FM_FORM[k] && tf[k]>n){ n=tf[k]; f=k; } } var t=Object.assign({}, FM_TAC0, {form:f}); (x.st||[]).slice(0,6).forEach(function(v, i){ var key=['ment','press','line','tempo','pass','width'][i]; if(v>=0 && FM_TAC_KR[key][1][v]!=null) t[key]=v; }); return t; }
(function(){
  var _s=fmSideOf; fmSideOf=function(W, cid, now, o){ var c=W.clubs[cid]; if(!fmPrvMiss(c)) return _s.apply(this, arguments); var S; c.tac=fmPrvGuess(c); try{ S=_s.call(this, W, cid, now, Object.assign({}, o||{}, {autoPick:true})); } finally{ delete c.tac; } S.guess=1; return S; };
  var _c=fmCommit; fmCommit=function(W, M){ if(M && M.T && M.T.some(function(S){ return S && S.guess; })) throw new Error('KTFULL'); return _c.apply(this, arguments); };
  var _r=fmRkWish; fmRkWish=function(c){ fmPrvMiss(c); return _r.apply(this, arguments); };      /* 유망주 드래프트 희망 */
  var _n=fmNtTac0; fmNtTac0=function(W, cid){ fmPrvMiss(W.clubs[cid]); return _n.apply(this, arguments); };      /* 국가대표팀 전술의 기본값 = 그 감독의 구단 전술 */
})();
/* ── A. 성장 균형 ── */
var FM_GB={T:.15, LO:78, HI:84, MIN:.25}, FM_GB_K=1, FM_GB_ALL=false;
function fmGbOn(W){ var g=W&&W.world&&W.world.gb0; return !!(g && +g.sn>0 && +W.world.sn>=+g.sn); }
function fmGbOf(W){ var g=W&&W.world&&W.world.gb; return g && fmGbOn(W) && +g.sn===+W.world.sn?g:null; }
function fmGbMul(ca, k){ k=k==null?FM_GB_K:k; if(k>=1 || !(ca>FM_GB.LO)) return 1; return 1+(k-1)*Math.min(1, (ca-FM_GB.LO)/(FM_GB.HI-FM_GB.LO)); }
/* AI 구단 유망주 성장(v27 fmAiGrow)에도 같은 배수를 쓴다 — 0.70 까지는 85 이상 성장 둔화(v68)가 AI 구단에는 빠져 있었다 */
function fmGbAi(p){ if(!FM_GB_ALL) return 1; var b=fmScBase(p); return (FM_SC_ON?fmScMul(b):1)*fmGbMul(b); }
function fmGbShare(W, now){ var n=0, h=0; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.virt) return; fmSquad(W, cid, now).forEach(function(p){ if((fmBase(p.id)||{}).hp) return; n++; if(fmScBase(p)>=FM_SC.A) h++; }); }); return n>=50?h/n:0; }
function fmGbCalc(s){ return {s:Math.round(s*1000)/1000, k:s<=FM_GB.T?1:Math.round(Math.max(FM_GB.MIN, Math.pow(FM_GB.T/s, 1.5))*100)/100}; }
/* 시즌마다 한 번. 서버 · 기기 아무나 먼저 — 같은 상태면 같은 결과 */
function fmGbTick(W, now){ var w=W&&W.world; if(!w || !w.clubs || !fmGbOn(W) || (w.gb && +w.gb.sn===+w.sn)) return []; var g=fmGbCalc(fmGbShare(W, now)); g.sn=+w.sn; return [{coll:'fm_world', id:'main', patch:{gb:g}}]; }
(function(){ var _g=fmGrow; fmGrow=function(p, mins, rt, r, mul){ if(FM_GB_K>=1 || fmBkFree(p)) return _g.apply(this, arguments); return _g.call(this, p, mins, rt, r, (mul||1)*fmGbMul(fmScBase(p))); };
  var _x=fmXInject; fmXInject=function(W){ var g=fmGbOf(W); FM_GB_K=g && isFinite(g.k)?+g.k:1; FM_GB_ALL=fmGbOn(W); return _x.apply(this, arguments); };
  var _n=fmNewWorld; fmNewWorld=function(){ var D=_n.apply(this, arguments); if(D && D.world) D.world.gb0={sn:1}; return D; }; })();
if(typeof FM_MIGS!=='undefined') FM_MIGS.push(['gb0', '성장 균형 시작 시즌', '0.71', function(W){ var w=W&&W.world; if(!w || !w.clubs || w.gb0) return []; return [{coll:'fm_world', id:'main', patch:{gb0:{sn:(+w.sn||1)+1}}}]; }]);

/* ── B. 홈 관중 ── fill 만석률(%) · m 홈 공격 기회 배수 */
var FM_CRW={BASE:80, FAN:80, LOW:.03, UP:.03, FULL:.064, ST:.0054};
function fmCrowd(c){ if(!c || c.ai || c.virt) return {fill:FM_CRW.BASE, m:1, full:0}; var f=fmFan(c), fill=Math.round(f>=50?FM_CRW.BASE+(Math.min(f, FM_CRW.FAN)-50)/(FM_CRW.FAN-50)*(100-FM_CRW.BASE):50+f/50*(FM_CRW.BASE-50)), m;
  if(f>=FM_CRW.FAN) m=1+FM_CRW.FULL+FM_CRW.ST*(fmFac(c,'st')-1); else if(fill>=FM_CRW.BASE) m=1+FM_CRW.UP*(fill-FM_CRW.BASE)/(100-FM_CRW.BASE); else m=1-FM_CRW.LOW*(FM_CRW.BASE-fill)/(FM_CRW.BASE-50); return {fill:f>=FM_CRW.FAN?100:Math.min(99, fill), m:Math.round(m*1000)/1000, full:f>=FM_CRW.FAN?1:0}; }
/* 공식 홈 경기에만(중립 경기 · 친선 · 래더 제외). engine.js 의 M.hc */
(function(){ var _h=fmMatchHook; fmMatchHook=function(M, o){ var r=_h.apply(this, arguments), S=M.T[0]; if(!M.neutral && S.crw && (M.kind==='L'||M.kind==='C'||M.kind==='E')) M.hc=S.crw; return r; }; })();

/* ── C. 코너킥 작전: 이름 · 설명 · AI 구단의 선택 ── */
var FM_CK_KR={A:{'':['기본','코치가 그때그때 올립니다'], near:['가까운 쪽','빠른 선수가 먼저 끊어 갑니다'], far:['먼 쪽','키 큰 선수가 헤더를 노립니다'], short:['짧게','짧게 이어서 크로스나 슛으로']},
  D:{'':['기본','코치가 자리를 잡습니다'], zone:['지역 방어','가까운 쪽에 강하고 먼 쪽에 약합니다'], man:['대인 방어','먼 쪽에 강하고 가까운 쪽에 약합니다'], out:['역습 대비','둘을 앞에 남깁니다. 슛은 더 내주지만 막으면 역습']}};
function fmCkAi(W, cid, S){ var on=S.on.filter(function(x){ return x && x.pos!=='GK'; }), top=function(a,b,d){ var L=on.map(function(x){ return fmAv(x.p.a,a,b,d); }).sort(function(p,q){ return q-p; }).slice(0,4); return L.length?L.reduce(function(s,v){ return s+v; },0)/L.length:0; };
  var A=typeof fmAim==='function'?fmAim(W, cid):null, k=A?A.k:'', h=fmHash('ck|'+W.world.seed+'|'+cid+'|'+W.world.sn), air=top('hea','jum','str'), run=top('hea','otb','acc');
  return {ck:k==='poss'?'short':(air>=run+.4?'far':(run>=air+.4?'near':(h%2?'far':'near'))), cd:k==='cnt'?'out':(k==='press'||k==='youth'?'man':(k==='poss'||k==='prag'?'zone':['zone','man','out'][Math.floor(h/7)%3]))}; }
/* 그 경기에 실제로 들고 나오는 것: 대개 평소대로, FM_CK_ALT 확률로 다른 것(상대 · 시즌 · 홈 원정마다 정해져 있다) */
var FM_CK_ALT=.35;
function fmCkAiDay(W, cid, S, vs, home){ var K=fmCkAi(W, cid, S); if(!vs) return K; var r=fmRng('ckd|'+W.world.seed+'|'+W.world.sn+'|'+cid+'|'+vs+'|'+(home?1:0)), alt=function(L, v){ var M=L.filter(function(x){ return x && x!==v; }), u=r(), w=r(); return u<FM_CK_ALT?M[Math.floor(w*M.length)]:v; }; return {ck:alt(FM_CK.A, K.ck), cd:alt(FM_CK.D, K.cd)}; }
/* 이 작전이 저 수비를 만나면 좋은가: 1 좋음 · -1 나쁨 · 0 보통 */
function fmCkFit(a, d){ if(!a || !d) return 0; if(a==='short') return d==='out'?1:0; if(d==='out') return 0; return fmCkMul(a, d)>1?1:-1; }
/* 상대에게 맞는 공격 작전 · 수비 방식 */
function fmCkBest(ck, cd){ return {ck:cd==='zone'?'far':(cd==='man'?'near':(cd==='out'?'short':'')), cd:ck==='near'?'zone':(ck==='far'?'man':(ck==='short'?'zone':''))}; }

/* ── D. 감독 특성 ── */
var FM_GT_LV=[3,6,10,15,20,25], FM_GT={
  neg:{nm:'협상가', d:'돈과 계약에 밝습니다', s:[['단골 에이전트','재계약 때 선수가 바라는 급여 −3%'],['흥정의 달인','AI 구단에 파는 값 +6%'],['이사회의 신뢰','급여 상한 +3%']]},
  dev:{nm:'육성가', d:'어린 선수를 키웁니다', s:[['기본기 수업','21세 이하 성장 +10%'],['특성 수업','선수 특성 경험치 +25%'],['유망주의 스승','21세 이하 성장 +10% 더']]},
  tac:{nm:'전술가', d:'경기를 준비하고 읽습니다', s:[['빠른 이해','경기마다 전술 이해도가 1 더 쌓임'],['꼼꼼한 준비','상대 맞춤 훈련을 1가지 더'],['벤치의 목소리','터치라인 지시 3번 → 4번']]}};
var FM_GT_K=Object.keys(FM_GT), FM_GT_V={dem:.97, sell:1.06, cap:1.03, yg:.10, tx:1.25}, FM_GT_TX=1;
function fmGtLv(c, k){ if(!c || c.ai || c.virt) return 0; var n=(c.gt&&c.gt.n)||{}; return fmClamp(Math.floor(+n[k]||0), 0, 3); }
function fmGtHas(c, k, lv){ return fmGtLv(c, k)>=lv; }
/* {pt:받은 점수, used, left, next:다음 점수를 받는 레벨(없으면 0), re:이번 시즌에 다시 고를 수 있는가} */
function fmGtSt(W, c){ var lv=c&&!c.ai?fmLevel(c.xp).lv:0, pt=FM_GT_LV.filter(function(x){ return lv>=x; }).length, used=FM_GT_K.reduce(function(s,k){ return s+fmGtLv(c,k); },0), nx=FM_GT_LV.filter(function(x){ return x>lv; })[0]||0; return {lv:lv, pt:pt, used:used, left:Math.max(0, pt-used), next:nx, re:used>0 && !(c.gt && +c.gt.rs===+W.world.sn)}; }
function fmGtPick(W, me, k){ var c=W.clubs[me], X=FM_GT[k]; if(!c || c.ai || !X) return {err:'고를 수 없는 특성입니다'}; var S=fmGtSt(W, c), l=fmGtLv(c, k); if(l>=3) return {err:'이 갈래는 모두 골랐습니다'}; if(S.left<=0) return {err:S.next?'감독 레벨 '+S.next+'에 1점을 받습니다':'점수를 모두 썼습니다'}; var q={n:{}}; q.n[k]=l+1; return {patches:[{coll:'fm_club', id:me, patch:{gt:q}}], nm:X.s[l][0], tx:X.s[l][1]}; }
function fmGtReset(W, me){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; var S=fmGtSt(W, c); if(!S.used) return {err:'고른 특성이 없습니다'}; if(!S.re) return {err:'이번 시즌에는 이미 다시 골랐습니다'}; var n={}; FM_GT_K.forEach(function(k){ n[k]=0; }); return {patches:[{coll:'fm_club', id:me, patch:{gt:{n:n, rs:+W.world.sn}}}]}; }
function fmGtSell(c){ return fmGtHas(c,'neg',2)?FM_GT_V.sell:1; }
function fmGtYg(c, p){ return p.age<=21?1+FM_GT_V.yg*((fmGtHas(c,'dev',1)?1:0)+(fmGtHas(c,'dev',3)?1:0)):1; }
/* 레벨 보상 목록에 특성 점수를 끼워 넣는다 */
FM_GT_LV.forEach(function(l){ var x=FM_LV_UNLOCK.filter(function(u){ return u[0]===l; })[0]; if(x) x[1]+=' · 감독 특성 1점'; else FM_LV_UNLOCK.push([l,'감독 특성 1점']); }); FM_LV_UNLOCK.sort(function(a,b){ return a[0]-b[0]; });
(function(){
  var _p=fmNgProf; fmNgProf=function(W, me, p){ var P=_p.apply(this, arguments); if(P && fmGtHas(W.clubs[me],'neg',1)) P.dem*=FM_GT_V.dem; return P; };
  var _o=fmOffers; fmOffers=function(W, me){ var L=_o.apply(this, arguments), m=fmGtSell(W.clubs[me]); if(m>1) L.forEach(function(o){ o.amt=Math.max(.5, Math.round(o.amt*m*2)/2); }); return L; };
  var _w=fmWageCap0; fmWageCap0=function(W, cid){ var b=_w.apply(this, arguments); return b && fmGtHas(W.clubs[cid],'neg',3)?fmR2(b*FM_GT_V.cap):b; };
  var _y=fmYgMul; fmYgMul=function(c, p, now){ return _y(c, p, now)*fmGtYg(c, p); };
  var _t=fmTraitAdd; fmTraitAdd=function(d, pos, a, key, amt){ return _t.call(this, d, pos, a, key, FM_GT_TX>1 && amt>0?Math.round(amt*FM_GT_TX):amt); };
  var tx=function(c, f, self, args){ var o=FM_GT_TX; FM_GT_TX=fmGtHas(c,'dev',2)?FM_GT_V.tx:1; try{ return f.apply(self, args); } finally{ FM_GT_TX=o; } };
  var _c=fmTrnCollect; fmTrnCollect=function(W, me){ return tx(W.clubs[me], _c, this, arguments); };
  var _a=fmAfter; fmAfter=function(W, cid){ var c=W.clubs[cid], P=tx(c, _a, this, arguments); if(P && P.tf && fmGtHas(c,'tac',1)) for(var k in P.tf) P.tf[k]=Math.min(FM_FAM_N*2+4, P.tf[k]+1); return P; };
  var _s=fmSideOf; fmSideOf=function(W, cid, now, o){ var S=_s.apply(this, arguments), c=W.clubs[cid]; if(!S || !c) return S; S.crw=fmCrowd(c).m; if(c.ai && !c.virt && S.aiS){ var K=fmCkAiDay(W, cid, S, o&&o.vs, o&&o.home); S.tac.ck=K.ck; S.tac.cd=K.cd; } if(fmGtHas(c,'tac',3)) S.shM=4; return S; };
})();

/* ══════════ v0.73 경기 규칙 2 · 경기 계획 ══════════
   A. 경기 규칙 2(engine.js FM_E2): 골 수 보정 · 앞선 팀의 힘 아끼기 · 내려앉기와 역습. world.en0 = {sn:시작 시즌} — 진행 중인 리그는 다음 시즌부터, 새 리그는 처음부터.
      골 수 보정: 시즌이 바뀔 때 끝난 시즌의 리그 경기당 골(g)을 재어, 새 시즌의 배수 k 를 정한다. 실제 축구(경기당 2.8골 안팎)에 맞춘다. world.gl = {sn, k, g}. 모든 구단 · 모든 경기에 같은 수다.
      까닭: 시즌이 갈수록 구단 사이의 전력 차가 벌어지고 공격 쪽 스타(전설 166명 대 수비 96명)가 많이 들어와, 새 리그 2.3골이 8시즌 뒤 4.1~4.4골 · 4골 차 이상 4% → 20%가 되었다(모의 리그).
   B. 경기 계획(club.tac.gp): 「몇 분부터 · 어떤 점수면 → 지시 · 교체」 셋까지. 한 경기에 하나씩 한 번만 실행된다.
      코치가 치르는 경기 · 끝까지 넘기기에서는 저절로(S.gpA), 직접 보는 경기에서는 물어본다(v73_ui.js). 지시가 있는 계획이 맡은 상황(지고 있을 때 · 이기고 있을 때 · 점수와 상관없이)에는 코치의 기본 규칙이 물러선다. 맞대결에는 쓰지 않는다.
      tac 안에 두는 까닭: 다른 감독에게 보이지 않는 칸(읽기 잠금)이라 서버를 고치지 않아도 된다. */
var FM_GL={T:2.8, LO:.5, HI:1.2, MX:1.5, P:1.15, MIN:40};      /* MX: 0.76 골 잔치의 시즌에서만 쓰는 위쪽 한도 */
function fmE2On(W, sn){ var g=W&&W.world&&W.world.en0; return !!(g && +g.sn>0 && (sn==null?+W.world.sn:sn)>=+g.sn); }
function fmE2Of(W){ if(!fmE2On(W)) return null; var g=W.world.gl; return {k:g && +g.sn===+W.world.sn && isFinite(g.k)?fmClamp(+g.k, FM_GL.LO, FM_GL.MX):1}; }
/* 끝난 시즌의 리그 경기당 골 */
function fmGlAvg(W){ var R=(W.res&&W.res.r)||{}, n=0, g=0, f; for(f in R){ var x=R[f]; if(!x || f.charAt(0)!=='L' || x.hg==null) continue; n++; g+=(+x.hg||0)+(+x.ag||0); } return {n:n, g:n?Math.round(g/n*100)/100:0}; }
function fmGlNext(W){ var a=fmGlAvg(W), w=W.world, k=w.gl && +w.gl.sn===+w.sn && isFinite(w.gl.k)?+w.gl.k:1; if(a.n>=FM_GL.MIN && a.g>0) k*=Math.pow(FM_GL.T/a.g, FM_GL.P); return {sn:+w.sn+1, k:Math.round(fmClamp(k, FM_GL.LO, FM_GL.HI)*100)/100, g:a.g}; }
(function(){ var _x=fmXInject; fmXInject=function(W){ FM_E2=fmE2Of(W); return _x.apply(this, arguments); };
  var _n=fmNewWorld; fmNewWorld=function(){ var D=_n.apply(this, arguments); if(D && D.world) D.world.en0={sn:1}; return D; };
  var _r=fmRollover; fmRollover=function(W){ var g=null; try{ if(fmE2On(W, +W.world.sn+1)) g=fmGlNext(W); }catch(e){ if(typeof console!=='undefined') console.error(e); } var ps=_r.apply(this, arguments); if(g && ps && ps.length) ps=ps.concat([{coll:'fm_world', id:'main', patch:{gl:g}}]); return ps; }; })();
if(typeof FM_MIGS!=='undefined') FM_MIGS.push(['en0', '경기 규칙 2 시작 시즌', '0.73', function(W){ var w=W&&W.world; if(!w || !w.clubs || w.en0) return []; return [{coll:'fm_world', id:'main', patch:{en0:{sn:(+w.sn||1)+1}}}]; }]);

/* ── B. 경기 계획 ── */
var FM_PLN_MAX=3, FM_PLN_M=[46,55,60,65,70,75,80,85],
  FM_PLN_C={lose:['지고 있으면',function(d){ return d<0; }], lose2:['두 골 이상 뒤지면',function(d){ return d<=-2; }], draw:['비기고 있으면',function(d){ return d===0; }], win:['이기고 있으면',function(d){ return d>0; }], win2:['두 골 이상 앞서면',function(d){ return d>=2; }], any:['점수와 상관없이',function(){ return true; }]},
  FM_PLN_A={att:['공격적으로',{ment:3,tempo:2}], all:['총공세',{ment:4,press:2,line:2,tempo:2}], keep:['공 지키기',{pass:0,tempo:0,trans:2}], deep:['내려앉아 역습',{ment:1,line:0,press:1,trans:0,dtrans:2}], lock:['잠그기',{ment:0,line:0,press:0,dtrans:2}]},
  FM_PLN_S={fw:['공격진 새 선수',['ST','LW','RW','AM']], mf:['중원 새 선수',['CM','DM']], df:['수비진 새 선수',['CB','LB','RB']], tired:['가장 지친 선수',null]};
function fmPlnOk(p, tps){ if(!p || FM_PLN_M.indexOf(+p.m)<0 || !Object.prototype.hasOwnProperty.call(FM_PLN_C, p.c)) return null; var has=Object.prototype.hasOwnProperty, a=has.call(FM_PLN_A, p.a)?p.a:(/^p:/.test(p.a||'') && tps && tps[p.a.slice(2)]?p.a:''), s=has.call(FM_PLN_S, p.s)?p.s:''; if(!a && !s) return null; return {m:+p.m, c:p.c, a:a, s:s, n:+p.n===2?2:1, off:p.off?1:0}; }
/* 구단에 저장된 계획(자리 번호 그대로, 쓸 수 없는 것은 null) */
function fmPlnList(c){ var g=c&&c.tac&&c.tac.gp, o=[]; for(var i=0;i<FM_PLN_MAX;i++) o.push(Array.isArray(g)?fmPlnOk(g[i], c.tps):null); return o; }
function fmPlnTxt(p, tps){ var L=[]; if(p.a) L.push(/^p:/.test(p.a)?'「'+(((tps||{})[p.a.slice(2)]||{}).nm||'프리셋')+'」 전술':FM_PLN_A[p.a][0]); if(p.s) L.push(p.s==='tired'?'가장 지친 선수 '+p.n+'명 교체':FM_PLN_S[p.s][0].replace(' 새 선수','')+' '+p.n+'명 교체'); return {w:p.m+'분부터 '+FM_PLN_C[p.c][0], d:L.join(' · ')}; }
function fmPlnSet(W, me, L){ var c=W.clubs[me]; if(!c || c.ai) return {err:'구단이 없습니다'}; return {patches:[{coll:'fm_club', id:me, patch:{tac:{gp:L.slice(0, FM_PLN_MAX).map(function(p){ return fmPlnOk(p, c.tps)||0; })}}}]}; }
/* 경기용 한쪽에 얹기 */
(function(){ var _s=fmSideExtra; fmSideExtra=function(W, c, S){ var r=_s.apply(this, arguments); if(!c || c.ai || c.virt) return r; var L=fmPlnList(c).map(function(p){ return p && !p.off?p:null; }); if(!L.some(Boolean)) return r;
    S.gp=L; S.gpA=!!S.auto; S.gpD=[0,0,0]; S.gpT={}; L.forEach(function(p){ if(p && /^p:/.test(p.a)){ var id=p.a.slice(2), t=typeof fmTpOf==='function'?fmTpOf(c, id):null; if(t) S.gpT[id]={id:id, nm:t.nm, tac:t.tac, xi:(typeof fmTpXi==='function'?fmTpXi(c, t, fmSquad(W, c.id, 0)):t.xi)||[]}; } });
    var cov=function(k){ return L.some(function(p){ return p && p.a && (p.c==='any' || p.c.indexOf(k)===0); }); }; S.gpL=cov('lose'); S.gpW=cov('win'); return r; }; })();
/* 지금 실행할 수 있는 계획 번호 */
function fmPlnDue(M, si){ var S=M.T[si], d=M.score[si]-M.score[1-si], o=[]; if(!S.gp || M.done) return o; S.gp.forEach(function(p, i){ if(p && !S.gpD[i] && M.min>=p.m && FM_PLN_C[p.c][1](d)) o.push(i); }); return o; }
/* 교체: 그 줄에서 바꿨을 때 가장 나아지는 자리 — 자리 능력 × 적응 × 컨디션 */
function fmPlnSub(M, si, k){ var S=M.T[si], P=FM_PLN_S[k][1], best=null, val=function(p, pos, cond){ return fmCaAt(p.a, pos)*fmFam(p.pos, pos)*(.75+.25*cond/100); }; if(S.subs>=5) return false;
  S.on.forEach(function(x){ if(!x || x.pos==='GK' || x.in===M.min || (P && P.indexOf(x.pos)<0)) return; var b=fmBestSub(S, x); if(!b) return; var v=k==='tired'?100-x.cond:val(b.p, x.pos, b.cond)-val(x.p, x.pos, x.cond); if(!best || v>best.v) best={x:x, b:b, v:v}; }); return best?fmSubDo(M, si, best.x, best.b):false; }
function fmPlnRun(M, si, i){ var S=M.T[si], p=S.gp&&S.gp[i], n=0, t; if(!p || S.gpD[i] || M.done) return false; S.gpD[i]=M.min||1; t=fmPlnTxt(p, S.gpT); fmEv(M, {t:'tac', s:si, pl:i+1, txt:S.name+', 준비한 계획을 꺼냅니다 — '+t.d});
  if(/^p:/.test(p.a)){ var T=S.gpT[p.a.slice(2)]; if(T) fmMatchPreset(M, si, T); } else if(p.a){ var A=FM_PLN_A[p.a][1]; for(var q in A) S.tac[q]=A[q]; fmRate(S); }
  if(p.s) while(n<p.n && fmPlnSub(M, si, p.s)) n++; return true; }
/* 엔진이 1분마다 부른다: 감독이 보고 있지 않은 쪽만 */
function fmPlnAuto(M, si){ var S=M.T[si]; if(!S.gp || !S.gpA) return; fmPlnDue(M, si).forEach(function(i){ fmPlnRun(M, si, i); }); }

/* ══════════ v0.76 구단 체급 · 시즌 테마 · 새 자리 배우기 ══════════
   시작: world.en1 = {sn:시작 시즌} — 진행 중인 리그는 다음 시즌부터, 새 리그는 시즌 2부터(시즌 1은 모두 같은 조건에서 출발한다).
   A. 구단 체급 — AI 구단을 명문 · 상위 · 중위 · 약체로 나눈다. world.tier = {sn, c:{구단:{k:0~3, r:평판}}}
      까닭: 새 리그의 구단 전력이 79.7~80.3 으로 거의 같고, 8시즌을 돌려도 시즌 사이 순위가 평균 3.25칸(완전 무작위 3.97)씩 바뀌어 강팀 · 약팀이 없었다.
      평판은 시즌 순위로 오르내리고, 시즌이 넘어갈 때 약한 구단의 주축이 강한 구단으로 옮겨 체급만큼 전력이 벌어진다(한 시즌에 한 구단 다섯 번 · 전력 2.2까지).
      감독이 맡은 구단에는 체급이 없다. 명문도 가장 강한 감독 구단보다 1.5 넘게 강해지지 않게 묶는다. 경기 능력치 · 운에 주는 보너스는 없다 — 선수단 · 관중 수입 · 급여 상한만 다르다.
   B. 시즌 테마 — 시즌마다 규칙 하나(여덟 가지를 겹치지 않게 돌린다). 모든 구단에 똑같다. 관리자가 끄거나 다음 시즌 것을 고를 수 있다: world.thm = {off, p:{s5:'goal'}}
   C. 새 자리 배우기 — club.pl[선수].lp = {k:자리, v:쌓은 점수} · 다 배우면 .ps = [자리 …](둘까지). 배우는 동안 능력 성장이 조금 느리다 */
var FM_TH_AC=null;      /* 지금 시즌에 켜진 테마(열쇠) — fmXInject 가 정한다(FM_E2 와 같은 방식) */
function fmE3On(W, sn){ var g=W&&W.world&&W.world.en1; return !!(g && +g.sn>0 && (sn==null?+W.world.sn:sn)>=+g.sn); }
(function(){ var _x=fmXInject; fmXInject=function(W){ FM_TH_AC=fmThKey(W); return _x.apply(this, arguments); };
  var _n=fmNewWorld; fmNewWorld=function(){ var D=_n.apply(this, arguments); if(D && D.world) D.world.en1={sn:2}; return D; }; })();
if(typeof FM_MIGS!=='undefined') FM_MIGS.push(['en1', '체급 · 시즌 테마 시작 시즌', '0.76', function(W){ var w=W&&W.world; if(!w || !w.clubs || w.en1) return []; return [{coll:'fm_world', id:'main', patch:{en1:{sn:(+w.sn||1)+1}}}]; }]);

/* ── B. 시즌 테마 ── who: 능력이 오르는 선수 조건 · add: 모든 능력치(카드 점수) · gl: 경기당 골 목표 · bon: 경기 보너스 · gate: 홈 관중 수입 배수 · home: 홈 팀 능력치 · chem: 팀 케미 기준에서 빼 주는 인원 */
var FM_TH={
  yth:{nm:'유망주의 시즌', d:'23세 이하 선수의 모든 능력치 +2', tip:'어린 선수로 선발을 짜 보세요', add:2, who:function(p){ return p.age<=23; }, w:'23세 이하'},
  vet:{nm:'노장의 시즌', d:'31세 이상 선수의 모든 능력치 +2', tip:'값이 내려간 노장이 제값을 합니다', add:2, who:function(p){ return p.age>=31; }, w:'31세 이상'},
  gem:{nm:'숨은 보석의 시즌', d:'능력 80 미만 선수의 모든 능력치 +3', tip:'벤치와 이적시장의 알짜를 찾아보세요', add:3, who:function(p){ return p.ca<79.5; }, w:'능력 80 미만'},
  kor:{nm:'태극 전사의 시즌', d:'대한민국 선수의 모든 능력치 +3', tip:'한국 선수를 미리 모아 두세요', add:3, who:function(p){ return p.nat==='KR'; }, w:'대한민국'},
  goal:{nm:'골 잔치의 시즌', d:'골이 눈에 띄게 늘고(경기당 3.4골 안팎), 3골 이상 넣은 경기마다 1.5억', tip:'공격적인 전술이 돈이 됩니다', gl:3.6, bon:function(gf){ return gf>=3?1.5:0; }},
  wall:{nm:'철벽의 시즌', d:'골이 귀해지고(경기당 2.3골 안팎), 무실점 경기마다 1.5억', tip:'골키퍼와 수비수가 승부를 가릅니다', gl:2.4, bon:function(gf, ga){ return ga===0?1.5:0; }},
  home:{nm:'안방의 시즌', d:'홈 팀 선수의 모든 능력치 +1 · 홈 관중 수입 +30%', tip:'경기장을 키우기 좋은 시즌입니다', home:1, gate:.3},
  chem:{nm:'한솥밥의 시즌', d:'팀 케미가 한 명 적어도 켜집니다(4 · 7 · 10명)', tip:'같은 나라 · 클럽 선수를 모아 보세요', chem:1}};
var FM_TH_KS=Object.keys(FM_TH);
/* 그 시즌의 테마 열쇠 — 여덟 가지를 섞은 순서로 돌린다(시드 고정 · 이어진 두 시즌이 같지 않게). world.thm = {off:이 시즌부터 쓰지 않음(0 = 씀), p:{s5:'goal' 또는 'none'}} */
function fmThAuto(W, sn){ var n=FM_TH_KS.length, i=sn-(+W.world.en1.sn), c=Math.floor(i/n), L=function(k){ return fmShuffle(FM_TH_KS, fmRng('thm|'+W.world.seed+'|'+k)); }, A=L(c); if(c>0){ var P=L(c-1); if(P[n-1]===A[0]) A.push(A.shift()); } return A[((i%n)+n)%n]; }
function fmThKey(W, sn){ if(sn==null) sn=+((W&&W.world)||{}).sn; if(!W || !W.world || !W.world.seed || !fmE3On(W, sn)) return null; var t=W.world.thm||{}; if(+t.off>0 && sn>=+t.off) return null; var p=(t.p||{})['s'+sn]; return p==='none'?null:(FM_TH[p]?p:fmThAuto(W, sn)); }
function fmThOf(W, sn){ var k=fmThKey(W, sn); return k?Object.assign({k:k}, FM_TH[k]):null; }
/* 선수 한 명이 지금 테마로 받는 몫(카드 점수) */
function fmThPts(p){ var T=FM_TH_AC&&FM_TH[FM_TH_AC]; return T && T.add && p && T.who(p)?T.add:0; }
/* 관리자: 다음 시즌 테마 고르기(v: 테마 열쇠 · 'none' 기본 규칙 · 'auto' 차례대로) · 앞으로 쓰지 않기('off'). 지금 시즌은 바꿀 수 없다 */
function fmThSet(W, me, v, now){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; var nx=+W.world.sn+1, P={p:{}}, k; if(v!=='auto' && v!=='none' && v!=='off' && !FM_TH[v]) return {err:'없는 테마입니다'}; if(!fmE3On(W, nx)) return {err:'시즌 테마는 다음 시즌부터 쓸 수 있습니다'};
  P.off=v==='off'?nx:0; P.p['s'+nx]=v==='auto'||v==='off'?null:v; k=v==='off'||v==='none'?'':(v==='auto'?fmThAuto(W, nx):v); var tx='시즌 '+nx+' 테마: '+(k?'「'+FM_TH[k].nm+'」 — '+FM_TH[k].d:'없음(기본 규칙)')+(v==='off'?'. 관리자가 앞으로 테마를 쓰지 않기로 했습니다':'');
  var ps=[{coll:'fm_world', id:'main', patch:{thm:P}}]; fmLg(W).forEach(function(c){ if(!fmHuman(W, c)) return; var ib={}; ib['mthm'+nx]={t:now, k:'league', x:tx}; ps.push({coll:'fm_club', id:c, patch:{inbox:ib}}); }); return {patches:ps, tx:tx}; }
/* 경기: 공식 경기(리그 · 컵 · 챔스)를 시작할 때 양 팀 선발 · 교체에 똑같이 얹는다. 경기 중에 자리를 옮겨 다시 계산해도 남게 p1 에도 */
function fmThLift(p, v){ var q=Object.assign({}, p, {a:p.a.map(function(x){ return Math.round((x+v*0.2)*100)/100; })}); q.ca=fmCA(q); return q; }
(function(){ var _h=fmMatchHook; fmMatchHook=function(M){ var r=_h.apply(this, arguments), T=FM_TH_AC&&FM_TH[FM_TH_AC]; if(!T || !(M.kind==='L'||M.kind==='C'||M.kind==='E')) return r; M.th=FM_TH_AC;
    M.T.forEach(function(S, si){ S.on.concat(S.bench||[]).forEach(function(x){ if(!x || !x.p) return; var v=(T.add && T.who(x.p1||x.p)?T.add:0)+(T.home && si===0 && !M.neutral?T.home:0); if(!v) return; x.p=fmThLift(x.p, v); if(x.p1) x.p1=fmThLift(x.p1, v); x.thm=v; }); }); return r; };
  /* 코치 · AI 의 선발: 테마를 받는 선수는 그만큼 더 쳐 준다(fmSideOf 안에서만 — 드래프트 · 대표팀은 그대로) */
  var _s=fmSlotScore, ON=0; fmSlotScore=function(p, pos){ var v=_s.apply(this, arguments); if(!ON) return v; var t=fmThPts(p); return t && p.ca>0?v*(p.ca+t)/p.ca:v; };
  var _o=fmSideOf; fmSideOf=function(){ ON++; try{ return _o.apply(this, arguments); } finally{ ON--; } };
  var _k=fmAiShape; fmAiShape=function(c){ var h=FM_AIT_C[c.id]; if(h && h.th!==(FM_TH_AC||'')) delete FM_AIT_C[c.id]; h=_k.apply(this, arguments); h.th=FM_TH_AC||''; return h; };
  var _r=fmRotScore; fmRotScore=function(p){ var v=_r.apply(this, arguments), t=v>0?fmThPts(p):0; return t && p.ca>0?v*(p.ca+t)/p.ca:v; };
  /* 골 목표: 다음 시즌 테마의 목표 골로 배수를 다시 잡는다 */
  var _g=fmGlNext; fmGlNext=function(W){ var T=fmThOf(W, +W.world.sn+1), k=FM_GL.T, h=FM_GL.HI; if(T&&T.gl){ FM_GL.T=T.gl; if(T.gl>k) FM_GL.HI=FM_GL.MX; } try{ return _g.apply(this, arguments); } finally{ FM_GL.T=k; FM_GL.HI=h; } };
  /* 팀 케미 기준 */
  var _t=fmChemTier, _n=fmChemNext, dn=function(){ var T=FM_TH_AC&&FM_TH[FM_TH_AC]; return T&&T.chem?T.chem:0; }; fmChemTier=function(n){ return _t(n?n+dn():n); }; fmChemNext=function(n){ var d=dn(), x=_n(n+d); return x?x-d:0; }; })();
/* 돈: 경기마다 받는 테마 몫(홈 관중 수입 추가 + 경기 보너스) — g: 그 경기의 홈 관중 수입(원정이면 0) */
function fmThCash(gf, ga, g){ var T=FM_TH_AC&&FM_TH[FM_TH_AC]; if(!T) return 0; return fmR1((T.gate?g*T.gate:0)+(T.bon?T.bon(gf, ga):0)); }
(function(){ var _a=fmAfter; fmAfter=function(W, cid, si, sum, kind, fid){ var P=_a.apply(this, arguments); if(!P || !P.led) return P; var k=kind+'|'+W.world.sn+'|'+fid, v=fmThCash(si?sum.ag:sum.hg, si?sum.hg:sum.ag, +P.led['g|'+k]||0); if(v) P.led['thm|'+k]=v; return P; }; })();

/* ── A. 구단 체급 ── off: 전력 목표(AI 구단 평균과의 차이) · gate: 관중 수입 배수 · cap: 급여 상한(억) · buy: 시즌 중 영입을 멈추는 전력(가장 강한 감독 구단과의 차이) */
var FM_TR_T=[{nm:'약체', off:-2.7, gate:.85, cap:-.6, buy:-5}, {nm:'중위', off:-.7, gate:.95, cap:-.1, buy:-2.8}, {nm:'상위', off:.9, gate:1.08, cap:.5, buy:-1}, {nm:'명문', off:2.8, gate:1.3, cap:1.8, buy:1}], FM_TR_STEP=2.2, FM_TR_MV=5, FM_TR_HUM=1.5, FM_TR_KEEP=.55;
function fmTierOf(W, cid){ var c=W&&W.clubs&&W.clubs[cid], t=W&&W.world&&W.world.tier; if(!c || !c.ai || c.virt || !t || !t.c || !fmE3On(W)) return null; var x=t.c[cid]; return x && FM_TR_T[x.k]?+x.k:null; }
function fmTierNm(W, cid){ var k=fmTierOf(W, cid); return k==null?'':FM_TR_T[k].nm; }
function fmTierG(W, cid){ var k=fmTierOf(W, cid); return k==null?1:FM_TR_T[k].gate; }
function fmTierCap(W, cid){ var k=fmTierOf(W, cid); return k==null?0:FM_TR_T[k].cap; }
/* 구단 수마다 몇 곳씩: 명문 · 약체 각 20%, 상위 25%, 나머지 중위. AI 구단이 세 곳 이하면 상위 · 중위만 */
function fmTierCount(n){ if(n<=3) return [0, Math.max(0,n-1), n?1:0, 0]; var t=Math.max(1, Math.round(n*.2)), u=Math.max(1, Math.round(n*.25)); return [t, n-t*2-u, u, t]; }
/* 시즌이 끝날 때: 평판 = 지난 평판 55% + 이번 순위 45%(첫해는 순위 60% + 전력 순위 40%) → 높은 순서로 체급 */
function fmTierNext(W, now){ var li={}, old=(W.world.tier&&W.world.tier.c)||{}, out={}; Object.keys(old).forEach(function(c){ out[c]=null; }); fmLg(W).forEach(function(cid){ var k=fmLi(W, cid); (li[k==null?0:k]=li[k==null?0:k]||[]).push(cid); });
  Object.keys(li).forEach(function(k){ var T=fmTable(W, fmLi(W, li[k][0])), rk={}, n=T.length, S=li[k].map(function(c){ return [c, fmStrength(W, c, now)]; }).sort(function(a,b){ return b[1]-a[1]; }), sr={}; T.forEach(function(t,i){ rk[t.cid]=n>1?1-i/(n-1):.5; }); S.forEach(function(x,i){ sr[x[0]]=S.length>1?1-i/(S.length-1):.5; });
    var A=li[k].filter(function(c){ var x=W.clubs[c]; return x && x.ai && !x.virt; }).map(function(c){ var p=rk[c]==null?.5:rk[c], o=old[c]; return {c:c, r:Math.round((o && isFinite(o.r)?FM_TR_KEEP*o.r+(1-FM_TR_KEEP)*p:.6*p+.4*sr[c])*1000)/1000, o:o?+o.k:null}; }).sort(function(a,b){ return b.r-a.r || (a.c<b.c?-1:1); }), N=fmTierCount(A.length), i=0;
    [3,2,1,0].forEach(function(t){ for(var q=0;q<N[t];q++){ var a=A[i++]; if(a) out[a.c]={k:t, r:a.r}; } }); }); return out; }
/* 시즌이 넘어간 뒤의 리그(패치를 미리 얹은 사본) */
function fm76After(W, ps){ var W2=Object.assign({}, W, {world:JSON.parse(JSON.stringify(W.world)), clubs:Object.assign({}, W.clubs), market:JSON.parse(JSON.stringify(W.market||{})), res:{r:{}, live:{}}}); W2._ri=W2._fx=W2._cl=null; var cp={}; (ps||[]).forEach(function(p){ if(!p) return; var c=JSON.parse(JSON.stringify(p.patch)); if(p.coll==='fm_world') W2.world=fmMerge(W2.world, c); else if(p.coll==='fm_market') W2.market=fmMerge(W2.market, c); else if(p.coll==='fm_club'){ if(!cp[p.id]){ cp[p.id]=1; W2.clubs[p.id]=JSON.parse(JSON.stringify(W2.clubs[p.id]||{})); } W2.clubs[p.id]=fmMerge(W2.clubs[p.id], c); } }); return W2; }
/* 비시즌 이동: 목표보다 약한 상위 구단이 목표보다 강한 하위 구단의 주전과 자리를 맞바꾸고, 그래도 모자라면 자유계약(스타 상위 10% · 전설 · 경매 중 제외)에서 데려온다. 그대로 남는 약체의 주축은 자유계약 선수로 바뀐다 */
function fmTierMoves(W2, tier, now){ var sn=+W2.world.sn, au={}, star={}, used={}, out={}, log={}, n=0, ids=Object.keys(tier).filter(function(c){ return tier[c] && W2.clubs[c]; }), t14=function(L){ var a=L.map(function(p){ return p.ca; }).sort(function(x,y){ return y-x; }).slice(0,14); return a.reduce(function(s,v){ return s+v; },0)/(a.length||1); }; if(ids.length<4) return {clubs:out, log:log, n:0, C:[]};
  fmAuctions(W2, true).forEach(function(a){ au[a.pid]=1; }); FM_PACK_IDS.map(fmBase).slice().sort(function(a,b){ return b.ca-a.ca; }).slice(0, Math.round(FM_PACK_IDS.length*FM_AIR_STAR)).forEach(function(b){ star[b.id]=1; });
  var hs=fmLg(W2).filter(function(c){ return fmHuman(W2, c); }).map(function(c){ return fmStrength(W2, c, now); }), hb=hs.length?Math.max.apply(null, hs):999, C=ids.map(function(c){ var sq=fmSquad(W2, c, now); return {c:c, k:tier[c].k, sq:sq, s:t14(sq), mv:0}; }), m=C.reduce(function(s,x){ return s+x.s; },0)/C.length;
  C.forEach(function(x){ var g=m+FM_TR_T[x.k].off; if(x.k>=2) g=Math.min(g, Math.max(m+FM_TR_T[2].off, hb+FM_TR_HUM)); x.s0=x.s; x.g=x.s+fmClamp(g-x.s, -FM_TR_STEP, FM_TR_STEP); });
  var pool={}; fmFreeIds(W2).forEach(function(id){ if(id.charAt(0)!=='p' || star[id] || au[id] || (typeof fmIsLeg==='function' && fmIsLeg(id))) return; var p=fmPlayer(id, null, now, sn); if(!p || p.age>30 || p.ca<70) return; (pool[p.pos[0]]=pool[p.pos[0]]||[]).push(p); });
  var free=function(p){ return !used[p.id] && !p.d.loan && !p.d.lo && !au[p.id]; }, st=function(sq, pos){ var L=sq.filter(function(p){ return p.pos[0]===pos; }).sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }); return {top:L.filter(free)[0]||null, low:L.slice(0, FM_XAI_START[pos]||1).filter(free).pop()||null}; };
  var put=function(c, id, d){ (out[c]=out[c]||{pl:{}}).pl[id]=d; }, rec=function(pid, from, to){ log['v'+(now+n).toString(36)+pid]={t:now+3, pid:pid, from:from, to:to, amt:0, ai:1}; n++; }, cln=function(p){ var d=JSON.parse(JSON.stringify(p.d)); d.ct=Math.max(2, +d.ct||2); return d; };
  var swap=function(S, V, a, b){ used[a.id]=used[b.id]=1; S.sq=S.sq.filter(function(p){ return p.id!==b.id; }).concat([a]); V.sq=V.sq.filter(function(p){ return p.id!==a.id; }).concat([b]); put(V.c, a.id, null); put(S.c, a.id, cln(a)); put(S.c, b.id, null); put(V.c, b.id, cln(b)); rec(a.id, V.c, S.c); rec(b.id, S.c, V.c); S.s=t14(S.sq); V.s=t14(V.sq); S.mv++; V.mv++; };
  var sign=function(S, f, b){ used[f.id]=used[b.id]=1; var d=fmFreeDyn(f.id, now, sn), np; d.ct=2; np=fmPlayer(f.id, d, now, sn); d.w=fmWage(np); np=fmPlayer(f.id, d, now, sn); S.sq=S.sq.filter(function(p){ return p.id!==b.id; }).concat([np]); put(S.c, b.id, null); put(S.c, f.id, d); rec(b.id, S.c, ''); rec(f.id, '', S.c); S.s=t14(S.sq); S.mv++; };
  for(var g=0; g<80; g++){ var U=C.filter(function(x){ return x.mv<FM_TR_MV && x.g-x.s>.25; }).sort(function(a,b){ return (b.g-b.s)-(a.g-a.s) || (a.c<b.c?-1:1); }), done=false;
    for(var i=0;i<U.length && !done;i++){ var S=U[i], best=null; Object.keys(FM_NEED).forEach(function(pos){ var b=st(S.sq, pos).low; if(!b) return;
        C.forEach(function(V){ if(V===S || V.k>=S.k || V.mv>=FM_TR_MV || V.s-V.g<.1) return; var a=st(V.sq, pos).top; if(!a || a.age>32) return; var d=a.ca-b.ca; if(d>=1.2 && (!best || d>best.v)) best={v:d, V:V, a:a, b:b}; });
        (pool[pos]||[]).forEach(function(f){ if(used[f.id]) return; var d=f.ca-b.ca-1; if(d>=1.2 && (!best || d>best.v)) best={v:d, f:f, b:b}; }); });
      if(best){ if(best.V) swap(S, best.V, best.a, best.b); else sign(S, best.f, best.b); done=true; } else S.mv=99; }
    if(done) continue;
    var D=C.filter(function(x){ return x.mv<FM_TR_MV && x.s-x.g>.25; }).sort(function(a,b){ return (b.s-b.g)-(a.s-a.g) || (a.c<b.c?-1:1); })[0]; if(!D) break;
    var bs=null; Object.keys(FM_NEED).forEach(function(pos){ var a=st(D.sq, pos).top; if(!a) return; (pool[pos]||[]).forEach(function(f){ if(used[f.id] || f.ca>D.g+.5 || f.ca<D.g-4) return; var d=a.ca-f.ca; if(d>=1.2 && (!bs || d>bs.v)) bs={v:d, a:a, f:f}; }); }); if(bs) sign(D, bs.f, bs.a); else D.mv=99; }
  return {clubs:out, log:log, n:n, C:C.map(function(x){ return {c:x.c, k:x.k, s0:x.s0, s:x.s, g:x.g}; }), m:m}; }
(function(){ var _r=fmRollover; fmRollover=function(W, now){ var ps=_r.apply(this, arguments); if(!ps || !ps.length || !fmE3On(W, +W.world.sn+1)) return ps; try{ var nx=+W.world.sn+1, T=fmTierNext(W, now), W2=fm76After(W, ps), M=fmTierMoves(W2, T, now), out=[{coll:'fm_world', id:'main', patch:{tier:{sn:nx, c:T}}}], by=[[],[],[],[]], old=(W.world.tier&&W.world.tier.c)||{}, ch=[];
      Object.keys(M.clubs).forEach(function(c){ out.push({coll:'fm_club', id:c, patch:M.clubs[c]}); }); if(M.n) out.push({coll:'fm_market', id:'main', patch:{log:M.log}});
      Object.keys(T).forEach(function(c){ if(!T[c]) return; by[T[c].k].push(W.clubs[c].nm); if(old[c] && +old[c].k!==T[c].k) ch.push(W.clubs[c].nm+' '+FM_TR_T[old[c].k].nm+' → '+FM_TR_T[T[c].k].nm); });
      var th=fmThOf(W2, nx), t2=fmThOf(W2, nx+1), tx=[3,2,0].filter(function(k){ return by[k].length; }).map(function(k){ return FM_TR_T[k].nm+' '+by[k].join(' · '); }).join(' / ');
      fmLg(W).forEach(function(c){ if(!fmHuman(W, c)) return; var ib={}; if(tx) ib['mtier'+nx]={t:now+14, k:'league', x:'시즌 '+nx+' 구단 체급 — '+tx+(ch.length?'. 바뀐 구단: '+ch.join(', '):'')}; if(th) ib['mthm'+nx]={t:now+15, k:'league', x:'시즌 '+nx+' 테마 「'+th.nm+'」 — '+th.d+'. '+th.tip+(t2?' (다음 시즌은 「'+t2.nm+'」)':'')}; if(Object.keys(ib).length) out.push({coll:'fm_club', id:c, patch:{inbox:ib}}); }); return ps.concat(out); }
    catch(e){ if(typeof console!=='undefined') console.error(e); return ps; } }; })();

/* ── C. 새 자리 배우기 ── */
var FM_LP={MAX:2, N:3, PLAY:8, SIT:4, MIN:30, TRN:{1:3, 2:5, 4:8}, GROW:.85};
/* 필요한 점수: 지금 그 자리에서의 적응도가 높을수록 적다 */
function fmLpNeed(p, k){ var f=fmFam(p.pos, k); return f>=.88?60:(f>=.78?100:(f>=.7?140:200)); }
function fmLpAge(p){ return p.age<=21?1.3:(p.age<=25?1.1:(p.age<=29?1:.75)); }
function fmLpList(p){ if(!p || p.pos[0]==='GK') return []; return Object.keys(FM_NEED).filter(function(k){ return k!=='GK' && p.pos.indexOf(k)<0; }).map(function(k){ var nd=fmLpNeed(p, k), a=fmLpAge(p); return {k:k, f:fmFam(p.pos, k), nd:nd, n1:Math.ceil(nd/(FM_LP.PLAY*a)), n2:Math.ceil(nd/(FM_LP.SIT*a))}; }).sort(function(a,b){ return b.f-a.f || a.nd-b.nd; }); }
function fmLpOf(p){ var l=p&&p.d&&p.d.lp; if(!l || !l.k || p.pos.indexOf(l.k)>=0) return null; var nd=fmLpNeed(p, l.k), v=Math.max(0, +l.v||0); return {k:l.k, v:v, nd:nd, pct:Math.min(99, Math.floor(v/nd*100)), left:Math.ceil((nd-v)/(FM_LP.PLAY*fmLpAge(p)))}; }
function fmLpSet(W, me, pid, k, now){ var c=W.clubs[me], d=c&&!c.ai&&c.pl&&c.pl[pid]; if(!d) return {err:'내 선수가 아닙니다'}; var p=fmPlayer(pid, d, now, W.world.sn), pt={pl:{}}; if(!k){ pt.pl[pid]={lp:{k:'', v:0}}; return {patches:[{coll:'fm_club', id:me, patch:pt}]}; }
  if(d.loan) return {err:'임대로 온 선수는 새 자리를 배울 수 없습니다'}; if(p.pos[0]==='GK' || k==='GK' || !FM_NEED[k]) return {err:'골키퍼는 자리를 바꿀 수 없습니다'}; if(p.pos.indexOf(k)>=0) return {err:'이미 뛸 수 있는 자리입니다'}; if((d.ps||[]).length>=FM_LP.MAX) return {err:'한 선수가 새로 배울 수 있는 자리는 '+FM_LP.MAX+'개까지입니다'};
  if(Object.keys(c.pl).filter(function(id){ return id!==pid && c.pl[id] && c.pl[id].lp && c.pl[id].lp.k; }).length>=FM_LP.N) return {err:'한 번에 '+FM_LP.N+'명까지 배울 수 있습니다'}; pt.pl[pid]={lp:{k:k, v:0}}; return {patches:[{coll:'fm_club', id:me, patch:pt}]}; }
/* 점수 더하기 → 패치 조각(없으면 null). 다 차면 자리를 얻는다 */
function fmLpAdd(p, v){ var L=fmLpOf(p); if(!L || !(v>0)) return null; var n=Math.round((L.v+v*fmLpAge(p))*10)/10; return n>=L.nd?{np:{ps:(p.d.ps||[]).concat([L.k]).slice(0, FM_LP.MAX), lp:{k:'', v:0}}, done:L.k}:{np:{lp:{k:L.k, v:n}}, done:''}; }
(function(){ var note=function(P, W, me, p, k, now){ P.inbox=Object.assign(P.inbox||{}, fmMsg(now+6, 'youth', p.n+' 선수가 새 자리 '+k+'을(를) 익혔습니다! 이제 그 자리에서도 제 실력을 냅니다')); };
  /* 공식 경기: 그 자리에서 뛰면 8점, 다른 자리면 4점(30분 이상) */
  var _c=fmCommit; fmCommit=function(W, M, kind, fid, me, now){ var ps=_c.apply(this, arguments); try{ (M.T||[]).forEach(function(S){ var c=W.clubs[S.cid]; if(!c || c.ai) return; var P=null; ps.forEach(function(q){ if(q && q.coll==='fm_club' && q.id===S.cid && q.patch && q.patch.pl) P=q.patch; }); if(!P) return;
        S.on.concat(S.off||[]).forEach(function(x){ if(!x || !(x.mins>=FM_LP.MIN) || !c.pl[x.id] || !c.pl[x.id].lp || !c.pl[x.id].lp.k) return; var p=fmPlayer(x.id, c.pl[x.id], now, W.world.sn), r=fmLpAdd(p, x.pos===p.d.lp.k?FM_LP.PLAY:FM_LP.SIT); if(!r) return; P.pl[x.id]=Object.assign(P.pl[x.id]||{}, r.np); if(r.done) note(P, W, S.cid, p, r.done, now); }); }); }catch(e){ if(typeof console!=='undefined') console.error(e); } return ps; };
  /* 훈련을 받을 때마다 조금 */
  var _t=fmTrnCollect; fmTrnCollect=function(W, me, slot, now){ var s=(fmTrnList(W, me, now)||[])[slot]||{}, r=_t.apply(this, arguments); if(!r || r.err || !r.out || r.out.gone || !s.pid) return r; var d=(W.clubs[me].pl||{})[s.pid]; if(!d || !d.lp || !d.lp.k) return r; var p=fmPlayer(s.pid, d, now, W.world.sn), x=fmLpAdd(p, FM_LP.TRN[s.h]||0); if(!x) return r; r.patches.forEach(function(q){ if(q.coll==='fm_club' && q.id===me && q.patch.pl && q.patch.pl[s.pid]){ Object.assign(q.patch.pl[s.pid], x.np); if(x.done) note(q.patch, W, me, p, x.done, now); } }); r.out.lp={k:d.lp.k, done:x.done}; return r; };
  /* 배우는 동안 능력 성장 −15% */
  var _g=fmGrow; fmGrow=function(p, mins, rt, r, mul){ if(!p || !p.d || !p.d.lp || !p.d.lp.k) return _g.apply(this, arguments); return _g.call(this, p, mins, rt, r, (mul==null?1:mul)*FM_LP.GROW); }; })();

/* ── D. 조합 모아 보기 ── 조합마다 우리 선수 · 남은 선수의 소속과 값 · 다음 단계까지 가장 싸게 가는 길. st: free 자유계약 · ai AI 구단(파는 선수) · keep AI 구단(자리가 모자라 안 팖) · hum 다른 감독 · ret 은퇴 */
function fmPtShop(W, me, now){ var own=fmOwner(W), ret=W.world.ret||{}, lgx=W.world.lgx||{}, sn=W.world.sn, C={}, info=function(id){ if(C[id]) return C[id]; var o=own[id], p=fmPlayer(id, o?W.clubs[o].pl[id]:null, now, sn), c=o&&W.clubs[o], r={id:id, ca:Math.round(p.ca), age:p.age, pos:p.pos[0], own:o||'', cost:null, st:''}; if(o===me) r.st='mine'; else if(!o && ret[id] && !lgx[id]) r.st='ret'; else if(!o){ r.st='free'; r.cost=fmMinBid(W, id, now); } else if(c.ai && !c.virt){ r.st=fmAiKeeps(W, id, now)?'keep':'ai'; if(r.st==='ai') r.cost=fmMinBid(W, id, now); } else r.st=c.virt?'virt':'hum'; return (C[id]=r); };
  return fmPtIx().list.map(function(c){ var L=c.ids.map(info), mine=L.filter(function(x){ return x.st==='mine'; }), n=mine.length, nd=fmPtNeed(c, n), buy=L.filter(function(x){ return x.cost!=null; }).sort(function(a,b){ return a.cost-b.cost || b.ca-a.ca; }), k=nd?nd-n:0, way=k>0 && buy.length>=k?buy.slice(0, k):null; return {c:c, L:L, n:n, need:nd, v:fmPtVal(c, n), nv:nd?fmPtVal(c, nd):fmPtVal(c, n), k:k, way:way, sum:way?fmR1(way.reduce(function(s,x){ return s+x.cost; },0)):null}; }); }

/* ══════════ v0.77 시즌 뒤 대회 — 단기전답게 ══════════
   까닭: 실제 리그 자료로 월드컵을 30번 돌리니 전력 1위 나라가 60% 우승했고, 전력이 5~8 차이면 강팀이 80%를 이겼다(약팀 11%). 선수는 늘 컨디션 100이라 감독이 할 일도 없었다.
   A. 컨디션 화살표 — 경기마다 선수의 몸 상태가 다섯 단계로 달라진다(절정 · 좋음 · 보통 · 저조 · 최악). 양 팀 모두 경기 전에 보인다. 26명 가운데 누구를 낼지가 승부를 가른다.
      씨앗: 리그 · 시즌 · 대회 · 단계(1차전 · 2차전 …) · 선수 — 누가 언제 열어도 같다. 숨은 보정은 없다(양 팀에 같은 확률 · 같은 폭).
   B. 능력 차 완화 — 대회 경기에서만 능력 차가 결과에 먹히는 지수를 낮춘다(리그 · 컵 · 챔스는 그대로).
   C. 조별리그는 90분으로 끝난다(전에는 비기면 연장 · 승부차기까지 가서 강팀이 이기는 일이 많았다).
   규칙은 world.ev.r77 · world.cw.r77 이 있는 대회에만. 진행 중인 대회는 관리자가 남은 경기부터 켤 수 있다(fmTnAdopt).
   전술: 대표팀 club.nt = {sn, nat, tac, xi, bn, at} · 클럽 월드컵 club.tps._cw = {sn, tac, xi, bn, at}(프리셋과 같은 칸이라 다른 감독에게 보이지 않는다 · 프리셋 목록에는 나오지 않음) — 전술 탭과 같은 모양(직접 만든 포메이션 · 역할 · 키커까지).
   직접 보기: 시작할 때 world.ev.lv[경기] = {by, at}. 보다가 나가면 그 경기는 코치가 저장한 전술로 끝낸다(처음부터 다시 볼 수 없다). */
var FM_TF={P:[10,20,40,20,10], V:[-8,-4,0,4,8], NM:['최악','저조','보통','좋음','절정'], K:{N:{pe:2.4, ce:1.9, qe:1.5}, K:{pe:1.5, ce:1.2, qe:1}}, LV:20*60000};
function fmTnEv(W, k){ return k==='N'?fmEvNow(W):fmCwNow(W); }
function fmTnNew(W, k){ var e=fmTnEv(W, k); return !!(e && +e.r77>0); }
/* 그 단계에서 선수의 몸 상태 −2 ~ +2 */
function fmTnArr(W, k, s, id){ var r=fmRng('arr|'+W.world.seed+'|'+W.world.sn+'|'+k+s+'|'+id)()*100, i=0; while(i<4 && r>=FM_TF.P[i]){ r-=FM_TF.P[i]; i++; } return i-2; }
function fmTnLift(a, arr){ var v=FM_TF.V[arr+2]*0.2; return v?a.map(function(x){ return Math.round((x+v)*100)/100; }):a; }
/* 카드 숫자(ca)는 원래 능력 그대로 두고, 경기 · 추천에 쓰는 세부 능력치에만 얹는다 */
function fmTnMark(W, k, s, p){ p.arr=fmTnArr(W, k, s, p.id); p.a=fmTnLift(p.a, p.arr); return p; }
/* 감독이 이 대회에 저장한 전술 · 선발 */
function fmTnLu(W, cid, k){ if(k==='N') return fmNtOf(W, cid); var c=W.clubs[cid], e=fmCwNow(W), t=(c&&c.tps||{})._cw; if(c) fmPrvMiss(c); return (e && t && t.sn===e.sn && t.xi && t.tac)?t:null; }
function fmTnMatch(W, k, f, now, live){ var H, A, on=fmTnNew(W, k); if(k==='N'){ var sOf=function(n){ var t=fmEvTeams(W).filter(function(x){ return x.nat===n; })[0]; return t?t.str:80; }; H=fmEvSide(W, f.h, now, sOf(f.a), f); A=fmEvSide(W, f.a, now, sOf(f.h), f); } else { H=fmCwSide(W, f.h, now, f); A=fmCwSide(W, f.a, now, f); }
  if(!H || !A) return null; var M=fmMatchNew({home:H, away:A, seed:(k==='N'?'ev|':'cw|')+W.world.seed+'|'+f.fid, cup:!on || f.gi==null, neutral:true, kind:'F', an:live?1:0}); if(on) M.kx=FM_TF.K[k]; return M; }

/* ── 대회 전술 · 선발 ── 저장한 것이 없으면: 대표팀 = 구단 전술 + 자동 선발, 클럽 월드컵 = 구단의 기본 전술 · 선발 그대로 */
var FM_TN_ROLE0={0:'',1:'',2:'',3:'',4:'',5:'',6:'',7:'',8:'',9:'',10:''};
function fmTnView(W, cid, k, now, s){ var c=W.clubs[cid], e=fmTnEv(W, k), lu=fmTnLu(W, cid, k), on=s!=null && fmTnNew(W, k), pls, tac, id, nm; if(!c || !e || e.v!==2) return null;
  if(k==='N'){ id=fmNtNat(W, cid); var T=id?fmEvTeam(W, id):null; if(!T) return null; nm=T.nm; pls=fmEvPls(W, T, now, on?s:null); tac=lu?lu.tac:fmNtTac0(W, cid); }
  else { if((e.t||[]).indexOf(cid)<0) return null; id=cid; nm=c.nm; pls=fmSquad(W, cid, now).filter(function(p){ return fmPlOk(c.pl[p.id]); }).map(function(p){ p=Object.assign({}, p, {cond:100, inj:0, sus:0}); return on?fmTnMark(W, 'K', s, p):p; }); tac=lu?lu.tac:(c.tac||{}); }
  tac=Object.assign({}, FM_TAC0, tac); var slots=fmSlots(tac), by={}, seen={}, xi, i; pls.forEach(function(p){ by[p.id]=p; });
  xi=((lu?lu.xi:(k==='K'?c.xi:null))||[]).slice(0,11).map(function(x){ if(!by[x] || seen[x]) return null; seen[x]=1; return x; }); if(!xi.some(Boolean)){ var au=fmAutoXI(pls, slots); xi=au.xi.slice(); xi.forEach(function(x){ if(x) seen[x]=1; }); }
  for(i=0;i<11;i++) if(!xi[i]){ var b=null, pos=slots[i][0]; pls.forEach(function(p){ if(!seen[p.id] && (!b || fmSlotScore(p,pos)>fmSlotScore(b,pos))) b=p; }); xi[i]=b?b.id:null; if(b) seen[b.id]=1; }
  var bn=((lu?lu.bn:(k==='K'?c.bn:null))||[]).filter(function(x){ if(!by[x] || seen[x]) return false; seen[x]=1; return true; }); if(!bn.length){ var g=pls.filter(function(p){ return !seen[p.id]; }).sort(function(a,b){ return b.ca-a.ca; }), gk=g.filter(function(p){ return p.pos[0]==='GK'; })[0]; bn=(gk?[gk]:[]).concat(g.filter(function(p){ return p.pos[0]!=='GK'; })).slice(0,9).map(function(p){ return p.id; }); }
  return {k:k, id:id, nm:nm, pls:pls, by:by, tac:tac, slots:slots, xi:xi, bn:bn.slice(0,9), saved:!!lu, on:on}; }
function fmTnSave(W, me, k, o, now){ var e=fmTnEv(W, k), V, T0=o&&o.tac||{}, t={}, seen={}; if(!e || e.v!==2 || e.st!=='on') return {err:'지금은 대회 기간이 아닙니다'}; if(k==='N' && !fmNtNat(W, me)) return {err:'먼저 나라를 맡으세요'}; V=fmTnView(W, me, k, now); if(!V) return {err:'이 대회에 나가지 않습니다'};
  t.form=(FM_FORM[T0.form] || fmIsCustom(T0))?T0.form:'4-3-3'; if(T0.fp) t.fp=T0.fp; if(T0.cs) t.cs=T0.cs; FM_TAC_KEYS.forEach(function(q){ var v=Math.round(+T0[q]); t[q]=(v>=0 && v<FM_TAC_KR[q][1].length)?v:FM_TAC0[q]; });
  t.oop=FM_FORM[T0.oop]?T0.oop:''; t.ck=FM_CK.A.indexOf(T0.ck)>0?T0.ck:''; t.cd=FM_CK.D.indexOf(T0.cd)>0?T0.cd:''; t.roles=Object.assign({}, FM_TN_ROLE0, T0.roles||{}); t.tk={}; ['pk','fk','ck'].forEach(function(q){ var x=(T0.tk||{})[q]; t.tk[q]=V.by[x]?x:''; }); t.cap=V.by[T0.cap]?T0.cap:'';
  var xi=(o.xi||[]).slice(0,11).map(function(id){ if(!V.by[id] || seen[id]) return null; seen[id]=1; return id; }); while(xi.length<11) xi.push(null); if(xi.filter(Boolean).length<11) return {err:'선발 11명을 모두 채우세요'};
  var bn=(o.bn||[]).filter(function(id){ if(!V.by[id] || seen[id]) return false; seen[id]=1; return true; }).slice(0,9), p={sn:e.sn, tac:t, xi:xi, bn:bn, at:now}, q={}; if(k==='N') p.nat=V.id; if(k==='N') q.nt=p; else q.tps={_cw:p}; return {patches:[{coll:'fm_club', id:me, patch:q}]}; }

/* ── 직접 보기 ── */
function fmTnMine(W, me, k, fid, now){ return fmEvMine(W, me, now).filter(function(x){ return x.k===k && x.f.fid===fid; })[0]||null; }
function fmTnLv(W, k, fid){ return ((fmTnEv(W, k)||{}).lv||{})[fid]||null; }
/* 시작: 코치가 끝냈을 때의 결과를 먼저 적어 둔다 — 보다가 나가면 이 결과가 된다(지고 있을 때 나갔다가 다시 시작하는 일을 막는다) */
function fmTnOpen(W, me, k, fid, now){ var x=fmTnMine(W, me, k, fid, now); if(!x) return {err:'지금 치를 수 있는 경기가 아닙니다'}; var bz=fmTnBusy(fmTnEv(W, k), fid, me, now); if(bz) return bz; if(fmTnLv(W, k, fid)) return {err:'이미 보기 시작한 경기입니다 — 「결과 보기」를 누르면 코치가 끝낸 결과가 나옵니다'}; var r=(k==='N'?fmEvRun:fmCwRun)(W, x.f, now, me); if(!r) return {err:'경기를 시작할 수 없습니다'};
  var q={lv:{}}, p={}; q.lv[fid]={by:me, at:now, r:r}; p[k==='N'?'ev':'cw']=q; return {f:x.f, patches:[{coll:'fm_world', id:'main', patch:p}]}; }
/* 끝: 본 경기 M 의 결과를 적는다 */
function fmTnClose(W, me, k, fid, M, now){ var x=fmTnMine(W, me, k, fid, now), sc=[], q={r:{}, lv:{}}, p={}; if(!x) return []; M.ev.forEach(function(e){ if(e.t==='goal' && e.p) sc.push([e.m||0, e.p, e.s||0]); }); q.r[fid]={h:x.f.h, a:x.f.a, hg:M.score[0], ag:M.score[1], pk:M.pk||null, sc:sc.slice(0,14), at:now, by:me}; q.lv[fid]=null; p[k==='N'?'ev':'cw']=q; return [{coll:'fm_world', id:'main', patch:p}].concat(fmEvGrow2(W, M, fid, now)); }
/* 보다가 나간 경기: 적어 둔 결과로 */
function fmTnKeep(W, k, f, r){ var lv=fmTnLv(W, k, f.fid); return lv && lv.r?Object.assign({}, lv.r, {at:r.at, by:r.by}):r; }
/* 지금 누가 보고 있는 경기(20분 안) — 상대 감독이 도중에 끝내거나, 마감 · 자동 진행이 끼어들지 않게. 대회 전체 마감(e.end)이 지나면 기다리지 않는다 */
function fmTnHot(e, fid, now){ var l=((e||{}).lv||{})[fid]; return l && now-(+l.at||0)<=FM_TF.LV && now<(+e.end||Infinity)?l:null; }
function fmTnBusy(e, fid, me, now){ var l=fmTnHot(e, fid, now); return l && l.by!==me?{err:'상대 감독이 지금 이 경기를 보고 있습니다. 끝나면 결과가 나옵니다'}:null; }
function fmTnGone(e, fid, now){ var l=((e||{}).lv||{})[fid]; return !!(l && now-(+l.at||0)>FM_TF.LV); }

/* ── 진행 중인 대회에 새 규칙 켜기(관리자) — 남은 경기부터, 모든 감독에게 소식 ── */
function fmTnCan(W, me){ return fmAdmin(W)===me && ['N','K'].some(function(k){ var e=fmTnEv(W, k); return e && e.v===2 && e.st==='on' && !(+e.r77>0); }); }
function fmTnAdopt(W, me, now){ if(!fmTnCan(W, me)) return {err:'지금은 켤 수 없습니다'}; var p={}, ps; if(fmEvNow(W) && fmEvNow(W).st==='on') p.ev={r77:1}; if(fmCwNow(W) && fmCwNow(W).st==='on') p.cw={r77:1}; ps=[{coll:'fm_world', id:'main', patch:p}];
  fmLg(W).forEach(function(c){ if(!fmHuman(W, c)) return; var ib={}; ib['mtn77'+W.world.sn]={t:now, k:'season', x:'시즌 뒤 대회의 남은 경기부터 새 규칙이 적용됩니다 — 경기마다 선수의 컨디션 화살표가 달라지고, 능력 차가 결과에 덜 먹힙니다. 경기 전에 화살표를 보고 선발을 고르세요.'}; ps.push({coll:'fm_club', id:c, patch:{inbox:ib}}); }); return {patches:ps}; }

/* ══════════ v0.77.1 이벤트 경기 기록 (시즌 뒤 대회) ══════════
   대회가 끝나면 감독마다 성적을 hist.s시즌.evr[구단]={m:감독, N:[나라, 승, 무, 패, 득, 실, 단계, 'ch'|'ru'|''], K:[…]} 로 남긴다(0.77.2부터 아홉째 칸에 경기마다 [단계, 상대, 득, 실, 승부차기 득, 실])(경기 결과 world.ev · world.cw 는 새 시즌에 비워진다).
   그 전에 끝난 대회는 경기 결과가 남아 있지 않아, 장부에 남은 상금(ev|시즌 · cw|시즌)으로 어디까지 갔는지만 되짚는다. 승부차기는 이긴 쪽을 승으로 센다 */
function fmEvrG(s, op, r, h){ var x=[s, op, h?r.hg:r.ag, h?r.ag:r.hg]; return r.pk?x.concat(h?[r.pk[0], r.pk[1]]:[r.pk[1], r.pk[0]]):x; }
function fmEvrRow(W, k, S, cid){ var id=k==='N'?((S.ev.pk||{})[cid]||''):cid, o=[0,0,0,0,0], P, g8=[], t0=k==='N'?+((S.ev.pt||{})[cid])||0:0; if(!id || !S.tn || !S.tn.stages.some(function(rd){ return rd.some(function(f){ return f.h===id || f.a===id; }); })) return null;
  S.tn.stages.forEach(function(rd){ rd.forEach(function(f){ if(!f.res || (f.h!==id && f.a!==id) || (t0 && (+f.res.at||0)<t0)) return; var h=f.h===id, r=f.res, g=h?r.hg:r.ag,      /* v0.78 도중에 맡은 나라: 맡기 전 경기는 세지 않는다 */ c=h?r.ag:r.hg, d=g-c; if(!d && r.pk) d=(r.pk[0]-r.pk[1])*(h?1:-1); o[d>0?0:(d<0?2:1)]++; o[3]+=g; o[4]+=c; g8.push(fmEvrG(f.s, h?f.a:f.h, r, h)); }); }); P=fmTnPrize(S.tn, id, {}); return [id].concat(o, [P.reach, P.fin, g8.sort(function(a,b){ return a[0]-b[0]; })]); }
function fmEvrHist(W, k, S){ var out={}; fmLg(W).forEach(function(cid){ if(!fmHuman(W, cid)) return; var r=fmEvrRow(W, k, S, cid); if(!r) return; out[cid]={m:W.clubs[cid].mgr.n}; out[cid][k]=r; }); return out; }
/* 상금 → [단계, 'ch'|'ru'|''] (모르면 null). 조별리그를 지나려면 승점 2점은 있어야 한다 — 상금이 우연히 같은 경우를 가른다 */
function fmEvrGuess(k, kind, amt){ var T=k==='K'?FM_CW_PZ2:fmEvPzT(kind), L=k==='K'?['r16','qf','sf']:(kind==='WC'?['r32','r16','qf','sf']:(kind==='CA'?['qf','sf']:['r16','qf','sf'])), NM={r32:'32강', r16:'16강', qf:'8강', sf:'준결승'}, hit=null, w, d, i, a=T.p, near=function(v, out){ for(w=0;w<4;w++) for(d=0;d+w<4;d++) if((out?w<3:w*3+d>=2) && Math.abs(v+w*(T.w||0)+d*(T.d||0)-amt)<.06) return true; return false; };
  for(i=0;i<=L.length;i++){ if(i) a+=T[L[i-1]]; if(near(a, !i)) hit=[i?NM[L[i-1]]:'조별리그', '']; } if(near(a+T.ru)) hit=['결승','ru']; if(near(a+T.ch)) hit=['결승','ch']; return hit; }
/* 0.77.1 전에 끝난 대회 — 서버 백업에서 되살린 경기(hist.s시즌.evp[구단][N|K]={id, r:{경기:[홈, 원정, 골, 골, 승부차기, 승부차기]}}, tools/supabase/lock/kt_fm_recover.sql 이 적는다) */
function fmEvrOld(pv){ var o=[0,0,0,0,0], g=[], k, r=pv.r||{}; for(k in r){ var x=r[k], s=/(\d+)_\d+$/.exec(k); if(!x || !s || (x[0]!==pv.id && x[1]!==pv.id)) continue; var h=x[0]===pv.id, y=fmEvrG(+s[1], h?x[1]:x[0], {hg:+x[2]||0, ag:+x[3]||0, pk:x[4]!=null?[+x[4], +x[5]]:null}, h), d=y[2]-y[3] || (y.length>4?y[4]-y[5]:0); o[d>0?0:(d<0?2:1)]++; o[3]+=y[2]; o[4]+=y[3]; g.push(y); } return {o:o, g:g.sort(function(a,b){ return a[0]-b[0]; })}; }
function fmEvrNeed(k, kind, g){ var L=k==='K'?['16강','8강','준결승','결승']:(kind==='WC'?['32강','16강','8강','준결승','결승']:(kind==='CA'?['8강','준결승','결승']:['16강','8강','준결승','결승'])); return 3+L.indexOf(g[0])+1; }
/* 모든 감독의 대회 기록(최근 먼저) → [{sn, k:'N'|'K', nm:대회 이름, tm:나라 · 구단 이름, cid, m, n, w, d, l, gf, ga, reach, fin, live}] — n 이 null 이면 옛 대회(단계만) */
function fmEvrAll(W){ var h=(W.world&&W.world.hist)||{}, out=[], knm=function(k, kind){ return k==='K'?'클럽 월드컵':((FM_EV_KINDS[kind]||{}).nm||'국가대항전'); }, tnm=function(k, id){ return k==='N'?(FM_NAT[id]||id):((W.clubs[id]||{}).nm||''); };
  var put=function(sn, k, kind, cid, m, r, live){ out.push({sn:sn, k:k, nm:knm(k, kind), tm:tnm(k, r[0]), cid:cid, m:m, n:r[1]+r[2]+r[3], w:r[1], d:r[2], l:r[3], gf:r[4], ga:r[5], reach:r[6], fin:r[7], g:r[8]||[], live:live?1:0}); };
  Object.keys(h).forEach(function(s){ var x=h[s]||{}, sn=+s.slice(1), R=x.evr||{}, kind=(x.ev||{}).k||'WC', cid; for(cid in R) ['N','K'].forEach(function(k){ if(R[cid] && R[cid][k]) put(sn, k, kind, cid, R[cid].m, R[cid][k]); });
    (x.table||[]).forEach(function(c, i){ var m=(x.mgr||[])[i], C=W.clubs[c]; if(!m || !C) return; [['N','ev'],['K','cw']].forEach(function(q){ var amt=+((C.led||{})[q[1]+'|'+sn])||0; if(!amt || !x[q[1]] || (R[c] && R[c][q[0]])) return; var g=fmEvrGuess(q[0], kind, amt), pv=((x.evp||{})[c]||{})[q[0]]; if(!g) return; if(pv){ var z=fmEvrOld(pv); if(z.g.length){ put(sn, q[0], kind, c, m, [pv.id].concat(z.o, [g[0], g[1], z.g]), 0); if(z.g.length<fmEvrNeed(q[0], kind, g)) out[out.length-1].part=1; return; } } out.push({sn:sn, k:q[0], nm:knm(q[0], kind), tm:q[0]==='K'?C.nm:(g[1]==='ch'?tnm('N', x.ev.champ):''), cid:c, m:m, n:null, w:0, d:0, l:0, gf:0, ga:0, reach:g[0], fin:g[1], live:0}); }); }); });
  [['N', fmEvNow(W)], ['K', fmCwNow(W)]].forEach(function(q){ var e=q[1], S; if(!e || e.v!==2) return; S=q[0]==='N'?fmEvSt(W):fmCwSt(W); if(!S || !S.tn) return; fmLg(W).forEach(function(cid){ if(!fmHuman(W, cid) || (((h['s'+e.sn]||{}).evr||{})[cid]||{})[q[0]]) return; var r=fmEvrRow(W, q[0], S, cid); if(r) put(e.sn, q[0], e.k, cid, W.clubs[cid].mgr.n, r, S.tn.open>=0); }); });
  return out.sort(function(a,b){ return b.sn-a.sn || (a.k<b.k?1:(a.k>b.k?-1:0)); }); }

/* ══════════ v0.77.2 감독 명성 — 챔피언스리그 · 슈퍼컵 · 이벤트 경기까지 ══════════
   리그 1위(16구단)가 42점. 챔스 · 이벤트 경기는 어디까지 갔는지로 한 번만 센다 */
var FM_RKP={cup:8, sc:3, cl:{LP:2, PO:3, QF:5, SF:7, F:10, W:15}, ev:{'조별리그':1, '32강':2, '16강':3, '8강':4, '준결승':6, '결승':8, ru:8, ch:12}};
function fmEvrPt(r){ return FM_RKP.ev[r.fin||r.reach]||0; }
function fmClrNm(q){ return q==='W'?'우승':(q==='F'?'준우승':(q==='LP'?'참가':FM_CL_KR[q]||'')); }
/* 끝난 시즌의 경기 결과 → {clr:{구단:[단계, 승, 무, 패]}, sc:슈퍼컵 우승 구단} — 시즌이 넘어갈 때 hist 에 적는다(그 전 시즌은 기기가 지난 결과를 받아 채운다: rkFill) */
function fmClrRes(r){ var O=['LP','PO','QF','SF','F','W'], clr={}, sc='', k; for(k in (r||{})){ var x=r[k]; if(!x) continue; if(k==='S0'){ sc=x.win===0?x.h:x.a; continue; } if(k.charAt(0)!=='E') continue; var st=/^E\d/.test(k)?'LP':({P:'PO',Q:'QF',S:'SF',F:'F'})[k.charAt(1)]; if(!st) continue;
    [[x.h,0],[x.a,1]].forEach(function(z){ var q=clr[z[0]]||(clr[z[0]]=['LP',0,0,0]), my=z[1]?x.ag:x.hg, op=z[1]?x.hg:x.ag, to=st==='F' && x.win===z[1]?'W':st; if(O.indexOf(to)>O.indexOf(q[0])) q[0]=to; q[my>op?1:(my<op?3:2)]++; }); } return {clr:clr, sc:sc}; }
/* 진행 중인 시즌에서 이미 정해진 것 → [{cid, k:'cup'|'sc'|'cl', x, v, w}] */
function fmRkLive(W){ var out=[]; try{ var C=fmCup(W), F=C[C.length-1]||[]; F.forEach(function(f){ if(f && f.win) out.push({cid:f.win, k:'cup', x:'컵 우승', v:FM_RKP.cup}); }); }catch(e){} var s=fmRes(W,'S0'); if(s) out.push({cid:s.win===0?s.h:s.a, k:'sc', x:'슈퍼컵 우승', v:FM_RKP.sc});
  if(fmCLOn(W)){ var L=fmCL(W); L.T.forEach(function(t){ var q='LP'; FM_CL_ST.forEach(function(st){ if(L.ko[st].some(function(x){ return x.hi===t.cid || x.lo===t.cid; })) q=st; }); if(L.champ===t.cid) q='W'; out.push({cid:t.cid, k:'cl', w:q==='W', x:'챔피언스리그 '+(q==='F' && !L.champ?'결승 진출':fmClrNm(q)), v:FM_RKP.cl[q]}); }); } return out; }
(function(){ var _ro=fmRollover; fmRollover=function(W, now){ var q={}, sn=W.world.sn, x=fmClrRes((W.res&&W.res.r)||{}); q['s'+sn]={clr:x.clr, sc:x.sc}; return _ro.apply(this, arguments).concat([{coll:'fm_world', id:'main', patch:{hist:q}}]); }; })();

/* ══════════ v0.77.2 팀을 떠나도 성장한 능력 그대로 ══════════
   전에는 구단을 떠난 선수(방출 · 계약 만료 · 강화 재료 · AI 구단의 정리)가 자유계약이 되면 처음 능력으로 돌아갔다 — 구단끼리 이적할 때는 그대로인데 자유계약만 달랐다.
   이제 떠날 때의 능력 · 강화 · 터진 포텐 · 배운 자리와 특성을 fm_market.fa[선수] 에 남기고, 자유계약 선수의 능력은 그것으로 센다(fmFreeDyn). 새 구단에 들어가면 지운다.
   남기는 곳은 저장 길목 한 곳(FMS.commit · 서버 fmServerTick) — 떠나는 길이 여럿이라 빠뜨리지 않게. 처음과 달라진 것이 없으면 적지 않는다 */
var FM_FA={}, FM_FA_K=['a','agv','en','ev','et','ef','px','bk','ps','tl','tx','pk','car'];
(function(){ var _x=fmXInject; fmXInject=function(W){ FM_FA=(W && W.market && W.market.fa)||{}; return _x.apply(this, arguments); }; })();
function fmFaIs(id, d){ var b=fmBase(id), base=fmNewDyn(id, 0); if(!b || !d || !d.a) return false; return Math.abs(fmCA({a:d.a, pos:b.pos})-fmCA({a:base.a, pos:b.pos}))>=.3 || fmEnOf(d)>0 || (+d.px||0)>b.pa || !!(d.ps && d.ps.length) || !!(d.tl && d.tl.length>(b.tr||[]).length); }
function fmFaPack(W, id, d){ var b=fmBase(id), f={}, x=typeof fmEnD==='function'?fmEnD(d):d; if(!b || !fmFaIs(id, x)) return null; FM_FA_K.forEach(function(k){ if(x[k]!=null) f[k]=JSON.parse(JSON.stringify(x[k])); }); f.s=W.world.sn; if(b.lg) f.lg=1; if(b.hp) f.b=b.ca; return f; }
/* 자유계약 선수의 능력: 남겨 둔 것이 있으면 그것으로. 소속 없이 해를 넘긴 노장은 자유계약 노장과 같은 규칙으로 떨어진다 */
function fmFaDyn(id, now, sn){ var f=FM_FA[id], b, d, s; if(!f || !f.a || !f.a.length) return null; b=fmBase(id); if(!b || !!b.lg!==!!f.lg || (b.hp && f.b!=null && f.b!==b.ca)) return null; d=fmNewDyn(id, now); FM_FA_K.forEach(function(k){ if(f[k]!=null) d[k]=JSON.parse(JSON.stringify(f[k])); });
  for(s=(+f.s||1)+1;s<=(sn||1);s++){ if(!fmAgeUp(s)) continue; var age=fmAge(b, s), r=fmRng('fage|'+id+'|'+s); if(age>=FM_VET) FM_GRP.phys.forEach(function(j){ d.a[j]=Math.max(1, Math.round((d.a[j]-(age-FM_VET+1)*0.22-r()*0.2)*100)/100); }); if(age>=FM_VET_TECH) FM_GRP.tech.forEach(function(j){ d.a[j]=Math.max(1, Math.round((d.a[j]-0.2)*100)/100); }); } return d; }
(function(){ var _f=fmFreeDyn; fmFreeDyn=function(id, now, sn){ return fmFaDyn(id, now, sn)||_f(id, now, sn); }; })();
/* 저장 직전: 이 묶음으로 소속이 없어지는 선수의 능력을 적고, 새 구단에 들어가는 선수의 것은 지운다 */
function fmFaAdd(W, ps){ if(!W || !W.world || !W.world.clubs || !W.clubs) return ps; var fa=(W.market&&W.market.fa)||{}, hp=W.world.hp||{}, gone={}, come={}, skip={}, out={}, n=0, id;
  ps.forEach(function(p){ var q=p&&p.patch, k; if(!q) return; if(p.coll==='fm_world'){ for(k in (q.ret||{})) if(q.ret[k]!=null) skip[k]=1; for(k in (q.hp||{})) if(!q.hp[k]) skip[k]=1; return; } if(p.coll!=='fm_club' || !q.pl) return; var c=W.clubs[p.id]||{}, C=c.pl||{};
    for(k in q.pl){ if(q.pl[k]===null){ if(!c.virt && C[k] && C[k].a && !C[k].loan && /^[prayhl]/.test(k)) gone[k]=C[k]; } else if(q.pl[k] && q.pl[k].a && !C[k]) come[k]=1; } });
  for(id in come) if(fa[id]){ out[id]=null; n++; }
  for(id in gone){ if(come[id]) continue; var f=skip[id] || ((fmBase(id)||{}).hp && !hp[id])?null:fmFaPack(W, id, gone[id]); if(f || fa[id]){ out[id]=f; n++; } }
  return n?ps.concat([{coll:'fm_market', id:'main', patch:{fa:out}}]):ps; }
/* 정리: 다시 소속이 생겼거나 은퇴했거나 처음과 다르지 않은 것은 지운다 */
function fmFaTick(W, now){ var fa=(W.market&&W.market.fa)||{}, o=null, ret=W.world.ret||{}, lgx=W.world.lgx||{}, out={}, n=0; for(var id in fa){ if(!fa[id]) continue; o=o||fmOwner(W); if(o[id] || (ret[id] && !lgx[id]) || !fmFaIs(id, fa[id])){ out[id]=null; n++; } } return n?[{coll:'fm_market', id:'main', patch:{fa:out}}]:[]; }

/* ───────── v0.78 리그 난이도 · 시즌 속도 · 전설 선수(가격 · AI 영입 · 은퇴 뒤) · 장기 목표 · 자료 정리 ─────────
   실제 리그 점검(시즌 2): 감독 구단의 공식 경기 승률 약 95%. 카드 능력 차(선발 평균 91 대 84)보다 「경기에서 실제로 내는 힘」의 차가 훨씬 컸다.
     · 감독 구단 선수는 사기 100 · 경기 감각 99 · 전술 숙련 100%, AI · 가상 구단은 늘 70 · 70 · 80% → 약 4%
     · 전술 지시(압박 · 라인 · 패스 · 전환)로 점유 지표가 18% 더 오른다 → AI 는 늘 보통 값
     · 그래서 선발 평균 능력이 같아도 감독 구단이 87% 이겼다. 「주전 14명 평균 능력 − 5」를 따라오던 AI 보강으로는 닿지 않는다
   HM 결정(0.78): A1 리그 난이도 · A2 시즌 속도 · A5 AI 구단도 전설 영입 · A6 장기 목표 / B7 · B8 · B9 / C10 · C11 · C12
                 + 돌아온 전설의 능력 · 가격을 원래 전설과 같은 기준으로 + 루이스 수아레스 + 은퇴 뒤(감독 · 코치 · 은퇴)
   진행 중인 리그를 흔들지 않게, 경기 · AI 행동을 바꾸는 규칙은 모두 world.b78.sn(이 판을 처음 만난 시즌 + 1, 새 리그는 1)부터다.
   숨은 보정은 없다 — 목표 · 수치는 관리자 설정(보상 설정 › 리그 균형)과 가이드에 그대로 적는다. */

/* ══════════ 0. 시작 시즌 ══════════ */
var FM_B78_ON=false;      /* 지금 읽은 리그가 새 규칙을 쓰는가 (fmMatchNew 는 W 를 받지 않는다) */
function fmB78(W, sn){ var g=W&&W.world&&W.world.b78; return !!(g && +g.sn>0 && (sn==null?+W.world.sn:sn)>=+g.sn); }

/* ══════════ A1. 리그 난이도 ══════════
   경기 전력 = 선발 11명이 경기에서 내는 팀 지표(점유 · 공격 · 수비)의 기하평균 — 능력 · 자리 적응 · 사기 · 경기 감각 · 전술 지시 · 역할 · 케미가 모두 들어간 값.
   컨디션 100 · 부상 · 징계 없음으로 잰다(그날 누가 지쳤는지에 따라 목표가 흔들리지 않게).
   ① AI · 가상 구단 선수의 사기 · 경기 감각 · 전술 숙련을 같은 리그에서 가장 강한 감독 구단의 선발 평균까지 올린다(전에는 늘 70 · 70 · 80% — 그보다 낮아지지는 않는다).
      갓 시작한 감독(사기 70 · 숙련 0%)의 리그는 전과 같고, 사기 100 · 감각 99 · 숙련 100% 인 감독의 리그에서는 AI 도 그렇게 뛴다
   ② AI 구단 시즌 보강 · 가상 구단 기준 전력의 목표 = 같은 리그에서 가장 강한 감독 구단 경기 전력의 bal_t %(기본 97 — 0.79 까지 95). 감독이 없는 리그는 전체에서 가장 강한 감독 구단 기준 × 0.97
      · AI 구단: 주전 강화(선수마다 시즌 4단계 · 구단마다 44단계 · +8 까지, 그래도 목표에 못 미치면 한계 돌파 +12 까지 — v0.80)
      · 가상 구단: 리그마다 기준 능력을 따로(world.vsl) — 한 시즌에 +6(내릴 때는 −3)까지, 최대 95(v0.80 — 전에는 91 이라 목표에 닿지 못했다), 시즌 1의 기준 아래로는 내려가지 않는다
      · AI 구단의 영입: 목표에 못 미치는 동안은 전력 상한 없이, 닿은 뒤에는 예전 상한(가장 강한 감독 구단 주전 14명 평균 − 1.5, 최소 84.5)까지
   ③ bal_k: 리그 · 컵 · 챔스에서 능력 차가 결과에 미치는 정도(기본 100 = 그대로). 낮추면 큰 점수 차가 줄어든다 */
var FM_PAR_F=0, FM_AIB78={PER:4, N:44, AI:.99, OTH:.97}, FM_V78={UP:6, DOWN:3, MAX:95}, FM_VSL=null;
/* r = {mor, sp, fam}: 그 리그의 기준 감독 구단 선발 평균. 선수마다 「자기 값과 기준 가운데 높은 쪽」 */
function fmParOn(S, r){ if(!r) return S; S.on.concat(S.bench||[]).forEach(function(x){ if(!x) return; if(!(x.mor>=r.mor)) x.mor=r.mor; if(x.p && !(x.p.sp>=r.sp)) x.p.sp=r.sp; }); if(!(S.famT>=r.fam)) S.famT=r.fam; S.par=1; return S; }
(function(){ var _s=fmSideOf; fmSideOf=function(W, cid, now){ var S=_s.apply(this, arguments), c=W&&W.clubs&&W.clubs[cid]; if(S && c && c.ai && (FM_PAR_F>0 || fmB78(W))){ var T=fmB78T(W, now); if(T) fmParOn(S, T.r[fmMulti(W)?fmLi(W, cid):0]||T.gr); } return S; }; })();
/* 경기 전력 {e, ca: 선발 평균 능력, mor, sp, fam} */
function fmPwOf(W, cid, now){ var S; try{ S=fmSideOf(W, cid, now, {auto:1, fresh:1}); fmRate(S); }catch(e){ return {e:0, ca:0}; } var R=S.R||{}, xi=S.on.filter(Boolean), s=0, m=0, q=0; xi.forEach(function(x){ s+=x.p.ca; m+=+x.mor||0; q+=x.p.sp!=null?+x.p.sp:100; }); var n=xi.length||1;
  var r2=function(v){ return Math.round((+v||0)*100)/100; };      /* v0.79 a · d · c · g = 공격 · 수비 · 중원 · 골키퍼(승부 예측의 배당 모델이 읽는다) */
  return {e:Math.round(Math.cbrt((R.ctrl||0)*(R.att||0)*(R.def||0))*100)/100, ca:xi.length?s/n:0, mor:Math.round(m/n), sp:Math.round(q/n), fam:S.famT!=null?Math.round(S.famT*100)/100:1, a:r2(R.att), d:r2(R.def), c:r2(R.ctrl), g:r2(R.gk)}; }
function fmPw(W, cid, now){ return fmPwOf(W, cid, now).e; }
/* 감독 구단의 경기 전력은 그 감독의 전술 · 선발(다른 감독에게 가려진 칸)에 달려 있다. 다른 기기는 계산할 수 없으므로
   · club.pw = {e, mor, sp, fam, t, hi, sn}  구단 주인의 기기(와 서버 정산)가 적어 두는 값 — 1% 넘게 달라지거나 하루가 지나면 다시 적는다(fmPwTick).
       hi = 그 시즌(sn)에 적힌 가장 높은 값 — 목표는 이 값으로 잡는다(시즌이 넘어가기 직전에 선발을 약하게 바꿔 두어도 목표가 내려가지 않게)
   · 모든 기기 · 서버는 그 값을 읽는다(fmPwHu). 아직 없으면 누구나 볼 수 있는 것만으로 어림한다(fmPwPub: 선수단 · AI 식 전술 · 자동 선발)
   · 적힌 값이 어림값의 FM_PW_BAND 범위를 벗어나면 그 범위로 자른다(잘못 적힌 값으로 목표가 틀어지지 않게) */
var FM_PW_BAND=[.95, 1.45], FM_PW_KEEP=86400000;
function fmPwPub(W, cid, now){ var c=W.clubs[cid], pls=fmSquad(W, cid, now), S; pls.forEach(function(p){ p.cond=100; p.inj=0; p.sus=0; }); try{ var c0={id:cid, nm:c.nm, col:c.col, ai:true}, t=fmAiTac(W, c0, pls, null, now, false); S=fmSide({cid:cid, name:c.nm, col:c.col, tac:t, players:pls, xi:[], bn:[], auto:true, autoPick:true}); S.famT=.8; fmRate(S); }catch(e){ return {e:0, ca:0, mor:70, sp:70, fam:.8}; }
  var R=S.R||{}, xi=S.on.filter(Boolean), s=0, m=0, q=0, n=xi.length||1; xi.forEach(function(x){ s+=x.p.ca; m+=+x.mor||0; q+=x.p.sp!=null?+x.p.sp:100; }); return {e:Math.round(Math.cbrt((R.ctrl||0)*(R.att||0)*(R.def||0))*100)/100, ca:s/n, mor:Math.round(m/n), sp:Math.round(q/n), fam:.8}; }
function fmPwHu(W, cid, now){ var c=W.clubs[cid], pub=fmPwPub(W, cid, now), p=c&&c.pw; if(!p || !(+p.e>0) || !(pub.e>0)) return pub; return {e:Math.round(fmClamp(Math.max(+p.e, +p.hi||0), pub.e*FM_PW_BAND[0], pub.e*FM_PW_BAND[1])*100)/100, ca:pub.ca, mor:fmClamp(+p.mor||0, 0, 100), sp:fmClamp(+p.sp||0, 0, 100), fam:fmClamp(+p.fam||0, 0, 1), pub:pub.e}; }
/* 내 구단(서버 정산은 감독 구단 모두)의 경기 전력을 적어 둔다 */
function fmPwTick(W, cid, now){ var c=W&&W.clubs&&W.clubs[cid]; if(!c || c.ai || c.virt || c._m || !c.mgr || !c.mgr.n) return []; var x=fmPwOf(W, cid, now), p=c.pw, sn=+W.world.sn||1; if(!(x.e>0)) return []; var same=!!(p && +p.sn===sn), hi=same?Math.max(+p.hi||0, +p.e||0, x.e):x.e;
  if(same && +p.e>0 && Math.abs(x.e-p.e)/p.e<=.01 && Math.abs(x.mor-(+p.mor||0))<=2 && Math.abs(x.sp-(+p.sp||0))<=2 && Math.abs(x.fam-(+p.fam||0))<=.05 && now-(+p.t||0)<FM_PW_KEEP && p.a!=null && p.d!=null && p.c!=null && p.g!=null && Math.abs(x.a-p.a)<=.02*Math.max(1, +p.a) && Math.abs(x.d-p.d)<=.02*Math.max(1, +p.d) && Math.abs(x.c-p.c)<=.02*Math.max(1, +p.c) && Math.abs(x.g-p.g)<=.05*Math.max(1, +p.g)) return [];
  return [{coll:'fm_club', id:cid, patch:{pw:{e:x.e, mor:x.mor, sp:x.sp, fam:x.fam, t:now, hi:hi, sn:sn, a:x.a, d:x.d, c:x.c, g:x.g}}}]; }
/* 리그마다의 목표 경기 전력 → {t:{리그: 목표}, g: 감독 없는 리그의 목표, h:{감독 구단: 경기 전력}, top:{리그: 기준 구단}, r:{리그: 기준 구단의 사기 · 감각 · 숙련}, gr, pct} — 감독이 없거나 꺼 두었으면 null.
   감독 구단의 값은 적어 둔 것(club.pw)을 읽는다 — 다른 감독의 가려진 전술을 계산에 끌어오지 않는다.
   10분 동안 같은 값을 쓴다(경기마다 다시 재지 않는다) */
function fmB78T(W, now){ var w=W&&W.world, pct=typeof FMR!=='undefined'?+FMR.bal_t:97; if(!w || !w.clubs || !(pct>0)) return null; var key=w.sn+'|'+Math.floor((+now||0)/600000)+'|'+pct, C=W._t78; if(C && C.k===key) return C.v;
  var hu=fmLg(W).filter(function(c){ return fmHuman(W, c); }), o={t:{}, g:0, h:{}, top:{}, r:{}, gr:null, pct:pct}, mx={}, G=0, ml=fmMulti(W); if(!hu.length){ W._t78={k:key, v:null}; return null; }
  hu.forEach(function(c){ var x=fmPwHu(W, c, now), e=x.e, li=ml?fmLi(W, c):0, r={mor:x.mor, sp:x.sp, fam:x.fam}; o.h[c]=e; if(!(mx[li]>=e)){ mx[li]=e; o.top[li]=c; o.r[li]=r; } if(e>G){ G=e; o.gr=r; } });
  for(var li in mx) o.t[li]=Math.round(mx[li]*pct)/100; o.g=Math.round(G*pct*FM_AIB78.OTH)/100; W._t78={k:key, v:o}; return o; }
function fmB78Of(T, li){ return T?(T.t[li]!=null?T.t[li]:T.g):0; }
/* AI 구단 시즌 보강(새 방식) — diff.js fmAiBoost 가 부른다. 같은 자료면 늘 같은 결과.
   v0.80 강화 한도: +8 까지로는 목표에 닿지 못하는 리그가 있었다(실제 리그 복사본: 주전 11명이 모두 +8 인데 목표의 97%) → 한계 돌파가 켜져 있으면 +FM_EN_X.AI 까지 */
function fmAiEnTop(){ return (typeof FM_EN_X!=='undefined' && typeof fmEnOn==='function' && fmEnOn())?Math.max(FM_EN_MAX, FM_EN_X.AI):FM_EN_MAX; }
function fmAiBoost78(W, now){ var w=W.world, lg=fmLg(W), hu=lg.filter(function(c){ return fmHuman(W, c); }), T=fmB78T(W, now), out=[], tot=0, nc=0, ml=fmMulti(W);
  if(T) lg.forEach(function(cid){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return; var tg=fmB78Of(T, ml?fmLi(W, cid):0)*FM_AIB78.AI, E0=tg>0?fmPw(W, cid, now):0; if(!(E0>0) || E0>=tg) return;
    var fix=(typeof fmEnFixClub==='function'?fmEnFixClub(W, cid):null)||{}, sq=fmSquad(W, cid, now).filter(function(p){ return !p.d.loan; }).sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }).slice(0,14); if(!sq.length) return;
    var st={}, sum=function(){ var a=sq.map(function(p){ return st[p.id].ca; }).sort(function(x,y){ return y-x; }).slice(0,11); return a.reduce(function(s,v){ return s+v; },0); };
    sq.forEach(function(p){ var a0=(fix[p.id] && fix[p.id].a)||p.d.a; st[p.id]={g:fmEnOf(p.d), a:a0.slice(), up:0, ca:fmCA(Object.assign({}, p, {a:a0}))}; });
    var s0=sum(), pl={}, n=0;
    while(n<FM_AIB78.N && E0*sum()/s0<tg){ var P=sq.filter(function(p){ var s=st[p.id]; return s.g<fmAiEnTop() && s.up<FM_AIB78.PER; }).sort(function(a,b){ return st[a.id].g-st[b.id].g || st[b.id].ca-st[a.id].ca || (a.id<b.id?-1:1); })[0]; if(!P) break;
      var s=st[P.id]; s.a=fmEnUp(s.a, s.g); s.g++; s.up++; s.ca=fmCA(Object.assign({}, P, {a:s.a})); pl[P.id]=Object.assign(pl[P.id]||{}, fix[P.id]||{}, {a:s.a, en:s.g, ef:0, ev:2}); n++; }
    if(n){ out.push({coll:'fm_club', id:cid, patch:{pl:pl}}); tot+=n; nc++; } });
  out.unshift({coll:'fm_world', id:'main', patch:{aib:w.sn}});
  if(tot) hu.forEach(function(cid){ var p={inbox:{}}; p.inbox['maib'+w.sn]={t:now+11, k:'season', x:'시즌 '+w.sn+' AI 구단 보강 — AI 구단 '+nc+'곳이 주전을 강화했습니다(모두 '+tot+'단계). 목표는 같은 리그에서 가장 강한 감독 구단 「경기 전력」의 '+T.pct+'% — 가이드 › 리그 난이도.'}; out.push({coll:'fm_club', id:cid, patch:p}); });
  return out; }
/* 가상 구단의 리그별 기준 능력 */
function fmVslOf(W){ var w=W.world, v=w.vsl&&w.vsl['s'+w.sn]; return Array.isArray(v)?v:null; }
/* 다음 시즌 값 — 시즌 넘김 전의 W 로 계산한다. 리그의 가장 강한 가상 구단이 목표 경기 전력에 닿도록 기준 능력을 옮긴다 */
function fmVslNext(W, now){ if(!fmMulti(W)) return null; var T, cur=fmVslOf(W), base=fmVsOf(W), fl=+(W.world.vs&&W.world.vs.s1)||FM_V_BASE, out; FM_PAR_F++; try{ T=fmB78T(W, now); if(!T) return null;
    out=W.world.lgs.map(function(L, li){ var c0=cur && cur[li]>0?+cur[li]:base, best=null; fmLgAll(W, li).forEach(function(id){ var c=W.clubs[id]; if(!c || !c.virt) return; var x=fmPwOf(W, id, now); if(!best || x.e>best.e) best=x; });
      if(!best || !(best.e>0)) return c0; var lo=Math.min(c0, Math.max(fl, c0-FM_V78.DOWN)), hi=Math.max(lo, Math.min(FM_V78.MAX, c0+FM_V78.UP));      /* 시즌 1의 기준 아래로는 내려가지 않는다 */ return Math.round(fmClamp(c0+(fmB78Of(T, li)/best.e-1)*best.ca, lo, hi)*10)/10; });
  } finally { FM_PAR_F--; } return out; }
(function(){ var _c=fmAiCapStr; fmAiCapStr=function(W, now, cid){ if(!cid || !fmB78(W)) return _c.apply(this, arguments); var tg=fmB78Of(fmB78T(W, now), fmMulti(W)?fmLi(W, cid):0)*FM_AIB78.AI; if(tg>0 && fmPw(W, cid, now)<tg) return 999; return _c.apply(this, arguments); };      /* 목표 경기 전력에 못 미치면 얼마든지 · 닿았으면 예전 상한(가장 강한 감독 구단 주전 14명 평균 − 1.5, 최소 84.5)까지 */
  var _m=fmMatchNew; fmMatchNew=function(o){ var M=_m.apply(this, arguments), k=typeof FMR!=='undefined'?+FMR.bal_k:100; if(M && FM_B78_ON && k>=50 && k<100 && o && (o.kind==='L' || o.kind==='C' || o.kind==='E')){ k/=100; M.kx={pe:FM_K.pe*k, ce:FM_K.ce*k, qe:FM_K.qe*k}; } return M; }; })();
if(typeof FM_RW_G!=='undefined' && typeof FM_RW_D!=='undefined' && !FM_RW_D.bal_t){ FM_RW_U['전력%']=[0,110,1]; FM_RW_U['반영%']=[50,100,5];
  FM_RW_G.forEach(function(g){ if(g[0]!=='bal') return; g[2]='앞서 나간 구단을 따라잡을 수 있게 하는 장치와 리그 난이도 — 모두 가이드에 공개된 값입니다';
    [['bal_t','리그 난이도 — AI · 가상 구단의 목표(가장 강한 감독 구단 경기 전력의 %)','전력%',97,'0.78부터(다음 시즌) · 0.80: 기본 95 → 97. 같은 리그에서 가장 강한 감독 구단의 「경기 전력」(선발 11명이 경기에서 내는 힘 — 능력 · 사기 · 감각 · 전술 효과 포함)에 이 %를 곱한 값까지 AI 구단은 주전 강화로, 가상 구단은 기준 능력으로 따라옵니다. 100이면 가장 강한 AI · 가상 구단이 감독 구단과 같은 힘(실제 리그 복사본: 감독 승률 약 50 ~ 57%), 97이면 약 62 ~ 70%, 95면 약 72%. 0이면 예전 방식(주전 14명 평균 − 5 · 사기와 감각도 예전 값)'],
     ['bal_k','리그 · 컵 · 챔스 — 능력 차가 결과에 미치는 정도','반영%',100,'100이면 지금 그대로. 낮추면 강한 팀이 덜 일방적으로 이깁니다(80이면 큰 점수 차가 눈에 띄게 줄어듭니다). 모든 구단에 똑같이 적용 · 다음 시즌부터']].forEach(function(it){ g[3].push(it); FM_RW_D[it[0]]={k:it[0], g:'bal', n:it[1], u:it[2], def:it[3], note:it[4]||''}; if(typeof FMR!=='undefined') FMR[it[0]]=it[3]; }); }); }

/* ══════════ A2. 시즌 속도 ══════════
   이적시장 창(여름 0~8일 · 겨울 12~15일) · AI 영입(1시간에 한 구단) · AI 강화(주 3번) · 드래프트 명단 공개(시즌 60%)는 「시즌 21일」을 기준으로 한 실제 시각이었다.
   감독들이 한 시즌을 2~3일에 끝내는 리그에서는 여름 창이 닫히기도 전에 시즌이 끝나 겨울 창 · 데드라인 데이가 없고, AI 구단은 영입 · 강화할 틈이 없었다.
   → 지난 시즌에 리그 경기를 다 치르는 데 걸린 날수(world.pc = {sn, d})로 이번 시즌의 하루 길이를 줄인다(world.js fmDm). 21일보다 길어지지는 않고, 1일보다 짧아지지도 않는다.
   경기 마감(코치 자동 진행) · 챔스 마감은 그대로 21일 기준 — 감독을 재촉하지 않는다. */
var FM_PC_MIN=1, FM_AE_N=3;
function fmPcNext(W, now){ var w=W.world, last=0, R=(W.res&&W.res.r)||{}, k; for(k in R){ var x=R[k]; if(x && k.charAt(0)==='L' && (fmHuman(W, x.h) || fmHuman(W, x.a)) && +x.at>last) last=+x.at; } var d=((last>(w.sAt||0)?last:now)-(w.sAt||0))/86400000; return Math.round(fmClamp(d, FM_PC_MIN, +(w.set&&w.set.days)||21)*100)/100; }
/* AI 강화: 시즌마다 FM_AE_N 번(전에는 실제 주마다) */
function fmEnAi78(W, now){ var w=W&&W.world; if(!w || !w.clubs || !fmB78(W) || typeof fmEnAi!=='function') return []; if(!fmLg(W).some(function(c){ return fmHuman(W, c); })) return [];
  var i=fmClamp(Math.floor((now-(w.sAt||0))/(7*fmDm(W))), 0, FM_AE_N-1), key=w.sn*10+i; if((+w.ae||0)>=key) return []; var out=[{coll:'fm_world', id:'main', patch:{ae:key}}];
  fmEnAi(W, 'b'+key, now).forEach(function(q){ out.push({coll:'fm_club', id:q.cid, patch:{pl:q.pl}}); }); return out; }

/* ══════════ 전설 선수 ══════════
   ① 돌아온 전설의 전성기 능력: 「선수 팩 능력 + 31세 뒤 하락분(최대 8)」 추정은 한창때를 한참 지난 선수를 낮게 잡았다(메시 92 · 호날두 88 · 벤제마 88, 수아레스는 83이라 전설이 되지 못했다).
      널리 알려진 선수는 원래 전설 명단(FM_LEG)과 같은 눈금으로 직접 매긴 값을 쓴다(FM_LGX_PK). 표에 없는 선수는 예전 추정 그대로.
   ② AI 구단도 전설을 산다(v20.js): 낼 수 있는 값 = 최소 입찰가 × FM_LEG_AI.x, 예산의 FM_LEG_AI.b 까지
   ③ 은퇴 뒤(v61.js fmRetPatch): 여느 선수는 전성기 능력 86 이상이면 한 번 전설로 돌아온다(그대로). 전설(원래 전설 · 돌아온 전설)이 은퇴하면 다시 나오지 않고
      감독(FM_LGO_P.m %) · 코치(c %) · 은퇴 가운데 하나(리그 시드와 선수로 정해진다). world.lgo[선수] = {f:'m'|'c'|'r', sn, n, pos, ca, cid?: 맡은 구단, out?: 물러난 시즌}
      · 감독: AI 구단의 감독으로 온다(world.aim[구단].p) — 그 시즌에 감독을 내보낸 구단부터, 없으면 순위가 가장 낮은 AI 구단. 자리가 없으면 코치로
      · 코치: 감독이 스태프로 부를 수 있다(club.lc = {pid, l: 라인, at}) — 강화석 FM_LC.es 개 + 경기마다 급여, 같은 라인 선수의 성장 +FM_LC.g % */
var FM_LGX_PK={'리오넬 메시|87':97, '크리스티아누 호날두|85':97, '루이스 수아레스|87':94, '로베르트 레반도프스키|88':94, '마누엘 노이어|86':94, '카림 벤제마|87':93, '네이마르|92':94, '케빈 더 브라위너|91':94, '모하메드 살라|92':94,
  '반 다이크|91':93, '해리 케인|93':93, '쿠르투아|92':93, '알리송|92':92, '오블락|93':92, '토마스 뮐러|89':92, '앙투안 그리즈만|91':92, '은골로 캉테|91':92, '사디오 마네|92':92, '앙헬 디 마리아|88':91, '손흥민|92':91, '카세미루|92':91,
  '다비드 데 헤아|90':91, '테어 슈테겐|92':91, '다니 카르바할|92':91, '다비드 알라바|92':91, '케일러 나바스|86':90, '에데르송|93':90, '에밀리아노 마르티네스|92':90, '조르디 알바|89':90, '카일 워커|90':90, '안토니오 뤼디거|93':90, '일카이 귄도안|90':90,
  '피에르에메리크 오바메양|89':90, '로멜루 루카쿠|93':90, '파울로 디발라|93':90, '리야드 마레즈|91':90, '에딘 제코|86':89, '보이치에흐 슈체스니|90':89, '치로 임모빌레|90':89, '이스코|92':89, '조르지뉴|91':89, '마르첼로 브로조비치|92':89,
  '니콜라스 오타멘디|88':88, '헨리크 미키타리안|89':88, '이반 페리시치|89':88, '이아고 아스파스|87':88, '그라니트 자카|92':88, '코케|92':88, '키어런 트리피어|90':87, '알바로 모라타|92':87, '토마스 파티|93':87, '해리 매과이어|93':86};
var FM_LGX_NOW=['루이스 수아레스|87'], FM_LEG_AI={x:1.15, b:.9}, FM_LGO_P={m:35, c:35}, FM_LGO_K={GK:'prag', CB:'prag', LB:'press', RB:'press', DM:'press', CM:'poss', AM:'poss', LW:'cnt', RW:'cnt', ST:'star'}, FM_LC={es:5, w:.15, g:8};
function fmLgxKey(b){ return b && b.n && b.by>0?b.n+'|'+(b.by%100<10?'0':'')+(b.by%100):''; }
/* 직접 매긴 전성기 능력(없으면 0) — b: 선수 팩의 원래 기본 정보 */
function fmLgxPk(b){ return (b && b.real && !b.lg && FM_LGX_PK[fmLgxKey(b)])||0; }
function fmLgxBase0(id){ return (typeof FM_RET_ST!=='undefined' && FM_RET_ST.lgx[id])||FM_BASE[id]||null; }
/* 은퇴했지만 전설이 되지 못한 선수: [{pid, n, by, pos, ca: 선수 팩 능력, pk: 전성기 능력, ok: 기준(86)을 넘는가}] — 전성기 능력순 */
function fmLgxMiss(W){ var w=W.world, ret=w.ret||{}, lgx=w.lgx||{}, lgo=w.lgo||{}, out=[]; for(var id in ret){ if(!ret[id] || (lgx[id] && lgx[id].ca>0) || lgo[id]) continue; var b=fmLgxBase0(id)||fmRegenBase(id, String(w.seed)); if(!b || !b.real || b.lg) continue;
    var pk=Math.min(FM_LGX_MAX, Math.max(fmLgxPk(b), b.ca+Math.min(FM_LGX_BACK, Math.max(0, (FM_YEAR-b.by)-FM_LGX_FROM)))); out.push({pid:id, n:b.n, by:b.by, pos:b.pos[0], ca:b.ca, pk:pk, ok:pk>=FM_LGX_MIN}); }
  return out.sort(function(a,b){ return b.pk-a.pk || (a.pid<b.pid?-1:1); }); }
/* 관리자: 은퇴한 선수를 전설로 등록 (전성기 능력 86 이상) */
function fmLgxAdd(W, me, pid, now){ if(fmAdmin(W)!==me) return {err:'관리자만 할 수 있습니다'}; var x=fmLgxMiss(W).filter(function(m){ return m.pid===pid; })[0]; if(!x) return {err:'은퇴한 선수 가운데 전설이 아닌 선수만 등록할 수 있습니다'}; if(!x.ok) return {err:'전성기 능력이 '+FM_LGX_MIN+'보다 낮습니다('+x.pk+')'};
  var q={lgx:{}}; q.lgx[pid]={ca:x.pk, sn:W.world.sn}; var ps=[{coll:'fm_world', id:'main', patch:q}]; fmLg(W).forEach(function(c){ if(fmHuman(W, c)) ps.push({coll:'fm_club', id:c, patch:{inbox:fmMsg(now, 'league', '전설 등록 — '+x.n+'(전성기 능력 '+x.pk+')이 전설 선수로 이적시장에 나왔습니다.')}}); }); return {patches:ps, n:x.n, pk:x.pk}; }
/* 형식 변경: 이미 돌아온 전설의 능력을 표의 값으로 올리고(내리지는 않는다), 바로 되살릴 선수(FM_LGX_NOW)를 등록한다 */
function fmLgxMig(W, now){ var w=W&&W.world; if(!w || !w.clubs) return []; var lgx=w.lgx||{}, q={}, n=0, up=[], nw=[], id;
  for(id in lgx){ if(!lgx[id] || !(lgx[id].ca>0)) continue; var pk=fmLgxPk(fmLgxBase0(id)); if(pk>+lgx[id].ca){ q[id]={ca:pk}; n++; up.push(fmLgxBase0(id).n+' '+lgx[id].ca+' → '+pk); } }
  fmLgxMiss(W).forEach(function(x){ if(FM_LGX_NOW.indexOf(fmLgxKey(x))<0 || !x.ok) return; q[x.pid]={ca:x.pk, sn:w.sn}; n++; nw.push(x.n+'('+x.pk+')'); });
  if(!n) return []; var ps=[{coll:'fm_world', id:'main', patch:{lgx:q}}], tx='전설 선수 능력 조정 — 은퇴 뒤 전설로 돌아온 선수의 능력을 원래 전설과 같은 기준으로 맞췄습니다'+(up.length?': '+up.join(', '):'')+(nw.length?'. 새로 전설이 된 선수: '+nw.join(', '):'')+'. 최소 입찰가도 그 능력에 맞게 오릅니다.';
  fmLg(W).forEach(function(c){ if(!fmHuman(W, c)) return; var ib={}; ib['mlgx78']={t:now, k:'league', x:tx}; ps.push({coll:'fm_club', id:c, patch:{inbox:ib}}); }); return ps; }
/* 은퇴하는 전설의 그 뒤: 'm' 감독 · 'c' 코치 · 'r' 은퇴 */
function fmLgoFate(W, pid){ var r=fmHash('lgo|'+W.world.seed+'|'+pid)%100; return r<FM_LGO_P.m?'m':(r<FM_LGO_P.m+FM_LGO_P.c?'c':'r'); }
/* 전설 감독이 있는 구단 {구단: 선수} */
function fmLgoMgr(W){ var A=(W.world&&W.world.aim)||{}, o={}; for(var c in A) if(A[c] && A[c].p && W.clubs[c] && W.clubs[c].ai) o[c]=A[c].p; return o; }
/* 시즌 넘김 패치에: 감독이 될 전설에게 구단을 정해 준다(aim) · 물러난 전설 감독을 적는다 */
function fmLgoAssign(W, ps, now){ var w=W.world, sn=w.sn, wp=null, aimP=null, sack={}, i; for(i=0;i<ps.length;i++){ var p=ps[i]; if(!p || p.coll!=='fm_world' || p.id!=='main' || !p.patch) continue; if(p.patch.sn===sn+1) wp=p; if(p.patch.aim && !aimP) aimP=p; } if(!wp) return;
  var A=w.aim||{}, cur=fmLgoMgr(W), lgo=wp.patch.lgo||{}, nw=Object.keys(lgo).filter(function(k){ return lgo[k] && lgo[k].f==='m'; }).sort(), add={}, lq={}, k;
  if(aimP) for(k in aimP.patch.aim){ sack[k]=1; if(cur[k]){ aimP.patch.aim[k].p=null; lq[cur[k]]={out:sn+1}; delete cur[k]; } }
  if(!nw.length && !Object.keys(lq).length) return;
  var T={}, ais=fmLg(W).filter(function(c){ var x=W.clubs[c]; return x && x.ai && !x.virt && !cur[c]; }); (fmMulti(W)?fmTableRoll(W):fmTable(W)).forEach(function(t, j){ T[t.cid]=(t.rk!=null?t.rk*100:0)+j; });
  ais.sort(function(a,b){ return (sack[b]?1:0)-(sack[a]?1:0) || (T[b]||0)-(T[a]||0) || (a<b?-1:1); });
  var L=[], W2=aimP?Object.assign({}, W, {world:Object.assign({}, w, {aim:Object.assign({}, A, aimP.patch.aim)})}):null, fix=[];
  nw.forEach(function(pid){ var cid=ais.shift(); if(!cid){ lgo[pid].f='c'; return; } var g=(aimP && aimP.patch.aim[cid])?+aimP.patch.aim[cid].g||0:(A[cid]?(+A[cid].g||0)+1:1), m0=(W2 && sack[cid])?fmAim(W2, cid):null; add[cid]={g:g, sn:sn+1, p:pid}; lgo[pid].cid=cid; L.push(lgo[pid].n+' → '+W.clubs[cid].nm+' 감독');
    if(m0) fix.push([m0.n+'('+FM_AIM_K[m0.k].nm+')', lgo[pid].n+'(전설 · '+FM_AIM_K[FM_LGO_K[lgo[pid].pos]||'prag'].nm+')']); });
  if(fix.length) ps.forEach(function(p){ var m=p && p.coll==='fm_club' && p.patch && p.patch.inbox && p.patch.inbox['maim'+sn]; if(m && m.x) fix.forEach(function(f){ m.x=m.x.split(f[0]).join(f[1]); }); });
  if(Object.keys(lq).length) wp.patch.lgo=Object.assign(lgo, lq); if(Object.keys(add).length){ if(aimP) Object.assign(aimP.patch.aim, add); else ps.push({coll:'fm_world', id:'main', patch:{aim:add}}); }
  if(L.length) fmLg(W).forEach(function(c){ if(!fmHuman(W, c)) return; var ib={}; ib['mlgo'+sn]={t:now+13, k:'league', x:'전설의 귀환 — '+L.join(' · ')+'. 선수 시절 자리에 따라 전술 색깔이 정해집니다.'}; ps.push({coll:'fm_club', id:c, patch:{inbox:ib}}); }); }
/* 전설 코치 */
function fmLcLine(pos){ return (typeof FM_MT_L!=='undefined' && FM_MT_L[pos])||'M'; }
function fmLcAt(W, pid){ var best='', t=Infinity; fmLg(W).forEach(function(cid){ var c=W.clubs[cid], l=c && !c.ai && c.lc; if(l && l.pid===pid && (+l.at||0)<t){ t=+l.at||0; best=cid; } }); return best; }
/* 부를 수 있는 전설 코치 [{pid, n, pos, l, ca, sn, at: 지금 있는 구단}] */
function fmLcList(W){ var o=(W.world&&W.world.lgo)||{}, out=[]; for(var id in o){ var x=o[id]; if(!x || x.f!=='c' || !x.n) continue; out.push({pid:id, n:x.n, pos:x.pos||'CM', l:fmLcLine(x.pos||'CM'), ca:+x.ca||0, sn:+x.sn||0, at:fmLcAt(W, id)}); } return out.sort(function(a,b){ return b.ca-a.ca || (a.pid<b.pid?-1:1); }); }
function fmLcOf(W, cid){ var c=W.clubs[cid], l=c&&c.lc; if(!l || !l.pid) return null; return fmLcList(W).filter(function(x){ return x.pid===l.pid && x.at===cid; })[0]||null; }
function fmLcHire(W, me, pid, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'감독만 할 수 있습니다'}; var x=fmLcList(W).filter(function(y){ return y.pid===pid; })[0]; if(!x) return {err:'부를 수 없는 코치입니다'}; if(x.at && x.at!==me) return {err:'이미 '+W.clubs[x.at].nm+'의 코치입니다'}; if(x.at===me) return {err:'이미 우리 코치입니다'};
  var inv=fmInv(c); if(inv.es<FM_LC.es) return {err:'강화석 '+FM_LC.es+'개가 필요합니다(지금 '+inv.es+'개)'}; var q={lc:{pid:pid, l:x.l, at:now}, inv:{es:inv.es-FM_LC.es}};
  q.inbox=fmMsg(now, 'contract', '전설 코치 '+x.n+' 부임 — '+FM_LC_L[x.l]+' 선수의 경기 · 훈련 성장 +'+FM_LC.g+'%. 급여는 공식 경기마다 '+fmMoney(FM_LC.w)+'.'); return {patches:[{coll:'fm_club', id:me, patch:q}], n:x.n}; }
function fmLcFire(W, me){ var c=W.clubs[me]; if(!c || c.ai || !c.lc || !c.lc.pid) return {err:'전설 코치가 없습니다'}; return {patches:[{coll:'fm_club', id:me, patch:{lc:null}}]}; }
var FM_LC_L={G:'골키퍼', D:'수비수', M:'미드필더', A:'공격수'};
(function(){ var _y=fmYgMul; fmYgMul=function(c, p){ var l=c&&c.lc, m=_y.apply(this, arguments); return (l && l.pid && p && p.pos && fmLcLine(p.pos[0])===l.l)?m*(1+FM_LC.g/100):m; };
  var _w=fmStaffWage; fmStaffWage=function(c){ return _w.apply(this, arguments)+((c && c.lc && c.lc.pid)?FM_LC.w:0); }; })();

/* ══════════ A6. 장기 목표 ══════════ 업적 16개(이미 있는 누적 기록으로 센다) · 강화석 쓸 곳 둘(전설 코치 · 새 자리 배우기 앞당기기) */
if(typeof FM_ACH!=='undefined' && !FM_ACH.some(function(a){ return a[0]==='w300'; })){ var _c78=function(k, n){ return function(c){ return fmCnt(c, k)>=n; }; };
  [['w300','300승','공식 경기 300승',_c78('w',300),300,40], ['w500','500승','공식 경기 500승',_c78('w',500),500,60], ['cs50','자물쇠','무실점 경기 50번',_c78('cs',50),120,15], ['cs100','통곡의 벽','무실점 경기 100번',_c78('cs',100),250,30],
   ['lg3','왕조의 시작','리그 우승 3번',_c78('lgw',3),300,45], ['lg5','왕조','리그 우승 5번',_c78('lgw',5),500,60], ['cup3','컵의 제왕','컵 대회 우승 3번',_c78('cupw',3),200,30],
   ['tre','트레블','리그 · 컵 · 챔피언스리그를 모두 우승',function(c){ return fmCnt(c,'lgw')>=1 && fmCnt(c,'cupw')>=1 && fmCnt(c,'clw')>=1; },400,60],
   ['en10','강화 장인','선수 강화 10번 성공',_c78('en',10),60,6], ['en50','강화의 달인','선수 강화 50번 성공',_c78('en',50),200,20], ['tl50','특성 박물관','선수 특성 50개',_c78('tl',50),250,25], ['ld100','래더의 전설','도전 래더 100승',_c78('ldw',100),250,25],
   ['yt10','유스 명가','유스 선수 10명 1군 승격',_c78('promo',10),150,15], ['dr20','드래프트 터줏대감','셔플 드래프트 20번 참가',_c78('drp',20),120,10], ['lv30','감독 레벨 30','감독 레벨 30 달성',function(c){ return fmLevel(c.xp).lv>=30; },0,45],
   ['lc1','전설의 가르침','전설 코치를 스태프로 부름',function(c){ return !!(c.lc && c.lc.pid); },80,8]].forEach(function(a){ FM_ACH.push(a); }); }
/* 새 자리 배우기(v76.js)에 강화석: 한 개에 경기 한 번 뛴 만큼 */
function fmLpStone(W, me, pid, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'감독만 할 수 있습니다'}; var d=c.pl&&c.pl[pid]; if(!d) return {err:'우리 선수가 아닙니다'}; var p=fmPlayer(pid, d, now, W.world.sn), L=fmLpOf(p); if(!L) return {err:'배우는 자리가 없습니다'};
  var inv=fmInv(c); if(inv.es<1) return {err:'강화석이 없습니다'}; var r=fmLpAdd(p, FM_LP.PLAY), q={pl:{}, inv:{es:inv.es-1}}; if(!r) return {err:'지금은 쓸 수 없습니다'}; q.pl[pid]=r.np;
  if(r.done) q.inbox=fmMsg(now, 'contract', p.n+' — '+r.done+' 자리를 익혔습니다(강화석).'); return {patches:[{coll:'fm_club', id:me, patch:q}], done:r.done, k:L.k}; }

/* ══════════ C12. 오래된 시즌 기록은 따로 ══════════
   world.hist 는 시즌마다 2~3KB 씩 는다. 리그 문서는 무엇이든 바뀔 때마다 모든 기기가 다시 받으므로, 끝난 지 FM_ARCH_KEEP 시즌이 넘은 기록은
   fm_world/hist 문서로 옮긴다(fmArchTick — 기기 · 서버의 정리 단계). 읽을 때는 그 문서를 world.hist 에 다시 끼워 넣어(fmArchJoin) 화면 · 규칙은 전과 같이 본다.
   · W.arch  기록 문서. _seed(리그 시드)가 다르면 쓰지 않는다 — 리그를 새로 만든 뒤 남아 있던 옛 기록이 섞이지 않게
   · W._am   {시즌: 1} 리그 문서에도 아직 들어 있는 시즌(옮긴 뒤에 다른 패치가 그 시즌에 무언가를 적었을 때) — 기록 문서에 합친 뒤 리그 문서에서 지운다
   옮기기는 「기록 문서에 적기 + 리그 문서에서 지우기」를 한 묶음으로 저장한다. */
var FM_ARCH_KEEP=2;
function fmArchJoin(W){ var w=W&&W.world; if(!w) return; var A=W.arch, h=w.hist, k; if(A && String(A._seed)!==String(w.seed)) A=null; if(h) for(k in h) if(h[k]==null && !(A && A[k])) delete h[k]; if(!A) return;
  var J=W._aj||(W._aj={}), P=W._am||(W._am={}); h=w.hist=w.hist||{};
  var add=false; for(k in A){ if(!A[k] || !/^s\d+$/.test(k)) continue; if(h[k] && J[k]===A[k]) continue; var base=JSON.parse(JSON.stringify(A[k])); if(J[k]===undefined || !h[k]) P[k]=h[k]?1:0; if(!h[k]) add=true; h[k]=h[k]?fmMerge(base, h[k]):base; J[k]=A[k]; }
  if(add){ var o={}; Object.keys(h).sort(function(x, y){ return (+x.slice(1)||0)-(+y.slice(1)||0); }).forEach(function(z){ o[z]=h[z]; }); w.hist=o; } }      /* 끼워 넣은 뒤에도 시즌 순서대로 */
function fmArchTick(W){ var w=W&&W.world; if(!w || !w.clubs || !w.hist) return []; var sn=+w.sn||1, h=w.hist, A=W.arch||{}, same=String(A._seed)===String(w.seed), P=W._am||{}, q={}, nul={}, n=0, k;
  for(k in h){ var m=/^s(\d+)$/.exec(k); if(!m || !h[k] || +m[1]>sn-1-FM_ARCH_KEEP) continue; var inA=same && A[k]; if(inA && !P[k]) continue; if(!inA || JSON.stringify(A[k])!==JSON.stringify(h[k])) q[k]=JSON.parse(JSON.stringify(h[k])); nul[k]=null; n++; }
  if(!n) return []; if(!same){ for(k in A) if(k!=='_seed' && q[k]===undefined) q[k]=null; q._seed=String(w.seed); }
  var ps=[{coll:'fm_world', id:'main', patch:{hist:nul}}]; if(Object.keys(q).length) ps.unshift({coll:'fm_world', id:'hist', patch:q}); return ps; }
/* 챔스 기록(hist.clr)은 감독 구단 것만 — 감독 명성 · 구단 히스토리가 쓰는 것은 그뿐이다 */
function fmClrSlim(W, clr){ var o={}, k; for(k in (clr||{})) if(clr[k] && fmHuman(W, k)) o[k]=clr[k]; return o; }

/* ══════════ 시즌 넘김 · 읽기 · 새 리그 · 형식 변경 ══════════ */
(function(){ var _r=fmRollover; fmRollover=function(W, now){ var sn=W.world.sn, on=fmB78(W, sn+1), vsl=null, pc=0; if(on){ try{ vsl=fmVslNext(W, now); }catch(e){ vsl=null; if(typeof console!=='undefined') console.error(e); } try{ pc=fmPcNext(W, now); }catch(e1){ pc=0; } }
    var ps=_r.apply(this, arguments); if(!ps || !ps.length) return ps; var wp=null; ps.forEach(function(p){ if(p && p.coll==='fm_world' && p.id==='main' && p.patch && p.patch.sn===sn+1) wp=p; }); if(!wp) return ps;
    if(vsl){ wp.patch.vsl={}; wp.patch.vsl['s'+(sn+1)]=vsl; if(sn>1) wp.patch.vsl['s'+(sn-1)]=null; } if(pc>0) wp.patch.pc={sn:sn+1, d:pc};
    ps.forEach(function(p){ var x=p && p.coll==='fm_world' && p.id==='main' && p.patch && p.patch.hist && p.patch.hist['s'+sn]; if(x && x.clr) x.clr=fmClrSlim(W, x.clr); });
    try{ fmLgoAssign(W, ps, now); }catch(e2){ if(typeof console!=='undefined') console.error(e2); }
    return ps; };
  var _x=fmXInject; fmXInject=function(W){ try{ fmArchJoin(W); FM_B78_ON=fmB78(W); }catch(e){} return _x.apply(this, arguments); };
  var _n=fmNewWorld; fmNewWorld=function(){ var D=_n.apply(this, arguments); if(D && D.world) D.world.b78={sn:1}; return D; }; })();
/* 진행 중이던 리그: 새 규칙은 다음 시즌부터. 지난 시즌 기록의 챔스 성적도 감독 구단 것만 남긴다 */
function fmB78Mig(W, now){ var w=W&&W.world; if(!w || !w.clubs || w.b78) return []; var q={b78:{sn:(+w.sn||1)+1}}, h=w.hist||{}, hq={}, n=0, k, c; for(k in h){ var clr=h[k]&&h[k].clr; if(!clr) continue; for(c in clr) if(clr[c] && !fmHuman(W, c)){ (hq[k]=hq[k]||{clr:{}}).clr[c]=null; n++; } } if(n) q.hist=hq;
  var ps=[{coll:'fm_world', id:'main', patch:q}]; fmLg(W).forEach(function(cid){ if(!fmHuman(W, cid)) return; var ib={}; ib['mb78']={t:now, k:'league', x:'0.78 새 규칙 — 다음 시즌(시즌 '+q.b78.sn+')부터 리그 난이도(AI · 가상 구단이 감독 구단의 경기 전력을 따라옴) · 시즌 속도에 맞춘 이적시장 창 · AI 구단의 전설 영입이 시작됩니다. 이번 시즌은 지금 규칙 그대로입니다. 가이드 › 리그 난이도.'}; ps.push({coll:'fm_club', id:cid, patch:{inbox:ib}}); }); return ps; }
if(typeof FM_MIGS!=='undefined'){ FM_MIGS.push(['b78', '리그 난이도 · 시즌 속도 시작 시즌', '0.78', function(W, now){ return fmB78Mig(W, now); }]); FM_MIGS.push(['lgx78', '돌아온 전설의 능력 기준', '0.78', function(W, now){ return fmLgxMig(W, now); }]); }

/* ───────── v0.79 승부 예측 — 묶음 예측(예측권) · 핸디캡 · 언더오버 · 첫 골 · 첫 도움 ─────────
   지금까지: 다른 감독이 낀 경기의 승 · 무 · 패만, 한 경기씩. 배당은 「능력 높은 14명 평균」의 차로 정해서 감독 구단의 실제 힘(전술 · 사기 · 감각)이 빠져 있었다
            → 실제 리그에서 한 감독이 25번 중 24번 적중(늘 감독 구단 승에 걸면 이득).
   이제:   ① 배당 모델 — 두 팀의 경기 전력(공격 · 수비 · 중원 · 골키퍼)으로 기대 득점을 구하고(엔진 2만 경기로 맞춤), 득점 분포에서 모든 시장의 확률을 한꺼번에 낸다.
              감독 구단은 0.78의 club.pw(자기 기기 · 서버가 올리는 경기 전력)에 공격 · 수비 · 중원 · 골키퍼를 더해 쓴다(비공개 전술은 읽지 않는다) + 이번 시즌 최근 경기의 실제 득실로 보정.
           ② 시장 — W 승무패 · H 핸디캡 승무패(홈 팀에 ±n골) · U 언더오버(x.5) · F 첫 골 팀(홈 · 원정 · 무득점) · S 첫 골 선수 · A 첫 도움 선수. 모두 정규 시간 90분 기준.
           ③ 예측권 — 서로 다른 경기의 예측을 1~FM_TT.LEG개 묶는다. 배당은 곱하고(최대 FMR.tt_mx배), 모두 맞아야 받는다. 무효가 된 경기는 1배로 친다.
           ④ 대상 — 내 경기를 뺀, 감독 구단 또는 실존 AI 구단이 낀 경기(가상 구단끼리는 득점자 기록이 없어 뺀다). FMR.tt_ai=0 이면 다른 감독이 낀 경기만.
           ⑤ 코치가 치르는 경기의 난수 씨앗에 치르는 시각을 넣는다 — 전에는 씨앗이 정해져 있어 AI 경기 결과를 미리 계산해 볼 수 있었다(감독이 직접 치르는 경기는 원래 시각이 들어간다).
   club.tt[id]={t, sn, st: 참가비, od: 묶음 배당, L:[{f: 경기, m: 시장, p: 고른 것, l: 기준(핸디캡 · 언더오버), od, h, a, k}]} · 장부 tts|시즌|id(참가비) · tt|시즌|id(당첨금)
   club.ttL=[최근 결과 FM_TT.KEEP개] · 시즌 통계는 예전 그대로 club.pdS(적중 · 손익 — 예측 순위가 읽는다). 예전에 찍어 둔 한 경기 예측(club.pd)은 예전 방식 그대로 정산한다 */
var FM_TT={LEG:6, SG:4, OPEN:12, MG:.10, MGP:.22, MGS:.06, MGH:.03, OMIN:1.01, OLEG:60, KEEP:20, VTOL:.10, VTOL2:.5, WAIT:20*60000, RND:2, LIST:28, PN:6, HU:{att:1.07, def:1.02, ctrl:1.06, gk:1}, FK:8, FKD:4, FP:{a:.8, d:1.3}, RL:.95, MIX:[.38, .25], FN:16, SK:[36, 8], GMAX:12};
/* 기대 득점 = 엔진의 식을 그대로 따른 값(공 가진 횟수 × 기회가 될 확률 × 기회당 득점 확률 — fmTtLamS)을 모의 경기로 한 번 더 맞춘 것: ln λ = FM_TT_B[0] + FM_TT_B[1]·ln λs. tools/tt/fit.js */
var FM_TT_B=[.018, .778];
var FM_TT_TY={through:[.2448, 2], cross:[.105, 2], dribble:[.13, 2], long:[.042, 2], counter:[.19, 2], corner:[.065, 2], fk:[.058, 2], pen:[.76, .35]}, FM_TT_TW=[1, 1, 1, 1, 1, 1.5, 1, 1];      /* 유형별 기본 득점률 · 질 지수 / 유형 빈도 보정(세컨드 볼 코너 등) */
var FM_TT_MK={W:'승무패', H:'핸디캡', U:'언더오버', F:'첫 골 팀', S:'첫 골', A:'첫 도움'}, FM_TT_PK={H:'홈 승', D:'무승부', A:'원정 승', O:'오버', U:'언더', N:'무득점'};
if(typeof FM_RW_G!=='undefined' && typeof FM_RW_D!=='undefined' && !FM_RW_D.tt_mx){ FM_RW_U['배당']=[2,1000,1]; FM_RW_U['켬']=[0,1,1];
  FM_RW_G.push(['tt','승부 예측','예측권을 살 때',[
    ['tt_mx','묶음 최대 배당','배당',100,'예측을 여러 개 묶어도 배당은 이 값까지. 참가비 최대(관리 › 승부 예측 참가비) × 이 값 = 예측권 한 장의 최대 당첨금'],
    ['tt_ai','AI 구단 경기도 대상','켬',1,'1: 실존 AI 구단이 낀 경기도 예측 대상(내 경기는 언제나 제외). 0: 다른 감독이 낀 경기만']]]);
  FM_RW_G[FM_RW_G.length-1][3].forEach(function(it){ FM_RW_D[it[0]]={k:it[0], g:'tt', n:it[1], u:it[2], def:it[3], note:it[4]||''}; if(typeof FMR!=='undefined') FMR[it[0]]=it[3]; }); }

/* ══ 1. 두 팀의 힘 ══ */
/* 계산해 둔 값(선발 · 전력 · 보정 · 선수 몫): 리그 · 시즌 · 10분 단위로 한 벌. 리그 자료를 새로 읽어도(W 가 바뀌어도) 그대로 쓴다 — 선발을 다시 짜는 데 구단마다 몇 ms 가 든다 */
var FM_TT_C=null;
function fmTtKey(W, now){ return W.world.seed+'|'+(W.world.sn||1)+'|'+Math.floor((+now||0)/600000); }
function fmTtC(W, now){ var k=fmTtKey(W, now), C=FM_TT_C; if(!C || C.k!==k) C=FM_TT_C={k:k, S:{}, R:{}, F:{}, M:{}, Q:{}}; return C; }
/* 공개 정보로 만든 선발 · 전술. AI · 가상 구단은 코치가 실제로 낼 선발, 감독 구단은 선수단으로 추정(비공개인 전술 · 선발은 쓰지 않는다 — 누가 보아도 같은 배당) */
function fmTtSide(W, cid, now){ var C=fmTtC(W, now); if(C.S[cid]!==undefined) return C.S[cid]; var c=W.clubs[cid], S=null;
  try{ if(!c) S=null; else if(c.ai || c.virt) S=fmSideOf(W, cid, now, {auto:1, fresh:1}); else { var pls=fmSquad(W, cid, now); pls.forEach(function(p){ p.cond=100; p.inj=0; p.sus=0; }); var c0={id:cid, nm:c.nm, col:c.col, ai:true}, t=fmAiTac(W, c0, pls, null, now, false); S=fmSide({cid:cid, name:c.nm, col:c.col, tac:t, players:pls, xi:[], bn:[], auto:true, autoPick:true}); S.famT=.8; } if(S) fmRate(S); }catch(e){ S=null; }
  return (C.S[cid]=S); }
/* 경기 전력 네 갈래 {att, def, ctrl, gk, src} — 감독 구단은 club.pw(자기 기기 · 서버가 올린 값), 없으면 공개 추정 × 감독 보정 */
function fmTtR(W, cid, now){ var C=fmTtC(W, now); if(C.R[cid]) return C.R[cid]; var c=W.clubs[cid], S=fmTtSide(W, cid, now), R=S&&S.R, o=null;
  if(c && !c.ai && !c.virt){ var p=c.pw; if(p && +p.a>0 && +p.d>0 && +p.c>0 && +p.g>0) o={att:+p.a, def:+p.d, ctrl:+p.c, gk:+p.g, src:'pw'}; else if(R) o={att:R.att*FM_TT.HU.att, def:R.def*FM_TT.HU.def, ctrl:R.ctrl*FM_TT.HU.ctrl, gk:R.gk*FM_TT.HU.gk, src:'pub'}; }
  else if(R) o={att:R.att, def:R.def, ctrl:R.ctrl, gk:R.gk, src:'ai'};
  return (C.R[cid]=o); }
/* 엔진 그대로: 90분 동안 공을 가지는 횟수 × 내 차례일 확률(중원^pe) × 기회가 될 확률((공격/수비)^ce) × 기회당 득점 확률 q. hv: 1 홈 · 0 원정 · .5 중립 */
function fmTtLamS(A, D, RA, RD, hv, q){ var ta=A.tac||{}, td=D.tac||{}, gkF=function(S, O){ var st=S.tac||{}, ot=O.tac||{}; return st.gk===0?(ot.press===2?0.97:1.03):(st.gk===2?0.985:1); }, tp=function(t){ return t.tempo==null?1:+t.tempo; };
  var poss=90*(1+(FM_K.pos-1)+(tp(ta)+tp(td)-2)*.07), cA=Math.pow(RA.ctrl*gkF(A, D)*(hv===1?1.045:1), FM_K.pe), cD=Math.pow(RD.ctrl*gkF(D, A)*(hv===0?1.045:1), FM_K.pe);
  var pc=FM_K.ch*(hv===1?FM_K.home:(hv===0?FM_K.away:1))*Math.pow((RA.att/5.9)/(RD.def/6.5), FM_K.ce)*(FM_E2?fmE2Pc(FM_E2, A, D, 0):1)*(ta.final===0?0.93:(ta.final===2?1.07:1));
  return poss*cA/(cA+cD)*fmClamp(pc, .05, .5)*q; }
/* at 이 df 를 상대로 넣을 기대 득점(보정 전) */
function fmTtLam0(W, at, df, now, hv){ var A=fmTtSide(W, at, now), D=fmTtSide(W, df, now), RA=fmTtR(W, at, now), RD=fmTtR(W, df, now); if(!A || !D || !RA || !RD) return 0; var C=fmTtC(W, now), k=at+'>'+df, sh=C.Q[k]; if(!sh){ try{ sh=fmTtShare(A, D, RD); }catch(e){ sh={g:{}, a:{}, rho:.6, q:.1}; } C.Q[k]=sh; }
  var ls=fmTtLamS(A, D, RA, RD, hv, sh.q); return ls>0?Math.exp(FM_TT_B[0]+FM_TT_B[1]*Math.log(ls)):0; }
/* 이번 시즌 최근 경기의 실제 득실 ÷ 모델 기대 → {a: 득점 보정, d: 실점 보정, n}. 감독 구단만 — 모델은 쉬고 나온 선발을 코치가 굴릴 때의 힘이라, 연전의 체력 · 로테이션 · 경기 중 지시가 든 실제 경기와 다르다.
   실제 리그의 두 감독은 시즌 내내 모델보다 득점 0.72 ~ 0.79배 · 실점 1.3 ~ 1.7배였다 → 경기가 적을 때는 FM_TT.FP(득점 0.8 · 실점 1.3) 쪽으로 당긴다 */
function fmTtForm(W, cid, now){ var C=fmTtC(W, now); if(C.F[cid]) return C.F[cid]; var c=W.clubs[cid], out={a:1, d:1, n:0}; if(!c || c.ai || c.virt) return (C.F[cid]=out);
  var r=(W.res&&W.res.r)||{}, L=[], me=fmTtR(W, cid, now); if(!me) return (C.F[cid]=out);
  Object.keys(r).forEach(function(fid){ var x=r[fid]; if(!x || fid==='live' || (x.h!==cid && x.a!==cid) || !(+x.at>0)) return; L.push(x); }); L.sort(function(a,b){ return b.at-a.at; }); L=L.slice(0, FM_TT.FN);
  var gf=0, ga=0, ef=0, ea=0; L.forEach(function(x){ var hm=x.h===cid, o=hm?x.a:x.h, f=fmTtLam0(W, cid, o, now, hm?1:0), g=fmTtLam0(W, o, cid, now, hm?0:1); if(!(f>0) || !(g>0)) return; var s=fmTt90(x); gf+=hm?s[0]:s[1]; ga+=hm?s[1]:s[0]; ef+=f; ea+=g; out.n++; });
  out.a=fmClamp((gf+FM_TT.FK*FM_TT.FP.a)/(ef+FM_TT.FK), .5, 1.5); out.d=fmClamp((ga+FM_TT.FKD*FM_TT.FP.d)/(ea+FM_TT.FKD), .5, 2.5); return (C.F[cid]=out); }
/* 기대 득점 [홈, 원정] — 중립 경기는 홈 이점을 반씩 */
function fmTtLam(W, h, a, now, neutral){ var lh=fmTtLam0(W, h, a, now, neutral?.5:1), la=fmTtLam0(W, a, h, now, neutral?.5:0); if(!(lh>0) || !(la>0)) return null; var fh=fmTtForm(W, h, now), fa=fmTtForm(W, a, now);
  var hu=function(c){ var x=W.clubs[c]; return !!(x && !x.ai && !x.virt); }, rl=(hu(h)||hu(a))?1:FM_TT.RL;      /* AI 끼리: 실제 리그의 최근 AI 경기는 모델의 0.90 ~ 0.92배, 한 시즌을 통째로 돌린 모의에서는 0.95 ~ 1.00배 */
  return [fmClamp(lh*fh.a*fa.d*rl, .05, 9), fmClamp(la*fa.a*fh.d*rl, .05, 9)]; }

/* ══ 2. 득점 분포 → 시장별 확률 ══ */
function fmTtPois(l){ var n=FM_TT.GMAX, a=[Math.exp(-l)], i, s=a[0]; for(i=1;i<=n;i++){ a[i]=a[i-1]*l/i; s+=a[i]; } a[n]+=Math.max(0, 1-s); return a; }
function fmTtW0(lh, la, line){ var ph=fmTtPois(lh), pa=fmTtPois(la), o={H:0, D:0, A:0}, i, j, d; line=+line||0; for(i=0;i<ph.length;i++) for(j=0;j<pa.length;j++){ d=i+line-j; o[d>0?'H':(d<0?'A':'D')]+=ph[i]*pa[j]; } return o; }
function fmTtU0(lh, la, line){ var p=fmTtPois(lh+la), u=0, i; for(i=0;i<p.length;i++) if(i<line) u+=p[i]; return {U:u, O:1-u}; }
function fmTtF0(lh, la){ var t=lh+la, n=Math.exp(-t); return {H:(1-n)*lh/t, A:(1-n)*la/t, N:n}; }
/* 경기마다 「열린 경기 · 닫힌 경기」가 있다 — 배당을 낼 때 본 선발 · 상태와 치를 때의 차이(체력 · 부상 · 상대 맞춤 전술)로, 한 시즌을 통째로 돌려 보면 골 수가 포아송보다 조금 더 흩어진다(분산÷평균 1.08 ~ 1.14).
   그래서 두 팀의 기대 득점을 함께 (1 − d) · 1 · (1 + d)배 한 세 경우를 w · 1 − 2w · w 로 섞는다(FM_TT.MIX). 평균은 그대로, 큰 점수 · 무득점 쪽 꼬리만 두꺼워진다 */
function fmTtMix(fn, lh, la, x){ var d=FM_TT.MIX[0], w=FM_TT.MIX[1], A=fn(lh*(1-d), la*(1-d), x), B=fn(lh, la, x), C=fn(lh*(1+d), la*(1+d), x), o={}, k; for(k in B) o[k]=w*A[k]+(1-2*w)*B[k]+w*C[k]; return o; }
function fmTtW(lh, la, line){ return fmTtMix(fmTtW0, lh, la, line); }
function fmTtU(lh, la, line){ return fmTtMix(fmTtU0, lh, la, line); }
function fmTtF(lh, la){ return fmTtMix(fmTtF0, lh, la); }
/* 핸디캡 기준(홈 팀에 주는 골 — 음수면 홈이 안고 간다) 두 개: 균형에 가까운 정수, 그리고 하나 더 */
function fmTtHLines(lh, la){ var d=lh-la, s=d>=0?-1:1, k=Math.max(1, Math.round(Math.abs(d))), a=s*k, b=Math.abs(d)>=.8?s*(k+1):-a; return a===b?[a]:[a, b]; }
function fmTtULines(lh, la){ var t=lh+la, m=fmClamp(Math.round(t-.5)+.5, 1.5, 7.5), b=m+(t>m?1:-1); if(b<1.5) b=m+1; return [m, b].sort(function(x,y){ return x-y; }); }
function fmTtOd(p, mg){ if(!(p>0)) return 0; return fmClamp(Math.floor((1-(mg==null?FM_TT.MG:mg))/p*100)/100, FM_TT.OMIN, FM_TT.OLEG); }

/* ══ 3. 첫 골 · 첫 도움 — 엔진이 슛 · 도움 줄 선수를 고르는 식(fmChance)을 그대로 따른다 ══ */
function fmTtShare(A, D, RD){ var ta=A.tac||{}, td=D.tac||{}, ws=fmChWs(A, D), on=A.on.filter(function(x){ return x && x.pos!=='GK'; }), G={}, AS={}, tot=0, ast=0, w0=0, R0=D.R||{}, gk=(RD&&+RD.gk>0)?+RD.gk:(R0.gk||12), dv=Math.max(4, gk*.55+(R0.dline||10)*.45), dvp=gk*.5+7, ck=ta.ck||'', cd=td.cd||'', tk=A.tk||{}, fin=ta.final===0?1.09:(ta.final===2?.95:1);
  var shw=function(x){ return FM_SHW[x.wk||x.pos]*(1+((x.role&&x.role.sh||1)-1)*FM_ROLE_S); }, asw=function(x){ return 1+((x.role&&x.role.as||1)-1)*FM_ROLE_S; }, sdw=function(x){ return (ta.focus===0 && (x.pos==='LW'||x.pos==='LB'))||(ta.focus===2 && (x.pos==='RW'||x.pos==='RB'))?1.7:1; }, by=function(id){ for(var i=0;i<on.length;i++) if(on[i].id===id) return on[i]; return null; };
  FM_CH_TYPES.forEach(function(ty, ti){ var w=ws[ti], K=FM_TT_TY[ty], set=(ty==='corner'||ty==='fk'||ty==='pen'), sw, aw=null, pa=1, fix=null, fa=null; if(!(w>0)) return; w0+=w; w*=FM_TT_TW[ti]; if(ty==='through' && td.line>=1) w*=1-(.11+(td.line===2?.07:0));      /* 오프사이드로 끝나는 침투 */
    if(ty==='pen'||ty==='fk'){ fix=by(ty==='pen'?tk.pk:tk.fk); sw=function(x){ return Math.pow(ty==='pen'?fmAv(x.p.a,'fin','cmp','set'):fmAv(x.p.a,'set','set','lon'),6); }; pa=0; }
    else if(ty==='corner'){ sw=function(x){ return Math.pow(ck==='near'?fmAv(x.p.a,'hea','otb','acc'):fmAv(x.p.a,'hea','jum','str'),3)*(x.pos==='CB'?(ck==='near'?1:1.4):(x.pos==='ST'?1.3:(ck==='near'?.8:.6))); }; aw=function(x){ return Math.pow(fmAv(x.p.a,'set','cro'),5); }; fa=by(tk.ck); }
    else if(ty==='cross'){ sw=function(x){ return shw(x)*(x.pos==='LW'||x.pos==='RW'?.4:1)*Math.pow(fmAv(x.p.a,'hea','jum','otb'),2); }; aw=function(x){ return ({LW:4,RW:4,LB:3,RB:3,AM:1,CM:1}[x.pos]||.2)*Math.pow(x.p.a[4],2)*asw(x)*sdw(x); }; }
    else { sw=function(x){ return shw(x)*(ty==='dribble'?sdw(x):1)*Math.pow(ty==='long'?fmAv(x.p.a,'lon','tec')*(x.pos==='ST'?.6:1.3):(ty==='dribble'?fmAv(x.p.a,'dri','tec','acc'):x.thr),2); }; aw=function(x){ return (FM_WA[x.wk||x.pos]*x.cre*x.cre+.5)*asw(x); }; if(ty==='dribble') pa=.4; }
    var SW=on.map(function(x){ return fix?(x===fix?1:0):Math.max(0, sw(x)||0); }), ssum=SW.reduce(function(s,v){ return s+v; },0); if(!(ssum>0)) return;
    var AW=aw?on.map(function(x){ return Math.max(0, aw(x)||0); }):null, asum=AW?AW.reduce(function(s,v){ return s+v; },0):0, e2=FM_E2?fmE2Q(FM_E2, A, D, ty):1, cm=(ty==='corner' && (ck||cd))?fmCkMul(ck, cd):1;
    on.forEach(function(x, i){ if(!SW[i]) return; var a=x.p.a, f=x.f||1, S= ty==='through'?f*(a[0]*.6+a[13]*.4):ty==='cross'?f*(a[2]*.5+a[25]*.3+a[0]*.2):ty==='dribble'?f*(a[0]*.5+a[5]*.3+a[13]*.2):ty==='long'?f*(a[1]*.7+a[7]*.3):ty==='counter'?f*(a[0]*.5+a[21]*.3+a[13]*.2):ty==='corner'?(ck==='near'?f*(a[2]*.4+a[14]*.3+a[22]*.3):f*(a[2]*.5+a[25]*.3+a[24]*.2)):ty==='fk'?f*(a[10]*.8+a[1]*.2):f*(a[0]*.5+a[13]*.3+a[10]*.2);
      var q=fmClamp(K[0]*FM_K.xg*(set?1:fin)*Math.pow(S/(ty==='pen'?dvp:dv), ty==='pen'?K[1]:FM_K.qe)*e2*cm, .01, .93), g=w*(SW[i]/ssum)*q; if(!(g>0)) return; G[x.id]=(G[x.id]||0)+g; tot+=g; if(!AW || !pa) return;
      if(fa && fa!==x){ AS[fa.id]=(AS[fa.id]||0)+g*pa; ast+=g*pa; return; } var rest=asum-AW[i]; if(!(rest>0)) return; on.forEach(function(y, j){ if(j===i || !AW[j]) return; var v=g*pa*AW[j]/rest; AS[y.id]=(AS[y.id]||0)+v; }); ast+=g*pa; }); });
  var k, q0=w0>0?tot/w0:.1; if(tot>0){ for(k in G) G[k]/=tot; } if(ast>0){ for(k in AS) AS[k]/=ast; } return {g:G, a:AS, rho:tot>0?ast/tot:.6, q:q0}; }
/* 구단의 선수별 몫 {g:{선수: 팀 득점 중 몫}, a:{…}, rho: 도움이 붙는 골의 비율} — 엔진 식 + 이번 시즌 실제 기록(선발이 비공개인 감독 구단은 기록 쪽을 더 믿는다) */
function fmTtShares(W, cid, op, now){ var C=fmTtC(W, now), key=cid+'>'+op; if(C.M[key]) return C.M[key]; var c=W.clubs[cid], sh={g:{}, a:{}, rho:.6}; if(fmTtLam0(W, cid, op, now, .5)>0 && C.Q[key]) sh=C.Q[key];
  var K=FM_TT.SK[(c && !c.ai && !c.virt)?1:0], pl=(c&&c.pl)||{}, tg=0, ta=0, ids={}, id; for(id in pl){ var st=pl[id]&&pl[id].st; if(pl[id] && !pl[id].lo && st){ tg+=+st.g||0; ta+=+st.as||0; ids[id]=1; } } for(id in sh.g) ids[id]=1; for(id in sh.a) ids[id]=1;
  var o={g:{}, a:{}, rho:sh.rho}; for(id in ids){ var s=(pl[id]&&pl[id].st)||{}; var g=((sh.g[id]||0)*K+(+s.g||0))/(K+tg), a=((sh.a[id]||0)*K+(+s.as||0))/(K+ta); if(g>0) o.g[id]=g; if(a>0) o.a[id]=a; } return (C.M[key]=o); }

/* ══ 4. 경기 목록 · 시장 ══ */
/* 정규 시간(90분) 점수 — 연장전 골은 뺀다 */
function fmTt90(r){ if(!r) return [0,0]; if(!r.et || !Array.isArray(r.sc)) return [+r.hg||0, +r.ag||0]; var s=[0,0]; r.sc.forEach(function(e){ if(e && +e[0]<=90) s[e[1]?1:0]++; }); return s; }
function fmTtLive(W, fid, now){ var lv=(W.res&&W.res.live||{})[fid]; return !!(lv && now-(lv.at||0)<3*3600000); }
/* 예측할 수 있는 경기 [{fid, k, h, a, lab, r, hu, live, neutral}] — 내 경기 제외 · 가상 구단끼리 제외 */
function fmTtList(W, me, now){ var out=[], seen={}, ai=!(typeof FMR!=='undefined' && +FMR.tt_ai===0), hum=function(c){ return c!==me && W.clubs[c] && !W.clubs[c].ai && !W.clubs[c].virt && fmHuman(W, c); }, real=function(c){ return W.clubs[c] && !W.clubs[c].virt && !(typeof fmIsV==='function' && fmIsV(c)); };
  var add=function(f, k, lab, neutral){ if(!f || seen[f.fid] || f.h===me || f.a===me || !W.clubs[f.h] || !W.clubs[f.a] || fmResAny(W, f.fid)) return; var hu=hum(f.h)||hum(f.a); if(!hu && !(ai && (real(f.h)||real(f.a)))) return; seen[f.fid]=1; out.push({fid:f.fid, k:k, h:f.h, a:f.a, lab:lab, r:f.r==null?99:f.r, hu:hu?1:0, live:fmTtLive(W, f.fid, now), neutral:!!neutral}); };
  var fx=fmFixtures(W), maxR=-1, cnt={}, multi=typeof fmMulti==='function' && fmMulti(W); fx.forEach(function(f){ if(fmRes(W, f.fid) && (fmHuman(W,f.h)||fmHuman(W,f.a)) && f.r>maxR) maxR=f.r; });
  fx.forEach(function(f){ if(fmRes(W, f.fid)) return; var hh=hum(f.h)?f.h:(hum(f.a)?f.a:''); if(hh){ cnt[hh]=(cnt[hh]||0)+1; if(cnt[hh]>2) return; } else if(f.r>maxR+FM_TT.RND) return; add(f, 'L', (multi && typeof fmLgNm==='function'?fmLgNm(W, fmLi(W, f.h))+' ':(f.x?'리그 추가 경기':'리그 '))+(f.x?'':(f.r+1)+'R')); });
  fmCup(W).forEach(function(rd){ rd.forEach(function(t){ if(t.bye || t.res || !t.h || !t.a) return; add(t, 'C', '컵'); }); });
  if(fmCLOn(W)){ var CL=fmCL(W), ce={}; CL.all.forEach(function(f){ if(f.res || !f.ready || !f.h || !f.a) return; var hh=hum(f.h)?f.h:(hum(f.a)?f.a:'_'); ce[hh]=(ce[hh]||0)+1; if(ce[hh]>(hh==='_'?6:2)) return; add(f, 'E', '챔스 '+(typeof fmCLName==='function'?fmCLName(f):''), f.st==='F'); }); }
  out.sort(function(a,b){ return (b.hu-a.hu) || (a.r-b.r) || (a.fid<b.fid?-1:1); }); return out.slice(0, FM_TT.LIST); }
/* 한 경기의 시장 {lam, W:{H,D,A}, H:[{l, H, D, A}], U:[{l, O, U}], F:{H,A,N}, S:[{id, n, s, p, od}], A:[…]} — 값은 {p: 확률, od: 배당}. full 이 아니면 승무패만(목록용) */
function fmTtHuX(W, f){ var hu=function(c){ var x=W.clubs[c]; return !!(x && !x.ai && !x.virt); }; return (hu(f.h)||hu(f.a))?FM_TT.MGH:0; }      /* v0.80 감독이 낀 경기: 선발 · 전술이 비공개라 덜 정확하다 → 수수료 +FM_TT.MGH */
function fmTtMk(W, f, now, full){ var L=fmTtLam(W, f.h, f.a, now, f.neutral); if(!L) return null; var lh=L[0], la=L[1], ex=fmTtHuX(W, f), mk=function(P, mg){ var o={}, k; for(k in P) o[k]={p:P[k], od:fmTtOd(P[k], (mg==null?FM_TT.MG:mg)+ex)}; return o; }, M={lam:L, W:mk(fmTtW(lh, la, 0))}; if(!full) return M;
  M.H=fmTtHLines(lh, la).map(function(l){ var o=mk(fmTtW(lh, la, l)); o.l=l; return o; }); M.U=fmTtULines(lh, la).map(function(l){ var o=mk(fmTtU(lh, la, l)); o.l=l; return o; }); M.F=mk(fmTtF(lh, la));
  var F=fmTtF(lh, la), sh=[fmTtShares(W, f.h, f.a, now), fmTtShares(W, f.a, f.h, now)], fa=fmTtMix(function(a, b){ var r0=sh[0].rho*a, r1=sh[1].rho*b, rt=r0+r1, e=rt>0?(1-Math.exp(-rt))/rt:0; return {H:e*r0, A:e*r1}; }, lh, la);
  var pl=function(key, tp){ var out=[]; [0,1].forEach(function(si){ var m=sh[si][key], L2=[], id; for(id in m){ var b=fmBase(id); if(b) L2.push({id:id, n:b.n, s:si, p:m[id]*tp[si]}); } L2.sort(function(x,y){ return y.p-x.p; }); L2.slice(0, FM_TT.PN).forEach(function(x){ x.od=fmTtOd(x.p, FM_TT.MGP+ex); if(x.p>=.004) out.push(x); }); }); return out; };
  M.S=pl('g', [F.H, F.A]); M.A=pl('a', [fa.H, fa.A]); return M; }
/* 고른 것 하나의 지금 확률 · 배당 → {p, od} 또는 null */
function fmTtPrice(W, f, m, p, l, now){ var M=fmTtMk(W, f, now, m!=='W'); if(!M) return null; var x=null, i;
  if(m==='W' || m==='F') x=M[m][p]; else if(m==='H' || m==='U'){ for(i=0;i<M[m].length;i++) if(M[m][i].l===+l) x=M[m][i][p]; } else if(m==='S' || m==='A'){ for(i=0;i<M[m].length;i++) if(M[m][i].id===p) x=M[m][i]; }
  return (x && x.od>0)?{p:x.p, od:x.od}:null; }
/* v0.80 한 경기에서 여러 개를 함께 고를 때 — 따로 곱하지 않고, 같은 득점 분포에서 「모두 함께 일어날 확률」을 센다(「홈 승」과 「오버」처럼 함께 일어나기 쉬운 것을 곱하면 배당이 지나치게 높아진다).
   picks=[{m, p, l}] 시장마다 하나. 점수(i : j)마다: 승무패 · 핸디캡 · 언더오버는 점수로 정해지고, 첫 골 팀은 i ÷ (i + j)(골 순서는 고르게 섞인다), 첫 도움은 골마다 도움이 붙을 확률 ρ 로 차례로 따진다(FA 표).
   → 함께 일어날 확률(0 ~ 1). 서로 어긋나는 조합(「무득점」+ 첫 골 선수)은 0, 값을 낼 수 없으면 null */
function fmTtJoint(W, f, picks, now){ var L=fmTtLam(W, f.h, f.a, now, f.neutral); if(!L || !picks || !picks.length) return null; var by={}, i, j, dup=false; picks.forEach(function(g){ if(!g || !FM_TT_MK[g.m] || by[g.m]) dup=true; else by[g.m]=g; }); if(dup) return null;
  var sh=[fmTtShares(W, f.h, f.a, now), fmTtShares(W, f.a, f.h, now)], side=function(g, key){ if(!g) return null; if(sh[0][key][g.p]>0) return [0, sh[0][key][g.p]]; if(sh[1][key][g.p]>0) return [1, sh[1][key][g.p]]; return [-1, 0]; }, S=side(by.S, 'g'), A=side(by.A, 'a'); if((S && S[0]<0) || (A && A[0]<0)) return null;
  var chk=function(g, set){ return !g || set.indexOf(g.p)>=0; }; if(!chk(by.W, ['H','D','A']) || !chk(by.H, ['H','D','A']) || !chk(by.U, ['O','U']) || !chk(by.F, ['H','A','N']) || (by.H && !(Math.abs(+by.H.l)>=1)) || (by.U && !(+by.U.l>0))) return null;
  var d=FM_TT.MIX[0], w=FM_TT.MIX[1], n=FM_TT.GMAX, rho=[sh[0].rho, sh[1].rho], P=0;
  [[1-d, w], [1, 1-2*w], [1+d, w]].forEach(function(mw){ var ph=fmTtPois(L[0]*mw[0]), pa=fmTtPois(L[1]*mw[0]), FA=[], a, b, t, o, c;
    for(i=0;i<=n;i++){ FA[i]=[]; for(j=0;j<=n;j++){ if(i+j===0){ FA[i][j]=[0,0,1]; continue; } t=i+j; o=[0,0,0]; if(i>0){ a=FA[i-1][j]; c=i/t; o[0]+=c*(rho[0]+(1-rho[0])*a[0]); o[1]+=c*(1-rho[0])*a[1]; o[2]+=c*(1-rho[0])*a[2]; } if(j>0){ b=FA[i][j-1]; c=j/t; o[0]+=c*(1-rho[1])*b[0]; o[1]+=c*(rho[1]+(1-rho[1])*b[1]); o[2]+=c*(1-rho[1])*b[2]; } FA[i][j]=o; } }
    for(i=0;i<=n;i++) for(j=0;j<=n;j++){ var pr=ph[i]*pa[j], dd, q=0; if(!(pr>0)) continue;
      if(by.W){ dd=i-j; if((dd>0?'H':(dd<0?'A':'D'))!==by.W.p) continue; } if(by.H){ dd=i+(+by.H.l)-j; if((dd>0?'H':(dd<0?'A':'D'))!==by.H.p) continue; } if(by.U && ((i+j>+by.U.l)?'O':'U')!==by.U.p) continue;
      if(i+j===0){ if((!by.F || by.F.p==='N') && !S && !A) q=1; }
      else [0,1].forEach(function(fg){ var cnt=fg?j:i; if(!cnt || (by.F && by.F.p!==(fg?'A':'H')) || (S && S[0]!==fg)) return; var rest=fg?FA[i][j-1]:FA[i-1][j], r=rho[fg], v=1; if(A) v=((A[0]===fg?r:0)+(1-r)*rest[A[0]])*A[1]; q+=cnt/(i+j)*(S?S[1]:1)*v; });
      P+=mw[1]*pr*q; } });
  return P; }
/* 한 경기에서 고른 것들의 묶음 배당 {p, od, n} — 하나면 그 시장의 배당 그대로. 여럿이면 (1 − 가장 높은 수수료) × (1 − FM_TT.MGS)^(개수 − 1) ÷ 함께 일어날 확률 */
function fmTtGroup(W, f, picks, now, any){ picks=(picks||[]).filter(Boolean); if(!picks.length) return null; var one=null, i;
  /* 살 때(any 없음): 고른 것이 모두 지금 화면에 나오는 시장(기준선 · 후보 선수)에 있어야 한다. 서버 확인(any): 그사이 기준선 · 후보가 바뀌었어도 값을 낸다 */
  if(!any || picks.length===1) for(i=0;i<picks.length;i++){ one=fmTtPrice(W, f, picks[i].m, picks[i].p, picks[i].l, now); if(!one){ if(!any) return null; break; } }
  if(picks.length===1 && one) return {p:one.p, od:one.od, n:1};
  var P=fmTtJoint(W, f, picks, now); if(P==null) return null; if(!(P>=1e-5)) return {p:P||0, od:0, n:picks.length, no:1}; var mg=0, ex=fmTtHuX(W, f); picks.forEach(function(g){ mg=Math.max(mg, (g.m==='S'||g.m==='A')?FM_TT.MGP:FM_TT.MG); }); var k=(1-mg-ex)*Math.pow(1-FM_TT.MGS, picks.length-1);      /* v0.81 수수료는 고른 것 가운데 가장 높은 하나만 + 하나 늘 때마다 MGS — 0.80 은 고른 것마다 곱해 두 개 75% · 세 개 63% 로 지나치게 낮았다 */
  if(picks.length===1) return {p:P, od:fmClamp(Math.floor(k/P*100)/100, FM_TT.OMIN, FM_TT.OLEG), n:1};
  return {p:P, od:fmClamp(Math.floor(k/P*100)/100, FM_TT.OMIN, picks.length>1?Math.max(FM_TT.OLEG, fmTtMax()):FM_TT.OLEG), n:picks.length}; }
function fmTtMax(){ return (typeof FMR!=='undefined' && +FMR.tt_mx>=2)?+FMR.tt_mx:100; }
function fmTtComb(ods){ var o=1; ods.forEach(function(v){ o*=v; }); return Math.min(fmTtMax(), Math.floor(o*100+1e-6)/100); }      /* v0.80 +1e-6: 5.1 × 100 = 509.99999999999994 → 5.09 가 되던 것(화면의 배당과 산 예측권의 배당이 0.01 달랐다) */
/* 고른 것을 글로: 「핸디캡 홈 −2 · 홈 승」 */
function fmTtLegTx(x){ var sg=function(v){ return (v>0?'+':'−')+Math.abs(v); }; if(x.m==='S' || x.m==='A'){ var b=fmBase(x.p); return FM_TT_MK[x.m]+' · '+(x.n||(b?b.n:'?')); } return FM_TT_MK[x.m]+(x.m==='H'?' 홈 '+sg(+x.l):(x.m==='U'?' '+x.l:''))+' · '+(x.m==='F'?({H:'홈', A:'원정', N:'무득점'})[x.p]:FM_TT_PK[x.p]); }
/* 예측권의 경기 묶음 [{f, h, a, L:[고른 것], od: 그 경기의 배당}] — 한 경기에서 여럿을 골랐으면 x.G[경기] 가 묶음 배당 */
function fmTtGroups(x){ var out=[], by={}; (x.L||[]).forEach(function(g){ var o=by[g.f]; if(!o){ o=by[g.f]={f:g.f, h:g.h, a:g.a, L:[]}; out.push(o); } o.L.push(g); }); out.forEach(function(o){ o.od=(x.G && +x.G[o.f]>0)?+x.G[o.f]:o.L.reduce(function(s, g){ return s*(+g.od||1); }, 1); }); return out; }

/* ══ 5. 사기 · 무르기 ══ */
/* legs=[{f, m, p, l}] · amt(억) — 경기 1~FM_TT.LEG개, 한 경기에서 시장마다 하나씩 FM_TT.SG개까지. 배당은 사는 순간 값으로 고정 */
function fmTtBuy(W, me, legs, amt, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'감독만 할 수 있습니다'}; legs=(legs||[]).filter(Boolean); if(!legs.length) return {err:'예측을 하나 이상 고르세요'};
  var tt=c.tt||{}, open=Object.keys(tt).filter(function(k){ return tt[k]; }).length; if(open>=FM_TT.OPEN) return {err:'결과를 기다리는 예측권이 '+FM_TT.OPEN+'장입니다 — 결과가 나온 뒤에 사세요'};
  var list=fmTtList(W, me, now), by={}, grp={}, ord=[], L=[], ods=[], G={}, i, g, f; list.forEach(function(x){ by[x.fid]=x; });
  for(i=0;i<legs.length;i++){ g=legs[i]; f=by[g.f]; if(!f) return {err:'지금은 예측할 수 없는 경기가 들어 있습니다'}; if(f.live) return {err:'이미 시작된 경기가 들어 있습니다'}; if(!FM_TT_MK[g.m]) return {err:'고를 수 없는 예측입니다'}; if(!grp[g.f]){ grp[g.f]=[]; ord.push(g.f); } if(grp[g.f].some(function(q){ return q.m===g.m; })) return {err:'한 경기에서 같은 종류는 하나만 고를 수 있습니다'}; grp[g.f].push(g); }
  if(ord.length>FM_TT.LEG) return {err:'한 장에 '+FM_TT.LEG+'경기까지 묶을 수 있습니다'};
  for(i=0;i<ord.length;i++){ f=by[ord[i]]; var ps=grp[ord[i]]; if(ps.length>FM_TT.SG) return {err:'한 경기에서는 '+FM_TT.SG+'개까지 고를 수 있습니다'}; var R=fmTtGroup(W, f, ps, now); if(!R) return {err:'고를 수 없는 예측입니다 — 화면을 새로 고친 뒤 다시 골라 주세요'}; if(R.no || !(R.od>0)) return {err:'함께 일어날 수 없는 조합이 들어 있습니다'};
    for(var k=0;k<ps.length;k++){ g=ps[k]; var pr=ps.length>1?fmTtGroup(W, f, [g], now):R; if(!pr || !(pr.od>0)) return {err:'고를 수 없는 예측입니다 — 화면을 새로 고친 뒤 다시 골라 주세요'}; var x={f:g.f, m:g.m, p:g.p, od:pr.od, h:f.h, a:f.a, k:f.k}; if(g.m==='H' || g.m==='U') x.l=+g.l; if(f.neutral) x.nt=1; if(g.m==='S' || g.m==='A'){ var pb=fmBase(g.p); if(pb) x.n=pb.n; }      /* 이름을 적어 둔다 — 가상 구단 선수는 시즌이 바뀌면 사라진다 */ L.push(x); }
    if(ps.length>1) G[f.fid]=R.od; ods.push(R.od); }
  var lim=fmPdLim(W); amt=amt==null?lim.max:fmWonR(amt); if(!(amt>=lim.min-1e-12) || amt>lim.max+1e-12) return {err:'참가비는 '+fmWon(lim.min)+' ~ '+fmWon(lim.max)+'입니다'}; if(fmBudget(c)-fmCommitted(W, me)<amt) return {err:'예산이 부족합니다'};
  var od=fmTtComb(ods), id='t'+Math.floor(now).toString(36), n=0; while(tt[id+(n?'_'+n:'')]!==undefined) n++; id+=n?'_'+n:''; var q={tt:{}, led:{}}, rec={t:now, sn:W.world.sn, st:amt, od:od, L:L}; if(Object.keys(G).length) rec.G=G; q.tt[id]=rec; q.led['tts|'+W.world.sn+'|'+id]=-amt;
  return {patches:[{coll:'fm_club', id:me, patch:q}], id:id, od:od, st:amt, win:fmWonR(amt*od)}; }
/* 무르기: 묶은 경기가 하나도 시작하지 않았을 때만 — 참가비를 그대로 돌려받는다 */
function fmTtCancel(W, me, id, now){ var c=W.clubs[me], x=c&&c.tt&&c.tt[id]; if(!x) return {err:'없는 예측권입니다'}; for(var i=0;i<x.L.length;i++){ if(fmResAny(W, x.L[i].f)) return {err:'이미 끝난 경기가 들어 있습니다'}; if(fmTtLive(W, x.L[i].f, now)) return {err:'이미 시작된 경기가 들어 있습니다'}; }
  var q={tt:{}, led:{}}, lk='tts|'+x.sn+'|'+id; q.tt[id]=null; if(c.led && c.led[lk]!=null) q.led[lk]=null; else if(+x.st>0) q.led['tt|'+W.world.sn+'|'+id]=+x.st; return {patches:[{coll:'fm_club', id:me, patch:q}], back:x.st}; }

/* ══ 6. 서버 확인 · 정산 ══ */
/* 고른 것 하나의 결과: 'W' 적중 · 'L' 빗나감 · 'V' 무효 · null 아직. t0 = 예측권을 산 시각 */
function fmTtLegRes(W, x, sn, t0){ var r=fmResAny(W, x.f); if(!r){ return sn!==W.world.sn?'V':null; } if(r.h!==x.h || r.a!==x.a) return 'V'; if(+t0>0 && +r.at>0 && r.at<t0) return 'V';      /* 결과가 먼저 나온 경기(산 시각보다 이른 결과)는 무효 */ var s=fmTt90(r), hg=s[0], ag=s[1], d, sc=Array.isArray(r.sc)?r.sc.filter(function(e){ return e && +e[0]<=90; }):null;
  if(x.m==='W' || x.m==='H'){ d=hg+(x.m==='H'?+x.l:0)-ag; return (d>0?'H':(d<0?'A':'D'))===x.p?'W':'L'; }
  if(x.m==='U') return ((hg+ag>+x.l)?'O':'U')===x.p?'W':'L';
  if(!sc && hg+ag>0) return 'V';      /* 득점자 기록이 없는 경기(가상 구단끼리)는 첫 골 · 첫 도움을 가릴 수 없다 */
  if(x.m==='F') return (hg+ag===0?'N':(sc[0][1]?'A':'H'))===x.p?'W':'L';
  if(x.m==='S') return (sc && sc.length && sc[0][2]===x.p)?'W':'L';
  if(x.m==='A'){ var as=''; (sc||[]).some(function(e){ if(e[3]){ as=e[3]; return true; } return false; }); return as===x.p?'W':'L'; }
  return 'V'; }
/* 예측권 하나의 지금 상태 {st:[고른 것마다], lost, wait, od: 지금까지 맞은 경기들의 배당 곱, allV, last: 가장 늦은 결과 시각} — 한 경기에서 여럿을 골랐으면 그 경기는 모두 맞아야 묶음 배당, 하나라도 무효면 그 경기는 1배 */
function fmTtState(W, x){ var st=x.L.map(function(g){ return fmTtLegRes(W, g, x.sn, x.t); }), i=0, od=1, lost=false, wait=false, nv=0, last=0, G=fmTtGroups(x);
  G.forEach(function(o){ var s=st.slice(i, i+o.L.length); i+=o.L.length; var r=fmResAny(W, o.f); if(r && +r.at>last) last=+r.at; if(s.indexOf('L')>=0) lost=true; else if(s.indexOf(null)>=0) wait=true; else if(s.indexOf('V')>=0) nv++; else od*=o.od; });
  return {st:st, lost:lost, wait:!lost && wait, od:Math.min(fmTtMax(), Math.floor(od*100+1e-6)/100), allV:!lost && !wait && nv===G.length, last:last}; }
/* 서버 확인(서버 정산만 부른다): 아직 확인하지 않은 예측권의 배당을 서버가 다시 계산해, 적힌 배당이 FM_TT.VTOL(수수료보다 작게 — 그 안에서 부풀려도 기대 수익이 0 을 넘지 않는다) 넘게 높으면 서버 값으로 낮춘다.
   이미 시작했거나 끝난 경기는 그사이 자료가 바뀌어(최근 득실 · 득점 기록 · 징계) 같은 값이 나오지 않으므로 FM_TT.VTOL2 까지 봐준다. 참가비 줄이 장부에 없거나 다르면 바로잡는다.
   배당과 장부는 감독의 기기가 적기 때문에(기기를 조작하면 높은 배당을 적을 수 있다) — 확인을 거친 예측권(v:1)만 당첨금을 받는다. 서버가 멈춰 있으면 결과가 나오고 FM_TT.WAIT 뒤에 기기가 정산한다 */
function fmTtVerify(W, now){ var out=[], lim=fmPdLim(W); fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || !c.tt) return; var q={tt:{}, led:{}}, any=false, note=0;
    Object.keys(c.tt).sort().forEach(function(id){ var x=c.tt[id]; if(!x || x.v || !Array.isArray(x.L)) return; var G={}, ods=[], cut=false, p={v:1}, Lp={}, idx=0;
      fmTtGroups(x).forEach(function(o){ var f={fid:o.f, h:o.h, a:o.a, neutral:!!o.L[0].nt}, R=null; try{ R=fmTtGroup(W, f, o.L.map(function(g){ return {m:g.m, p:g.p, l:g.l}; }), now, true); }catch(e){ R=null; }
        var od=o.od, tol=(fmResAny(W, o.f) || fmTtLive(W, o.f, now))?FM_TT.VTOL2:FM_TT.VTOL; if(R && R.od>0 && od>R.od*(1+tol)){ od=R.od; cut=true; if(o.L.length>1) G[o.f]=od; else Lp[idx]={od:od}; } else if(!(od>=1) || od>Math.max(FM_TT.OLEG, fmTtMax())){ od=FM_TT.OMIN; cut=true; if(o.L.length>1) G[o.f]=od; else Lp[idx]={od:od}; } ods.push(od); idx+=o.L.length; });
      var st=+x.st||0, st1=fmClamp(st, 0, lim.max), lk='tts|'+x.sn+'|'+id, lv=c.led?c.led[lk]:null; if(st1!==st){ p.st=st1; cut=true; } if(x.sn===W.world.sn && (lv==null || Math.abs(+lv+st1)>1e-9) && !(c.led && c.led['tts|~']!=null && lv==null && x.sn<W.world.sn)){ q.led[lk]=-st1; any=true; }
      if(cut){ p.vc=1; p.od=fmTtComb(ods); if(Object.keys(G).length) p.G=G; if(Object.keys(Lp).length){ p.L=x.L.map(function(g, k){ return Lp[k]?Object.assign({}, g, Lp[k]):g; }); } note++; } q.tt[id]=p; any=true; });
    if(!any) return; if(!Object.keys(q.led).length) delete q.led; if(note) q.inbox={mttv:{t:now, k:'league', x:'승부 예측 — 예측권 '+note+'장의 배당 · 참가비를 서버가 다시 계산해 바로잡았습니다'}}; out.push({coll:'fm_club', id:cid, patch:q}); });
  return out; }
function fmTtSettle(W, now){ var out=[], sn=W.world.sn; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || !c.tt) return; var q={tt:{}, led:{}}, S=(c.pdS && c.pdS.sn===sn)?{sn:sn, n:c.pdS.n||0, hit:c.pdS.hit||0, earn:c.pdS.earn||0}:{sn:sn, n:0, hit:0, earn:0}, L=(c.ttL||[]).slice(), any=false, xp=0, nW=0, nL=0, nV=0, got=0, net0=0;
    Object.keys(c.tt).sort().forEach(function(id){ var x=c.tt[id]; if(!x || !Array.isArray(x.L)) return; var T=fmTtState(W, x); if(T.wait) return; var amt=+x.st||0, k=(x.sn||sn);
      if(!T.lost && !T.allV && !x.v && !(T.last>0 && now-T.last>=FM_TT.WAIT)) return;      /* 당첨금은 서버 확인을 거친 뒤에(서버가 멈춰 있으면 결과가 나오고 FM_TT.WAIT 뒤) */
      any=true; q.tt[id]=null; var pay=T.lost?0:(T.allV?amt:fmWonR(amt*T.od)), net=fmWonR(pay-amt);
      if(T.allV){ if(c.led && c.led['tts|'+k+'|'+id]!=null) q.led['tts|'+k+'|'+id]=null; else if(amt>0) q.led['tt|'+sn+'|'+id]=amt;      /* 참가비 줄이 이미 접혔으면 돌려주는 줄을 따로 적는다 */ nV++; return; }
      if(k===sn){ S.n++; S.earn=fmWonR(S.earn+net); if(!T.lost) S.hit++; } if(!T.lost){ q.led['tt|'+k+'|'+id]=pay; xp+=FM_PD_XP; nW++; got=fmWonR(got+pay); } else nL++; net0=fmWonR(net0+net);
      var rec={id:id, t:now, st:amt, od:T.od, pay:pay, ok:T.lost?0:1, L:x.L.map(function(g, i){ var o={f:g.f, m:g.m, p:g.p, l:g.l, od:g.od, h:g.h, a:g.a, r:T.st[i]||''}; if(g.n) o.n=g.n; return o; })}; if(x.G) rec.G=x.G; L.unshift(rec); });
    if(!any) return; if(!Object.keys(q.led).length) delete q.led; q.pdS=S; q.ttL=L.slice(0, FM_TT.KEEP); if(xp) q.xp=(+c.xp||0)+xp;
    /* 소식은 구단마다 한 줄(mtt)만 — 예측권마다 한 줄씩 쌓이면 다른 소식이 밀려난다. 자세한 내용은 승부 예측 › 최근 결과 */
    q.inbox={mtt:{t:now, k:'league', x:'승부 예측 결과 — '+[nW?'적중 '+nW+'장(받은 돈 '+fmWon(got)+')':'', nL?'빗나감 '+nL+'장':'', nV?'무효 '+nV+'장(참가비 환급)':''].filter(Boolean).join(' · ')+((nW||nL)?' · 이번 손익 '+(net0>=0?'+':'−')+fmWon(Math.abs(net0)):'')+' — 도전 › 승부 예측 › 최근 결과'}}; out.push({coll:'fm_club', id:cid, patch:q}); });
  return out; }
/* 예전 정산(한 경기 예측)에 이어서 — 같은 구단 문서를 두 번 고치지 않게 한 묶음으로 합친다 */
(function(){ var _s=fmPdSettle; fmPdSettle=function(W, now){ var A=_s(W, now), by={}; A.forEach(function(p){ if(p.coll==='fm_club') by[p.id]=p; }); var W2=W;
    if(A.length){ W2=Object.assign({}, W); W2.clubs=Object.assign({}, W.clubs); A.forEach(function(p){ if(p.coll==='fm_club' && W.clubs[p.id]) W2.clubs[p.id]=fmMerge(JSON.parse(JSON.stringify(W.clubs[p.id])), JSON.parse(JSON.stringify(p.patch))); }); }
    fmTtSettle(W2, now).forEach(function(p){ var o=by[p.id]; if(!o){ A.push(p); return; } ['tt','led','inbox'].forEach(function(k){ if(p.patch[k]) o.patch[k]=Object.assign({}, o.patch[k]||{}, p.patch[k]); }); o.patch.pdS=p.patch.pdS; o.patch.ttL=p.patch.ttL; if(p.patch.xp!=null) o.patch.xp=p.patch.xp; }); return A; }; })();

/* ───────── v0.80 ─────────
   A. 설정 두 개: en_x(한계 돌파 — 규칙은 v27.js) · ro_h(서버가 새 시즌을 여는 시각)
   B. 서버 시즌 넘김(fmRoTick) — 전에는 시즌이 끝난 뒤 감독 누군가 앱을 열어야 새 시즌이 열렸다. 이제 서버 정산(5분)이 맨 끝에서 넘긴다
      · 시즌이 끝난 것(리그 · 컵 · 챔스 모두)을 처음 본 시각을 적어 두고(world.rdy) ro_h 시간(기본 12)을 기다린다
        — 그사이 감독이 앱을 열면 전처럼 그 기기가 바로 진행한다(마지막 순위표를 볼 틈 + 한밤에 대회 참가국 고르기 · 새 시즌 시계가 혼자 지나가지 않게)
      · 기다린 뒤: 시즌 사이 대회(국가대항전 · 클럽 월드컵)가 있으면 시작하고, 대회가 끝나면 바로 새 시즌을 연다(대회가 이미 시작돼 있으면 기다림 없이 이어 간다)
      · 모든 감독이 FM_RO.IDLE 일 넘게 들어오지 않은 리그는 넘기지 않는다(버려진 리그가 혼자 시즌을 계속 돌지 않게)
      · 넘김 규칙은 기기와 같은 함수(fmEvGate → fmRollover) — 서버는 가려지지 않은 자료로 계산한다
   C. 자리 비운 감독의 구단 문서 정리(fmTidyTick) — 접속하는 감독은 자기 기기가 하루 한 번 하던 일(장부 접기 · 받은편지함 줄이기)을,
      FM_TD.DAYS 일 넘게 들어오지 않은 감독 구단은 서버가 대신 한다. 예산 합계 · 항목별 합계는 그대로.
      빈칸(null)을 실제로 빼는 일은 저장 함수가 한다(kt_fm_080.sql — 설치하지 않으면 빈칸이 남을 뿐 게임은 같다)
   D. 장부 줄의 나이(fmLedAge) · 접기(fmLedFold) — 기기(store.js FMS.fold)와 서버가 같은 규칙을 쓴다 */
var FM_RO={IDLE:30}, FM_TD={DAYS:3, IB:[60, 40], MIN:20};
if(typeof FM_RW_G!=='undefined' && typeof FM_RW_D!=='undefined' && !FM_RW_D.en_x){ FM_RW_U['켬']=FM_RW_U['켬']||[0,1,1]; FM_RW_U['시간']=[0,72,1];
  [['bal', ['en_x','한계 돌파 — +8을 넘는 선수 강화','켬',1,'0.80부터. 1: +8(금) 위로도 강화할 수 있습니다 — 단계마다 +1은 같고, 확률은 낮아지고 수수료는 커집니다(가이드 › 선수 강화). 실패해도 단계가 내려가지 않습니다. 0: +8이 끝(이미 넘은 선수는 그대로)']],
   ['season', ['ro_h','시즌이 끝난 뒤 서버가 새 시즌을 여는 시각','시간',12,'0.80부터. 시즌과 시즌 사이 대회가 모두 끝난 뒤 이 시간이 지나도록 아무도 앱을 열지 않으면 서버가 새 시즌을 엽니다(그 전에 감독이 앱을 열면 전처럼 바로 열립니다). 0이면 서버는 열지 않습니다']]].forEach(function(x){ var it=x[1];
    FM_RW_G.forEach(function(g){ if(g[0]!==x[0]) return; g[3].push(it); FM_RW_D[it[0]]={k:it[0], g:x[0], n:it[1], u:it[2], def:it[3], note:it[4]||''}; if(typeof FMR!=='undefined') FMR[it[0]]=it[3]; }); }); }

/* ══════════ B. 서버 시즌 넘김 ══════════ */
function fmRoWait(){ var h=typeof FMR!=='undefined'?+FMR.ro_h:12; return h>0?h*3600000:0; }
/* 돌려주는 값: 저장할 패치(없으면 []) — 서버 정산의 맨 끝에서만 부른다 */
function fmRoTick(W, now){ var w=W&&W.world, wait=fmRoWait(); if(!w || !w.clubs || !wait) return []; var hu=fmLg(W).filter(function(c){ return fmHuman(W, c); }); if(!hu.length) return [];
  if(!hu.some(function(c){ return fmCpAway(W.clubs[c], now)<=FM_RO.IDLE; })) return [];      /* 모두 떠난 리그 */
  if(!fmSeasonDone(W)) return [];
  var r=w.rdy; if(!r || r.sn!==w.sn || !(+r.t>0)) return [{coll:'fm_world', id:'main', patch:{rdy:{sn:w.sn, t:now}}}];
  var late=now>=+r.t+wait, fresh=typeof fmEvH==='function' && fmEvH(W)>0 && typeof fmEvNow==='function' && !fmEvNow(W); if(fresh && !late) return [];      /* 시즌 사이 대회를 「시작」하는 것도 기다린 뒤에 — 참가국을 고를 시간이 한밤에 혼자 지나가지 않게 */
  var g=typeof fmEvGate==='function'?fmEvGate(W, now):null; if(g && g.patches) return g.patches; if(g && g.wait) return [];      /* 시즌 사이 대회: 시작 · 진행 · 기다림(이미 시작된 대회는 바로 이어 간다) */
  if(!late) return [];
  return fmRollover(W, now); }

/* ══════════ D. 장부 줄의 나이 · 접기 ══════════
   지난 시즌 장부 줄(경기 급여 · 관중 수입 · 승리 수당 · 래더 · 원정 · 상금 …)을 항목별 합계 한 줄('w|~' 같은)로 합친다.
   업적(ach) · 분할금(ins) · 기자회견 벌금(fine) · 트레이드(trd) · 시설(fac) 줄은 다시 쓰일 때 중복을 막는 열쇠라 접지 않는다 */
function fmLedAge(k){ var p=String(k).split('|'), c=p[0], i, d, t;
  if(p[p.length-1]==='~' || c==='ach' || c==='ins' || c==='fine' || c==='trd' || c==='fac') return null;
  if(c==='w'||c==='g'||c==='b'||c==='stf'||c==='dby'||c==='bo'||c==='pjm'||c==='thm') return (p.length>=4 && /^\d+$/.test(p[2]))?{sn:+p[2]}:null;      /* v0.12: 스태프 급여 · 더비 보너스도 경기 줄 · v0.51 계약 보너스(bo) */
  if(c==='pd'||c==='pds'||c==='tt'||c==='tts') return /^\d+$/.test(p[1])?{sn:+p[1]}:null;      /* v0.79.1 승부 예측 참가비 · 당첨금 */
  if(c==='bonus'||c==='agf') return (p.length>=4 && /^\d+$/.test(p[2]))?{sn:+p[2]}:null;      /* v0.51 에이전트 수수료(재계약) */
  if(c==='prize'||c==='goal'||c==='cl'||c==='aw'||c==='scup'||c==='bos'||c==='agt') return /^\d+$/.test(p[1])?{sn:+p[1]}:null;      /* v0.51 시즌 보너스 · 이적 수수료 */
  if(c==='loan' || p[1]==='lo') return /^\d+$/.test(p[p.length-1])?{sn:+p[p.length-1]}:null;
  for(i=1;i<p.length;i++){ if(/^\d{13}$/.test(p[i])) return {t:+p[i]}; d=/^(20\d{2})-?(\d{2})-?(\d{2})(?!\d)/.exec(p[i]); if(d) return {t:Date.UTC(+d[1],+d[2]-1,+d[3])-9*3600000}; }
  if(c==='ld') t=parseInt(p[1],36); else if(c==='sc'||c==='bidx') t=parseInt(p[p.length-1],36); else if((p[1]==='rq'||p[1]==='rc') && p.length>=4) t=parseInt(p[3],36);
  return (t>1.5e12 && t<4e12)?{t:t}:null; }
/* 접을 줄이 있으면 {q: 장부 패치(접힌 줄은 null · 합계 줄은 새 값), n: 접힌 줄 수}, 없으면 null. 새 시즌이 시작되고 이틀이 지난 뒤에만, 지난 시즌(또는 시즌 시작 하루 전보다 오래된) 줄만 */
function fmLedFold(L, ctx){ if(!L || !ctx || !(ctx.sn>0) || !(ctx.now-(ctx.sAt||0)>=2*86400000)) return null; var q={}, add={}, n=0, k, a;
  for(k in L){ if(L[k]==null) continue; a=fmLedAge(k); if(!a) continue; if((a.sn!=null && a.sn<ctx.sn) || (a.t!=null && a.t<ctx.sAt-86400000)){ var g=k.split('|')[0]+'|~'; add[g]=(add[g]||0)+(+L[k]||0); q[k]=null; n++; } }
  if(!n) return null; for(k in add) q[k]=Math.round(((+L[k]||0)+add[k])*1000)/1000; return {q:q, n:n}; }

/* ══════════ C. 자리 비운 감독의 구단 문서 정리 (서버) ══════════ */
function fmTidyTick(W, now){ var w=W&&W.world, out=[]; if(!w || !w.clubs) return out; var cx={sn:w.sn, sAt:+w.sAt||0, now:now};
  fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || fmCpAway(c, now)<FM_TD.DAYS) return; var q={}, n=0, ib=c.inbox||{}, ks=Object.keys(ib).filter(function(k){ return ib[k]; });
    if(ks.length>FM_TD.IB[0]){ ks.sort(function(x, y){ return (+ib[y].t||0)-(+ib[x].t||0) || (x<y?-1:1); }); q.inbox={}; ks.slice(FM_TD.IB[1]).forEach(function(k){ q.inbox[k]=null; n++; }); }
    var F=fmLedFold(c.led, cx); if(F && F.n>=FM_TD.MIN){ q.led=F.q; n+=F.n; }
    if(n) out.push({coll:'fm_club', id:cid, patch:q}); });
  return out; }

/* ══════════ E. 0.79 에서 산 예측권 ══════════
   그때의 배당 규칙(감독 구단 경기의 수수료 · 최근 경기 수)으로 적힌 값이라, 새 규칙으로 다시 계산하면 서버 확인의 허용 폭을 넘을 수 있다 → 0.80 으로 올라온 순간 한 번, 확인 없이 통과시킨다(형식 변경 등록부) */
function fmTtMig80(W){ var out=[]; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || !c.tt) return; var q={}, n=0; Object.keys(c.tt).forEach(function(id){ var x=c.tt[id]; if(x && !x.v && Array.isArray(x.L)){ q[id]={v:1}; n++; } }); if(n) out.push({coll:'fm_club', id:cid, patch:{tt:q}}); }); return out; }
if(typeof FM_MIGS!=='undefined' && !FM_MIGS.some(function(x){ return x[0]==='tt80'; })) FM_MIGS.push(['tt80', '예측권 서버 확인 시작', '0.80', function(W){ return fmTtMig80(W); }]);

/* ───────── v0.81 ─────────
   A. 기존 시설(경기장 · 훈련장 · 유스 아카데미 · 의료 센터)에도 공사 시간 — 구단 프로젝트(v0.68)와 같은 방식
   B. 강화 「행운」 — 작은 확률로 성공이면 두 단계, 실패면 단계 유지
   C. 후계 유망주 — 떠난 선수(은퇴 · 전설의 감독 · 코치 전환)마다 같은 자리 · 그 선수의 전성기에 맞춘 유망주가 들어온다 */

/* ══════════ A. 기존 시설의 공사 시간 ══════════
   club.fb = {k, lv, t: 시작, end: 완공}. 한 번에 하나(구단 프로젝트 공사와는 따로 센다). 돈은 시작할 때 낸다.
   완공 시각이 지난 뒤 「정리」될 때 단계가 오른다 — 정리는 서버 정산(5분) · 감독이 앱을 열 때 · 다음 공사를 시작할 때.
   (fmFac 은 시각을 받지 않고 여러 곳에서 불려, 프로젝트처럼 「정리 전에도 효과」를 내려면 모든 호출을 고쳐야 한다 — 정리를 자주 하는 쪽을 골랐다)
   AI 구단은 전처럼 하루에 한 단계씩 바로 올린다(v61.js) — 시각 없이 fmUpgrade 를 부르면 예전 방식 그대로다. */
var FM_FB_H=[0,0,2,4,6,8,12,16,24,36,48];      /* 올릴 단계 → 공사 시간(시간): 2단계 2시간 … 10단계 48시간(구단 프로젝트 3단계와 같다) */
function fmFbNow(c, now){ var b=c&&c.fb; return (b && b.k && FM_FAC[b.k] && +b.end>now)?b:null; }      /* 아직 공사 중 */
function fmFbEnd(c, now){ var b=c&&c.fb; return (b && b.k && FM_FAC[b.k] && +b.end<=now)?b:null; }      /* 끝났지만 아직 정리 전 */
/* 끝난 공사를 정리하는 조각 {fac, fb:null, led, inbox} — 없으면 null */
function fmFbDone(c, now){ var b=fmFbEnd(c, now); if(!b) return null; var lv=Math.max(fmFac(c, b.k), Math.min(FM_FAC_MAX, +b.lv||0)), q={fac:{}, fb:null, inbox:{}, led:{}}; q.fac[b.k]=lv; q.led['fac|'+b.k+'|'+lv]=-FM_FAC_COST[lv];      /* 시작할 때 낸 장부 줄을 같은 값으로 다시 싣는다(바뀌는 것은 없다) — 저장 점검(kt_fm_chk)이 「돈을 내지 않고 단계가 올랐다」고 보지 않게, 그리고 그 줄이 없으면(돈을 안 냈으면) 여기서 낸다 */ q.inbox['mfb'+b.k+lv]={t:+b.end, k:'notice', go:'pj', x:'완공 — '+FM_FAC[b.k][0]+' '+lv+'단계. '+fmFacNow(b.k, lv)}; return q; }
function fmFacEff(c, k, now){ var e=fmFbEnd(c, now), lv=fmFac(c, k); return (e && e.k===k)?Math.max(lv, Math.min(FM_FAC_MAX, +e.lv||0)):lv; }      /* 끝났지만 아직 정리되지 않은 공사까지 넣은 단계(화면 표시용) */
function fmFbTick(W, now, only){ var out=[]; if(!W || !W.world || !W.world.clubs) return out; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || !c.fb || (only && cid!==only)) return; var q=fmFbDone(c, now); if(q) out.push({coll:'fm_club', id:cid, patch:q}); }); return out; }
(function(){ var _u=fmUpgrade; fmUpgrade=function(W, me, k, now){ if(now==null) return _u.apply(this, arguments);
    var c=W.clubs[me]; if(!c || c.ai || !FM_FAC[k]) return {err:'올릴 수 없습니다'}; var b=fmFbNow(c, now); if(b) return {err:FM_FAC[b.k][0]+' 공사가 끝난 뒤에 올릴 수 있습니다', busy:1};
    var done=fmFbDone(c, now), lv=fmFac(c, k); if(done && done.fac[k]>lv) lv=done.fac[k]; if(lv>=FM_FAC_MAX) return {err:'이미 최고 단계입니다'};
    var cost=FM_FAC_COST[lv+1], h=FM_FB_H[lv+1]; if(fmBudget(c)-fmCommitted(W, me)<cost) return {err:'예산이 부족합니다 ('+fmMoney(cost)+' 필요)', cost:cost, lv:lv+1, h:h};
    var p=done||{}; p.fb={k:k, lv:lv+1, t:now, end:now+h*3600000}; p.led=p.led||{}; p.led['fac|'+k+'|'+(lv+1)]=-cost; return {patches:[{coll:'fm_club', id:me, patch:p}], lv:lv+1, cost:cost, h:h}; }; })();

/* ══════════ B. 설정: 강화 행운(규칙은 v27.js) ══════════ */
if(typeof FM_RW_G!=='undefined' && typeof FM_RW_D!=='undefined' && !FM_RW_D.en_lk){ if(!FM_RW_U['%']) FM_RW_U['%']=[0,50,1];
  [['bal', ['en_lk','강화 행운 — 두 단계 성공 · 실패해도 단계 유지','%',FM_EN_LK,'0.81부터. 선수 강화를 한 번 할 때마다 이 확률로 행운이 붙습니다 — 성공이면 두 단계를 한 번에 오르고, 실패면 단계가 내려가지 않습니다(성공 확률과는 따로 굴립니다). 0이면 끕니다. AI 구단의 강화에는 없습니다']]].forEach(function(x){ var it=x[1];
    FM_RW_G.forEach(function(g){ if(g[0]!==x[0]) return; g[3].push(it); FM_RW_D[it[0]]={k:it[0], g:x[0], n:it[1], u:it[2], def:it[3], note:it[4]||''}; if(typeof FMR!=='undefined') FMR[it[0]]=it[3]; }); }); }

/* ══════════ C. 후계 유망주 ══════════
   0.61 부터 은퇴한 수만큼 자유계약 유망주가 더 나온다(world.yx[시즌]=수, 선수 y시즌_24 …). 수는 맞지만 그 유망주는 누가 은퇴했든 똑같은 기준(잠재력 66 안팎 · 아무 포지션)이라
   별이 은퇴해도 그 자리를 채울 만한 선수가 들어오지 않았고, 아무도 데려가지 않아 자유계약에 쌓이기만 했다(30시즌 모의: 1,500명).
   0.81: 시즌을 넘길 때 은퇴한 선수의 「포지션 + 전성기 능력」을 world.ys[시즌] 에 적어 두고(예: "ST88,CB79"), 그 시즌의 추가 유망주를 그 순서대로 「후계 유망주」로 만든다.
     · 포지션: 은퇴한 선수의 주 포지션
     · 잠재력: 전성기 능력 − 4 ~ 10 (60 ~ 88). 예전 기준으로 뽑은 잠재력이 더 높으면 그 값
     · 나이 16 ~ 19세 · 이름 · 국적: 예전과 같다(같은 선수 번호 → 같은 사람)
   ys 가 없는 시즌(0.81 전에 넘긴 시즌)의 유망주는 그대로다 — 이미 데려온 선수는 바뀌지 않는다.
   선수 기본 정보는 번호와 리그 시드만으로 만들어지므로(fmRegenBase), 리그 문서를 읽을 때 그 번호들만 덮어쓴다(전설로 돌아온 선수와 같은 방식 — v61.js fmRetInject). */
var FM_YS={LO:4, SP:6, MIN:60, MAX:88}, FM_YS_ST={key:'', ids:[]};
function fmYsSpec(R){ return ((R && R.list)||[]).map(function(x){ return (FM_POS.indexOf(x.pos)>=0?x.pos:'CM')+(Math.round(x.leg?x.ca:x.pk)||0); }).join(','); }
function fmYsParse(s){ return String(s||'').split(',').map(function(v){ var m=/^([A-Z]{2})(\d{1,3})$/.exec(v); return m && FM_POS.indexOf(m[1])>=0?{pos:m[1], pk:+m[2]}:null; }); }
function fmYsBase(id, seed, sp){ var g=fmRegenBase(id, String(seed)); if(!g || !sp || !(sp.pk>0)) return g; var m=/^y(\d+)_/.exec(id), sn=m?+m[1]:1, r=fmRng('ys|'+seed+'|'+id), age=FM_YEAR+fmAgeYr(sn)-g.by,
    pa=Math.max(g.pa, Math.round(fmClamp(sp.pk-FM_YS.LO-r()*FM_YS.SP, FM_YS.MIN, FM_YS.MAX))), ca=Math.round(fmClamp(pa-14-r()*12+(age-16)*2, 42, 72)), gk=sp.pos==='GK', t=r();
  return Object.assign({}, g, {pos:[sp.pos], pa:pa, ca:Math.min(ca, pa), tr:t<.6?[r.pick(gk?['ref','han','one','kic']:['spd','fin','pas','dri','def','aer','str','sta','cre'])]:[], heir:1}); }
function fmYsReset(){ FM_YS_ST.ids.forEach(function(id){ delete FM_BASE[id]; }); FM_YS_ST={key:'', ids:[]}; }
function fmYsInject(W){ var w=W&&W.world, ys=(w&&w.ys)||null, ks=ys?Object.keys(ys).filter(function(s){ return typeof ys[s]==='string' && ys[s]; }).sort():[]; if(!ks.length){ if(FM_YS_ST.key) fmYsReset(); return; }
  var key=String(w.seed)+'|'+ks.map(function(s){ return s+':'+ys[s].length; }).join(','); if(FM_YS_ST.key===key) return; fmYsReset();
  ks.forEach(function(s){ fmYsParse(ys[s]).forEach(function(sp, i){ if(!sp || i>=200) return; var id='y'+s+'_'+(FM_YOUTH+i), b=fmYsBase(id, w.seed, sp); if(b){ FM_BASE[id]=b; FM_YS_ST.ids.push(id); } }); }); FM_YS_ST.key=key; }
function fmIsHeir(id){ var b=id && /^y/.test(String(id)) && fmBase(id); return !!(b && b.heir); }
(function(){ var _lp=fmLoadPack; fmLoadPack=function(){ var r=_lp.apply(this, arguments); FM_YS_ST={key:'', ids:[]}; return r; };
  var _xi=fmXInject; fmXInject=function(W){ try{ fmYsInject(W); }catch(e){} return _xi.apply(this, arguments); };
  var _nw=fmNewWorld; fmNewWorld=function(){ fmYsReset(); return _nw.apply(this, arguments); }; })();

/* ───────── v0.82 ─────────
   A. AI 구단 재정: 네 시설 모두 투자 · 시즌 끝 예산 한도        B. AI 구단의 후계 유망주 육성
   C. 안 팔리는 자유계약 유망주 정리(수는 그대로)               D. 감독 레벨 25 ~ 50 보상 · 새 업적
   E. 승부 예측 기록(최고 배당 · 큰 적중 소식)                   F. 스폰서 계약
   G. 입장권 가격                                               H. 경기 날씨 */

/* ══════════ A. AI 구단 재정 ══════════
   0.61 부터 AI 구단은 번 돈을 경기장 · 훈련장에만 썼다. 30시즌 모의에서 AI 예산이 구단마다 3,000억 ~ 1조까지 쌓였다(쓸 곳이 없다).
   0.82: ① 유스 아카데미 · 의료 센터도 올린다(감독과 같은 비용). ② 시즌이 끝날 때 FM_AIX.CAP 을 넘는 예산은 구단 운영에 다시 들어간 것으로 치고 덜어 낸다(장부 aix|시즌).
   AI 구단이 선수 한 명에 낼 수 있는 돈은 예산의 60% 라, 한도는 「감독이 경매에서 절대 못 이기는 AI」가 생기지 않게도 한다. */
var FM_AIX={CAP:1500};
if(typeof FM_AIF_FAC!=='undefined' && FM_AIF_FAC.indexOf('yt')<0){ FM_AIF_FAC.push('yt'); FM_AIF_FAC.push('md'); }
function fmAixCut(W, now){ var out=[], sn=W.world.sn; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return; var b=fmR1(fmAiBud(W, cid, now)-fmCommitted(W, cid)), ex=fmR1(b-FM_AIX.CAP); if(ex>0){ var q={led:{}}; q.led['aix|'+sn]=-ex; out.push({coll:'fm_club', id:cid, patch:q}); } }); return out; }

/* ══════════ B. AI 구단의 후계 유망주 ══════════
   AI 구단은 「지금 능력」으로만 영입을 판단해 후계 유망주(v81.js)를 한 명도 데려가지 않았다(14시즌 모의).
   0.82: 구단마다 FM_AIP.N 명까지, 잠재력이 구단 주전 평균 − FM_AIP.GAP 이상인 21세 이하 후계 유망주를 「키울 선수」로 원한다. 값 · 입찰은 다른 선수와 같은 길을 탄다. */
var FM_AIP={N:2, AGE:21, PA:76, GAP:10};
function fmAipIs(p){ return !!(p && p.age<=FM_AIP.AGE+2 && fmIsHeir(p.id) && p.pa-p.ca>=6); }
(function(){ var _n=fmAiNeed; fmAiNeed=function(W, cid, p, now, sq){ var r=_n.apply(this, arguments); if(r || !p || p.age>FM_AIP.AGE || p.pa<FM_AIP.PA || !fmIsHeir(p.id)) return r; var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return r;
    sq=sq||fmSquad(W, cid, now); if(sq.length>=FM_SQ_MAX-1 || sq.filter(fmAipIs).length>=FM_AIP.N) return r; var cas=sq.map(function(x){ return x.ca; }).sort(function(a,b){ return b-a; }).slice(0,11), top=cas.reduce(function(s,v){ return s+v; },0)/Math.max(1, cas.length); if(p.pa<top-FM_AIP.GAP) return r;
    var v=fmValue(p), av=fmBudget(c)-fmCommitted(W, cid); return {d:1.5+(p.pa-FM_AIP.PA)/10, cap:Math.floor(Math.min(v*1.1, av*0.6)*2)/2, v:v, heir:1}; }; })();

/* AI 구단의 시즌 중 영입(fmAiShop)은 선수 팩의 능력 74 이상만 후보로 본다 → 그 차례에 아무도 사지 않았으면 한 구단이 후계 유망주 한 명에 입찰한다(같은 경매 · 감독도 맞받아칠 수 있다).
   자리가 없으면 다른 영입과 같이 가장 약한 후보를 내보낸다 — 키우는 유망주는 내보내지 않는다 */
(function(){ var _dr=fmAiDrop; fmAiDrop=function(W, cid, sq){ return _dr.call(this, W, cid, (sq||[]).filter(function(p){ return !fmAipIs(p); })); };
  var _sh=fmAiShop; fmAiShop=function(W, now){ var ps=_sh.apply(this, arguments); try{ if(!ps || !ps.length || !ps[0].patch || ps[0].patch.au) return ps; var mp=ps[0].patch, tB=mp.ais8!=null?+mp.ais8:(mp.ais!=null?mp.ais*FM_AIS_STEP:0); if(!(tB>0)) return ps;
      var au={}, bidder={}, H=(W.world.set.aucH||12)*3600000; fmAuctions(W, true).forEach(function(a){ au[a.pid]=1; if(a.top) bidder[a.top.cid]=1; });
      var free=fmFreeIds(W).filter(function(id){ return id.charAt(0)==='y' && !au[id] && fmIsHeir(id); }).map(function(id){ return fmPlayer(id, null, now, W.world.sn); }).filter(function(p){ return p && p.age<=FM_AIP.AGE && p.pa>=FM_AIP.PA; }).sort(function(a,b){ return b.pa-a.pa || (a.id<b.id?-1:1); }); if(!free.length) return ps;
      var order=fmShuffle(fmLg(W).filter(function(cid){ var c=W.clubs[cid]; return c && c.ai && !c.virt && !bidder[cid]; }), fmRng('aip|'+W.world.seed+'|'+tB));
      for(var i=0;i<order.length;i++){ var cid=order[i], sq=fmSquad(W, cid, now), full=sq.length>=FM_AIS_SQ, room=full?sq.slice(0, FM_SQ_MAX-2):sq, best=null;      /* 자리가 찼어도 한 명을 내보낼 수 있으면 판단은 한 자리 빈 것으로 */
        for(var j=0;j<free.length && !best;j++){ var n=fmAiNeed(W, cid, free[j], now, room); if(n && n.heir){ var min=fmMinBid(W, free[j].id, now); if(n.cap>=min) best={p:free[j], min:min}; } }
        if(!best) continue; var rel=full?fmAiDrop(W, cid, sq):null; if(full && !rel) continue;
        var k=best.p.id+'~'+tB.toString(36), e={pid:best.p.id, sel:'', min:best.min, st:tB, end:tB+H, b:{}, ai:1}; e.b[cid]=[best.min, tB]; mp.au={}; mp.au[k]=e;
        if(rel){ var cp={coll:'fm_club', id:cid, patch:{pl:{}}}; cp.patch.pl[rel.id]=null; mp.log=mp.log||{}; mp.log['x'+tB.toString(36)+rel.id]={t:tB, pid:rel.id, from:cid, to:'', amt:0, ai:1}; ps=ps.concat([cp]); }
        break; } }catch(e){ if(typeof console!=='undefined') console.error(e); } return ps; }; })();

/* ══════════ C. 안 팔리는 자유계약 유망주 ══════════
   유망주(y…)가 FM_YO_AGE 세가 되도록 어느 구단에도 가지 못하면 자유계약 명단에서 빠진다. 그 수만큼 다음 시즌 유망주가 더 나온다(world.yx) — 리그의 선수 수는 그대로다.
   (30시즌 모의: 아무도 데려가지 않는 유망주가 106 → 1,513명으로 쌓였다) */
var FM_YO_AGE=24;
function fmYoAge(id, sn){ var b=/^y\d+_/.test(String(id)) && fmBase(id); return b && b.by?FM_YEAR+fmAgeYr(sn)-b.by:0; }
function fmYoOut(W){ var sn=W.world.sn, n=0; fmFreeIds(W).forEach(function(id){ if(id.charAt(0)==='y' && fmYoAge(id, sn+1)>=FM_YO_AGE) n++; }); return n; }      /* 다음 시즌에 빠질 수 = 다음 시즌에 더 나올 수 */
(function(){ var _fr=fmFreeIds; fmFreeIds=function(W){ var ids=_fr.apply(this, arguments), sn=W.world.sn; return ids.filter(function(id){ return id.charAt(0)!=='y' || fmYoAge(id, sn)<FM_YO_AGE; }); }; })();

/* ══════════ D. 레벨 보상 · 업적 ══════════ */
var FM_ACH_IT={lv25:{es:3}, lv30:{tt:3}, lv40:{es:5}, lv50:{es:8, tt:5}};      /* 돈 말고 주는 것: 강화석(es) · 훈련권(tt) */
function fmAchItTxt(k){ var it=FM_ACH_IT[k]; return it?(it.es?' · 강화석 '+it.es+'개':'')+(it.tt?' · 훈련권 '+it.tt+'장':''):''; }
if(typeof FM_ACH!=='undefined' && !FM_ACH.some(function(a){ return a[0]==='lv25'; })){
  [[25,40],[30,50],[40,70],[50,100]].forEach(function(x){ if(FM_ACH.some(function(a){ return a[0]==='lv'+x[0]; })) return;      /* 이미 있는 레벨 업적(30)은 그대로 두고 물품만 얹는다 */ FM_ACH.push(['lv'+x[0], '감독 레벨 '+x[0], '감독 레벨 '+x[0]+' 달성', function(c){ return fmLevel(c.xp).lv>=x[0]; }, 0, x[1]]); });
  [['enx','한계를 넘어','선수 한 명을 +9 이상으로 강화',function(c){ var pl=c.pl||{}; for(var id in pl) if(pl[id] && fmEnOf(pl[id])>=9) return true; return false; },80,10],
   ['enl','행운의 대성공','강화에서 행운으로 두 단계 성공',function(c){ return fmCnt(c,'enl')>=1; },60,6],
   ['ttg','한 경기 족집게','한 경기에서 두 개 이상 묶은 예측권 적중',function(c){ return fmCnt(c,'ttg')>=1; },60,6],
   ['tt10','대박 적중','배당 10배 이상 예측권 적중',function(c){ return fmCnt(c,'tt10')>=1; },100,10],
   ['fb5','건설왕','시설 공사 5번 완공',function(c){ return fmCnt(c,'fb')>=5; },80,10],
   ['fac5','탄탄한 구단','네 시설 모두 5단계 이상',function(c){ return ['tr','yt','st','md'].every(function(k){ return fmFac(c,k)>=5; }); },120,20],
   ['heir','대를 잇다','후계 유망주를 선수단에 영입',function(c){ var pl=c.pl||{}; for(var id in pl) if(pl[id] && id.charAt(0)==='y' && fmIsHeir(id)) return true; return false; },50,5],
   ['spn','첫 스폰서','스폰서 계약 체결',function(c){ return !!(c.spn && c.spn.k); },30,3]].forEach(function(a){ FM_ACH.push(a); });
  if(typeof FM_LV_UNLOCK!=='undefined'){ [[25,'업적 보너스 40억 · 강화석 3개'],[30,'업적 보너스 45억 · 훈련권 3장'],[40,'업적 보너스 70억 · 강화석 5개'],[50,'업적 보너스 100억 · 강화석 8개 · 훈련권 5장']].forEach(function(u){ var x=FM_LV_UNLOCK.filter(function(q){ return q[0]===u[0]; })[0]; if(x) x[1]=u[1]+' · '+x[1]; else FM_LV_UNLOCK.push(u); }); FM_LV_UNLOCK.sort(function(a,b){ return a[0]-b[0]; }); }
  if(typeof FM_TITLES!=='undefined'){ [[25,'우승 청부사'],[40,'불멸의 명장'],[50,'살아 있는 전설']].forEach(function(t){ if(!FM_TITLES.some(function(q){ return q[0]===t[0]; })) FM_TITLES.push(t); }); FM_TITLES.sort(function(a,b){ return a[0]-b[0]; }); } }
(function(){ var _an=fmAchNew; fmAchNew=function(W, me, now){ var r=_an.apply(this, arguments); if(!r || !r.list) return r; var c=W.clubs[me], inv=fmInv(c), add={es:0, tt:0}; r.list.forEach(function(a){ var it=FM_ACH_IT[a[0]]; if(it){ add.es+=it.es||0; add.tt+=it.tt||0; } });
    if(add.es || add.tt){ var p=r.patches[0].patch; p.inv=Object.assign({}, p.inv||{}); if(add.es) p.inv.es=inv.es+add.es; if(add.tt) p.inv.tt=inv.tt+add.tt; r.list.forEach(function(a){ var it=FM_ACH_IT[a[0]], m=p.inbox && p.inbox['mach'+a[0]]; if(it && m) m.x+=(it.es?' · 강화석 '+it.es+'개':'')+(it.tt?' · 훈련권 '+it.tt+'장':''); }); } return r; };
  /* 세는 것: 행운의 대성공(enl) · 시설 완공(fb) */
  var _en=fmEnhance; fmEnhance=function(W, me){ var r=_en.apply(this, arguments); if(r && !r.err && r.dbl && r.patches && r.patches[0]){ var q=r.patches[0].patch; q.cnt=Object.assign({}, q.cnt||{}, {enl:fmCnt(W.clubs[me],'enl')+1}); } return r; };
  var _fd=fmFbDone; fmFbDone=function(c, now){ var q=_fd.apply(this, arguments); if(q) q.cnt=Object.assign({}, q.cnt||{}, {fb:fmCnt(c,'fb')+1}); return q; }; })();

/* ══════════ E. 승부 예측 기록 ══════════
   club.pdS 에 이번 시즌 최고 적중 배당(best)을 적고, 배당 FM_TT_BIG 배 이상을 맞히면 다른 감독에게 소식이 간다. 순위표는 화면(v82_ui.js)이 감독들의 pdS 로 그린다. */
var FM_TT_BIG=10;
(function(){ var _st=fmTtSettle; fmTtSettle=function(W, now){ var out=_st.apply(this, arguments), sn=W.world.sn, news=[]; (out||[]).forEach(function(p){ if(!p || p.coll!=='fm_club' || !p.patch || !p.patch.tt || !p.patch.led) return; var c=W.clubs[p.id]; if(!c || !c.tt) return; var best=0, ng=0, n10=0;
      Object.keys(p.patch.tt).forEach(function(id){ var x=c.tt[id]; if(p.patch.tt[id]!==null || !x || !(p.patch.led['tt|'+(x.sn||sn)+'|'+id]>0)) return; var T=fmTtState(W, x); if(T.lost || T.allV) return; var od=Math.round(T.od*100)/100; if((x.sn||sn)===sn && od>best) best=od; if(fmTtGroups(x).some(function(g){ return g.L.length>1; })) ng++; if(od>=FM_TT_BIG){ n10++; news.push([p.id, od, +x.st||0]); } });
      if(best>0 && p.patch.pdS){ var old=(c.pdS && c.pdS.sn===sn)?+c.pdS.best||0:0; p.patch.pdS.best=Math.max(old, best); } else if(p.patch.pdS && c.pdS && c.pdS.sn===sn && c.pdS.best) p.patch.pdS.best=c.pdS.best;
      if(ng || n10){ p.patch.cnt=Object.assign({}, p.patch.cnt||{}); if(ng) p.patch.cnt.ttg=fmCnt(c,'ttg')+ng; if(n10) p.patch.cnt.tt10=fmCnt(c,'tt10')+n10; } });
    news.forEach(function(x, i){ var c=W.clubs[x[0]], t=(c.nm||'한 구단')+(c.mgr&&c.mgr.n?'('+c.mgr.n+' 감독)':'')+' — 승부 예측 '+x[1]+'배 적중!'; fmLg(W).forEach(function(cid){ var o=W.clubs[cid]; if(cid===x[0] || !o || o.ai || o.virt || !o.mgr) return; out.push({coll:'fm_club', id:cid, patch:{inbox:fmMsg(now+i, 'season', t)}}); }); });
    return out; }; })();
/* 감독들의 이번 시즌 예측 기록(수익 순) */
function fmTtRank(W){ var sn=W.world.sn; return fmLg(W).filter(function(c){ return fmHuman(W, c) && W.clubs[c].mgr; }).map(function(cid){ var c=W.clubs[cid], S=(c.pdS && c.pdS.sn===sn)?c.pdS:{}; return {cid:cid, n:+S.n||0, hit:+S.hit||0, earn:+S.earn||0, best:+S.best||0, rate:S.n?Math.round((+S.hit||0)/S.n*100):0}; }).sort(function(a,b){ return b.earn-a.earn || b.hit-a.hit || (a.cid<b.cid?-1:1); }); }

/* ══════════ F. 스폰서 계약 ══════════
   시즌마다 하나를 고른다(club.spn={sn, k, g, t}). 감독 구단만.
     fix  고정금     — 계약할 때 FM_SPN.fix
     gate 관중 연동  — 홈 리그 경기를 치를 때마다 FM_SPN.gate (장부 한 줄 spn|시즌|gate 의 값이 치른 수만큼 커진다)
     perf 성적 연동  — 시즌이 끝날 때 리그 순위로(1위 · 2위 · 3 ~ 4위 · 그 밖)
   내 리그 경기를 FM_SPN.DL 경기 치르기 전에 골라야 한다(순위를 보고 고르지 못하게). 그 뒤에는 고정금의 절반(late)만.
   v0.83 등급(g): 스폰서는 「스타」를 보고 온다 — 이번 시즌 TOP 20(world.t20, 시즌마다 다시 뽑는다)에 든 내 선수 수로 계약할 수 있는 등급이 정해진다.
     지역 ×1 (누구나) · 전국 ×1.5 (스타 1명) · 글로벌 ×2.2 (스타 3명). 모든 금액에 곱한다.
     시즌이 끝날 때 스타 수가 계약한 등급에 못 미치면(스타를 팔았으면) 그때 받을 수 있는 등급으로 다시 계산해 차액을 돌려준다(spn|시즌|back). */
var FM_SPN={fix:40, late:20, gate:3, perf:[80,50,30,30,10], DL:5, NM:{fix:'고정금', gate:'관중 연동', perf:'성적 연동'}, T:[{nm:'지역 스폰서', need:0, mul:1},{nm:'전국 스폰서', need:1, mul:1.5},{nm:'글로벌 스폰서', need:3, mul:2.2}]};
function fmSpnHome(W, cid){ var r=(W.res&&W.res.r)||{}, n=0, all=0, mine=0; fmFixtures(W).forEach(function(f){ if(String(f.fid).charAt(0)!=='L') return; if(f.h===cid){ all++; if(r[f.fid]) n++; } if((f.h===cid || f.a===cid) && r[f.fid]) mine++; }); return {n:n, all:all, mine:mine}; }
function fmSpnOf(W, cid){ var c=W.clubs[cid], s=c&&c.spn; return (s && s.sn===W.world.sn && FM_SPN.NM[s.k])?s:null; }
function fmSpnPerf(rk){ var P=FM_SPN.perf; return rk===1?P[0]:(rk===2?P[1]:(rk<=4&&rk>0?P[2]:P[4])); }
function fmSpnRank(W, cid){ var T=fmTable(W, typeof fmLi==='function'?fmLi(W, cid):0); for(var i=0;i<T.length;i++) if(T[i].cid===cid) return i+1; return 0; }
/* 이번 시즌 스타: 시즌 TOP 20 에 든 내 선수(임대해 온 선수는 빼고) */
function fmT20Mine(W, cid){ var w=W.world, t=w.t20, c=W.clubs[cid], out=[]; if(!c || !t || +t.sn!==+w.sn || !Array.isArray(t.ids)) return out; t.ids.forEach(function(id){ var d=c.pl&&c.pl[id]; if(d && fmPlOk(d) && !d.loan) out.push(id); }); return out; }
function fmSpnTierOf(n){ var g=0; FM_SPN.T.forEach(function(T, i){ if(n>=T.need) g=i; }); return g; }
function fmSpnMul(g){ return (FM_SPN.T[g]||FM_SPN.T[0]).mul; }
function fmSpnAmt(v, g){ return fmR1(v*fmSpnMul(g)); }
function fmSpnInfo(W, me){ var c=W.clubs[me]; if(!c || c.ai || c.virt) return null; var H=fmSpnHome(W, me), cur=fmSpnOf(W, me), late=H.mine>=FM_SPN.DL, st=fmT20Mine(W, me), tier=fmSpnTierOf(st.length), g=cur?(+cur.g||0):tier;
  return {cur:cur, late:late, left:Math.max(0, FM_SPN.DL-H.mine), home:H, rank:fmSpnRank(W, me), stars:st, tier:tier, g:g, got:cur?(cur.k==='fix'?fmSpnAmt(cur.late?FM_SPN.late:FM_SPN.fix, g):(cur.k==='gate'?fmSpnAmt(H.n*FM_SPN.gate, g):0)):0}; }
function fmSpnPick(W, me, k, now, g){ var I=fmSpnInfo(W, me); if(!I) return {err:'감독만 할 수 있습니다'}; if(I.cur) return {err:'이번 시즌 스폰서는 이미 정했습니다'}; if(!FM_SPN.NM[k]) return {err:'고를 수 없는 계약입니다'}; if(I.late && k!=='fix') return {err:'리그 '+FM_SPN.DL+'경기를 치른 뒤에는 고정금 계약만 할 수 있습니다'};
  g=g==null?I.tier:+g; if(!FM_SPN.T[g]) return {err:'없는 등급입니다'}; if(g>I.tier) return {err:FM_SPN.T[g].nm+'는 이번 시즌 TOP 20 선수가 '+FM_SPN.T[g].need+'명 이상이어야 계약할 수 있습니다(지금 '+I.stars.length+'명)'};
  var sn=W.world.sn, q={spn:{sn:sn, k:k, g:g, t:now}, led:{}}, amt=0; if(k==='fix'){ if(I.late) q.spn.late=1; amt=fmSpnAmt(I.late?FM_SPN.late:FM_SPN.fix, g); q.led['spn|'+sn+'|fix']=amt; } else if(k==='gate') q.led['spn|'+sn+'|gate']=fmSpnAmt(I.home.n*FM_SPN.gate, g); if(!Object.keys(q.led).length) delete q.led;
  return {patches:[{coll:'fm_club', id:me, patch:q}], k:k, g:g, amt:amt}; }
/* 관중 연동: 치른 홈 리그 경기 수만큼 장부 줄을 맞춘다(같은 값이면 아무것도 하지 않는다) */
function fmSpnTick(W, now, only){ var out=[]; if(!W || !W.world || !W.world.clubs) return out; var sn=W.world.sn; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || (only && cid!==only)) return; var s=fmSpnOf(W, cid); if(!s || s.k!=='gate') return; var v=fmSpnAmt(fmSpnHome(W, cid).n*FM_SPN.gate, +s.g||0), k='spn|'+sn+'|gate'; if(+((c.led||{})[k]||0)!==v){ var q={led:{}}; q.led[k]=v; out.push({coll:'fm_club', id:cid, patch:q}); } }); return out; }
/* 시즌을 넘길 때: 성적 연동 지급 · 관중 연동 마지막 맞춤 · 스타 조건 다시 보기 · 다음 시즌 안내 */
function fmSpnEnd(W, now){ var out=[], sn=W.world.sn; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt) return; var s=fmSpnOf(W, cid), q={led:{}, inbox:{}};
    if(s){ var g0=+s.g||0, g=Math.min(g0, fmSpnTierOf(fmT20Mine(W, cid).length)), down=g<g0;
      if(s.k==='perf'){ var rk=fmSpnRank(W, cid), amt=fmSpnAmt(fmSpnPerf(rk), g); q.led['spn|'+sn+'|perf']=amt; Object.assign(q.inbox, fmMsg(now+13, 'season', '스폰서(성적 연동 · '+FM_SPN.T[g].nm+') — 리그 '+rk+'위로 '+fmMoney(amt)+'을 받았습니다.')); }
      else if(s.k==='gate') q.led['spn|'+sn+'|gate']=fmSpnAmt(fmSpnHome(W, cid).n*FM_SPN.gate, g);
      else if(s.k==='fix' && down){ var b=s.late?FM_SPN.late:FM_SPN.fix; q.led['spn|'+sn+'|back']=-fmR1(fmSpnAmt(b, g0)-fmSpnAmt(b, g)); }
      if(down) Object.assign(q.inbox, fmMsg(now+12, 'season', '스폰서 — 시즌이 끝날 때 TOP 20 선수가 계약 조건('+FM_SPN.T[g0].need+'명)에 못 미쳐 '+FM_SPN.T[g].nm+' 금액으로 정산했습니다.')); }
    Object.assign(q.inbox, fmMsg(now+14, 'season', '새 시즌 스폰서 — 구단 › 재정에서 계약을 고르세요. 이번 시즌 TOP 20 에 든 내 선수가 많을수록 큰 스폰서가 옵니다. 리그 '+FM_SPN.DL+'경기를 치르기 전에 골라야 모두 고를 수 있습니다.')); if(!Object.keys(q.led).length) delete q.led; out.push({coll:'fm_club', id:cid, patch:q}); }); return out; }

/* ══════════ G. 입장권 가격 · 구단 매력도 ══════════
   club.tkp: 0 낮게 · 1 보통(기본) · 2 높게 · 3 프리미엄(v0.83). 홈 경기 관중 수입 × FM_TKP.G, 관중은 팬 민심을 FM_TKP.F 만큼 옮긴 것처럼 센다. 감독 구단만.
   v0.83 구단 매력도(club.apl.v, 0 ~ FM_APL.MAX): 값을 올려도 볼 것이 있으면 관중은 온다 — 높게 · 프리미엄의 관중 감소를 매력도만큼 메운다(0 까지).
     스타: 이번 시즌 TOP 20 선수 한 명에 +3 (최대 +9)      성적: 리그 1위 +4 · 2 ~ 4위 +2 (3경기 치른 뒤)
     팬 시설: 구단 프로젝트 두 단계에 +1 (최대 +6) · 경기장 6단계 +1 · 9단계 +2
   매력도는 서버 정산 · 앱을 열 때 다시 계산해 구단 문서에 적어 둔다(fmAplTick) — 관중 계산(fmCrowd)은 구단 문서만 보기 때문이다. */
var FM_TKP={G:[.85,1,1.15,1.3], F:[12,0,-12,-22], NM:['낮게','보통','높게','프리미엄']}, FM_APL={STAR:3, SMAX:9, RK:[4,2], PJ:.5, PMAX:6, ST:[[9,2],[6,1]], MAX:20};
function fmTkp(c){ var v=c&&c.tkp; return (c && !c.ai && !c.virt && (v===0 || v===2 || v===3))?v:1; }
function fmTkpSet(W, me, v){ var c=W.clubs[me]; if(!c || c.ai || c.virt) return {err:'감독만 할 수 있습니다'}; v=+v; if(!(v===0 || v===1 || v===2 || v===3)) return {err:'고를 수 없는 가격입니다'}; if(fmTkp(c)===v) return {err:'이미 그 가격입니다'}; return {patches:[{coll:'fm_club', id:me, patch:{tkp:v}}], v:v}; }
function fmAplCalc(W, cid, now){ var c=W.clubs[cid]; if(!c || c.ai || c.virt) return {v:0, s:0, r:0, f:0, n:0}; var n=fmT20Mine(W, cid).length, s=Math.min(FM_APL.SMAX, n*FM_APL.STAR), H=fmSpnHome(W, cid), rk=H.mine>=3?fmSpnRank(W, cid):0, r=rk===1?FM_APL.RK[0]:(rk>=2&&rk<=4?FM_APL.RK[1]:0), pj=typeof fmPjSum==='function'?fmPjSum(c, now).n:0, st=fmFac(c,'st'), f=Math.min(FM_APL.PMAX, Math.floor(pj*FM_APL.PJ)); FM_APL.ST.some(function(x){ if(st>=x[0]){ f+=x[1]; return true; } return false; });
  return {v:Math.min(FM_APL.MAX, s+r+f), s:s, r:r, f:f, n:n, rk:rk}; }
function fmApl(c){ var a=c&&c.apl; return (a && +a.v>0)?Math.min(FM_APL.MAX, +a.v):0; }
function fmTkpF(c){ var t=fmTkp(c), f=FM_TKP.F[t]; return f<0?Math.min(0, f+fmApl(c)):f; }      /* 가격이 관중에 주는 영향(팬 민심 눈금) — 올린 값은 매력도가 메운다 */
function fmAplTick(W, now, only){ var out=[]; if(!W || !W.world || !W.world.clubs) return out; fmLg(W).forEach(function(cid){ var c=W.clubs[cid]; if(!c || c.ai || c.virt || (only && cid!==only)) return; var A=fmAplCalc(W, cid, now), o=c.apl||{}; if((+o.v||0)!==A.v || (+o.s||0)!==A.s || (+o.r||0)!==A.r || (+o.f||0)!==A.f) out.push({coll:'fm_club', id:cid, patch:{apl:{v:A.v, s:A.s, r:A.r, f:A.f, n:A.n}}}); }); return out; }
(function(){ var _c=fmCrowd; fmCrowd=function(c){ var f=(c && c.tkp!=null)?fmTkpF(c):0; if(!f) return _c.apply(this, arguments); return _c.call(this, Object.assign({}, c, {tkp:1, fan:{v:fmClamp(fmFan(c)+f, 0, 100)}})); };
  var _af=fmAfter; fmAfter=function(W, cid, si, sum, kind, fid){ var patch=_af.apply(this, arguments), c=W.clubs[cid], t=fmTkp(c); if(!patch || t===1 || !patch.led || sum.h!==cid) return patch; var k='g|'+kind+'|'+W.world.sn+'|'+fid; if(patch.led[k]>0) patch.led[k]=fmR1(patch.led[k]*FM_TKP.G[t]); return patch; }; })();

/* ══════════ H. 경기 날씨 ══════════
   리그 · 컵 · 챔피언스리그 경기마다 날씨가 정해져 있다(리그 시드 + 시즌 + 경기 번호 — 누가 언제 봐도 같다). world.wx0.sn 시즌부터(0.82 를 처음 만난 다음 시즌).
     맑음 72%   영향 없음
     비   22%   체력 소모 +6% · 두 팀 공격 −1.5%
     눈    6%   체력 소모 +10% · 두 팀 공격 −3%
   두 팀에 똑같이 걸린다. 압박 · 템포가 높아 체력을 많이 쓰는 팀일수록 후반에 더 지친다. 친선 · 래더 · 원정 투어 · 드래프트 · 시즌 이벤트 경기에는 없다. */
var FM_WX={P:[.72,.22,.06], DR:[1,1.06,1.10], AT:[1,.985,.97], NM:['맑음','비','눈'], IC:['☀️','🌧️','❄️']}, FM_WX_NEXT=0;
function fmWxOn(W, sn){ var w=W&&W.world, x=w&&w.wx0; if(!x || !(+x.sn>0) || (typeof FMR!=='undefined' && FMR.wx_on===0)) return false; return (sn||w.sn)>=+x.sn; }
function fmWx(W, fid){ if(!fid || !fmWxOn(W)) return 0; var k=String(fid).charAt(0); if(k!=='L' && k!=='C' && k!=='E') return 0; var v=fmRng('wx|'+W.world.seed+'|'+W.world.sn+'|'+fid)(); return v<FM_WX.P[0]?0:(v<FM_WX.P[0]+FM_WX.P[1]?1:2); }
function fmWxTxt(w){ return w?FM_WX.NM[w]+' — 체력 소모 +'+Math.round((FM_WX.DR[w]-1)*100)+'% · 두 팀 공격 −'+Math.round((1-FM_WX.AT[w])*1000)/10+'%':'맑음'; }
(function(){ var _mn=fmMatchNew; fmMatchNew=function(o){ var M=_mn.apply(this, arguments), w=(o && o.wx!=null)?+o.wx:FM_WX_NEXT; FM_WX_NEXT=0; if(M && (w===1 || w===2) && !(o && o.neutral && o.kind==='F')){ M.wx=w; M.T.forEach(function(S){ S.wx=w; fmRate(S); }); } return M; };
  var _r=fmRate; fmRate=function(S){ var r=_r.apply(this, arguments); if(S && S.wx && S.R) S.R.att=S.R.att*FM_WX.AT[S.wx]; return r; };
  var _d=fmDrainMin; fmDrainMin=function(S, x){ var v=_d.apply(this, arguments); return (S && S.wx)?v*FM_WX.DR[S.wx]:v; };
  var _p=fmPlay; fmPlay=function(W, fid){ FM_WX_NEXT=fmWx(W, fid); try{ return _p.apply(this, arguments); } finally { FM_WX_NEXT=0; } };
  var _pe=fmPlayE; fmPlayE=function(W, f){ FM_WX_NEXT=fmWx(W, f && f.fid); try{ return _pe.apply(this, arguments); } finally { FM_WX_NEXT=0; } }; })();
if(typeof FM_MIGS!=='undefined' && !FM_MIGS.some(function(x){ return x[0]==='wx0'; })) FM_MIGS.push(['wx0', '경기 날씨 시작 시즌', '0.82', function(W){ var w=W&&W.world; if(!w || !w.clubs || w.wx0) return []; return [{coll:'fm_world', id:'main', patch:{wx0:{sn:(+w.sn||1)+1}}}]; }]);
if(typeof FM_RW_G!=='undefined' && typeof FM_RW_D!=='undefined' && !FM_RW_D.wx_on){ FM_RW_U['켬']=FM_RW_U['켬']||[0,1,1];
  [['season', ['wx_on','경기 날씨(비 · 눈)','켬',1,'0.82부터. 1: 리그 · 컵 · 챔피언스리그 경기에 날씨가 있습니다 — 비 22%(체력 소모 +6% · 공격 −1.5%) · 눈 6%(+10% · −3%), 두 팀에 똑같이. 0: 늘 맑음']]].forEach(function(x){ var it=x[1];
    FM_RW_G.forEach(function(g){ if(g[0]!==x[0]) return; g[3].push(it); FM_RW_D[it[0]]={k:it[0], g:x[0], n:it[1], u:it[2], def:it[3], note:it[4]||''}; if(typeof FMR!=='undefined') FMR[it[0]]=it[3]; }); }); }

/* ══════════ I. 경기 중 부상 · 퇴장 — 골문이 비지 않게, 감독이 고를 수 있게 ══════════
   0.81 까지: 다친 선수는 그 자리에서 바로 「같은 종류」의 후보와 바뀌었다(골키퍼 ↔ 골키퍼만). 후보 골키퍼가 없으면 골키퍼 자리가 그냥 비어 — 퇴장당한 것처럼 10명으로, 골문 없이 — 경기가 이어졌고,
   선수 목록에서도 사라져 손쓸 방법이 없었다.
   0.82: ① 후보 골키퍼가 없으면 남은 후보 가운데 한 명이 골문을 본다(fmBestSub).
         ② 교체가 남지 않았거나 골키퍼가 퇴장당해 골문이 비면, 뛰고 있는 필드 선수 한 명이 장갑을 낀다(fmGkCover) — 그 뒤 감독이 다른 선수로 바꿀 수 있다.
         ③ 감독이 직접 지휘하는 경기(S.hold82)에서는 다친 선수를 바로 바꾸지 않고 M.need82 에 적어 둔다 → 화면이 경기를 멈추고 교체 창을 띄운다. 고르지 않고 이어 가면 다음 분에 코치가 고른다. */
function fmGkOn(S){ return S.on.some(function(x){ return x && x.pos==='GK'; }); }
function fmGkCover(M, si){ var S=M.T[si]; if(!S || fmGkOn(S)) return null; var g=null, i; for(i=S.off.length-1;i>=0;i--){ var o=S.off[i]; if(o && o.pos==='GK' && S.on[o.si]==null){ g=o; break; } } if(!g) return null;
  var y=null, ys=-1e9; S.on.forEach(function(x){ if(!x) return; var s=fmSlotScore(x.p,'GK')*100-x.p.ca; if(s>ys){ ys=s; y=x; } }); if(!y) return null;      /* 골키퍼를 조금이라도 볼 줄 아는 선수 → 없으면 능력이 가장 낮은 선수 */
  S.on[y.si]=null; y.si=g.si; y.pos='GK'; y.wk=g.wk; y.fam=fmFam(y.p.pos,'GK'); y.role=g.role; y.rfit=fmRoleFit(y.p, g.role); y.dpos=g.dpos; y.dwk=g.dwk; y.dxy=g.dxy; y.dfam=g.dpos?fmFam(y.p.pos, g.dpos):null; S.on[g.si]=y;
  fmEv(M,{t:'tac', s:si, p:y.id, txt:y.n+', 골키퍼 장갑을 낍니다 — 골문을 대신 지킵니다'}); fmRate(S); return y; }
function fmNeedAuto82(M){ var n=M&&M.need82; if(!n) return; M.need82=null; var S=M.T[n.si], x=S.on.filter(function(o){ return o && o.id===n.id; })[0]; if(!x) return; var h=S.hold82; S.hold82=0; try{ fmForceOff(M, n.si, x); } finally { S.hold82=h; } }
(function(){ var _bs=fmBestSub; fmBestSub=function(S, x){ var b=_bs.apply(this, arguments); if(b || !x || x.pos!=='GK') return b; var bs=-1e9; S.bench.forEach(function(q){ if(q.used) return; var s=fmSlotScore(q.p,'GK')*100-q.p.ca; if(s>bs){ bs=s; b=q; } }); return b; };
  var _fo=fmForceOff; fmForceOff=function(M, si, x){ var S=M.T[si]; if(S && S.hold82 && !M.need82 && !M.done && S.subs<5 && S.bench.some(function(b){ return !b.used; })){ M.need82={si:si, id:x.id, min:M.min}; return; } _fo.apply(this, arguments); fmGkCover(M, si); };
  var _rd=fmRed; fmRed=function(M, si){ var r=_rd.apply(this, arguments); fmGkCover(M, si); return r; };
  var _mi=fmMinute; fmMinute=function(M){ if(M && M.need82) fmNeedAuto82(M); return _mi.apply(this, arguments); }; })();

/* ══════════ 시즌 넘김에 얹는 것: AI 예산 한도 · 스폰서 마감 · 빠진 유망주만큼 더 나오게 ══════════ */
(function(){ var _ro=fmRollover; fmRollover=function(W, now){ var sn=W.world.sn, pre=[], nOut=0; try{ pre=fmAixCut(W, now).concat(fmSpnEnd(W, now)); nOut=fmYoOut(W); }catch(e){ if(typeof console!=='undefined') console.error(e); pre=[]; nOut=0; }
    var out=_ro.apply(this, arguments); if(!out || !out.length) return out; var wp=null; out.forEach(function(p){ if(p && p.coll==='fm_world' && p.id==='main' && p.patch && p.patch.sn===sn+1) wp=p; }); if(!wp) return out;
    if(nOut>0){ wp.patch.yx=wp.patch.yx||{}; wp.patch.yx[sn+1]=(+wp.patch.yx[sn+1]||0)+nOut; }
    return out.concat(pre); }; })();

/* ───────── v0.83 집중 훈련 — 강도 · 성과 · 한 번에 정하기 ─────────
   선수마다 집중 훈련 분야(club.pl[선수].tr: 자동 · 분야 · r:역할 · a:능력치)는 0.51 부터 있었다 — 경기 · 훈련으로 클 때 그 능력치가 뽑힐 확률이 커진다(성장의 총량은 같다).
   0.83: · 강도 club.pl[선수].ti: 0 가볍게 · 1 보통(기본) · 2 많이 — 집중 능력치가 뽑히는 무게(보통 ×3.5 안팎)를 줄이거나 키운다. 많이 할수록 한쪽으로 치우친 선수가 된다.
         · 성과 club.pl[선수].fb={k, v, t} — 그 분야를 정한 때의 집중 능력치 평균. 지금 평균과의 차이가 「성과」다.
         · 선수단 전체를 한 화면에서 정한다(v83_ui.js) · 23세 이하를 한 번에 주 역할로. */
var FM_TI={W:[.5,1,2.4], NM:['가볍게','보통','많이']}, FM_TI_NOW=1;
function fmTi(d){ var v=d&&d.ti; return (v===0 || v===2)?v:1; }
(function(){ var _g=fmGrow; fmGrow=function(p){ var s=FM_TI_NOW; FM_TI_NOW=fmTi(p&&p.d); try{ return _g.apply(this, arguments); } finally { FM_TI_NOW=s; } };
  var _f=fmFocusOf; fmFocusOf=function(trn){ var F=_f.apply(this, arguments); return (F && FM_TI_NOW!==1)?{keys:F.keys, w:Math.max(1, 1+(F.w-1)*FM_TI.W[FM_TI_NOW])}:F; }; })();
/* 집중 능력치의 평균(1 ~ 20 눈금) — 분야가 없으면 null */
function fmFocAvg(a, k){ var s=FM_TI_NOW; FM_TI_NOW=1; var F; try{ F=fmFocusOf(k); } finally { FM_TI_NOW=s; } if(!F || !a) return null; var n=0, v=0; F.keys.forEach(function(q){ var i=FM_AI[q]; if(i!=null && a[i]!=null){ v+=a[i]; n++; } }); return n?v/n:null; }
/* 성과: 분야를 정한 뒤 집중 능력치가 오른 양(카드와 같은 100점 눈금) */
function fmFocGain(p){ var d=p&&p.d, b=d&&d.fb; if(!b || b.k!==(d.tr||'auto') || !(+b.v>0)) return null; var v=fmFocAvg(p.a, b.k); return v==null?null:Math.round((v-b.v)*50)/10; }
function fmFocCan(p){ return !!(p && p.age<30 && p.pa-(p.ca-fmEnCa(p.d||{}))>0.2); }      /* 아직 크는 선수인가(fmGrow 와 같은 기준) */
function fmFocSet(W, me, pid, k, ti, now){ var c=W.clubs[me], d=c&&c.pl&&c.pl[pid]; if(!c || c.ai || !d || !fmPlOk(d)) return {err:'내 선수가 아닙니다'}; var p=fmPlayer(pid, d, now, W.world.sn); k=k||'auto'; if(k!=='auto' && !fmTrnProgOk(k, p.pos[0])) return {err:'이 선수에게 맞지 않는 훈련 분야입니다'};
  ti=(ti===0 || ti===2)?ti:1; var q={tr:k, ti:ti}, av=k==='auto'?null:fmFocAvg(p.a, k); if(k!==(d.tr||'auto')) q.fb=av==null?null:{k:k, v:Math.round(av*1000)/1000, t:now}; var o={pl:{}}; o.pl[pid]=q; return {patches:[{coll:'fm_club', id:me, patch:o}], k:k, ti:ti}; }
/* 23세 이하 · 아직 크는 선수 가운데 분야가 「자동」인 선수를 한 번에 그 포지션의 첫 역할로 */
function fmFocYouth(W, me, now){ var c=W.clubs[me]; if(!c || c.ai) return {err:'감독만 할 수 있습니다'}; var o={pl:{}}, n=0; fmSquad(W, me, now).forEach(function(p){ if(p.age>23 || !fmFocCan(p) || (p.d.tr && p.d.tr!=='auto') || p.d.loan) return; var R=fmRoleList(p.pos[0])[0]; if(!R) return; var k='r:'+R.k; if(!fmTrnProgOk(k, p.pos[0])) return; var av=fmFocAvg(p.a, k); o.pl[p.id]={tr:k, ti:fmTi(p.d), fb:av==null?null:{k:k, v:Math.round(av*1000)/1000, t:now}}; n++; });
  if(!n) return {err:'새로 정할 선수가 없습니다(23세 이하 · 아직 크는 선수 · 분야가 자동인 선수)'}; return {patches:[{coll:'fm_club', id:me, patch:o}], n:n}; }

/* ───────── 난이도 (v0.46): AI 구단 시즌 보강 ─────────
   실제 리그 점검(시즌 5): 감독 구단 주전 14명 평균 능력 91~95, AI 구단 84~87 → 1위 감독 구단이 AI 구단에게 93% 승리(38경기 36승).
   AI 구단의 주간 강화(fmEnAi)는 실제 주(週)에 묶여 있어, 며칠이면 끝나는 시즌 속도를 못 따라갔다(5시즌 동안 대부분 강화 0).
   그래서 시즌마다 한 번, 기준 전력(v0.54: 가장 강한 감독 구단과 감독 구단 중앙값 사이 — 보상 설정 bal_ai, 0.53 까지는 가장 강한 감독 구단)보다 FM_AIBST_GAP 낮은 전력까지 AI 구단 주전을 강화한다(실패 없음 · 선수마다 시즌당 FM_AIB_PER 단계 · 구단마다 FM_AIB_N 단계까지).
   강화 단계는 선수 강화와 같은 규칙(최대 +FM_EN_MAX)이라 AI 구단도 끝없이 세지지 않는다. 숨은 보정이 아니라 선수 능력치 자체가 오르고, 가이드 · 소식에 알린다.
   같은 자료면 늘 같은 결과(무작위 없음) — 기기 · 서버가 함께 돌아도 같은 값을 쓴다. 시즌마다 world.aib = 시즌 번호로 한 번만 */
var FM_AIBST_GAP=5, FM_AIB_N=28, FM_AIB_PER=2;
function fmAiBoost(W, now){ var w=W&&W.world; if(!w || !w.clubs || w.aib===w.sn) return []; var lg=fmLg(W), hu=lg.filter(function(c){ return fmHuman(W,c); }); if(!hu.length) return [];
  if(typeof fmB78==='function' && fmB78(W) && FMR.bal_t>0) return fmAiBoost78(W, now);      /* v0.78 리그 난이도: 경기 전력 기준(v78.js) */
  var HS=hu.map(function(c){ return fmStrength(W,c,now); }).sort(function(x,y){ return y-x; }), top=HS[0], med=HS.length%2?HS[(HS.length-1)/2]:(HS[HS.length/2-1]+HS[HS.length/2])/2, bw=(typeof FMR!=='undefined' && FMR.bal_ai>=0?FMR.bal_ai:50)/100, tgt=top-(top-med)*bw-FM_AIBST_GAP, out=[], tot=0, nc=0;      /* v0.54 기준: 최강 감독 구단 → 최강과 감독 구단 중앙값 사이(bal_ai) — 선두 한 팀이 달아나도 나머지 감독 구단이 AI 구단 아래로 밀리지 않게 */
  lg.forEach(function(cid){ var c=W.clubs[cid]; if(!c || !c.ai || c.virt) return; var fix=(typeof fmEnFixClub==='function'?fmEnFixClub(W, cid):null)||{}, sq=fmSquad(W,cid,now).filter(function(p){ return !p.d.loan; }).sort(function(a,b){ return b.ca-a.ca || (a.id<b.id?-1:1); }).slice(0,14);
    if(!sq.length) return; var st={}, cur=function(){ var a=sq.map(function(p){ return st[p.id].ca; }).sort(function(x,y){ return y-x; }); return a.reduce(function(s,v){ return s+v; },0)/a.length; };
    sq.forEach(function(p){ var a0=(fix[p.id] && fix[p.id].a)||p.d.a; st[p.id]={g:fmEnOf(p.d), a:a0.slice(), up:0, ca:fmCA(Object.assign({}, p, {a:a0}))}; });
    var pl={}, n=0;
    while(n<FM_AIB_N && cur()<tgt){ var T=sq.filter(function(p){ var s=st[p.id]; return s.g<FM_EN_MAX && s.up<FM_AIB_PER; }).sort(function(a,b){ return st[a.id].g-st[b.id].g || st[b.id].ca-st[a.id].ca || (a.id<b.id?-1:1); })[0]; if(!T) break;
      var s=st[T.id]; s.a=fmEnUp(s.a, s.g); s.g++; s.up++; s.ca=fmCA(Object.assign({}, T, {a:s.a})); pl[T.id]=Object.assign(pl[T.id]||{}, fix[T.id]||{}, {a:s.a, en:s.g, ef:0, ev:2}); n++; }
    if(n){ out.push({coll:'fm_club', id:cid, patch:{pl:pl}}); tot+=n; nc++; } });
  var wp={aib:w.sn}; out.unshift({coll:'fm_world', id:'main', patch:wp});
  if(tot) hu.forEach(function(cid){ var p={inbox:{}}; p.inbox['maib'+w.sn]={t:now+11, k:'season', x:'시즌 '+w.sn+' AI 구단 보강 — AI 구단 '+nc+'곳이 주전을 강화했습니다(모두 '+tot+'단계). AI 구단은 시즌마다 기준 전력(가장 강한 감독 구단과 감독 구단 중앙값 사이)보다 '+FM_AIBST_GAP+' 낮은 데까지 따라옵니다.'};      /* 열쇠를 고정해 여러 기기가 함께 돌아도 한 통 */ out.push({coll:'fm_club', id:cid, patch:p}); });
  return out; }

/* ───────── 서버 정산 (v0.12 · Supabase Edge Function kt-fm-tick 이 fm-core.js 로 불러 씀) ─────────
   기기가 아무도 앱을 열지 않아도 5분마다: 경매 마감 · AI 구단 구매 · 분할금 · 밀린 경기(코치) · 슈퍼컵 · 컵 추첨 소식.
   기기에서 하던 것과 같은 함수 · 같은 시드라 둘이 함께 돌아도 결과가 같다(먼저 한 쪽이 처리하면 다른 쪽은 할 일이 없음).
   시즌 넘김: 0.79 까지는 기기(감독이 앱을 열 때)만 했다 — 0.80 부터는 서버도 맨 끝에서 넘긴다(v80.js fmRoTick · 기다리는 시간 ro_h).
   서버 코드가 리그 버전(world.fmv)보다 낮으면 아무것도 쓰지 않는다 */
function fmTickBuild(rows){ var W={world:null, resDocs:{}, clubs:{}, market:{au:{},log:{}}, fr:{log:{}}};
  (rows||[]).forEach(function(r){ var d=r.data||{}; if(r.coll==='fm_world' && r.id==='main') W.world=d; else if(r.coll==='fm_world' && r.id==='hist') W.arch=d; else if(r.coll==='fm_res') W.resDocs[r.id]=d; else if(r.coll==='fm_club') W.clubs[r.id]=d; else if(r.coll==='fm_market') W.market=fmMerge({au:{},log:{}}, d); else if(r.coll==='fm_fr') W.fr=fmMerge({log:{}}, d); });
  if(!W.world || !W.world.clubs) return null; FM_WSEED=String(W.world.seed); fmTickFix(W); return W; }
function fmTickFix(W){ var k='s'+W.world.sn, base=W.resDocs[k]||(W.resDocs[k]={r:{},live:{}}), r={}, x, id; for(x in (base.r||{})) r[x]=base.r[x]; for(id in W.resDocs){ if(id.indexOf(k+'-')!==0) continue; var d=W.resDocs[id].r||{}; for(x in d) r[x]=d[x]; }
  W.res={r:r, live:base.live||(base.live={})}; W._fx=null; W._cl=null; try{ fmXInject(W); }catch(e){} try{ fmRwApply(W); }catch(e){} }
function fmTickBucket(fid){ var m=/^L(\d+)_/.exec(fid); if(m) return 'L'+m[1]; if(/^LX/.test(fid)) return 'LX'; m=/^C(\d+)_/.exec(fid); if(m) return 'C'+m[1]; m=/^E(\d+)_/.exec(fid); if(m) return 'E'+m[1]; if(fid.charAt(0)==='E') return 'EK'; return 'X'; }
/* 결과 패치를 묶음 문서로 나눈다 (store.js FMS.split 과 같은 규칙) */
function fmTickSplit(W, ps, now){ if(typeof fmHxSplit==='function') ps=fmHxSplit(ps); var out=[], both=!!(W.world && +W.world.cmp>now); ps.forEach(function(p){ if(!p) return; if(p.coll!=='fm_res' || !p.patch || !p.patch.r || String(p.id).indexOf('-')>=0){ out.push(p); return; } var base={}, by={}, k;
    for(k in p.patch) if(k!=='r') base[k]=p.patch[k]; for(k in p.patch.r){ var b=fmTickBucket(k); (by[b]=by[b]||{})[k]=p.patch.r[k]; } if(both) base.r=p.patch.r;
    Object.keys(by).forEach(function(b){ out.push({coll:'fm_res', id:p.id+'-'+b, patch:{r:by[b]}}); }); if(Object.keys(base).length) out.push({coll:'fm_res', id:p.id, patch:base}); }); return out; }
function fmTickApply(W, ps){ (ps||[]).forEach(function(p){ if(!p) return; var c=JSON.parse(JSON.stringify(p.patch)); if(p.coll==='fm_world' && p.id==='hist') W.arch=fmMerge(W.arch||{}, c); else if(p.coll==='fm_world') W.world=fmMerge(W.world,c); else if(p.coll==='fm_res'){ W.resDocs[p.id]=fmMerge(W.resDocs[p.id]||{}, c); } else if(p.coll==='fm_club') W.clubs[p.id]=fmMerge(W.clubs[p.id]||{}, c); else if(p.coll==='fm_market') W.market=fmMerge(W.market, c); else if(p.coll==='fm_fr') W.fr=fmMerge(W.fr, c); }); fmTickFix(W); }
function fmVerLt(a, b){ var x=String(a||'0').split('.').map(Number), y=String(b||'0').split('.').map(Number); for(var i=0;i<Math.max(x.length,y.length);i++){ var d=(x[i]||0)-(y[i]||0); if(d) return d<0; } return false; }
/* rows: kt_docs 의 fm_* 행 · 돌려주는 값: {patches(저장할 순서대로, 결과는 묶음 문서로 나눔), did:[한 일]} */
function fmServerTick(rows, now){ var W=fmTickBuild(rows), out=[], did=[]; if(!W) return {patches:[], did:['리그 없음']};
  if(typeof FM_VER!=='undefined' && W.world.fmv && fmVerLt(FM_VER, W.world.fmv)) return {patches:[], did:['서버 코드('+FM_VER+')가 리그 버전('+W.world.fmv+')보다 낮음 — 건너뜀']};
  var step=function(nm, f){ var ps=[]; try{ ps=f()||[]; }catch(e){ did.push(nm+' 오류: '+(e&&e.message)); return; } ps=ps.filter(Boolean); if(!ps.length) return; did.push(nm+' '+ps.length); if(typeof fmFaAdd==='function') ps=fmFaAdd(W, ps); fmTickApply(W, ps); out=out.concat(ps); };
  /* 0.62 형식 변경: 등록부(v62.js FM_MIGS)를 순서대로 — 끝난 것으로 적힌 것은 건너뛴다. 기기(ui2.js housekeep)도 같은 목록 */
  if(typeof FM_MIGS!=='undefined'){ FM_MIGS.forEach(function(x){ step(x[1], function(){ return fmMigRun(W, now, x[0]); }); }); step('형식 변경 기록', function(){ return fmMigMark(W, now); }); }
  step('전설 이동 선수 교체', function(){ return typeof fmLegSwap==='function'?fmLegSwap(W, now):[]; });      /* v0.22 */
  step('재미로 선수 맞춤', function(){ return typeof fmHpMig==='function'?fmHpMig(W, now):[]; });      /* v0.21 */
  step('재미로 선수 정리', function(){ return typeof fmHpClean==='function'?fmHpClean(W, now):[]; });      /* v0.20.1 */
  step('알림 규칙 값', function(){ return typeof fmPubTick==='function'?fmPubTick(W, now):[]; });      /* v0.62 알림 함수가 읽는 값(world.pub) */
  step('경매 마감', function(){ return fmSettle(W, now); });
  for(var ri=0;ri<8;ri++) step('선수 쟁탈', function(){ return typeof fmRdTick==='function'?fmRdTick(W, now):[]; });      /* v0.64 쟁탈전 결과 · 사전계약 서명 (한 번에 하나씩) */
  step('감독 구단 경기 전력', function(){ var ps=[]; if(typeof fmPwTick==='function') fmLg(W).forEach(function(c){ ps=ps.concat(fmPwTick(W, c, now)); }); return ps; });      /* v0.78 리그 난이도의 기준(club.pw) — 서버는 가려지지 않은 자료로 계산한다 */
  step('AI 구단 재정', function(){ return typeof fmAiFinTick==='function'?fmAiFinTick(W, now):[]; });      /* v0.61 적자 급매 · 시설 투자 (한 시간에 한 번) */
  step('AI 구단 구매', function(){ return typeof fmAiBuys==='function'?fmAiBuys(W, now):[]; });
  step('AI 구단 영입', function(){ return typeof fmAiShop==='function'?fmAiShop(W, now):[]; });      /* v0.18 */
  step('AI 구단 시즌 보강', function(){ return typeof fmAiBoost==='function'?fmAiBoost(W, now):[]; });      /* v0.46 */
  step('주간 베스트 11 · AI 강화', function(){ return typeof fmWeekly27==='function'?fmWeekly27(W, now):[]; });      /* v0.27 */
  step('AI 강화(시즌 달력)', function(){ return typeof fmEnAi78==='function'?fmEnAi78(W, now):[]; });      /* v0.78 */
  step('예측권 확인', function(){ return typeof fmTtVerify==='function'?fmTtVerify(W, now):[]; });      /* v0.80 기기가 적은 배당 · 참가비를 서버가 다시 계산해 맞춘다(가려지지 않은 자료) */
  step('승부 예측 정산', function(){ return typeof fmPdSettle==='function'?fmPdSettle(W, now):[]; });
  step('내기 · 라이벌전 정산', function(){ return typeof fmBetSettle==='function'?fmBetSettle(W, now):[]; });
  step('국가대항전', function(){ return (typeof fmEvTick==='function' && fmSeasonDone(W))?fmEvTick(W, now):[]; });
  step('분할금', function(){ return typeof fmInsDue==='function'?fmInsDue(W, now):[]; });
  step('코치 대행', function(){ return typeof fmCpTick==='function'?fmCpTick(W, now):[]; });      /* v0.60 자리 비운 감독의 다음 공식 경기 (서버만) */
  for(var i=0;i<6;i++) step('밀린 경기', function(){ return fmAutoSim(W, now, 50); });
  step('순위 다툼 소식', function(){ return typeof fmRkTick==='function'?fmRkTick(W, now):[]; });      /* v0.63 추월 · 1위 · 라이벌 */
  step('스타 만족도', function(){ return typeof fmAmbTick==='function'?fmAmbTick(W, now):[]; });
  step('슈퍼컵', function(){ return typeof fmTick12==='function'?fmTick12(W, now):[]; });
  step('시즌 TOP 20', function(){ return typeof fmT20Tick==='function'?fmT20Tick(W, now):[]; });      /* v0.68 */
  step('성장 균형', function(){ return typeof fmGbTick==='function'?fmGbTick(W, now):[]; });      /* v0.71 */
  step('카드 등급 기준', function(){ return typeof fmCtTick==='function'?fmCtTick(W, now):[]; });
  step('구단 프로젝트', function(){ return typeof fmPjTick==='function'?fmPjTick(W, now):[]; });
  step('구단 매력도', function(){ return typeof fmAplTick==='function'?fmAplTick(W, now):[]; });      /* v0.83 */
  step('스폰서 관중 연동', function(){ return typeof fmSpnTick==='function'?fmSpnTick(W, now):[]; });      /* v0.82 */
  step('시설 완공', function(){ return typeof fmFbTick==='function'?fmFbTick(W, now):[]; });      /* v0.81 기존 시설의 공사가 끝나면 단계를 올린다 */
  step('라커룸', function(){ return typeof fmRoomTick==='function'?fmRoomTick(W, now):[]; });      /* v0.67 리더 · 친한 선수 · 떠난 선수 반영 */
  step('컵 추첨 소식', function(){ return typeof fmCupAnnounce==='function'?(fmCupAnnounce(W, now)||[]):[]; });
  step('떠난 선수 능력 정리', function(){ return typeof fmFaTick==='function'?fmFaTick(W, now):[]; });      /* v0.77.2 */
  step('명예의 전당 · 도감', function(){ return typeof fmHallTick==='function'?fmHallTick(W, now):[]; });      /* v0.64 */
  step('오래된 시즌 기록 옮기기', function(){ return typeof fmArchTick==='function'?fmArchTick(W):[]; });      /* v0.78 */
  step('마감 알림', function(){ return typeof fmDueAlerts==='function'?fmDueAlerts(W, now):[]; });      /* v0.14: 받은편지함 → 휴대폰 알림 */
  step('자리 비운 감독 문서 정리', function(){ return typeof fmTidyTick==='function'?fmTidyTick(W, now):[]; });      /* v0.80 장부 접기 · 받은편지함 줄이기 */
  step('시즌 넘김', function(){ return typeof fmRoTick==='function'?fmRoTick(W, now):[]; });      /* v0.80 반드시 맨 끝 — 넘긴 뒤의 일은 다음 정산이 새 자료로 */
  return {patches:fmTickSplit(W, out, now), did:did}; }

fmLoadPack(["쿠르투아|GK|92|BE|90|90|ref,han|12105|RMA|CHE,ATM,GNK", "알리송|GK|92|BR|89|89|ref,one,kic|23124|LIV|ROM", "돈나룸마|GK|99|IT|89|91|ref,aer|22025|MCI|MIL,PSG", "오블락|GK|93|SI|87|87|ref,han|12104|ATM|SLB", "마이크 메냥|GK|95|FR|87|88|ref,kic|51024|MIL|LIL,PSG", "에데르송|GK|93|BR|86|86|kic,one|32014|FEN|MCI,SLB", "테어 슈테겐|GK|92|DE|85|85|kic,ref|12224|AJA|GIR,BAR,BMG", "다비드 라야|GK|95|ES|86|86|kic,han|22013|ARS|BRE,BLA", "에밀리아노 마르티네스|GK|92|AR|86|86|one,com|22024|CHE|AVL,ARS", "디오구 코스타|GK|99|PT|85|88|ref,kic|22014|FCP", "우나이 시몬|GK|97|ES|84|86|ref|22024|ATH", "그레고어 코벨|GK|97|CH|84|86|ref|12104|BVB|STU,HOF", "조르지 마마르다슈빌리|GK|00|GE|84|88|ref,aer|22025|LIV|VAL", "조던 픽포드|GK|94|EN|84|84|kic,ref|12203|EVE|SUN,PRE", "얀 조머|GK|88|CH|83|83|ref,kic|12103||INT,BMG,BAY,BAS", "굴리엘모 비카리오|GK|96|IT|83|84|ref|22014|JUV|TOT,EMP,CAG,VEN", "야신 부누|GK|91|MA|83|83|one,ref|32014|HIL|SEV,GIR,ATM", "마누엘 노이어|GK|86|DE|83|83|kic,com|12204|BAY|S04", "닉 포프|GK|92|EN|82|82|ref,aer|12115|NEW|BUR", "루카스 슈발리에|GK|01|FR|82|87|ref|12104|PSG|LIL", "조안 가르시아|GK|01|ES|82|86|ref|22015|BAR|ESP", "알렉스 레미로|GK|95|ES|82|83|ref|22025|RSO|ATH", "안드레 오나나|GK|96|CM|80|82|kic|51015|TS|AJA,INT,MUN", "미켈레 디 그레고리오|GK|97|IT|81|82|ref|22014|BOU|JUV,MON", "바르트 페르브뤼헌|GK|02|NL|80|86|kic|12205|BHA|ANR", "마츠 셀스|GK|92|BE|80|80|ref|12114|NFO|NEW", "마르코 카르네세키|GK|00|IT|80|85|ref|22115|ATA|CRE", "알렉산더 뉘벨|GK|96|DE|80|82|ref|12205|BJK|STU,S04,BAY,ASM", "카오이민 켈러허|GK|98|IE|80|83|ref,one|12104|BRE|LIV", "딘 헨더슨|GK|97|EN|80|81|ref|12114|CRY|MUN,NFO", "베른트 레노|GK|92|DE|80|80|ref|12205|FUL|LEV,ARS,STU", "페테르 굴라치|GK|90|HU|80|80|ref|12115|VIL|RBL,LIV,RBS", "로베르트 산체스|GK|97|ES|79|81|kic|22015|COM|CHE,BHA", "케빈 트랍|GK|90|DE|79|79|ref|13214|PFC|PSG,SGE", "도미니크 리바코비치|GK|95|HR|79|79|one|22014|BAR|GIR,DZG,FEN", "우르잔 차크르|GK|96|TR|79|80|ref|22015|GAL|TS", "브라이스 삼바|GK|94|FR|79|79|ref|51014|REN|RCL,NFO", "제임스 트래퍼드|GK|02|EN|78|85|kic|12105|LEE|MCI,BUR", "주제 사|GK|93|PT|78|78|ref|22015|WOL|OLY,FCP", "아론 램스데일|GK|98|EN|78|80|kic|12114|SOU|NEW,ARS,BOU", "케일러 나바스|GK|86|CR|77|77|ref|32013|PUM|RMA,PSG,NFO", "오디세아스 블라호디모스|GK|94|GR|77|77|ref|22014|SEV|SLB,NFO", "안토니 로페스|GK|90|PT|77|77|ref|22013|ANG|FCN,OL", "일란 메슬리에|GK|00|FR|76|81|ref|45005|ARS|LEE,LOR", "스즈키 자이온|GK|02|JP|76|84|ref,aer|42005|AVL|PAR,STV,URA", "이보 그르비치|GK|96|HR|74|77|ref|22115", "조현우|GK|91|KR|72|72|ref|23004|ULS", "김승규|GK|90|KR|70|70|kic|22004|FCT|ULS,KOB", "송범근|GK|97|KR|68|71|ref|22005|JBK", "이창근|GK|93|KR|66|66|ref||DJN", "황인재|GK|94|KR|65|65|ref||POH", "양형모|GK|91|KR|64|64|han||SSB", "이광연|GK|99|KR|64|69|ref||GWN", "강현무|GK|95|KR|64|65|ref||FCS", "김준홍|GK|03|KR|63|74|ref||DCU", "반 다이크|CB|91|NL|89|89|aer,ldr,pos|36025|LIV|SOU,CEC", "윌리엄 살리바|CB|01|FR|88|91|spd,def,pos|42004|ARS|OM,OGC", "후벵 디아스|CB|97|PT|87|88|def,ldr,pos|22014|MCI|SLB", "가브리엘 마갈량이스|CB|97|BR|87|88|aer,str,def|41004|ARS|LIL", "알레산드로 바스토니|CB|99|IT|87|89|pas,def|23024|INT|ATA,PAR", "요슈코 그바르디올|CB,LB|02|HR|86|90|spd,pas,def|22104|MCI|RBL,DZG", "안토니오 뤼디거|CB|93|DE|85|85|spd,str,def|41014|RMA|CHE,ROM,STU", "마르키뉴스|CB|94|BR|85|85|spd,pos,ldr|32003|PSG|ROM,COR", "이브라히마 코나테|CB|99|FR|85|88|str,spd|51015|RMA|LIV,RBL", "크리스티안 로메로|CB|98|AR|85|86|def,aer|22003|ATM|TOT,ATA,JUV", "브레메르|CB|97|BR|85|86|str,def,aer|41024|JUV|TOR", "김민재|CB|96|KR|84|85|str,spd,def|22004|BAY|NAP,FEN,JBK", "파우 쿠바르시|CB|07|ES|84|93|pas,pos|22103|BAR", "에데르 밀리탕|CB|98|BR|84|86|spd,aer|32013|RMA|FCP,SPA", "미키 판 더 펜|CB|01|NL|84|88|spd,def|12204|TOT|WOB", "다요 우파메카노|CB|98|FR|84|86|spd,str|51013|BAY|RBL", "요나탄 타|CB|96|DE|84|84|spd,str|41005|BAY|LEV,HSV", "니코 슐로터베크|CB|99|DE|84|86|pas,def|13204|BVB|SCF,FCU", "윌리안 파초|CB|01|EC|84|88|spd,def|41003|PSG|SGE", "로날드 아라우호|CB|99|UY|83|86|spd,str|42004|LIV|BAR", "리산드로 마르티네스|CB|98|AR|83|84|pas,def|22022|MUN|AJA", "존 스톤스|CB|94|EN|83|83|pas,pos|12104|INT|MCI,EVE", "마크 게히|CB|00|EN|83|86|def,pos|41003|MCI|CRY,SWA,CHE", "마누엘 아칸지|CB|95|CH|83|83|spd,pos|41013|INT|MCI,BVB,BAS", "곤살루 이나시우|CB|01|PT|83|87|pas,def|22004|SCP", "딘 하위선|CB|05|ES|82|90|pas,aer|13105|RMA|BOU,JUV,ROM", "마테이스 더 리흐트|CB|99|NL|82|84|aer,str|12204|MUN|AJA,JUV,BAY", "에즈리 콘사|CB|97|EN|82|83|spd,def|41014|ARS|AVL,BRE", "알레산드로 부온조르노|CB|99|IT|82|85|def,aer|22015|NAP|TOR", "로뱅 르 노르망|CB|96|ES|82|82|def,aer|12114|ATM|RSO", "다니 비비안|CB|99|ES|82|84|spd,def|22014|ATH", "니콜라 밀렌코비치|CB|97|RS|82|82|aer,str|22015|NFO|FIO", "리바이 콜윌|CB|03|EN|81|87|pas|42005|CHE|BHA", "에드몽 탑소바|CB|99|BF|81|83|pas|51005|LEV|VSC", "피에로 인카피에|CB,LB|02|EC|81|86|spd,def|41004|ARS|LEV", "뱅자맹 파바르|CB,RB|96|FR|81|81|pos,def|25124|INT|OM,BAY,STU,LIL", "다비드 한츠코|CB|97|SK|81|82|def,aer|12104|ATM|FEY,FIO", "아이메릭 라포르트|CB|94|ES|81|81|pas|22114|ATH|NSR,MCI", "이니고 마르티네스|CB|91|ES|81|81|pas,def|22013|NSR|ATH,RSO,BAR", "우스만 디오망데|CB|03|CI|81|88|spd,str|51005|NFO|SCP,FCM", "무릴루|CB|02|BR|81|86|str,spd|32004|NFO|COR", "재러드 브랜스웨이트|CB|02|EN|81|87|aer,spd|32005|EVE|PSV", "레니 요로|CB|05|FR|80|89|spd,pos|42005|MUN|LIL", "웨슬리 포파나|CB|00|FR|80|84|spd,def|42015|CHE|LEI", "발데마르 안톤|CB|96|DE|80|80|def|12204|BVB|STU", "페데리코 가티|CB|98|IT|80|81|aer,str|22115|JUV|FRO", "피카요 토모리|CB|97|EN|80|81|spd|41014|MIL|CHE", "요아킴 안데르센|CB|96|DK|80|80|pas,aer|12205|FUL|CRY,OL", "막상스 라크루아|CB|00|FR|80|83|spd|41015|CHE|CRY,WOB,SOC", "안토니우 실바|CB|03|PT|80|87|pas|22004|BOU|SLB", "스벤 보트만|CB|00|NL|80|83|aer|12205|NEW|LIL,AJA", "네이선 아케|CB,LB|95|NL|80|80|def|46013|FEN|MCI,CHE,BOU", "해리 매과이어|CB|93|EN|79|79|aer,str|12115|MUN|LEI", "스테판 더 프레이|CB|92|NL|79|79|pos|12114|PAO|INT,LAZ,FEY", "조르조 스칼비니|CB|03|IT|79|87|pas|23105|ATA", "말릭 티아우|CB|01|DE|79|84|aer|42005|NEW|MIL,S04", "안드레아스 크리스텐센|CB|96|DK|79|79|pas|12204|BAR|CHE,BMG", "장클레르 토디보|CB|99|FR|79|81|spd|42005|RCL|WHU,OGC,BAR,S04", "카스텔로 뤼케바|CB|02|FR|79|85|pas|51004|RBL|OL", "자렐 콴사|CB|03|EN|78|85|spd|45005|LEV|LIV", "루카스 베랄두|CB|03|BR|78|85|pas|22004|PSG|SPA", "프란체스코 아체르비|CB|88|IT|78|78|pos|21025||INT,LAZ,MIL,SAS", "니콜라스 오타멘디|CB|88|AR|78|78|ldr,def|22023|SLB|MCI,VAL,FCP", "토마스 아라우주|CB|02|PT|78|85|spd|22014|SLB|GVI", "파비안 셰어|CB|91|CH|78|78|pas,lon|12204|NEW|DEP,HOF,BAS", "댄 번|CB|92|EN|78|78|aer|10005|NEW|BHA,FUL", "제임스 타코우스키|CB|92|EN|78|78|aer,def|12114|EVE|BUR,BRC", "압두코디르 후사노프|CB|04|UZ|78|86|spd|22004|MCI|RCL", "이타쿠라 고|CB|97|JP|78|79|pas|22004|BMG|AJA,S04", "조 고메스|CB,RB|97|EN|77|78|spd|41014|LIV|CHA", "도미야스 다케히로|CB,RB|98|JP|77|79|def|23004|CRY|AJA,ARS,BOL", "야닉 베스테르고르|CB|92|DK|76|76|aer|12205|LEI|SOU,BMG", "마치다 고키|CB|97|JP|76|77|aer|22005|HOF|USG,KSH", "이한범|CB|02|KR|70|78|aer||FCM|FCS", "조유민|CB|96|KR|69|70|def||SHJ|DJN,SFC", "김주성|CB|00|KR|69|74|pas||SFH|FCS,GCS", "권경원|CB|92|KR|68|68|pas|22004|ANY|JBK,GAM,SNM,SFC", "김영권|CB|90|KR|68|68|pas,ldr|22004|ULS|GAM", "김지수|CB|04|KR|68|80|pas||BRE|FCK,SNM", "박진섭|CB,DM|95|KR|68|68|def||ZJG|JBK,DJN", "야잔 알아랍|CB|96|JO|68|69|aer||FCS", "정승현|CB|94|KR|67|67|aer||ULS|GCS", "박승욱|CB,RB|97|KR|67|69|def||POH|GCS", "이기혁|CB,LB|00|KR|66|71|pas||GWN|SFC,JEJ", "홍정호|CB|89|KR|65|65|aer|22004|JBK|FCA", "변준수|CB|01|KR|65|72|aer||GJU|DJN", "하창래|CB|94|KR|65|65|str||NAG|POH,ICN", "김기희|CB|89|KR|64|64|pos||SEA|ULS,JBK", "임채민|CB|90|KR|63|63|aer||JEJ|SNM,GWN", "누누 멘데스|LB|02|PT|87|90|spd,def,dri|42003|PSG|SCP", "페데리코 디마르코|LB|97|IT|85|85|cro,set,lon|22122|INT|PAR", "알폰소 데이비스|LB|00|CA|84|86|spd,dri|52003|BAY|VAN", "알레한드로 그리말도|LB|95|ES|84|84|cro,set|22012|ATM|LEV,SLB", "테오 에르난데스|LB|97|FR|83|83|spd,dri|22223|HIL|RMA,RSO,ATM,MIL", "마르크 쿠쿠레야|LB|98|ES|83|84|sta,def|27112|RMA|CHE,BHA,BAR", "알레한드로 발데|LB|03|ES|82|87|spd,dri|45002|BAR", "알바로 카레라스|LB|03|ES|82|87|spd,def|23004|RMA|SLB,MUN", "앤드류 로버트슨|LB|94|SC|81|81|cro,sta|12113|TOT|LIV,HUL,DUU", "밀로시 케르케즈|LB|03|HU|81|86|spd,sta|23103|LIV|BOU", "다비드 라움|LB|98|DE|81|82|cro,sta|12203|RBL|HOF", "라파엘 게헤이루|LB,CM|93|PT|81|81|pas,cro|22011|SLB|BAY,BVB", "라얀 아이트누리|LB|01|DZ|81|84|dri,spd|32013|MCI|WOL", "페를랑 멘디|LB|95|FR|80|80|def,spd|51013|RMA|OL", "막시밀리안 미텔슈테트|LB|97|DE|80|80|cro|12203|STU|HER", "안드레아 캄비아소|LB,RB|00|IT|80|83|sta,pas|23113|JUV|BOL", "안토니 로빈슨|LB|97|US|80|80|spd,sta|42003|FUL|EVE", "데스티니 우도기|LB|02|IT|79|85|spd,str|51004|TOT|UDI", "루이스 홀|LB|04|EN|79|86|sta|12103|NEW|CHE", "마일스 루이스스켈리|LB|06|EN|79|89|pas,dri|42003|ARS", "누노 타바레스|LB|00|PT|79|81|spd,cro|52003|LAZ|ARS,SLB,OM,NFO", "이토 히로키|LB,CB|99|JP|79|81|pas,def|22004|BAY|STU", "조렐 하토|LB,CB|06|NL|79|89|pas,def|45003|CHE|AJA", "루크 쇼|LB|95|EN|78|78|cro|12113|MUN|SOU", "프란 가르시아|LB|99|ES|78|79|spd|22001|BET|RMA,RAY", "타이릭 미첼|LB|99|EN|78|79|def|42002|CRY", "뤼카 디뉴|LB|93|FR|78|78|cro,set|22013|PSG|AVL,BAR,EVE,ROM,LIL", "파트리크 도르구|LB|04|DK|78|86|spd,sta|42004|MUN|LEC", "올렉산드르 진첸코|LB|96|UA|77|77|pas|12202||AJA,NFO,ARS,MCI,PSV", "캉탱 메를랭|LB|02|FR|77|82|cro||REN|OM,FCN", "후안 미란다|LB|00|ES|77|79|cro|22003|BOL|BET,BAR,S04", "니코 오라일리|LB,CM|05|EN|77|86|pas|35005|MCI", "조르디 알바|LB|89|ES|76|76|cro,pas|22011|MIA|BAR,VAL", "벤 칠웰|LB|96|EN|75|75|cro|12103|RCS|LEI,CHE", "이태석|LB|02|KR|68|75|cro||FAK|POH,FCS", "이명재|LB|93|KR|67|67|cro||DJN|BIR,ULS", "김진수|LB|92|KR|66|66|cro|22002|FCS|HOF,NSR,JBK", "강상우|LB,RB|93|KR|66|66|cro||ULS|FCS,POH", "박민규|LB|95|KR|65|65|sta", "최우진|LB|04|KR|64|73|spd||JBK|ICN", "조현택|LB|01|KR|64|70|sta||ULS", "아슈라프 하키미|RB|98|MA|88|88|spd,cro,dri|32023|PSG|RMA,BVB,INT", "트렌트 알렉산더아놀드|RB|98|EN|85|86|pas,cro,set|31013|RMA|LIV", "쥘 쿤데|RB,CB|98|FR|85|86|spd,def|45003|BAR|SEV,BOR", "율리엔 팀버르|RB,CB|01|NL|84|87|def,dri|42002|ARS|AJA", "리스 제임스|RB|99|EN|83|85|cro,str|32003|CHE|WIG", "페드로 포로|RB|99|ES|83|84|cro,lon|22012|TOT|SCP,MCI,GIR", "제레미 프림퐁|RB,RW|00|NL|83|84|spd,dri|52002|LIV|LEV,CEC,MCI", "덴젤 둠프리스|RB|96|NL|83|83|spd,aer,str|41014|RMA|INT,PSV", "다니 카르바할|RB|92|ES|82|82|def,cro|22022|GET|RMA,LEV", "벤 화이트|RB,CB|97|EN|82|82|pas,def|12114|ARS|BHA,LEE", "마르코스 요렌테|RB,CM|95|ES|82|82|spd,sta|23114|ATM|RMA", "다니엘 무뇨스|RB|96|CO|82|82|sta,spd|32013|NFO|CRY,GNK", "조반니 디 로렌초|RB|93|IT|81|81|sta,pos|22013|NAP|EMP", "디오구 달로|RB,LB|99|PT|80|81|sta|22013|MUN|FCP,MIL", "누사이르 마즈라위|RB,LB|97|MA|80|80|def|32023|MUN|AJA,BAY", "티노 리브라멘토|RB|02|EN|80|85|spd|42003|NEW|SOU,CHE", "말로 귀스토|RB|03|FR|80|84|spd,cro|42003|CHE|OL", "콘라트 라이머|RB,CM|97|AT|80|80|sta,spd|12113|BAY|RBL", "반데르송|RB|01|BR|79|82|spd,str||ASM|GRE", "나우엘 몰리나|RB|98|AR|79|80|cro,spd|22012|ROM|ATM,UDI", "마테우스 누네스|RB,CM|98|PT|79|79|dri|32013|MCI|WOL,SCP", "올라 아이나|RB,LB|96|NG|79|79|spd|51013|NFO|CHE,TOR,FUL", "아론 완비사카|RB|97|CD|79|79|def|55003|AVL|WHU,CRY,MUN", "코너 브래들리|RB|03|NI|78|84|spd,sta|12103|LIV|BWF", "요나탕 클라우스|RB|92|FR|78|78|cro|22022|OGC|RCL,OM", "오스카 밍게사|RB,CB|99|ES|78|80|def||CRY|CEL,BAR", "리코 루이스|RB,CM|04|EN|78|85|pas|42001|MCI", "카일 워커|RB|90|EN|77|77|spd|41013|BUR|MCI,TOT,MIL", "키어런 트리피어|RB|90|EN|77|77|cro,set|12112|WOL|NEW,ATM,TOT,BUR", "루카스 바스케스|RB|91|ES|77|77|cro|22012|LEV|RMA", "제드 스펜스|RB,LB|00|EN|77|80|spd|45004|INT|TOT,MID,NFO,REN,LEE", "다비데 칼라브리아|RB|96|IT|76|76|def||PAO|MIL,BOL", "사샤 보이|RB|00|FR|76|79|spd||BAY|GAL,REN", "아르나우 마르티네스|RB|03|ES|76|82|sta||VAL|GIR", "스가와라 유키나리|RB|00|JP|76|79|cro||CAG|SVW,SOU,NAG", "에메르송 로얄|RB|99|BR|75|76|def|32003|FLA|BAR,BET,TOT,MIL", "이반 프레스네다|RB|04|ES|74|82|spd||SCP|VLD", "설영우|RB,LB|98|KR|73|75|sta|22003|FCA|CZV,ULS", "황재원|RB|02|KR|68|75|sta||DGU", "김문환|RB|95|KR|67|67|spd|22002|DJN|BUS,LAF,JBK", "최준|RB|99|KR|67|70|sta||FCS|BUS,ULS", "안현범|RB,RW|94|KR|65|65|spd||JBK|JEJ,ULS", "윤종규|RB|98|KR|65|67|sta||ULS|FCS,GCS", "김태환|RB|89|KR|64|64|spd|22003|JBK|ULS,SNM,FCS", "로드리|DM|96|ES|91|91|pas,pos,str|22014|BAR|MCI,ATM,VIL", "데클란 라이스|DM,CM|99|EN|89|90|sta,def,str|12104|ARS|WHU", "조슈아 키미히|DM,RB|95|DE|88|88|pas,cro,ldr|12102|BAY|RBL,STU", "모이세스 카이세도|DM|01|EC|87|89|def,sta|41003|CHE|BHA", "브루노 기마랑이스|DM,CM|97|BR|87|87|pas,def,sta|22123|ARS|NEW,OL", "주앙 네베스|DM,CM|04|PT|87|92|sta,def,pas|22102|PSG|SLB", "마르틴 수비멘디|DM|99|ES|86|87|pas,pos|22103|ARS|RSO", "라이언 흐라번베르흐|DM,CM|02|NL|86|89|dri,pas,str|42004|LIV|AJA,BAY", "산드로 토날리|DM,CM|00|IT|86|88|pas,sta,def|23113|TOT|NEW,MIL,BRS", "오렐리앵 추아메니|DM|00|FR|85|88|str,def,lon|41004|RMA|ASM,BOR", "하칸 찰하놀루|DM,CM|94|TR|85|85|pas,lon,set|22023|INT|MIL,LEV,HSV", "에두아르도 카마빙가|DM,CM|02|FR|84|89|dri,def,spd|45003|RMA|REN", "그라니트 자카|DM,CM|92|CH|83|83|pas,lon,ldr|21013|SUN|ARS,LEV,BMG,BAS", "마누 코네|DM,CM|01|FR|82|85|str,dri|45004|ROM|BMG", "알렉산다르 파블로비치|DM|04|DE|82|88|pas,pos|12104|BAY", "엑세키엘 팔라시오스|DM,CM|98|AR|82|83|pas,def|22013|IPS|LEV,RIV", "엘리엇 앤더슨|DM,CM|02|EN|82|86|sta,def|12103|MCI|NFO,NEW", "케프랑 튀람|DM,CM|01|FR|82|85|str,dri|42015|JUV|OGC", "모르텐 히울만|DM|99|DK|82|84|def,pas|12214|ATM|SCP,LEC", "주앙 팔리냐|DM|95|PT|81|81|def,str|22025|SLB|TOT,FUL,SCP,BAY", "유수프 포파나|DM|99|FR|81|82|def,sta|51014|SEV|MIL,ASM,RCS", "니콜로 로벨라|DM|01|IT|81|85|def,sta|23113|LAZ|JUV", "마누엘 로카텔리|DM|98|IT|81|82|pas,def|23014|JUV|MIL,SAS", "아마두 오나나|DM|01|BE|81|85|str,aer|51005|AVL|EVE,LIL", "부바카르 카마라|DM|99|FR|81|83|def,pas|51014|AVL|OM", "아담 워튼|DM|04|EN|81|89|pas,cre|13103|CRY|BLA", "카세미루|DM|92|BR|80|80|def,aer|31014|MIA|MUN,RMA,FCP,SPA", "토마스 파티|DM|93|GH|80|80|def,pas|51014|SHB|VIL,ARS,ATM", "로베르트 안드리히|DM|94|DE|80|80|def,lon|10024|LEV|FCU", "코비 마이누|DM,CM|05|EN|79|88|dri,pas|42003|MUN", "로메오 라비아|DM|04|BE|79|86|pas,def|52003|CHE|SOU", "안드레|DM|01|BR|79|83|def|42002|WOL|FLU", "마르크 카사도|DM|03|ES|79|84|def,pas||DEP|BAR", "플로렌티누 루이스|DM|99|PT|79|81|def|51014|IPS|BUR,SLB,ASM", "모리타 히데마사|DM,CM|95|JP|79|79|pas,def||HUL|SCP,SCL,KAW", "마르첼로 브로조비치|DM|92|HR|78|78|pas,sta|12113|NSR|INT,DZG", "소피앙 암라바트|DM|96|MA|78|78|def|30024|AJA|BET,FIO,MUN,FEN", "엔도 와타루|DM|93|JP|77|77|def,sta|22003|LIV|STU", "조르지뉴|DM|91|IT|77|77|pas,set|22013|FLA|CHE,NAP,ARS", "이드리사 게예|DM|89|SN|77|77|def,sta|50012|ADI|EVE,PSG,AVL,LIL", "사노 가이슈|DM|00|JP|77|81|sta,def||M05|KSH", "칼빈 필립스|DM|95|EN|72|72|def|36013|SHU|MCI,LEE,WHU", "백승호|DM,CM|97|KR|72|73|pas,set|22003|BIR|GIR,JBK", "박용우|DM|93|KR|69|69|def|22004|AIN|ULS,FCS", "원두재|DM|97|KR|68|69|def", "정호연|DM,CM|00|KR|68|74|pas,sta||MNU|GJU", "이순민|DM|94|KR|67|67|sta,def||DJN|GJU", "권혁규|DM|01|KR|66|73|str||FCN|CEC,BUS", "손준호|DM|92|KR|66|66|pas|22003", "한국영|DM|90|KR|64|64|def||JBK|GWN,GHF", "페드리|CM|02|ES|91|93|pas,cre,dri|22002|BAR|LPA", "주드 벨링엄|CM,AM|03|EN|90|93|fin,dri,str|31004|RMA|BVB,BIR", "비티냐|CM|00|PT|90|91|pas,dri,cre|22102|PSG|FCP,WOL", "페데리코 발베르데|CM|98|UY|89|90|sta,lon,spd|22103|RMA|DEP", "니콜로 바렐라|CM|97|IT|87|87|sta,pas,lon|22012|INT|CAG", "알렉시스 맥알리스터|CM|98|AR|87|87|pas,sta,set|12313|LIV|BHA,BOC", "프렝키 더 용|CM|97|NL|87|87|dri,pas|13203|BAR|AJA", "도미니크 소보슬라이|CM,AM|00|HU|86|88|lon,sta,set|23104|LIV|RBL,RBS", "스콧 맥토미니|CM|96|SC|86|86|fin,aer,str|12114|NAP|MUN", "티자니 레인더르스|CM|98|NL|86|87|dri,fin,sta|32003|QAD|MCI,MIL", "엔소 페르난데스|CM|01|AR|85|88|pas,lon|22003|MCI|CHE,SLB,RIV", "케빈 더 브라위너|CM,AM|91|BE|85|85|pas,cre,cro|12303|NAP|MCI,WOB,CHE,GNK,SVW", "베르나르두 실바|CM,RW|94|PT|85|85|dri,sta,pas|23022|RMA|MCI,ASM,SLB", "파비안 루이스|CM|96|ES|85|85|pas,lon|23024|PSG|NAP,BET", "유리 틸레만스|CM|97|BE|84|84|pas,lon|22013|MUN|AVL,LEI,ASM,ANR", "가비|CM|04|ES|83|89|sta,def,dri|22102|BAR", "페르민 로페스|CM,AM|03|ES|83|88|fin,lon|22002|BAR", "미켈 메리노|CM|96|ES|83|83|aer,str|23024|ARS|RSO,NEW,BVB", "워렌 자이르에메리|CM|06|FR|83|91|sta,pas|42003|PSG", "아드리앵 라비오|CM|95|FR|83|83|str,sta|17114|MIL|OM,JUV,PSG", "에데르송 시우바|CM|99|BR|83|84|sta,str|32013|ATA|COR", "잠보 앙귀사|CM|95|CM|83|83|str,sta|52014|NAP|FUL,OM", "마테오 코바치치|CM|94|HR|82|82|dri,pas|22113|MCI|CHE,RMA,INT,DZG", "루카스 파케타|CM,AM|97|BR|82|82|dri,fla|32013|FLA|WHU,OL,MIL", "스타니슬라프 로보트카|CM,DM|94|SK|82|82|pas,dri|11111|NAP|CEL", "레온 고레츠카|CM|95|DE|82|82|str,aer,fin|12104|AVL|BAY,S04", "안젤로 슈틸러|CM,DM|01|DE|82|85|pas|12103|STU|HOF,BAY", "로드리고 데 파울|CM|94|AR|82|82|sta,pas|22023|MIA|ATM,UDI,VAL", "커티스 존스|CM|01|EN|81|83|dri,pas|42004|INT|LIV", "퇸 코프메이너르스|CM|98|NL|81|82|lon,pas|12204|JUV|ATA", "다비데 프라테시|CM|99|IT|81|83|fin,sta|22113|LAZ|INT,SAS", "파블로 바리오스|CM|03|ES|81|86|pas,sta||ATM", "일카이 귄도안|CM|90|DE|80|80|pas,cre|22013|GAL|MCI,BAR,BVB", "존 맥긴|CM|94|SC|80|80|sta,str|11113|AVL|HIB,STM", "코너 갤러거|CM|00|EN|80|81|sta|12103|TOT|ATM,CHE,CRY", "조엘린통|CM|96|BR|80|80|str,sta|42014|NEW|HOF", "주앙 고메스|CM,DM|01|BR|80|83|def,sta|32002|AVL|WOL,FLA", "피오트르 지엘린스키|CM|94|PL|80|80|dri,pas|12203|INT|NAP,UDI", "마르셀 자비처|CM|94|AT|80|80|lon,sta|12113|BVB|RBL,BAY,MUN", "펠릭스 은메차|CM|00|DE|80|83|dri,str|42004|BVB|WOB", "브라이스 멘데스|CM,AM|97|ES|80|80|lon||CLB|RSO,CEL", "은골로 캉테|CM,DM|91|FR|79|79|sta,def|51001|ITT|CHE,LEI", "로렌초 펠레그리니|CM,AM|96|IT|79|79|set|22014|ROM|SAS", "파스칼 그로스|CM|91|DE|79|79|pas,set|12113|BHA|BVB,HOF", "빌리 길모어|CM,DM|01|SC|78|81|pas|12101|NAP|CHE,BHA", "하비 엘리엇|CM,AM|03|EN|78|84|cre|13101|VAL|AVL,LIV,FUL", "마르텐 더 룬|CM,DM|91|NL|78|78|def,sta|12204|ROM|ATA,MID", "헨리크 미키타리안|CM|89|AM|78|78|pas|22013|INT|BVB,MUN,ARS,ROM", "루카스 베리발|CM|06|SE|78|88|dri|13204|TOT|DJU", "카를로스 솔레르|CM|97|ES|78|78|set||RSO|VAL,PSG,WHU", "코케|CM|92|ES|78|78|pas,ldr|22012|ATM", "산데르 베르게|CM,DM|98|NO|78|78|str|12205|FUL|BUR,GNK", "카마다 다이치|CM,AM|96|JP|78|78|cre|23003|CRY|SGE,LAZ", "다나카 아오|CM|98|JP|78|80|sta||LEE|F95,KAW", "메이슨 마운트|CM,AM|99|EN|77|79|sta|12113|MUN|CHE", "더글라스 루이스|CM|98|BR|77|78|pas,set|32003|JUV|NFO,AVL", "하타테 레오|CM|97|JP|77|78|dri||CEC|KAW", "황인범|CM|96|KR|77|77|pas,sta|22003|FEY|OLY,DJN,CZV,VAN,FCS", "아치 그레이|CM,RB|06|EN|75|86|pas|12104|TOT|LEE", "홍현석|CM,AM|99|KR|72|75|sta|22003|FCM|FCN,M05", "오베르단|CM,DM|95|BR|69|69|sta,def||POH", "김진규|CM|97|KR|68|69|pas||JBK|BUS,GCS", "고승범|CM|94|KR|68|68|sta||ULS|SSB,GCS,DGU", "보야니치|CM|94|SE|68|68|pas||ULS", "이영재|CM|94|KR|67|67|set||JBK|SFC,GWN,ULS,GCS", "김동현|CM,DM|97|KR|66|67|def||GWN|SNM,GCS", "강상윤|CM|04|KR|66|76|sta||JBK|SFC,BUS", "한찬희|CM|97|KR|65|66|lon||POH|FCS,JNM,GCS", "윤빛가람|CM|90|KR|65|65|set,pas||SFC|JEJ,ULS,SNM,GCS", "기성용|CM|89|KR|65|65|pas,lon|22014|POH|FCS,CEC,SUN,NEW,SWA,MLL", "이승원|CM|03|KR|64|73|pas||GCS|GWN", "황도윤|CM|03|KR|64|73|sta||FCS", "이수빈|CM|00|KR|64|68|pas||JBK|POH", "자말 무시알라|AM|03|DE|89|93|dri,fla,fin|35003|BAY", "플로리안 비르츠|AM|03|DE|89|93|cre,dri,pas|12102|LIV|LEV", "마르틴 외데고르|AM|98|NO|87|88|cre,pas,set|13203|ARS|RMA,RSO", "브루누 페르난데스|AM|94|PT|87|87|cre,lon,set|23113|MUN|SCP,UDI,SAM", "콜 파머|AM,RW|02|EN|87|91|fin,cre,set|12204|CHE|MCI", "필 포든|AM,RW|00|EN|86|88|dri,fin|11102|MCI", "다니 올모|AM|98|ES|85|85|dri,fin|22113|BAR|RBL,DZG", "에베레치 에제|AM,LW|98|EN|85|85|dri,fla,lon|42013|ARS|CRY,QPR", "사비 시몬스|AM,LW|03|NL|84|89|dri,cre|35002|TOT|PSG,PSV,RBL", "라얀 셰르키|AM,RW|03|FR|84|89|fla,cre,dri|32012|MCI|OL", "모건 로저스|AM|02|EN|83|87|str,dri|32004|CHE|AVL,MID,MCI", "모건 깁스화이트|AM|00|EN|83|85|cre,sta|32003|NFO|WOL", "파울로 디발라|AM,ST|93|AR|83|83|fla,set,fin|22002|ROM|JUV", "앙투안 그리즈만|AM,ST|91|FR|83|83|cre,fin,sta|13212|ORL|ATM,BAR,RSO", "케난 일디즈|AM,LW|05|TR|83|90|dri,fla|23003|JUV", "아르다 귈러|AM,RW|05|TR|83|91|cre,lon,set|23002|RMA|FEN", "니코 파스|AM|04|AR|83|90|cre,lon|23103|COM|RMA", "샤를 데 케텔라에르|AM,ST|01|BE|83|85|cre,dri|13204|ATA|MIL", "제임스 매디슨|AM|96|EN|82|82|cre,set|12112|TOT|LEI", "율리안 브란트|AM|96|DE|82|82|cre,pas|13204|AJA|BVB,LEV", "이강인|AM,RW|01|KR|82|86|cre,dri,set|23002|ATM|PSG,MLL,VAL", "이스코|AM|92|ES|81|81|dri,cre|22022|BET|RMA,SEV,VAL", "크리스토퍼 은쿤쿠|AM,ST|97|FR|81|82|fin,dri|46002|RBL|MIL,PSG,CHE", "마그네스 아클리우슈|AM,RW|02|FR|80|85|cre||PSG|ASM", "마테오 파살리치|AM,CM|95|HR|80|80|fin|12104|ATA|CHE,MIL", "자코모 라스파도리|AM,ST|00|IT|79|81|fin|22101|ATA|ATM,NAP,SAS", "안드레이 크라마리치|AM,ST|91|HR|79|79|fin,cre|12112|HOF|LEI", "미나미노 다쿠미|AM,LW|95|JP|79|79|fin,sta||ASM|LIV,RBS,SOU", "엔조 르페|AM,CM|99|FR|78|80|cre||SUN|ROM,REN", "루카 수치치|AM,CM|02|HR|78|83|lon||RSO|RBS", "이재성|AM,CM|92|KR|78|78|sta,pos|22003|M05|JBK", "토마스 뮐러|AM|89|DE|77|77|pos,cre|12104|VAN|BAY", "에밀 스미스 로우|AM|00|EN|77|80|dri|13103|FUL|ARS", "하메스 로드리게스|AM|91|CO|75|75|cre,set|22013|MNU|RMA,BAY,EVE,ASM,FCP", "이동경|AM|97|KR|72|72|lon,set||ULS|GCS,S04", "배준호|AM,LW|03|KR|72|81|dri||STK|DJN", "세징야|AM|89|BR|70|70|set,cre,lon|32012|DGU", "제시 린가드|AM|92|EN|70|70|sta,fin|42012|FCS|MUN,WHU,NFO", "이승우|AM,LW|98|KR|68|69|dri,fla|22002|JBK|SFC", "김대원|AM,LW|97|KR|67|67|set||GWN|DGU,GCS", "이청용|AM,RW|88|KR|64|64|cre|22003|ULS|BWF,CRY,FCS", "비니시우스 주니오르|LW|00|BR|91|92|spd,dri,fla|42003|RMA|FLA", "흐비차 크바라츠헬리아|LW|01|GE|88|89|dri,fla,fin|23123|PSG|NAP", "하파엘 레앙|LW|99|PT|86|87|spd,dri,str|42004|GAL|MIL,LIL,SCP", "니코 윌리엄스|LW,RW|02|ES|86|89|spd,dri|42003|ATH", "루이스 디아스|LW|97|CO|86|86|spd,dri,sta|32012|BAY|FCP,LIV", "데지레 두에|LW,AM|05|FR|86|93|dri,fla,fin|42003|PSG|REN", "코디 각포|LW,ST|99|NL|85|86|fin,lon|32004|LIV|PSV", "브래들리 바르콜라|LW|02|FR|85|89|spd,dri|42003|LIV|PSG,OL", "아데몰라 루크먼|LW,ST|97|NG|85|85|fin,spd,dri|51002|ATM|ATA,EVE,LEI,RBL,FUL", "손흥민|LW,ST|92|KR|84|84|fin,spd,lon|23003|LAF|TOT,LEV,HSV", "크리스천 풀리식|LW,RW|98|US|84|84|dri,fin,spd|12102|MIL|CHE,BVB", "가브리엘 마르티넬리|LW|01|BR|83|85|spd,sta|22003|HIL|ARS,ITU", "마커스 래시포드|LW,ST|97|EN|83|83|spd,fin|42013|MUN|BAR,AVL", "앤서니 고든|LW|01|EN|83|85|spd,sta|12203|BAR|NEW,EVE", "알렉스 바에나|LW,AM|01|ES|83|85|cre,set|22102|ATM|VIL,GIR", "미켈 오야르사발|LW,ST|97|ES|83|83|fin,cre|22003|RSO", "레안드로 트로사르|LW,AM|94|BE|82|82|fin,dri|12112|BJK|ARS,BHA,GNK", "미토마 가오루|LW|97|JP|82|82|dri,spd|23003|BHA|USG,KAW", "페드루 네투|LW,RW|00|PT|82|84|spd,cro|22012|CHE|WOL", "킹슬레 코망|LW,RW|96|FR|81|81|spd,dri|42003|NSR|BAY,JUV,PSG", "사비뉴|LW,RW|04|BR|81|87|spd,dri|42002|TOT|MCI,GIR", "카림 아데예미|LW,ST|02|DE|81|85|spd|42003|BAR|BVB,RBS", "잭 그릴리쉬|LW|95|EN|80|80|dri,cre|13113|EVE|AVL,MCI", "알레한드로 가르나초|LW|04|AR|80|86|spd,dri|22203|AVL|CHE,MUN", "네이마르|LW,AM|92|BR|80|80|fla,dri,cre|33012|SAN|BAR,PSG,HIL", "세르주 그나브리|LW,RW|95|DE|80|80|fin,spd|42012|BAY|ARS,SVW,HOF", "제이미 기튼스|LW|04|EN|80|87|spd,dri|45002|CHE|BVB", "마티아 자카니|LW|95|IT|80|80|dri,fin||LAZ|VER", "도디 루케바키오|LW,ST|97|BE|80|80|spd,fin|52014|SLB|SEV,WOB", "제이든 산초|LW,RW|00|EN|79|80|dri,cre|42003||AVL,BVB,MUN,CHE", "주앙 펠릭스|LW,AM|99|PT|79|81|fla,dri|23103|NSR|ATM,SLB,CHE,BAR,MIL", "페데리코 키에사|LW,RW|97|IT|79|79|spd,dri|23112|LIV|JUV,FIO", "사디오 마네|LW|92|SN|78|78|spd,fin|51012|NSR|LIV,BAY,SOU,RBS", "마에다 다이젠|LW,ST|97|JP|78|78|spd,sta|20002|IPS|CEC,JYM,MTM", "황희찬|LW,ST|96|KR|77|77|spd,str|22003|S04|WOL,RBL,RBS,HSV", "안수 파티|LW|02|ES|77|81|fin|42002|ASM|BAR,BHA", "나카무라 게이토|LW|00|JP|77|80|fin||SDR|LSK,GAM", "이반 페리시치|LW|89|HR|76|76|cro,sta|12114|PSV|INT,BAY,TOT,BVB,WOB", "라힘 스털링|LW,RW|94|EN|75|75|spd|41011||FEY,CHE,LIV,MCI,ARS", "정우영|LW,RW|99|KR|72|74|sta||FCU|STU,SCF,BAY", "엄지성|LW|02|KR|70|76|spd,dri||SWA|GJU", "전진우|LW,ST|99|KR|70|72|fin,dri||JBK|SSB,GCS", "안데르손|LW,AM|98|BR|70|71|dri,cre||FCS|SFC", "제르소|LW|91|GW|69|69|spd||ICN|JEJ", "나상호|LW|96|KR|68|68|spd||MAC|FCS,GJU,FCT", "송민규|LW|99|KR|68|70|dri||JBK|POH", "루빅손|LW|93|SE|68|68|spd,sta||ULS", "문선민|LW|92|KR|66|66|spd||FCS|JBK,ICN,GCS", "완델손|LW,LB|89|BR|66|66|cro||POH|JNM,DJN", "라민 야말|RW|07|ES|92|96|dri,cre,fla|32003|BAR", "우스만 뎀벨레|RW,ST|97|FR|91|91|dri,spd,fin|42003|PSG|BAR,BVB,REN", "모하메드 살라|RW|92|EG|89|89|fin,spd,cre|35023|TS|LIV,CHE,ROM,FIO,BAS", "부카요 사카|RW|01|EN|89|91|dri,cre,fin|41003|ARS", "하피냐|RW,LW|96|BR|89|89|fin,sta,cro|32012|BAR|LEE,REN,SCP", "마이클 올리세|RW,AM|01|FR|88|90|cre,dri,set|32003|BAY|CRY", "호드리구|RW,LW|01|BR|85|87|dri,fin|32002|RMA|SAN", "브라이언 음뵈모|RW,ST|99|CM|85|85|fin,spd|41012|MUN|BRE", "리오넬 메시|RW,AM|87|AR|84|84|cre,dri,fin,set|22121|MIA|BAR,PSG", "앙투안 세메뇨|RW,LW|00|GH|84|85|str,fin,spd|42003|MCI|BOU", "재로드 보웬|RW|96|EN|83|83|fin,sta|12112|WHU|HUL", "제레미 도쿠|RW,LW|02|BE|83|86|dri,spd|51002|MCI|REN,ANR", "페란 토레스|RW,ST|00|ES|83|83|fin,pos|22013|PSG|BAR,MCI,VAL", "데얀 쿨루셉스키|RW,AM|00|SE|83|84|str,cre|13114|TOT|JUV,PAR,ATA", "모하메드 쿠두스|RW,AM|00|GH|82|84|dri,str|52013|TOT|AJA,WHU", "레로이 자네|RW,LW|96|DE|82|82|spd,dri|35013|GAL|MCI,S04,BAY", "아마드 디알로|RW|02|CI|82|86|dri,fin|52002|MUN|ATA", "에스테방 윌리앙|RW|07|BR|82|93|dri,fla|32002|CHE|PAL", "구보 다케후사|RW,AM|01|JP|82|84|dri,cre||RSO|RMA,VIL,MLL,FCT", "일리망 은디아예|RW,LW|00|SN|82|83|dri|45003|MCI|EVE,OM", "노니 마두에케|RW|02|EN|81|85|spd,dri|45003|ARS|CHE,PSV", "마테오 폴리타노|RW|93|IT|81|81|dri,cro|21011|NAP|INT,SAS", "리카르도 오르솔리니|RW|97|IT|81|81|fin,lon|22113|BOL|ATA,JUV", "프란시스코 콘세이상|RW|02|PT|81|85|dri,spd|22001|JUV|FCP,AJA", "브라힘 디아스|RW,AM|99|MA|81|81|dri,fla|32011|RMA|MCI,MIL", "이스마일라 사르|RW|98|SN|81|81|spd,fin|52004|CRY|OM,REN", "안토니|RW|00|BR|80|81|dri,lon|32002|BET|AJA,MUN,SPA", "프랑코 마스탄투오노|RW,AM|07|AR|80|92|cre,lon|23103|FIO|RMA,RIV", "도안 리츠|RW|98|JP|80|80|dri,lon||SGE|SCF,GAM,PSV", "무사 디아비|RW|99|FR|80|80|spd|52002|ITT|LEV,AVL,PSG", "예레미 피노|RW|02|ES|80|84|dri||CRY|VIL", "브레넌 존슨|RW|01|WA|80|82|spd,fin|42003|EVE|CRY,TOT,NFO", "요한 바카요코|RW|03|BE|79|85|dri|52003|RBL|PSV", "제이컵 머피|RW|95|EN|79|79|cro,spd|12113|NEW|NOR,SHW", "앙헬 디 마리아|RW|88|AR|78|78|cre,cro|22013|ROS|RMA,MUN,PSG,JUV,SLB", "리야드 마레즈|RW|91|DZ|78|78|fla,dri|32013|AHL|MCI,LEI", "이토 준야|RW|93|JP|78|78|spd,cro||GNK|SDR", "해리 윌슨|RW|97|WA|78|78|lon,set|12102|LEE|FUL,LIV", "티모시 웨아|RW,RB|00|US|77|78|spd|42003|OM|JUV,LIL,PSG,CEC", "플로리앙 토뱅|RW|93|FR|76|76|lon|22113|RCL|OM,NEW", "양민혁|RW|06|KR|70|82|dri,spd||WES|PMP,TOT,QPR,GWN", "아사니|RW|95|AL|70|70|lon,dri||GJU", "엄원상|RW|99|KR|69|71|spd||ULS|GJU", "정승원|RW,CM|97|KR|68|68|sta||FCS|DGU,SSB,SFC", "이희균|RW,AM|98|KR|67|68|dri||ULS|GJU", "이동준|RW|97|KR|66|66|spd||JBK|ULS,BUS,GCS", "정재희|RW|94|KR|66|66|spd||POH|JNM,GCS", "윤도영|RW|06|KR|65|79|dri||EXC|DJN,BHA", "김인성|RW|89|KR|64|64|spd||SEL|ULS,POH,SNM,JBK,ICN", "킬리안 음바페|ST,LW|98|FR|93|93|spd,fin,dri|41003|RMA|PSG,ASM", "엘링 홀란|ST|00|NO|92|93|fin,str,spd|16205|MCI|BVB,RBS", "해리 케인|ST|93|EN|91|91|fin,pas,lon|12114|BAY|TOT", "라우타로 마르티네스|ST|97|AR|88|88|fin,str,sta|22012|INT|RCA", "알렉산데르 이사크|ST|99|SE|88|89|fin,dri,spd|42004|LIV|NEW,RSO,BVB", "훌리안 알바레스|ST|00|AR|88|89|fin,sta,lon|22102|ATM|MCI,RIV", "빅터 오시멘|ST|98|NG|86|86|fin,aer,spd|52204|GAL|NAP,LIL", "빅토르 요케레스|ST|98|SE|86|86|fin,str,spd|22114|ARS|SCP,BHA", "로베르트 레반도프스키|ST|88|PL|85|85|fin,pos,aer|12104|CHF|BAR,BAY,BVB", "위고 에키티케|ST|02|FR|85|88|dri,fin,spd|42004|LIV|SGE,PSG,SDR", "마르쿠스 튀람|ST|97|FR|85|85|str,spd,fin|41014|INT|BMG", "세루 기라시|ST|96|GN|85|85|fin,aer|52014|BVB|STU,REN", "마테우스 쿠냐|ST,AM|99|BR|85|85|dri,lon,fin|35013|MUN|ATM,RBL,WOL", "주앙 페드루|ST,AM|01|BR|84|86|dri,fin|32003|CHE|BHA,FLU", "모이스 킨|ST|00|IT|84|85|fin,spd,str|52003|COM|FIO,JUV,EVE,PSG", "오마르 마르무시|ST,LW|99|EG|84|85|spd,fin,lon|32013|TOT|MCI,SGE,WOB,STU", "올리 왓킨스|ST|95|EN|83|83|fin,spd|41013|HIL|AVL,BRE,EXE", "카이 하베르츠|ST,AM|99|DE|83|83|aer,pos|12104|ARS|LEV,CHE", "벤야민 셰슈코|ST|03|SI|83|88|aer,spd,fin|12105|MUN|RBL,RBS", "두샨 블라호비치|ST|00|RS|83|84|fin,str|12114|BJK|JUV,FIO", "마테오 레테기|ST|99|IT|83|83|fin,aer|22014|QAD|ATA,BOC", "조너선 데이비드|ST|00|CA|83|83|fin,pos|52003|ATM|JUV,LIL", "닉 볼테마데|ST|02|DE|82|87|dri,aer|13205|JUV|NEW,STU,SVW", "로멜루 루카쿠|ST|93|BE|82|82|str,fin|51015|FEN|NAP,CHE,INT,MUN,EVE,ROM,ANR", "로이스 오펜다|ST|00|BE|82|83|spd,fin|52003|OL|JUV,RBL,RCL", "알렉산데르 쇠를로트|ST|95|NO|82|82|aer,str,fin|12215|ATM|RSO,RBL,VIL", "곤살루 하무스|ST|01|PT|82|84|fin,sta|22004|MIL|PSG,SLB", "장필리프 마테타|ST|97|FR|82|82|str,fin|51015|CRY|M05", "요안 위사|ST,LW|96|CD|82|82|fin,spd|51013|NEW|BRE", "파트리크 시크|ST|96|CZ|82|82|fin,aer|13105|LEV|ROM,RBL", "도미닉 솔랑케|ST|97|EN|81|81|fin,sta|42014|TOT|BOU,LIV,CHE", "니콜라 잭슨|ST|01|SN|81|83|spd|55004|AVL|BAY,CHE,VIL", "아요세 페레스|ST,AM|93|ES|81|81|fin||VIL|BET,NEW,LEI", "다르윈 누녜스|ST|99|UY|80|81|spd,str|26014|HIL|LIV,SLB", "랑달 콜로 무아니|ST|98|FR|80|80|spd|52004|JUV|TOT,PSG,SGE,FCN", "알렉산다르 미트로비치|ST|94|RS|80|80|aer,fin|21014|RYN|HIL,FUL,NEW,ANR", "아르템 도우비크|ST|97|UA|80|80|str,fin|12214|BOL|ROM,GIR", "크리스티아누 호날두|ST|85|PT|80|80|fin,aer,lon|22004|NSR|MUN,RMA,JUV,SCP", "카림 벤제마|ST|87|FR|80|80|fin,cre|31024|ITT|RMA,OL", "이반 토니|ST|96|EN|80|80|aer,set,fin|41013|AHL|BRE", "크리스 우드|ST|91|NZ|80|80|aer,fin|12115|NFO|BUR,LEE,NEW", "사무 아게호와|ST|04|ES|80|87|aer,str|52005|FCP|ATM", "빅토르 보니페이스|ST|00|NG|80|82|str,dri|51015|LEV|SVW", "니클라스 퓔크루크|ST|93|DE|79|79|aer,fin|12114|SVW|MIL,WHU,BVB", "팀 클라인딘스트|ST|95|DE|79|79|aer|12205|BMG|HEI,SCF", "조슈아 지르크제이|ST,AM|01|NL|79|82|dri,cre|45015|MUN|BOL,BAY,PAR", "알바로 모라타|ST|92|ES|79|79|aer,pos|22024|LEG|COM,GAL,RMA,JUV,CHE,ATM,MIL", "잔루카 스카마카|ST|99|IT|79|80|aer,lon|21015|ATA|WHU,SAS", "폴라린 발로건|ST|01|US|79|81|spd,fin|42003|ASM|ARS,SDR,MID", "리암 델랍|ST|03|EN|79|85|str,spd|12104|NFO|CHE,MCI,STK", "히샬리송|ST|97|BR|79|79|aer,sta|32003|TOT|EVE,FLU", "라스무스 호일룬|ST|03|DK|79|85|spd,str|12205|NAP|MUN,ATA", "우에다 아야세|ST|98|JP|79|80|aer,fin||FEY|CRK,KSH", "가브리엘 제주스|ST|97|BR|78|78|dri,sta|32012|BAR|ARS,MCI,PAL", "멤피스 데파이|ST|94|NL|78|78|fla,set|42012|COR|MUN,OL,BAR,ATM,PSV", "엔드릭|ST|06|BR|78|89|fin,str|42002|RMA|OL,PAL", "비토르 호키|ST|05|BR|78|86|spd|42002|PAL|BAR,BET", "도미닉 칼버트르윈|ST|97|EN|77|77|aer|42004|LEE|EVE", "대니 웰벡|ST|90|EN|77|77|pos|41014|CHE|BHA,MUN,ARS", "바우트 베호르스트|ST|92|NL|76|76|aer|12115|AJA|WOB,BUR,MUN,BJK", "치로 임모빌레|ST|90|IT|76|76|fin|22103||PFC,BOL,BJK,LAZ,BVB,SEV,TOR,JUV", "피에르에메리크 오바메양|ST|89|GA|76|76|spd,fin|42014|DEP|OM,QAD,ARS,BVB,BAR,CHE", "에반 퍼거슨|ST|04|IE|76|84|fin|12104|BHA|ROM,WHU", "후루하시 교고|ST|95|JP|76|76|pos,fin||BIR|CEC,REN,KOB", "호셀루|ST|90|ES|75|75|aer|22015|GHF|RMA,NEW,STK", "루이스 수아레스|ST|87|UY|75|75|fin|22013|MIA|BAR,LIV,ATM,AJA", "칼럼 윌슨|ST|92|EN|75|75|fin|41013|BRE|WHU,NEW,BOU", "에딘 제코|ST|86|BA|74|74|aer|12105|S04|FIO,MCI,ROM,INT,WOB,FEN", "오현규|ST|01|KR|74|78|str,fin|22004|BJK|GNK,CEC,SSB", "조규성|ST|98|KR|72|73|aer|23004|FCM|JBK,GCS", "무고사|ST|92|ME|70|70|fin||ICN|KOB", "콤파뇨|ST|96|IT|70|70|aer,fin||JBK", "말컹|ST|94|BR|70|70|str,aer,fin|51015|ULS", "주민규|ST|90|KR|69|69|fin,pos||DJN|ULS,JEJ,SEL,GCS", "오세훈|ST|99|KR|69|71|aer|22005|MAC|ULS,SSP,GCS", "이호재|ST|00|KR|69|73|aer,fin||POH", "일류첸코|ST|90|DE|68|68|fin,aer|12204|SSB|FCS,JBK,POH", "티아고|ST|93|BR|68|68|fin||JBK|DJN", "싸박|ST|97|SY|68|69|fin||SFC", "모따|ST|96|BR|68|68|aer||ANY", "이영준|ST|03|KR|67|76|aer||GCZ|SFC,GCS", "허율|ST|01|KR|65|70|aer||ULS|GJU", "안드리 루닌|GK|99|UA|84|84|ref,one||RMA|OVI,VLD,LEG,ZOR,DNI", "케파 아리사발라가|GK|94|ES|80|80|ref||ARS|BOU,RMA,CHE,ATH", "후안 무소|GK|94|AR|80|80|ref||ATM|ATA,UDI", "보이치에흐 슈체스니|GK|90|PL|82|82|ref,com||BAR|JUV,ROM,ARS,BRE", "알바로 바예스|GK|97|ES|79|80|ref||BET|LPA", "다비드 소리아|GK|93|ES|81|81|ref||GET|SEV", "루이스 주니오르|GK|01|BR|80|84|ref,one||VIL|FAM", "아우구스토 바타야|GK|96|AR|79|79|ref||RAY|RIV", "마이크 펜더스|GK|05|BE|76|87|ref,aer||CHE|RCS,GNK", "세네 라먼스|GK|02|BE|82|87|ref,aer||MUN|RAF,BRU", "로빈 루프스|GK|03|NL|81|86|ref||SUN|NEC", "조르제 페트로비치|GK|99|RS|80|82|ref||BOU|RCS,CHE,NER", "안토닌 킨스키|GK|03|CZ|78|85|kic||TOT|SLP", "루카시 호르니체크|GK|02|CZ|79|84|ref||NEW|BRG", "필립 요르겐센|GK|02|DK|77|82|kic||RCS|CHE,VIL", "헤로니모 룰리|GK|92|AR|80|80|ref||MCI|OM,AJA,VIL,RSO", "밀레 스빌라르|GK|99|RS|85|87|ref,one||ROM|SLB,ANR", "알렉스 메렛|GK|97|IT|81|81|ref||NAP|UDI", "바냐 밀린코비치사비치|GK|97|RS|81|81|one,kic||NAP|TOR", "이반 프로베델|GK|94|IT|80|80|ref||INT|LAZ,SPE", "다비드 데 헤아|GK|90|ES|82|82|ref,one||FIO|MUN,ATM", "장 뷔테|GK|95|FR|80|80|ref||COM|RAF,LIL", "우카시 스코룹스키|GK|91|PL|79|79|ref||BOL|ROM,EMP", "엘리아 카프릴레|GK|01|IT|80|84|ref,one||CAG|EMP,NAP", "블라디미로 팔코네|GK|95|IT|79|79|ref||LEC|SAM", "카밀 그라바라|GK|99|PL|79|81|ref||JUV|WOB,CPH,LIV", "요나스 우르비히|GK|03|DE|79|87|ref,kic||BAY|KOE", "마르크 플레컨|GK|93|NL|80|80|kic,ref||LEV|BRE,SCF", "노아 아투볼루|GK|02|DE|80|85|ref||SGE|SCF", "카우아 산투스|GK|03|BR|77|84|ref||SGE|FLA", "올리버 바우만|GK|90|DE|82|82|ref||HOF|SCF", "마르턴 반더부르트|GK|02|BE|79|85|ref||RBL|GNK", "데니스 자이먼|GK|05|DE|77|86|ref||STU|PAD", "마트베이 사포노프|GK|99|RU|81|83|ref||PSG|KRA", "로뱅 리세르|GK|04|FR|80|87|ref||RCL|RCS", "베르케 외제르|GK|00|TR|79|83|ref,kic||LIL|EYP,FEN", "기욤 레스트|GK|05|FR|79|87|ref||TFC", "크리스토스 만다스|GK|01|GR|78|82|ref||LAZ", "루카스 흐라데키|GK|89|FI|79|79|ref||ASM|LEV,SGE,BRO", "콘스탄티노스 촐라키스|GK|02|GR|78|83|ref||HUL|OLY", "미오 바크하우스|GK|04|DE|78|85|ref||SCF|SVW", "라울 아센시오|CB|03|ES|79|85|def,str||RMA", "에릭 가르시아|CB,RB|01|ES|82|84|pas,pos||BAR|MCI,GIR", "제라르 마르틴|LB,CB|02|ES|79|82|def||BAR", "크리스티안 모스케라|CB|04|ES|80|87|spd,def||ARS|VAL", "파우 토레스|CB|97|ES|82|82|pas||AVL|VIL", "테일러 하우드벨리스|CB|02|EN|78|82|def||AVL|SOU,MCI,BUR,STK,ANR", "제임스 힐|CB|02|EN|78|82|def||BOU|BLA", "바포데 디아키테|CB|01|FR|79|82|str||BOU|LIL,TFC", "네이선 콜린스|CB|01|IE|80|83|aer,str||BRE|WOL,BUR,STK", "셉 판덴베르흐|CB|01|NL|79|82|aer||BRE|LIV,M05,S04", "루이스 덩크|CB|91|EN|79|79|aer,ldr||BHA", "얀 폴 판 헤케|CB|00|NL|82|84|pas,def||TOT|BHA,BLA", "파스칼 스트라위크|CB|99|NL|79|80|def||BHA|LEE", "루카 부슈코비치|CB|07|HR|80|89|aer,str||BHA|HSV,TOT", "트레보 찰로바|CB|99|EN|82|83|def,str||COM|CHE,CRY,LOR,IPS", "브누아 바디아실|CB|01|FR|78|82|str||NAP|CHE,ASM", "마마두 사르|CB|05|SN|78|85|spd,def||RSO|CHE,RCS,OL", "조시 아챔퐁|RB,CB|06|EN|76|85|spd||CHE", "크리스 리차즈|CB|00|US|80|82|def,aer||CRY|HOF,BAY", "제이디 캉보|CB|06|FR|76|85|spd||CRY|TFC", "제이크 오브라이언|CB,RB|01|IE|79|82|aer,str||EVE|OL,CRY", "캘빈 배시|CB|99|NG|80|81|str,spd||FUL|AJA,RAN", "야카 비욜|CB|99|SI|79|80|aer,str||LEE|UDI", "타리크 무하레모비치|CB|03|BA|79|84|def||LEE|SAS,JUV", "니코 엘베디|CB|96|CH|79|79|pos||LEE|BMG", "제레미 자케|CB|05|FR|79|88|spd,def||LIV|REN", "조반니 레오니|CB|06|IT|76|86|aer,def||LIV|PAR,SAM", "비토르 레이스|CB|06|BR|78|88|def||MCI|GIR,PAL", "에이든 헤븐|CB|06|EN|77|85|def||MUN|ARS", "댄 발라드|CB|99|NI|79|80|aer,str||SUN|ARS", "오마르 알데레테|CB|96|PY|79|79|aer,str||SUN|GET,VAL,HER,BAS", "케빈 단조|CB|98|AT|79|79|def,str||SUN|TOT,RCL,FCA,SOU", "마르코스 세네시|CB|97|AR|81|81|pas,def||TOT|BOU,FEY", "토신 아다라비오요|CB|97|EN|79|79|aer||TOT|CHE,FUL,MCI,BLA,WBA", "라두 드라구신|CB|02|RO|78|82|str,def||FIO|TOT,GEN,JUV", "자이르 쿠냐|CB|05|BR|77|85|def||NFO|BOT,SAN", "이고르 수벨디아|CB|97|ES|79|79|pos||RSO", "존 마르틴|CB|06|ES|78|85|def,aer||RSO", "나탄|CB|01|BR|78|82|def||BET|NAP", "레나투 베이가|CB,DM|03|PT|79|84|pas,str||VIL|CHE,JUV,BAS", "로간 코스타|CB|01|CV|78|82|spd||VIL|TFC", "세사르 타레가|CB|02|ES|77|82|def||VAL|VLD", "호세 마리아 히메네스|CB|95|UY|80|80|aer,def||DEP|ATM", "하비 로드리게스|CB|03|ES|77|83|def||CEL", "아이토르 파레데스|CB|00|ES|79|82|aer||ATH", "마테오 가비아|CB|99|IT|80|81|def||MIL|VIL", "스트라히냐 파블로비치|CB|01|RS|81|84|str,aer||MIL|RBS,ASM,BAS", "코니 더빈터|CB|02|BE|78|83|def||MIL|GEN,JUV,EMP", "마리오 힐라|CB|00|ES|81|83|spd,def||MIL|LAZ,RMA", "얀 비세크|CB|00|DE|81|83|spd,str||INT|KOE", "카를루스 아우구스투|LB,CB|99|BR|80|80|sta||INT|MON,COR", "피에르 칼룰루|CB,RB|00|FR|82|83|spd,def||JUV|MIL,OL", "로이드 켈리|CB,LB|98|EN|79|79|def||JUV|NEW,BOU", "욘 루쿠미|CB|98|CO|80|81|pas,def||JUV|BOL,GNK", "샘 뵈케마|CB|98|NL|80|80|def||NAP|BOL,AZ", "아미르 라흐마니|CB|94|XK|82|82|def,aer||NAP|VER,DZG", "에반 은디카|CB|99|CI|82|83|aer,str||ROM|SGE", "잔루카 만치니|CB|96|IT|82|82|aer,def||ROM|ATA", "마리오 에르모소|CB|95|ES|79|79|pas||ROM|ATM,ESP,LEV", "콘스탄티노스 쿨리에라키스|CB|03|GR|79|85|aer,def||ROM|WOB,PKS", "레오나르도 발레르디|CB|99|AR|80|81|pas||ROM|OM,BVB,BOC", "이삭 히엔|CB|99|SE|80|82|str,def||ATA|VER,DJU", "오딜롱 코수누|CB|01|CI|79|82|spd||ATA|LEV,BRU", "아르튀르 테아테|CB,LB|00|BE|79|80|def||BOL|SGE,REN", "하코보 라몬|CB|05|ES|78|85|pas,aer||COM|RMA", "피에트로 코무초|CB|05|IT|77|84|def||TOR|FIO", "다닐류 두키|CB|98|NL|79|79|aer||LAZ|FCU,AJA", "디오구 레이트|CB|99|PT|79|80|def||LAZ|FCU,BRG,FCP", "우마르 솔레|CB|00|FR|79|82|spd,str||UDI|SDR,RBS", "다비드 알라바|CB,LB|92|AT|79|79|pas,set||UDI|RMA,BAY,HOF", "로이크 바데|CB|00|FR|80|82|spd,def||LEV|SEV,REN,NFO,RCL", "빌리 오르반|CB|92|HU|81|81|aer,def,ldr||RBL|FCK", "막심 에스테브|CB|02|FR|80|84|spd,aer||RBL|BUR,MTP", "제프 샤보|CB|98|DE|79|79|aer,str||STU|KOE,SAM,SPE", "핀 옐치|CB|06|DE|77|85|def||STU|NUR", "로빈 코흐|CB|96|DE|81|81|aer||SGE|LEE,SCF", "은남디 콜린스|CB,RB|04|DE|77|84|spd||SGE|BVB", "마티아스 긴터|CB|94|DE|80|80|pos,aer||SCF|BMG,BVB", "필리프 린하르트|CB|96|AT|79|79|def||SCF|RMA", "알비안 하이다리|CB|03|XK|78|83|def||HOF|LUG,BAS,JUV", "크리슬랭 마치마|CB|02|FR|78|83|spd||FCA|STU,LOR", "조안 가두|CB|07|FR|77|87|def,str||BVB|RBS", "레오폴트 크베르펠트|CB|03|AT|78|83|aer||FCU|RAW", "일리야 자바르니|CB|02|UA|81|86|def,spd||PSG|BOU,DYK", "뤼카 에르난데스|CB,LB|96|FR|81|81|def||PSG|BAY,ATM", "나예프 아게르드|CB|96|MA|80|80|aer,pas||OM|WHU,RSO,REN", "모하메드 살리수|CB|99|GH|79|80|str||ASM|SOU,VLD", "크리스티앙 마위사|CB,LB|05|FR|77|84|spd,str||ASM|TFC", "무사 니아카테|CB|96|SN|80|80|str||OL|NFO,M05,MET", "알렉산드루|CB|99|BR|79|80|str||LIL", "네이선 응고이|CB|03|BE|77|83|def||LIL|STL", "이스마엘 두쿠레|CB,DM|03|FR|79|84|def||RCS", "주앙 칸셀루|RB,LB|94|PT|82|82|pas,dri||BAR|HIL,MCI,BAY,JUV,INT,VAL,SLB", "마르크 푸빌|RB,CB|03|ES|80|84|spd,str||ATM|ALM", "존 아람부루|RB|02|VE|78|83|def,sta||RSO", "엑토르 포르트|RB|06|ES|75|83|spd||RSO|ELC,BAR", "카를로스 로메로|LB|01|ES|79|82|spd||VIL|ESP", "산티아고 모우리뇨|RB,CB|02|UY|78|82|def||VIL|ALA,ATM,ZAR", "후안루 산체스|RB|03|ES|78|83|spd||BOU|SEV,MIR", "호세 가야|LB|95|ES|80|80|cro||VAL", "안드레이 라치우|RB|98|RO|80|81|spd||RAY|HUE,VIL", "오마르 엘 힐랄리|RB|03|MA|78|83|def||ESP", "호세 앙헬 카르모나|RB,CB|02|ES|78|82|def||SEV|GET", "앙헬리뇨|LB|97|ES|79|79|cro||DEP|ROM,GAL,HOF,RBL,MCI", "샤비 에스파르트|RB|07|ES|72|82|pas||BAR", "리카르도 칼라피오리|LB,CB|02|IT|83|87|def,pas,dri||ARS|BOL,BAS,ROM", "매티 캐시|RB|97|PL|80|80|sta,str||AVL|NFO", "이안 마트센|LB|02|NL|79|83|spd,cre||AVL|CHE,BVB,BUR,COV", "마테오 루게리|LB|02|IT|79|82|sta||AVL|ATM,ATA", "아드리앵 트뤼페르|LB|01|FR|80|83|sta,cro||BOU|REN", "훌리오 솔레르|LB|05|AR|75|82|sta||BOU|LAN", "마이클 카요데|RB|04|IT|79|84|spd,str||BRE|FIO", "말리크 디우프|LB|04|SN|78|84|spd,cro||BRE|WHU,SLP", "페르디 카디오글루|LB,RB|99|TR|81|82|dri||BHA|FEN,NEC", "막심 더카위퍼|LB|00|BE|79|82|cro||BHA|BRU", "마르코 팔레스트라|RB|05|IT|79|85|spd||CHE|CAG,ATA", "페프 차바리아|LB|98|ES|79|79|sta||CHE|RAY,ZAR", "비탈리 미콜렌코|LB|99|UA|79|80|def||EVE|DYK", "네코 윌리엄스|LB,RB|01|WA|79|80|spd||NFO|FUL,LIV", "니콜로 사보나|RB|03|IT|77|82|sta||NFO|JUV", "아마르 데디치|RB|02|BA|79|83|spd,dri||NEW|SLB,OM,RBS", "노르디 무키엘레|RB,CB|97|FR|79|79|str||SUN|PSG,LEV,RBL,MTP", "라울 벨라노바|RB|00|IT|79|80|spd,cro||ATA|TOR,INT,CAG", "다비데 자파코스타|RB,LB|92|IT|79|79|sta||ATA|CHE,ROM,TOR", "로렌초 베르나스코니|LB|03|IT|77|83|cro||ATA", "마티아스 올리베라|LB|97|UY|80|80|def||NAP|GET", "레오나르도 스피나촐라|LB|93|IT|79|79|dri||NAP|ROM,JUV,ATA", "웨슬리 프랑사|RB,LB|03|BR|81|85|spd,dri||ROM|FLA", "다비데 바르테사기|LB|05|IT|78|84|def||MIL", "알렉시스 살레마커스|RW,RB|99|BE|80|80|sta||MIL|ROM,BOL,ANR", "도도|RB|98|BR|79|79|spd||FIO|SHA", "얀 코투|RB|02|BR|78|83|spd,cro||COM|BVB,GIR,MCI", "알렉스 바예|LB|04|ES|77|83|sta||COM|CEC,BAR", "로빈 고젠스|LB|94|DE|79|79|aer,fin||S04|FIO,FCU,INT,ATA", "나타니엘 브라운|LB|03|DE|82|87|spd,cre||BAY|SGE,NUR", "요시프 스타니시치|RB,CB|00|HR|81|82|def,pas||BAY|LEV", "라미 벤세바이니|LB,CB|95|DZ|80|80|aer,set||BVB|BMG,REN", "율리안 뤼에르손|RB,LB|97|NO|81|81|sta,cro||BVB|FCU", "다니엘 스벤손|LB,CM|02|SE|79|83|sta||BVB|NOJ", "미겔 구티에레스|LB|01|ES|80|83|cre||LEV|NAP,GIR,RMA", "파쿤도 메디나|CB,LB|99|AR|80|80|def,pas||LEV|OM,RCL", "니콜라스 탈리아피코|LB|92|AR|79|79|def||OL|AJA", "겔라 두에|RB|02|CI|80|84|spd||RCS|REN", "마티외 위돌|LB|96|FR|79|79|cro||RCL|MET", "마르크 베르날|DM|07|ES|77|88|pas,pos||BAR", "티아고 피타르치|CM|07|ES|73|84|pas||RMA", "조니 카르도소|DM|01|US|79|83|def||ATM|BET,INP", "로드리고 멘도사|CM|05|ES|76|85|pas||ATM|ELC", "오베드 바르가스|CM|05|MX|74|82|sta||ATM|SEA", "미켈 하우레기사르|CM|03|ES|80|85|pas,sta||ATH", "베냐트 프라도스|DM,RB|01|ES|78|82|def||ATH|MIR", "이니고 루이스 데 갈라레타|CM|93|ES|79|79|pas||ATH|MLL", "다니 세바요스|CM|96|ES|80|80|dri,pas||BET|RMA,ARS", "지오바니 로셀소|AM,CM|96|AR|79|79|pas,set||BET|TOT,VIL,PSG", "베냐트 투리엔테스|CM|02|ES|78|83|dri||RSO", "존 고로차테기|DM|02|ES|78|82|def||RSO", "파페 게예|CM|99|SN|80|81|str||VIL|OM,SEV", "산티 코메사냐|CM|96|ES|79|79|aer||VIL|RAY", "루시앙 아구메|CM|02|FR|77|82|def||SEV|INT,BST", "하비 게라|CM|03|ES|79|85|spd,lon||VAL", "일라이스 모리바|CM|03|GN|77|82|str||CEL|RBL,GET,VAL,BAR", "페데리코 레돈도|DM|03|AR|75|82|pas||ELC|MIA,ARJ", "라마르 보하르데|DM,RB|04|NL|77|83|def||AVL", "요한 만잠비|CM,AM|05|CH|79|87|dri,spd||AVL|SCF", "알렉스 스콧|CM|03|EN|80|85|dri,sta||BOU|BRC", "타일러 아담스|DM|99|US|80|80|def,sta||BOU|LEE,RBL", "마커스 태버니어|LW,CM|99|EN|80|80|lon||BOU|MID", "예호르 야르몰류크|CM|04|UA|79|84|sta||BRE|DNI", "마마두 상가레|CM|02|ML|81|85|lon,sta||BRE|RCL,RAW,RBS", "디에고 고메스|CM|03|PY|79|84|sta||BHA|MIA", "야신 아야리|CM|03|SE|79|84|lon||BHA", "잭 힌셜우드|CM|05|EN|79|85|sta||BHA", "마츠 비퍼르|DM,RB|99|NL|79|79|aer||BHA|FEY", "발렌틴 바르코|CM,LB|04|AR|79|85|dri,pas||CHE|RCS,BHA,SEV,BOC", "키어넌 듀스버리홀|CM,AM|98|EN|81|81|fin,sta||EVE|CHE,LEI", "제임스 가너|CM|01|EN|80|82|set,pas||EVE|MUN,NFO", "크리스티안 뇌르고르|DM|94|DK|79|79|def,aer||EVE|ARS,BRE,FIO", "헤이든 해크니|CM|02|EN|78|83|pas||EVE|MID", "알렉스 이워비|CM,LW|96|NG|81|81|cre||FUL|EVE,ARS", "조시 킹|AM,CM|07|EN|77|87|dri||FUL", "우고 라르손|CM|04|SE|78|84|sta||FUL|SGE,MAL", "셰이 찰스|DM|03|NI|78|83|def||FUL|SOU,SHW,MCI", "에단 암파두|DM,CB|00|WA|79|80|def||LEE|CHE,VEN,SPE,RBL", "안톤 슈타흐|CM|98|DE|79|79|set||LEE|HOF,M05", "트레이 뇨니|CM|07|EN|73|84|dri||LIV|LEI", "아유브 부아디|CM,DM|07|MA|79|89|pas,def||MCI|LIL", "안드레이 산투스|CM|04|BR|80|87|aer,sta||MUN|CHE,RCS,VAS", "카를로스 발레바|DM|04|CM|81|88|spd,def||MUN|BHA,LIL", "마누엘 우가르테|DM|01|UY|79|81|def||MUN|PSG,SCP", "루이스 마일리|CM|06|EN|79|87|pas||NEW", "제이컵 램지|CM|01|EN|79|81|dri||NEW|AVL", "니코 곤살레스|DM,CM|02|ES|80|84|sta,aer||NEW|MCI,FCP,VAL,BAR", "이브라힘 상가레|DM|97|CI|79|79|str||NFO|PSV,TFC", "크사버 슐라거|DM|97|AT|80|80|def,sta||NFO|RBL,WOB,RBS", "노아 사디키|CM|04|CD|79|85|sta||SUN|USG,ANR", "하비브 디아라|CM|04|SN|79|84|sta||SUN|RCS", "크리스 리그|CM|07|EN|76|85|sta||SUN", "마테우스 페르난데스|CM|04|PT|80|86|sta,dri||TOT|WHU,SOU,SCP", "로드리고 벤탄쿠르|CM,DM|97|UY|80|80|def||TOT|JUV,BOC", "파페 마타르 사르|CM|02|SN|80|84|sta||JUV|TOT,MET", "크리스토스 무자키티스|CM|06|GR|77|86|def||HUL|OLY", "알렉산다르 스탄코비치|DM|05|RS|79|86|def||INT|BRU,LUZ", "페타르 수치치|CM|03|HR|80|86|pas,sta||INT|DZG", "안디 디우프|CM|03|FR|77|82|spd||INT|RCL,BAS,REN", "아르돈 야샤리|CM|02|CH|79|85|pas||MIL|BRU,LUZ", "사무엘레 리치|CM|01|IT|80|83|pas||COM|MIL,TOR,EMP", "웨스턴 맥케니|CM,RB|98|US|81|81|sta,aer||JUV|LEE,S04", "막시모 페로네|DM|03|AR|79|84|pas||COM|LPA,MCI,VEL", "루카스 다쿠냐|CM|01|FR|80|82|dri||COM|OGC,REN", "막상스 카케레|CM|00|FR|79|79|pas||COM|OL", "브라이언 크리스탄테|CM|95|IT|80|80|aer||ROM|ATA,SLB", "니콜로 피실리|CM|04|IT|78|84|sta||ROM", "닐 엘아이나위|CM|01|MA|80|83|sta||RBL|ROM,RCL", "프랑크 케시에|CM|96|CI|79|79|str||ATA|AHL,BAR,MIL", "루이스 퍼거슨|CM|99|SC|80|81|aer||BOL|ABE", "니콜로 파졸리|CM|01|IT|79|82|pas||FIO|JUV,CRE", "셰르 은두르|CM|04|IT|77|83|str||FIO|PSG,BJK,BRG", "아르튀르 아타|CM|03|FR|79|85|dri||FIO|UDI,MET", "케네스 테일러|CM|02|NL|79|82|sta||LAZ|AJA", "체사레 카사데이|CM|03|IT|77|82|aer||TOR|CHE,LEI", "레넌 밀러|CM|06|SC|74|84|pas||UDI|MOT", "모르텐 프렌드루프|CM|01|DK|80|82|sta,def||GEN|BRO", "아드리안 베르나베|CM|01|ES|79|82|pas||PAR|MCI", "톰 비쇼프|CM|05|DE|80|87|pas,lon||BAY|HOF", "조브 벨링엄|CM|05|EN|79|86|sta||BVB|SUN,BIR", "카니 추쿠에메카|AM,CM|03|AT|78|83|dri||BVB|CHE,AVL", "요이 페이르만|CM|98|NL|82|82|pas,set||BVB|PSV,HEE", "알레이시 가르시아|CM|97|ES|82|82|pas,lon||LEV|GIR,MCI", "에키 페르난데스|DM|02|AR|80|84|def||LEV|QAD,BOC", "케네트 아이히호른|DM|09|DE|72|87|pas||LEV|HER", "니콜라스 자이발트|DM|01|AT|79|82|def||RBL|RBS", "아산 우에드라오고|CM|06|DE|78|87|spd,dri||RBL|S04", "로코 라이츠|CM|02|DE|79|82|sta||RBL|BMG", "아타칸 카라조어|DM|96|TR|79|79|def||STU|KIE", "레온 아브둘라후|DM|04|XK|78|84|def||HOF|BAS", "나탕 더캇|CM|08|BE|75|86|pas||HOF|ANR", "나디엠 아미리|CM,AM|96|DE|80|80|set,cre||M05|LEV,GEN,HOF", "파울 네벨|AM,RW|02|DE|79|82|dri||M05|KSC", "옌스 카스트로프|CM,RB|03|KR|77|82|sta,def||BMG|NUR,KOE", "이사크 요한네손|CM|03|IS|78|82|lon||KOE|F95,CPH", "옌스 스타게|CM|96|DK|79|79|fin,aer||SVW|CPH", "라파엘 오니에디카|DM|01|NG|79|82|def||SGE|BRU,FCM", "오스카 호일룬|CM|05|DK|77|83|sta||SGE|CPH", "세니 마율루|CM,AM|06|FR|79|88|dri||PSG", "드로 페르난데스|AM|08|ES|75|87|dri||PSG|BAR", "피에르에밀 호이비에르|DM,CM|95|DK|82|82|def,ldr||OM|TOT,SOU,S04,FCA,BAY", "라민 카마라|CM|04|SN|81|87|sta,lon||ASM|MET", "데니스 자카리아|DM|96|CH|82|82|str,spd||ASM|CHE,JUV,BMG,YBO", "알렉산드르 골로빈|AM,CM|96|RU|81|81|cre,lon||ASM|CSM", "코랑탱 톨리소|CM|94|FR|82|82|aer,fin||OL|BAY", "타일러 모튼|CM|02|EN|79|83|pas||OL|LIV,HUL,BLA", "태너 테스만|DM|01|US|79|81|def||OL|VEN", "벵자맹 앙드레|DM|90|FR|79|79|def||LIL|REN", "하콘 하랄드손|AM,CM|03|IS|80|85|sta,fin||LIL|CPH", "에단 음바페|CM,AM|06|FR|75|84|dri||LIL|PSG", "일란 케발|AM|98|DZ|79|79|dri||PFC|SDR", "카를로스 에스피|ST|05|ES|76|84|str,aer||RMA|LVT", "얀 디오망데|LW,RW|06|CI|83|91|spd,dri||RMA|RBL,LEG", "루니 바르다지|RW|05|SE|76|85|dri,fin||BAR|CPH", "줄리아노 시메오네|RW|02|AR|82|84|sta,spd||ATM|ALA,ZAR", "이냐키 윌리엄스|RW,ST|94|GH|81|81|spd,str||ATH", "오이안 산세트|AM|00|ES|84|85|fin,cre||ATH", "알렉스 베렝게르|LW,RW|95|ES|79|79|fin||ATH|TOR,OSA", "파블로 포르날스|AM,CM|96|ES|81|81|pas||BET|WHU,VIL", "쿠초 에르난데스|ST|99|CO|80|80|fin||BET|CLB,WAT,GET", "압데 에잘줄리|LW|01|MA|81|83|dri,spd||BET|OSA,BAR", "로드리고 리켈메|LW|00|ES|78|82|dri||BET|ATM,GIR", "트로이 패럿|ST|02|IE|80|84|fin,aer||BET|AZ,TOT", "안데르 바레네체아|LW|01|ES|80|82|dri,spd||RSO", "오리 오스카르손|ST|04|IS|77|84|aer,fin||RSO|CPH", "알베르토 몰레이로|LW,AM|03|ES|81|86|dri,cre||VIL|LPA", "니콜라 페페|RW|95|CI|79|79|dri||VIL|TS,OGC,ARS,LIL", "조르지 미카우타제|ST|00|GE|80|82|fin,dri||VIL|OL,MET,AJA", "루벤 바르가스|LW|98|CH|79|79|dri||SEV|FCA,LUZ", "디에고 로페스|RW,LW|02|ES|78|82|spd||VAL", "안테 부디미르|ST|91|HR|80|80|aer,str||OSA|MLL,SAM", "아이마르 오로스|AM|01|ES|79|81|pas||OSA", "이아고 아스파스|ST,RW|87|ES|79|79|fin,set,ldr||CEL|SEV,LIV", "보르하 이글레시아스|ST|93|ES|79|79|str,aer||CEL|LEV,BET,ESP", "윌리오트 스베드베리|LW|04|SE|77|83|dri||CEL|HAM", "이시 팔라손|RW,AM|94|ES|79|79|set,cre||RAY", "호르헤 데 프루토스|RW|97|ES|79|79|spd||RAY|LVT", "카를 에타 에용|ST|03|CM|77|83|spd,str||LVT|VIL", "카를로스 알바레스|AM|03|ES|76|82|dri||LVT|SEV", "예레마이 에르난데스|LW,AM|02|ES|78|84|dri,lon||DEP", "다비드 멜라|RW|05|ES|75|83|spd||DEP", "크리스토스 졸리스|LW|02|GR|82|85|fin,dri||ARS|BRU,F95,NOR,PKS", "태미 에이브러햄|ST|97|EN|79|79|aer,fin||AVL|BJK,MIL,ROM,CHE", "에밀리아노 부엔디아|AM,RW|96|AR|80|80|cre||AVL|LEV,NOR,GET", "이브라힘 음바이|RW,LW|08|SN|74|85|spd,dri||AVL|PSG", "에바니우송|ST|99|BR|81|82|spd,fin||BOU|FCP,FLU", "저스틴 클라위버르트|AM,LW|99|NL|80|80|spd||BOU|ROM,VAL,OGC,RBL,AJA", "엘리 주니어 크루피|ST,AM|06|FR|80|88|fin||BOU|LOR", "하얀|RW|06|BR|76|86|spd,fin||BOU|VAS", "이고르 치아구|ST|01|BR|82|84|str,aer,fin||BRE|BRU", "케빈 샤데|LW,ST|01|DE|80|83|spd||BRE|SCF", "미켈 담스고르|AM,LW|00|DK|80|81|cre||BRE|SAM,NOJ", "당고 와타라|RW,LW|02|BF|80|82|spd||BRE|BOU,LOR", "얀쿠바 민테|RW|04|GM|80|85|spd,dri||BHA|FEY,NEW", "조르지니오 뤼터|ST,AM|02|FR|79|82|dri||BHA|LEE,HOF,REN", "스테파노스 치마스|ST|06|GR|76|85|fin||BHA|NUR,PKS", "하랄람포스 코스툴라스|ST|07|GR|75|86|fin||BHA|OLY", "헤오바니 켄다|RW|07|PT|78|88|spd,dri||CHE|SCP", "엠마누엘 에메가|ST|03|NL|78|83|spd,str||CHE|RCS,STG", "예르겐 스트란드 라르센|ST|00|NO|79|81|aer,str||CRY|WOL,CEL,GRO", "티에르노 바리|ST|02|FR|77|82|aer,spd||EVE|VIL,BAS", "타일러 디블링|RW|06|EN|76|85|dri||EVE|SOU", "타이리크 조지|LW|06|EN|76|84|dri||EVE|CHE", "곤살로 가르시아|ST|04|ES|79|85|fin,aer||FUL|RMA", "케빈|LW|03|BR|78|84|dri,spd||FUL|SHA,PAL", "오스카르 보브|RW|03|NO|78|84|dri||FUL|MCI", "장마테오 바호야|LW|05|FR|78|84|dri,spd||LEE|SGE,ANG", "리오 은구모하|LW|08|EN|77|90|dri,spd||LIV", "빅토르 무뇨스|LW,RW|03|ES|80|85|spd,dri||LIV|OSA,RMA", "하비 반스|LW|97|EN|80|80|fin||NEW|LEI", "앤서니 엘랑가|RW,LW|02|SE|79|82|spd||NEW|NFO,MUN", "윌리엄 오술라|ST|03|DK|77|82|spd,str||NEW|SHU", "바주마나 투레|LW|06|CI|79|86|spd,dri||NEW|HOF,HAM", "마티아스 페르난데스파르도|ST,LW|05|BE|79|85|fin,dri||NEW|LIL,GNT", "칼럼 허드슨오도이|LW|00|EN|80|80|dri,lon||NFO|FUL,LEV,CHE", "댄 은도예|RW,LW|00|CH|80|81|spd||NFO|BOL,BAS,OGC", "이고르 제주스|ST|01|BR|79|81|aer||NFO|BOT", "아르노 칼리뮈앵도|ST|02|FR|79|82|fin||NFO|SGE,REN,RCL,PSG", "오마리 허친슨|RW,AM|03|EN|77|82|dri||MIL|NFO,IPS,CHE", "셈스딘 탈비|RW|05|MA|78|84|dri||SUN|BRU", "브라이언 브로비|ST|02|NL|80|83|str||SUN|AJA,RBL", "말릭 포파나|LW,RW|05|BE|80|86|spd,dri||SUN|OL,GNT", "마티스 텔|LW,ST|05|FR|78|85|spd,fin||TOT|BAY,REN", "윌송 오도베르|LW|04|FR|77|83|dri||TOT|BUR,TRO", "마이키 무어|LW,AM|07|EN|76|85|dri||KOE|TOT,RAN", "훌리오 엔시소|AM|04|PY|77|82|lon||IPS|RCS,BHA", "압둘 파타우|RW|04|GH|77|82|lon,dri||IPS|LEI,SCP", "프란체스코 피오 에스포시토|ST|05|IT|80|88|aer,str,fin||INT|SPE", "앙주요안 보니|ST|03|CI|79|84|str||INT|PAR", "루이스 엔히키|RW,RB|01|BR|79|81|spd||INT|OM,BOT", "디에고 모레이라|LW,LB|04|BE|79|84|spd,dri||MIL|RCS,CHE,OL,SLB", "프란체스코 카마르다|ST|08|IT|72|85|fin||MIL|LEC", "니콜라스 곤살레스|LW,ST|98|AR|79|79|sta||JUV|ATM,FIO,STU,ARJ", "에돈 제그로바|RW|99|XK|79|80|dri||JUV|LIL,BAS,GNK", "케림 알라이베고비치|LW,AM|07|BA|78|88|dri||JUV|LEV,RBS", "다비드 네레스|RW,LW|97|BR|81|81|dri,spd||NAP|SLB,SHA,AJA", "노아 랑|LW|99|NL|79|79|dri||NAP|GAL,PSV,BRU,AJA", "알리송 산투스|LW|02|BR|78|82|dri,spd||NAP|SCP", "안토니오 베르가라|AM,RW|03|IT|77|82|dri||NAP|REG", "마티아스 소울레|RW|03|AR|82|86|dri,set||ROM|JUV,FRO", "도니얼 말런|ST,RW|99|NL|82|82|fin,spd||ROM|AVL,BVB,PSV", "산티아고 카스트로|ST|04|AR|79|85|str,fin||ROM|BOL,VEL", "로드리구 모라|AM|07|PT|78|88|dri,cre||ROM|FCP", "니콜라 크르스토비치|ST|00|ME|80|81|fin||ATA|LEC", "조너선 로우|LW,RW|03|EN|79|83|dri||ATA|BOL,OM,NOR", "마르틴 바투리나|AM|03|HR|80|86|cre,dri||COM|DZG", "아산 디아오|LW|05|SN|79|87|spd,fin||COM|BET", "헤수스 로드리게스|LW|05|ES|79|86|dri,spd||COM|BET", "아나스타시오스 두비카스|ST|99|GR|80|80|fin||COM|CEL,UTR", "제이든 아다이|RW|05|NL|77|83|dri||COM|AZ", "알베르트 그뷔드뮌손|AM,ST|97|IS|80|80|dri,set||LAZ|FIO,GEN,AZ", "구스타브 이삭센|RW|01|DK|79|81|spd||LAZ|FCM", "니콜라 블라시치|AM|97|HR|79|79|lon||TOR|WHU,CSM,EVE", "도메니코 베라르디|RW|94|IT|80|80|fin,set||SAS", "아르망 로리앙테|LW|98|FR|79|79|dri||SAS|LOR", "레나르트 카를|AM,RW|08|DE|81|91|dri,fin||BAY", "이스마엘 사이바리|AM,CM|01|MA|83|85|str,fin||BAY|PSV", "막시밀리안 바이어|ST,LW|02|DE|80|84|spd,fin||BVB|HOF", "이선 은와네리|AM,RW|07|EN|78|88|dri,fin||BVB|OM,ARS", "콘스탄티노스 카레차스|AM,RW|07|GR|80|89|dri,cre||BVB|GNK", "야니스 콘스탄텔리아스|AM|03|GR|81|85|cre,dri||BVB|PKS", "사무엘레 이나시오|ST|08|IT|71|85|fin||BVB", "이브라힘 마자|AM|05|DZ|80|87|dri||LEV|HER", "말릭 틸만|AM|02|US|81|83|fin||LEV|PSV,RAN,BAY", "크리스티안 코파네|ST|06|CM|79|87|str,spd||LEV|ALB", "엘리세 벤 세기르|AM,LW|05|MA|78|85|dri||LEV|ASM", "아폰소 모레이라|LW|05|PT|78|84|spd||LEV|OL,SCP", "안토니오 누사|LW|05|NO|81|87|dri,spd||RBL|BRU", "크리스토프 바움가르트너|AM|99|AT|81|81|fin,sta||RBL|HOF", "호물루|ST|02|BR|79|82|str,fin||RBL|GOZ", "콘라드 하르데르|ST|05|DK|76|83|str||RBL|SCP,NOJ", "브라얀 그루다|RW,AM|04|DE|78|83|dri||RBL|BHA,M05", "데니즈 운다브|ST|96|DE|83|83|fin||STU|BHA,USG", "제이미 르벨링|RW,LW|01|DE|81|82|spd,str||STU|FCU,SGF", "크리스 퓌리히|LW|98|DE|79|79|dri||STU|PAD", "빌랄 엘 카누스|AM|04|MA|81|86|cre,dri||STU|LEI,GNK", "에르메딘 데미로비치|ST|98|BA|79|79|str,fin||STU|FCA,SCF", "제난 페이치노비치|ST|05|DE|78|84|spd||STU|WOB", "요나탄 부르카르트|ST|00|DE|81|82|fin,sta||SGE|M05", "잔 우준|AM,ST|05|TR|80|87|fin,lon||SGE|NUR", "파레스 샤이비|AM,CM|02|DZ|78|82|cre||SGE|TFC", "빈첸초 그리포|LW,AM|93|IT|80|80|set,cro||SCF|HOF,BMG", "스즈키 유이토|AM,ST|01|JP|79|82|fin||SCF|BRO,RCS,SSP", "이고르 마타노비치|ST|03|HR|78|82|str,aer||SCF|SGE,KSC,STP", "피스니크 아슬라니|ST|02|XK|80|83|fin,sta||HOF|ELV,FCU", "사이드 엘 말라|LW|06|DE|81|89|dri,fin,spd||KOE", "파비우 비에이라|AM|00|PT|79|80|cre,set||HSV|ARS,FCP", "미카 호츠|LW|05|BE|82|88|dri,cre||PSG|AJA,GNK", "캉탱 은잔투|RW|07|FR|74|85|dri||PSG", "아민 구이리|ST|00|DZ|81|82|fin,dri||OM|REN,OGC,OL", "이고르 파이샹|LW|00|BR|81|81|lon,spd||OM|FEY,CTB", "미카 비레트|ST|03|DK|79|82|fin,aer||ASM|STG,MOT,ARS", "마티스 아블린|ST|03|FR|79|84|spd||ASM|FCN,REN", "스타니스 이둠보|AM|05|BE|77|84|dri||ASM|SEV", "파벨 슐츠|AM,ST|00|CZ|82|82|fin,sta||OL|PLZ", "어니스트 누아마|RW|03|GH|77|81|spd||OL|NOJ", "함자 이가마네|ST|02|MA|78|82|fin||LIL|RAN", "에스테반 르폴|ST|00|FR|81|82|fin||REN|ANG", "무사 알타마리|RW|97|JO|79|79|spd,dri||REN|MTP", "세바스티안 시만스키|AM|99|PL|79|79|lon||REN|FEN,FEY,DIN", "엘리에제르 마옌다|ST|05|ES|76|82|spd||REN|SUN", "호아킨 파니첼리|ST|02|AR|80|84|aer,fin||RCS|ALA,MIR,RIV", "마르시알 고도|LW|03|CI|78|82|dri||RCS|FUL", "모하메드 아무라|ST|00|DZ|80|81|spd||OGC|WOB,USG,LUG", "카모리 둠비아|AM|03|ML|77|82|dri||BST|SDR"], {"c":{"ARS":["아스널","EPL"],"AVL":["애스턴 빌라","EPL"],"BHA":["브라이턴","EPL"],"BRE":["브렌트퍼드","EPL"],"BUR":["번리","EFL"],"CHE":["첼시","EPL"],"CRY":["크리스털 팰리스","EPL"],"EVE":["에버턴","EPL"],"FUL":["풀럼","EPL"],"LEE":["리즈 유나이티드","EPL"],"LIV":["리버풀","EPL"],"MCI":["맨체스터 시티","EPL"],"MUN":["맨체스터 유나이티드","EPL"],"NEW":["뉴캐슬 유나이티드","EPL"],"NFO":["노팅엄 포리스트","EPL"],"SUN":["선덜랜드","EPL"],"TOT":["토트넘 홋스퍼","EPL"],"WHU":["웨스트햄 유나이티드","EFL"],"WOL":["울버햄튼","EFL"],"BIR":["버밍엄 시티","EFL"],"LEI":["레스터 시티","EFL"],"PMP":["포츠머스","EFL"],"STK":["스토크 시티","EFL"],"SWA":["스완지 시티","EFL"],"RMA":["레알 마드리드","LAL"],"BAR":["바르셀로나","LAL"],"ATM":["아틀레티코 마드리드","LAL"],"ATH":["아틀레틱 클루브","LAL"],"RSO":["레알 소시에다드","LAL"],"VIL":["비야레알","LAL"],"BET":["레알 베티스","LAL"],"GIR":["지로나","LA2"],"SEV":["세비야","LAL"],"CEL":["셀타 비고","LAL"],"BAY":["바이에른 뮌헨","BUN"],"BVB":["보루시아 도르트문트","BUN"],"LEV":["바이어 레버쿠젠","BUN"],"RBL":["RB 라이프치히","BUN"],"STU":["VfB 슈투트가르트","BUN"],"SGE":["아인트라흐트 프랑크푸르트","BUN"],"HOF":["호펜하임","BUN"],"M05":["마인츠","BUN"],"SVW":["베르더 브레멘","BUN"],"FCU":["우니온 베를린","BUN"],"BMG":["묀헨글라트바흐","BUN"],"FCK":["카이저슬라우테른","BU2"],"INT":["인테르","SEA"],"MIL":["AC 밀란","SEA"],"JUV":["유벤투스","SEA"],"NAP":["나폴리","SEA"],"ATA":["아탈란타","SEA"],"ROM":["AS 로마","SEA"],"LAZ":["라치오","SEA"],"FIO":["피오렌티나","SEA"],"BOL":["볼로냐","SEA"],"COM":["코모","SEA"],"PAR":["파르마","SEA"],"PSG":["파리 생제르맹","L1"],"OM":["마르세유","L1"],"ASM":["AS 모나코","L1"],"OL":["리옹","L1"],"OGC":["니스","L1"],"RCL":["랑스","L1"],"REN":["렌","L1"],"FCN":["낭트","L2"],"RCS":["스트라스부르","L1"],"PFC":["파리 FC","L1"],"SDR":["랭스","L2"],"SLB":["벤피카","POR"],"FCP":["FC 포르투","POR"],"SCP":["스포르팅 CP","POR"],"AJA":["아약스","ERE"],"PSV":["PSV","ERE"],"FEY":["페예노르트","ERE"],"EXC":["엑셀시오르","ERE"],"GAL":["갈라타사라이","TUR"],"FEN":["페네르바체","TUR"],"BJK":["베식타시","TUR"],"TS":["트라브존스포르","TUR"],"NSR":["알 나스르","SAU"],"HIL":["알 힐랄","SAU"],"ITT":["알 이티하드","SAU"],"AHL":["알 아흘리","SAU"],"QAD":["알 카디시야","SAU"],"AIN":["알 아인","UAE"],"SHJ":["샤르자","UAE"],"RYN":["알 라이얀","QSL"],"GHF":["알 가라파","QSL"],"MIA":["인터 마이애미","MLS"],"LAF":["LAFC","MLS"],"VAN":["밴쿠버 화이트캡스","MLS"],"MNU":["미네소타 유나이티드","MLS"],"DCU":["DC 유나이티드","MLS"],"SEA":["시애틀 사운더스","MLS"],"ULS":["울산 HD","KL1"],"JBK":["전북 현대","KL1"],"POH":["포항 스틸러스","KL1"],"FCS":["FC 서울","KL1"],"DJN":["대전 하나시티즌","KL1"],"GWN":["강원 FC","KL1"],"GJU":["광주 FC","KL1"],"DGU":["대구 FC","KL1"],"SFC":["수원 FC","KL1"],"ANY":["FC 안양","KL1"],"GCS":["김천 상무","KL1"],"JEJ":["제주 SK","KL1"],"ICN":["인천 유나이티드","KL2"],"SSB":["수원 삼성","KL2"],"SEL":["서울 이랜드","KL2"],"FCT":["FC 도쿄","J1"],"SFH":["산프레체 히로시마","J1"],"MAC":["마치다 젤비아","J1"],"NAG":["나고야 그램퍼스","J1"],"CEC":["셀틱","SPL"],"FCM":["미트윌란","DSL"],"CZV":["츠르베나 즈베즈다","SRB"],"FAK":["아우스트리아 빈","AUT"],"GNK":["헹크","BPL"],"GCZ":["그라스호퍼","SSL"],"PAO":["파나티나이코스","GSL"],"ZJG":["저장 FC","CSL"],"FLA":["플라멩구","BRA"],"SAN":["산투스","BRA"],"COR":["코린치앙스","BRA"],"PAL":["파우메이라스","BRA"],"ROS":["로사리오 센트랄","ARG"],"PUM":["푸마스 UNAM","MEX"],"VAL":["발렌시아","LAL"],"ZAR":["레알 사라고사","LA2"],"DEP":["데포르티보 라코루냐","LAL"],"S04":["샬케 04","BUN"],"HSV":["함부르크 SV","BUN"],"WOB":["볼프스부르크","BU2"],"FCA":["아우크스부르크","BUN"],"SOU":["사우샘프턴","EFL"],"BLA":["블랙번 로버스","EFL"],"MID":["미들즈브러","EFL"],"QPR":["퀸스 파크 레인저스","EFL"],"BWF":["볼턴 원더러스","EFL"],"LIL":["릴","L1"],"BOR":["보르도","L2"],"MTP":["몽펠리에","L2"],"UDI":["우디네세","SEA"],"SAS":["사수올로","SEA"],"TOR":["토리노","SEA"],"SAM":["삼프도리아","SEB"],"BRS":["브레시아","SEB"],"PER":["페루자","SEB"],"ANR":["안더레흐트","BPL"],"OLY":["올림피아코스","GSL"],"BAS":["바젤","SSL"],"RBS":["레드불 잘츠부르크","AUT"],"DZG":["디나모 자그레브","HNL"],"DIN":["디나모 모스크바","RUS"],"SPM":["스파르타크 모스크바","RUS"],"RIV":["리버 플레이트","ARG"],"BOC":["보카 주니어스","ARG"],"SPA":["상파울루","BRA"],"FLU":["플루미넨시","BRA"],"BOT":["보타포구","BRA"],"LAG":["LA 갤럭시","MLS"],"KOB":["비셀 고베","J1"],"GAM":["감바 오사카","J1"],"SSP":["시미즈 S펄스","J1"],"JNM":["전남 드래곤즈","KL2"],"BUS":["부산 아이파크","KL2"],"SNM":["성남 FC","KL2"],"BOU":["본머스","EPL"],"ESP":["에스파뇰","LAL"],"MLL":["마요르카","LA2"],"SCF":["프라이부르크","BUN"],"KOE":["쾰른","BUN"],"IPS":["입스위치 타운","EPL"],"HUL":["헐 시티","EPL"],"COV":["코번트리 시티","EPL"],"MGA":["말라가","LAL"],"RAC":["라싱 산탄데르","LAL"],"OSA":["오사수나","LAL"],"GET":["헤타페","LAL"],"RAY":["라요 바예카노","LAL"],"ALA":["알라베스","LAL"],"LVT":["레반테","LAL"],"ELC":["엘체","LAL"],"LEG":["레가네스","LA2"],"VLD":["바야돌리드","LA2"],"OVI":["레알 오비에도","LA2"],"LPA":["라스팔마스","LA2"],"ALM":["알메리아","LA2"],"HUE":["우에스카","LA2"],"MIR":["미란데스","LA2"],"ALB":["알바세테","LA2"],"GEN":["제노아","SEA"],"CAG":["칼리아리","SEA"],"LEC":["레체","SEA"],"MON":["몬차","SEA"],"VEN":["베네치아","SEA"],"FRO":["프로시노네","SEA"],"EMP":["엠폴리","SEB"],"CRE":["크레모네세","SEB"],"VER":["엘라스 베로나","SEB"],"SPE":["스페치아","SEB"],"REG":["레지아나","SEB"],"PAD":["파더보른","BUN"],"ELV":["엘버스베르크","BUN"],"HER":["헤르타 BSC","BU2"],"NUR":["뉘른베르크","BU2"],"F95":["포르투나 뒤셀도르프","BU2"],"KIE":["홀슈타인 킬","BU2"],"KSC":["카를스루에","BU2"],"STP":["장크트파울리","BU2"],"HEI":["하이덴하임","BU2"],"SGF":["그로이터 퓌르트","BU2"],"LOR":["로리앙","L1"],"TFC":["툴루즈","L1"],"BST":["브레스트","L1"],"ANG":["앙제","L1"],"TRO":["트루아","L1"],"MET":["메스","L2"],"SOC":["소쇼","L2"],"BRU":["클뤼프 브뤼허","BPL"],"RAF":["로열 앤트워프","BPL"],"USG":["위니옹 생질루아즈","BPL"],"GNT":["헨트","BPL"],"STL":["스탕다르 리에주","BPL"],"STV":["신트트라위던","BPL"],"WES":["베스테를로","BPL"],"CRK":["세르클 브뤼허","BPL"],"AZ":["AZ 알크마르","ERE"],"NEC":["NEC 네이메헌","ERE"],"HEE":["헤이렌베인","ERE"],"UTR":["위트레흐트","ERE"],"GRO":["흐로닝언","ERE"],"CPH":["FC 코펜하겐","DSL"],"BRO":["브뢴뷔","DSL"],"NOJ":["노르셸란","DSL"],"DJU":["유르고르덴","SWE"],"HAM":["함마르뷔","SWE"],"MAL":["말뫼","SWE"],"SLP":["슬라비아 프라하","CZL"],"PLZ":["빅토리아 플젠","CZL"],"SHA":["샤흐타르 도네츠크","UPL"],"DYK":["디나모 키이우","UPL"],"DNI":["드니프로","UPL"],"ZOR":["조랴 루한스크","UPL"],"KRA":["크라스노다르","RUS"],"CSM":["CSKA 모스크바","RUS"],"PKS":["PAOK","GSL"],"EYP":["에위프스포르","TUR"],"GOZ":["괴즈테페","TUR"],"RAN":["레인저스","SPL"],"HIB":["하이버니언","SPL"],"ABE":["애버딘","SPL"],"STM":["세인트 미렌","SPL"],"MOT":["머더웰","SPL"],"DUU":["던디 유나이티드","SPL"],"WBA":["웨스트 브로미치 앨비언","EFL"],"SHU":["셰필드 유나이티드","EFL"],"SHW":["셰필드 웬즈데이","EL1"],"NOR":["노리치 시티","EFL"],"WAT":["왓퍼드","EFL"],"BRC":["브리스틀 시티","EFL"],"CHA":["찰턴 애슬레틱","EFL"],"PRE":["프레스턴 노스 엔드","EFL"],"WIG":["위건 애슬레틱","EL1"],"EXE":["엑서터 시티","EL1"],"BRG":["브라가","POR"],"FAM":["파말리캉","POR"],"VSC":["비토리아 기마랑이스","POR"],"GVI":["질 비센트","POR"],"SCL":["산타 클라라","POR"],"MTM":["마리티무","POR"],"STG":["슈투름 그라츠","AUT"],"RAW":["라피드 빈","AUT"],"LSK":["LASK","AUT"],"YBO":["영 보이스","SSL"],"LUZ":["루체른","SSL"],"LUG":["루가노","SSL"],"CLB":["콜럼버스 크루","MLS"],"ORL":["올랜도 시티","MLS"],"CHF":["시카고 파이어","MLS"],"NER":["뉴잉글랜드 레벌루션","MLS"],"ADI":["알 디리야","SAU"],"SHB":["알 샤바브","SAU"],"KAW":["가와사키 프론탈레","J1"],"URA":["우라와 레즈","J1"],"KSH":["가시마 앤틀러스","J1"],"JYM":["요코하마 F. 마리노스","J1"],"VAS":["바스쿠 다 가마","BRA"],"GRE":["그레미우","BRA"],"ITU":["이투아누","BRA"],"CTB":["코리치바","BRA"],"INP":["인테르나시오나우","BRA"],"VEL":["벨레스 사르스피엘드","ARG"],"RCA":["라싱 클루브","ARG"],"ARJ":["아르헨티노스 주니어스","ARG"],"LAN":["라누스","ARG"]},"l":{"EPL":"프리미어리그","EFL":"챔피언십","LAL":"라리가","BUN":"분데스리가","BU2":"2. 분데스리가","SEA":"세리에 A","L1":"리그 1","L2":"리그 2","POR":"프리메이라 리가","ERE":"에레디비시","TUR":"쉬페르리그","SAU":"사우디 프로리그","UAE":"UAE 프로리그","QSL":"카타르 스타스리그","MLS":"MLS","KL1":"K리그1","KL2":"K리그2","J1":"J1리그","SPL":"스코티시 프리미어십","DSL":"덴마크 수페르리가","SRB":"세르비아 수페르리가","AUT":"오스트리아 분데스리가","BPL":"벨기에 프로리그","SSL":"스위스 슈퍼리그","GSL":"그리스 슈퍼리그","CSL":"중국 슈퍼리그","BRA":"브라질 세리에 A","ARG":"아르헨티나 리가","MEX":"리가 MX","LA2":"라리가 2","SEB":"세리에 B","RUS":"러시아 프리미어리그","HNL":"크로아티아 HNL","SWE":"알스벤스칸","CZL":"체코 리그","UPL":"우크라이나 프리미어리그","EL1":"잉글랜드 리그원"}});
