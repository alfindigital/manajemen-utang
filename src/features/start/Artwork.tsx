export function Artwork(){
  return <svg className="art" aria-hidden="true" focusable="false" viewBox="0 0 500 386" fill="none">
    <defs>
      <linearGradient id="wallet" x1="78" x2="356" y1="200" y2="316" gradientUnits="userSpaceOnUse">
        <stop stopColor="#087B70"/><stop offset="1" stopColor="#00534D"/>
      </linearGradient>
      <linearGradient id="paper" x1="188" x2="198" y1="40" y2="252" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFF"/><stop offset="1" stopColor="#EBF8F2"/>
      </linearGradient>
      <linearGradient id="coin" x1="298" x2="393" y1="228" y2="302" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFF6C5"/><stop offset="1" stopColor="#FFCE64"/>
      </linearGradient>
    </defs>
    <path fill="#C5EBDD" d="M424 192c0 94-72 158-175 158S68 297 68 201c0-84 88-164 187-164s169 75 169 155Z"/>
    <ellipse cx="253" cy="327" rx="175" ry="16" fill="#ACDCCC"/>
    <path d="M144 309C69 308 16 244 59 183c30-44 70-90 22-105m260 12c98-64 138 29 72 60-24 11-51-20-27-37 61-41 101 114 32 154" stroke="#50AB94" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="4 9"/>
    <path d="m113 155 224-41q23-3 24 18v121H101v-77q0-16 12-21Z" fill="#052F32"/>
    <g transform="rotate(13 296 145)">
      <rect x="237" y="84" width="144" height="133" rx="15" fill="#31977D"/>
      <rect x="240" y="77" width="141" height="131" rx="14" fill="#6CDCAB"/>
      <path d="M253 92h112v91H253z" stroke="#138366" strokeWidth="3"/>
      <circle cx="307" cy="135" r="24" fill="#2F987A"/>
      <path d="M284 136h46" stroke="#B6F5CA" strokeWidth="5" strokeLinecap="round"/>
    </g>
    <g transform="rotate(-9 221 167)">
      <rect x="148" y="54" width="165" height="185" rx="16" fill="#9ACAB8"/>
      <rect x="143" y="47" width="165" height="187" rx="15" fill="url(#paper)"/>
      <path d="M143 62a15 15 0 0 1 15-15h135a15 15 0 0 1 15 15v32H143Z" fill="#FFBD55"/>
      <path d="M181 38v24m87-24v24" stroke="#064A48" strokeWidth="11" strokeLinecap="round"/>
      <g strokeLinecap="round" strokeWidth="11" stroke="#AED7C8">
        <path d="M169 119h6m25 0h6m25 0h6m25 0h6m-99 26h6m25 0h6m25 0h6m-68 26h6m25 0h6m25 0h6"/>
      </g>
      <circle cx="267" cy="145" r="16" fill="#005C56"/>
      <path d="m260 145 5 5 9-11" stroke="#FFF" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
    <path d="M95 174q2-19 24-20l4 19h232q18 0 18 19v103q0 27-27 27H126q-31-2-31-28Z" fill="#053D3B"/>
    <path d="M95 164q6 18 31 18h221q19 0 19 20v88q0 24-23 24H123q-28 0-28-27Z" fill="url(#wallet)"/>
    <path d="M119 203h211q15 0 15 15v61q0 15-15 15H119" stroke="#66BAA1" strokeWidth="2" strokeDasharray="5 6"/>
    <path d="M102 237h66q12 0 12 12v21q0 10-12 10h-67Z" fill="#004D47"/>
    <path d="M98 228h67q12 0 12 12v20q0 11-12 11H98q-8 0-8-8v-27q0-8 8-8Z" fill="#80E1B2"/>
    <circle cx="151" cy="250" r="9" fill="#135A4E"/>
    <g transform="rotate(13 354 273)">
      <circle cx="355" cy="277" r="56" fill="#CB791E"/>
      <circle cx="360" cy="268" r="56" fill="#FFBA44"/>
      <circle cx="360" cy="268" r="48" fill="url(#coin)" stroke="#FFEEAD" strokeWidth="3"/>
      <path d="m338 269 15 15 30-35" stroke="#91510F" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
    <path fill="#008272" d="M94 88c3 18 8 23 23 26-15 3-20 8-23 26-3-18-8-23-23-26 15-3 20-8 23-26Zm317 69c2 10 6 15 17 17-11 2-15 6-17 17-2-11-6-15-17-17 11-2 15-7 17-17Z"/>
    <circle cx="59" cy="257" r="7" fill="#FFB43E"/><circle cx="342" cy="49" r="6" fill="#E99B2B"/>
  </svg>
}
