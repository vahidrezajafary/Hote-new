import type { Lang } from "./i18n";

// Currency catalog managers can price in (toman per 1 unit is stored in rates.fx).
export type Currency = { code: string; fa: string; en: string; country: string };
const C = (code: string, country: string, en: string, fa: string): Currency => ({ code, country, en, fa });
export const CURRENCIES: Currency[] = [
  C("USD","US","US Dollar","دلار آمریکا"), C("SAR","SA","Saudi Riyal","ریال عربستان"), C("EUR","EU","Euro","یورو"), C("GBP","GB","British Pound","پوند انگلیس"),
  C("AED","AE","UAE Dirham","درهم امارات"), C("TRY","TR","Turkish Lira","لیر ترکیه"), C("IQD","IQ","Iraqi Dinar","دینار عراق"), C("KWD","KW","Kuwaiti Dinar","دینار کویت"),
  C("QAR","QA","Qatari Riyal","ریال قطر"), C("BHD","BH","Bahraini Dinar","دینار بحرین"), C("OMR","OM","Omani Rial","ریال عمان"), C("JOD","JO","Jordanian Dinar","دینار اردن"),
  C("LBP","LB","Lebanese Pound","پوند لبنان"), C("SYP","SY","Syrian Pound","پوند سوریه"), C("EGP","EG","Egyptian Pound","پوند مصر"), C("YER","YE","Yemeni Rial","ریال یمن"),
  C("AFN","AF","Afghan Afghani","افغانی"), C("PKR","PK","Pakistani Rupee","روپیه پاکستان"), C("INR","IN","Indian Rupee","روپیه هند"), C("BDT","BD","Bangladeshi Taka","تاکای بنگلادش"),
  C("LKR","LK","Sri Lankan Rupee","روپیه سریلانکا"), C("NPR","NP","Nepalese Rupee","روپیه نپال"), C("AZN","AZ","Azerbaijani Manat","منات آذربایجان"), C("AMD","AM","Armenian Dram","درام ارمنستان"),
  C("GEL","GE","Georgian Lari","لاری گرجستان"), C("TMT","TM","Turkmen Manat","منات ترکمنستان"), C("UZS","UZ","Uzbek Som","سوم ازبکستان"), C("TJS","TJ","Tajik Somoni","سامانی تاجیکستان"),
  C("KZT","KZ","Kazakh Tenge","تنگه قزاقستان"), C("KGS","KG","Kyrgyz Som","سوم قرقیزستان"), C("RUB","RU","Russian Ruble","روبل روسیه"), C("UAH","UA","Ukrainian Hryvnia","گریونای اوکراین"),
  C("BYN","BY","Belarusian Ruble","روبل بلاروس"), C("CNY","CN","Chinese Yuan","یوان چین"), C("HKD","HK","Hong Kong Dollar","دلار هنگ‌کنگ"), C("TWD","TW","Taiwan Dollar","دلار تایوان"),
  C("JPY","JP","Japanese Yen","ین ژاپن"), C("KRW","KR","South Korean Won","وون کرهٔ جنوبی"), C("MNT","MN","Mongolian Tugrik","توگریک مغولستان"), C("IDR","ID","Indonesian Rupiah","روپیه اندونزی"),
  C("MYR","MY","Malaysian Ringgit","رینگیت مالزی"), C("SGD","SG","Singapore Dollar","دلار سنگاپور"), C("THB","TH","Thai Baht","بات تایلند"), C("VND","VN","Vietnamese Dong","دونگ ویتنام"),
  C("PHP","PH","Philippine Peso","پزوی فیلیپین"), C("MMK","MM","Myanmar Kyat","کیات میانمار"), C("KHR","KH","Cambodian Riel","ریل کامبوج"), C("LAK","LA","Lao Kip","کیپ لائوس"),
  C("BND","BN","Brunei Dollar","دلار برونئی"), C("AUD","AU","Australian Dollar","دلار استرالیا"), C("NZD","NZ","New Zealand Dollar","دلار نیوزیلند"), C("CAD","CA","Canadian Dollar","دلار کانادا"),
  C("MXN","MX","Mexican Peso","پزوی مکزیک"), C("BRL","BR","Brazilian Real","رئال برزیل"), C("ARS","AR","Argentine Peso","پزوی آرژانتین"), C("CLP","CL","Chilean Peso","پزوی شیلی"),
  C("COP","CO","Colombian Peso","پزوی کلمبیا"), C("PEN","PE","Peruvian Sol","سول پرو"), C("UYU","UY","Uruguayan Peso","پزوی اروگوئه"), C("VES","VE","Venezuelan Bolívar","بولیوار ونزوئلا"),
  C("BOB","BO","Bolivian Boliviano","بولیویانو بولیوی"), C("PYG","PY","Paraguayan Guaraní","گوارانی پاراگوئه"), C("CRC","CR","Costa Rican Colón","کولون کاستاریکا"), C("DOP","DO","Dominican Peso","پزوی دومینیکن"),
  C("CUP","CU","Cuban Peso","پزوی کوبا"), C("CHF","CH","Swiss Franc","فرانک سوئیس"), C("SEK","SE","Swedish Krona","کرون سوئد"), C("NOK","NO","Norwegian Krone","کرون نروژ"),
  C("DKK","DK","Danish Krone","کرون دانمارک"), C("ISK","IS","Icelandic Króna","کرون ایسلند"), C("PLN","PL","Polish Zloty","زلوتی لهستان"), C("CZK","CZ","Czech Koruna","کرون چک"),
  C("HUF","HU","Hungarian Forint","فورینت مجارستان"), C("RON","RO","Romanian Leu","لئوی رومانی"), C("BGN","BG","Bulgarian Lev","لو بلغارستان"), C("RSD","RS","Serbian Dinar","دینار صربستان"),
  C("MKD","MK","Macedonian Denar","دنار مقدونیه"), C("ALL","AL","Albanian Lek","لک آلبانی"), C("BAM","BA","Bosnia Mark","مارک بوسنی"), C("MDL","MD","Moldovan Leu","لئوی مولداوی"),
  C("ILS","IL","Israeli Shekel","شکل"), C("ZAR","ZA","South African Rand","رند آفریقای جنوبی"), C("NGN","NG","Nigerian Naira","نایرای نیجریه"), C("KES","KE","Kenyan Shilling","شیلینگ کنیا"),
  C("ETB","ET","Ethiopian Birr","بیر اتیوپی"), C("TZS","TZ","Tanzanian Shilling","شیلینگ تانزانیا"), C("UGX","UG","Ugandan Shilling","شیلینگ اوگاندا"), C("GHS","GH","Ghanaian Cedi","سدی غنا"),
  C("MAD","MA","Moroccan Dirham","درهم مراکش"), C("DZD","DZ","Algerian Dinar","دینار الجزایر"), C("TND","TN","Tunisian Dinar","دینار تونس"), C("LYD","LY","Libyan Dinar","دینار لیبی"),
  C("SDG","SD","Sudanese Pound","پوند سودان"), C("XOF","SN","West African CFA","فرانک غرب آفریقا"), C("XAF","CM","Central African CFA","فرانک مرکز آفریقا"), C("AOA","AO","Angolan Kwanza","کوانزای آنگولا"),
];
export const CURRENCY_CODES = new Set(CURRENCIES.map(c => c.code));
/** Default currency for each site language; managers may override per language. */
export const LANG_CURRENCY: Partial<Record<Lang, string>> = { en: "USD", ar: "SAR", tr: "TRY", ru: "RUB", zh: "CNY", de: "EUR", fr: "EUR", es: "EUR", it: "EUR", pt: "EUR", nl: "EUR", ja: "JPY", ko: "KRW", hi: "INR", ur: "PKR", id: "IDR", ms: "MYR", az: "AZN", hy: "AMD" };
