// 場景全部由固定幾何圖形組成，裝飾亂數與遊戲骰點分開。
export function landscape() {
  let seed = 132
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const many = (n: number, f: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => f(i)).join('')
  const stars = many(
    230,
    () =>
      `<circle cx="${rand() * 1100}" cy="${rand() * 390}" r="${0.3 + rand() * 1.1}" opacity="${rand()}" />`,
  )
  function ridge(h: number, k: number) {
    return (
      'M0 590 ' +
      many(
        221,
        (i) =>
          'L' +
          i * 5 +
          ' ' +
          (h +
            54 * Math.sin(i / 23 + k) +
            18 * Math.sin(i / 6) +
            6 * Math.sin(i / 2) +
            rand() * 9),
      ) +
      'V590Z'
    )
  }
  function town(y: number, scale: number, ink: string) {
    return many(33, (i) => {
      const x = i * 35
      const h = (28 + rand() * 120) * scale
      const w = 22 + rand() * 35
      const top = y - h
      const slope = 10 + rand() * 32
      return `<g fill="${ink}"><path d="M${x} ${y}v-${h}l${w / 2} -${slope} ${w / 2} ${slope}v${h}Z"/><path d="M${x + w * 0.7} ${top}v-${slope + 6}h5v${slope + 6}"/>${many(Math.floor(h / 17), (j) => many(3, (l) => (rand() < 0.48 ? `<rect x="${x + 4 + l * 7}" y="${top + 6 + j * 16}" width="3.5" height="7" fill="#ffc176" opacity="${0.25 + rand() * 0.72}"/>` : '')))}</g>`
    })
  }
  const waves = many(1150, () => {
    const x = rand() * 1080,
      y = rand() * 395
    const light =
      Math.abs(x - 568) < rand() * (100 + y * 0.28) ||
      Math.abs(x - 780) < rand() * 45
    return `<path d="M${x | 0} ${555 + (y | 0)}h${(3 + rand() * (13 + y / 7)) | 0}" stroke="${light ? '#ffda8a' : '#82c7c7'}" stroke-width="${0.5 + y / 200}" opacity="${rand() * (light ? 0.78 : 0.35)}"/>`
  })
  const clock = many(
    12,
    (i) => `<path transform="rotate(${i * 30})" d="M0 -22v5"/>`,
  )
  const windows = many(
    8,
    (i) =>
      `<path d="M${i * 17} 0h11v13h-11z" fill="${i === 4 ? '#fff3ac' : '#fac27c'}" opacity="${0.4 + rand() * 0.6}"/>`,
  )
  // 所有插值僅取自這裡的幾何常數。玩家輸入與模型回覆不會進入 SVG。
  document.getElementById('world')!.innerHTML =
    `<svg viewBox="0 0 1080 960" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <linearGradient id="night" x2="0" y2="1"><stop stop-color="#061320"/><stop offset=".48" stop-color="#245168"/><stop offset=".9" stop-color="#86a7a1"/><stop offset="1" stop-color="#edc998"/></linearGradient>
 <linearGradient id="bay" x2="0" y2="1"><stop stop-color="#709696"/><stop offset=".35" stop-color="#1d4757"/><stop offset="1" stop-color="#061421"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#fff7bd"/><stop offset=".32" stop-color="#ffdf97" stop-opacity=".43"/><stop offset="1" stop-color="#ffc16b" stop-opacity="0"/></radialGradient>
 <linearGradient id="moon" x2="0" y2="1"><stop stop-color="#fff9d1"/><stop offset="1" stop-color="#eeb56c"/></linearGradient>
 <filter id="mist" x="-30%" width="165%"><feTurbulence baseFrequency=".004 .028" numOctaves="4" seed="21"/><feColorMatrix values="0 0 0 0 .63 0 0 0 0 .81 0 0 0 0 .87 .75 0 0 0 -.22"/></filter>
 <g id="post"><path d="M0 0l4-96 23-4 6 100z" fill="#03101b"/><path d="M3-95l24-4M2-80l28-5M3-74l27-5" stroke="#795a3c" stroke-width="4"/></g>
 </defs>
 <path fill="url(#night)" d="M0 0h1080v560H0z"/><g fill="#ffe3a1">${stars}</g>
 <circle cx="575" cy="289" r="269" fill="url(#halo)"/><circle cx="575" cy="289" r="90" fill="url(#moon)"/>
 <path fill="#4c7681" d="${ridge(403, 3)}"/>
 <path fill="#305a6c" d="${ridge(452, 1)}"/>
 <g class="vapor"><path filter="url(#mist)" d="M0 204h1080v290H0z"/></g>
 <g fill="none" stroke="#101f2a" stroke-width="3">${many(9, (i) => `<path transform="translate(${390 + rand() * 260} ${195 + rand() * 165}) rotate(${rand() * 50 - 25}) scale(${0.45 + i * 0.095})" d="M-13-5Q-4-5 0 2Q3-6 14-7"/>`)}</g>
 ${town(539, 0.86, '#284957')}
 <g id="belfry" fill="#0a202f" transform="translate(783 0)">
 <path d="M-47 540l9-265h76l9 265M-46 274l25-35L0 128l21 111 25 35zM-2 160v-57h3v57M-13 117h31v3h-31M-32 254v-38l-5 30M32 254v-38l6 30"/>
 <path d="M-45 276h90m-87 7h84m-88 74h92m-91 7h90" stroke="#0c1922" stroke-width="6"/>
 <path d="M-15 267l15-43 15 43z" fill="#ecb671"/><path d="M0 236v35" stroke="#061a2a" stroke-width="4"/>
 <g transform="translate(0 320)"><circle r="77" fill="url(#halo)"/><circle r="29" fill="#fce0a1" stroke="#122533" stroke-width="6"/><g fill="none" stroke="#503622" stroke-width="2">${clock}<path d="M-2 -17L0 0l10-9" stroke-width="3"/></g></g>
 ${many(3, (i) => `<path d="M${-27 + i * 20} 431v-42q6-23 12 0v42" fill="#e4b16e"/>`)}
 <path d="M-44 380v118m8-118v118m68-118v118m9-118v118" stroke="#112b37" stroke-width="4"/>
 </g>
 ${town(553, 0.58, '#0c2634')}
 <path d="M0 549H1080V960H0z" fill="url(#bay)"/>
 <g class="glints">${waves}</g>
 <g class="vapor"><path filter="url(#mist)" opacity=".95" d="M0 435h1080v167H0z"/></g>
 <g id="ferry" fill="#061723" transform="translate(348 566)">
 <g class="bob">
 <path d="M-32 14q139 20 292-3l-23 25-227 5zM21 20v-43h157v43M9-23l15-7h163v7M56-27v-31h87v31M49-57l9-6h89l7 6M86-55v-102h4v102M167-24l-5-44h17l5 44"/>
 <g stroke="#071925" stroke-width="2" fill="none"><path d="M-23 17L88-147l161 160M-12 15v-17h35m152-2h74v16M0-4v20m199-21v18m19-18v18M78-132h37"/><path d="M-20 3q103 14 280-5" stroke="#f6c67a" stroke-width="1"/></g>
 <path d="M90-149l44 12-44 6z" fill="#af5738"/>
 <g transform="translate(30 -17)">${windows}</g>
 <path fill="#ffd694" d="M65-51h12v12H65zm20 0h12v12H85zm20 0h12v12h-12z"/>
 <circle cx="96" cy="-10" r="34" fill="url(#halo)"/><circle cx="88" cy="-153" r="10" fill="url(#halo)"/>
 </g></g>
 <g id="radio" fill="none" stroke="#122631" stroke-width="5">
 <path d="M687 534L786 106l96 428M711 435l138-64-107-45 80-49-57-45 38-34M854 435l-138-64 107-45-74-49 56-45-39-34M786 100v409M748 170h76M750 201h72"/>
 <circle cx="786" cy="100" r="8" fill="#ff754d"/><circle cx="786" cy="100" r="45" fill="url(#halo)" stroke="none"/>
 </g>
 <g id="wreck" fill="#0b1b28" transform="translate(470 585) rotate(-18)">
 <path d="M-110 0q240 28 460-5L298 92H-51zM110 0v-285h8V0M260 0v-199h8V0M84-239h168v6H84M59-117h162v6H59"/>
 <path d="M-70 2l183-260L266-6l-3-166-143 137" fill="none" stroke="#0b1b28" stroke-width="3"/>
 <path d="M122-231q36 57 7 105l33-14 4-24 23 21 12-31 14 7-7-63Z" fill="#284451"/>
 </g>
 <g id="court" fill="#0a1b27"><path d="M435 385L680 225 925 385zM456 395h449v19H456zm-17 143h480v20H439z"/>
 ${many(7, (i) => `<path d="M${474 + i * 63} 409h37v129h-37Z"/>`)}</g>
 <g id="curtains"><path fill="#431a29" d="M100 0h980v960H899Q754 566 918 430 751 302 747 106Q530 268 100 149Z"/>
 ${many(12, (i) => `<path fill="none" stroke="${i % 2 ? '#712637' : '#331329'}" stroke-width="12" d="M${745 + i * 26} 0Q${756 + i * 15} 338 944 431Q${738 + i * 25} 612 ${899 + i * 23} 967"/>`)}
 <path stroke="#f2be67" stroke-width="8" fill="none" d="M892 415q70 40 188-14M100 150Q540 269 747 106Q750 301 917 430"/></g>
 <g fill="#06121c"><path d="M199 960L833 695 982 702 1080 808V960Z"/>
 ${many(15, (i) => `<path d="M${833 - i * i * 3} ${699 + i * i * 1.3}l420 ${6 + i * 4}" stroke="#243640" stroke-width="${1 + i / 5}"/>`)}
 <use href="#post" x="810" y="726"/><use href="#post" x="618" y="810"/><use href="#post" x="337" y="949"/>
 <path d="M351 866q240 2 282-135 128 26 191-78" stroke="#08141e" stroke-width="10" fill="none"/>
 <path d="M908 904l7-264 76-3 17 278Z"/>
 <g transform="translate(953 585)">
 <circle r="191" fill="url(#halo)" class="flicker"/><path d="M-45 61h90l-9-14H-36zM-31-33q-28-121 0-131 65-26 63 128" stroke="#0a161e" stroke-width="6" fill="none"/>
 <path d="M-43-35h86l-23-20-7-16h-26l-7 16zM-32-35h64l-3 87h-58z"/>
 <path fill="url(#moon)" d="M-25-27h50l-4 66h-42z"/>
 <path d="M-23-28L18 40M24-28l-44 68" stroke="#764323" stroke-width="2"/>
 <circle r="79" fill="url(#halo)" class="flicker"/></g></g>
 </svg>`
}
