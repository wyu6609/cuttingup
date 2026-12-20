export function Wordmark() {
  return (
    <svg className="wordmark" viewBox="0 0 568 226" role="img" aria-label="Cutting Up">
      <defs>
        <linearGradient id="speed" x2="1" y2="0">
          <stop stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      <g transform="translate(52 2) skewX(-13) scale(.97 1)">
        <g fill="white">
          <path d="M17 0H65L78 13V37H49V24H30V76H49V62H78V86L64 100H13L0 87V17Z" />
          <path d="M84 0H114V76H134V0H164V86L150 100H98L84 86Z" />
          <path d="M170 0H247V25H224V100H193V25H170Z" />
          <path d="M252 0H329V25H306V100H275V25H252Z" />
          <path d="M335 0H365V100H335Z" />
          <path
            d="M372 0H400L426 48V0H453V100H425L399 51V100H372Z"
            transform="translate(0 0) scale(1 1)"
          />
        </g>
        <path
          fill="#fff"
          d="M466 0H519L532 13V33H504V23H481V77H504V65H493V45H532V86L518 100H464L451 87V15Z"
          transform="translate(66 0) scale(.87 1)"
        />
      </g>
      <g fill="currentColor" transform="translate(27 110) skewX(-13)">
        <path d="M0 0H42V86H77V0H119V98L101 115H18L0 98Z" />
        <path fillRule="evenodd" d="M128 0H231L248 17V66L231 83H170V115H128ZM170 28V55H207V28Z" />
        <g fill="url(#speed)">
          <path d="M261 0H523L501 15L261 29Z" />
          <path d="M261 43H476L455 57L261 72Z" />
          <path d="M261 86H424L401 101L261 115Z" />
        </g>
      </g>
    </svg>
  )
}

export function Brand() {
  return (
    <span className="brand">
      <svg width="43" height="26" viewBox="0 0 46 27" fill="currentColor" aria-hidden="true">
        <path d="M10 0h9l-3 9H7zm18 0h9l-3 9h-9zM16 9h9l-3 9h-9zm18 0h9l-3 9h-9zM4 18h9l-3 9H1zm18 0h9l-3 9h-9z" />
      </svg>
      <b>PEARL</b> ARCADE
    </span>
  )
}
