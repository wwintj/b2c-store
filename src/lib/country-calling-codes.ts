export type CountryCallingCodeOption = {
  iso2: string;
  nameEn: string;
  nameZh: string;
  pinyin: string;
  callingCode: string;
};

export const countryCallingCodes: CountryCallingCodeOption[] = [
  { iso2: "AF", nameEn: "Afghanistan", nameZh: "阿富汗", pinyin: "afuhan", callingCode: "+93" },
  { iso2: "AL", nameEn: "Albania", nameZh: "阿尔巴尼亚", pinyin: "aerbaniya", callingCode: "+355" },
  { iso2: "DZ", nameEn: "Algeria", nameZh: "阿尔及利亚", pinyin: "aerjiliya", callingCode: "+213" },
  { iso2: "AR", nameEn: "Argentina", nameZh: "阿根廷", pinyin: "agenting", callingCode: "+54" },
  { iso2: "AM", nameEn: "Armenia", nameZh: "亚美尼亚", pinyin: "yameiniya", callingCode: "+374" },
  { iso2: "AU", nameEn: "Australia", nameZh: "澳大利亚", pinyin: "aodaliya", callingCode: "+61" },
  { iso2: "AT", nameEn: "Austria", nameZh: "奥地利", pinyin: "aodili", callingCode: "+43" },
  { iso2: "AZ", nameEn: "Azerbaijan", nameZh: "阿塞拜疆", pinyin: "asaibaijiang", callingCode: "+994" },
  { iso2: "BH", nameEn: "Bahrain", nameZh: "巴林", pinyin: "balin", callingCode: "+973" },
  { iso2: "BD", nameEn: "Bangladesh", nameZh: "孟加拉国", pinyin: "mengjialaguo", callingCode: "+880" },
  { iso2: "BY", nameEn: "Belarus", nameZh: "白俄罗斯", pinyin: "baieluosi", callingCode: "+375" },
  { iso2: "BE", nameEn: "Belgium", nameZh: "比利时", pinyin: "bilishi", callingCode: "+32" },
  { iso2: "BO", nameEn: "Bolivia", nameZh: "玻利维亚", pinyin: "boliweiy", callingCode: "+591" },
  { iso2: "BA", nameEn: "Bosnia and Herzegovina", nameZh: "波斯尼亚和黑塞哥维那", pinyin: "bosiniyaheheisaigeweina", callingCode: "+387" },
  { iso2: "BR", nameEn: "Brazil", nameZh: "巴西", pinyin: "baxi", callingCode: "+55" },
  { iso2: "BN", nameEn: "Brunei", nameZh: "文莱", pinyin: "wenlai", callingCode: "+673" },
  { iso2: "BG", nameEn: "Bulgaria", nameZh: "保加利亚", pinyin: "baojialiya", callingCode: "+359" },
  { iso2: "KH", nameEn: "Cambodia", nameZh: "柬埔寨", pinyin: "jianpuzhai", callingCode: "+855" },
  { iso2: "CM", nameEn: "Cameroon", nameZh: "喀麦隆", pinyin: "kamailong", callingCode: "+237" },
  { iso2: "CA", nameEn: "Canada", nameZh: "加拿大", pinyin: "jianada", callingCode: "+1" },
  { iso2: "CL", nameEn: "Chile", nameZh: "智利", pinyin: "zhili", callingCode: "+56" },
  { iso2: "CN", nameEn: "China", nameZh: "中国", pinyin: "zhongguo", callingCode: "+86" },
  { iso2: "HK", nameEn: "China Hong Kong", nameZh: "中国香港", pinyin: "zhongguoxianggang", callingCode: "+852" },
  { iso2: "MO", nameEn: "China Macau", nameZh: "中国澳门", pinyin: "zhongguoaomen", callingCode: "+853" },
  { iso2: "TW", nameEn: "China Taiwan", nameZh: "中国台湾", pinyin: "zhongguotaiwan", callingCode: "+886" },
  { iso2: "CO", nameEn: "Colombia", nameZh: "哥伦比亚", pinyin: "gelunbiya", callingCode: "+57" },
  { iso2: "CR", nameEn: "Costa Rica", nameZh: "哥斯达黎加", pinyin: "gesidailijia", callingCode: "+506" },
  { iso2: "HR", nameEn: "Croatia", nameZh: "克罗地亚", pinyin: "keluodiya", callingCode: "+385" },
  { iso2: "CY", nameEn: "Cyprus", nameZh: "塞浦路斯", pinyin: "saipulusi", callingCode: "+357" },
  { iso2: "CZ", nameEn: "Czech Republic", nameZh: "捷克", pinyin: "jieke", callingCode: "+420" },
  { iso2: "DK", nameEn: "Denmark", nameZh: "丹麦", pinyin: "danmai", callingCode: "+45" },
  { iso2: "DO", nameEn: "Dominican Republic", nameZh: "多米尼加共和国", pinyin: "duominijiagongheguo", callingCode: "+1" },
  { iso2: "EC", nameEn: "Ecuador", nameZh: "厄瓜多尔", pinyin: "eguaduoer", callingCode: "+593" },
  { iso2: "EG", nameEn: "Egypt", nameZh: "埃及", pinyin: "aiji", callingCode: "+20" },
  { iso2: "SV", nameEn: "El Salvador", nameZh: "萨尔瓦多", pinyin: "saerwaduo", callingCode: "+503" },
  { iso2: "EE", nameEn: "Estonia", nameZh: "爱沙尼亚", pinyin: "aishaniya", callingCode: "+372" },
  { iso2: "ET", nameEn: "Ethiopia", nameZh: "埃塞俄比亚", pinyin: "aisaiebiya", callingCode: "+251" },
  { iso2: "FI", nameEn: "Finland", nameZh: "芬兰", pinyin: "fenlan", callingCode: "+358" },
  { iso2: "FR", nameEn: "France", nameZh: "法国", pinyin: "faguo", callingCode: "+33" },
  { iso2: "GE", nameEn: "Georgia", nameZh: "格鲁吉亚", pinyin: "gelujiya", callingCode: "+995" },
  { iso2: "DE", nameEn: "Germany", nameZh: "德国", pinyin: "deguo", callingCode: "+49" },
  { iso2: "GH", nameEn: "Ghana", nameZh: "加纳", pinyin: "jiana", callingCode: "+233" },
  { iso2: "GR", nameEn: "Greece", nameZh: "希腊", pinyin: "xila", callingCode: "+30" },
  { iso2: "GT", nameEn: "Guatemala", nameZh: "危地马拉", pinyin: "weidimala", callingCode: "+502" },
  { iso2: "HN", nameEn: "Honduras", nameZh: "洪都拉斯", pinyin: "hongdulas", callingCode: "+504" },
  { iso2: "HU", nameEn: "Hungary", nameZh: "匈牙利", pinyin: "xiongyali", callingCode: "+36" },
  { iso2: "IS", nameEn: "Iceland", nameZh: "冰岛", pinyin: "bingdao", callingCode: "+354" },
  { iso2: "IN", nameEn: "India", nameZh: "印度", pinyin: "yindu", callingCode: "+91" },
  { iso2: "ID", nameEn: "Indonesia", nameZh: "印度尼西亚", pinyin: "yindunixiya", callingCode: "+62" },
  { iso2: "IR", nameEn: "Iran", nameZh: "伊朗", pinyin: "yilang", callingCode: "+98" },
  { iso2: "IQ", nameEn: "Iraq", nameZh: "伊拉克", pinyin: "yilake", callingCode: "+964" },
  { iso2: "IE", nameEn: "Ireland", nameZh: "爱尔兰", pinyin: "aierlan", callingCode: "+353" },
  { iso2: "IL", nameEn: "Israel", nameZh: "以色列", pinyin: "yiselie", callingCode: "+972" },
  { iso2: "IT", nameEn: "Italy", nameZh: "意大利", pinyin: "yidali", callingCode: "+39" },
  { iso2: "JM", nameEn: "Jamaica", nameZh: "牙买加", pinyin: "yamaijia", callingCode: "+1" },
  { iso2: "JP", nameEn: "Japan", nameZh: "日本", pinyin: "riben", callingCode: "+81" },
  { iso2: "JO", nameEn: "Jordan", nameZh: "约旦", pinyin: "yuedan", callingCode: "+962" },
  { iso2: "KZ", nameEn: "Kazakhstan", nameZh: "哈萨克斯坦", pinyin: "hasakesitan", callingCode: "+7" },
  { iso2: "KE", nameEn: "Kenya", nameZh: "肯尼亚", pinyin: "kenniya", callingCode: "+254" },
  { iso2: "KW", nameEn: "Kuwait", nameZh: "科威特", pinyin: "keweite", callingCode: "+965" },
  { iso2: "KG", nameEn: "Kyrgyzstan", nameZh: "吉尔吉斯斯坦", pinyin: "jierjisisitan", callingCode: "+996" },
  { iso2: "LA", nameEn: "Laos", nameZh: "老挝", pinyin: "laowo", callingCode: "+856" },
  { iso2: "LV", nameEn: "Latvia", nameZh: "拉脱维亚", pinyin: "latuoweiya", callingCode: "+371" },
  { iso2: "LB", nameEn: "Lebanon", nameZh: "黎巴嫩", pinyin: "libanen", callingCode: "+961" },
  { iso2: "LY", nameEn: "Libya", nameZh: "利比亚", pinyin: "libiya", callingCode: "+218" },
  { iso2: "LT", nameEn: "Lithuania", nameZh: "立陶宛", pinyin: "litaowan", callingCode: "+370" },
  { iso2: "LU", nameEn: "Luxembourg", nameZh: "卢森堡", pinyin: "lusenbao", callingCode: "+352" },
  { iso2: "MG", nameEn: "Madagascar", nameZh: "马达加斯加", pinyin: "madajiasijia", callingCode: "+261" },
  { iso2: "MW", nameEn: "Malawi", nameZh: "马拉维", pinyin: "malawei", callingCode: "+265" },
  { iso2: "MY", nameEn: "Malaysia", nameZh: "马来西亚", pinyin: "malaixiya", callingCode: "+60" },
  { iso2: "MV", nameEn: "Maldives", nameZh: "马尔代夫", pinyin: "maerdaifu", callingCode: "+960" },
  { iso2: "MT", nameEn: "Malta", nameZh: "马耳他", pinyin: "maerta", callingCode: "+356" },
  { iso2: "MU", nameEn: "Mauritius", nameZh: "毛里求斯", pinyin: "maoliqiusi", callingCode: "+230" },
  { iso2: "MX", nameEn: "Mexico", nameZh: "墨西哥", pinyin: "moxige", callingCode: "+52" },
  { iso2: "MD", nameEn: "Moldova", nameZh: "摩尔多瓦", pinyin: "moerduowa", callingCode: "+373" },
  { iso2: "MN", nameEn: "Mongolia", nameZh: "蒙古", pinyin: "menggu", callingCode: "+976" },
  { iso2: "ME", nameEn: "Montenegro", nameZh: "黑山", pinyin: "heishan", callingCode: "+382" },
  { iso2: "MA", nameEn: "Morocco", nameZh: "摩洛哥", pinyin: "moluoge", callingCode: "+212" },
  { iso2: "MM", nameEn: "Myanmar", nameZh: "缅甸", pinyin: "miandian", callingCode: "+95" },
  { iso2: "NP", nameEn: "Nepal", nameZh: "尼泊尔", pinyin: "niboer", callingCode: "+977" },
  { iso2: "NL", nameEn: "Netherlands", nameZh: "荷兰", pinyin: "helan", callingCode: "+31" },
  { iso2: "NZ", nameEn: "New Zealand", nameZh: "新西兰", pinyin: "xinxilan", callingCode: "+64" },
  { iso2: "NG", nameEn: "Nigeria", nameZh: "尼日利亚", pinyin: "niriliya", callingCode: "+234" },
  { iso2: "MK", nameEn: "North Macedonia", nameZh: "北马其顿", pinyin: "beimaqidun", callingCode: "+389" },
  { iso2: "NO", nameEn: "Norway", nameZh: "挪威", pinyin: "nuowei", callingCode: "+47" },
  { iso2: "OM", nameEn: "Oman", nameZh: "阿曼", pinyin: "aman", callingCode: "+968" },
  { iso2: "PK", nameEn: "Pakistan", nameZh: "巴基斯坦", pinyin: "bajisitan", callingCode: "+92" },
  { iso2: "PA", nameEn: "Panama", nameZh: "巴拿马", pinyin: "banama", callingCode: "+507" },
  { iso2: "PY", nameEn: "Paraguay", nameZh: "巴拉圭", pinyin: "balagui", callingCode: "+595" },
  { iso2: "PE", nameEn: "Peru", nameZh: "秘鲁", pinyin: "bilu", callingCode: "+51" },
  { iso2: "PH", nameEn: "Philippines", nameZh: "菲律宾", pinyin: "feilvbin", callingCode: "+63" },
  { iso2: "PL", nameEn: "Poland", nameZh: "波兰", pinyin: "bolan", callingCode: "+48" },
  { iso2: "PT", nameEn: "Portugal", nameZh: "葡萄牙", pinyin: "putaoya", callingCode: "+351" },
  { iso2: "QA", nameEn: "Qatar", nameZh: "卡塔尔", pinyin: "kataer", callingCode: "+974" },
  { iso2: "RO", nameEn: "Romania", nameZh: "罗马尼亚", pinyin: "luomaniya", callingCode: "+40" },
  { iso2: "RU", nameEn: "Russia", nameZh: "俄罗斯", pinyin: "eluosi", callingCode: "+7" },
  { iso2: "SA", nameEn: "Saudi Arabia", nameZh: "沙特阿拉伯", pinyin: "shateaolabo", callingCode: "+966" },
  { iso2: "RS", nameEn: "Serbia", nameZh: "塞尔维亚", pinyin: "saierweiya", callingCode: "+381" },
  { iso2: "SG", nameEn: "Singapore", nameZh: "新加坡", pinyin: "xinjiapo", callingCode: "+65" },
  { iso2: "SK", nameEn: "Slovakia", nameZh: "斯洛伐克", pinyin: "siluofake", callingCode: "+421" },
  { iso2: "SI", nameEn: "Slovenia", nameZh: "斯洛文尼亚", pinyin: "siluowenniya", callingCode: "+386" },
  { iso2: "ZA", nameEn: "South Africa", nameZh: "南非", pinyin: "nanfei", callingCode: "+27" },
  { iso2: "KR", nameEn: "South Korea", nameZh: "韩国", pinyin: "hanguo", callingCode: "+82" },
  { iso2: "ES", nameEn: "Spain", nameZh: "西班牙", pinyin: "xibanya", callingCode: "+34" },
  { iso2: "LK", nameEn: "Sri Lanka", nameZh: "斯里兰卡", pinyin: "sililanka", callingCode: "+94" },
  { iso2: "SE", nameEn: "Sweden", nameZh: "瑞典", pinyin: "ruidian", callingCode: "+46" },
  { iso2: "CH", nameEn: "Switzerland", nameZh: "瑞士", pinyin: "ruishi", callingCode: "+41" },
  { iso2: "SY", nameEn: "Syria", nameZh: "叙利亚", pinyin: "xuliya", callingCode: "+963" },
  { iso2: "TZ", nameEn: "Tanzania", nameZh: "坦桑尼亚", pinyin: "tansangniya", callingCode: "+255" },
  { iso2: "TH", nameEn: "Thailand", nameZh: "泰国", pinyin: "taiguo", callingCode: "+66" },
  { iso2: "TN", nameEn: "Tunisia", nameZh: "突尼斯", pinyin: "tunisi", callingCode: "+216" },
  { iso2: "TR", nameEn: "Turkey", nameZh: "土耳其", pinyin: "tuerqi", callingCode: "+90" },
  { iso2: "UG", nameEn: "Uganda", nameZh: "乌干达", pinyin: "wuganda", callingCode: "+256" },
  { iso2: "UA", nameEn: "Ukraine", nameZh: "乌克兰", pinyin: "wukelan", callingCode: "+380" },
  { iso2: "AE", nameEn: "United Arab Emirates", nameZh: "阿联酋", pinyin: "alianqiu", callingCode: "+971" },
  { iso2: "GB", nameEn: "United Kingdom", nameZh: "英国", pinyin: "yingguo", callingCode: "+44" },
  { iso2: "US", nameEn: "United States", nameZh: "美国", pinyin: "meiguo", callingCode: "+1" },
  { iso2: "UY", nameEn: "Uruguay", nameZh: "乌拉圭", pinyin: "wulagui", callingCode: "+598" },
  { iso2: "UZ", nameEn: "Uzbekistan", nameZh: "乌兹别克斯坦", pinyin: "wuzibiekesitan", callingCode: "+998" },
  { iso2: "VE", nameEn: "Venezuela", nameZh: "委内瑞拉", pinyin: "weineiruila", callingCode: "+58" },
  { iso2: "VN", nameEn: "Vietnam", nameZh: "越南", pinyin: "yuenan", callingCode: "+84" },
  { iso2: "YE", nameEn: "Yemen", nameZh: "也门", pinyin: "yemen", callingCode: "+967" },
  { iso2: "ZM", nameEn: "Zambia", nameZh: "赞比亚", pinyin: "zanbiya", callingCode: "+260" },
  { iso2: "ZW", nameEn: "Zimbabwe", nameZh: "津巴布韦", pinyin: "jinbabuwei", callingCode: "+263" }
];

export function getCountryNameByCallingCode(code: string, locale: "zh" | "en" = "zh") {
  const item = countryCallingCodes.find((entry) => entry.callingCode === code);
  if (!item) {
    return locale === "en" ? "China" : "中国";
  }

  return locale === "en" ? item.nameEn : item.nameZh;
}

export function getCountryCallingCodeOptions(locale: "zh" | "en" = "zh") {
  const sorted = [...countryCallingCodes].sort((left, right) => {
    if (locale === "en") {
      return left.nameEn.localeCompare(right.nameEn, "en", { sensitivity: "base" });
    }

    try {
      return left.nameZh.localeCompare(right.nameZh, "zh-Hans-u-co-pinyin");
    } catch {
      return left.pinyin.localeCompare(right.pinyin, "en", { sensitivity: "base" });
    }
  });

  return sorted.map((item) => ({
    ...item,
    label: locale === "en" ? `${item.nameEn} ${item.callingCode}` : `${item.nameZh} ${item.callingCode}`
  }));
}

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
