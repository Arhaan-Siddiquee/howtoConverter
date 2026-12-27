export default function Folder() {
  return (
    <svg className="art" viewBox="0 0 320 156" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="tab" x2="0" y2="1">
          <stop stopColor="#68afff" />
          <stop offset="1" stopColor="#1644e9" />
        </linearGradient>
        <linearGradient id="front" x1=".45" y1="0" x2=".55" y2="1">
          <stop stopColor="#79beff" />
          <stop offset=".42" stopColor="#4d93ff" />
          <stop offset="1" stopColor="#2460ff" />
        </linearGradient>
        <linearGradient id="paper" x1=".5" y1=".2" x2=".5" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#c7daff" />
        </linearGradient>
        <filter id="shadow" x="-50%" y="-50%" width="200%" height="220%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#1b409e" floodOpacity=".21" />
        </filter>
        <filter id="blur" x="-100%" y="-200%" width="300%" height="500%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <path id="star" d="M0-9Q1-1 9 0 1 1 0 9-1 1-9 0-1-1 0-9" />
      </defs>
      <ellipse cx="160" cy="138" rx="68" ry="5" filter="url(#blur)" fill="#215df8" opacity=".3" />
      <g fill="#77aaff">
        <use href="#star" x="66" y="56" />
        <use href="#star" x="253" y="95" />
        <use href="#star" transform="translate(235 24) scale(.65)" />
        <circle cx="71" cy="106" r="3" />
        <circle cx="266" cy="57" r="2.6" />
        <circle cx="105" cy="19" r="2.2" />
      </g>
      <path
        d="M96 123 90 56Q89 46 100 46H138L153 56H217Q229 56 228 69L222 124Q222 135 211 135H106Q96 135 96 123Z"
        fill="url(#tab)"
      />
      <g className="papers" filter="url(#shadow)">
        <g transform="translate(87 43) rotate(-18)">
          <rect width="60" height="83" rx="9" fill="url(#paper)" stroke="white" strokeWidth="2" />
          <path d="M21 39V17L42 14V35" stroke="#9764fa" strokeWidth="5" strokeLinejoin="round" />
          <path d="M21 19 42 16" stroke="#9764fa" strokeWidth="6" />
          <g fill="#9764fa">
            <ellipse cx="16" cy="39" rx="7.6" ry="6" />
            <ellipse cx="37" cy="35" rx="7.6" ry="6" />
          </g>
        </g>
        <g transform="translate(180 23) rotate(18)">
          <rect width="60" height="80" rx="9" fill="url(#paper)" stroke="white" strokeWidth="2" />
          <circle cx="31" cy="29" r="16.5" fill="#ff7460" />
          <path d="M27 21 39 29 27 37Z" fill="white" />
        </g>
        <g transform="translate(125 11) rotate(-3 34 48)" filter="url(#shadow)">
          <rect width="68" height="90" rx="10" fill="url(#paper)" stroke="white" strokeWidth="2" />
          <rect x="10" y="11" width="48" height="39" rx="6" fill="#c5e8ff" />
          <circle cx="45" cy="22" r="5" fill="#ffbb44" />
          <path d="M10 43 22 30Q25 27 28 30L48 50H16Q10 50 10 43" fill="#22bb96" />
          <path d="M26 50 43 34Q46 31 49 34L58 43Q58 50 52 50" fill="#0ca285" />
          <path d="M13 60H54M13 69H43" stroke="#b6cdfd" strokeWidth="5" strokeLinecap="round" />
        </g>
      </g>
      <g filter="url(#shadow)">
        <path
          d="M87 81Q86 71 96 71H145Q149 71 154 74L161 79H224Q234 79 232 90L224 126Q222 136 211 136H108Q98 136 96 126Z"
          fill="url(#front)"
          stroke="#a2d3ff"
          strokeWidth="1.6"
        />
        <path
          d="M160 119V92M148 104 160 92 172 104"
          stroke="white"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="6"
        />
      </g>
    </svg>
  )
}
