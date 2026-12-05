// Placeholder street-scene pictures for mock data, so the UI looks real before
// the backend serves actual photos. Flat illustrations, generated as SVG.

const W = 640
const H = 480

function wrap(body: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${body}</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

const street = `
  <rect width="${W}" height="${H}" fill="#cfd6cf"/>
  <rect y="0" width="${W}" height="210" fill="#e4e7df"/>
  <rect x="40" y="60" width="150" height="150" fill="#d7c9ad"/>
  <rect x="70" y="95" width="34" height="40" fill="#9fb3b0"/>
  <rect x="128" y="95" width="34" height="40" fill="#9fb3b0"/>
  <rect x="430" y="40" width="170" height="170" fill="#c9bfa8"/>
  <rect x="460" y="80" width="40" height="46" fill="#9fb3b0"/>
  <rect x="525" y="80" width="40" height="46" fill="#9fb3b0"/>
  <rect x="290" y="70" width="12" height="140" fill="#6d5a44"/>
  <circle cx="296" cy="70" r="52" fill="#5f8a5a"/>
  <rect y="210" width="${W}" height="70" fill="#b9b3a6"/>
  <rect y="280" width="${W}" height="200" fill="#8c9089"/>
  <rect x="0" y="372" width="${W}" height="6" fill="#d9d4c3" opacity=".7"/>
`

const garbage = `
  <ellipse cx="300" cy="262" rx="150" ry="34" fill="#6b5b45" opacity=".35"/>
  <circle cx="240" cy="240" r="34" fill="#3d4a3f"/>
  <circle cx="300" cy="228" r="42" fill="#2f3a33"/>
  <circle cx="358" cy="244" r="30" fill="#4a5747"/>
  <rect x="200" y="238" width="44" height="28" rx="6" fill="#d9d3c4" transform="rotate(-12 222 252)"/>
  <rect x="330" y="236" width="40" height="22" rx="5" fill="#c46a3c" transform="rotate(14 350 247)"/>
  <rect x="276" y="250" width="30" height="20" rx="4" fill="#e8e1cf"/>
  <circle cx="400" cy="262" r="12" fill="#2f3a33"/>
  <rect x="180" y="262" width="22" height="10" rx="3" fill="#9b8f78"/>
`

const drain = `
  <rect x="120" y="270" width="380" height="26" fill="#5b5f58"/>
  <rect x="250" y="262" width="120" height="42" rx="4" fill="#3c403a"/>
  <g stroke="#2a2d29" stroke-width="5">
    <line x1="268" y1="266" x2="268" y2="300"/><line x1="290" y1="266" x2="290" y2="300"/>
    <line x1="312" y1="266" x2="312" y2="300"/><line x1="334" y1="266" x2="334" y2="300"/>
    <line x1="356" y1="266" x2="356" y2="300"/>
  </g>
`

const drainBlocked = `
  ${drain}
  <circle cx="286" cy="270" r="22" fill="#4a5747"/>
  <circle cx="320" cy="262" r="26" fill="#2f3a33"/>
  <rect x="300" y="250" width="34" height="18" rx="4" fill="#d9d3c4"/>
  <ellipse cx="310" cy="330" rx="170" ry="26" fill="#7d8d93" opacity=".75"/>
`

const pothole = `
  <ellipse cx="320" cy="380" rx="120" ry="38" fill="#4b4d48"/>
  <ellipse cx="320" cy="386" rx="88" ry="22" fill="#6f7f86" opacity=".8"/>
`

export function scene(kind: 'garbage' | 'drain' | 'pothole' | 'clean' | 'drain_clean'): string {
  switch (kind) {
    case 'garbage':
      return wrap(street + garbage)
    case 'drain':
      return wrap(street + drainBlocked)
    case 'drain_clean':
      return wrap(street + drain)
    case 'pothole':
      return wrap(street + pothole)
    case 'clean':
      return wrap(street)
  }
}
