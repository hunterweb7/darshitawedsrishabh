// Build: node build.mjs
// Source of truth is src/template.html (English). This writes the deployable site into dist/:
//   dist/en/index.html  English page
//   dist/ma/index.html  Marathi page (text copied from the printed Marathi card; parents only)
//   dist/index.html     root: sends visitors to /en/ or /ma/ (remembers the toggle choice)
//   dist/404.html       not-found page (its presence also turns off Cloudflare Pages' SPA fallback)
//   dist/_headers       Cloudflare Pages response headers
//   dist/assets/...  copied from the repo
// Every Marathi replacement must match, otherwise the build stops with an error.
//
// Cloudflare Pages settings: Build command `node build.mjs`, Build output directory `dist`.
// Link previews (WhatsApp etc.) need absolute URLs. Set SITE_URL if the address is not the default,
// e.g. a custom domain:  SITE_URL=https://example.com  (Pages > Settings > Variables).
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, existsSync } from "node:fs";

const SITE = (process.env.SITE_URL || "https://darshitawedsrishabh.pages.dev").replace(/\/+$/, "");
const OUT = new URL("./dist/", import.meta.url);
// anchors.json -> CSS custom properties (--ax-<asset>-<key> for scalars, --ax-<asset>-<key>-<i>-x/-y for points); the template holds :root{/*@ANCHORS*/}
const anchorCss = () => {
  const A = JSON.parse(readFileSync(new URL("./assets/flow/anchors.json", import.meta.url), "utf8")), out = [];
  const f = (n) => String(n).replace(/^(-?)0\./, "$1.");
  for (const [a, props] of Object.entries(A)) for (const [k, v] of Object.entries(props)) {
    const base = `--ax-${a}-${k}`;
    if (typeof v === "number") out.push(`${base}:${f(v)}`);
    else if (v.length === 2 && v.every((x) => typeof x === "number")) out.push(`${base}-0-x:${f(v[0])}`, `${base}-0-y:${f(v[1])}`);   // a single point
    else if (v.every(Array.isArray)) v.forEach((p, i) => out.push(`${base}-${i}-x:${f(p[0])}`, `${base}-${i}-y:${f(p[1])}`));   // a list of points
    else v.forEach((x, i) => out.push(`${base}-${i}:${f(x)}`));   // a list of numbers (e.g. a rectangle)
  }
  return out.join(";") + ";";
};
// The cinematic layer (doorway opening, living scenes, parallax, text light) lives in src/cine.css + src/cine.js and is inlined here.
const T0 = readFileSync(new URL("./src/template.html", import.meta.url), "utf8")
  .replace("<!--@CINE_CSS-->", () => "<style id=\"cine-css\">\n" + readFileSync(new URL("./src/cine.css", import.meta.url), "utf8") + "\n</style>")
  .replace("<!--@CINE_JS-->", () => "<script id=\"cine-js\">\n" + readFileSync(new URL("./src/cine.js", import.meta.url), "utf8") + "\n</script>");
if (T0.split("/*@ANCHORS*/").length !== 2) { console.error("template must contain /*@ANCHORS*/ exactly once"); process.exit(1); }
const T = T0.replace("/*@ANCHORS*/", () => anchorCss());
const S = '<svg class="swas" aria-hidden="true"><use href="#swastika"/></svg>';

// Assets live in the site root; pages live one folder down.
const fixPaths = (h) =>
  h.replace(/(src|href)="(assets\/)/g, '$1="../$2')
   .replace(/srcset="([^"]*)"/g, (m, v) => 'srcset="' + v.replace(/(^|,\s*)assets\//g, "$1../assets/") + '"')   // every URL in a srcset, not only the first
   .replace(/url\((assets\/)/g, 'url(../$1')
   .replace(/'(assets\/)/g, "'../$1");

/* ---------- MARATHI TEXT ----------
   Marathi wording is copied from the printed Marathi card (photos in reference/).
   Transcript: .agents/tasks/darshitawedsrishabh-main-2026-12-14/plan.md section 1 (kept out of git).
   Pairs marked [T] are written by the agent (labels, alt texts, button text); the final report lists them.
------------------------------------------------------------------------ */
// GEN-BEGIN (the template is generated against these helpers while it is edited; they stay in sync with src/template.html)
// Sun-dial arm angle for a time (same numbers as CORE.dialAngle in the template): 8:00 -60, 15:30 +25, 17:35 +88, from 18:30 a crescent at +40
const dialAngle = (hm) => {
  const [h, m] = hm.split(":").map(Number), t = h + m / 60;
  if (t >= 18.5) return 40;
  const k = [[6, -90], [8, -60], [15.5, 25], [17 + 35 / 60, 88], [18, 90]];
  if (t <= 6) return -90;
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return Math.round(k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
  return 90;
};
const dialSvg = (hm) => '<svg class="dial" viewBox="0 0 44 24" aria-hidden="true"><path class="arcl" d="M3 22A19 19 0 0 1 41 22M1 22H43"/><g class="arm" data-arrive="' + (+hm.slice(0, 2) + +hm.slice(3) / 60 >= 18.5 ? "fade" : "dial") + '" style="--da:' + dialAngle(hm) + 'deg">' +
  (+hm.slice(0, 2) + +hm.slice(3) / 60 >= 18.5 ? '<path class="moon" d="M20.5 -1.5a4.6 4.6 0 1 0 2 8.6a3.7 3.7 0 0 1-2-8.6Z"/>' : '<circle class="sundot" cx="22" cy="3" r="3.2"/>') + "</g></svg>";
// one event's text field (UX 3.6-3.7), written on one line so the English and Marathi versions are single unique snippets.
// EN passes EN_DATE(...) as `date`; MR passes its printed date line as `date` (a caption) and the Devanagari numeral as `num`.
const ev = (id, ti, sub, day, date, time, vl, venue, extra, dt, stack, num) => {
  const en = typeof date === "object";
  return `<time class="stamp${stack ? " stamp--stack" : ""}" datetime="${dt}"><b class="num"${en ? "" : ' aria-hidden="true"'}>${en ? date.num : num}</b><span class="dm"><i>${day}</i>${en ? " " + date.my : `<span class="cap">${date}</span>`}</span></time>` +
    `<h3 class="ev-t" id="${id}T">${ti}</h3>` + (sub ? `<p class="ev-sub">${sub}</p>` : "") +
    `<p class="ev-time">${dialSvg(dt.slice(11, 16))}<span class="tv">${time}</span></p><p class="ev-vl">${vl}</p><p class="ev-venue">${venue}</p>` + (extra ? `<p class="ev-extra">${extra}</p>` : "");
};
// the month is no longer upper-cased (the `up` flag of the old call sites is kept so every EN argument stays as it was)
const EN_DATE = (d, m, _up) => ({ num: d, my: `${m} 2026` });
const BHOJ = "।।&nbsp;स्वरूचि भोज&nbsp;।। लग्नानंतर लगेच";
const MUHURAT_MR = "मिति मार्गशि&#2352;्ष कृ. ७,";
// The five events: EN and MR arguments are the card text exactly as before (id, title, sub, day, date, time, venue label, venue, extra); the last arguments are the ISO time, the stack flag and the MR numeral.
const EVENTS = {
  mata: {
    en: ["evMata", "Mata Pujan<br>&amp; Mandap Pujan", "", "Sunday", EN_DATE(27, "December", true), "3:30 PM", "Venue", "Our Residence,<br>Behind Shivaji Mahavidyalaya,<br>Ramanagar, Gadchiroli.", "Snehabhoj: from 6 PM onwards", "2026-12-27T15:30+05:30", true],
    mr: ["evMata", "।।&nbsp;मातापुजन/<wbr>मंडपपुजन&nbsp;।।", "", "रविवार", "दि. २७/१२/२०२६ ला", "दुपारी ३.३० वाजता गडचिरोली मुक्कामी", "स्थळ :", "आमचे राहते घरी, शिवाजी महाविद्यालयाच्या मागे,<br>रामनगर, गडचिरोली", "स्नेहभोज : सायंकाळी 6 ते आपल्या आगमनापर्यंत", "2026-12-27T15:30+05:30", true, "२७"],   // "स्थळ :" and the Snehabhoj line: agent's wording where the main card has no label (Snehabhoj is from the separate Mata Pujan card); <wbr> after "/" is markup
  },
  mehndi: {
    en: ["evMehndi", "Mehndi", "Tales Of Joy", "Monday", EN_DATE(28, "December", true), "3:30 PM", "Venue", "Gadchiroli", "", "2026-12-28T15:30+05:30", true],
    mr: ["evMehndi", "।।&nbsp;मेहंदी&nbsp;।।", "", "सोमवार", "दि. २८/१२/२०२६ ला", "दुपारी ३.३० वाजता", "स्थळ :", "गडचिरोली मुक्कामी", "", "2026-12-28T15:30+05:30", true, "२८"],   // "स्थळ :" [T]
  },
  sangeet: {
    en: ["evSangeet", "Sangeet &amp; Sufi night", "A night woven with Raas, Rhythm &amp; Radiance.", "Tuesday", EN_DATE(29, "December", true), "7:00 PM", "Venue", "Chhattarpur Farm, Nagpur", "", "2026-12-29T19:00+05:30", false],
    mr: ["evSangeet", "।।&nbsp;संगित कार्यक्रम&nbsp;।।", "", "मंगळवार", "दि. २९/१२/२०२६ ला", "सायं. ७.०० वाजता.", "स्थळ:", "छत्तरपुर फार्म, नागपूर.", "", "2026-12-29T19:00+05:30", false, "२९"],
  },
  carnival: {
    en: ["evCarnival", "Carnival", "Sunshine, laughter, and the glow of love!", "Wednesday", EN_DATE(30, "December", false), "9:00 AM", "Venue", "Chhattarpur Farm, Nagpur", "", "2026-12-30T09:00+05:30", false],
    mr: ["evCarnival", "।।&nbsp;हळदी (Carniwal) कार्यक्रम&nbsp;।।", "", "बुधवार", "दि. ३०/१२/२०२६ ला", "सकाळी ९.०० वाजता.", "स्थळ:", "छत्तरपुर फार्म, नागपूर.", "", "2026-12-30T09:00+05:30", false, "३०"],
  },
  wedding: {
    en: ["evWedding", "Wedding", "Tying the knot with love and blessings.", "Wednesday", EN_DATE(30, "December", true), "5:35 PM", "Venue", "Chhattarpur Farm,<br>Nagpur–Bhandara–Jabalpur<br>Outer Ring Road,<br>Nagpur, Maharashtra", "Swaruchi Bhoj: right after the wedding", "2026-12-30T17:35+05:30", false],
    mr: ["evWedding", "।।&nbsp;विवाह मुहूर्त&nbsp;।।", MUHURAT_MR, "बुधवार", "दि. ३०/१२/२०२६ ला", "सायं. ५.३५ वा. (गोरज मुहूर्तावर)", "।।&nbsp;विवाह स्थळ&nbsp;।।", "छत्तरपुर फार्म,<br>नागपूर-भंडारा<br>जबलपुर आउटर रिंग रोड,<br>नागपूर.", BHOJ, "2026-12-30T17:35+05:30", false, "३०"],
  },
};
const evPair = (k) => [ev(...EVENTS[k].en), ev(...EVENTS[k].mr)];
// Families: each person is one block; a name breaks only after "&" (EN) / "व" (MR)
const famLine = (l) => { const m = l.match(/^(.*? (?:&amp;|व)) (.+)$/); return '<span class="pr">' + (m ? `<span class="u">${m[1]}</span> <span class="u">${m[2]}</span>` : `<span class="u">${l}</span>`) + "</span>"; };
const fam = (lines) => lines.map(famLine).join("");
const FAM1 = {
  en: ["Smt. Jijabai Shankarrao Pipare", "Mrs. Yogita &amp; Mr. Pramodrav Shankarrao Pipare", "Mrs. Sunanda &amp; Mr. Anilrao Shankarrao Pipare", "Er. Anurag Pramodrav Pipare (M.Tech.)", "And The Entire Pipare family."],
  mr: ["श्रीमती जिजाबाई शंकरराव पिपरे", "सौ. योगिता व श्री. प्रमोदराव शंकरराव पिपरे", "सौ. सुनंदा व श्री. अनिलराव शंकरराव पिपरे", "चि. अनुराग प्रमोदराव पिपरे (M.Tech.)", "आणि समस्त पिपरे परिवार"],
};
const FAM2 = {
  en: ["Mrs. Mirabai &amp; Mr. Dnyaneshwarrao Damduji Gavhale", "Mrs. Shobhatai &amp; Mr. Ashokrao Narayan Khobe", "Smt. Shailatai Shankarrao Kunghadkar", "Chi. Rushikesh, Chi. Lokesh, Chi. Ved&#97;nt", "And the entire family welcomes you."],
  mr: ["सौ. मिराबाई व श्री. ज्ञानेश्वरराव दमडुजी गव्हाळे", "सौ. शोभाताई व श्री. अशोकराव नारायण खोबे", "श्रीमती शैलाताई शंकरराव कुनघाडकर", "चि. ऋषीकेश, चि. लोकेश, चि. वेदां&#2340;", "आणि समस्त आप्त परिवार", "आपले सहर्ष स्वागत करीत आहोत."],
};
// GEN-END

const MR = [
  // document
  ['<html lang="en">', '<html lang="mr">'],
  ['<title>Darshita &amp; Rishabh · Wedding Invitation</title>', '<title>दर्शिता 卐 रिषभ · शुभविवाह</title>'],
  ['content="Wedding Invitation · Darshita &amp; Rishabh · Wednesday, 30 December 2026, 5:35 PM · Chhattarpur Farm, Nagpur"', 'content="शुभविवाह · चि.सौ.कां. दर्शिता 卐 चि. दामोधर उर्फ रिषभ · बुधवार दि. ३०/१२/२०२६ ला सायं. ५.३५ वा. (गोरज मुहूर्तावर) · छत्तरपुर फार्म, नागपूर"'],
  ['<meta property="og:title" content="Darshita &amp; Rishabh · Wedding Invitation">', '<meta property="og:title" content="दर्शिता 卐 रिषभ · शुभविवाह">'],
  ['<meta property="og:description" content="Wednesday, 30 December 2026 · 5:35 PM · Chhattarpur Farm, Nagpur">', '<meta property="og:description" content="बुधवार दि. ३०/१२/२०२६ ला · सायं. ५.३५ वा. (गोरज मुहूर्तावर) · छत्तरपुर फार्म, नागपूर">'],

  // navigation: bar, rail, index sheet
  ['aria-label="Chapters"', 'aria-label="अनुक्रमणिका"', 'all'],   // [T]
  ['<h2>Chapters</h2>', '<h2>अनुक्रमणिका</h2>'],   // [T]
  ['<button type="button" class="close" id="sheetClose">Close</button>', '<button type="button" class="close" id="sheetClose">बंद करा</button>'],   // [T]
  ['<span id="barLabel">Darshita &amp; Rishabh</span>', '<span id="barLabel">दर्शिता · रिषभ</span>'],   // [T] names only
  ['<b class="w">Letter</b>', '<b class="w">निमंत्रण</b>', 'all'],   // [T] (existing word)
  ['<div class="city">Gadchiroli</div>', '<div class="city">गडचिरोली</div>'],
  ['<div class="city">Nagpur</div>', '<div class="city">नागपूर</div>'],
  ['<b>27</b><span>Sun · Mata Pujan</span>', '<b>२७</b><span>रविवार · मातापुजन</span>', 'all'],   // [T] words from the event pairs
  ['<b>28</b><span>Mon · Mehndi</span>', '<b>२८</b><span>सोमवार · मेहंदी</span>', 'all'],   // [T]
  ['<b>29</b><span>Tue · Sangeet</span>', '<b>२९</b><span>मंगळवार · संगित</span>', 'all'],   // [T]
  ['<b>30</b><span>Wed · Carnival · Wedding</span>', '<b>३०</b><span>बुधवार · हळदी · विवाह</span>', 'all'],   // [T]
  ['<b class="w">Venue</b>', '<b class="w">स्थळ</b>', 'all'],   // [T] card label word
  ['<b class="w">RSVP</b>', '<b class="w">संपर्क</b>', 'all'],   // [T] (existing word)
  ['<span class="lb-on">Music on</span><span class="lb-off">Music off</span>', '<span class="lb-on">संगीत सुरू</span><span class="lb-off">संगीत बंद</span>'],   // [T]
  ['data-bar="Darshita &amp; Rishabh"', 'data-bar="दर्शिता · रिषभ"'],   // [T]
  ['data-bar="Letter"', 'data-bar="निमंत्रण"'],   // [T]
  ['data-bar="Countdown"', 'data-bar="मंगलप्रतीक्षा"'],   // [T] (existing pair words)
  ['data-bar="Wedding Events"', 'data-bar="वैवाहिक कार्यक्रम"'],   // [T] (the eventsTitle words without the marks)
  ['data-bar="27 · Mata Pujan"', 'data-bar="२७ · मातापुजन"'],   // [T]
  ['data-bar="28 · Mehndi"', 'data-bar="२८ · मेहंदी"'],   // [T]
  ['data-bar="29 · Sangeet"', 'data-bar="२९ · संगित"'],   // [T]
  ['data-bar="30 · Carnival"', 'data-bar="३० · हळदी"'],   // [T]
  ['data-bar="30 · Wedding"', 'data-bar="३० · विवाह"'],   // [T]
  ['data-bar="Venue"', 'data-bar="स्थळ"'],   // [T]
  ['data-bar="Families"', 'data-bar="कुटुंबीय"'],   // [T] (existing word)
  ['data-bar="RSVP"', 'data-bar="संपर्क"'],   // [T] (existing word)

  // gate
  ['aria-label="Wedding invitation of Darshita and Rishabh. Press Tap to Open."', 'aria-label="दर्शिता व रिषभ यांचे शुभविवाह निमंत्रण. उघडण्यासाठी टॅप करा."'],   // [T]
  ['Opening the invitation…', 'निमंत्रण उघडत आहे…'],   // [T]
  ['<span class="ot">Tap to Open</span>', '<span class="ot">उघडण्यासाठी टॅप करा</span>'],   // [T]
  ['>Skip intro</button>', '>थेट पुढे जा</button>'],   // new EN, [T]

  // hero
  ['aria-label="Darshita and Rishabh">', 'aria-label="चि.सौ.कां. दर्शिता व चि. दामोधर उर्फ रिषभ">', 'all'],   // [T]
  ['<p class="bless">|| Shree Ganeshay Namah ||</p>', '<p class="bless">।।&nbsp;श्री गणेशाय नमः&nbsp;।।</p>'],
  ['<p class="bless2">|| Jai Gurudev ||</p>', '<p class="bless2">।।&nbsp;जय गुरूदेव&nbsp;।।</p>'],
  ['<span class="nm n1" aria-hidden="true">Darshita</span>', '<span class="nm n1" aria-hidden="true">दर्शिता</span>'],
  ['<span class="nm with" aria-hidden="true">&amp;</span>', `<span class="nm with" aria-hidden="true">${S}</span>`],
  ['<span class="nm n2" aria-hidden="true">Rishabh</span>', '<span class="nm n2" aria-hidden="true">रिषभ</span>'],
  ['<p class="hero-sub">Wedding Invitation</p>', '<p class="hero-sub">शुभविवाह</p>'],
  ['<p class="hero-date"><span>Wednesday · 30 December 2026 · 5:35 PM</span><i>During Godhuli Muhurat</i></p>', '<p class="hero-date"><span>बुधवार दि. ३०/१२/२०२६ ला</span><i>सायं. ५.३५ वा. (गोरज मुहूर्तावर)</i></p>'],   // new EN line (the old three-part line is replaced); MR is the card's two lines
  ['aria-label="Scroll to the invitation card"', 'aria-label="निमंत्रण पत्रिकेकडे जा"'],   // [T]
  ['<i>scroll</i>', '<i>खाली जा</i>'],   // new EN, [T]
  ['alt="Illustration of Darshita and Rishabh standing together"', 'alt="दर्शिता व रिषभ यांचे चित्र"'],   // [T]

  // letter
  ['<h2 class="sr" id="inviteH">Invitation</h2>', '<h2 class="sr" id="inviteH">निमंत्रण</h2>'],   // new EN, [T]
  ['<p class="c-bless">|| Shree Ganeshay Namah ||</p>', '<p class="c-bless">।।&nbsp;श्री गणेशाय नमः&nbsp;।।</p>'],
  ['<p class="c-req">With the divine blessings of Lord Ganesha, we cordially invite you to grace the auspicious wedding ceremony of</p>', '<p class="c-req">सस्नेह निमंत्रण</p>'],
  ['<h3 class="c-name">Darshita</h3><p class="p-deg">(M.B.A)</p>', '<h3 class="c-name">चि.सौ.कां. दर्शिता</h3><p class="p-deg">(M.B.A)</p>'],
  ['<p class="p-par">D/O. Yogita &amp; Pramod Pipare</p>', '<p class="p-par">सौ. योगिता व श्री. प्रमोदराव शंकरराव पिपरे यांची कन्या<br>रा. ता.जि. गडचिरोली</p>'],
  ['alt="Illustrated portrait of Darshita"', 'alt="दर्शिता यांचे चित्र"'],   // [T]
  ['<figcaption class="p-label">Bride</figcaption>', '<figcaption class="p-label">।।&nbsp;वधू&nbsp;।।</figcaption>'],
  ['<p class="c-with">WITH</p>', `<p class="c-with">${S}</p>`],
  ['<h3 class="c-name">Rishabh</h3><p class="p-deg">(B.E)</p>', '<h3 class="c-name">चि. दामोधर उर्फ रिषभ</h3><p class="p-deg">(B.E)</p>'],
  ['<p class="p-par">S/o. Vaishali &amp; Padmakar Kohale</p>', '<p class="p-par">सौ.वैशाली व श्री. पद्माकर केशवराव कोहळे यांचे द्वितीय चिरंजीव<br>मु. जुनी म्हाडा कॉलनी, वर्धा, ता.जि. वर्धा.</p>'],
  ['alt="Illustrated portrait of Rishabh"', 'alt="रिषभ यांचे चित्र"'],   // [T]
  ['<figcaption class="p-label">Groom</figcaption>', '<figcaption class="p-label">।।&nbsp;वर&nbsp;।।</figcaption>'],
  ['<p class="poem"></p>', '<p class="poem">वाट नवी स्वप्न नवे, स्वप्नांना साथ प्रेमाची, जिवनाचा वाटेवरती<br>साथ मिळावी सुख दुखा:ची, अखंड राहो जोडी दर्शिता आणि रिषभ<br>ऋणानूबंध यांच्या संसाराची, यासाठी गरज आहे<br>आपल्या आशिर्वादाची, म्हणून लग्न कार्याला यावे<br>ही विनंती ‘पिपरे’ परिवाराची....!</p>'],
  ['<p class="c-bo">With Best Wishes and Blessings</p>', '<p class="c-bo">पिपरे परिवारातर्फे सस्नेह निमंत्रण</p>'],

  // countdown
  ['<h2 class="sr" id="cdH">Countdown</h2>', '<h2 class="sr" id="cdH">मंगलप्रतीक्षा</h2>'],   // [T]
  ['data-today="Today"', 'data-today="आज"'],   // new EN, [T]
  ['Just Married<span class="sun"', 'शुभविवाह संपन्न<span class="sun"'],   // [T]
  ['<p class="cd-u" id="cdU">days until the Godhuli hour</p>', '<p class="cd-u" id="cdU">गोरज मुहूर्तापर्यंत दिवस</p>'],   // new EN, [T]
  ['<span class="cd-lab">Hours</span>', '<span class="cd-lab">तास</span>'],
  ['<span class="cd-lab">Minutes</span>', '<span class="cd-lab">मिनिटे</span>'],
  ['<span class="cd-lab">Seconds</span>', '<span class="cd-lab">सेकंद</span>'],
  ["CD_TPL: '{d} days and {h} hours until the wedding'", "CD_TPL: 'विवाहाला {d} दिवस {h} तास बाकी'"],   // new EN, [T] (hidden sentence, updated once a minute)
  ['<p class="cd-sub">30 December 2026 · 5:35 PM IST</p>', '<p class="cd-sub">बुधवार दि. ३०/१२/२०२६ ला सायं. ५.३५ वा.</p>'],
  ['<p class="cd-muh">Margashi&#114;sha Krishna Paksha Saptami, During Godhuli Muhurat</p>', `<p class="cd-muh">${MUHURAT_MR} (गोरज मुहूर्तावर)</p>`],
  ['<svg aria-hidden="true"><use href="#i-cal"/></svg>Add to Calendar</button>', '<svg aria-hidden="true"><use href="#i-cal"/></svg>कॅलेंडरमध्ये जोडा</button>', 'all'],   // [T]

  // events lead and the five events
  ['<h2 class="ev-h2" id="eventsTitle">Wedding Events</h2>', '<h2 class="ev-h2" id="eventsTitle">।।&nbsp;वैवाहिक कार्यक्रम&nbsp;।।</h2>'],
  ['<a href="#ev-mata"><b>27</b><span>Sunday</span></a>', '<a href="#ev-mata"><b>२७</b><span>रविवार</span></a>'],   // [T] numerals and weekday words from the event pairs
  ['<a href="#ev-mehndi"><b>28</b><span>Monday</span></a>', '<a href="#ev-mehndi"><b>२८</b><span>सोमवार</span></a>'],
  ['<a href="#ev-sangeet"><b>29</b><span>Tuesday</span></a>', '<a href="#ev-sangeet"><b>२९</b><span>मंगळवार</span></a>'],
  ['<a href="#ev-carnival"><b>30</b><span>Wednesday</span></a>', '<a href="#ev-carnival"><b>३०</b><span>बुधवार</span></a>'],
  ['<div class="c1">Gadchiroli</div>', '<div class="c1">गडचिरोली</div>'],
  ['<div class="c2">Nagpur</div>', '<div class="c2">नागपूर</div>'],
  ...["mata", "mehndi", "sangeet", "carnival", "wedding"].map(evPair),
  ['<svg aria-hidden="true"><use href="#i-pin"/></svg>Directions</a>', '<svg aria-hidden="true"><use href="#i-pin"/></svg>मार्ग पहा</a>', 'all'],   // [T]
  ['alt="Illustration of Goddess Durga seated on a tiger"', 'alt="वाघावर विराजमान दुर्गा देवीचे चित्र"'],   // [T]
  ['alt="Illustration of Darshita and Rishabh at the Mehndi"', 'alt="मेहंदी समारंभातील दर्शिता व रिषभ यांचे चित्र"'],   // [T]
  ['alt="Illustration of Darshita and Rishabh at the Sangeet"', 'alt="संगित कार्यक्रमातील दर्शिता व रिषभ यांचे चित्र"'],   // [T]
  ['alt="Illustration of Darshita and Rishabh at the Carnival"', 'alt="हळदी कार्यक्रमातील दर्शिता व रिषभ यांचे चित्र"'],   // [T]
  ['alt="Illustration of Darshita and Rishabh at the Wedding"', 'alt="विवाह समारंभातील दर्शिता व रिषभ यांचे चित्र"'],   // [T]

  // venue (the heading words change to स्थळ only: approval decision 7)
  ['<h2 class="folio" id="venueTitle">Venue Details</h2>', '<h2 class="folio" id="venueTitle">स्थळ</h2>'],   // [T] replaces ।।&nbsp;विवाह स्थळ&nbsp;।।
  ['<figcaption>27 · 28</figcaption>', '<figcaption>२७ · २८</figcaption>'],   // [T] the day numerals in Devanagari digits
  ['<figcaption>29 · 30</figcaption>', '<figcaption>२९ · ३०</figcaption>'],   // [T]
  ['<h3 class="v-place">Gadchiroli</h3>', '<h3 class="v-place">गडचिरोली</h3>'],
  ['<h3 class="v-place">Nagpur</h3>', '<h3 class="v-place">नागपूर</h3>'],
  ['<p class="v-line"><span>Mata Pujan &amp; Mandap Pujan · 27 December</span><span>Our Residence, Behind Shivaji Mahavidyalaya, Ramanagar, Gadchiroli.</span></p>', '<p class="v-line"><span>मातापुजन/मंडपपुजन · दि. २७/१२/२०२६ ला</span><span>आमचे राहते घरी, शिवाजी महाविद्यालयाच्या मागे, रामनगर, गडचिरोली</span></p>'],   // new EN (title · date)
  ['<p class="v-line"><span>Mehndi · 28 December</span><span>Gadchiroli</span></p>', '<p class="v-line"><span>मेहंदी · दि. २८/१२/२०२६ ला</span><span>गडचिरोली मुक्कामी</span></p>'],   // new EN
  ['<p class="v-line"><span>Sangeet &amp; Sufi night · 29 December</span></p>', '<p class="v-line"><span>संगित कार्यक्रम · दि. २९/१२/२०२६ ला</span></p>'],   // new EN
  ['<p class="v-line"><span>Carnival · 30 December</span></p>', '<p class="v-line"><span>हळदी (Carniwal) कार्यक्रम · दि. ३०/१२/२०२६ ला</span></p>'],   // new EN
  ['<p class="v-line"><span>Wedding · 30 December</span></p>', '<p class="v-line"><span>विवाह मुहूर्त · दि. ३०/१२/२०२६ ला</span></p>'],   // new EN
  ['<p class="v-addr">Chhattarpur Farm, Nagpur–Bhandara–Jabalpur Outer Ring Road, Nagpur, Maharashtra</p>', '<p class="v-addr">छत्तरपुर फार्म, नागपूर-भंडारा जबलपुर आउटर रिंग रोड, नागपूर.</p>'],   // new EN (the card's venue lines on one line)
  ['&amp;hl=en&amp;output=embed" title="Google Maps: Chhattarpur Farm, Nagpur"', '&amp;hl=mr&amp;output=embed" title="Google नकाशा: छत्तरपुर फार्म, नागपूर"'],   // [T]
  ['<span class="map-label">Chhattarpur Farm</span><span class="map-addr">Nagpur–Bhandara–Jabalpur Outer Ring Road, Nagpur</span>', '<span class="map-label">छत्तरपुर फार्म,</span><span class="map-addr">नागपूर-भंडारा जबलपुर आउटर रिंग रोड, नागपूर.</span>'],
  ['<svg aria-hidden="true"><use href="#i-pin"/></svg>Open in Google Maps</a>', '<svg aria-hidden="true"><use href="#i-pin"/></svg>Google Maps मध्ये उघडा</a>'],   // [T]

  // families
  ['<h2 class="folio" id="famTitle">With Best Wishes and Blessings</h2>', '<h2 class="folio" id="famTitle">।।&nbsp;आपले कृपाभिलाषी&nbsp;।।</h2>'],
  [`<h3>The Pipare Family</h3><p>${fam(FAM1.en)}</p>`, `<h3>पिपरे परिवार</h3><p>${fam(FAM1.mr)}</p>`],   // heading and the joining "व" are [T]
  [`<h3>Eagerly Awaiting Your Presence</h3><p>${fam(FAM2.en)}</p>`, `<h3>।।&nbsp;स्वागतोत्सुक&nbsp;।।</h3><p>${fam(FAM2.mr)}</p>`],

  // closing
  ['<p class="f-bo">With Best Wishes and Blessings</p>', '<p class="f-bo">पिपरे परिवारातर्फे सस्नेह निमंत्रण</p>'],
  ['<span>Darshita <span class="amp">&amp;</span> Rishabh</span>', `<span>दर्शिता <span class="amp">${S}</span> रिषभ</span>`],
  ['<p class="f-date">Wednesday · 30 December 2026 · 5:35 PM</p>', '<p class="f-date">बुधवार दि. ३०/१२/२०२६ ला · सायं. ५.३५ वा. (गोरज मुहूर्तावर)</p>'],
  ['<p class="f-venue">Chhattarpur Farm<br>Nagpur–Bhandara–Jabalpur Outer Ring Road, Nagpur</p>', '<p class="f-venue">छत्तरपुर फार्म,<br>नागपूर-भंडारा जबलपुर आउटर रिंग रोड, नागपूर.</p>'],
  ['https://wa.me/919158153890?text=Hi%2C%20I%20will%20attend%20the%20wedding%20of%20Darshita%20and%20Rishabh.', 'https://wa.me/919158153890?text=' + encodeURIComponent('नमस्कार, मी दर्शिता व रिषभ यांच्या शुभविवाहाला उपस्थित राहीन.')],   // [T]
  ['<svg aria-hidden="true"><use href="#i-chat"/></svg>RSVP on WhatsApp</a>', '<svg aria-hidden="true"><use href="#i-chat"/></svg>व्हॉट्सॲपवर कळवा</a>'],   // [T]
  ['<p class="f-rsvp">RSVP: 9422153833 (Shri Pramod Shankarrao Pipare)<br>9158153890 (Anurag Pipare)</p>', '<p class="f-rsvp">संपर्क: ९४२२१५३८३३ (श्री. प्रमोद शंकरराव पिपरे)<br>९१५८१५३८९० (अनुराग पिपरे)</p>'],   // "संपर्क:" [T]
  ['data-status="A diya is floating on the pool"', 'data-status="तलावावर दिवा तरंगत आहे"'],   // new EN, [T]
  ['>Float a diya</button>', '>शुभेच्छा दिवा सोडा</button>'],   // new EN, [T]
  ['<p class="f-reg">With Regards: The Pipare Family</p>', '<p class="f-reg">ही विनंती ‘पिपरे’ परिवाराची....!</p>'],

  // designer's credit and music button (agent-written Marathi, same as the first site)
  ['aria-label="Website credit"', 'aria-label="वेबसाइट निर्मिती"'],
  ['<p class="cr-by">Website crafted by <b>Rvic Edits</b></p>', '<p class="cr-by">वेबसाइट निर्मिती : <b>Rvic Edits</b></p>'],
  ['<p class="cr-txt">Planning a celebration of your own? We design elegant, animated invitation websites just like this one. Message us on WhatsApp to get yours.</p>', '<p class="cr-txt">तुमच्या खास कार्यक्रमासाठी असेच सुंदर, ॲनिमेटेड निमंत्रण संकेतस्थळ हवे आहे? आम्हाला व्हॉट्सॲपवर संदेश पाठवा.</p>'],
  ['</svg>Message Rvic Edits on WhatsApp</a>', '</svg>Rvic Edits ला WhatsApp वर संदेश पाठवा</a>'],
  ['<span class="tip" aria-hidden="true">Tap for music</span>', '<span class="tip" aria-hidden="true">संगीतासाठी टॅप करा</span>'],
  ['data-label-on="Mute music" data-label-off="Play music" aria-label="Play music"', 'data-label-on="संगीत बंद करा" data-label-off="संगीत सुरू करा" aria-label="संगीत सुरू करा"'],

  // calendar file
  ["icsEscape('Wedding · Darshita & Rishabh')", "icsEscape('शुभविवाह · दर्शिता व रिषभ')"],   // [T]
  ["icsEscape('Chhattarpur Farm, Nagpur-Bhandara Jabalpur Outer Ring Road, Nagpur')", "icsEscape('छत्तरपुर फार्म, नागपूर-भंडारा जबलपुर आउटर रिंग रोड, नागपूर (Chhattarpur Farm, Nagpur)')"],
  ["const desc = 'Swaruchi Bhoj right after the wedding'", "const desc = 'स्वरूचि भोज लग्नानंतर लगेच'"],
];

function applyAll(html, pairs) {
  const misses = [];
  for (const [from, to, mode] of pairs) {
    const n = html.split(from).length - 1;
    if (n === 0) { misses.push(from.slice(0, 110)); continue; }
    html = mode === "all" ? html.split(from).join(to) : html.replace(from, () => to);
  }
  if (misses.length) {
    console.error("MISSING " + misses.length + " Marathi replacement(s):\n  " + misses.join("\n  "));
    process.exit(1);
  }
  return html;
}

const en = fixPaths(T);
const mr = fixPaths(applyAll(T, MR));

// The English page must still contain every English line exactly as typed.
for (const must of ["Darshita", "Rishabh", "D/O. Yogita &amp; Pramod Pipare", "S/o. Vaishali &amp; Padmakar Kohale", "Chhattarpur Farm", "5:35 PM", "30 December 2026", "919158153890"]) {
  if (!en.includes(must)) { console.error("English check failed:", must); process.exit(1); }
}

/* ---------- link previews, canonical URLs, search engines ----------
   og:url/og:image must be absolute for WhatsApp/Facebook. noindex keeps the invite (names, phone
   number) out of Google; link-preview bots still read the tags. robots.txt is deliberately not used
   to block crawling, because some preview bots obey it and would then show no preview. */
const ALT = `<link rel="alternate" hreflang="en" href="${SITE}/en/">
<link rel="alternate" hreflang="mr" href="${SITE}/ma/">
<link rel="alternate" hreflang="x-default" href="${SITE}/">`;
const OG_IMG = (f) => `<meta property="og:image" content="${SITE}/assets/${f}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;
const meta = (path, locale, img) => `<meta name="robots" content="noindex">
<link rel="canonical" href="${SITE}${path}">
${ALT}
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:locale" content="${locale}">
${OG_IMG(img)}
`;
// Favicons: plum medallion with a gold monogram, made by _tools/favicon.mjs
const ICON = '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">\n<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">\n<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">';
const THEME_TAG = '<meta name="theme-color" content="#FBF7EF">';
const THEME = ICON + "\n" + THEME_TAG;
/* Link-preview text for each link (WhatsApp shows og:title, og:description and the image). */
const OGT = {
  allEn: ["Darshita &amp; Rishabh · Wedding Celebrations · दर्शिता 卐 रिषभ", "27 to 30 December 2026 · Mata Pujan and Mehndi in Gadchiroli. Sangeet &amp; Sufi night, Carnival and the Wedding (Wednesday, 30 December · 5:35 PM) at Chhattarpur Farm, Nagpur"],
  allMr: ["दर्शिता 卐 रिषभ · शुभविवाह · Darshita &amp; Rishabh", "दि. २७ ते ३० डिसेंबर २०२६ · मातापुजन व मेहंदी : गडचिरोली. संगित कार्यक्रम, हळदी व शुभविवाह (बुधवार दि. ३०/१२/२०२६, सायं. ५.३५ वा.) : छत्तरपुर फार्म, नागपूर"],
  wedEn: ["Darshita &amp; Rishabh · Wedding Invitation · दर्शिता 卐 रिषभ", "Mata Pujan: Sunday, 27 December 2026 · 3:30 PM · Gadchiroli. Wedding: Wednesday, 30 December 2026 · 5:35 PM · Chhattarpur Farm, Nagpur"],
  wedMr: ["दर्शिता 卐 रिषभ · शुभविवाह · Darshita &amp; Rishabh", "मातापुजन : रविवार दि. २७/१२/२०२६, दुपारी ३.३० वा. · गडचिरोली. शुभविवाह : बुधवार दि. ३०/१२/२०२६, सायं. ५.३५ वा. (गोरज मुहूर्तावर) · छत्तरपुर फार्म, नागपूर"],
};
const setHead = (h, [t, d]) => {
  const subs = [[/<title>[^<]*<\/title>/, `<title>${t}</title>`], [/<meta name="description" content="[^"]*">/, `<meta name="description" content="${d}">`],
    [/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${t}">`], [/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${d}">`]];
  for (const [re, v] of subs) { if (!re.test(h)) { console.error("head tag missing: " + re); process.exit(1); } h = h.replace(re, () => v); }
  return h;
};
const addMeta = (h, m) => {
  if (h.split(THEME_TAG).length !== 2) { console.error("theme-color meta must appear exactly once"); process.exit(1); }
  return h.replace(THEME_TAG, () => m + THEME);
};

/* ---------- write dist/ ---------- */
rmSync(OUT, { recursive: true, force: true });
mkdirSync(new URL("./en/", OUT), { recursive: true });
mkdirSync(new URL("./ma/", OUT), { recursive: true });
writeFileSync(new URL("./en/index.html", OUT), addMeta(setHead(en, OGT.allEn), meta("/en/", "en_IN", "og-en.jpg")));
writeFileSync(new URL("./ma/index.html", OUT), addMeta(setHead(mr, OGT.allMr), meta("/ma/", "mr_IN", "og-mr.jpg")));

/* ---------- second link: Mata Pujan + Wedding only (/wedding/en/, /wedding/ma/) ----------
   Same pages with the Mehndi, Sangeet and Carnival chapters, their menu entries, date-strip days and venue
   lines taken out. Works on the built English and Marathi HTML through ids and positions, not wording. */
const V = "/wedding";
const vFail = (m) => { console.error("wedding-only link: " + m); process.exit(1); };
function weddingOnly(h) {
  // the 30th: menus pointed at the Carnival chapter (shared with the Wedding); point them at the Wedding and drop "Carnival" from the label
  let n = 0;
  h = h.replace(/(<a\b[^>]*?)data-nav="ev-carnival ev-wedding" href="#ev-carnival"(><b>[^<]*<\/b><span>)([^<]*)(<\/span>)/g, (m, a, b, label, c) => {
    const p = label.split(" · "); if (p.length !== 3) vFail("unexpected 30th label: " + label); n++;
    return `${a}data-nav="ev-wedding" href="#ev-wedding"${b}${p[0]} · ${p[2]}${c}`;
  });
  if (n !== 2) vFail("expected the 30th in the rail and the chapter sheet, found " + n);
  if (h.split('href="#ev-carnival"').length !== 2) vFail("expected one more #ev-carnival link (the date strip)");
  h = h.replace('href="#ev-carnival"', 'href="#ev-wedding"');
  for (const k of ["mehndi", "sangeet", "carnival"]) {
    const a = h.indexOf(`<article class="sc sc-${k}`); if (a < 0) vFail("no " + k + " chapter");
    const e = h.indexOf("</article>", a); h = h.slice(0, a) + h.slice(e + "</article>".length);
    const re = new RegExp(`<a\\b[^>]*href="#ev-${k}"[^>]*>(?:(?!</a>)[\\s\\S])*</a>\\s*`, "g");
    if (k !== "carnival" && (h.match(re) || []).length !== 3) vFail("expected 3 menu links to " + k);
    h = h.replace(re, "");
  }
  // venue cards: Gadchiroli keeps Mata Pujan (drops Mehndi, its 2nd line); Nagpur keeps the Wedding (drops its first two lines)
  const parts = h.split('<div class="stop">'); if (parts.length !== 3) vFail("expected two venue cards");
  const dropLines = (s, idx) => { let i = -1; return s.replace(/<p class="v-line">[\s\S]*?<\/p>\s*/g, (m) => (++i, idx.includes(i) ? "" : m)); };
  parts[1] = dropLines(parts[1], [1]); parts[2] = dropLines(parts[2], [0, 1]);
  h = parts.join('<div class="stop">');
  // the DETAILS comment lists every function; leave it out of this link
  h = h.replace(/<!--[\s\S]*?-->/g, (m) => (/Mehndi|Sangeet|Carnival/i.test(m) ? "" : m));
  // two days in the date strip
  h = h.replace("</head>", '<style id="wedding-only">.strip,.cities{grid-template-columns:repeat(2,minmax(64px,1fr))!important}.cities .c1,.cities .c2{grid-column:auto!important}.stripw{max-width:220px}</style>\n</head>');
  // pages sit one folder deeper
  h = h.split("../assets/").join("../../assets/");
  // nothing of the three left on the page (styles and scripts aside)
  const body = h.replace(/<(style|script)\b[\s\S]*?<\/\1>/g, "");
  for (const bad of ['id="ev-mehndi"', 'id="ev-sangeet"', 'id="ev-carnival"', "#ev-mehndi", "#ev-sangeet", "#ev-carnival", "Mehndi", "Sangeet", "Carnival", "मेहंदी", "संगित", "हळदी"])
    if (body.includes(bad)) vFail("still contains " + bad);
  return h;
}
const vMeta = (path, locale, img) => meta(path, locale, img).replace(ALT, `<link rel="alternate" hreflang="en" href="${SITE}${V}/en/">
<link rel="alternate" hreflang="mr" href="${SITE}${V}/ma/">`);
mkdirSync(new URL("." + V + "/en/", OUT), { recursive: true });
mkdirSync(new URL("." + V + "/ma/", OUT), { recursive: true });
writeFileSync(new URL("." + V + "/en/index.html", OUT), addMeta(setHead(weddingOnly(en), OGT.wedEn), vMeta(V + "/en/", "en_IN", "og-wedding-en.jpg")));
writeFileSync(new URL("." + V + "/ma/index.html", OUT), addMeta(setHead(weddingOnly(mr), OGT.wedMr), vMeta(V + "/ma/", "mr_IN", "og-wedding-mr.jpg")));
// icons live at the site root (assets/icons/* is copied there) so /favicon.ico also answers crawlers and WhatsApp
for (const f of readdirSync(new URL("./assets/icons/", import.meta.url))) cpSync(new URL("./assets/icons/" + f, import.meta.url), new URL("./" + f, OUT));
writeFileSync(new URL("./site.webmanifest", OUT), JSON.stringify({ name: "Darshita & Rishabh", short_name: "D & R", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }], theme_color: "#6A1A39", background_color: "#FBF7EF", display: "browser" }));

// Site files: only what the pages use (web images, previews, photos). Masters/raw/ref stay out.
mkdirSync(new URL("./assets/flow/", OUT), { recursive: true });
const FLOW = new URL("./assets/flow/", import.meta.url);
for (const f of existsSync(FLOW) ? readdirSync(FLOW) : []) {
  if (f.endsWith(".webp") || f.endsWith(".avif")) cpSync(new URL(f, FLOW), new URL("./assets/flow/" + f, OUT));
}
mkdirSync(new URL("./assets/audio/", OUT), { recursive: true });
// the file named in both <audio> tags of the template (the video's own track)
for (const f of ["song.mp3"]) {
  const src = new URL("./assets/audio/" + f, import.meta.url);
  if (existsSync(src)) cpSync(src, new URL("./assets/audio/" + f, OUT)); else console.warn("WARNING: assets/audio/" + f + " missing");
}
// Link previews are made from the built site by _tools/og.mjs, so on the very first build they don't exist yet.
for (const f of ["og-en.jpg", "og-mr.jpg", "og-wedding-en.jpg", "og-wedding-mr.jpg"]) {
  const src = new URL("./assets/" + f, import.meta.url);
  if (existsSync(src)) cpSync(src, new URL("./assets/" + f, OUT)); else console.warn("WARNING: assets/" + f + " missing: run _tools/og.mjs, then build again");
}

const ROOT_TITLE = "Darshita &amp; Rishabh · Wedding Invitation · दर्शिता 卐 रिषभ";
const ROOT_DESC = "Wednesday, 30 December 2026 · 5:35 PM · Chhattarpur Farm, Nagpur";
const PLAIN_CSS = "body{margin:0;min-height:100vh;display:grid;place-items:center;text-align:center;background:#5A1F2B;color:#F3EBDD;font-family:Georgia,serif}a{display:inline-block;color:#EADBB8;font-size:20px;margin:0 8px;padding:12px 16px;min-height:44px;box-sizing:border-box}p{font-size:18px}";

// Root page: remembers the last language chosen with the toggle, else browser language, else English.
// Hosted: absolute /en/ and /ma/. Opened from disk (file://): relative en/index.html.
writeFileSync(new URL("./index.html", OUT), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${OGT.allEn[0]}</title>
<meta name="description" content="${OGT.allEn[1]}">
<meta property="og:title" content="${OGT.allEn[0]}">
<meta property="og:description" content="${OGT.allEn[1]}">
${meta("/", "en_IN", "og-en.jpg")}${THEME}
<script>
  (function () {
    var l = null;
    try { l = localStorage.getItem('dr-lang'); } catch (e) {}
    if (!l) l = /^mr\\b/i.test(navigator.language || '') ? 'mr' : 'en';
    var d = l === 'mr' ? 'ma' : 'en';
    location.replace(location.protocol === 'file:' ? d + '/index.html' : '/' + d + '/');
  })();
</script>
<style>${PLAIN_CSS}</style>
</head>
<body><p><a href="/en/">English</a> <a href="/ma/" lang="mr">मराठी</a></p></body>
</html>
`);

// /wedding/: the same language choice, into the Mata Pujan + Wedding link
writeFileSync(new URL("." + V + "/index.html", OUT), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${OGT.wedEn[0]}</title>
<meta name="description" content="${OGT.wedEn[1]}">
<meta property="og:title" content="${OGT.wedEn[0]}">
<meta property="og:description" content="${OGT.wedEn[1]}">
${vMeta(V + "/", "en_IN", "og-wedding-en.jpg")}${THEME}
<script>
  (function () {
    var l = null;
    try { l = localStorage.getItem('dr-lang'); } catch (e) {}
    if (!l) l = /^mr\\b/i.test(navigator.language || '') ? 'mr' : 'en';
    var d = l === 'mr' ? 'ma' : 'en';
    location.replace(location.protocol === 'file:' ? d + '/index.html' : '${V}/' + d + '/');
  })();
</script>
<style>${PLAIN_CSS}</style>
</head>
<body><p><a href="${V}/en/">English</a> <a href="${V}/ma/" lang="mr">मराठी</a></p></body>
</html>
`);

// 404 page (also stops Pages from serving the root page for every unknown path).
writeFileSync(new URL("./404.html", OUT), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found · Darshita &amp; Rishabh</title>
<meta name="robots" content="noindex">
${THEME}
<style>${PLAIN_CSS}</style>
</head>
<body><div><p>This page does not exist. · हे पान उपलब्ध नाही.</p><p><a href="/en/">Open the invitation</a> <a href="/ma/" lang="mr">निमंत्रण उघडा</a></p></div></body>
</html>
`);

// Cloudflare Pages headers. Pages already sends nosniff and a referrer policy.
// No custom caching: Pages' defaults (ETag revalidation, CDN cache until next deploy) are what Cloudflare recommends.
writeFileSync(new URL("./_headers", OUT), `/*
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  X-Robots-Tag: noindex
`);

console.log("built dist/ for " + SITE + "  (en " + en.length + " chars, ma " + mr.length + " chars)");
