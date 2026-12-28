import { additionalBibliography } from './bibliographySupplement.js';
import { buildAmazonBookUrl } from './amazonAssociates.js';

// サイトに掲載した記録の書誌情報。
export const bibliography = [
  {
    "key": "sayabane-1-takakuwa-et-al-2011-mikurajima",
    "type": "article",
    "title": "御蔵島におけるシラホシカミキリ属2種の後食植物",
    "authors": [
      "高桑正敏",
      "岸本年郎",
      "岸田泰則",
      "須田真一"
    ],
    "year": "2011",
    "journal": "さやばね ニューシリーズ",
    "issue": "1",
    "pages": "18-21",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(1)-18-21.pdf"
  },
  {
    "key": "sayabane-1-kurihara-fukutomi-2011-cupes",
    "type": "article",
    "title": "ツヤナガタマムシの寄主植物の記録",
    "authors": [
      "栗原隆",
      "福富宏和"
    ],
    "year": "2011",
    "journal": "さやばね ニューシリーズ",
    "issue": "1",
    "pages": "26-27",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(1)-26-27.pdf"
  },
  {
    "key": "sayabane-1-fukutomi-kurihara-2011-auroapicalis",
    "type": "article",
    "title": "日本におけるツマキナガタマムシの寄主植物および西表島からの記録",
    "authors": [
      "福富宏和",
      "栗原隆"
    ],
    "year": "2011",
    "journal": "さやばね ニューシリーズ",
    "issue": "1",
    "pages": "27",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(1)-27.pdf"
  },
  {
    "key": "sayabane-12-suzuki-minami-masuoka-2013-cleoporus",
    "title": "サクラサルハムシ（ハムシ科，サルハムシ亜科）の寄主植物選好性－富山県射水市の県民公園‘太閤山ランド’における大発生をめぐって－",
    "authors": [
      "鈴木邦雄",
      "南雅之",
      "増岡裕大"
    ],
    "type": "article",
    "year": "2013",
    "journal": "さやばね ニューシリーズ",
    "issue": "12",
    "pages": "38-55",
    "pageLinks": {
      "p. 41": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(12)-38-55.pdf#page=4",
    },
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(12)-38-55.pdf"
  },
  {
    "key": "sayabane-12-suzuki-2013-lypesthes",
    "title": "ニホンケブカサルハムシの新寄主植物",
    "authors": [
      "鈴木邦雄"
    ],
    "type": "article",
    "year": "2013",
    "journal": "さやばね ニューシリーズ",
    "issue": "12",
    "pages": "55",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(12)-38-55.pdf#page=18"
  },
  {
    "key": "sayabane-17-suzuki-2015-basilepta",
    "title": "アオバネサルハムシ（ハムシ科，サルハムシ亜科）の寄主植物選好性（予報）",
    "authors": [
      "鈴木邦雄"
    ],
    "type": "article",
    "year": "2015",
    "journal": "さやばね ニューシリーズ",
    "issue": "17",
    "pages": "17-21",
    "pageLinks": {
      "p. 18": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(17)-17-21.pdf#page=2",
      "p. 19": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(17)-17-21.pdf#page=3",
    },
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(17)-17-21.pdf"
  },
  {
    "key": "sayabane-17-suzuki-2015-lypesthes",
    "title": "ニホンケブカサルハムシ（ハムシ科，サルハムシ亜科）の新寄主植物（追加）",
    "authors": [
      "鈴木邦雄"
    ],
    "type": "article",
    "year": "2015",
    "journal": "さやばね ニューシリーズ",
    "issue": "17",
    "pages": "21",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(17)-17-21.pdf#page=5"
  },
  {
    "key": "sayabane-17-suzuki-2015-argopistes",
    "title": "富山県におけるヘリグロテントウトビハムシ（ハムシ科，トビハムシ亜科）の寄主植物",
    "authors": [
      "鈴木邦雄"
    ],
    "type": "article",
    "year": "2015",
    "journal": "さやばね ニューシリーズ",
    "issue": "17",
    "pages": "22-23",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(17)-22-23.pdf"
  },
  {
    "key": "sayabane-5-imasaka-ishizeki-2012",
    "title": "サツマイモヒサゴトビハムシのエンサイへの加害，および国内における分布と単為生殖個体群の存在について",
    "authors": [
      "今坂正一",
      "石関博"
    ],
    "type": "article",
    "year": "2012",
    "journal": "さやばね ニューシリーズ",
    "issue": "5",
    "pages": "18-21",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/SayabaneNS(5)-18-21.pdf"
  },
  {
    "key": "sayabane-5-kusakabe-2012",
    "title": "シカの採食に伴う林床植生の単純化がハムシ科甲虫数種の食性に及ぼす影響",
    "authors": [
      "日下部良康"
    ],
    "type": "article",
    "year": "2012",
    "journal": "さやばね ニューシリーズ",
    "issue": "5",
    "pages": "22-27",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/SayabaneNS(5)-22-27.pdf"
  },
  {
    "key": "sayabane-10-suenaga-hori-2013",
    "title": "北海道におけるアシナガトビハムシ属Longitarsus4種の分布記録と生態に関する知見",
    "authors": [
      "末長晴輝",
      "堀繁久"
    ],
    "type": "article",
    "year": "2013",
    "journal": "さやばね ニューシリーズ",
    "issue": "10",
    "pages": "20-22",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/SayabaneNS(10)-20-22.pdf"
  },
  {
    "key": "sayabane-30-suzuki-minami-2018",
    "title": "キボシツツハムシとムツキボシツツハムシ（ハムシ科，ツツハムシ亜科）の地理的分布と寄主植物",
    "authors": [
      "鈴木邦雄",
      "南雅之"
    ],
    "type": "article",
    "year": "2018",
    "journal": "さやばね ニューシリーズ",
    "issue": "30",
    "pages": "10-21",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabane(30)_10-21.pdf"
  },
  {
    "key": "sayabane-5-takakuwa-2012-glenea",
    "type": "article",
    "title": "御蔵島および三宅島におけるシラホシカミキリ属の後食植物の追加知見",
    "authors": [
      "高桑正敏"
    ],
    "year": "2012",
    "journal": "さやばね ニューシリーズ",
    "issue": "5",
    "pages": "53-54",
    "url": "https://coleoptera.sakura.ne.jp/SayabaneNS/SayabaneNS(5)-53-54.pdf"
  },
  {
    "key": "ga-tsushin-175-sugi-yamamoto-protomiselia-1993",
    "title": "針葉樹につくフタスジヨトウ",
    "authors": [
      "杉繁郎",
      "山本光人"
    ],
    "year": "1993",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "175",
    "pages": "433-435",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj175.pdf#page=1"
  },
  {
    "key": "ga-tsushin-195-matsuura-ueda-paracrama-1997",
    "title": "ウスアオリンガの食草",
    "authors": [
      "松浦邦昭",
      "上田明良"
    ],
    "year": "1997",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "195",
    "pages": "333",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj195.pdf#page=13"
  },
  {
    "key": "ga-tsushin-201-tominaga-sugi-herpetogramma-1998",
    "title": "ヘリグロキイロノメイガの食草はクサトベラ",
    "authors": [
      "富永智",
      "杉繁郎"
    ],
    "year": "1998",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "201",
    "pages": "3",
    "url": "https://publ.moth.jp/tsushin/201-250/jhj201.pdf#page=3"
  },
  {
    "key": "ga-tsushin-154-sugi-fluki-1989",
    "title": "フキにつくクロフキマダラノメイガの幼虫",
    "authors": [
      "杉繁郎"
    ],
    "year": "1989",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "154",
    "pages": "59-60",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj154.pdf#page=11"
  },
  {
    "key": "ga-tsushin-154-ogi-lithomoia-1989",
    "title": "シロスジキリガの食草追加",
    "authors": [
      "小木広行"
    ],
    "year": "1989",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "154",
    "pages": "60",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj154.pdf#page=12"
  },
  {
    "key": "ga-tsushin-154-ogi-lithophane-1989",
    "title": "クモガタキリガの食草と幼虫",
    "authors": [
      "小木広行"
    ],
    "year": "1989",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "154",
    "pages": "61",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj154.pdf#page=13"
  },
  {
    "key": "ga-tsushin-156-iwasaki-herminia-1989",
    "title": "キタミスジアツバの幼虫飼育の1例",
    "authors": [
      "岩崎史郎"
    ],
    "year": "1989",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "156",
    "pages": "81-82",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj156.pdf#page=1"
  },
  {
    "key": "ga-tsushin-156-iwasaki-meganephria-1989",
    "title": "ミドリハガタヨトウの幼虫と食樹",
    "authors": [
      "岩崎史郎"
    ],
    "year": "1989",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "156",
    "pages": "82",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj156.pdf#page=2"
  },
  {
    "key": "ga-tsushin-156-nakamura-sugi-quadricalcarifera-1989",
    "title": "プライヤアオシャチホコの新食樹",
    "authors": [
      "中村正直",
      "杉繁郎"
    ],
    "year": "1989",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "156",
    "pages": "86",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj156.pdf#page=6"
  },
  {
    "key": "ga-tsushin-158-ogi-euclidia-1990",
    "title": "ツメクサキシタバの食草と幼虫",
    "authors": [
      "小木広行"
    ],
    "year": "1990",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "158",
    "pages": "129",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj158.pdf#page=1"
  },
  {
    "key": "ga-tsushin-158-ogi-xestia-1990",
    "title": "クロフトビイロヤガの幼虫と食草",
    "authors": [
      "小木広行"
    ],
    "year": "1990",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "158",
    "pages": "132",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj158.pdf#page=4"
  },
  {
    "key": "ga-tsushin-159-ogi-erythroplusia-1990",
    "title": "ギンスジキンウワバおよびセアカキンウワバの食草",
    "authors": [
      "小木広行"
    ],
    "year": "1990",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "159",
    "pages": "146",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj159.pdf#page=2"
  },
  {
    "key": "ga-tsushin-157-nakamura-rivula-1990",
    "title": "クリイロアツバの幼生期",
    "authors": [
      "中村正直"
    ],
    "year": "1990",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "157",
    "pages": "101-106",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj157.pdf#page=5"
  },
  {
    "key": "ga-tsushin-160-nakamura-funakoshi-conistra-1990",
    "title": "イセキリガの幼生期：ツゲを食する6番目の蛾の発見",
    "authors": [
      "中村正直",
      "船越進太郎"
    ],
    "year": "1990",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "160",
    "pages": "162-168",
    "url": "https://publ.moth.jp/tsushin/151-200/jhj160.pdf#page=2"
  },
  {
    "key": "ga-tsushin-129-p62-watanabe",
    "title": "シロシタホタルガの一食樹",
    "authors": [
      "渡辺一雄"
    ],
    "year": "1984",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "129",
    "pages": "62",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj129.pdf#page=14"
  },
  {
    "key": "ga-tsushin-131-p93-sugi",
    "title": "ウスマダラアツバの食樹はハクウンボク",
    "authors": [
      "杉繁郎"
    ],
    "year": "1985",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "131",
    "pages": "93",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj131.pdf#page=13"
  },
  {
    "key": "ga-tsushin-132-p103-sugi",
    "title": "奄美大島でクロツバメの大発生",
    "authors": [
      "杉繁郎"
    ],
    "year": "1985",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "132",
    "pages": "103",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj132.pdf#page=7"
  },
  {
    "key": "ga-tsushin-137-p183-togashi-exact",
    "title": "石川県産ガ類の食草5",
    "authors": [
      "富樫一次"
    ],
    "year": "1986",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "137",
    "pages": "183-185",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj137.pdf#page=7",
    "pageLinks": {
      "p. 184": "https://publ.moth.jp/tsushin/101-150/jhj137.pdf#page=8",
      "p. 185": "https://publ.moth.jp/tsushin/101-150/jhj137.pdf#page=9"
    }
  },
  {
    "key": "ga-tsushin-142-p267-nakamura-yamamoto",
    "title": "フジシロミャクヨトウの幼虫と蛹（富士山亜高山帯砂礫地帯の蛾I）",
    "authors": [
      "中村正直",
      "山本光人"
    ],
    "year": "1987",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "142",
    "pages": "267-270",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj142.pdf#page=11"
  },
  {
    "key": "ga-tsushin-143-p281-nakamura",
    "title": "モンムラサキクチバの食草",
    "authors": [
      "中村正直"
    ],
    "year": "1987",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "143",
    "pages": "281",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj143.pdf#page=9"
  },
  {
    "key": "ga-tsushin-103-p37-miyata",
    "title": "リュウキュウキノカワガの幼期について",
    "authors": [
      "宮田保"
    ],
    "year": "1979",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "103",
    "pages": "37-39",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj103.pdf#page=3"
  },
  {
    "key": "ga-tsushin-103-p39-sugi",
    "title": "シメキクロコブガ幼虫をクヌギでとる",
    "authors": [
      "杉繁郎"
    ],
    "year": "1979",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "103",
    "pages": "39",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj103.pdf#page=5"
  },
  {
    "key": "ga-tsushin-109-iijima-1980-list-v",
    "title": "北海道東部の蛾類目録（V）",
    "authors": [
      "飯島一雄"
    ],
    "year": "1980",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "109",
    "pages": "131-141",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj109.pdf#page=1"
  },
  {
    "key": "ga-tsushin-114-p221-kogi",
    "title": "Eucarta 属（ヤガ科）2種の幼虫",
    "authors": [
      "小木広行"
    ],
    "year": "1982",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "114",
    "pages": "221-222",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj114.pdf#page=9"
  },
  {
    "key": "ga-tsushin-114-p222-kogi",
    "title": "オビウスイロヨトウの幼虫",
    "authors": [
      "小木広行"
    ],
    "year": "1982",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "114",
    "pages": "222",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj114.pdf#page=10"
  },
  {
    "key": "ga-tsushin-116-p247-kogi",
    "title": "Lygephila 属4種の食草と幼虫",
    "authors": [
      "小木広行"
    ],
    "year": "1982",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "116",
    "pages": "247-249",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj116.pdf#page=3"
  },
  {
    "key": "ga-tsushin-118-p286-sugi",
    "title": "イワシモツケにつくアズミキシタバ幼虫の発見",
    "authors": [
      "杉繁郎"
    ],
    "year": "1982",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "118",
    "pages": "286-288",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj118.pdf#page=6"
  },
  {
    "key": "ga-tsushin-118-p291-sugi",
    "title": "ナシについていたノコメキシタバ幼虫",
    "authors": [
      "杉繁郎"
    ],
    "year": "1982",
    "journal": "蛾類通信",
    "type": "article",
    "issue": "118",
    "pages": "291",
    "url": "https://publ.moth.jp/tsushin/101-150/jhj118.pdf#page=11"
  },
  {
    "key": "ga-tsushin-165-sugi-1991-artemisia",
    "type": "article",
    "title": "アサギリヨトウの食草はヨモギ",
    "authors": [
      "杉繁郎"
    ],
    "year": "1991",
    "journal": "蛾類通信",
    "issue": "165",
    "pages": "270",
    "pageLinks": {
      "p. 270": "https://publ.moth.jp/tsushin/151-200/jhj165.pdf#page=14"
    }
  },
  {
    "key": "ga-tsushin-201-tominaga-1998-thyridid-pyralid",
    "type": "article",
    "title": "沖縄本島におけるマドガ1種とノメイガ2種の食草",
    "authors": [
      "富永智"
    ],
    "year": "1998",
    "journal": "蛾類通信",
    "issue": "201",
    "pages": "7-8",
    "pageLinks": {
      "p. 7": "https://publ.moth.jp/tsushin/201-250/jhj201.pdf#page=7"
    }
  },
  {
    "key": "ga-tsushin-204-murase-1999-phycitinae",
    "type": "article",
    "title": "マダラメイガ2種の幼虫",
    "authors": [
      "村瀬ますみ"
    ],
    "year": "1999",
    "journal": "蛾類通信",
    "issue": "204",
    "pages": "61-62",
    "pageLinks": {
      "p. 61": "https://publ.moth.jp/tsushin/201-250/jhj204.pdf#page=5"
    }
  },
  {
    "key": "ga-tsushin-204-murase-1999-moca",
    "type": "article",
    "title": "カザリニセハマキの幼虫をイボタノキから採集",
    "authors": [
      "村瀬ますみ"
    ],
    "year": "1999",
    "journal": "蛾類通信",
    "issue": "204",
    "pages": "62",
    "pageLinks": {
      "p. 62": "https://publ.moth.jp/tsushin/201-250/jhj204.pdf#page=6"
    }
  },
  {
    "key": "ga-tsushin-168-nakamura-1992",
    "type": "article",
    "title": "アカマエアオリンガの新食草",
    "authors": [
      "中村正直"
    ],
    "year": "1992",
    "journal": "蛾類通信",
    "issue": "168",
    "pages": "317",
    "pageLinks": {
      "p. 317": "https://publ.moth.jp/tsushin/151-200/jhj168.pdf#page=13"
    }
  },
  {
    "key": "ga-tsushin-168-nishihara-1992-tamba",
    "type": "article",
    "title": "チョウセンツマキリアツバの追加食草について",
    "authors": [
      "西原かよ子"
    ],
    "year": "1992",
    "journal": "蛾類通信",
    "issue": "168",
    "pages": "317",
    "pageLinks": {
      "p. 317": "https://publ.moth.jp/tsushin/151-200/jhj168.pdf#page=13"
    }
  },
  {
    "key": "ga-tsushin-168-nishihara-1992-eterusia",
    "type": "article",
    "title": "オキナワルリチラシの幼生期について",
    "authors": [
      "西原かよ子"
    ],
    "year": "1992",
    "journal": "蛾類通信",
    "issue": "168",
    "pages": "307-317",
    "pageLinks": {
      "p. 309": "https://publ.moth.jp/tsushin/151-200/jhj168.pdf#page=5",
      "p. 315": "https://publ.moth.jp/tsushin/151-200/jhj168.pdf#page=11"
    }
  },
  {
    "key": "ga-tsushin-136-ogi-1986-hydraecia",
    "type": "article",
    "title": "フキヨトウの幼虫と食草",
    "authors": [
      "小木広行"
    ],
    "year": "1986",
    "journal": "蛾類通信",
    "issue": "136",
    "pages": "168",
    "pageLinks": {
      "p. 168": "https://publ.moth.jp/tsushin/101-150/jhj136.pdf#page=8"
    }
  },
  {
    "key": "ga-tsushin-121-ogi-1983-jodia",
    "type": "article",
    "title": "ミスジキリガの食草追加",
    "authors": [
      "小木広行"
    ],
    "year": "1983",
    "journal": "蛾類通信",
    "issue": "121",
    "pages": "331",
    "pageLinks": {
      "p. 331": "https://publ.moth.jp/tsushin/101-150/jhj121.pdf#page=3"
    }
  },
  {
    "key": "ga-tsushin-163-sugi-1991-sphinx",
    "type": "article",
    "title": "東京都内でツツジにつくコエビガラスズメ",
    "authors": [
      "杉繁郎"
    ],
    "year": "1991",
    "journal": "蛾類通信",
    "issue": "163",
    "pages": "219",
    "pageLinks": {
      "p. 219": "https://publ.moth.jp/tsushin/151-200/jhj163.pdf#page=11"
    }
  },
  {
    "key": "ga-tsushin-166-sugi-1992-narangodes",
    "type": "article",
    "title": "リュウキュウマツを食樹とするリュウキュウコリンガの幼生期",
    "authors": [
      "杉繁郎"
    ],
    "year": "1992",
    "journal": "蛾類通信",
    "issue": "166",
    "pages": "273-275",
    "pageLinks": {
      "p. 274": "https://publ.moth.jp/tsushin/151-200/jhj166.pdf#page=2"
    }
  },
  {
    "key": "ga-tsushin-170-sugi-1992-anacronicta",
    "type": "article",
    "title": "ナマリケンモンの飼育",
    "authors": [
      "杉繁郎"
    ],
    "year": "1992",
    "journal": "蛾類通信",
    "issue": "170",
    "pages": "366",
    "pageLinks": {
      "p. 366": "https://publ.moth.jp/tsushin/151-200/jhj170.pdf#page=14"
    }
  },
  {
    "key": "ga-tsushin-172-nakamura-1993-balataea",
    "type": "article",
    "title": "ヤホシホソマダラの幼虫",
    "authors": [
      "中村正直"
    ],
    "year": "1993",
    "journal": "蛾類通信",
    "issue": "172",
    "pages": "385-388",
    "pageLinks": {
      "p. 385": "https://publ.moth.jp/tsushin/151-200/jhj172.pdf#page=1"
    }
  },
  {
    "key": "ga-tsushin-202-tominaga-1999-hyposidra",
    "type": "article",
    "title": "ミカンコエダシャクの食草としてのサルスベリ",
    "authors": [
      "富永智"
    ],
    "year": "1999",
    "journal": "蛾類通信",
    "issue": "202",
    "pages": "20",
    "pageLinks": {
      "p. 20": "https://publ.moth.jp/tsushin/201-250/jhj202.pdf#page=4"
    }
  },
  {
    "key": "ga-tsushin-124-nakamura-1984-spodoptera",
    "type": "article",
    "title": "日本でのシロイチモジヨトウの飼育例",
    "authors": [
      "中村正直"
    ],
    "year": "1984",
    "journal": "蛾類通信",
    "issue": "124",
    "pages": "382",
    "pageLinks": {
      "p. 382": "https://publ.moth.jp/tsushin/101-150/jhj124.pdf#page=6"
    }
  },
  {
    "key": "ga-tsushin-128-nakamura-1984-fallax-flavomacula",
    "type": "article",
    "title": "アトヘリヒトホシアツバとキボシアツバの食草",
    "authors": [
      "中村正直"
    ],
    "year": "1984",
    "journal": "蛾類通信",
    "issue": "128",
    "pages": "46",
    "pageLinks": {
      "p. 46": "https://publ.moth.jp/tsushin/101-150/jhj128.pdf#page=14"
    }
  },
  {
    "key": "ga-tsushin-194-murase-1997-vitex",
    "type": "article",
    "title": "ハマゴウに寄生する蛾3種",
    "authors": [
      "村瀬ますみ"
    ],
    "year": "1997",
    "journal": "蛾類通信",
    "issue": "194",
    "pages": "312-313",
    "pageLinks": {
      "p. 312": "https://publ.moth.jp/tsushin/151-200/jhj194.pdf#page=8"
    }
  },
  {
    "key": "ga-tsushin-181-nakamura-1994-peridroma",
    "type": "article",
    "title": "ニセタマナヤガ幼虫の奇妙な食性について",
    "authors": [
      "中村正直"
    ],
    "year": "1994",
    "journal": "蛾類通信",
    "issue": "181",
    "pages": "85-86",
    "pageLinks": {
      "p. 85": "https://publ.moth.jp/tsushin/151-200/jhj181.pdf#page=3"
    }
  },
  {
    key: 'nihonsan-garui-hyojun-1',
    title: '日本産蛾類標準図鑑 1',
    editors: ['岸田泰則'],
    year: '2011',
    publisher: '学研教育出版',
    pages: '352p',
    size: '31cm',
    isbn10: '405403845X',
    isbn13: '978-4-05-403845-5',
    url: buildAmazonBookUrl('405403845X'),
    note: '第1巻'
  },
  {
    key: 'hamushi-notes-1',
    url: 'https://drive.google.com/file/d/1e828AdpP00JBpAh6PRgIJ-GARsns2sea/view',
    references: ['神奈川虫報 (156): 日本産ハムシ科生態覚書 (1)'],
    type: 'article',
    title: '日本産ハムシ科生態覚書 (1)',
    authors: ['滝沢 春雄'],
    year: '2006',
    journal: '神奈川虫報',
    issue: '156',
    pages: '1-8',
    pageLinks: {
      "p. 3": "https://drive.google.com/file/d/1e828AdpP00JBpAh6PRgIJ-GARsns2sea/view",
      "pp. 5–6": "https://drive.google.com/file/d/1e828AdpP00JBpAh6PRgIJ-GARsns2sea/view",
      "p. 4": "https://drive.google.com/file/d/1e828AdpP00JBpAh6PRgIJ-GARsns2sea/view",
      "p. 5": "https://drive.google.com/file/d/1e828AdpP00JBpAh6PRgIJ-GARsns2sea/view",
      "p. 6": "https://drive.google.com/file/d/1e828AdpP00JBpAh6PRgIJ-GARsns2sea/view",
      "p. 7": "https://drive.google.com/file/d/1e828AdpP00JBpAh6PRgIJ-GARsns2sea/view"
    },
  },
  {
    key: 'hamushi-notes-2',
    url: 'https://drive.google.com/file/d/1adj-t2WBb_2HaWcvay7Gi7xLvLUlGOyu/view',
    references: ['神奈川虫報 (157): 日本産ハムシ科生態覚書 (2)'],
    type: 'article',
    title: '日本産ハムシ科生態覚書 (2)',
    authors: ['滝沢 春雄'],
    year: '2007',
    journal: '神奈川虫報',
    issue: '157',
    pages: '17-26'
  },
  {
    key: 'hamushi-notes-3',
    type: 'article',
    title: '日本産ハムシ科生態覚書 (3)',
    authors: ['滝沢 春雄'],
    year: '2007',
    journal: '神奈川虫報',
    issue: '158',
    pages: '37-48'
  },
  {
    key: 'hamushi-notes-4',
    url: 'https://drive.google.com/file/d/1X_SIRZWD7Yp9eXdgErxMt-n66GhPptVH/view',
    type: 'article',
    title: '日本産ハムシ科生態覚書 (4)',
    authors: ['滝沢 春雄'],
    year: '2009',
    journal: '神奈川虫報',
    issue: '168',
    pages: '1-11'
  },
  {
    key: 'hamushi-notes-5',
    url: 'https://drive.google.com/file/d/1spCNwXgiP5OYw-GBRZvVRWC-NCNGESOY/view',
    type: 'article',
    title: '日本産ハムシ科生態覚書 (5)',
    authors: ['滝沢 春雄'],
    year: '2011',
    journal: '神奈川虫報',
    issue: '173',
    pages: '35-51'
  },
  {
    key: 'nihonsan-garui-hyojun-2',
    title: '日本産蛾類標準図鑑 2',
    editors: ['岸田泰則'],
    year: '2011',
    publisher: '学研教育出版',
    pages: '416p',
    size: '31cm',
    isbn10: '4054038468',
    isbn13: '978-4-05-403846-2',
    url: buildAmazonBookUrl('4054038468'),
    note: '第2巻'
  },
  {
    key: 'nihonsan-garui-hyojun-3',
    title: '日本産蛾類標準図鑑 3',
    editors: ['広渡 俊哉', '那須 義次', '坂巻 祥孝', '岸田 泰則'],
    year: '2013',
    publisher: '学研教育出版',
    pages: '359p',
    size: '31cm',
    isbn10: '405405109X',
    isbn13: '978-4-05-405109-6',
    url: buildAmazonBookUrl('405405109X'),
    note: '第3巻'
  },
  {
    key: 'nihonsan-garui-hyojun-4',
    title: '日本産蛾類標準図鑑 4',
    editors: ['那須 義次', '広渡 俊哉', '岸田 泰則'],
    year: '2013',
    publisher: '学研教育出版',
    pages: '552p',
    size: '31cm',
    isbn10: '4054051103',
    isbn13: '978-4-05-405110-2',
    url: buildAmazonBookUrl('4054051103'),
    note: '第4巻'
  },
  {
    key: 'hana-wo-otozureru-gatachi',
    title: '花を訪れる蛾たち',
    subtitle: '知られざる姿を求めて',
    references: [
      '花を訪れる蛾たち　知られざる姿を求めて',
      '花を訪れる蛾たち―知られざる姿を求めて',
    ],
    authors: ['池ノ上 利幸'],
    year: '2008',
    publisher: '昆虫文献六本脚',
    pages: '215p',
    size: '31cm',
    isbn10: '490264908X',
    isbn13: '978-4-902649-08-6',
    url: buildAmazonBookUrl('490264908X')
  },
  {
    key: 'nihon-no-yasei-shokubutsu-field-1',
    title: '日本の野生植物 第1巻',
    subtitle: '改訂新版 フィールド版',
    editors: ['大橋広好', '門田裕一', '邑田仁', '米倉浩司', '木原浩'],
    year: '2021',
    publisher: '平凡社',
    pages: '717p、図版668p',
    size: '18cm',
    isbn13: '978-4-582-53538-9',
    url: 'https://ndlsearch.ndl.go.jp/books/R100000002-I031508900',
  },
  {
    key: 'nihon-no-yasei-shokubutsu-field-2',
    title: '日本の野生植物 第2巻',
    subtitle: '改訂新版 フィールド版',
    editors: ['大橋広好', '門田裕一', '邑田仁', '米倉浩司', '木原浩'],
    year: '2021',
    publisher: '平凡社',
    pages: '741p、図版664p',
    size: '18cm',
    isbn13: '978-4-582-53539-6',
    url: 'https://ndlsearch.ndl.go.jp/books/R100000002-I031508901',
  },
  {
    key: 'nihon-no-fuyushaku',
    title: '日本の冬尺蛾',
    authors: ['中島 秀雄', '小林 秀紀'],
    year: '2017',
    publisher: 'むし社',
    pages: '152p',
    size: '31cm',
    isbn13: '978-4-943955-51-1',
    url: 'https://www.mushi-sha.co.jp/shopdetail/000000000509/ct6/page1/recommend/'
  },
  {
    key: 'nihon-no-fuyuyaga',
    title: '日本の冬夜蛾 (キリガ)',
    references: ['日本の冬夜蛾', '日本のキリガ'],
    authors: ['小林 秀紀', '四方 圭一郎', '枝 恵太郎'],
    year: '2016',
    publisher: 'むし社',
    pages: '112p',
    size: '31cm',
    isbn13: '978-4-943955-48-1',
    url: 'https://www.mushi-sha.co.jp/shopdetail/000000000506/ct6/page1/recommend/'
  },
  {
    key: 'nihon-no-hamakiga-1',
    title: '日本のハマキガ 1',
    subtitle: 'モグリヒメハマキガ族（鱗翅目，ハマキガ科，ヒメハマキガ亜科）',
    note: 'Tinea 26 (Supplement 1)',
    authors: ['那須 義次'],
    year: '2021',
    publisher: '日本蛾類学会',
    place: 'つくば',
    pages: '171p',
    url: 'https://publ.moth.jp/special/vol26sup1.pdf'
  },
  {
    key: 'nihon-no-hamakiga-2',
    title: '日本のハマキガ 2',
    subtitle: 'ハラブトヒメハマキガ族，クラークヒメハマキガ族，トガリバヒメハマキガ族およびカギバヒメハマキガ族（鱗翅目，ハマキガ科，ヒメハマキガ亜科）',
    note: 'Tinea 26 (Supplement 2)',
    authors: ['那須 義次'],
    year: '2022',
    publisher: '日本蛾類学会',
    place: 'つくば',
    pages: '88p',
    url: 'https://publ.moth.jp/special/vol26sup2.pdf'
  },
  {
    key: 'nihon-no-hamakiga-3',
    title: '日本のハマキガ 3',
    subtitle: 'ヒメハマキガ族およびカギバヒメハマキガ族とモグリヒメハマキガ族の補遺（鱗翅目，ハマキガ科，ヒメハマキガ亜科）',
    note: 'Tinea 27 (Supplement 1)',
    authors: ['那須 義次'],
    year: '2024',
    publisher: '日本蛾類学会',
    place: 'つくば',
    pages: '155p',
    url: 'https://publ.moth.jp/special/vol27sup1.pdf'
  },
  {
    key: 'nihonsan-tamamushi-daizukan',
    title: '日本産タマムシ大図鑑',
    authors: ['大桃 定洋', '福富 宏和'],
    year: '2013',
    publisher: 'むし社',
    pages: '206p',
    size: '31cm',
    isbn13: '978-4-943955-07-8',
    url: buildAmazonBookUrl('494395507X')
  },
  {
    key: 'hamushi-handbook',
    references: ['ハムシハンドブック / ハムシハンドブック'],
    title: 'ハムシハンドブック',
    authors: ['尾園 暁'],
    year: '2014',
    publisher: '文一総合出版',
    pages: '104p',
    size: '19cm',
    isbn10: '4829981229',
    isbn13: '978-4-8299-8122-1',
    url: buildAmazonBookUrl('4829981229')
  },
  {
    key: 'nihonsan-hamushi-seitai-obogaki',
    url: 'https://drive.google.com/file/d/1MEtH7_TKIue3ZlE4wsr5GIBRnCUso_Y7/view',
    type: 'article',
    title: '日本産ハムシ科生態覚書 (6)',
    authors: ['滝沢 春雄'],
    year: '2012',
    journal: '神奈川虫報',
    issue: '177',
    pages: '33-51'
  },
  {
    key: 'hamushi-notes-7',
    type: 'article',
    title: '日本産ハムシ科生態覚書 (7)',
    authors: ['滝沢 春雄'],
    year: '2013',
    journal: '神奈川虫報',
    issue: '179',
    pages: '17-33'
  },
  {
    key: 'hamushi-notes-8',
    url: 'https://drive.google.com/file/d/15E5qi-gbM3k0hHROwfNAjOgMrq5kwHAH/view',
    type: 'article',
    title: '日本産ハムシ科生態覚書 (8)',
    authors: ['滝沢 春雄'],
    year: '2014',
    journal: '神奈川虫報',
    issue: '182',
    pages: '37-46'
  },
  {
    key: 'ga-tsushin-303-eda-2022a',
    url: 'https://publ.moth.jp/tsushin/301-350/jhj303.pdf#page=1',
    type: 'article',
    title: '利尻島で採集された日本未記録のMetaxmeste phrygialis (Hübner) リシリノクルマメイガ（新称）について',
    authors: ['枝恵太郎'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '77-78'
  },
  {
    key: 'ga-tsushin-303-osada-2022a',
    type: 'article',
    title: '九州におけるアケビヒメハマキの記録',
    authors: ['長田庸平'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '78'
  },
  {
    key: 'ga-tsushin-303-sakamoto-2022',
    type: 'article',
    title: '八重山諸島で得られた注目すべき蛾類',
    authors: ['阪本優介', '志田智義', '枝恵太郎'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '79-80'
  },
  {
    key: 'ga-tsushin-303-uno-2022',
    type: 'article',
    title: '兵庫県宝塚市におけるエグリイチモジエダシャクの記録',
    authors: ['宇野宏樹'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '80'
  },
  {
    key: 'ga-tsushin-303-miyano-2022',
    type: 'article',
    title: '日本未記録のネマルハキバガ科Lateantenna属の1種',
    authors: ['宮野昭彦'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '88'
  },
  {
    key: 'ga-tsushin-303-saito-2022',
    type: 'article',
    title: 'キバガ科の1種Ephysteris insulella (Heinemann, 1870) の日本からの初記録',
    authors: ['斉藤修'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '89-91'
  },
  {
    key: 'ga-tsushin-303-watanabe-2022',
    type: 'article',
    title: 'ヤマトハガタヨトウの愛知県・静岡県における採集記録',
    authors: ['渡邊瑛太', '神澤由己', '山本稜士', '安西稔'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '92'
  },
  {
    key: 'ga-tsushin-303-hirano-2022',
    type: 'article',
    title: '日本未記録の2種を含むキバガ科の5種について',
    authors: ['平野長男'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '123-127'
  },
  {
    key: 'ga-tsushin-303-osada-2022b',
    type: 'article',
    title: '四国におけるオオウスオビヒメハマキの記録',
    authors: ['長田庸平'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '121'
  },
  {
    key: 'ga-tsushin-303-niitsu-2022',
    type: 'article',
    title: '青森県で採集された東北地方初記録のタイリクヒメミノガ',
    authors: ['新津修平'],
    year: '2022',
    journal: '蛾類通信',
    issue: '303',
    pages: '122'
  },
  {
    key: 'ga-tsushin-304-hori-2022',
    type: 'article',
    title: '札幌市のシベチャキリガの記録',
    authors: ['堀繁久'],
    year: '2022',
    journal: '蛾類通信',
    issue: '304',
    pages: '129-130'
  },
  {
    key: 'ga-tsushin-304-kishida-2022',
    type: 'article',
    title: '対馬で採集されたマツカレハの色彩異常型',
    authors: ['岸田泰則'],
    year: '2022',
    journal: '蛾類通信',
    issue: '304',
    pages: '130-131'
  },
  {
    key: 'ga-tsushin-304-matsumoto-2022',
    type: 'article',
    title: 'ヨモギキリガの飛翔個体多数および交尾を観察',
    authors: ['松本浩一'],
    year: '2022',
    journal: '蛾類通信',
    issue: '304',
    pages: '132-133'
  },
  {
    key: 'ga-tsushin-304-inukai-2022',
    type: 'article',
    title: '京都府，福井県におけるハマヤガの記録',
    authors: ['犬飼拓展'],
    year: '2022',
    journal: '蛾類通信',
    issue: '304',
    pages: '133'
  },
  {
    key: 'ga-tsushin-304-keino-2022',
    type: 'article',
    title: 'カバシタムクゲエダシャクの長野県における新産地と天敵について',
    authors: ['慶野友和'],
    year: '2022',
    journal: '蛾類通信',
    issue: '304',
    pages: '136-137'
  },
  {
    key: 'ga-tsushin-304-oka-2022',
    type: 'article',
    title: '東京都でチャオビフユエダシャクを採集',
    authors: ['岡太陽'],
    year: '2022',
    journal: '蛾類通信',
    issue: '304',
    pages: '137'
  },
  {
    key: 'ga-tsushin-304-yagi-2022',
    type: 'article',
    title: '南大東島のリュウキュウコノハズクの巣から羽化したヒロズコガ科2種',
    authors: ['屋宜禎央', '澤田明', '白岩颯', '金杉尚紀'],
    year: '2022',
    journal: '蛾類通信',
    issue: '304',
    pages: '138-139'
  },
  {
    key: 'ga-tsushin-304-osada-2022',
    type: 'article',
    title: '新潟県におけるセギンモンヒメハマキの記録',
    authors: ['長田庸平'],
    year: '2022',
    journal: '蛾類通信',
    issue: '304',
    pages: '145'
  },
  {
    key: 'ga-tsushin-305-umetsu-2023',
    type: 'article',
    references: ["梅津 (2023)"],
    title: '日本未記録のMompha raschkiella (Zeller, 1839)（アカバナキバガ科）について',
    authors: ['梅津一史'],
    year: '2023',
    journal: '蛾類通信',
    issue: '305',
    pages: '149-151',
    url: 'https://publ.moth.jp/tsushin/301-350/jhj305.pdf#page=1'
  },
  {
    key: 'ga-tsushin-305-yagi-2023',
    type: 'article',
    title: 'アキヨシヒゲナガの宮崎県からの記録',
    authors: ['屋宜禎央', '石綿深志', '小川浩太'],
    year: '2023',
    journal: '蛾類通信',
    issue: '305',
    pages: '152-153'
  },
  {
    key: 'ga-tsushin-305-tomisawa-2023',
    type: 'article',
    title: 'カバシャクを石川県で採集',
    authors: ['富沢章', '福富宏和'],
    year: '2023',
    journal: '蛾類通信',
    issue: '305',
    pages: '153'
  },
  {
    key: 'ga-tsushin-305-hirano-2023',
    type: 'article',
    references: ["平野 (2023)"],
    title: '長野県で採集したCaloptilia 2種とRobinia pseudoacacia ハリエンジュの葉に潜るChrysaster 2種の記録（ホソガ科）',
    authors: ['平野長男'],
    year: '2023',
    journal: '蛾類通信',
    issue: '305',
    pages: '154-158',
    url: 'https://publ.moth.jp/tsushin/301-350/jhj305.pdf#page=6'
  },
  {
    key: 'ga-tsushin-305-kohno-2023',
    type: 'article',
    references: ["河野 (2023)"],
    title: 'Memorandum on an occurrence of Dendrolimus punctatus (Walker, 1855) (Lepidoptera, Lasiocampidae) larvae on Ishigaki-jima Island, the Ryukyus, Japan in February 2004',
    authors: ['河野勝行'],
    year: '2023',
    journal: '蛾類通信',
    issue: '305',
    pages: '161-162',
    url: 'https://publ.moth.jp/tsushin/301-350/jhj305.pdf#page=13'
  },
  {
    key: 'ga-tsushin-305-matsui-2023',
    type: 'article',
    references: ["松井ら (2023)"],
    title: 'サザナミノメイガの幼生期と寄主植物',
    authors: ['松井悠樹', '冨永智', '中秀司'],
    year: '2023',
    journal: '蛾類通信',
    issue: '305',
    pages: '164-166',
    url: 'https://publ.moth.jp/tsushin/301-350/jhj305.pdf#page=16'
  },
  {
    key: 'nihonsan-kamikiri',
    title: '日本産カミキリムシ',
    editors: ['大林 延夫', '新里 達也'],
    editorRole: '編著',
    year: '2007',
    publisher: '東海大学出版会',
    pages: '818p',
    size: '27cm',
    isbn13: '978-4-486-01741-7',
    url: buildAmazonBookUrl('4486017412')
  },
  {
    key: 'nihonsan-chorui-hyojun',
    title: '日本産蝶類標準図鑑',
    authors: ['白水 隆'],
    year: '2006',
    publisher: '学習研究社',
    pages: '336p',
    size: '31cm',
    isbn10: '4052022963',
    isbn13: '978-4-05-202296-8',
    url: buildAmazonBookUrl('4052022963')
  },
  {
    key: 'nihon-genshoku-aburamushi',
    title: '日本原色アブラムシ図鑑',
    authors: ['森津 孫四郎'],
    year: '1983',
    publisher: '全国農村教育協会',
    pages: '545p',
    size: '22cm',
    isbn10: '4881370170',
    isbn13: '978-4-88137-017-9',
    url: buildAmazonBookUrl('4881370170')
  },
  {
    key: 'nihon-konchu-mokuroku-4',
    title: '日本昆虫目録 第4巻 準新翅類',
    editors: ['日本昆虫目録編集委員会'],
    year: '2016',
    publisher: '日本昆虫学会',
    pages: '629p',
    size: '27cm',
    isbn10: '4434218220',
    isbn13: '978-4-434-21822-4',
    url: buildAmazonBookUrl('4434218220')
  },
  {
    key: 'tinea-21-2-kishida-2010',
    references: ["Kishida, Y. (2010)"],
    type: 'article',
    title: 'Descriptions of new species and new subspecies of Japanese Macrolepidoptera (1)',
    authors: ['Kishida, Y.'],
    year: '2010',
    journal: 'Tinea',
    volume: '21',
    issue: '2',
    pages: '57-69',
    url: 'https://publ.moth.jp/tinea/tinea21-2.pdf#page=15'
  },
  {
    key: 'tinea-21-5-sato-2011',
    references: ["Sato, Fu & Kawakami (2011)"],
    type: 'article',
    title: 'Description of a new species of the genus Scardamia Guenée (Geometridae, Ennominae) from Japan and Taiwan, with taxonomic notes on the related species',
    authors: ['Sato, R.', 'Fu, C.-M.', 'Kawakami, Y.'],
    year: '2011',
    journal: 'Tinea',
    volume: '21',
    issue: '5',
    pages: '259-267',
    url: 'https://publ.moth.jp/tinea/tinea21-5.pdf#page=23'
  },
  {
    key: 'tinea-22-1-nasu-2012',
    references: ["Nasu (2012)"],
    type: 'article',
    title: 'New olethreutine moths from Japan (Lepidoptera, Tortricidae, Olethreutinae)',
    authors: ['Nasu, Y.'],
    year: '2012',
    journal: 'Tinea',
    volume: '22',
    issue: '1',
    pages: '12-24',
    url: 'https://publ.moth.jp/tinea/tinea22-1.pdf#page=14'
  },
  {
    key: 'tinea-22-3-gielis-2013',
    references: ["Gielis & Mano (2013)"],
    type: 'article',
    title: 'Additions to the Pterophoridae fauna of Japan (Lepidoptera)',
    authors: ['Gielis, C.', 'Mano, T.'],
    year: '2013',
    journal: 'Tinea',
    volume: '22',
    issue: '3',
    pages: '149-155',
    url: 'https://publ.moth.jp/tinea/tinea22-3.pdf#page=3'
  },
  {
    key: 'tinea-23-1-kishida-2014',
    references: ["Kishida, Kudo & Kudo (2014)"],
    type: 'article',
    title: 'A new species of Nokona Matsumura from Japan (Lepidoptera, Sesiidae)',
    authors: ['Kishida, Y.', 'Kudo, T.', 'Kudo, S.'],
    year: '2014',
    journal: 'Tinea',
    volume: '23',
    issue: '1',
    pages: '4-9',
    url: 'https://publ.moth.jp/tinea/tinea23-1.pdf#page=6'
  },
  {
    key: 'tinea-23-1-hirano-2014',
    references: ["Hirano (2014)"],
    type: 'article',
    title: 'Six new and an unrecorded species of Stigmella Schrank, 1802 from Japan (Lepidoptera, Nepticulidae)',
    authors: ['Hirano, N.'],
    year: '2014',
    journal: 'Tinea',
    volume: '23',
    issue: '1',
    pages: '19-32',
    pageLinks: { 'p. 24': 'https://publ.moth.jp/tinea/tinea23-1.pdf#page=26' },
    url: 'https://publ.moth.jp/tinea/tinea23-1.pdf#page=21'
  },
  {
    key: 'tinea-23-4-arita-2016',
    references: ["Arita & Yata (2016)", "Arita et al. (2016)"],
    type: 'article',
    title: 'Vicariance in the Macroscelesia japona species-group (Lepidoptera, Sesiidae) in the Ryukyus, Japan',
    authors: ['Arita, Y.', 'Kimura, M.', 'Yata, N.', 'Nagase, M.'],
    year: '2016',
    journal: 'Tinea',
    volume: '23',
    issue: '4',
    pages: '184-198',
    url: 'https://publ.moth.jp/tinea/tinea23-4.pdf#page=10'
  },
  {
    key: 'tinea-23-4-nakao-2016',
    type: 'article',
    title: 'One new species and a newly recorded species of the genus Risoba Walker (Nolidae, Risobinae) from Japan',
    authors: ['Nakao, K.', 'Fukuda, T.', 'Hayashi, E.'],
    year: '2016',
    journal: 'Tinea',
    volume: '23',
    issue: '4',
    pages: '205-210'
  },
  {
    key: 'tinea-23-4-yamanaka-2016',
    references: ["Yamanaka (2016)"],
    type: 'article',
    title: 'Descriptions of two new species of the subfamily Phycitinae (Pyralidae) from Japan',
    authors: ['Yamanaka, H.'],
    year: '2016',
    journal: 'Tinea',
    volume: '23',
    issue: '4',
    pages: '216-219',
    url: 'https://publ.moth.jp/tinea/tinea23-4.pdf#page=42'
  },
  {
    key: 'tinea-25-1-hashimoto-2019',
    references: ["Hashimoto (2019)"],
    type: 'article',
    title: 'New and newly recorded species of the genus Sauris Guenée (Geometridae: Larentiinae) from Japan, with a taxonomic review of S. hirudinata Guenée',
    authors: ['Hashimoto, S.'],
    year: '2019',
    journal: 'Tinea',
    volume: '25',
    issue: '1',
    pages: '45-65',
    url: 'https://publ.moth.jp/tinea/tinea25-1.pdf#page=47'
  },
  {
    key: 'tinea-26-1-nasu-2021',
    references: ["Nasu (2021)"],
    type: 'article',
    title: 'Japanese Polyorthini (Tortricidae, Chlidanotinae), with descriptions of four new species and on two newly recorded species from Japan',
    authors: ['Nasu, Y.'],
    year: '2021',
    journal: 'Tinea',
    volume: '26',
    issue: '1',
    pages: '66-78',
    url: 'https://publ.moth.jp/tinea/tinea26-1.pdf#page=68'
  },
  {
    key: 'tinea-26-4-yata-2023',
    references: ['Yata et al. (2023)'],
    type: 'article',
    title: 'Discovery of Tinthia cuprealis (Moore, 1877) (Lepidoptera, Sesiidae) in Shikoku, Japan',
    authors: ['Yata, N.', 'Yoshitomi, H.', 'Arita, Y.'],
    year: '2023',
    journal: 'Tinea',
    volume: '26',
    issue: '4',
    pages: '392-399',
    url: 'https://publ.moth.jp/tinea/tinea26-4.pdf#page=94'
  }
,
  {
    key: 'japanese-journal-entomology-61-2-teramoto-1993',
    type: 'article',
    references: ["寺本憲之 (1993)", "寺本憲之 (1994)"],
    title: 'Immature Stages of a Stictopterine Moth, Lophoptera hayesi (Lepidoptera, Noctuidae)',
    authors: ['Teramoto, N.'],
    year: '1993',
    journal: 'Japanese Journal of Entomology',
    volume: '61',
    issue: '2',
    pages: '197-202',
    url: 'https://dl.ndl.go.jp/view/prepareDownload?itemId=info%3Andljp%2Fpid%2F10654502#page=1'
  },
  {
    key: 'ga-tsushin-103-yamamoto-1979',
    references: ["山本光人 (1979)"],
    type: 'article',
    title: 'ミヤマオビキリガの幼虫',
    authors: ['山本光人'],
    year: '1979',
    journal: '蛾類通信',
    issue: '103',
    pages: '48',
    url: "https://publ.moth.jp/tsushin/101-150/jhj103.pdf#page=14",
  },
  {
    key: 'ga-tsushin-103-sugi-1979',
    references: ["宮田保 (1979)", "杉繁郎 (1979)"],
    type: 'article',
    title: 'リュウキュウキノカワガの幼期について',
    authors: ['宮田保'],
    year: '1979',
    journal: '蛾類通信',
    issue: '103',
    pages: '37-39'
  },
  {
    key: 'ga-tsushin-108-iijima-1980',
    references: ["飯島一雄 (1980)"],
    type: 'article',
    title: '本邦から再発見されたナワメナミシャク',
    authors: ['飯島一雄'],
    year: '1980',
    journal: '蛾類通信',
    issue: '108',
    pages: '127'
  },
  {
    key: 'ga-tsushin-111-shimbo-1981',
    references: ["神保一義・柳田慶浩 (1981)"],
    type: 'article',
    title: '木曾御岳の高山蛾（2）ならびに高山植物を食餌とする蛾の幼虫について（3）',
    authors: ['神保一義', '柳田慶浩'],
    year: '1981',
    journal: '蛾類通信',
    issue: '111',
    pages: '173-176',
    url: "https://publ.moth.jp/tsushin/101-150/jhj111.pdf#page=9",
  },
  {
    key: 'ga-tsushin-114-sugi-1982a',
    references: ["杉繁郎 (1982)"],
    type: 'article',
    title: '沖縄本島のMasca abactalis Walkerウラモンシロクチバ（新称）',
    authors: ['杉繁郎'],
    year: '1982',
    journal: '蛾類通信',
    issue: '114',
    pages: '213-214'
  },
  {
    key: 'ga-tsushin-114-togashi-1982',
    references: ["富樫一次 (1983) 蛾類通信120:315-316", "石川県産蛾類の食草 1"],
    url: 'https://publ.moth.jp/tsushin/101-150/jhj120.pdf#page=3',
    type: 'article',
    title: '石川県産ガ類の食草 1',
    authors: ['富樫一次'],
    year: '1983',
    journal: '蛾類通信',
    issue: '120',
    pages: '315-316'
  },
  {
    key: 'ga-tsushin-114-ogi-1982',
    references: ["小木広行 (1982)"],
    type: 'article',
    title: 'オビウスイロヨトウの幼虫',
    authors: ['小木広行'],
    year: '1982',
    journal: '蛾類通信',
    issue: '114',
    pages: '222'
  },
  {
    key: 'ga-tsushin-116-shimbo-1982',
    references: ["神保一義・柳田慶浩 (1982)"],
    type: 'article',
    title: '乗鞍岳高山帯の蛾 ならびに高山植物を食餌とする蛾の幼虫 (4)',
    authors: ['神保一義', '柳田慶浩'],
    year: '1982',
    journal: '蛾類通信',
    issue: '116',
    pages: '250-255',
    url: "https://publ.moth.jp/tsushin/101-150/jhj116.pdf#page=6",
  },
  {
    key: 'ga-tsushin-118-ohwada-1982b',
    references: ["大和田守 (1982)"],
    type: 'article',
    title: 'オオキイロアツバの予想外の食草',
    authors: ['大和田守'],
    year: '1982',
    journal: '蛾類通信',
    issue: '118',
    pages: '288',
    url: "https://publ.moth.jp/tsushin/101-150/jhj118.pdf#page=8",
  },
  {
    key: 'ga-tsushin-119-yamamoto-1982',
    references: ["山本光人 (1982)"],
    type: 'article',
    title: 'フタテンアツバの幼虫と食草',
    authors: ['山本光人'],
    year: '1982',
    journal: '蛾類通信',
    issue: '119',
    pages: '297',
    url: "https://publ.moth.jp/tsushin/101-150/jhj119.pdf#page=1",
  },
  {
    key: 'ga-tsushin-120-ogi-1983',
    type: 'article',
    title: 'キイロトガリヨトウの食草と幼虫',
    authors: ['小木広行'],
    year: '1983',
    journal: '蛾類通信',
    issue: '120',
    pages: '319',
    pageLinks: {
      "p. 319": "https://publ.moth.jp/tsushin/101-150/jhj120.pdf#page=7"
    },
  },
  {
    key: 'ga-tsushin-121-togashi-1983',
    references: ["富樫一次 (1983) 蛾類通信121:332-334"],
    url: 'https://publ.moth.jp/tsushin/101-150/jhj121.pdf#page=4',
    type: 'article',
    title: '石川県産蛾類の食草 2',
    authors: ['富樫一次'],
    year: '1983',
    journal: '蛾類通信',
    issue: '121',
    pages: '332-334'
  },
  {
    key: 'ga-tsushin-121-ogi-1983',
    type: 'article',
    title: 'ヒメモクメヨトウの幼虫と食草',
    authors: ['小木広行'],
    year: '1983',
    journal: '蛾類通信',
    issue: '121',
    pages: '335',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj121.pdf#page=7'
  },
  {
    key: 'ga-tsushin-122-ohwada-yamamoto-1983',
    references: ["大和田守,山本光人 (1983)"],
    type: 'article',
    title: '"岩場の蛾"に関する新知見',
    authors: ['大和田守', '山本光人'],
    year: '1983',
    journal: '蛾類通信',
    issue: '122',
    pages: '345-352',
    url: "https://publ.moth.jp/tsushin/101-150/jhj122.pdf#page=1",
  },
  {
    key: 'ga-tsushin-123-kita-1983',
    references: ["喜多斉 (1983)"],
    type: 'article',
    title: 'イブキシモツケよりナマリキシタバ幼虫を採る',
    authors: ['喜多斉'],
    year: '1983',
    journal: '蛾類通信',
    issue: '123',
    pages: '371',
    url: "https://publ.moth.jp/tsushin/101-150/jhj123.pdf#page=11",
  },
  {
    key: 'ga-tsushin-124-watanabe-1984',
    references: ["渡辺一雄 (1984)"],
    type: 'article',
    title: '浜松市の中心部にツキワクチバ多数飛来',
    authors: ['渡辺一雄'],
    year: '1984',
    journal: '蛾類通信',
    issue: '124',
    pages: '389'
  },
  {
    key: 'ga-tsushin-125-kogi-1984-p393',
    references: ["小木広行 (1984) 蛾類通信125:393-394"],
    type: 'article',
    title: 'ウスアオヨトウの幼虫と食草',
    authors: ['小木広行'],
    year: '1984',
    journal: '蛾類通信',
    issue: '125',
    pages: '393-394',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj125.pdf#page=1'
  },
  {
    key: 'ga-tsushin-125-kogi-1984-p399',
    references: ["小木広行 (1984) 蛾類通信125:399"],
    type: 'article',
    title: 'カギモンヤガの食草と幼虫',
    authors: ['小木広行'],
    year: '1984',
    journal: '蛾類通信',
    issue: '125',
    pages: '399',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj125.pdf#page=7'
  },
  {
    key: 'ga-tsushin-125-kogi-1984-p406',
    references: ["小木広行 (1984) 蛾類通信125:406"],
    type: 'article',
    title: 'ビロードコヤガの幼虫と食草',
    authors: ['小木広行'],
    year: '1984',
    journal: '蛾類通信',
    issue: '125',
    pages: '406',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj125.pdf#page=14'
  },
  {
    key: 'ga-tsushin-126-ogi-1984',
    references: ["小木広行 (1984) 蛾類通信126:1"],
    type: 'article',
    title: 'シラクモアツバの食草と幼虫',
    authors: ['小木広行'],
    year: '1984',
    journal: '蛾類通信',
    issue: '126',
    pages: '1',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj126.pdf#page=1'
  },
  {
    key: 'ga-tsushin-126-gyotoku-1984-p2',
    references: ["行徳直己 (1984) 蛾類通信126:2-3"],
    type: 'article',
    title: 'マルバネキシタケンモンの食樹と採集資料',
    authors: ['行徳直己'],
    year: '1984',
    journal: '蛾類通信',
    issue: '126',
    pages: '2-3',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj126.pdf#page=2'
  },
  {
    key: 'ga-tsushin-126-gyotoku-1984',
    references: ["行徳直己 (1984) 蛾類通信126:7-8"],
    type: 'article',
    title: 'クロモンシタバ幼虫の食樹と採集資料',
    authors: ['行徳直己'],
    year: '1984',
    journal: '蛾類通信',
    issue: '126',
    pages: '7-8',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj126.pdf#page=7'
  },
  {
    key: 'ga-tsushin-128-kogi-1984-p44',
    references: ["小木広行 (1984) 蛾類通信128:44-45"],
    type: 'article',
    title: 'オオシラホシヨトウおよびオオチャイロヨトウの幼虫と食草',
    authors: ['小木広行'],
    year: '1984',
    journal: '蛾類通信',
    issue: '128',
    pages: '44-45',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj128.pdf#page=12'
  },
  {
    key: 'ga-tsushin-126-togashi-1984',
    type: 'article',
    title: '石川県産蛾類の食草3',
    authors: ['富樫一次'],
    year: '1984',
    journal: '蛾類通信',
    issue: '126',
    pages: '9-10',
    pageLinks: {
      "p. 9": "https://publ.moth.jp/tsushin/101-150/jhj126.pdf#page=9"
    },
  },
  {
    key: 'ga-tsushin-127-nakamura-1984',
    type: 'article',
    title: 'ミヤマゴマキリガの幼虫と蛹',
    authors: ['中村正直'],
    year: '1984',
    journal: '蛾類通信',
    issue: '127',
    pages: '27-29',
    pageLinks: {
      "p. 27": "https://publ.moth.jp/tsushin/101-150/jhj127.pdf#page=11"
    },
  },
  {
    key: 'ga-tsushin-128-nakamura-1984',
    references: ["中村正直 (1984) 蛾類通信128:34"],
    type: 'article',
    title: 'ケンモンキリガの食樹追加',
    authors: ['中村正直'],
    year: '1984',
    journal: '蛾類通信',
    issue: '128',
    pages: '34',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj128.pdf#page=2'
  },
  {
    key: 'ga-tsushin-129-ito-1984',
    references: ["伊藤国彦 (1984)"],
    type: 'article',
    title: 'アベマキを食するフシキキシタバ幼虫の発見',
    authors: ['伊藤国彦'],
    year: '1984',
    journal: '蛾類通信',
    issue: '129',
    pages: '51-52',
    url: "https://publ.moth.jp/tsushin/101-150/jhj129.pdf#page=3",
  },
  {
    key: 'ga-tsushin-129-togashi-1984',
    references: ["富樫一次 (1984) 蛾類通信129:59-62"],
    type: 'article',
    title: 'ブナを食害する蛾類',
    authors: ['富樫一次'],
    year: '1984',
    journal: '蛾類通信',
    issue: '129',
    pages: '59-62',
    url: "https://publ.moth.jp/tsushin/101-150/jhj129.pdf#page=12",
    pageLinks: {
      "p. 59": "https://publ.moth.jp/tsushin/101-150/jhj129.pdf#page=11",
      "p. 61": "https://publ.moth.jp/tsushin/101-150/jhj129.pdf#page=13"
    },
  },
  {
    key: 'ga-tsushin-130-fujisawa-1985a',
    references: ["藤沢勝利 (1985)"],
    type: 'article',
    title: '松村松年博士の記載したマルハキバガ科Depressaria属2種について',
    authors: ['藤沢勝利'],
    year: '1985',
    journal: '蛾類通信',
    issue: '130',
    pages: '65-67',
    url: "https://publ.moth.jp/tsushin/101-150/jhj130.pdf#page=1",
  },
  {
    key: 'ga-tsushin-130-ogi-1985a',
    type: 'article',
    title: 'スジクロモメヨトウの食草と幼虫',
    authors: ['小木広行'],
    year: '1985',
    journal: '蛾類通信',
    issue: '130',
    pages: '68',
    pageLinks: {
      "p. 68": "https://publ.moth.jp/tsushin/101-150/jhj130.pdf#page=4"
    },
  },
  {
    key: 'ga-tsushin-131-ogi-1985a',
    type: 'article',
    title: 'シロスジキリガの幼虫と食草',
    authors: ['小木広行'],
    year: '1985',
    journal: '蛾類通信',
    issue: '131',
    pages: '83',
    pageLinks: {
      "p. 83": "https://publ.moth.jp/tsushin/101-150/jhj131.pdf#page=3"
    },
  },
  {
    key: 'ga-tsushin-131-sugi-1985',
    references: ["杉繁郎 (1985)"],
    type: 'article',
    title: '日本産ヤガ科の3新種の記載',
    authors: ['杉繁郎'],
    year: '1985',
    journal: '蛾類通信',
    issue: '131',
    pages: '89-91'
  },
  {
    key: 'ga-tsushin-132-ogi-1985b',
    type: 'article',
    title: 'ウスグロアツバ及びハスオビアツバの幼虫と食草',
    authors: ['小木広行'],
    year: '1985',
    journal: '蛾類通信',
    issue: '132',
    pages: '97-98',
    pageLinks: {
      "p. 97": "https://publ.moth.jp/tsushin/101-150/jhj132.pdf#page=1",
      "p. 98": "https://publ.moth.jp/tsushin/101-150/jhj132.pdf#page=2"
    },
  },
  {
    key: 'ga-tsushin-132-togashi-1985',
    references: ["富樫一次 (1985)"],
    type: 'article',
    title: '石川県産蛾類の食草4',
    authors: ['富樫一次'],
    year: '1985',
    journal: '蛾類通信',
    issue: '132',
    pages: '109-111',
    url: "https://publ.moth.jp/tsushin/101-150/jhj132.pdf#page=13",
  },
  {
    key: 'ga-tsushin-133-yasuda-watanabe-1985',
    references: ["保田信紀,渡辺康之 (1985)"],
    type: 'article',
    title: '北海道大雪山系ニセイカウシュッペ山の蛾類',
    authors: ['保田信紀', '渡辺康之'],
    year: '1985',
    journal: '蛾類通信',
    issue: '133',
    pages: '118-121',
    url: "https://publ.moth.jp/tsushin/101-150/jhj133.pdf#page=6",
  },
  {
    key: 'ga-tsushin-133-ogi-1985',
    type: 'article',
    title: 'Mythimna属4種の幼虫と食草',
    authors: ['小木広行'],
    year: '1985',
    journal: '蛾類通信',
    issue: '133',
    pages: '123-124',
    pageLinks: {
      "p. 123": "https://publ.moth.jp/tsushin/101-150/jhj133.pdf#page=11",
      "p. 124": "https://publ.moth.jp/tsushin/101-150/jhj133.pdf#page=12"
    },
  },
  {
    key: 'ga-tsushin-134-ogi-1986a',
    type: 'article',
    title: 'モンヤガ亜科3種の食草と幼虫',
    authors: ['小木広行'],
    year: '1986',
    journal: '蛾類通信',
    issue: '134',
    pages: '142-143',
    pageLinks: {
      "p. 142": "https://publ.moth.jp/tsushin/101-150/jhj134.pdf#page=14",
      "pp. 142–143": "https://publ.moth.jp/tsushin/101-150/jhj134.pdf#page=14"
    },
  },
  {
    key: 'ga-tsushin-134-ogi-1986b',
    type: 'article',
    title: 'ヒメモクメヨトウの幼生期と前報の訂正',
    authors: ['小木広行'],
    year: '1986',
    journal: '蛾類通信',
    issue: '134',
    pages: '143',
    pageLinks: {
      "p. 143": "https://publ.moth.jp/tsushin/101-150/jhj134.pdf#page=15"
    },
  },
  {
    key: 'ga-tsushin-135-ogi-1986',
    type: 'article',
    title: 'マガリキンウワバおよびシロスジキンウワバの幼虫と食草',
    authors: ['小木広行'],
    year: '1986',
    journal: '蛾類通信',
    issue: '135',
    pages: '145-146',
    pageLinks: {
      "p. 145": "https://publ.moth.jp/tsushin/101-150/jhj135.pdf#page=1",
      "pp. 145–146": "https://publ.moth.jp/tsushin/101-150/jhj135.pdf#page=1",
      "p. 146": "https://publ.moth.jp/tsushin/101-150/jhj135.pdf#page=2"
    },
  },
  {
    key: 'ga-tsushin-135-sato-1986',
    type: 'article',
    title: '日本と台湾のネグロウスベニナミシャクとその近縁種',
    authors: ['佐藤力夫'],
    year: '1986',
    journal: '蛾類通信',
    issue: '135',
    pages: '147-154',
    pageLinks: {
      "p. 154": "https://publ.moth.jp/tsushin/101-150/jhj135.pdf#page=10"
    },
  },
  {
    key: 'ga-tsushin-137-togashi-1986',
    references: ["富樫一次 (1986)", "富樫一次 (1986) 蛾類通信137:183-185"],
    type: 'article',
    title: '石川県産蛾類の食草 5',
    authors: ['富樫一次'],
    year: '1986',
    journal: '蛾類通信',
    issue: '137',
    pages: '183-185',
    url: 'https://publ.moth.jp/tsushin/101-150/jhj137.pdf#page=7'
  },
  {
    key: 'ga-tsushin-137-sato-1986',
    type: 'article',
    title: '日本産Medasina属の一新種',
    authors: ['佐藤力夫'],
    year: '1986',
    journal: '蛾類通信',
    issue: '137',
    pages: '186-188'
  },
  {
    key: 'ga-tsushin-139-kudo-1986',
    references: ["工藤広悦 (1986)"],
    type: 'article',
    title: 'スゲドクガの幼生期について',
    authors: ['工藤広悦'],
    year: '1986',
    journal: '蛾類通信',
    issue: '139',
    pages: '209-210',
    url: "https://publ.moth.jp/tsushin/101-150/jhj139.pdf#page=1",
  },
  {
    key: 'ga-tsushin-139-nishio-1986',
    references: ["西尾規孝 (1986)", "西尾規孝 (1986) 蛾類通信139号", "オレクギリンガの営巣"],
    url: 'https://publ.moth.jp/tsushin/101-150/jhj139.pdf#page=8',
    type: 'article',
    title: 'オレクギリンガの営繭',
    authors: ['西尾規孝'],
    year: '1986',
    journal: '蛾類通信',
    issue: '139',
    pages: '216'
  },
  {
    key: 'ga-tsushin-139-nozaki-miyata-1986',
    references: ["野崎敦士, 宮田彬 (1986)"],
    type: 'article',
    title: 'コエビガラスズメの幼虫アベリアを食す',
    authors: ['野崎敦士', '宮田彬'],
    year: '1986',
    journal: '蛾類通信',
    issue: '139',
    pages: '216',
    url: "https://publ.moth.jp/tsushin/101-150/jhj139.pdf#page=8",
  },
  {
    key: 'ga-tsushin-140-nozaki-1987',
    references: ["野崎敦士 (1987)"],
    type: 'article',
    title: 'ナカシロテンアツバの幼虫，食草と未記載の雌',
    authors: ['野崎敦士'],
    year: '1987',
    journal: '蛾類通信',
    issue: '140',
    pages: '225-227',
    url: "https://publ.moth.jp/tsushin/101-150/jhj140.pdf#page=1",
  },
  {
    key: 'ga-tsushin-140-ogi-1987a',
    type: 'article',
    title: 'ハマニンニクを食草とするヤガ科の幼虫',
    authors: ['小木広行'],
    year: '1987',
    journal: '蛾類通信',
    issue: '140',
    pages: '236-239'
  },
  {
    key: 'ga-tsushin-141-ogi-1987',
    type: 'article',
    title: 'コキマエヤガの食草と幼虫',
    authors: ['小木広行'],
    year: '1987',
    journal: '蛾類通信',
    issue: '141',
    pages: '244',
    pageLinks: {
      "p. 244": "https://publ.moth.jp/tsushin/101-150/jhj141.pdf#page=4"
    },
  },
  {
    key: 'ga-tsushin-142-nakamura-1987',
    references: ["中村正直 (1987)", "中村正直, 山本光人 (1987)"],
    type: 'article',
    title: 'フジシロミャクヨトウの幼虫と蛹（富士山亜高山帯砂礫地帯の蛾I）',
    authors: ['中村正直'],
    year: '1987',
    journal: '蛾類通信',
    issue: '142',
    pages: '267-270'
  },
  {
    key: 'ga-tsushin-148-ogi-1988',
    type: 'article',
    title: 'タイリクウスイロヨトウの食草と幼虫',
    authors: ['小木広行'],
    year: '1988',
    journal: '蛾類通信',
    issue: '148',
    pages: '362',
    pageLinks: {
      "p. 362": "https://publ.moth.jp/tsushin/101-150/jhj148.pdf#page=10"
    },
  },
  {
    key: 'ga-tsushin-149-nakamura-yamamoto-1988',
    references: ["中村正直, 山本光人 (1988)"],
    type: 'article',
    title: 'ウスクビグロクチバの幼生期の記載（富士山亜高山帯砂礫地帯の蛾III）',
    authors: ['中村正直', '山本光人'],
    year: '1988',
    journal: '蛾類通信',
    issue: '149',
    pages: '369-372',
    url: "https://publ.moth.jp/tsushin/101-150/jhj149.pdf#page=1",
  },
  {
    key: 'ga-tsushin-149-togashi-1988',
    references: ["富樫一次 (1988)"],
    type: 'article',
    title: '石川県産蛾類の食草6',
    authors: ['富樫一次'],
    year: '1988',
    journal: '蛾類通信',
    issue: '149',
    pages: '382-383',
    url: "https://publ.moth.jp/tsushin/101-150/jhj149.pdf#page=14",
  },
  {
    key: 'ga-tsushin-150-ogi-1988',
    type: 'article',
    references: ["小木 (1988)"],
    title: 'シベチャキリガの食草とその幼生期',
    authors: ['小木広行'],
    year: '1988',
    journal: '蛾類通信',
    issue: '150',
    pages: '390-391',
    url: "https://publ.moth.jp/tsushin/101-150/jhj150.pdf#page=6",
  },
  {
    key: 'ga-tsushin-152-funakoshi-1989',
    type: 'article',
    references: ["船越 (1989)"],
    title: 'ニセシロマダラコヤガ（新称）の幼虫と蛹',
    authors: ['船越進太郎'],
    year: '1989',
    journal: '蛾類通信',
    issue: '152',
    pages: '17-18',
    url: "https://publ.moth.jp/tsushin/151-200/jhj152.pdf#page=1",
  },
  {
    key: 'ga-tsushin-153-fujisawa-1989',
    type: 'article',
    title: '日本未記録種9種を含む19種のAgonopterix（マルハキバガ科）について',
    authors: ['藤沢勝利'],
    year: '1989',
    journal: '蛾類通信',
    issue: '153',
    pages: '34-47',
    pageLinks: {
      "p. 41": "https://publ.moth.jp/tsushin/151-200/jhj153.pdf#page=9",
      "p. 45": "https://publ.moth.jp/tsushin/151-200/jhj153.pdf#page=13",
      "p. 46": "https://publ.moth.jp/tsushin/151-200/jhj153.pdf#page=14",
      "p. 39": "https://publ.moth.jp/tsushin/151-200/jhj153.pdf#page=7"
    },
  },
  {
    key: 'ga-tsushin-154-ogi-1989',
    references: ["小木広行 (1989)"],
    type: 'article',
    title: 'クモガタキリガの食草と幼虫',
    authors: ['小木広行'],
    year: '1989',
    journal: '蛾類通信',
    issue: '154',
    pages: '61',
    url: 'https://publ.moth.jp/tsushin/151-200/jhj154.pdf#page=13'
  },
  {
    key: 'ga-tsushin-155-fujisawa-1989',
    type: 'article',
    title: '日本未記録のDepressaria（マルハキバガ科）4種の記録',
    authors: ['藤沢勝利', '亀田満'],
    year: '1989',
    journal: '蛾類通信',
    issue: '155',
    pages: '65-69'
  },
  {
    key: 'ga-tsushin-156-iwasaki-1989',
    references: ["岩崎史郎 (1989)"],
    type: 'article',
    title: 'キタミスジアツバの幼虫飼育の1例',
    authors: ['岩崎史郎'],
    year: '1989',
    journal: '蛾類通信',
    issue: '156',
    pages: '81-82'
  },
  {
    key: 'ga-tsushin-156-nakamura-sugi-1989',
    references: ["杉繁郎 (1989)", "中村正直, 杉繁郎 (1989)"],
    type: 'article',
    title: 'プライヤアオシャチホコの新食草',
    authors: ['中村正直', '杉繁郎'],
    year: '1989',
    journal: '蛾類通信',
    issue: '156',
    pages: '86'
  },
  {
    key: 'ga-tsushin-156-nakamura-1989',
    type: 'article',
    title: 'クモマウスグロヤガの幼虫と蛹（富士山亜高山帯砂礫地帯の蛾IV）',
    authors: ['中村正直'],
    year: '1989',
    journal: '蛾類通信',
    issue: '156',
    pages: '87-89',
    pageLinks: {
      "p. 87": "https://publ.moth.jp/tsushin/151-200/jhj156.pdf#page=7"
    },
  },
  {
    key: 'ga-tsushin-158-ogi-1990',
    references: ["小木広行 (1990)"],
    type: 'article',
    title: 'ツメクサキシタバの食草と幼虫',
    authors: ['小木広行'],
    year: '1990',
    journal: '蛾類通信',
    issue: '158',
    pages: '129'
  },
  {
    key: 'ga-tsushin-158-watanabe-1990',
    references: ["渡辺一雄 (1990)", "渡辺一雄 (1990) 蛾類通信158号"],
    url: 'https://publ.moth.jp/tsushin/151-200/jhj158.pdf#page=11',
    type: 'article',
    title: 'ヒメカンアオイについていたワイギンモンウワバとビロードハマキの幼虫',
    authors: ['渡辺一雄'],
    year: '1990',
    journal: '蛾類通信',
    issue: '158',
    pages: '139'
  },
  {
    key: 'ga-tsushin-159-nakamura-funakoshi-1990',
    references: ["中村正直 (1990)", "中村正直,船越進太郎 (1990)"],
    type: 'article',
    title: '夏のニセタマナヤガ',
    authors: ['中村正直', '船越進太郎'],
    year: '1990',
    journal: '蛾類通信',
    issue: '159',
    pages: '152-153'
  },
  {
    key: 'ga-tsushin-161-sugi-1991',
    references: ["杉繁郎 (1991) 蛾類通信161:180-181"],
    type: 'article',
    title: '石垣島のババアシブトクチバの記録',
    authors: ['杉繁郎'],
    year: '1991',
    journal: '蛾類通信',
    issue: '161',
    pages: '177-179'
  },
  {
    key: 'ga-tsushin-163-sugi-1991',
    type: 'article',
    title: 'ツリフネソウトラガについて',
    authors: ['杉繁郎'],
    year: '1991',
    journal: '蛾類通信',
    issue: '163',
    pages: '216-219',
    pageLinks: {
      "p. 217": "https://publ.moth.jp/tsushin/151-200/jhj163.pdf#page=9"
    },
  },
  {
    key: 'ga-tsushin-165-sugi-1991',
    type: 'article',
    title: 'ハンノキ林に棲むキハダケンモンの幼虫',
    authors: ['杉繁郎'],
    year: '1991',
    journal: '蛾類通信',
    issue: '165',
    pages: '269-270',
    pageLinks: {
      "p. 269": "https://publ.moth.jp/tsushin/151-200/jhj165.pdf#page=13"
    },
  },
  {
    key: 'ga-tsushin-166-nakamura-1992',
    type: 'article',
    title: 'キタキバラケンモンと推定される幼虫についての一資料',
    authors: ['中村正直'],
    year: '1992',
    journal: '蛾類通信',
    issue: '166',
    pages: '286-287'
  },
  {
    key: 'ga-tsushin-167-nakamura-1992',
    type: 'article',
    title: 'スズキドクガの飼育と幼虫・蛹の記載',
    authors: ['中村正直', '松浦寛子'],
    year: '1992',
    journal: '蛾類通信',
    issue: '167',
    pages: '289-293',
    pageLinks: {
      "p. 289": "https://publ.moth.jp/tsushin/151-200/jhj167.pdf#page=1"
    },
  },
  {
    key: 'ga-tsushin-169-nishihara-1992a',
    type: 'article',
    title: 'スカシコケガの幼生期について',
    authors: ['西原かよ子'],
    year: '1992',
    journal: '蛾類通信',
    issue: '169',
    pages: '331-333',
    pageLinks: {
      "p. 331": "https://publ.moth.jp/tsushin/151-200/jhj169.pdf#page=11"
    },
  },
  {
    key: 'ga-tsushin-169-sugi-1992a',
    type: 'article',
    title: '台湾産 Melapia の一種',
    authors: ['杉繁郎'],
    year: '1992',
    journal: '蛾類通信',
    issue: '169',
    pages: '330'
  },
  {
    key: 'ga-tsushin-170-nishihara-1992',
    type: 'article',
    title: 'ヒメホシキコケガの幼生期',
    authors: ['西原かよ子'],
    year: '1992',
    journal: '蛾類通信',
    issue: '170',
    pages: '353-355',
    pageLinks: {
      "p. 353": "https://publ.moth.jp/tsushin/151-200/jhj170.pdf#page=1"
    },
  },
  {
    key: 'ga-tsushin-170-sugi-1992',
    type: 'article',
    title: '硫黄鳥島の鱗翅類続報',
    authors: ['杉繁郎'],
    year: '1992',
    journal: '蛾類通信',
    issue: '170',
    pages: '355'
  },
  {
    key: 'ga-tsushin-171-nishihara-1992',
    type: 'article',
    title: 'ヤクシマドクガの幼生期',
    authors: ['西原かよ子'],
    year: '1992',
    journal: '蛾類通信',
    issue: '171',
    pages: '375-376',
    pageLinks: {
      "p. 375": "https://publ.moth.jp/tsushin/151-200/jhj171.pdf#page=7"
    },
  },
  {
    key: 'ga-tsushin-171-nakamura-1992',
    type: 'article',
    title: 'オオアヤトガリバの幼虫と蛹',
    authors: ['中村正直'],
    year: '1992',
    journal: '蛾類通信',
    issue: '171',
    pages: '377-380',
    pageLinks: {
      "p. 377": "https://publ.moth.jp/tsushin/151-200/jhj171.pdf#page=9"
    },
  },
  {
    key: 'ga-tsushin-171-sugi-1992',
    type: 'article',
    title: 'クロシモフリアツバの属名の変更',
    authors: ['杉繁郎'],
    year: '1992',
    journal: '蛾類通信',
    issue: '171',
    pages: '381'
  },
  {
    key: 'ga-tsushin-174-nakamura-1993',
    type: 'article',
    title: '針葉樹の葉に潜るコハモグリガの幼生期',
    authors: ['中村正直'],
    year: '1993',
    journal: '蛾類通信',
    issue: '174',
    pages: '426-429'
  },
  {
    key: 'ga-tsushin-175-sugi-yamamoto-1993',
    references: ["杉繁郎・山本光人 (1993)"],
    type: 'article',
    title: '針葉につくフタスジョトウ',
    authors: ['杉繁郎', '山本光人'],
    year: '1993',
    journal: '蛾類通信',
    issue: '175',
    pages: '433-435'
  },
  {
    key: 'ga-tsushin-175-nakamura-1993',
    type: 'article',
    title: '葦毛第2湿原（指定外地）の蛾類調査報告，1',
    authors: ['中村正直'],
    year: '1993',
    journal: '蛾類通信',
    issue: '175',
    pages: '439-443'
  },
  {
    key: 'ga-tsushin-176-nakamura-1994',
    type: 'article',
    title: '葦毛第2湿原（指定外地）の蛾類調査報告，2',
    authors: ['中村正直'],
    year: '1994',
    journal: '蛾類通信',
    issue: '176',
    pages: '3-6'
  },
  {
    key: 'ga-tsushin-177-torikura-1994a',
    type: 'article',
    title: 'キンスジコウモリの幼生期',
    authors: ['鳥倉英徳'],
    year: '1994',
    journal: '蛾類通信',
    issue: '177',
    pages: '24-25',
    pageLinks: {
      "p. 24": "https://publ.moth.jp/tsushin/151-200/jhj177.pdf#page=8"
    },
  },
  {
    key: 'ga-tsushin-178-torikura-1994a',
    type: 'article',
    title: 'スギキタヨトウの野生寄主',
    authors: ['鳥倉英徳'],
    year: '1994',
    journal: '蛾類通信',
    issue: '178',
    pages: '35',
    pageLinks: {
      "p. 35": "https://publ.moth.jp/tsushin/151-200/jhj178.pdf#page=3"
    },
  },
  {
    key: 'ga-tsushin-178-torikura-1994b',
    type: 'article',
    title: 'ナカオビチャイロヤガの幼生期',
    authors: ['鳥倉英徳'],
    year: '1994',
    journal: '蛾類通信',
    issue: '178',
    pages: '40'
  },
  {
    key: 'ga-tsushin-179-nakamura-kudo-1994',
    references: ["中村正直・工藤広悦 (1994)"],
    type: 'article',
    title: '朝霧高原でヨモギから獲られた3種のヤガ科幼虫',
    authors: ['中村正直', '工藤広悦'],
    year: '1994',
    journal: '蛾類通信',
    issue: '179',
    pages: '50-55',
    url: "https://publ.moth.jp/tsushin/151-200/jhj179.pdf#page=2",
  },
  {
    key: 'ga-tsushin-179-torikura-1994',
    type: 'article',
    title: 'オビグロスズメの幼虫',
    authors: ['鳥倉英徳'],
    year: '1994',
    journal: '蛾類通信',
    issue: '179',
    pages: '56'
  },
  {
    key: 'ga-tsushin-179-murase-1994',
    references: ["村瀬ますみ (1994)"],
    type: 'article',
    title: 'キスジツマキリヨトウの終齢幼虫',
    authors: ['村瀬ますみ'],
    year: '1994',
    journal: '蛾類通信',
    issue: '179',
    pages: '60',
    url: "https://publ.moth.jp/tsushin/151-200/jhj179.pdf#page=12",
  },
  {
    key: 'ga-tsushin-181-yano-1994',
    references: ["矢野高広 (1994)"],
    type: 'article',
    title: 'フトオビホソバスズメの幼虫',
    authors: ['矢野高広'],
    year: '1994',
    journal: '蛾類通信',
    issue: '181',
    pages: '83-84',
    url: "https://publ.moth.jp/tsushin/151-200/jhj181.pdf#page=1",
  },
  {
    key: 'ga-tsushin-188-nakamura-kudo-naito-1996',
    references: ['中村正直・工藤広悦・内藤孝之助 (1996) 蛾類通信188号'],
    type: 'article',
    title: 'ヌマガヤ（イネ科）を喰うヤガ科3種の幼虫',
    authors: ['中村正直', '工藤広悦', '内藤孝之助'],
    year: '1996',
    journal: '蛾類通信',
    issue: '188',
    pages: '205-209',
    url: 'https://publ.moth.jp/tsushin/151-200/jhj188.pdf#page=7'
  },
  {
    key: 'ga-tsushin-190-shimbo-1996',
    references: ["神保一義・中谷正彦・小木広行 (1996)"],
    type: 'article',
    title: '北海道低地のホクトギンウワバの記録',
    authors: ['神保一義', '中谷正彦', '小木広行'],
    year: '1996',
    journal: '蛾類通信',
    issue: '190',
    pages: '239-241',
    url: "https://publ.moth.jp/tsushin/151-200/jhj190.pdf#page=1",
  },
  {
    key: 'ga-tsushin-191-nakamura-kudo-1996',
    references: ["中村正直 (1996)"],
    url: 'https://publ.moth.jp/tsushin/151-200/jhj191.pdf#page=3',
    type: 'article',
    title: 'ホソバスズメ幼虫の確認',
    authors: ['中村正直'],
    year: '1996',
    journal: '蛾類通信',
    issue: '191',
    pages: '257-259'
  },
  {
    key: 'ga-tsushin-191-togashi-1996',
    references: ["富樫一次 (1996)"],
    type: 'article',
    title: '石川県産蛾類の食草9',
    authors: ['富樫一次'],
    year: '1996',
    journal: '蛾類通信',
    issue: '191',
    pages: '260-261',
    url: "https://publ.moth.jp/tsushin/151-200/jhj191.pdf#page=6",
  },
  {
    key: 'ga-tsushin-192-mitamura-1997',
    references: ["三田村敏正 (1997)"],
    type: 'article',
    title: 'ヤママユのイヌブナへの産卵例',
    authors: ['三田村敏正'],
    year: '1997',
    journal: '蛾類通信',
    issue: '192',
    pages: '279',
    url: "https://publ.moth.jp/tsushin/151-200/jhj192.pdf#page=7",
  },
  {
    key: 'ga-tsushin-193-tominaga-1997',
    type: 'article',
    title: 'キバラケンモンを沖縄本島で採集',
    authors: ['富永智'],
    year: '1997',
    journal: '蛾類通信',
    issue: '193',
    pages: '298'
  },
  {
    key: 'ga-tsushin-193-ogi-1997',
    references: ["小木広行 (1997)"],
    type: 'article',
    title: 'Hadena属（ヤガ科）3種の幼虫と食草',
    authors: ['小木広行'],
    year: '1997',
    journal: '蛾類通信',
    issue: '193',
    pages: '289-290',
    url: "https://publ.moth.jp/tsushin/151-200/jhj193.pdf#page=1",
  },
  {
    key: 'ga-tsushin-195-murase-1997a',
    type: 'article',
    title: 'ヤガ科Abrostola属3種の幼虫',
    authors: ['村瀬ますみ'],
    year: '1997',
    journal: '蛾類通信',
    issue: '195',
    pages: '323-324'
  },
  {
    key: 'ga-tsushin-195-matsuura-1997',
    type: 'article',
    references: ["松浦, 上田 (1997)"],
    title: 'ウスアオリンガの食草',
    authors: ['松浦友紀子'],
    year: '1997',
    journal: '蛾類通信',
    issue: '195',
    pages: '333'
  },
  {
    key: 'ga-tsushin-196-murase-1997',
    type: 'article',
    title: 'ウスアオリンガの幼虫と繭',
    authors: ['村瀬ますみ'],
    year: '1997',
    journal: '蛾類通信',
    issue: '196',
    pages: '349-350',
    pageLinks: {
      "p. 349": "https://publ.moth.jp/tsushin/151-200/jhj196.pdf#page=13"
    },
  },
  {
    key: 'ga-tsushin-197-tominaga-1998',
    type: 'article',
    title: 'ツマキモンシロモドキの食草はウスベニニガナ',
    authors: ['富永智'],
    year: '1998',
    journal: '蛾類通信',
    issue: '197',
    pages: '353-354',
    pageLinks: {
      "p. 353": "https://publ.moth.jp/tsushin/151-200/jhj197.pdf#page=1"
    },
  },
  {
    key: 'ga-tsushin-197-sasaki-1998',
    references: ["佐々木明夫 (1998)"],
    type: 'article',
    title: '日本産 Kitanola マダライラガ属の再検討と2新種の記載',
    authors: ['佐々木明夫'],
    year: '1998',
    journal: '蛾類通信',
    issue: '200',
    pages: '417-423',
    url: "https://publ.moth.jp/tsushin/151-200/jhj200.pdf#page=3",
  },
  {
    key: 'ga-tsushin-198-tanahara-1998a',
    type: 'article',
    title: '沖縄本島におけるリュウキュウオオスカシバの幼虫と食草について',
    authors: ['棚原功'],
    year: '1998',
    journal: '蛾類通信',
    issue: '198',
    pages: '377-378',
    pageLinks: {
      "p. 377": "https://publ.moth.jp/tsushin/151-200/jhj198.pdf#page=1"
    },
  },
  {
    key: 'ga-tsushin-125-matsui-1984',
    type: 'article',
    references: ["松井英子 (1984)"],
    title: 'ハガタクチバ老熟幼虫をシラカシから採集',
    authors: ['松井英子'],
    year: '1984',
    journal: '蛾類通信',
    issue: '125',
    pages: '401',
    url: "https://publ.moth.jp/tsushin/101-150/jhj125.pdf#page=9",
  },
  {
    key: 'ga-tsushin-187-ohbayashi-takeuchi-1996',
    type: 'article',
    references: ["大林隆司・竹内浩二 (1996)"],
    title: 'ナカグロクチバの幼虫と食草について',
    authors: ['大林隆司', '竹内浩二'],
    year: '1996',
    journal: '蛾類通信',
    issue: '187',
    pages: '195-196',
    url: "https://publ.moth.jp/tsushin/151-200/jhj187.pdf#page=13",
  },
  {
    key: 'ga-tsushin-198-tominaga-1998',
    type: 'article',
    references: ["富永智 (1998) 蛾類通信198号"],
    title: 'イチモンジホウジャクの食草について',
    authors: ['富永智'],
    year: '1998',
    journal: '蛾類通信',
    issue: '198',
    pages: '379',
    url: 'https://publ.moth.jp/tsushin/151-200/jhj198.pdf#page=3'
  },
  {
    key: 'ga-tsushin-199-tanahara-1998',
    type: 'article',
    title: '沖縄本島におけるシタベニセスジスズメの幼虫と食草について',
    authors: ['棚原功'],
    year: '1998',
    journal: '蛾類通信',
    issue: '199',
    pages: '408-409',
    pageLinks: {
      "p. 408": "https://publ.moth.jp/tsushin/151-200/jhj199.pdf#page=12"
    },
  },
  {
    key: 'ga-tsushin-200-tanahara-e-1998',
    type: 'article',
    title: '沖縄本島におけるホウジャク属6種の幼虫と食草',
    authors: ['棚原功'],
    year: '1998',
    journal: '蛾類通信',
    issue: '200',
    pages: '430-432'
  },
  {
    key: 'ga-tsushin-200-tominaga-1998',
    type: 'article',
    title: 'コシロモンドクガの雌と幼虫',
    authors: ['富永智'],
    year: '1998',
    journal: '蛾類通信',
    issue: '200',
    pages: '415-416'
  },
  {
    key: 'ga-tsushin-201-tominaga-sugi-1998',
    references: ["杉繁郎 (1998)", "富永智, 杉繁郎 (1998)"],
    type: 'article',
    title: 'ヘリグロキイロノメイガの食草はクサトベラ',
    authors: ['富永智', '杉繁郎'],
    year: '1998',
    journal: '蛾類通信',
    issue: '201',
    pages: '3'
  },
  {
    key: 'ga-tsushin-201a-tominaga-1998',
    type: 'article',
    title: 'オオサビイロナミシャクの食草について',
    authors: ['富永智'],
    year: '1998',
    journal: '蛾類通信',
    issue: '201',
    pages: '4',
    pageLinks: {
      "p. 4": "https://publ.moth.jp/tsushin/201-250/jhj201.pdf#page=4"
    },
  },
  {
    key: 'ga-tsushin-201b-tominaga-1998',
    type: 'article',
    title: '沖縄本島および石垣島産のマルバネキノカワガの飼育',
    authors: ['富永智'],
    year: '1998',
    journal: '蛾類通信',
    issue: '201',
    pages: '9-10',
    pageLinks: {
      "p. 9": "https://publ.moth.jp/tsushin/201-250/jhj201.pdf#page=9"
    },
  },
  {
    key: 'ga-tsushin-201-tanahara-e-1998',
    type: 'article',
    title: 'タイワンアヤシャクの食草について',
    authors: ['棚原恵'],
    year: '1998',
    journal: '蛾類通信',
    issue: '201',
    pages: '12',
    pageLinks: {
      "p. 12": "https://publ.moth.jp/tsushin/201-250/jhj201.pdf#page=12"
    },
  },
  {
    key: 'ga-tsushin-202-koshino-1999',
    type: 'article',
    title: 'ナカグロクチバをナンキンハゼで飼育',
    authors: ['越野誠一郎'],
    year: '1999',
    journal: '蛾類通信',
    issue: '202',
    pages: '31-32'
  },
  {
    key: 'ga-tsushin-202-sasaki-1999',
    type: 'article',
    title: 'クシロツマジロケンモンの幼虫と食草',
    authors: ['佐々木明夫'],
    year: '1999',
    journal: '蛾類通信',
    issue: '202',
    pages: '17-18',
    pageLinks: {
      "p. 18": "https://publ.moth.jp/tsushin/201-250/jhj202.pdf#page=2"
    },
  },
  {
    key: 'ga-tsushin-202a-tominaga-1999',
    type: 'article',
    title: 'マエウストガリコヤガの沖縄本島からの記録',
    authors: ['富永智'],
    year: '1999',
    journal: '蛾類通信',
    issue: '202',
    pages: '20'
  },
  {
    key: 'ga-tsushin-202b-tominaga-1999',
    type: 'article',
    title: '沖縄本島におけるハスオビイラガとその幼虫',
    authors: ['富永智'],
    year: '1999',
    journal: '蛾類通信',
    issue: '202',
    pages: '36',
    pageLinks: {
      "p. 36": "https://publ.moth.jp/tsushin/201-250/jhj202.pdf#page=20"
    },
  },
  {
    key: 'ga-tsushin-203-tominaga-1999',
    type: 'article',
    title: 'トビモンコブガの食草はサルスベリ',
    authors: ['富永智'],
    year: '1999',
    journal: '蛾類通信',
    issue: '203',
    pages: '41-42',
    pageLinks: {
      "p. 41": "https://publ.moth.jp/tsushin/201-250/jhj203.pdf#page=1"
    },
  },
  {
    key: 'ga-tsushin-203-murase-1999a',
    type: 'article',
    title: '西表島産オヒルギからヒルギアシブトヒメハマキ（新称）が羽化',
    authors: ['村瀬ますみ'],
    year: '1999',
    journal: '蛾類通信',
    issue: '203',
    pages: '49-50'
  },
  {
    key: 'ga-tsushin-204-koshino-1999',
    references: ["越野誠一郎 (1999)"],
    type: 'article',
    title: 'シラキハマキホソガ（新称）の季節型について',
    authors: ['越野誠一郎'],
    year: '1999',
    journal: '蛾類通信',
    issue: '204',
    pages: '73-75'
  },
  {
    key: 'ga-tsushin-204-tominaga-1999',
    type: 'article',
    title: 'ヒロバキノカワガの食草はオオハマボウ',
    authors: ['富永智'],
    year: '1999',
    journal: '蛾類通信',
    issue: '204',
    pages: '76',
    pageLinks: {
      "p. 76": "https://publ.moth.jp/tsushin/201-250/jhj204.pdf#page=20"
    },
  },
  {
    key: 'ga-tsushin-205-takeuchi-1999',
    references: ["竹内浩二・大林隆司 (1999)"],
    type: 'article',
    title: 'オガサワラチズモンアオシャクの幼虫と食草について',
    authors: ['竹内浩二', '大林隆司'],
    year: '1999',
    journal: '蛾類通信',
    issue: '205',
    pages: '92',
    url: 'https://publ.moth.jp/tsushin/201-250/jhj205.pdf#page=12'
  },
  {
    key: 'ga-tsushin-206-sasaki-1999',
    type: 'article',
    title: 'ツマグロキリガの幼期について',
    authors: ['佐々木明夫'],
    year: '1999',
    journal: '蛾類通信',
    issue: '206',
    pages: '100',
    pageLinks: {
      "p. 100": "https://publ.moth.jp/tsushin/201-250/jhj206.pdf#page=4"
    },
  },
  {
    key: 'ga-tsushin-206-murase-1999',
    type: 'article',
    title: 'ヤガ科Callopistria属2種の幼虫',
    authors: ['村瀬ますみ'],
    year: '1999',
    journal: '蛾類通信',
    issue: '206',
    pages: '101-102',
    pageLinks: {
      "p. 101": "https://publ.moth.jp/tsushin/201-250/jhj206.pdf#page=5"
    },
  },
  {
    key: 'ga-tsushin-206-miyata-1999',
    references: ["宮田彬 (1999)"],
    type: 'article',
    title: 'アカヒトリの生活史',
    authors: ['宮田彬'],
    year: '1999',
    journal: '蛾類通信',
    issue: '206',
    pages: '116-118',
    url: "https://publ.moth.jp/tsushin/201-250/jhj206.pdf#page=20",
  }
,
  {
    key: 'sayabane-1-高桑正敏-2011',
    type: 'article',
    title: '御蔵島におけるシラホシカミキリ属2種の後食植物',
    authors: ['高桑正敏', '岸本年郎', '岸田泰則', '須田真一'],
    year: '2011',
    journal: 'さやばね ニューシリーズ',
    issue: '1',
    pages: '18-21'
  },
  {
    key: 'sayabane-1-栗原隆-2011',
    type: 'article',
    title: '【短報】ツヤナガタマムシの寄主植物の記録',
    authors: ['栗原隆', '福富宏和'],
    year: '2011',
    journal: 'さやばね ニューシリーズ',
    issue: '1',
    pages: '26-27'
  },
  {
    key: 'sayabane-1-福富宏和-2011',
    type: 'article',
    title: '【短報】日本におけるツマキナガタマムシの寄主植物および西表島からの記録',
    authors: ['福富宏和', '栗原隆'],
    year: '2011',
    journal: 'さやばね ニューシリーズ',
    issue: '1',
    pages: '27'
  },
  {
    key: 'sayabane-3-吉武啓-2011',
    type: 'article',
    title: '特定外来生物オオフサモを食害する日本産クチブトサルゾウムシ族2種に関する覚書',
    authors: ['吉武啓'],
    year: '2011',
    journal: 'さやばね ニューシリーズ',
    issue: '3',
    pages: '1-7'
  },
  {
    key: 'sayabane-5-今坂正一-2012',
    type: 'article',
    title: 'サツマイモヒサゴトビハムシのエンサイへの加害，および国内における分布と単為生殖個体群の存在について',
    authors: ['今坂正一', '石関博'],
    year: '2012',
    journal: 'さやばね ニューシリーズ',
    issue: '5',
    pages: '18-21'
  },
  {
    key: 'sayabane-5-日下部良康-2012',
    type: 'article',
    title: 'シカの採食に伴う林床植生の単純化がハムシ科甲虫数種の食性に及ぼす影響',
    authors: ['日下部良康'],
    year: '2012',
    journal: 'さやばね ニューシリーズ',
    issue: '5',
    pages: '22-27'
  },
  {
    key: 'sayabane-5-高桑正敏-2012',
    type: 'article',
    title: '御蔵島および三宅島におけるシラホシカミキリ属の後食植物の追加知見（短報）',
    authors: ['高桑正敏'],
    year: '2012',
    journal: 'さやばね ニューシリーズ',
    issue: '5',
    pages: '53-54'
  },
  {
    key: 'sayabane-6-日下部良康-2012',
    references: ["さやばね ニューシリーズ (さやばね ニューシリーズ No.6)"],
    type: 'article',
    title: '神奈川県におけるルリカミキリによるセイヨウベニカナメモチへの加害例（短報）',
    authors: ['日下部良康'],
    year: '2012',
    journal: 'さやばね ニューシリーズ',
    issue: '6',
    pages: '35',
    url: "https://coleoptera.sakura.ne.jp/SayabaneNS/SayabaneNS(6)-35.pdf",
  },
  {
    key: 'sayabane-8-森正人-2012',
    references: ["さやばね ニューシリーズ (さやばね ニューシリーズ No.8)"],
    type: 'article',
    title: 'アオナガタマムシの寄主植物について（短報）',
    authors: ['森正人'],
    year: '2012',
    journal: 'さやばね ニューシリーズ',
    issue: '8',
    pages: '50-51',
    url: "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(8)-50-51.pdf",
  },
  {
    key: 'sayabane-10-末長晴輝-2013',
    type: 'article',
    title: '北海道におけるアシナガトビハムシ属Longitarsus4種の分布記録と生態に関する知見',
    authors: ['末長晴輝', '堀繁久'],
    year: '2013',
    journal: 'さやばね ニューシリーズ',
    issue: '10',
    pages: '20-22'
  },
  {
    key: 'sayabane-10-鈴木亙-2013',
    type: 'article',
    title: '3種のコメツキダマシの食樹について（短報）',
    authors: ['鈴木亙'],
    year: '2013',
    journal: 'さやばね ニューシリーズ',
    issue: '10',
    pages: '12'
  },
  {
    key: 'sayabane-12-鈴木邦雄-2013',
    type: 'article',
    title: 'サクラサルハムシ（ハムシ科，サルハムシ亜科）の寄主植物選好性－富山県射水市の県民公園「太閤山ランド」における大発生をめぐって－',
    authors: ['鈴木邦雄', '南雅之', '増岡裕大'],
    year: '2013',
    journal: 'さやばね ニューシリーズ',
    issue: '12',
    pages: '38-55'
  },
  {
    key: 'sayabane-12-鈴木邦雄-2013-p55',
    type: 'article',
    title: 'ニホンケブカサルハムシ（ハムシ科，サルハムシ亜科）の新寄主植物（短報）',
    authors: ['鈴木邦雄'],
    year: '2013',
    journal: 'さやばね ニューシリーズ',
    issue: '12',
    pages: '55'
  },
  {
    key: 'sayabane-17-鈴木邦雄-2015',
    type: 'article',
    title: 'アオバネサルハムシ（ハムシ科，サルハムシ亜科）の寄主植物選好性（予報）',
    authors: ['鈴木邦雄'],
    year: '2015',
    journal: 'さやばね ニューシリーズ',
    issue: '17',
    pages: '17-21'
  },
  {
    key: 'sayabane-17-鈴木邦雄-2015-p21',
    type: 'article',
    title: 'ニホンケブカサルハムシ（ハムシ科，サルハムシ亜科）の新寄主植物（追加）（短報）',
    authors: ['鈴木邦雄'],
    year: '2015',
    journal: 'さやばね ニューシリーズ',
    issue: '17',
    pages: '21'
  },
  {
    key: 'sayabane-17-鈴木邦雄-2015-p22',
    type: 'article',
    title: '富山県におけるヘリグロテントウトビハムシ（ハムシ科，トビハムシ亜科）の寄主植物',
    authors: ['鈴木邦雄'],
    year: '2015',
    journal: 'さやばね ニューシリーズ',
    issue: '17',
    pages: '22-23'
  },
  {
    key: 'sayabane-22-kunio-2016',
    type: 'article',
    title: 'Observation of reproductive behavior in Galeruca vicina Solsky, 1872 (Chrysomelidae, Galerucinae) with some comments on the cause of remarkable damages recognized in female elytra',
    authors: ['Kunio Suzuki'],
    year: '2016',
    journal: 'さやばね ニューシリーズ',
    issue: '22',
    pages: '27-37'
  },
  {
    key: 'sayabane-23-naotada-2016',
    references: ["さやばね ニューシリーズ (23)"],
    type: 'article',
    title: 'Life cycle of an endangered beetle, Agapanthia (Epoptes) japonica Kano, especially on the relation of open burning of grassland and pupation (Coleoptera, Cerambycidae, Lamiinae)',
    authors: ['Naotada Kako, Michihiro Ogawa, Hiroshi Wakimoto, Takeshi Kishimoto, Takashi Nishimoto'],
    year: '2016',
    journal: 'さやばね ニューシリーズ',
    issue: '23',
    pages: '8-14',
    url: "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(23)-08-14.pdf",
  },
  {
    key: 'sayabane-24-yutaka-2016',
    type: 'article',
    title: 'Host Preference of Curculio Weevils which Attack the Alnus spp. (Betulaceae)',
    authors: ['Yutaka Notsu'],
    year: '2016',
    journal: 'さやばね ニューシリーズ',
    issue: '24',
    pages: '36-38'
  },
  {
    key: 'sayabane-25-haruki-2017',
    references: ["さやばね ニューシリーズ (25)"],
    type: 'article',
    title: 'Epitrix hirtipennis (Melsheimer) Collected from Salpichroa origanifolia in Tokyo, Japan',
    authors: ['Haruki Suenaga and Masayuki Minami'],
    year: '2017',
    journal: 'さやばね ニューシリーズ',
    issue: '25',
    pages: '23-24',
    url: "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(25).pdf#page=23",
  },
  {
    key: 'sayabane-28-kunio-2017',
    references: ["さやばね ニューシリーズ (28)"],
    type: 'article',
    title: 'Chrysochus chinensis Baly, 1859 (Chrysomelidae, Eumolpinae) in Toyama Prefecture, Chubu District, Japan, with Some Notes on Its Host Plants',
    authors: ['Kunio Suzuki, Tomofumi Iwata, Masayuki Minami'],
    year: '2017',
    journal: 'さやばね ニューシリーズ',
    issue: '28',
    pages: '43-45',
    url: "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabane(28)_43-45.pdf",
  },
  {
    key: 'sayabane-30-kunio-2017',
    references: ['鈴木邦雄・南雅之 (2018)'],
    type: 'article',
    title: 'Geographical Distribution and Host Plants of Cryptocephalus perelegans Baly, 1873 and C. ohnoi Kimoto, 1983 (Chrysomelidae, Cryptocephalinae) in Japan',
    authors: ['Kunio Suzuki, Masayuki Minami'],
    year: '2018',
    journal: 'さやばね ニューシリーズ',
    issue: '30',
    pages: '10-21',
    url: 'https://coleoptera.sakura.ne.jp/SayabaneNS/sayabane%2830%29_10-21.pdf',
    pageLinks: { 'p. 18': 'https://coleoptera.sakura.ne.jp/SayabaneNS/sayabane%2830%29_10-21.pdf#page=9' }
  },
  {
    key: 'sayabane-30-hiroshi-2017',
    type: 'article',
    title: 'Reexamination of the Host Plant of Smicronyx madaranus (Coleoptera, Curculionidae, Smicronycinae)',
    authors: ['Hiroshi Hayakawa, Hiraku Yoshitake'],
    year: '2017',
    journal: 'さやばね ニューシリーズ',
    issue: '30',
    pages: '51-55'
  },
  {
    key: 'sayabane-31-kobori-2018',
    type: 'article',
    title: 'Distributional Diffusion of Mimectatina meridiana (Cerambycidae, Lamiinae) Associated with Transplanted Cycas revoluta',
    authors: ['Kobori K.'],
    year: '2018',
    journal: 'さやばね ニューシリーズ',
    issue: '31',
    pages: '14-18'
  },
  {
    key: 'sayabane-32-kunio-2018',
    references: ["さやばね ニューシリーズ (32)"],
    type: 'article',
    title: 'Discovery of the Second Habitat of Chrysolina (Euchrysolina) virgata (Motschulsky, 1860) from Toyama Prefecture',
    authors: ['Kunio Suzuki'],
    year: '2018',
    journal: 'さやばね ニューシリーズ',
    issue: '32',
    pages: '20-22',
    url: "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabane(32)_20.pdf",
  },
  {
    key: 'kanagawa-ikimono-guide-2022',
    title: 'かながわ生きもの調査ガイドブック',
    editors: ['神奈川県自然環境保全課緑地・自然公園グループ'],
    year: '2022',
    note: '2019年8月発行、2022年3月更新',
    publisher: '神奈川県',
    url: 'https://www.pref.kanagawa.jp/documents/51739/202203_guidebook.pdf',
    pageLinks: { 'p. 12': 'https://www.pref.kanagawa.jp/documents/51739/202203_guidebook.pdf#page=14' },
  },
  ...additionalBibliography,
];

export const normalizeCitationMatchKey = (value = '') => String(value || '')
  .normalize('NFKC')
  .replace(/[「」『』]/g, '')
  .replace(/[‐‑‒–—−]/g, '-')
  .replace(/\s+/g, '')
  .toLowerCase();

const bibliographyByReference = new Map();
for (const entry of bibliography) {
  for (const reference of [entry.key, entry.title, ...(entry.references || [])]) {
    const key = normalizeCitationMatchKey(reference);
    if (!key) continue;
    if (bibliographyByReference.has(key) && bibliographyByReference.get(key) !== entry) {
      bibliographyByReference.set(key, null);
    } else {
      bibliographyByReference.set(key, entry);
    }
  }
}

export const getBibliographyEntry = (reference) =>
  bibliographyByReference.get(normalizeCitationMatchKey(reference)) || null;

export const formatCitationContributors = (entry, { english = false } = {}) => {
  const separator = english ? ', ' : '・';
  if (entry.authors?.length) return entry.authors.join(separator);
  if (!entry.editors?.length) return '';
  const editors = entry.editors.join(separator);
  if (!english) return editors + '（' + (entry.editorRole || '編') + '）';
  const plural = entry.editors.length > 1;
  const role = entry.editorRole === '編著'
    ? (plural ? 'authors and editors' : 'author and editor')
    : (plural ? 'eds.' : 'ed.');
  return editors + ' (' + role + ')';
};

export const formatCitationAuthorYear = (entry) => [
  formatCitationContributors(entry),
  entry.year ? `(${entry.year})` : '',
].filter(Boolean).join(' ');

export const formatCitationTitle = (entry) => [entry.title, entry.subtitle].filter(Boolean).join(' — ');

export const formatBibliographyCitation = (entry) => {
  const authorYear = formatCitationAuthorYear(entry);
  const title = [formatCitationTitle(entry), entry.note].filter(Boolean).join(' — ');
  let journalNumber = entry.issue || '';
  if (entry.volume) {
    journalNumber = entry.issue ? `${entry.volume}(${entry.issue})` : entry.volume;
  } else if (/^\d+(?:\/\d+)?$/.test(journalNumber)) {
    journalNumber = `第${journalNumber}号`;
  }
  const publication = entry.journal
    ? [entry.journal, journalNumber, entry.pages ? `pp. ${entry.pages}` : ''].filter(Boolean).join(' ')
    : [entry.publisher, entry.place, entry.pages].filter(Boolean).join('、');
  const isbn = entry.isbn13 || entry.isbn10;

  return [authorYear, title, publication, isbn ? `ISBN ${isbn}` : '']
    .filter(Boolean)
    .join('。');
};
