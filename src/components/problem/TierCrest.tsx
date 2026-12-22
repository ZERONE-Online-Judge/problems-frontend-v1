import { useId } from 'react';

const colors = {
  플래티넘: {
    top: '#008973',
    bottom: '#00484b',
    light: '#aaffed',
    rim: '#0ad7ac',
    shade: '#008977',
  },
  다이아: {
    top: '#1677db',
    bottom: '#103488',
    light: '#ddfcff',
    rim: '#56deff',
    shade: '#1660d7',
  },
  루비: {
    top: '#dc184f',
    bottom: '#770930',
    light: '#fff0ce',
    rim: '#ff6987',
    shade: '#d71144',
  },
  마스터: {
    top: '#8047eb',
    bottom: '#341171',
    light: '#fffad0',
    rim: '#ffc638',
    shade: '#c07610',
  },
};

type Crest = keyof typeof colors;

const sides = {
  다이아: (
    <>
      <path d="M4 7 1 1l-3 7 5 9z" fill="#1697ee" />
      <path d="M1 1-2 8l4.5 2z" fill="#6edfff" />
      <path d="M-2 8 1 6l1.5 4z" fill="#dcfbff" />
    </>
  ),
  루비: (
    <>
      <path d="M4 8-3.5 1l.8 7 3.2 3.4-3.2-.9 2.4 5 6.4 4.2z" fill="#c20f42" />
      <path
        d="M-3.5 1 4 6.5 3.6 12-2 6.5zM-2.7 10.5 3.6 13l1 4.5z"
        fill="#ff4567"
      />
      <path d="M-3.5 1 4 6.5 4 8zM-2.7 10.5 4 13l-.3 1.2z" fill="#ffaf83" />
    </>
  ),
  마스터: (
    <>
      <path
        d="M5 8-5 1l1.1 6L0 10l-4.3-1 1.9 5 4.1 2.2-3 .3L4 21l4-1.2z"
        fill="#5725bd"
      />
      <path
        d="M-5 1 5 5v7L-3 5zm.7 8 8.8 3.2 1 4.5zm3 7.5 6-1 2 4z"
        fill="#9b64ff"
      />
      <path
        d="M-5 1 5 5l-.3 1.8-8.2-4zm.7 8 8.8 3.2v1.5zm3 7.5 6-1 .8 1.5z"
        fill="#ffcf55"
      />
    </>
  ),
};

const glint = 'M0-3.4.8-.8 3.4 0 .8.8 0 3.4-.8.8-3.4 0-.8-.8Z';

export function TierCrest({ tier }: { tier: Crest }) {
  const id = useId();
  const c = colors[tier];
  const wing = tier !== '플래티넘' && sides[tier];
  const rim = 'url(#' + id + '-rim)';
  return (
    <g>
      <defs>
        <linearGradient id={id + '-face'} x2="0" y2="1">
          <stop stopColor={c.top} />
          <stop offset="1" stopColor={c.bottom} />
        </linearGradient>
        <linearGradient id={id + '-rim'} x1="0" y1="0" x2=".45" y2="1">
          <stop stopColor={c.shade} />
          <stop offset=".28" stopColor={c.light} />
          <stop offset=".5" stopColor={c.rim} />
          <stop offset=".69" stopColor={c.shade} />
          <stop offset=".88" stopColor={c.rim} />
          <stop offset="1" stopColor={c.light} />
        </linearGradient>
      </defs>
      {wing && (
        <>
          {wing}
          <g transform="translate(22 0) scale(-1 1)">{wing}</g>
        </>
      )}
      <path
        d="M11 .2 21.4 3.8v8.7L19 18l-8 5.6L3 18 .6 12.5V3.8z"
        stroke={c.shade}
        strokeWidth=".6"
        fill={rim}
      />
      <path
        d="M11 2.1 19.6 5v7.2l-2 4.6-6.6 4.6-6.6-4.6-2-4.6V5z"
        fill={'url(#' + id + '-face)'}
      />
      <path
        d="M11 2.1 2.4 5v7.2L5.6 7l5.4-1.7L16.4 7l3.2-2z"
        fill="white"
        opacity=".2"
      />
      <path
        d="M2.4 12.2 4.4 16.8 11 21.4l6.6-4.6 2-4.6-4.1 4.1L11 18.8l-4.5-2.5z"
        fill={c.rim}
        opacity=".46"
      />
      {tier === '플래티넘' && (
        <path d={glint} transform="translate(18.5 4) scale(.8)" fill="white" />
      )}
      {tier === '다이아' && (
        <>
          <path d="m11-2.8 4.6 4-4.6 3.6-4.6-3.6z" fill="#1876e2" />
          <path d="m11-2.8 4.6 4H6.4z" fill="#64e0ff" />
          <path d="m11-2.8 1.7 4L11 4.8 9.3 1.2Z" fill="#ddfcff" />
          <path
            d={glint}
            transform="translate(19.7 4.9) scale(.75)"
            fill="white"
          />
        </>
      )}
      {tier === '루비' && (
        <>
          <path
            d="M4 1.4 8.2 2 11-2.9 13.8 2l4.2-.6-3 3.4L11 3.7 7 4.8z"
            fill="#bc123b"
          />
          <path d="m11-2.9 3.2 4.5L11 5.3 7.8 1.6Z" fill="#ffbc6c" />
          <path d="M11-1.2 12.8 1.6 11 4 9.2 1.6Z" fill="#ff2252" />
          <path
            d={glint}
            transform="translate(2.1 4.8) scale(.75)"
            fill="#fffaca"
          />
        </>
      )}
      {tier === '마스터' && (
        <>
          <path
            d="M3-2.6 8 0l3-5.2L14 0l5-2.6-1.7 6.8L11 3.1 4.7 4.2Z"
            fill={rim}
            stroke="#ad5a08"
            strokeWidth=".55"
          />
          <path
            d="M3-2.6 8 0 5.6 1.6zm16 0L14 0l2.4 1.6zM11-5.2 8 0l3-1.2 3 1.2z"
            fill="#ffeb8c"
          />
          <path
            d="M11-2.3 13.1.4 11 3.4 8.9.4Z"
            fill="#6521ba"
            stroke="#fff6af"
            strokeWidth=".6"
          />
          <path d="m11 17.6 3.8 3.4-3.8 4.6L7.2 21Z" fill={rim} />
          <path d="m11 19.4 1.7 1.8-1.7 2.2-1.7-2.2Z" fill="#722bec" />
          <path
            d={glint}
            transform="translate(19.8 4.8) scale(.8)"
            fill="#fffbd5"
          />
        </>
      )}
    </g>
  );
}
