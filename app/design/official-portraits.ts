export interface OfficialPortrait {
  src: string;
  sourceUrl: string;
  author: string;
  license: string;
  licenseUrl?: string;
}

// Local WebP copies of public portraits. Source and reuse terms are credited per profile.
const governmentWork = {
  license: "Public domain in the Philippines",
  licenseUrl: "https://elibrary.judiciary.gov.ph/thebookshelf/showdocs/2/4371",
};

const portraits = {
  "acosta": {
    src: "/officials/acosta.webp",
    sourceUrl: "https://bir-cdn.bir.gov.ph/BIR/pdf/RMC%20No.%2022-2026%20Annex%20A.pdf#page=2",
    author: "Civil Service Commission",
    ...governmentWork,
  },
  "aimee-ferolino-ampoloquio": {
    src: "/officials/aimee-ferolino-ampoloquio.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Comm._Atty._Ferolino,_COMELEC.png",
    author: "Commission on Elections",
    ...governmentWork,
  },
  "aimee-torrefranca-neri": {
    src: "/officials/aimee-torrefranca-neri.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Aimee_Torrefranca-Neri_(cropped).jpg",
    author: "Department of Labor and Employment",
    ...governmentWork,
  },
  "alan-peter-cayetano": {
    src: "/officials/alan-peter-cayetano.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Alan_Peter_S._Cayetano,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "antonio-trillanes-iv": {
    src: "/officials/antonio-trillanes-iv.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Sen._Antonio_%E2%80%9CSonny%E2%80%9D_Trillanes_IV,_2014_Portrait_(cropped).jpg",
    author: "Antonio Trillanes IV",
    ...governmentWork,
  },
  "bam-aquino": {
    src: "/officials/bam-aquino.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Paolo_Benigno_%22Bam%22_Aquino_IV,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "barua-yap": {
    src: "/officials/barua-yap.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Marilyn_Barua-Yap.png",
    author: "Development Academy of the Philippines",
    ...governmentWork,
  },
  "benigno-simeon-noynoy-cojuangco-aquino-iii": {
    src: "/officials/benigno-simeon-noynoy-cojuangco-aquino-iii.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Benigno_%22Noynoy%22_S._Aquino_III_(face_crop).jpg",
    author: "Republic of the Philippines",
    ...governmentWork,
  },
  "bong-go": {
    src: "/officials/bong-go.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Christopher_Lawrence_T._Go,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "bong-revilla-jr": {
    src: "/officials/bong-revilla-jr.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Senator_Bong_Revilla_(Commission_on_Appointments_portrait).png",
    author: "Commission on Appointments of the Philippines",
    ...governmentWork,
  },
  "camille-villar": {
    src: "/officials/camille-villar.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Camille_A._Villar,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "casingal": {
    src: "/officials/casingal.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:COMELEC_Commissioner_Maria_Norina_S._Tangaro-Casingal.png",
    author: "Commission on Elections (Philippines)",
    ...governmentWork,
  },
  "cynthia-villar": {
    src: "/officials/cynthia-villar.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Senator_Cynthia_Villar_(Comission_on_Appointments_portrait).jpg",
    author: "Commission on Appointments of the Philippines",
    ...governmentWork,
  },
  "ernesto-ferdinand-f-maceda-jr": {
    src: "/officials/ernesto-ferdinand-f-maceda-jr.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:COMELEC_Commissioner_Ernesto_Ferdinand_P._Maceda_Jr.png",
    author: "Commission on Elections (Philippines)",
    ...governmentWork,
  },
  "erwin-tulfo": {
    src: "/officials/erwin-tulfo.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Erwin_T._Tulfo,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "faustino-bojie-dy-iii": {
    src: "/officials/faustino-bojie-dy-iii.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Rep._Faustino_Dy_III_(20th_Congress).jpg",
    author: "House of Representatives of the Philippines",
    ...governmentWork,
  },
  "ferdinand-bongbong-romualdez-marcos-jr": {
    src: "/officials/ferdinand-bongbong-romualdez-marcos-jr.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Ferdinand_R._Marcos_Jr.jpg",
    author: "Philippine Department of Foreign Affairs",
    ...governmentWork,
  },
  "francis-escudero": {
    src: "/officials/francis-escudero.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Francis_%22Chiz%22_G._Escudero,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "francis-tolentino": {
    src: "/officials/francis-tolentino.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Senator_Francis_Tolentino_(19th_Congress).png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "franklin-drilon": {
    src: "/officials/franklin-drilon.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Franklin_Drilon_jun2017.jpg",
    author: "Gil S. Calinga for the Philippine News Agency",
    ...governmentWork,
  },
  "gamaliel-a-cordoba": {
    src: "/officials/gamaliel-a-cordoba.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Associate_Justice_Gamaliel_A._Cordoba.png",
    author: "Supreme Court of the Philippines",
    ...governmentWork,
  },
  "george-erwin-m-garcia": {
    src: "/officials/george-erwin-m-garcia.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Chairman_Garcia_2_(updated).jpg",
    author: "Commission on Elections",
    ...governmentWork,
  },
  "grace-poe": {
    src: "/officials/grace-poe.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Senator_Grace_Poe_(Comission_on_Appointments_portrait).png",
    author: "Commission on Appointments of the Philippines",
    ...governmentWork,
  },
  "gregorio-honasan": {
    src: "/officials/gregorio-honasan.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Gringo_Honasan.jpg",
    author: "Office of Senator Gregorio Honasan",
    ...governmentWork,
  },
  "imee-marcos": {
    src: "/officials/imee-marcos.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Imee_R._Marcos,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "jinggoy-estrada": {
    src: "/officials/jinggoy-estrada.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Jinggoy_Ejercito_Estrada,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "joel-villanueva": {
    src: "/officials/joel-villanueva.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Joel_Villanueva,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "juan-miguel-zubiri": {
    src: "/officials/juan-miguel-zubiri.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Senate_President_Migz_Zubiri_(Comission_on_Appointments_portrait).png",
    author: "Commission on Appointments of the Philippines",
    ...governmentWork,
  },
  "jv-ejercito": {
    src: "/officials/jv-ejercito.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Joseph_Victor_%22JV%22_G._Ejercito,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "karlo-alexei-b-nograles": {
    src: "/officials/karlo-alexei-b-nograles.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Chair_Karlo_Nograles,_CSC_(cropped).png",
    author: "Civil Service Commission",
    ...governmentWork,
  },
  "kiko-pangilinan": {
    src: "/officials/kiko-pangilinan.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Francis_%22Kiko%22_Pangilinan,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "koko-pimentel": {
    src: "/officials/koko-pimentel.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Senate_President_Aquilino_Pimentel_III_(2016)_(cropped).jpg",
    author: "Senate of the Philippines Public Relations and Information Bureau",
    ...governmentWork,
  },
  "leila-de-lima": {
    src: "/officials/leila-de-lima.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Rep._Leila_De_Lima_(20th_Congress).jpg",
    author: "House of Representatives of the Philippines",
    ...governmentWork,
  },
  "lipana": {
    src: "/officials/lipana.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Comm_Lipana03282022.png",
    author: "Commission on Audit",
    ...governmentWork,
  },
  "lito-lapid": {
    src: "/officials/lito-lapid.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Manuel_%22Lito%22_M._Lapid,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "loren-legarda": {
    src: "/officials/loren-legarda.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Loren_Legarda,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "malilin": {
    src: "/officials/malilin.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:COA_Chairman_Douglas_Michael_N._Mallillin.jpg",
    author: "Commission on Audit",
    ...governmentWork,
  },
  "manny-pacquiao": {
    src: "/officials/manny-pacquiao.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Former_senator_Manny_Pacquiao_speaks_in_event_(10-01-2025)_(cropped).jpg",
    author: "Robert Oswald P. Alfiler for the Philippine News Agency",
    ...governmentWork,
  },
  "maria-leonor-leni-gerona-robredo": {
    src: "/officials/maria-leonor-leni-gerona-robredo.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Naga_City_Mayor_Leni_Robredo.jpg",
    author: "Quezon City Government",
    ...governmentWork,
  },
  "mark-villar": {
    src: "/officials/mark-villar.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Mark_A._Villar,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "miriam-defensor-santiago": {
    src: "/officials/miriam-defensor-santiago.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Senator_Miriam_Defensor_Santiago_(cropped).jpg",
    author: "Joseph Vidal",
    ...governmentWork,
  },
  "nancy-binay": {
    src: "/officials/nancy-binay.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Nancy_Binay_Official_Portrait_(19th_Congress).jpg",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "nelson-s-celis": {
    src: "/officials/nelson-s-celis.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:COMELEC_Commissioner_Nelson_J._Celis.png",
    author: "Commission on Elections (Philippines)",
    ...governmentWork,
  },
  "panfilo-lacson": {
    src: "/officials/panfilo-lacson.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Panfilo_%22Ping%22_M._Lacson,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "pangulayan": {
    src: "/officials/pangulayan.webp",
    sourceUrl: "https://bir-cdn.bir.gov.ph/BIR/pdf/RMC%20No.%2022-2026%20Annex%20A.pdf#page=2",
    author: "Civil Service Commission",
    ...governmentWork,
  },
  "pia-cayetano": {
    src: "/officials/pia-cayetano.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Pia_S._Cayetano,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "pipo": {
    src: "/officials/pipo.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:COMELEC_Commissioner_Noli_R._Pipo.png",
    author: "Commission on Elections (Philippines)",
    ...governmentWork,
  },
  "raffy-tulfo": {
    src: "/officials/raffy-tulfo.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Raffy_T._Tulfo,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "ralph-recto": {
    src: "/officials/ralph-recto.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Ralph_Recto_Senate_Portrait.jpg",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "rey-e-bulay": {
    src: "/officials/rey-e-bulay.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Comm._Atty._Bulay,_COMELEC.png",
    author: "Commission on Elections",
    ...governmentWork,
  },
  "richard-gordon": {
    src: "/officials/richard-gordon.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Richard_Gordon_and_Alunan_COC_filing_2019_elections_(cropped).jpg",
    author: "Avito C. Dalan for the Philippine News Agency",
    ...governmentWork,
  },
  "richard-p-palpal-latoc": {
    src: "/officials/richard-p-palpal-latoc.webp",
    sourceUrl: "https://unp.edu.ph/pact-with-chr/",
    author: "Johnny Allagadan Jr., University of Northern Philippines",
    ...governmentWork,
  },
  "risa-hontiveros": {
    src: "/officials/risa-hontiveros.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Risa_Hontiveros,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "robin-padilla": {
    src: "/officials/robin-padilla.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Robinhood_C._Padilla,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "rodante-marcoleta": {
    src: "/officials/rodante-marcoleta.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Rodante_D._Marcoleta,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "rodrigo-roa-duterte": {
    src: "/officials/rodrigo-roa-duterte.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:President_Rodrigo_Duterte_portrait_(cropped).jpg",
    author: "Government of the Philippines",
    ...governmentWork,
  },
  "ronald-bato-dela-rosa": {
    src: "/officials/ronald-bato-dela-rosa.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Ronald_%22Bato%22_M._dela_Rosa,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "samuel-r-martires": {
    src: "/officials/samuel-r-martires.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Samuel_Martires.jpg",
    author: "Ombudsman of the Philippines",
    ...governmentWork,
  },
  "sara-zimmerman-duterte": {
    src: "/officials/sara-zimmerman-duterte.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:VPSD_Official_Photo.jpg",
    author: "Office of the Vice President of the Philippines",
    ...governmentWork,
  },
  "sonny-angara": {
    src: "/officials/sonny-angara.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:50th_DepEd_Secretary_Sonny_Angara.png",
    author: "Department of Education",
    ...governmentWork,
  },
  "tito-sotto": {
    src: "/officials/tito-sotto.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Vicente_C._Sotto_III,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
  "win-gatchalian": {
    src: "/officials/win-gatchalian.webp",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Win_Gatchalian,_Senate_portrait_2025.png",
    author: "Senate of the Philippines",
    ...governmentWork,
  },
} satisfies Record<string, OfficialPortrait>;

export const officialPortraits: Readonly<Record<string, OfficialPortrait | undefined>> = {
  ...portraits,
  // Published slugs and archive aliases for the same people share one image and credit.
  "douglas-michael-mallillin": portraits["malilin"],
  "ferdinand-marcos-jr": portraits["ferdinand-bongbong-romualdez-marcos-jr"],
  "legacy-risa-hontiveros": portraits["risa-hontiveros"],
  "luis-meinrado-pangulayan": portraits["pangulayan"],
  "maria-norina-tangaro-casingal": portraits["casingal"],
  "marilyn-barua-yap": portraits["barua-yap"],
  "mario-lipana": portraits["lipana"],
  "noli-rafol-pipo": portraits["pipo"],
  "ryan-alvin-acosta": portraits["acosta"],
};
