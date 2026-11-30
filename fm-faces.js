/* KICKTOWN MANAGER — 선수 사진 연결 파일 (선택 사항 · 빈 틀)
 *
 * 쓰는 법
 *  1) 이 파일 이름을 fm-faces.js 로 바꿔 fm.html 과 같은 폴더에 올립니다.
 *     (없어도 게임은 그대로 동작하고 카드에는 실루엣이 나옵니다)
 *  2) 아래 KIT_PHOTOS 에 「선수 ID: { image, short, latin }」 을 채웁니다.
 *     - 선수 ID : 관리자로 들어가 선수 상세를 열면 맨 아래에 표시됩니다.
 *     - image   : 이미지 주소. fm.html 기준 경로('faces/파일.webp') 또는 data: 주소.
 *                 배경이 투명한 상반신 컷이 잘 맞습니다 (가로 244 : 세로 267 비율).
 *                 사진이 많으면 파일로 따로 올리고 경로만 적는 쪽이 화면이 빨리 뜹니다.
 *     - short   : 작은 카드에 쓰는 짧은 이름
 *     - latin   : 큰 카드에 쓰는 영문 표기
 *
 * 누가 보나
 *  - 승인되어 구단을 맡은 감독이면 관리자든 아니든 모두 똑같이 봅니다.
 *  - 승인 전(등록 화면 · 승인 대기 화면)에는 이 파일을 불러오지 않습니다.
 *
 * 반영 시점
 *  - 파일을 올리거나 바꾸면 매니저 모드를 열고 몇 초 뒤, 늦어도 10분쯤 안에 반영됩니다.
 *
 * 꼭 알아둘 점
 *  - GitHub Pages 에 올린 파일은 주소를 아는 사람이면 누구나 받을 수 있습니다.
 *    앱의 승인 절차는 화면을 가리는 것이지 파일 자체를 잠그지 않습니다.
 *  - 사용할 권리가 있는 이미지만 넣으세요.
 */
window.KIT_PHOTOS = {
  "p1cv432u": {
    "image": "faces/p1cv432u.webp",
    "short": "쿠르투아",
    "latin": "COURTOIS"
  },
  "pz0zqpr": {
    "image": "faces/pz0zqpr.webp",
    "short": "멘데스",
    "latin": "MENDES"
  },
  "pzw17b1": {
    "image": "faces/pzw17b1.webp",
    "short": "반 다이크",
    "latin": "VAN DIJK"
  },
  "p1wprt1l": {
    "image": "faces/p1wprt1l.webp",
    "short": "김민재",
    "latin": "KIM"
  },
  "p1hycsia": {
    "image": "faces/p1hycsia.webp",
    "short": "하키미",
    "latin": "HAKIMI"
  },
  "pzwq77k": {
    "image": "faces/pzwq77k.webp",
    "short": "비티냐",
    "latin": "VITINHA"
  },
  "pw4dged": {
    "image": "faces/pw4dged.webp",
    "short": "벨링엄",
    "latin": "BELLINGHAM"
  },
  "p19lv33g": {
    "image": "faces/p19lv33g.webp",
    "short": "이강인",
    "latin": "LEE"
  },
  "p13ua4gm": {
    "image": "faces/p13ua4gm.webp",
    "short": "야말",
    "latin": "YAMAL"
  },
  "pez3cle": {
    "image": "faces/pez3cle.webp",
    "short": "홀란",
    "latin": "HAALAND"
  },
  "p1mrhf2e": {
    "image": "faces/p1mrhf2e.webp",
    "short": "음바페",
    "latin": "MBAPPÉ"
  },
  "p1skidoe": {
    "image": "faces/p1skidoe.webp",
    "short": "케인",
    "latin": "KANE"
  },
  "p16ngys8": {
    "image": "faces/p16ngys8.webp",
    "short": "라이스",
    "latin": "RICE"
  },
  "p1lux0u1": {
    "image": "faces/p1lux0u1.webp",
    "short": "살리바",
    "latin": "SALIBA"
  },
  "pd2td2d": {
    "image": "faces/pd2td2d.webp",
    "short": "사카",
    "latin": "SAKA"
  },
  "pe7tpg4": {
    "image": "faces/pe7tpg4.webp",
    "short": "무시알라",
    "latin": "MUSIALA"
  },
  "p17btn7a": {
    "image": "faces/p17btn7a.webp",
    "short": "페드리",
    "latin": "PEDRI"
  }
};

