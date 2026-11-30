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
  },
  "pba0rij": {
    "image": "faces/pba0rij.webp",
    "short": "로드리",
    "latin": "RODRI"
  },
  "p1id1mql": {
    "image": "faces/p1id1mql.webp",
    "short": "뎀벨레",
    "latin": "DEMBÉLÉ"
  },
  "p1n1trb9": {
    "image": "faces/p1n1trb9.webp",
    "short": "비니시우스",
    "latin": "VINÍCIUS JÚNIOR"
  },
  "p1cytyvl": {
    "image": "faces/p1cytyvl.webp",
    "short": "하피냐",
    "latin": "RAPHINHA"
  },
  "p4v8f2n": {
    "image": "faces/p4v8f2n.webp",
    "short": "알리송",
    "latin": "ALISSON"
  },
  "pov74lq": {
    "image": "faces/pov74lq.webp",
    "short": "비르츠",
    "latin": "WIRTZ"
  },
  "p1ir31a9": {
    "image": "faces/p1ir31a9.webp",
    "short": "돈나룸마",
    "latin": "DONNARUMMA"
  },
  "p8yixbn": {
    "image": "faces/p8yixbn.webp",
    "short": "발베르데",
    "latin": "VALVERDE"
  },
  "p3w095t": {
    "image": "faces/p3w095t.webp",
    "short": "알바레스",
    "latin": "ALVAREZ"
  },
  "p1bhldme": {
    "image": "faces/p1bhldme.webp",
    "short": "키미히",
    "latin": "KIMMICH"
  },
  "pyivq9o": {
    "image": "faces/pyivq9o.webp",
    "short": "라우타로",
    "latin": "MARTÍNEZ"
  },
  "pygafsy": {
    "image": "faces/pygafsy.webp",
    "short": "이사크",
    "latin": "ISAK"
  },
  "p1nylfb7": {
    "image": "faces/p1nylfb7.webp",
    "short": "크바라츠헬리아",
    "latin": "KVARATSKHELIA"
  },
  "pjempav": {
    "image": "faces/pjempav.webp",
    "short": "가브리엘",
    "latin": "GABRIEL"
  },
  "pdzyfcx": {
    "image": "faces/pdzyfcx.webp",
    "short": "외데고르",
    "latin": "ØDEGAARD"
  },
  "p1yrdv8w": {
    "image": "faces/p1yrdv8w.webp",
    "short": "기마랑이스",
    "latin": "GUIMARÃES"
  },
  "p1b36r3w": {
    "image": "faces/p1b36r3w.webp",
    "short": "오블락",
    "latin": "OBLAK"
  },
  "p1g5bhon": {
    "image": "faces/p1g5bhon.webp",
    "short": "더 용",
    "latin": "DE JONG"
  },
  "ph103qn": {
    "image": "faces/ph103qn.webp",
    "short": "바스토니",
    "latin": "BASTONI"
  },
  "p18vhu9l": {
    "image": "faces/p18vhu9l.webp",
    "short": "바렐라",
    "latin": "BARELLA"
  },
  "p1xrfv9p": {
    "image": "faces/p1xrfv9p.webp",
    "short": "맥알리스터",
    "latin": "MAC ALLISTER"
  },
  "pz6ot6h": {
    "image": "faces/pz6ot6h.webp",
    "short": "디아스",
    "latin": "DIAS"
  },
  "p374nz3": {
    "image": "faces/p374nz3.webp",
    "short": "네베스",
    "latin": "NEVES"
  },
  "p2abd5z": {
    "image": "faces/p2abd5z.webp",
    "short": "라야",
    "latin": "RAYA"
  },
  "pe5sdbb": {
    "image": "faces/pe5sdbb.webp",
    "short": "수비멘디",
    "latin": "ZUBIMENDI"
  },
  "p1lf3bjk": {
    "image": "faces/p1lf3bjk.webp",
    "short": "요케레스",
    "latin": "GYÖKERES"
  },
  "p1xjva1v": {
    "image": "faces/p1xjva1v.webp",
    "short": "디아스",
    "latin": "DÍAZ"
  },
  "p1nigxjk": {
    "image": "faces/p1nigxjk.webp",
    "short": "소보슬라이",
    "latin": "SZOBOSZLAI"
  },
  "puoy52q": {
    "image": "faces/puoy52q.webp",
    "short": "흐라번베르흐",
    "latin": "GRAVENBERCH"
  },
  "pbrjit5": {
    "image": "faces/pbrjit5.webp",
    "short": "그바르디올",
    "latin": "GVARDIOL"
  },
  "p1rzs4ss": {
    "image": "faces/p1rzs4ss.webp",
    "short": "포든",
    "latin": "FODEN"
  },
  "pncf9s3": {
    "image": "faces/pncf9s3.webp",
    "short": "맥토미니",
    "latin": "MCTOMINAY"
  },
  "p1931hh": {
    "image": "faces/p1931hh.webp",
    "short": "두에",
    "latin": "DOUÉ"
  },
  "p1jlkk9u": {
    "image": "faces/p1jlkk9u.webp",
    "short": "에제",
    "latin": "EZE"
  },
  "p191z52": {
    "image": "faces/p191z52.webp",
    "short": "로메로",
    "latin": "ROMERO"
  },
  "py2ftvs": {
    "image": "faces/py2ftvs.webp",
    "short": "루크먼",
    "latin": "LOOKMAN"
  },
  "p1udpk1q": {
    "image": "faces/p1udpk1q.webp",
    "short": "기라시",
    "latin": "GUIRASSY"
  },
  "p1rf9uj3": {
    "image": "faces/p1rf9uj3.webp",
    "short": "쿤데",
    "latin": "KOUNDÉ"
  },
  "pf4gfvf": {
    "image": "faces/pf4gfvf.webp",
    "short": "올모",
    "latin": "OLMO"
  },
  "p17j8wyx": {
    "image": "faces/p17j8wyx.webp",
    "short": "디마르코",
    "latin": "DIMARCO"
  },
  "p1i850n5": {
    "image": "faces/p1i850n5.webp",
    "short": "찰하놀루",
    "latin": "ÇALHANOĞLU"
  },
  "p1ta3x00": {
    "image": "faces/p1ta3x00.webp",
    "short": "튀람",
    "latin": "THURAM"
  },
  "p1h2oty1": {
    "image": "faces/p1h2oty1.webp",
    "short": "각포",
    "latin": "GAKPO"
  },
  "p1sst16c": {
    "image": "faces/p1sst16c.webp",
    "short": "바르콜라",
    "latin": "BARCOLA"
  },
  "px7oysj": {
    "image": "faces/px7oysj.webp",
    "short": "페르난데스",
    "latin": "FERNÁNDEZ"
  },
  "p46sp0": {
    "image": "faces/p46sp0.webp",
    "short": "더 브라위너",
    "latin": "DE BRUYNE"
  },
  "p113gjh4": {
    "image": "faces/p113gjh4.webp",
    "short": "마르키뉴스",
    "latin": "MARQUINHOS"
  },
  "p1uq3kcp": {
    "image": "faces/p1uq3kcp.webp",
    "short": "루이스",
    "latin": "RUIZ"
  },
  "p2fm4eh": {
    "image": "faces/p2fm4eh.webp",
    "short": "알렉산더아놀드",
    "latin": "ALEXANDER-ARNOLD"
  },
  "psqkz6u": {
    "image": "faces/psqkz6u.webp",
    "short": "코나테",
    "latin": "KONATÉ"
  },
  "p1fp2xkb": {
    "image": "faces/p1fp2xkb.webp",
    "short": "뤼디거",
    "latin": "RÜDIGER"
  },
  "p13yetj7": {
    "image": "faces/p13yetj7.webp",
    "short": "추아메니",
    "latin": "TCHOUAMÉNI"
  },
  "pf0cdnm": {
    "image": "faces/pf0cdnm.webp",
    "short": "실바",
    "latin": "SILVA"
  },
  "pehalps": {
    "image": "faces/pehalps.webp",
    "short": "호드리구",
    "latin": "RODRYGO"
  },
  "p1w2tqv1": {
    "image": "faces/p1w2tqv1.webp",
    "short": "팀버르",
    "latin": "TIMBER"
  },
  "p1mj6e0b": {
    "image": "faces/p1mj6e0b.webp",
    "short": "그리말도",
    "latin": "GRIMALDO"
  },
  "p6cyyb": {
    "image": "faces/p6cyyb.webp",
    "short": "코벨",
    "latin": "KOBEL"
  },
  "p3f3767": {
    "image": "faces/p3f3767.webp",
    "short": "슐로터베크",
    "latin": "SCHLOTTERBECK"
  },
  "p12jhctl": {
    "image": "faces/p12jhctl.webp",
    "short": "쿠바르시",
    "latin": "CUBARSÍ"
  },
  "p1qpdggt": {
    "image": "faces/p1qpdggt.webp",
    "short": "타",
    "latin": "TAH"
  },
  "peilyd3": {
    "image": "faces/peilyd3.webp",
    "short": "데이비스",
    "latin": "DAVIES"
  },
  "p18t79vw": {
    "image": "faces/p18t79vw.webp",
    "short": "마마르다슈빌리",
    "latin": "MAMARDASHVILI"
  },
  "p24xcem": {
    "image": "faces/p24xcem.webp",
    "short": "셰르키",
    "latin": "CHERKI"
  },
  "p7qbgwt": {
    "image": "faces/p7qbgwt.webp",
    "short": "세메뇨",
    "latin": "SEMENYO"
  },
  "p1mjd94k": {
    "image": "faces/p1mjd94k.webp",
    "short": "파초",
    "latin": "PACHO"
  },
  "pqe8dz0": {
    "image": "faces/pqe8dz0.webp",
    "short": "밀리탕",
    "latin": "MILITÃO"
  },
  "p1u8imah": {
    "image": "faces/p1u8imah.webp",
    "short": "카마빙가",
    "latin": "CAMAVINGA"
  },
  "p1rq4g41": {
    "image": "faces/p1rq4g41.webp",
    "short": "메리노",
    "latin": "MERINO"
  },
  "p1a3po54": {
    "image": "faces/p1a3po54.webp",
    "short": "하베르츠",
    "latin": "HAVERTZ"
  },
  "pa4iy1f": {
    "image": "faces/pa4iy1f.webp",
    "short": "바에나",
    "latin": "BAENA"
  },
  "phxm79y": {
    "image": "faces/phxm79y.webp",
    "short": "데이비드",
    "latin": "DAVID"
  },
  "p1tda6ra": {
    "image": "faces/p1tda6ra.webp",
    "short": "가비",
    "latin": "GAVI"
  },
  "pzegjnm": {
    "image": "faces/pzegjnm.webp",
    "short": "로페스",
    "latin": "LÓPEZ"
  },
  "pmfbbp2": {
    "image": "faces/pmfbbp2.webp",
    "short": "고든",
    "latin": "GORDON"
  },
  "p1xjc2io": {
    "image": "faces/p1xjc2io.webp",
    "short": "노이어",
    "latin": "NEUER"
  },
  "pk4klq0": {
    "image": "faces/pk4klq0.webp",
    "short": "스톤스",
    "latin": "STONES"
  },
  "p1laxx1l": {
    "image": "faces/p1laxx1l.webp",
    "short": "아칸지",
    "latin": "AKANJI"
  },
  "p15p6alm": {
    "image": "faces/p15p6alm.webp",
    "short": "프림퐁",
    "latin": "FRIMPONG"
  },
  "pmhf9vl": {
    "image": "faces/pmhf9vl.webp",
    "short": "아라우호",
    "latin": "ARAÚJO"
  },
  "p85fbfn": {
    "image": "faces/p85fbfn.webp",
    "short": "게히",
    "latin": "GUÉHI"
  },
  "p1b4otdk": {
    "image": "faces/p1b4otdk.webp",
    "short": "도쿠",
    "latin": "DOKU"
  },
  "p91v7dq": {
    "image": "faces/p91v7dq.webp",
    "short": "자이르에메리",
    "latin": "ZAÏRE-EMERY"
  },
  "pwmtl4m": {
    "image": "faces/pwmtl4m.webp",
    "short": "토레스",
    "latin": "TORRES"
  },
  "p1d2hwwx": {
    "image": "faces/p1d2hwwx.webp",
    "short": "쿠쿠레야",
    "latin": "CUCURELLA"
  },
  "p1ntzj3e": {
    "image": "faces/p1ntzj3e.webp",
    "short": "둠프리스",
    "latin": "DUMFRIES"
  },
  "p14uvo14": {
    "image": "faces/p14uvo14.webp",
    "short": "귈러",
    "latin": "GÜLER"
  },
  "pztcvae": {
    "image": "faces/pztcvae.webp",
    "short": "르 노르망",
    "latin": "LE NORMAND"
  },
  "p8a50h9": {
    "image": "faces/p8a50h9.webp",
    "short": "요렌테",
    "latin": "LLORENTE"
  },
  "p1bxgwqh": {
    "image": "faces/p1bxgwqh.webp",
    "short": "쇠를로트",
    "latin": "SØRLOTH"
  },
  "pn0phe0": {
    "image": "faces/pn0phe0.webp",
    "short": "가르시아",
    "latin": "GARCÍA"
  },
  "p1fr88a0": {
    "image": "faces/p1fr88a0.webp",
    "short": "발데",
    "latin": "BALDE"
  },
  "pihnvpv": {
    "image": "faces/pihnvpv.webp",
    "short": "코바치치",
    "latin": "KOVAČIĆ"
  },
  "prc42u3": {
    "image": "faces/prc42u3.webp",
    "short": "로보트카",
    "latin": "LOBOTKA"
  },
  "p1h35zhu": {
    "image": "faces/p1h35zhu.webp",
    "short": "슈발리에",
    "latin": "CHEVALIER"
  },
  "p1azd9py": {
    "image": "faces/p1azd9py.webp",
    "short": "하위선",
    "latin": "HUIJSEN"
  },
  "p92j2uw": {
    "image": "faces/p92j2uw.webp",
    "short": "인카피에",
    "latin": "HINCAPIÉ"
  },
  "pf58wtf": {
    "image": "faces/pf58wtf.webp",
    "short": "마두에케",
    "latin": "MADUEKE"
  },
  "ptnxox9": {
    "image": "faces/ptnxox9.webp",
    "short": "한츠코",
    "latin": "HANCKO"
  },
  "p1v2bgjq": {
    "image": "faces/p1v2bgjq.webp",
    "short": "바리오스",
    "latin": "BARRIOS"
  },
  "p6k7amb": {
    "image": "faces/p6k7amb.webp",
    "short": "아데예미",
    "latin": "ADEYEMI"
  }
};


