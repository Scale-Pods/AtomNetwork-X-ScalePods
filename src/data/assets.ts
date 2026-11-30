// Demo creative artwork, generated as SVG at runtime so the live demo never depends on
// external images. Every asset belongs to the fictional "Meridian Financial Services" brand
// (or the fictional Northwind client) and carries a small "demo asset" marker.

const FONT = `font-family="Inter, 'Segoe UI', Roboto, Arial, sans-serif"`

const mark = (x: number, y: number, light = false) => `
  <g transform="translate(${x} ${y})">
    <rect width="40" height="40" rx="10" fill="${light ? '#ffffff' : '#4338ca'}"/>
    <path d="M10 29V12l10 10 10-10v17" fill="none" stroke="${light ? '#4338ca' : '#ffffff'}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="52" y="27" ${FONT} font-size="20" font-weight="700" fill="${light ? '#ffffff' : '#111827'}">Meridian</text>
  </g>`

const demoTag = (w: number, h: number, light = false) =>
  `<text x="${w - 16}" y="${h - 14}" text-anchor="end" ${FONT} font-size="12" fill="${light ? 'rgba(255,255,255,.55)' : 'rgba(17,24,39,.4)'}">Demo asset · fictional brand</text>`

const phone = (x: number, y: number, w: number, h: number, screen: string, dark = false) => `
  <g transform="translate(${x} ${y})">
    <rect width="${w}" height="${h}" rx="${w * 0.14}" fill="${dark ? '#0b1022' : '#111827'}"/>
    <rect x="${w * 0.05}" y="${w * 0.05}" width="${w * 0.9}" height="${h - w * 0.1}" rx="${w * 0.11}" fill="#ffffff"/>
    <g transform="translate(${w * 0.05} ${w * 0.05})">${screen}</g>
  </g>`

const balanceScreen = (w: number, accent = '#4338ca') => `
  <rect width="${w}" height="${w * 0.62}" rx="${w * 0.11}" fill="${accent}"/>
  <text x="${w * 0.1}" y="${w * 0.2}" ${FONT} font-size="${w * 0.06}" fill="#c7d2fe">Total savings</text>
  <text x="${w * 0.1}" y="${w * 0.34}" ${FONT} font-size="${w * 0.12}" font-weight="700" fill="#fff">₹1,24,560</text>
  <rect x="${w * 0.1}" y="${w * 0.44}" width="${w * 0.36}" height="${w * 0.1}" rx="${w * 0.05}" fill="rgba(255,255,255,.18)"/>
  <text x="${w * 0.14}" y="${w * 0.51}" ${FONT} font-size="${w * 0.05}" fill="#fff">+4.2% this month</text>
  ${[0, 1, 2, 3]
    .map(
      (i) => `<rect x="${w * 0.08}" y="${w * (0.72 + i * 0.2)}" width="${w * 0.84}" height="${w * 0.15}" rx="${w * 0.04}" fill="#f3f4f6"/>
      <circle cx="${w * 0.17}" cy="${w * (0.795 + i * 0.2)}" r="${w * 0.045}" fill="${['#c7d2fe', '#ddd6fe', '#bae6fd', '#bbf7d0'][i]}"/>
      <rect x="${w * 0.27}" y="${w * (0.765 + i * 0.2)}" width="${w * 0.36}" height="${w * 0.03}" rx="4" fill="#9ca3af"/>
      <rect x="${w * 0.27}" y="${w * (0.81 + i * 0.2)}" width="${w * 0.22}" height="${w * 0.025}" rx="4" fill="#d1d5db"/>`,
    )
    .join('')}`

function svg(w: number, h: number, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`
}

/** Generic campaign poster used for the wider seed set (new creatives and delivery history). */
function poster(o: { w: number; h: number; bg: string; accent: string; eyebrow: string; l1: string; l2: string; sub: string; cta: string; dark?: boolean; phone?: boolean }) {
  const ink = o.dark ? '#ffffff' : '#111827'
  const soft = o.dark ? 'rgba(255,255,255,.72)' : '#4b5563'
  const big = Math.round(Math.min(o.w, o.h) * 0.085)
  const top = Math.round(o.h * 0.36)
  return svg(
    o.w,
    o.h,
    `<rect width="${o.w}" height="${o.h}" fill="${o.bg}"/>
     <circle cx="${o.w * 0.86}" cy="${o.h * 0.2}" r="${Math.min(o.w, o.h) * 0.32}" fill="${o.accent}" opacity=".16"/>
     ${mark(56, 52, o.dark)}
     <text x="56" y="${top - big * 0.9}" ${FONT} font-size="${Math.round(big * 0.3)}" font-weight="700" letter-spacing="2" fill="${o.accent}">${o.eyebrow}</text>
     <text x="56" y="${top}" ${FONT} font-size="${big}" font-weight="800" fill="${ink}">${o.l1}</text>
     <text x="56" y="${top + big * 1.12}" ${FONT} font-size="${big}" font-weight="800" fill="${o.accent}">${o.l2}</text>
     <text x="56" y="${top + big * 1.9}" ${FONT} font-size="${Math.round(big * 0.34)}" fill="${soft}">${o.sub}</text>
     <rect x="56" y="${top + big * 2.4}" width="${o.cta.length * big * 0.21 + 60}" height="${big * 0.72}" rx="${big * 0.36}" fill="${o.accent}"/>
     <text x="${56 + (o.cta.length * big * 0.21 + 60) / 2}" y="${top + big * 2.4 + big * 0.47}" text-anchor="middle" ${FONT} font-size="${Math.round(big * 0.3)}" font-weight="700" fill="#fff">${o.cta}</text>
     ${o.phone ? phone(o.w * 0.66, o.h * 0.2, o.w * 0.22, o.w * 0.42, balanceScreen(o.w * 0.198, o.accent), o.dark) : ''}
     ${demoTag(o.w, o.h, o.dark)}`,
  )
}

const ASSETS: Record<string, () => string> = {
  // Homepage Promotional Banner, V1: oversized headline, CTA up top, dark background.
  banner_v1: () =>
    svg(
      1200,
      628,
      `<rect width="1200" height="628" fill="#141b3d"/>
       <circle cx="1010" cy="120" r="260" fill="#1f2a5c"/>
       ${mark(64, 56, true)}
       <rect x="64" y="128" width="190" height="54" rx="27" fill="#a78bfa"/>
       <text x="159" y="162" text-anchor="middle" ${FONT} font-size="20" font-weight="700" fill="#141b3d">Start saving</text>
       <text x="64" y="300" ${FONT} font-size="76" font-weight="800" fill="#ffffff">Grow your savings,</text>
       <text x="64" y="390" ${FONT} font-size="76" font-weight="800" fill="#ffffff">automatically.</text>
       <text x="64" y="452" ${FONT} font-size="24" fill="#c7d2fe">Round up every spend and watch it add up.</text>
       ${phone(860, 150, 230, 440, balanceScreen(207), true)}
       ${demoTag(1200, 628, true)}`,
    ),
  // V2: headline reduced, CTA moved below the copy, lighter background, clearer hierarchy.
  banner_v2: () =>
    svg(
      1200,
      628,
      `<rect width="1200" height="628" fill="#f4f3ff"/>
       <circle cx="1000" cy="330" r="250" fill="#e4e1ff"/>
       ${mark(64, 56)}
       <text x="64" y="220" ${FONT} font-size="20" font-weight="600" fill="#6d28d9" letter-spacing="2">MERIDIAN AUTOSAVE</text>
       <text x="64" y="290" ${FONT} font-size="54" font-weight="800" fill="#111827">Grow your savings,</text>
       <text x="64" y="354" ${FONT} font-size="54" font-weight="800" fill="#111827">automatically.</text>
       <text x="64" y="410" ${FONT} font-size="22" fill="#4b5563">Round up every spend and watch it add up.</text>
       <rect x="64" y="452" width="210" height="58" rx="29" fill="#4338ca"/>
       <text x="169" y="489" text-anchor="middle" ${FONT} font-size="20" font-weight="700" fill="#ffffff">Start saving</text>
       <text x="300" y="489" ${FONT} font-size="16" fill="#6b7280">T&amp;Cs apply</text>
       ${phone(870, 120, 230, 460, balanceScreen(207))}
       ${demoTag(1200, 628)}`,
    ),
  banner_ref: () =>
    svg(
      1200,
      800,
      `<rect width="1200" height="800" fill="#ffffff"/>
       ${mark(60, 54)}
       <text x="60" y="160" ${FONT} font-size="34" font-weight="700" fill="#111827">Brand reference: Autosave campaign</text>
       <text x="60" y="200" ${FONT} font-size="18" fill="#6b7280">Palette, type and tone guidance supplied with the brief</text>
       ${['#141b3d', '#4338ca', '#a78bfa', '#f4f3ff', '#111827']
         .map(
           (c, i) => `<rect x="${60 + i * 220}" y="250" width="200" height="200" rx="18" fill="${c}" stroke="#e5e7eb"/>
                  <text x="${60 + i * 220}" y="480" ${FONT} font-size="16" fill="#374151">${c.toUpperCase()}</text>`,
         )
         .join('')}
       <text x="60" y="570" ${FONT} font-size="44" font-weight="800" fill="#111827">Headline: Inter ExtraBold</text>
       <text x="60" y="620" ${FONT} font-size="22" fill="#4b5563">Body: Inter Regular · Sentence case · Plain, confident, no jargon</text>
       <text x="60" y="700" ${FONT} font-size="18" fill="#b45309">Mandatory: "T&amp;Cs apply" must be visible next to every CTA.</text>
       ${demoTag(1200, 800)}`,
    ),
  onboarding_v1: () =>
    svg(
      1200,
      760,
      `<rect width="1200" height="760" fill="#eef2ff"/>
       ${[0, 1, 2]
         .map((i) => {
           const titles = ['Welcome to Meridian', 'Link your account', 'Set your first goal']
           const w = 207
           const screen = `<rect width="${w}" height="${w * 1.2}" rx="${w * 0.1}" fill="${['#e0e7ff', '#ede9fe', '#e0f2fe'][i]}"/>
             <circle cx="${w / 2}" cy="${w * 0.6}" r="${w * 0.26}" fill="${['#818cf8', '#a78bfa', '#38bdf8'][i]}"/>
             <text x="${w / 2}" y="${w * 1.45}" text-anchor="middle" ${FONT} font-size="17" font-weight="700" fill="#111827">${titles[i]}</text>
             <rect x="${w * 0.15}" y="${w * 1.55}" width="${w * 0.7}" height="9" rx="4" fill="#d1d5db"/>
             <rect x="${w * 0.25}" y="${w * 1.63}" width="${w * 0.5}" height="9" rx="4" fill="#e5e7eb"/>
             <rect x="${w * 0.1}" y="${w * 1.82}" width="${w * 0.8}" height="40" rx="20" fill="#4338ca"/>
             <text x="${w / 2}" y="${w * 1.82 + 26}" text-anchor="middle" ${FONT} font-size="15" font-weight="600" fill="#fff">Continue</text>`
           return phone(185 + i * 300, 120, 230, 470, screen)
         })
         .join('')}
       <text x="600" y="660" text-anchor="middle" ${FONT} font-size="22" font-weight="600" fill="#312e81">Onboarding flow: screens 1–3 (work in progress)</text>
       ${demoTag(1200, 760)}`,
    ),
  social_video_v1: () =>
    svg(
      1080,
      1080,
      `<rect width="1080" height="1080" fill="#1e1b4b"/>
       <rect x="0" y="700" width="1080" height="380" fill="#312e81"/>
       ${mark(64, 64, true)}
       <text x="64" y="300" ${FONT} font-size="84" font-weight="800" fill="#fff">Your money,</text>
       <text x="64" y="400" ${FONT} font-size="84" font-weight="800" fill="#a78bfa">on autopilot.</text>
       <circle cx="540" cy="640" r="86" fill="rgba(255,255,255,.16)"/>
       <path d="M515 595l80 45-80 45z" fill="#fff"/>
       <text x="64" y="860" ${FONT} font-size="30" fill="#c7d2fe">00:15 · Reel cut · Frame 01 of storyboard</text>
       <text x="64" y="910" ${FONT} font-size="24" fill="#a5b4fc">Voice-over: "Saving shouldn't feel like work."</text>
       ${demoTag(1080, 1080, true)}`,
    ),
  perf_ad_v1: () =>
    svg(
      1080,
      1080,
      `<rect width="1080" height="1080" fill="#ffffff"/>
       ${mark(64, 64)}
       <text x="64" y="300" ${FONT} font-size="96" font-weight="800" fill="#111827">Zero-fee</text>
       <text x="64" y="410" ${FONT} font-size="96" font-weight="800" fill="#4338ca">transfers.</text>
       <text x="64" y="480" ${FONT} font-size="30" fill="#4b5563">Send money to any bank, instantly.</text>
       ${phone(640, 470, 330, 560, balanceScreen(297))}
       <rect x="64" y="560" width="280" height="76" rx="38" fill="#111827"/>
       <text x="204" y="608" text-anchor="middle" ${FONT} font-size="26" font-weight="700" fill="#fff">Open account</text>
       ${demoTag(1080, 1080)}`,
    ),
  perf_ad_v2: () =>
    svg(
      1080,
      1080,
      `<rect width="1080" height="1080" fill="#f4f3ff"/>
       ${mark(64, 64)}
       <text x="64" y="300" ${FONT} font-size="96" font-weight="800" fill="#111827">Zero-fee</text>
       <text x="64" y="410" ${FONT} font-size="96" font-weight="800" fill="#4338ca">transfers.</text>
       <text x="64" y="480" ${FONT} font-size="30" fill="#4b5563">Send money to any bank, instantly.</text>
       ${phone(640, 470, 330, 560, balanceScreen(297))}
       <rect x="64" y="560" width="300" height="76" rx="38" fill="#4338ca"/>
       <text x="214" y="608" text-anchor="middle" ${FONT} font-size="26" font-weight="700" fill="#fff">Open account</text>
       <text x="64" y="680" ${FONT} font-size="20" fill="#6b7280">T&amp;Cs apply</text>
       ${demoTag(1080, 1080)}`,
    ),
  feature_banner_v1: () =>
    svg(
      1200,
      628,
      `<rect width="1200" height="628" fill="#0f766e"/>
       <circle cx="1060" cy="560" r="300" fill="#115e59"/>
       ${mark(64, 56, true)}
       <text x="64" y="260" ${FONT} font-size="60" font-weight="800" fill="#fff">Pay every bill</text>
       <text x="64" y="334" ${FONT} font-size="60" font-weight="800" fill="#fff">in one tap.</text>
       <text x="64" y="394" ${FONT} font-size="24" fill="#ccfbf1">Electricity, broadband, credit cards: all in one place.</text>
       <rect x="64" y="440" width="200" height="56" rx="28" fill="#fff"/>
       <text x="164" y="476" text-anchor="middle" ${FONT} font-size="20" font-weight="700" fill="#0f766e">Try Bill Pay</text>
       ${phone(870, 120, 230, 460, balanceScreen(207, '#0f766e'))}
       ${demoTag(1200, 628, true)}`,
    ),
  landing_v1: () =>
    svg(
      1440,
      900,
      `<rect width="1440" height="900" fill="#ffffff"/>
       <rect width="1440" height="72" fill="#ffffff" stroke="#eef0f4"/>
       ${mark(60, 16)}
       ${['Save', 'Invest', 'Cards', 'Help'].map((t, i) => `<text x="${880 + i * 110}" y="44" ${FONT} font-size="17" fill="#374151">${t}</text>`).join('')}
       <rect x="0" y="72" width="1440" height="520" fill="#f4f3ff"/>
       <text x="80" y="250" ${FONT} font-size="68" font-weight="800" fill="#111827">A smarter home</text>
       <text x="80" y="330" ${FONT} font-size="68" font-weight="800" fill="#111827">for your money.</text>
       <text x="80" y="390" ${FONT} font-size="24" fill="#4b5563">Save, invest and pay from one secure app.</text>
       <rect x="80" y="440" width="220" height="60" rx="30" fill="#4338ca"/>
       <text x="190" y="478" text-anchor="middle" ${FONT} font-size="20" font-weight="700" fill="#fff">Get started</text>
       ${phone(1000, 110, 250, 470, balanceScreen(225))}
       ${[0, 1, 2]
         .map(
           (i) => `<rect x="${80 + i * 440}" y="640" width="400" height="180" rx="20" fill="#ffffff" stroke="#e5e7eb"/>
              <circle cx="${130 + i * 440}" cy="700" r="26" fill="${['#e0e7ff', '#ede9fe', '#e0f2fe'][i]}"/>
              <text x="${170 + i * 440}" y="708" ${FONT} font-size="22" font-weight="700" fill="#111827">${['Autosave', 'Goals', 'Bill Pay'][i]}</text>
              <rect x="${110 + i * 440}" y="750" width="300" height="12" rx="6" fill="#e5e7eb"/>
              <rect x="${110 + i * 440}" y="775" width="220" height="12" rx="6" fill="#f3f4f6"/>`,
         )
         .join('')}
       ${demoTag(1440, 900)}`,
    ),
  notif_ref: () =>
    svg(
      1080,
      1080,
      `<rect width="1080" height="1080" fill="#f9fafb"/>
       <text x="80" y="140" ${FONT} font-size="40" font-weight="700" fill="#111827">Push notification visual: reference</text>
       <text x="80" y="190" ${FONT} font-size="22" fill="#6b7280">Shared by the client with the brief</text>
       <rect x="160" y="300" width="760" height="190" rx="32" fill="#ffffff" stroke="#e5e7eb"/>
       <rect x="200" y="340" width="70" height="70" rx="18" fill="#4338ca"/>
       <text x="300" y="370" ${FONT} font-size="26" font-weight="700" fill="#111827">Meridian</text>
       <text x="300" y="412" ${FONT} font-size="24" fill="#4b5563">You saved ₹2,140 this month. Nice work!</text>
       <rect x="160" y="540" width="760" height="380" rx="32" fill="#eef2ff" stroke="#c7d2fe" stroke-dasharray="10 10"/>
       <text x="540" y="740" text-anchor="middle" ${FONT} font-size="26" fill="#4338ca">Rich media area: 2:1 visual needed</text>
       ${demoTag(1080, 1080)}`,
    ),
  inapp_ref: () =>
    svg(
      1200,
      700,
      `<rect width="1200" height="700" fill="#ffffff"/>
       <text x="60" y="90" ${FONT} font-size="34" font-weight="700" fill="#111827">In-app promo video: storyboard reference</text>
       ${[0, 1, 2, 3]
         .map(
           (i) => `<rect x="${60 + i * 275}" y="150" width="250" height="400" rx="22" fill="${['#e0e7ff', '#ede9fe', '#e0f2fe', '#dcfce7'][i]}"/>
              <text x="${185 + i * 275}" y="360" text-anchor="middle" ${FONT} font-size="64" font-weight="800" fill="rgba(17,24,39,.25)">${i + 1}</text>
              <text x="${60 + i * 275}" y="590" ${FONT} font-size="18" fill="#374151">${['Open on balance', 'Swipe to Goals', 'Set amount', 'Celebrate + CTA'][i]}</text>`,
         )
         .join('')}
       <text x="60" y="650" ${FONT} font-size="18" fill="#6b7280">Duration 12–15 s · 9:16 · captions burnt in · no music with lyrics</text>
       ${demoTag(1200, 700)}`,
    ),
  appstore_v1: () =>
    svg(
      1200,
      760,
      `<rect width="1200" height="760" fill="#eef2ff"/>
       ${['Save on autopilot', 'Goals that grow', 'Pay bills in a tap', 'Bank-grade security']
         .map((t, i) => {
           const w = 207
           const screen = balanceScreen(w, ['#4338ca', '#7c3aed', '#0f766e', '#111827'][i])
           return `<rect x="${40 + i * 285}" y="40" width="260" height="680" rx="26" fill="${['#e0e7ff', '#ede9fe', '#ccfbf1', '#e5e7eb'][i]}"/>
             <text x="${170 + i * 285}" y="110" text-anchor="middle" ${FONT} font-size="24" font-weight="800" fill="#111827">${t}</text>
             ${phone(55 + i * 285, 150, 230, 470, screen)}`
         })
         .join('')}
       ${demoTag(1200, 760)}`,
    ),
  card_carousel_v1: () =>
    svg(
      1200,
      640,
      `<rect width="1200" height="640" fill="#0b1022"/>
       ${[0, 1, 2]
         .map(
           (i) => `<g transform="translate(${50 + i * 380} 70)">
             <rect width="340" height="500" rx="26" fill="${['#141b3d', '#1e1b4b', '#0f2b2b'][i]}" stroke="rgba(255,255,255,.08)"/>
             <rect x="40" y="60" width="260" height="160" rx="18" fill="${['#4338ca', '#7c3aed', '#0f766e'][i]}"/>
             <text x="64" y="190" ${FONT} font-size="18" fill="rgba(255,255,255,.8)">•••• 4021</text>
             <text x="40" y="290" ${FONT} font-size="34" font-weight="800" fill="#fff">${['5% cashback', 'No joining fee', 'Lounge access'][i]}</text>
             <text x="40" y="330" ${FONT} font-size="18" fill="rgba(255,255,255,.65)">${['On every online spend', 'Lifetime free for 2026', '8 visits a year'][i]}</text>
             <rect x="40" y="410" width="160" height="48" rx="24" fill="#a78bfa"/>
             <text x="120" y="441" text-anchor="middle" ${FONT} font-size="17" font-weight="700" fill="#0b1022">Apply now</text>
           </g>`,
         )
         .join('')}
       ${mark(50, 590, true)}
       ${demoTag(1200, 640, true)}`,
    ),
  // Earlier renditions for creatives that went through a feedback round.
  appstore_v0: () => poster({ w: 1200, h: 760, bg: '#eef2ff', accent: '#4338ca', eyebrow: 'APP 4.0', l1: 'Everything you need,', l2: 'in one app.', sub: 'Save · Invest · Pay — all in Meridian.', cta: 'Download', phone: true }),
  card_carousel_v0: () => poster({ w: 1200, h: 640, bg: '#141b3d', accent: '#a78bfa', eyebrow: 'MERIDIAN PLATINUM', l1: 'The card that', l2: 'pays you back.', sub: 'Cashback, no joining fee and lounge access.', cta: 'Apply now', dark: true }),
  story_v0: () => poster({ w: 1200, h: 720, bg: '#4338ca', accent: '#c4b5fd', eyebrow: 'AUTOSAVE', l1: 'Round up.', l2: 'Save more.', sub: 'Every spend rounds up into savings.', cta: 'Start saving', dark: true }),
  email_header_v1: () => poster({ w: 1200, h: 500, bg: '#fff7ed', accent: '#c2410c', eyebrow: 'FESTIVE CASHBACK', l1: 'Light up your', l2: 'savings this season.', sub: 'Up to ₹1,500 cashback on festive spends. T&amp;Cs apply.', cta: 'See offers' }),
  story_v1: () =>
    svg(
      1200,
      720,
      `<rect width="1200" height="720" fill="#f4f3ff"/>
       ${[0, 1, 2]
         .map(
           (i) => `<g transform="translate(${120 + i * 340} 40)">
             <rect width="300" height="640" rx="30" fill="${['#4338ca', '#141b3d', '#7c3aed'][i]}"/>
             <rect x="20" y="22" width="260" height="5" rx="3" fill="rgba(255,255,255,.35)"/>
             <rect x="20" y="22" width="${86 * (i + 1)}" height="5" rx="3" fill="#fff"/>
             <text x="30" y="200" ${FONT} font-size="40" font-weight="800" fill="#fff">${['Spend ₹180', 'We round up', 'You save ₹20'][i]}</text>
             <text x="30" y="250" ${FONT} font-size="20" fill="rgba(255,255,255,.75)">${['on coffee…', 'to ₹200…', 'automatically.'][i]}</text>
             <circle cx="150" cy="430" r="70" fill="rgba(255,255,255,.12)"/>
             <text x="150" y="445" text-anchor="middle" ${FONT} font-size="44" font-weight="800" fill="#fff">${['₹180', '+₹20', '₹20'][i]}</text>
           </g>`,
         )
         .join('')}
       ${demoTag(1200, 720)}`,
    ),
  feedback_markup: () =>
    svg(
      900,
      520,
      `<rect width="900" height="520" fill="#141b3d"/>
       <text x="40" y="200" ${FONT} font-size="62" font-weight="800" fill="#ffffff">Grow your savings,</text>
       <text x="40" y="275" ${FONT} font-size="62" font-weight="800" fill="#ffffff">automatically.</text>
       <rect x="40" y="40" width="170" height="48" rx="24" fill="#a78bfa"/>
       <ellipse cx="400" cy="225" rx="390" ry="105" fill="none" stroke="#ef4444" stroke-width="6"/>
       <rect x="520" y="360" width="350" height="120" rx="14" fill="#ffffff"/>
       <text x="540" y="405" ${FONT} font-size="22" font-weight="700" fill="#b91c1c">Headline too big</text>
       <text x="540" y="440" ${FONT} font-size="18" fill="#374151">It fights the phone visual. ~30% smaller?</text>
       <text x="884" y="506" text-anchor="end" ${FONT} font-size="12" fill="rgba(255,255,255,.55)">Client screenshot · demo</text>`,
    ),
  h_reel: () => poster({ w: 1080, h: 1080, bg: '#1e1b4b', accent: '#f59e0b', eyebrow: 'DIWALI TEASER', l1: 'Something', l2: 'bright is coming.', sub: '15 s reel · festive teaser', cta: 'Watch', dark: true }),
  h_score: () => poster({ w: 1200, h: 628, bg: '#ecfdf5', accent: '#047857', eyebrow: 'CREDIT SCORE', l1: 'Know your score', l2: 'in 30 seconds.', sub: 'Free, and it never affects your score.', cta: 'Check now', phone: true }),
  h_funds: () => poster({ w: 1080, h: 1080, bg: '#f5f3ff', accent: '#6d28d9', eyebrow: 'MUTUAL FUNDS 101', l1: 'Start investing', l2: 'from ₹500.', sub: 'Slide 1 of 6 · explainer carousel', cta: 'Swipe' }),
  h_activation: () => poster({ w: 1200, h: 500, bg: '#111827', accent: '#60a5fa', eyebrow: 'YOUR CARD IS HERE', l1: 'Activate in', l2: 'two taps.', sub: 'Set your PIN in the Meridian app.', cta: 'Activate', dark: true }),
  h_festive: () => poster({ w: 1440, h: 800, bg: '#fff1f2', accent: '#be123c', eyebrow: 'FESTIVE OFFERS', l1: 'Celebrate more,', l2: 'spend smarter.', sub: 'Cashback on 200+ brands. T&amp;Cs apply.', cta: 'Explore offers', phone: true }),
  h_rating: () => poster({ w: 1080, h: 1080, bg: '#eff6ff', accent: '#1d4ed8', eyebrow: 'ENJOYING MERIDIAN?', l1: 'Tell us how', l2: 'we are doing.', sub: 'In-app rating prompt visual', cta: 'Rate us' }),
  northwind_v1: () =>
    svg(
      1080,
      1080,
      `<rect width="1080" height="1080" fill="#fff7ed"/>
       <text x="80" y="150" ${FONT} font-size="44" font-weight="800" fill="#9a3412">NORTHWIND</text>
       <text x="80" y="420" ${FONT} font-size="100" font-weight="800" fill="#111827">Winter</text>
       <text x="80" y="530" ${FONT} font-size="100" font-weight="800" fill="#ea580c">edit.</text>
       <rect x="80" y="620" width="260" height="70" rx="35" fill="#111827"/>
       <text x="210" y="665" text-anchor="middle" ${FONT} font-size="26" font-weight="700" fill="#fff">Shop now</text>
       ${demoTag(1080, 1080)}`,
    ),
}

export const SEED_ASSET_KEYS = Object.keys(ASSETS)

const cache = new Map<string, string>()

/** Data URL for a generated demo asset. */
export function seedAssetUrl(key: string): string {
  const hit = cache.get(key)
  if (hit) return hit
  const make = ASSETS[key]
  const markup = make ? make() : svg(800, 600, `<rect width="800" height="600" fill="#f3f4f6"/>`)
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  cache.set(key, url)
  return url
}

/** Rasterise a generated asset to PNG so downloads match their .png file names. */
export async function seedAssetPng(key: string): Promise<Blob> {
  const url = seedAssetUrl(key)
  const img = new Image()
  img.src = url
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth || 1200
  canvas.height = img.naturalHeight || 628
  canvas.getContext('2d')!.drawImage(img, 0, 0)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png'))
}
