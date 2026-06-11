export type CountryCallingCodeOption = {
  iso2: string;
  nameEn: string;
  nameZh: string;
  pinyin: string;
  callingCode: string;
};

function cc(
  iso2: string,
  nameEn: string,
  nameZh: string,
  pinyin: string,
  callingCode: string
): CountryCallingCodeOption {
  return {
    iso2,
    nameEn,
    nameZh,
    pinyin,
    callingCode
  };
}

export const countryCallingCodes: CountryCallingCodeOption[] = [
  cc("AF", "Afghanistan", "阿富汗", "afuhan", "+93"),
  cc("AX", "Aland Islands", "奥兰群岛", "aolanqundao", "+358"),
  cc("AL", "Albania", "阿尔巴尼亚", "aerbaniya", "+355"),
  cc("DZ", "Algeria", "阿尔及利亚", "aerjiliya", "+213"),
  cc("AS", "American Samoa", "美属萨摩亚", "meishusamoya", "+1"),
  cc("AD", "Andorra", "安道尔", "andaoer", "+376"),
  cc("AO", "Angola", "安哥拉", "angela", "+244"),
  cc("AI", "Anguilla", "安圭拉", "anguila", "+1"),
  cc("AQ", "Antarctica", "南极洲", "nanjizhou", "+672"),
  cc("AG", "Antigua and Barbuda", "安提瓜和巴布达", "antiguahebabuda", "+1"),
  cc("AR", "Argentina", "阿根廷", "agenting", "+54"),
  cc("AM", "Armenia", "亚美尼亚", "yameiniya", "+374"),
  cc("AW", "Aruba", "阿鲁巴", "aluba", "+297"),
  cc("AU", "Australia", "澳大利亚", "aodaliya", "+61"),
  cc("AT", "Austria", "奥地利", "aodili", "+43"),
  cc("AZ", "Azerbaijan", "阿塞拜疆", "asaibaijiang", "+994"),
  cc("BS", "Bahamas", "巴哈马", "bahama", "+1"),
  cc("BH", "Bahrain", "巴林", "balin", "+973"),
  cc("BD", "Bangladesh", "孟加拉国", "mengjialaguo", "+880"),
  cc("BB", "Barbados", "巴巴多斯", "babaduosi", "+1"),
  cc("BY", "Belarus", "白俄罗斯", "baieluosi", "+375"),
  cc("BE", "Belgium", "比利时", "bilishi", "+32"),
  cc("BZ", "Belize", "伯利兹", "bolizi", "+501"),
  cc("BJ", "Benin", "贝宁", "beining", "+229"),
  cc("BM", "Bermuda", "百慕大", "baimuda", "+1"),
  cc("BT", "Bhutan", "不丹", "budan", "+975"),
  cc("BO", "Bolivia", "玻利维亚", "boliweiya", "+591"),
  cc("BQ", "Bonaire", "博奈尔", "bonai'er", "+599"),
  cc("BA", "Bosnia and Herzegovina", "波斯尼亚和黑塞哥维那", "bosiniyaheheisaigeweina", "+387"),
  cc("BW", "Botswana", "博茨瓦纳", "bociwana", "+267"),
  cc("BV", "Bouvet Island", "布韦岛", "buweidao", "+47"),
  cc("BR", "Brazil", "巴西", "baxi", "+55"),
  cc("IO", "British Indian Ocean Territory", "英属印度洋领地", "yingshuyinduyanglingdi", "+246"),
  cc("VG", "British Virgin Islands", "英属维尔京群岛", "yingshuweierjingqundao", "+1"),
  cc("BN", "Brunei", "文莱", "wenlai", "+673"),
  cc("BG", "Bulgaria", "保加利亚", "baojialiya", "+359"),
  cc("BF", "Burkina Faso", "布基纳法索", "bujinafasuo", "+226"),
  cc("BI", "Burundi", "布隆迪", "bulongdi", "+257"),
  cc("KH", "Cambodia", "柬埔寨", "jianpuzhai", "+855"),
  cc("CM", "Cameroon", "喀麦隆", "kamailong", "+237"),
  cc("CA", "Canada", "加拿大", "jianada", "+1"),
  cc("CV", "Cape Verde", "佛得角", "fodejiao", "+238"),
  cc("KY", "Cayman Islands", "开曼群岛", "kaimanqundao", "+1"),
  cc("CF", "Central African Republic", "中非共和国", "zhongfeigongheguo", "+236"),
  cc("TD", "Chad", "乍得", "zhade", "+235"),
  cc("CL", "Chile", "智利", "zhili", "+56"),
  cc("CN", "China", "中国", "zhongguo", "+86"),
  cc("HK", "Hong Kong", "中国香港", "zhongguoxianggang", "+852"),
  cc("MO", "Macao", "中国澳门", "zhongguoaomen", "+853"),
  cc("TW", "Taiwan", "中国台湾", "zhongguotaiwan", "+886"),
  cc("CX", "Christmas Island", "圣诞岛", "shengdandao", "+61"),
  cc("CC", "Cocos (Keeling) Islands", "科科斯群岛", "kekesiqundao", "+61"),
  cc("CO", "Colombia", "哥伦比亚", "gelunbiya", "+57"),
  cc("KM", "Comoros", "科摩罗", "kemoluo", "+269"),
  cc("CG", "Congo", "刚果（布）", "gangguobu", "+242"),
  cc("CD", "Congo (DRC)", "刚果（金）", "gangguojin", "+243"),
  cc("CK", "Cook Islands", "库克群岛", "kukequndao", "+682"),
  cc("CR", "Costa Rica", "哥斯达黎加", "gesidalijia", "+506"),
  cc("CI", "Cote d'Ivoire", "科特迪瓦", "ketediwa", "+225"),
  cc("HR", "Croatia", "克罗地亚", "keluodiya", "+385"),
  cc("CU", "Cuba", "古巴", "guba", "+53"),
  cc("CW", "Curacao", "库拉索", "kulasuo", "+599"),
  cc("CY", "Cyprus", "塞浦路斯", "saipulusi", "+357"),
  cc("CZ", "Czech Republic", "捷克", "jieke", "+420"),
  cc("DK", "Denmark", "丹麦", "danmai", "+45"),
  cc("DJ", "Djibouti", "吉布提", "jibuti", "+253"),
  cc("DM", "Dominica", "多米尼克", "duominike", "+1"),
  cc("DO", "Dominican Republic", "多米尼加共和国", "duominijiagongheguo", "+1"),
  cc("EC", "Ecuador", "厄瓜多尔", "eguaduoer", "+593"),
  cc("EG", "Egypt", "埃及", "aiji", "+20"),
  cc("SV", "El Salvador", "萨尔瓦多", "saerwaduo", "+503"),
  cc("GQ", "Equatorial Guinea", "赤道几内亚", "chidaojineiya", "+240"),
  cc("ER", "Eritrea", "厄立特里亚", "eliteliya", "+291"),
  cc("EE", "Estonia", "爱沙尼亚", "aishaniya", "+372"),
  cc("SZ", "Eswatini", "斯威士兰", "siweishilan", "+268"),
  cc("ET", "Ethiopia", "埃塞俄比亚", "aisaiebiya", "+251"),
  cc("FK", "Falkland Islands", "福克兰群岛", "fukelanqundao", "+500"),
  cc("FO", "Faroe Islands", "法罗群岛", "faluoqundao", "+298"),
  cc("FJ", "Fiji", "斐济", "feiji", "+679"),
  cc("FI", "Finland", "芬兰", "fenlan", "+358"),
  cc("FR", "France", "法国", "faguo", "+33"),
  cc("GF", "French Guiana", "法属圭亚那", "fashuguiyana", "+594"),
  cc("PF", "French Polynesia", "法属波利尼西亚", "fashubolinixiya", "+689"),
  cc("TF", "French Southern Territories", "法属南部领地", "fashunanbulingdi", "+262"),
  cc("GA", "Gabon", "加蓬", "jiapeng", "+241"),
  cc("GM", "Gambia", "冈比亚", "gangbiya", "+220"),
  cc("GE", "Georgia", "格鲁吉亚", "gelujiya", "+995"),
  cc("DE", "Germany", "德国", "deguo", "+49"),
  cc("GH", "Ghana", "加纳", "jiana", "+233"),
  cc("GI", "Gibraltar", "直布罗陀", "zhibuluotuo", "+350"),
  cc("GR", "Greece", "希腊", "xila", "+30"),
  cc("GL", "Greenland", "格陵兰", "gelinglan", "+299"),
  cc("GD", "Grenada", "格林纳达", "gelinnada", "+1"),
  cc("GP", "Guadeloupe", "瓜德罗普", "guadeluopu", "+590"),
  cc("GU", "Guam", "关岛", "guandao", "+1"),
  cc("GT", "Guatemala", "危地马拉", "weidimala", "+502"),
  cc("GG", "Guernsey", "根西岛", "genxidao", "+44"),
  cc("GN", "Guinea", "几内亚", "jineiya", "+224"),
  cc("GW", "Guinea-Bissau", "几内亚比绍", "jineiyabishao", "+245"),
  cc("GY", "Guyana", "圭亚那", "guiyana", "+592"),
  cc("HT", "Haiti", "海地", "haidi", "+509"),
  cc("HM", "Heard Island and McDonald Islands", "赫德岛和麦克唐纳群岛", "hededaohemaiketangnaqundao", "+672"),
  cc("HN", "Honduras", "洪都拉斯", "hongdoulasi", "+504"),
  cc("HU", "Hungary", "匈牙利", "xiongyali", "+36"),
  cc("IS", "Iceland", "冰岛", "bingdao", "+354"),
  cc("IN", "India", "印度", "yindu", "+91"),
  cc("ID", "Indonesia", "印度尼西亚", "yindunixiya", "+62"),
  cc("IR", "Iran", "伊朗", "yilang", "+98"),
  cc("IQ", "Iraq", "伊拉克", "yilake", "+964"),
  cc("IE", "Ireland", "爱尔兰", "aierlan", "+353"),
  cc("IM", "Isle of Man", "马恩岛", "maendao", "+44"),
  cc("IL", "Israel", "以色列", "yiselie", "+972"),
  cc("IT", "Italy", "意大利", "yidali", "+39"),
  cc("JM", "Jamaica", "牙买加", "yamaijia", "+1"),
  cc("JP", "Japan", "日本", "riben", "+81"),
  cc("JE", "Jersey", "泽西岛", "zexidao", "+44"),
  cc("JO", "Jordan", "约旦", "yuedan", "+962"),
  cc("KZ", "Kazakhstan", "哈萨克斯坦", "hasakesitan", "+7"),
  cc("KE", "Kenya", "肯尼亚", "kenniya", "+254"),
  cc("KI", "Kiribati", "基里巴斯", "jilibasi", "+686"),
  cc("XK", "Kosovo", "科索沃", "kesuowo", "+383"),
  cc("KW", "Kuwait", "科威特", "keweite", "+965"),
  cc("KG", "Kyrgyzstan", "吉尔吉斯斯坦", "jierjisisitan", "+996"),
  cc("LA", "Laos", "老挝", "laowo", "+856"),
  cc("LV", "Latvia", "拉脱维亚", "latuoweiya", "+371"),
  cc("LB", "Lebanon", "黎巴嫩", "libanen", "+961"),
  cc("LS", "Lesotho", "莱索托", "laisuotuo", "+266"),
  cc("LR", "Liberia", "利比里亚", "libiliya", "+231"),
  cc("LY", "Libya", "利比亚", "libiya", "+218"),
  cc("LI", "Liechtenstein", "列支敦士登", "liezhidunshideng", "+423"),
  cc("LT", "Lithuania", "立陶宛", "litaowan", "+370"),
  cc("LU", "Luxembourg", "卢森堡", "lusenbao", "+352"),
  cc("MG", "Madagascar", "马达加斯加", "madajiasijia", "+261"),
  cc("MW", "Malawi", "马拉维", "malawei", "+265"),
  cc("MY", "Malaysia", "马来西亚", "malaixiya", "+60"),
  cc("MV", "Maldives", "马尔代夫", "maerdaifu", "+960"),
  cc("ML", "Mali", "马里", "mali", "+223"),
  cc("MT", "Malta", "马耳他", "maerta", "+356"),
  cc("MH", "Marshall Islands", "马绍尔群岛", "mashaoerqundao", "+692"),
  cc("MQ", "Martinique", "马提尼克", "matinike", "+596"),
  cc("MR", "Mauritania", "毛里塔尼亚", "maolitaniya", "+222"),
  cc("MU", "Mauritius", "毛里求斯", "maoliqiusi", "+230"),
  cc("YT", "Mayotte", "马约特", "mayuete", "+262"),
  cc("MX", "Mexico", "墨西哥", "moxige", "+52"),
  cc("FM", "Micronesia", "密克罗尼西亚", "mikeluonixiya", "+691"),
  cc("MD", "Moldova", "摩尔多瓦", "moerduowa", "+373"),
  cc("MC", "Monaco", "摩纳哥", "monage", "+377"),
  cc("MN", "Mongolia", "蒙古", "menggu", "+976"),
  cc("ME", "Montenegro", "黑山", "heishan", "+382"),
  cc("MS", "Montserrat", "蒙特塞拉特", "mengtesailate", "+1"),
  cc("MA", "Morocco", "摩洛哥", "moluoge", "+212"),
  cc("MZ", "Mozambique", "莫桑比克", "mosangbike", "+258"),
  cc("MM", "Myanmar", "缅甸", "miandian", "+95"),
  cc("NA", "Namibia", "纳米比亚", "namibiya", "+264"),
  cc("NR", "Nauru", "瑙鲁", "naolu", "+674"),
  cc("NP", "Nepal", "尼泊尔", "niboer", "+977"),
  cc("NL", "Netherlands", "荷兰", "helan", "+31"),
  cc("NC", "New Caledonia", "新喀里多尼亚", "xinkaliduoniya", "+687"),
  cc("NZ", "New Zealand", "新西兰", "xinxilan", "+64"),
  cc("NI", "Nicaragua", "尼加拉瓜", "nijialagua", "+505"),
  cc("NE", "Niger", "尼日尔", "nirier", "+227"),
  cc("NG", "Nigeria", "尼日利亚", "niriliya", "+234"),
  cc("NU", "Niue", "纽埃", "niuaiai", "+683"),
  cc("NF", "Norfolk Island", "诺福克岛", "nuofukedao", "+672"),
  cc("KP", "North Korea", "朝鲜", "chaoxian", "+850"),
  cc("MK", "North Macedonia", "北马其顿", "beimaqidun", "+389"),
  cc("MP", "Northern Mariana Islands", "北马里亚纳群岛", "beimaliyananqundao", "+1"),
  cc("NO", "Norway", "挪威", "nuowei", "+47"),
  cc("OM", "Oman", "阿曼", "aman", "+968"),
  cc("PK", "Pakistan", "巴基斯坦", "bajisitan", "+92"),
  cc("PW", "Palau", "帕劳", "palao", "+680"),
  cc("PS", "Palestine", "巴勒斯坦", "balesitan", "+970"),
  cc("PA", "Panama", "巴拿马", "banama", "+507"),
  cc("PG", "Papua New Guinea", "巴布亚新几内亚", "babuyaxinjineiya", "+675"),
  cc("PY", "Paraguay", "巴拉圭", "balagui", "+595"),
  cc("PE", "Peru", "秘鲁", "bilu", "+51"),
  cc("PH", "Philippines", "菲律宾", "feilvbin", "+63"),
  cc("PN", "Pitcairn Islands", "皮特凯恩群岛", "pitekaienqundao", "+64"),
  cc("PL", "Poland", "波兰", "bolan", "+48"),
  cc("PT", "Portugal", "葡萄牙", "putaoya", "+351"),
  cc("PR", "Puerto Rico", "波多黎各", "boduolige", "+1"),
  cc("QA", "Qatar", "卡塔尔", "kataer", "+974"),
  cc("RE", "Reunion", "留尼汪", "liuniwang", "+262"),
  cc("RO", "Romania", "罗马尼亚", "luomaniya", "+40"),
  cc("RU", "Russia", "俄罗斯", "eluosi", "+7"),
  cc("RW", "Rwanda", "卢旺达", "luwangda", "+250"),
  cc("BL", "Saint Barthelemy", "圣巴泰勒米", "shengbatailemi", "+590"),
  cc("SH", "Saint Helena", "圣赫勒拿", "shenghelena", "+290"),
  cc("KN", "Saint Kitts and Nevis", "圣基茨和尼维斯", "shengjiciheniweisi", "+1"),
  cc("LC", "Saint Lucia", "圣卢西亚", "shengluxiya", "+1"),
  cc("MF", "Saint Martin", "法属圣马丁", "fashushengmading", "+590"),
  cc("PM", "Saint Pierre and Miquelon", "圣皮埃尔和密克隆", "shengpiaierhemikelong", "+508"),
  cc("VC", "Saint Vincent and the Grenadines", "圣文森特和格林纳丁斯", "shengwensentehegelinnadingsi", "+1"),
  cc("WS", "Samoa", "萨摩亚", "samoya", "+685"),
  cc("SM", "San Marino", "圣马力诺", "shengmalinuo", "+378"),
  cc("ST", "Sao Tome and Principe", "圣多美和普林西比", "shengduomeihepulinxibi", "+239"),
  cc("SA", "Saudi Arabia", "沙特阿拉伯", "shateaolabo", "+966"),
  cc("SN", "Senegal", "塞内加尔", "saineijiaer", "+221"),
  cc("RS", "Serbia", "塞尔维亚", "saierweiya", "+381"),
  cc("SC", "Seychelles", "塞舌尔", "saisheer", "+248"),
  cc("SL", "Sierra Leone", "塞拉利昂", "sailaliang", "+232"),
  cc("SG", "Singapore", "新加坡", "xinjiapo", "+65"),
  cc("SX", "Sint Maarten", "荷属圣马丁", "heshushengmading", "+1"),
  cc("SK", "Slovakia", "斯洛伐克", "siluofake", "+421"),
  cc("SI", "Slovenia", "斯洛文尼亚", "siluowenniya", "+386"),
  cc("SB", "Solomon Islands", "所罗门群岛", "suoluomenqundao", "+677"),
  cc("SO", "Somalia", "索马里", "suomali", "+252"),
  cc("ZA", "South Africa", "南非", "nanfei", "+27"),
  cc("GS", "South Georgia and the South Sandwich Islands", "南乔治亚和南桑威奇群岛", "nanqiaozhiyahenansangweiqiqundao", "+500"),
  cc("KR", "South Korea", "韩国", "hanguo", "+82"),
  cc("SS", "South Sudan", "南苏丹", "nansudan", "+211"),
  cc("ES", "Spain", "西班牙", "xibanya", "+34"),
  cc("LK", "Sri Lanka", "斯里兰卡", "sililanka", "+94"),
  cc("SD", "Sudan", "苏丹", "sudan", "+249"),
  cc("SR", "Suriname", "苏里南", "sulinan", "+597"),
  cc("SJ", "Svalbard and Jan Mayen", "斯瓦尔巴和扬马延", "siwaerbahayangmayan", "+47"),
  cc("SE", "Sweden", "瑞典", "ruidian", "+46"),
  cc("CH", "Switzerland", "瑞士", "ruishi", "+41"),
  cc("SY", "Syria", "叙利亚", "xuliya", "+963"),
  cc("TJ", "Tajikistan", "塔吉克斯坦", "tajikesitan", "+992"),
  cc("TZ", "Tanzania", "坦桑尼亚", "tansangniya", "+255"),
  cc("TH", "Thailand", "泰国", "taiguo", "+66"),
  cc("TL", "Timor-Leste", "东帝汶", "dongdiwen", "+670"),
  cc("TG", "Togo", "多哥", "duoge", "+228"),
  cc("TK", "Tokelau", "托克劳", "tuokelao", "+690"),
  cc("TO", "Tonga", "汤加", "tangjia", "+676"),
  cc("TT", "Trinidad and Tobago", "特立尼达和多巴哥", "telinidaheduobage", "+1"),
  cc("TN", "Tunisia", "突尼斯", "tunisi", "+216"),
  cc("TR", "Turkey", "土耳其", "tuerqi", "+90"),
  cc("TM", "Turkmenistan", "土库曼斯坦", "tukumansitan", "+993"),
  cc("TC", "Turks and Caicos Islands", "特克斯和凯科斯群岛", "tekesihekaikesiqundao", "+1"),
  cc("TV", "Tuvalu", "图瓦卢", "tuwalu", "+688"),
  cc("UG", "Uganda", "乌干达", "wuganda", "+256"),
  cc("UA", "Ukraine", "乌克兰", "wukelan", "+380"),
  cc("AE", "United Arab Emirates", "阿联酋", "alianqiu", "+971"),
  cc("GB", "United Kingdom", "英国", "yingguo", "+44"),
  cc("US", "United States", "美国", "meiguo", "+1"),
  cc("UM", "United States Minor Outlying Islands", "美国本土外小岛屿", "meiguobentuwaixiaodaoyu", "+1"),
  cc("VI", "United States Virgin Islands", "美属维尔京群岛", "meishuweierjingqundao", "+1"),
  cc("UY", "Uruguay", "乌拉圭", "wulagui", "+598"),
  cc("UZ", "Uzbekistan", "乌兹别克斯坦", "wuzibiekesitan", "+998"),
  cc("VU", "Vanuatu", "瓦努阿图", "wanuatu", "+678"),
  cc("VA", "Vatican City", "梵蒂冈", "fandigang", "+379"),
  cc("VE", "Venezuela", "委内瑞拉", "weineiruila", "+58"),
  cc("VN", "Vietnam", "越南", "yuenan", "+84"),
  cc("WF", "Wallis and Futuna", "瓦利斯和富图纳", "walisihefutuna", "+681"),
  cc("EH", "Western Sahara", "西撒哈拉", "xisahala", "+212"),
  cc("YE", "Yemen", "也门", "yemen", "+967"),
  cc("ZM", "Zambia", "赞比亚", "zanbiya", "+260"),
  cc("ZW", "Zimbabwe", "津巴布韦", "jinbabuwei", "+263")
];

export function getCountryNameByCallingCode(
  code: string,
  locale: "zh" | "en" = "zh"
) {
  const item = countryCallingCodes.find((entry) => entry.callingCode === code);
  if (!item) {
    return locale === "en" ? "China" : "中国";
  }

  return locale === "en" ? item.nameEn : item.nameZh;
}

export function getCallingCodeOptions(locale = "zh") {
  const useEnglish = locale.toLowerCase().startsWith("en");
  const sorted = [...countryCallingCodes].sort((left, right) => {
    if (useEnglish) {
      return left.nameEn.localeCompare(right.nameEn, "en", { sensitivity: "base" });
    }

    return left.pinyin.localeCompare(right.pinyin, "en", { sensitivity: "base" });
  });

  return sorted.map((item) => ({
    ...item,
    label: useEnglish
      ? `${item.nameEn} ${item.callingCode}`
      : `${item.nameZh} ${item.callingCode}`
  }));
}

export const getCountryCallingCodeOptions = getCallingCodeOptions;

export function sanitizeDialCode(code: string) {
  const normalized = code.trim().replace(/[^\d+]/g, "");
  if (!normalized) {
    return "+86";
  }

  return normalized.startsWith("+") ? normalized : `+${normalized}`;
}

export function sanitizePhoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function formatFullPhone({
  code,
  number
}: {
  code?: string | null;
  number?: string | null;
}) {
  const normalizedCode = code?.trim();
  const normalizedNumber = number?.trim();

  if (!normalizedCode && !normalizedNumber) {
    return "";
  }

  if (!normalizedCode) {
    return normalizedNumber || "";
  }

  if (!normalizedNumber) {
    return normalizedCode;
  }

  return `${normalizedCode} ${normalizedNumber}`;
}
