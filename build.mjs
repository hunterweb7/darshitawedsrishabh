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
const T = readFileSync(new URL("./src/template.html", import.meta.url), "utf8");
const S = '<svg class="swas" aria-hidden="true"><use href="#swastika"/></svg>';

// Assets live in the site root; pages live one folder down.
const fixPaths = (h) =>
  h.replace(/(src|href|srcset)="(assets\/)/g, '$1="../$2')
   .replace(/url\((assets\/)/g, 'url(../$1')
   .replace(/'(assets\/)/g, "'../$1");

/* ---------- MARATHI TEXT ----------
   Marathi wording is copied from the printed Marathi card (photos in reference/).
   Transcript: .agents/tasks/darshitawedsrishabh-main-2026-12-14/plan.md section 1 (kept out of git).
   Pairs marked [T] are written by the agent (labels, alt texts, button text); the final report lists them.
------------------------------------------------------------------------ */
// one event scene's text block, written on one line so the English and Marathi versions are single unique snippets
const ev = (id, ti, sub, day, date, time, vl, venue, extra) => `<h3 class="ev-t" id="${id}T">${ti}</h3>` + (sub ? `<p class="ev-sub">${sub}</p>` : "") + `<p class="ev-day">${day}</p><p class="ev-date">${date}</p><p class="ev-time">${time}</p><p class="ev-vl">${vl}</p><p class="ev-venue">${venue}</p>` + (extra ? `<p class="ev-extra">${extra}</p>` : "");
const EN_DATE = (d, m, up) => `<b>${d}</b> ${up ? m.toUpperCase() : m}<span>2026</span>`;
const BHOJ = "।।&nbsp;स्वरूचि भोज&nbsp;।। लग्नानंतर लगेच";
const MUHURAT_MR = "मिति मार्गशि&#2352;्ष कृ. ७,";
const MR = [
  // document
  ['<html lang="en">', '<html lang="mr">'],
  ['<title>Darshita &amp; Rishabh · Wedding Invitation</title>', '<title>दर्शिता 卐 रिषभ · शुभविवाह</title>'],
  ['content="Wedding Invitation · Darshita &amp; Rishabh · Wednesday, 30 December 2026, 5:35 PM · Chhattarpur Farm, Nagpur"', 'content="शुभविवाह · चि.सौ.कां. दर्शिता 卐 चि. दामोधर उर्फ रिषभ · बुधवार दि. ३०/१२/२०२६ ला सायं. ५.३५ वा. (गोरज मुहूर्तावर) · छत्तरपुर फार्म, नागपूर"'],
  ['<meta property="og:title" content="Darshita &amp; Rishabh · Wedding Invitation">', '<meta property="og:title" content="दर्शिता 卐 रिषभ · शुभविवाह">'],
  ['<meta property="og:description" content="Wednesday, 30 December 2026 · 5:35 PM · Chhattarpur Farm, Nagpur">', '<meta property="og:description" content="बुधवार दि. ३०/१२/२०२६ ला · सायं. ५.३५ वा. (गोरज मुहूर्तावर) · छत्तरपुर फार्म, नागपूर">'],

  // gate
  ['aria-label="Wedding invitation of Darshita and Rishabh. Press Tap to Open."', 'aria-label="दर्शिता व रिषभ यांचे शुभविवाह निमंत्रण. उघडण्यासाठी टॅप करा."'],   // [T]
  [`<div class="plaque-text"><span class="en">Darshita${S}Rishabh</span></div>`, `<div class="plaque-text"><span class="mr">दर्शिता${S}दामोधर उर्फ रिषभ</span></div>`],
  ['Opening the invitation…', 'निमंत्रण उघडत आहे…'],   // [T]
  ['<button class="btn" id="openBtn" type="button">Tap to Open</button>', '<button class="btn" id="openBtn" type="button">उघडण्यासाठी टॅप करा</button>'],   // [T]

  // hero
  ['aria-label="Darshita and Rishabh">', 'aria-label="चि.सौ.कां. दर्शिता व चि. दामोधर उर्फ रिषभ">', 'all'],   // [T]
  ['<p class="bless" data-h style="--d:.2s">|| Shree Ganeshay Namah ||</p>', '<p class="bless" data-h style="--d:.2s">।।&nbsp;श्री गणेशाय नमः&nbsp;।।</p>'],
  ['<p class="bless2" data-h style="--d:.35s">|| Jai Gurudev ||</p>', '<p class="bless2" data-h style="--d:.35s">।।&nbsp;जय गुरूदेव&nbsp;।।</p>'],
  ['<span class="nm n1" aria-hidden="true">Darshita</span>', '<span class="nm n1" aria-hidden="true">दर्शिता</span>'],
  ['<span class="nm with" aria-hidden="true">&amp;</span>', `<span class="nm with" aria-hidden="true">${S}</span>`],
  ['<span class="nm n2" aria-hidden="true">Rishabh</span>', '<span class="nm n2" aria-hidden="true">रिषभ</span>'],
  ['<p class="hero-sub" data-h style="--d:2.3s">Wedding Invitation</p>', '<p class="hero-sub" data-h style="--d:2.3s">शुभविवाह</p>'],
  ['<p class="hero-date" data-h style="--d:2.5s"><span>Wednesday</span><i aria-hidden="true"></i><span>30 December 2026</span><i aria-hidden="true"></i><span>5:35 PM</span></p>', '<p class="hero-date" data-h style="--d:2.5s"><span>बुधवार दि. ३०/१२/२०२६ ला</span><i aria-hidden="true"></i><span>सायं. ५.३५ वा. (गोरज मुहूर्तावर)</span></p>'],
  ['<svg aria-hidden="true"><use href="#i-cal"/></svg>Save the Date</a>', '<svg aria-hidden="true"><use href="#i-cal"/></svg>दिनांक लक्षात ठेवा</a>'],   // [T]
  ['aria-label="Scroll to the invitation card"', 'aria-label="निमंत्रण पत्रिकेकडे जा"'],   // [T]
  ['alt="Illustration of a flower swing with Darshita and Rishabh seen from behind and a peacock beside them"', 'alt="फुलांच्या झोपाळ्यावर बसलेले दर्शिता व रिषभ आणि शेजारी मोर यांचे चित्र"'],   // [T]

  // invitation card
  ['<p class="eyebrow" data-reveal="fade">The Invitation</p>', '<p class="eyebrow" data-reveal="fade">निमंत्रण</p>'],   // [T]
  ['<span>Wedding Ceremony</span></span></h2>', '<span>शुभविवाह</span></span></h2>'],
  ['<p class="sub" data-reveal="up" style="--d:.3s">Wednesday · 30 December 2026</p>', '<p class="sub" data-reveal="up" style="--d:.3s">बुधवार दि. ३०/१२/२०२६ ला</p>'],
  ['<span class="arch-names">Darshita<br>Rishabh</span>', '<span class="arch-names">दर्शिता<br>रिषभ</span>'],
  ['<p class="c-bless">|| Shree Ganeshay Namah ||</p>', '<p class="c-bless">।।&nbsp;श्री गणेशाय नमः&nbsp;।।</p>'],
  ['<p class="c-req">With the divine blessings of Lord Ganesha, we cordially invite you to grace the auspicious wedding ceremony of</p>', '<p class="c-req">सस्नेह निमंत्रण</p>'],
  ['<p class="c-name">Darshita</p>', '<p class="c-name">चि.सौ.कां. दर्शिता (M.B.A)</p>'],
  ['<p class="c-par">D/O. Yogita &amp; Pramod Pipare</p>', '<p class="c-par">सौ. योगिता व श्री. प्रमोदराव शंकरराव पिपरे यांची कन्या</p>'],
  ['<p class="c-with">WITH</p>', `<p class="c-with">${S}</p>`],
  ['<p class="c-name">Rishabh</p>', '<p class="c-name">चि. दामोधर उर्फ रिषभ (B.E)</p>'],
  ['<p class="c-par">S/o. Vaishali &amp; Padmakar Kohale</p>', '<p class="c-par">सौ.वैशाली व श्री. पद्माकर केशवराव कोहळे यांचे द्वितीय चिरंजीव</p>'],
  ['<p class="c-bo">With Best Wishes and Blessings</p>', '<p class="c-bo">पिपरे परिवारातर्फे सस्नेह निमंत्रण</p>'],
  ['<p class="b-title">Wedding Muhurat</p>', '<p class="b-title">।।&nbsp;विवाह मुहूर्त&nbsp;।।</p>'],
  ['<span class="b-side">Wednesday</span>', '<span class="b-side">बुधवार</span>'],
  ['<span class="b-main"><span>December</span><b>30</b><span>2026</span></span>', '<span class="b-main"><span>डिसेंबर</span><b>३०</b><span>२०२६</span></span>'],
  ['<span class="b-side">5:35 PM</span>', '<span class="b-side">सायं. ५.३५ वा.</span>'],
  ['<p class="b-vl">Venue</p>', '<p class="b-vl">।।&nbsp;विवाह स्थळ&nbsp;।।</p>'],
  ['<p class="b-venue">Chhattarpur Farm</p>', '<p class="b-venue">छत्तरपुर फार्म,</p>'],
  ['<p class="b-addr">Nagpur–Bhandara–Jabalpur Outer Ring Road, Nagpur, Maharashtra</p>', '<p class="b-addr">नागपूर-भंडारा जबलपुर आउटर रिंग रोड, नागपूर.</p>'],
  ['<p class="b-rl">Margashi&#114;sha Krishna Paksha Saptami, During Godhuli Muhurat</p>', `<p class="b-rl">${MUHURAT_MR} (गोरज मुहूर्तावर)</p>`],
  ['<p class="b-reg">Swaruchi Bhoj: right after the wedding</p>', `<p class="b-reg">${BHOJ}</p>`],
  ['<span id="turnTxt">Tap to turn</span>', '<span id="turnTxt">पत्रिका उलटा</span>'],   // [T]

  // couple
  ['<p class="eyebrow" data-reveal="fade">The Couple</p>', '<p class="eyebrow" data-reveal="fade">वधू-वर</p>'],   // [T]
  ['<span>Bride &amp; Groom</span></span></h2>', '<span>।।&nbsp;वधू&nbsp;।। ।।&nbsp;वर&nbsp;।।</span></span></h2>'],
  ['<p class="sub" data-reveal="up" style="--d:.3s">Darshita &amp; Rishabh</p>', `<p class="sub" data-reveal="up" style="--d:.3s">दर्शिता${S}रिषभ</p>`],
  ['alt="Illustrated portrait of Darshita"', 'alt="दर्शिता यांचे चित्र"'],   // [T]
  ['alt="Illustrated portrait of Rishabh"', 'alt="रिषभ यांचे चित्र"'],   // [T]
  ['<p class="eyebrow p-label">Bride</p>', '<p class="eyebrow p-label">।।&nbsp;वधू&nbsp;।।</p>'],
  ['<h3 class="p-name">Darshita</h3>', '<h3 class="p-name">चि.सौ.कां. दर्शिता</h3>'],
  ['<p class="p-par">D/O. Yogita &amp; Pramod Pipare</p>', '<p class="p-par">सौ. योगिता व श्री. प्रमोदराव शंकरराव पिपरे यांची कन्या<br>रा. ता.जि. गडचिरोली</p>'],
  ['<p class="eyebrow p-label">Groom</p>', '<p class="eyebrow p-label">।।&nbsp;वर&nbsp;।।</p>'],
  ['<h3 class="p-name">Rishabh</h3>', '<h3 class="p-name">चि. दामोधर उर्फ रिषभ</h3>'],
  ['<p class="p-par">S/o. Vaishali &amp; Padmakar Kohale</p>', '<p class="p-par">सौ.वैशाली व श्री. पद्माकर केशवराव कोहळे यांचे द्वितीय चिरंजीव<br>मु. जुनी म्हाडा कॉलनी, वर्धा, ता.जि. वर्धा.</p>'],
  ['<p class="poem" data-reveal="up"></p>', '<p class="poem" data-reveal="up">वाट नवी स्वप्न नवे, स्वप्नांना साथ प्रेमाची, जिवनाचा वाटेवरती<br>साथ मिळावी सुख दुखा:ची, अखंड राहो जोडी दर्शिता आणि रिषभ<br>ऋणानूबंध यांच्या संसाराची, यासाठी गरज आहे<br>आपल्या आशिर्वादाची, म्हणून लग्न कार्याला यावे<br>ही विनंती ‘पिपरे’ परिवाराची....!</p>'],

  // marquee
  ["html += '<span class=\"mq-item\">Shubh Vivah<img", "html += '<span class=\"mq-item\">शुभविवाह<img"],

  // countdown
  ['<p class="eyebrow" data-reveal="fade">Save the Date</p>', '<p class="eyebrow" data-reveal="fade">विवाह मुहूर्त</p>'],   // [T]
  ['<span>Counting Down</span></span></h2>', '<span>उलटी गणती</span></span></h2>'],   // [T]
  ['<span class="cd-lab">Days</span>', '<span class="cd-lab">दिवस</span>'],
  ['<span class="cd-lab">Hours</span>', '<span class="cd-lab">तास</span>'],
  ['<span class="cd-lab">Minutes</span>', '<span class="cd-lab">मिनिटे</span>'],
  ['<span class="cd-lab">Seconds</span>', '<span class="cd-lab">सेकंद</span>'],
  ['<p class="cd-done" id="cdDone" hidden>Just Married</p>', '<p class="cd-done" id="cdDone" hidden>शुभविवाह संपन्न</p>'],   // [T]
  ['<p class="cd-sub" data-reveal="up" style="--d:.4s">30 December 2026 · 5:35 PM IST</p>', '<p class="cd-sub" data-reveal="up" style="--d:.4s">बुधवार दि. ३०/१२/२०२६ ला सायं. ५.३५ वा.</p>'],

  // venue
  ['<p class="eyebrow" data-reveal="fade">Where to Find Us</p>', '<p class="eyebrow" data-reveal="fade">पत्ता</p>'],   // [T]
  ['<span>Venue Details</span></span></h2>', '<span>।।&nbsp;विवाह स्थळ&nbsp;।।</span></span></h2>'],
  ['<p class="sub" data-reveal="up" style="--d:.3s">Chhattarpur Farm, Nagpur</p>', '<p class="sub" data-reveal="up" style="--d:.3s">छत्तरपुर फार्म, नागपूर.</p>'],
  ['<p class="v-lab">Date</p><p class="v-val">30 December 2026</p><p class="v-small">Wednesday</p>', '<p class="v-lab">दिनांक</p><p class="v-val">दि. ३०/१२/२०२६</p><p class="v-small">बुधवार</p>'],   // label [T]
  ['<p class="v-lab">Time</p><p class="v-val">5:35 PM</p><p class="v-small">IST</p>', '<p class="v-lab">वेळ</p><p class="v-val">सायं. ५.३५ वा.</p><p class="v-small">(गोरज मुहूर्तावर)</p>'],
  ['<p class="v-lab">Venue</p><p class="v-val">Chhattarpur Farm</p><p class="v-small">Nagpur–Bhandara–Jabalpur Outer Ring Road, Nagpur</p>', '<p class="v-lab">विवाह स्थळ</p><p class="v-val">छत्तरपुर फार्म,</p><p class="v-small">नागपूर-भंडारा जबलपुर आउटर रिंग रोड, नागपूर.</p>'],
  ['<svg aria-hidden="true"><use href="#i-cal"/></svg>Add to Calendar</button>', '<svg aria-hidden="true"><use href="#i-cal"/></svg>कॅलेंडरमध्ये जोडा</button>'],   // [T]
  ['<svg aria-hidden="true"><use href="#i-pin"/></svg>Get Directions</a>', '<svg aria-hidden="true"><use href="#i-pin"/></svg>मार्ग पहा</a>'],   // [T]
  ['<h4>Wedding Muhurat</h4><p>Margashi&#114;sha Krishna Paksha<br>Saptami, During Godhuli Muhurat<br>Wednesday, 30 December 2026<br>5:35 PM</p>', `<h4>।।&nbsp;विवाह मुहूर्त&nbsp;।।</h4><p>${MUHURAT_MR}<br>बुधवार दि. ३०/१२/२०२६ ला<br>सायं. ५.३५ वा. (गोरज मुहूर्तावर)</p>`],
  ['<h4>Wedding Venue</h4><p>Chhattarpur Farm,<br>Nagpur–Bhandara–Jabalpur<br>Outer Ring Road, Nagpur<br>Swaruchi Bhoj right after the wedding</p>', '<h4>।।&nbsp;विवाह स्थळ&nbsp;।।</h4><p>छत्तरपुर फार्म,<br>नागपूर-भंडारा<br>जबलपुर आउटर रिंग रोड,<br>नागपूर.<br>स्वरूचि भोज लग्नानंतर लगेच</p>'],
  ['&amp;hl=en&amp;output=embed" title="Google Maps: Chhattarpur Farm, Nagpur"', '&amp;hl=mr&amp;output=embed" title="Google नकाशा: छत्तरपुर फार्म, नागपूर"'],   // [T]
  ['<span class="map-label">Chhattarpur Farm</span><span class="map-addr">Nagpur–Bhandara–Jabalpur Outer Ring Road, Nagpur</span>', '<span class="map-label">छत्तरपुर फार्म,</span><span class="map-addr">नागपूर-भंडारा जबलपुर आउटर रिंग रोड, नागपूर.</span>'],
  ['<svg aria-hidden="true"><use href="#i-pin"/></svg>Open in Google Maps</a>', '<svg aria-hidden="true"><use href="#i-pin"/></svg>Google Maps मध्ये उघडा</a>'],   // [T]

  // events
  ['<p class="eyebrow" data-reveal="fade">Programme</p>', '<p class="eyebrow" data-reveal="fade">कार्यक्रम</p>'],   // [T]
  ['<span>Wedding Events</span></span></h2>', '<span>।।&nbsp;वैवाहिक कार्यक्रम&nbsp;।।</span></span></h2>'],
  [ev("evMata", "Mata Pujan<br>&amp; Mandap Pujan", "", "Sunday", EN_DATE(27, "December", true), "3:30 PM", "Venue", "Our Residence,<br>Behind Shivaji Mahavidyalaya,<br>Ramanagar, Gadchiroli.", "Snehabhoj: from 6 PM onwards"),
   ev("evMata", "।।&nbsp;मातापुजन/मंडपपुजन&nbsp;।।", "", "रविवार", "दि. २७/१२/२०२६ ला", "दुपारी ३.३० वाजता गडचिरोली मुक्कामी", "स्थळ :", "आमचे राहते घरी, शिवाजी महाविद्यालयाच्या मागे,<br>रामनगर, गडचिरोली", "स्नेहभोज : सायंकाळी 6 ते आपल्या आगमनापर्यंत")],   // "स्थळ :" and the English-side Snehabhoj line are the agent's wording where the main card has no label; the Snehabhoj Marathi is from the separate Mata Pujan card
  [ev("evMehndi", "Mehndi", "Tales Of Joy", "Monday", EN_DATE(28, "December", true), "3:30 PM", "Venue", "Gadchiroli", ""),
   ev("evMehndi", "।।&nbsp;मेहंदी&nbsp;।।", "", "सोमवार", "दि. २८/१२/२०२६ ला", "दुपारी ३.३० वाजता", "स्थळ :", "गडचिरोली मुक्कामी", "")],   // "स्थळ :" [T]
  [ev("evSangeet", "Sangeet &amp; Sufi night", "A night woven with Raas, Rhythm &amp; Radiance.", "Tuesday", EN_DATE(29, "December", true), "7:00 PM", "Venue", "Chhattarpur Farm, Nagpur", ""),
   ev("evSangeet", "।।&nbsp;संगित कार्यक्रम&nbsp;।।", "", "मंगळवार", "दि. २९/१२/२०२६ ला", "सायं. ७.०० वाजता.", "स्थळ:", "छत्तरपुर फार्म, नागपूर.", "")],
  [ev("evCarnival", "Carnival", "Sunshine, laughter, and the glow of love!", "Wednesday", EN_DATE(30, "December", false), "8:00 AM", "Venue", "Chhattarpur Farm, Nagpur", ""),
   ev("evCarnival", "।।&nbsp;हळदी (Carniwal) कार्यक्रम&nbsp;।।", "", "बुधवार", "दि. ३०/१२/२०२६ ला", "सकाळी ८.०० वाजता.", "स्थळ:", "छत्तरपुर फार्म, नागपूर.", "")],
  [ev("evWedding", "Wedding", "Tying the knot with love and blessings.", "Wednesday", EN_DATE(30, "December", true), "5:35 PM", "Venue", "Chhattarpur Farm,<br>Nagpur–Bhandara–Jabalpur<br>Outer Ring Road,<br>Nagpur, Maharashtra", "Swaruchi Bhoj: right after the wedding"),
   ev("evWedding", "।।&nbsp;विवाह मुहूर्त&nbsp;।।", MUHURAT_MR, "बुधवार", "दि. ३०/१२/२०२६ ला", "सायं. ५.३५ वा. (गोरज मुहूर्तावर)", "।।&nbsp;विवाह स्थळ&nbsp;।।", "छत्तरपुर फार्म,<br>नागपूर-भंडारा<br>जबलपुर आउटर रिंग रोड,<br>नागपूर.", BHOJ)],
  ['<svg aria-hidden="true"><use href="#i-pin"/></svg>Directions</a>', '<svg aria-hidden="true"><use href="#i-pin"/></svg>मार्ग पहा</a>', 'all'],   // [T]
  ['alt="Illustration of Goddess Durga seated on a tiger"', 'alt="वाघावर विराजमान दुर्गा देवीचे चित्र"'],   // [T]
  ['alt="Illustration of Darshita and Rishabh at the Mehndi"', 'alt="मेहंदी समारंभातील दर्शिता व रिषभ यांचे चित्र"'],   // [T]
  ['alt="Illustration of Darshita and Rishabh at the Sangeet"', 'alt="संगित कार्यक्रमातील दर्शिता व रिषभ यांचे चित्र"'],   // [T]
  ['alt="Illustration of Darshita and Rishabh at the Carnival"', 'alt="हळदी कार्यक्रमातील दर्शिता व रिषभ यांचे चित्र"'],   // [T]
  ['alt="Illustration of Darshita and Rishabh at the Wedding"', 'alt="विवाह समारंभातील दर्शिता व रिषभ यांचे चित्र"'],   // [T]

  // families
  ['<p class="eyebrow">Families</p>', '<p class="eyebrow">कुटुंबीय</p>'],   // [T]
  ['<h2 class="title" id="famTitle">With Best Wishes and Blessings</h2>', '<h2 class="title" id="famTitle">।।&nbsp;आपले कृपाभिलाषी&nbsp;।।</h2>'],
  ['<p class="fam-muh">Wedding Muhurat:<br>Margashi&#114;sha Krishna Paksha<br>Saptami, During Godhuli Muhurat</p>', `<p class="fam-muh">।।&nbsp;विवाह मुहूर्त&nbsp;।।<br>${MUHURAT_MR}<br>सायं. ५.३५ वा. (गोरज मुहूर्तावर)</p>`],
  ['<h3>The Pipare Family</h3><p>Smt. Jijabai Shankarrao Pipare<br>Mrs. Yogita &amp; Mr. Pramodrav Shankarrao Pipare<br>Mrs. Sunanda &amp; Mr. Anilrao Shankarrao Pipare<br>Er. Anurag Pramodrav Pipare (M.Tech.)<br>And The Entire Pipare family.</p>', '<h3>पिपरे परिवार</h3><p>श्रीमती जिजाबाई शंकरराव पिपरे<br>सौ. योगिता व श्री. प्रमोदराव शंकरराव पिपरे<br>सौ. सुनंदा व श्री. अनिलराव शंकरराव पिपरे<br>चि. अनुराग प्रमोदराव पिपरे (M.Tech.)<br>आणि समस्त पिपरे परिवार</p>'],   // heading and the joining "व" are [T]
  ['<h3>Eagerly Awaiting Your Presence</h3><p>Mrs. Mirabai &amp; Mr. Dnyaneshwarrao Damduji Gavhale<br>Mrs. Shobhatai &amp; Mr. Ashokrao Narayan Khobe<br>Smt. Shailatai Shankarrao Kunghadkar<br>Chi. Rushikesh, Chi. Lokesh, Chi. Ved&#97;nt<br>And the entire family welcomes you.</p>', '<h3>।।&nbsp;स्वागतोत्सुक&nbsp;।।</h3><p>सौ. मिराबाई व श्री. ज्ञानेश्वरराव दमडुजी गव्हाळे<br>सौ. शोभाताई व श्री. अशोकराव नारायण खोबे<br>श्रीमती शैलाताई शंकरराव कुनघाडकर<br>चि. ऋषीकेश, चि. लोकेश, चि. वेदां&#2340;<br>आणि समस्त आप्त परिवार<br>आपले सहर्ष स्वागत करीत आहोत.</p>'],

  // footer
  ['alt="Illustration of Darshita and Rishabh standing together"', 'alt="दर्शिता व रिषभ यांचे चित्र"'],   // [T]
  ['<p class="f-bo" data-reveal="fade">With Best Wishes and Blessings</p>', '<p class="f-bo" data-reveal="fade">पिपरे परिवारातर्फे सस्नेह निमंत्रण</p>'],
  ['<span>Darshita <span class="amp">&amp;</span> Rishabh</span>', `<span>दर्शिता <span class="amp">${S}</span> रिषभ</span>`],
  ['<p class="f-date" data-reveal="up">Wednesday · 30 December 2026 · 5:35 PM</p>', '<p class="f-date" data-reveal="up">बुधवार दि. ३०/१२/२०२६ ला · सायं. ५.३५ वा. (गोरज मुहूर्तावर)</p>'],
  ['<p class="f-venue" data-reveal="up" style="--d:.1s">Chhattarpur Farm<br>Nagpur–Bhandara–Jabalpur Outer Ring Road, Nagpur</p>', '<p class="f-venue" data-reveal="up" style="--d:.1s">छत्तरपुर फार्म,<br>नागपूर-भंडारा जबलपुर आउटर रिंग रोड, नागपूर.</p>'],
  ['<p class="f-reg" data-reveal="up" style="--d:.2s">With Regards: The Pipare Family</p>', '<p class="f-reg" data-reveal="up" style="--d:.2s">ही विनंती ‘पिपरे’ परिवाराची....!</p>'],
  ['https://wa.me/919422153833?text=Hi%2C%20I%20will%20attend%20the%20wedding%20of%20Darshita%20and%20Rishabh.', 'https://wa.me/919422153833?text=' + encodeURIComponent('नमस्कार, मी दर्शिता व रिषभ यांच्या शुभविवाहाला उपस्थित राहीन.')],   // [T]
  ['<svg aria-hidden="true"><use href="#i-chat"/></svg>RSVP on WhatsApp</a>', '<svg aria-hidden="true"><use href="#i-chat"/></svg>व्हॉट्सॲपवर कळवा</a>'],   // [T]
  ['<svg aria-hidden="true"><use href="#i-lantern"/></svg>Release a Wish Lantern</button>', '<svg aria-hidden="true"><use href="#i-lantern"/></svg>शुभेच्छा आकाशकंदील सोडा</button>'],   // [T]
  ['<p class="f-rsvp" data-reveal="fade">RSVP: 9422153833 (Shri Pramod Shankarrao Pipare)</p>', '<p class="f-rsvp" data-reveal="fade">संपर्क: ९४२२१५३८३३ (श्री. प्रमोद शंकरराव पिपरे)</p>'],   // "संपर्क:" [T]
  ['<p class="f-close" data-reveal="scale">Darshita &amp; Rishabh</p>', `<p class="f-close" data-reveal="scale">दर्शिता${S}रिषभ</p>`],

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
for (const must of ["Darshita", "Rishabh", "D/O. Yogita &amp; Pramod Pipare", "S/o. Vaishali &amp; Padmakar Kohale", "Chhattarpur Farm", "5:35 PM", "30 December 2026", "919422153833"]) {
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
// Inline favicon (burgundy disc, gold D&R) so browsers don't request a missing /favicon.ico.
const ICON = '<link rel="icon" href="data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="#5A1F2B" stroke="#C8A97A" stroke-width="2"/><text x="32" y="42" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="26" fill="#EADBB8">D&amp;R</text></svg>') + '">';
const THEME_TAG = '<meta name="theme-color" content="#5A1F2B">';
const THEME = ICON + "\n" + THEME_TAG;
const addMeta = (h, m) => {
  if (h.split(THEME_TAG).length !== 2) { console.error("theme-color meta must appear exactly once"); process.exit(1); }
  return h.replace(THEME_TAG, () => m + THEME);
};

/* ---------- write dist/ ---------- */
rmSync(OUT, { recursive: true, force: true });
mkdirSync(new URL("./en/", OUT), { recursive: true });
mkdirSync(new URL("./ma/", OUT), { recursive: true });
writeFileSync(new URL("./en/index.html", OUT), addMeta(en, meta("/en/", "en_IN", "og-en.jpg")));
writeFileSync(new URL("./ma/index.html", OUT), addMeta(mr, meta("/ma/", "mr_IN", "og-mr.jpg")));

// Site files: only what the pages use (web images, previews, photos). Masters/raw/ref stay out.
mkdirSync(new URL("./assets/flow/", OUT), { recursive: true });
const FLOW = new URL("./assets/flow/", import.meta.url);
for (const f of existsSync(FLOW) ? readdirSync(FLOW) : []) {
  if (f.endsWith(".webp")) cpSync(new URL(f, FLOW), new URL("./assets/flow/" + f, OUT));
}
mkdirSync(new URL("./assets/audio/", OUT), { recursive: true });
// the file named in both <audio> tags of the template (the video's own track)
for (const f of ["song.mp3"]) {
  const src = new URL("./assets/audio/" + f, import.meta.url);
  if (existsSync(src)) cpSync(src, new URL("./assets/audio/" + f, OUT)); else console.warn("WARNING: assets/audio/" + f + " missing");
}
// Link previews are made from the built site by _tools/og.mjs, so on the very first build they don't exist yet.
for (const f of ["og-en.jpg", "og-mr.jpg"]) {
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
<title>${ROOT_TITLE}</title>
<meta name="description" content="${ROOT_DESC}">
<meta property="og:title" content="${ROOT_TITLE}">
<meta property="og:description" content="${ROOT_DESC}">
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
