(function () {
  const T = App.T;
  // Pictures: flat illustrations with a dark outline (viewBox 48). Each unique; order = identity.
  const R = '#D6453D', O = '#EE8E33', Y = '#F2C641', G = '#4E9F5E', TE = '#2E9C9A', B = '#3A78C9', P = '#7B5CC8', K = '#E0679A', C = '#F6EBD3', WD = '#D9A86C', WDD = '#A8743F', TC = '#C8643B';
  const HL = (d) => '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>';
  const SYM = [
    // apple
    '<path d="M24 16c-4-3-13-3-15 5-2 9 3 19 10 20 2 .3 3-.6 5-.6s3 .9 5 .6c7-1 12-11 10-20-2-8-11-8-15-5z" fill="' + R + '"/><path d="M24 16c0-4 1-7 3-9" fill="none"/><path d="M26 12c3-4 9-5 11-2-3 3-8 4-11 2z" fill="' + G + '"/>' + HL('M14 23c0-3 2-5 4-6'),
    // pear
    '<path d="M24 8c-3 0-4.5 3-4.5 7 0 4-8.5 7-8.5 16 0 7 6 11 13 11s13-4 13-11c0-9-8.5-12-8.5-16 0-4-1.5-7-4.5-7z" fill="#A6C64F"/><path d="M24 8V4" fill="none"/><path d="M25 7c2-3 6-3 8-1-2 2-6 3-8 1z" fill="' + G + '"/>' + HL('M16 31c0-3 1-5 3-7'),
    // cherries
    '<path d="M16 28c2-9 6-15 12-19M32 30c-1-9-2-15-4-21" fill="none"/><path d="M28 9c4-4 10-3 12 0-4 3-9 3-12 0z" fill="' + G + '"/><circle cx="15" cy="34" r="7.5" fill="' + R + '"/><circle cx="32" cy="36" r="7.5" fill="' + R + '"/>' + HL('M11.5 32.5a3.5 3.5 0 0 1 3-3') + HL('M28.5 34.5a3.5 3.5 0 0 1 3-3'),
    // lemon
    '<path d="M7 27c0-8 8-15 17-15s17 7 17 15-8 13-17 13S7 35 7 27z" transform="rotate(-18 24 26)" fill="' + Y + '"/><path d="M6 31l-2 2M42 21l2-2" fill="none"/><path d="M30 11c2-4 7-5 10-3-2 3-7 4-10 3z" fill="' + G + '"/>' + HL('M13 26c1-4 4-7 8-8'),
    // strawberry
    '<path d="M24 42c-8-3-14-13-13-20 1-5 7-6 13-6s12 1 13 6c1 7-5 17-13 20z" fill="' + R + '"/><path d="M14 16l5 1 2-6 3 5 3-5 2 6 5-1-3 5H17z" fill="' + G + '"/><g fill="' + Y + '" stroke="none"><ellipse cx="18" cy="25" rx="1" ry="1.5"/><ellipse cx="24" cy="23" rx="1" ry="1.5"/><ellipse cx="30" cy="25" rx="1" ry="1.5"/><ellipse cx="21" cy="31" rx="1" ry="1.5"/><ellipse cx="27" cy="31" rx="1" ry="1.5"/><ellipse cx="24" cy="37" rx="1" ry="1.5"/></g>',
    // grapes
    '<path d="M24 14c0-4 1-6 3-8" fill="none"/><path d="M26 11c4-3 9-2 11 1-4 2-8 2-11-1z" fill="' + G + '"/><g fill="' + P + '"><circle cx="16.5" cy="19" r="5"/><circle cx="24" cy="18" r="5"/><circle cx="31.5" cy="19" r="5"/><circle cx="20" cy="27" r="5"/><circle cx="28" cy="27" r="5"/><circle cx="24" cy="35" r="5"/></g>' + HL('M14.5 18a2 2 0 0 1 2-2') + HL('M22 17a2 2 0 0 1 2-2'),
    // watermelon
    '<path d="M5 17h38a19 19 0 0 1-38 0z" fill="' + G + '"/><path d="M9.5 17h29a14.5 14.5 0 0 1-29 0z" fill="' + R + '" stroke="none"/><path d="M9.5 17a14.5 14.5 0 0 0 29 0" fill="none" stroke="#F3E3C0" stroke-width="2"/><g fill="#231F2A" stroke="none"><ellipse cx="17" cy="22" rx="1.2" ry="1.8"/><ellipse cx="24" cy="26" rx="1.2" ry="1.8"/><ellipse cx="31" cy="22" rx="1.2" ry="1.8"/><ellipse cx="24" cy="20" rx="1.2" ry="1.8"/></g>',
    // carrot
    '<path d="M31 15c-3-1-6 0-8 2L9 39c-1 2 0 3 2 2l22-14c2-2 3-5 2-8-.6-2-2-3.4-4-4z" fill="' + O + '"/><path d="M20 24l3 2M15 31l3 2M25 20l2 2" fill="none"/><path d="M33 15c-1-5 0-8 2-10M34 16c3-3 6-4 9-3M35 17c4 0 6 1 8 4" fill="none" stroke="' + G + '" stroke-width="3"/>',
    // fish
    '<path d="M6 24c6-8 18-11 27-3l9-6v18l-9-6c-9 8-21 5-27-3z" fill="' + B + '"/><path d="M19 17c3 2 4 5 3 7" fill="none"/><circle cx="13" cy="22.5" r="1.8" fill="#231F2A" stroke="none"/><path d="M24 28c2 2 5 3 7 2" fill="none"/>' + HL('M14 18c2-1 4-1.5 6-1.5'),
    // bird
    '<path d="M11 22l-6-4 1 8z" fill="' + O + '"/><circle cx="22" cy="26" r="12" fill="' + Y + '"/><path d="M33 22l8 3-8 3z" fill="' + O + '"/><path d="M13 27c5-1 9 1 10 6-5 2-10 0-10-6z" fill="' + O + '"/><circle cx="27" cy="22" r="1.9" fill="#231F2A" stroke="none"/><path d="M19 38v4M25 38v4" fill="none"/>' + HL('M15 20a8 8 0 0 1 4-4'),
    // ladybird
    '<path d="M18 13c0-3 2-5 6-5s6 2 6 5" fill="#231F2A"/><path d="M20 9l-3-4M28 9l3-4" fill="none"/><circle cx="24" cy="28" r="14" fill="' + R + '"/><path d="M24 14v28" fill="none"/><g fill="#231F2A" stroke="none"><circle cx="17" cy="23" r="2.6"/><circle cx="31" cy="23" r="2.6"/><circle cx="18" cy="33" r="2.2"/><circle cx="30" cy="33" r="2.2"/></g>' + HL('M14 25a10 10 0 0 1 3-7'),
    // mushroom
    '<path d="M18 27h12l1.5 12c0 2-3 3-7.5 3s-7.5-1-7.5-3z" fill="' + C + '"/><path d="M6 27c0-11 8-18 18-18s18 7 18 18z" fill="' + R + '"/><g fill="#fff" stroke="none"><circle cx="16" cy="18" r="2.6"/><circle cx="27" cy="15" r="2.2"/><circle cx="34" cy="22" r="2.4"/><circle cx="22" cy="23" r="1.8"/></g>',
    // potted cactus
    '<path d="M20 30V13a4 4 0 0 1 8 0v17z" fill="' + G + '"/><path d="M20 23h-3a3 3 0 0 1-3-3v-4a2 2 0 0 1 4 0v3h2M28 20h2v-3a2 2 0 0 1 4 0v3a4 4 0 0 1-4 4h-2" fill="' + G + '"/><path d="M24 13v14" fill="none" stroke="#2F7140" stroke-width="1.4"/><path d="M14 33h20l-2.5 10h-15z" fill="' + TC + '"/><path d="M12 29h24v5H12z" fill="' + TC + '"/>',
    // house
    '<path d="M12 22h24v19H12z" fill="' + C + '"/><path d="M7 23L24 8l17 15z" fill="' + R + '"/><path d="M20 41V31h8v10z" fill="' + B + '"/><path d="M29 25h4v4h-4zM15 25h4v4h-4z" fill="' + Y + '"/><path d="M31 9h4v8l-4-3.5z" fill="' + WDD + '"/>',
    // key
    '<circle cx="15" cy="24" r="9" fill="' + Y + '"/><circle cx="15" cy="24" r="3.2" fill="#FBF6EA"/><path d="M23.5 21h19v6h-3v5h-4.5v-5h-3v4h-4.5v-4h-4z" fill="' + Y + '"/>' + HL('M10 21a5.5 5.5 0 0 1 3-3'),
    // mug
    '<path d="M33 21h3a5.5 5.5 0 0 1 0 11h-3" fill="none" stroke-width="3.2"/><path d="M11 17h22v18a6 6 0 0 1-6 6H17a6 6 0 0 1-6-6z" fill="' + B + '"/><path d="M11 22h22" fill="none"/><path d="M18 5c-2 2 2 4 0 7M25 5c-2 2 2 4 0 7" fill="none" stroke-width="1.8" opacity=".6"/>' + HL('M15 27v7'),
    // sailboat
    '<path d="M25 6v26" fill="none"/><path d="M27 9l12 21H27z" fill="' + C + '"/><path d="M23 12v18H13z" fill="' + Y + '"/><path d="M7 32h34l-5 9H12z" fill="' + R + '"/><path d="M3 44c4-2 6-2 9 0s6 2 9 0 6-2 9 0 6 2 9 0 5-2 6-1" fill="none" stroke="' + B + '" stroke-width="2.4"/>',
    // balloon
    '<path d="M24 35c2 3-2 5 0 8s-1 4-1 4" fill="none" stroke-width="1.6"/><path d="M24 5c-8 0-13 6-13 13 0 8 8 15 13 17 5-2 13-9 13-17 0-7-5-13-13-13z" fill="' + K + '"/><path d="M21.5 37.5h5l-2.5-3z" fill="' + K + '"/>' + HL('M16 16a8 8 0 0 1 5-6'),
    // sunflower
    '<path d="M24 34v10" fill="none" stroke="' + G + '" stroke-width="3.2"/><path d="M24 40c3-4 7-4 9-3-2 3-6 4-9 3z" fill="' + G + '"/><g fill="' + Y + '">' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => '<ellipse cx="24" cy="10" rx="4.4" ry="7" transform="rotate(' + a + ' 24 21)"/>').join('') + '</g><circle cx="24" cy="21" r="7" fill="' + WDD + '"/><g fill="#6E4A2C" stroke="none"><circle cx="22" cy="19" r="1"/><circle cx="26" cy="20" r="1"/><circle cx="23" cy="24" r="1"/></g>',
    // owl
    '<path d="M12 14l3 6M36 14l-3 6" fill="none"/><path d="M12 13l5 4h14l5-4v19c0 6-5 10-12 10s-12-4-12-10z" fill="' + WD + '"/><path d="M17 33c2 4 5 5 7 5s5-1 7-5c-2-2-5-3-7-3s-5 1-7 3z" fill="' + C + '" stroke="none"/><circle cx="19" cy="24" r="5" fill="#fff"/><circle cx="29" cy="24" r="5" fill="#fff"/><circle cx="19.5" cy="24.5" r="2.2" fill="#231F2A" stroke="none"/><circle cx="28.5" cy="24.5" r="2.2" fill="#231F2A" stroke="none"/><path d="M22.5 28.5h3L24 31z" fill="' + O + '"/>',
  ];
  // Soft background tile per picture.
  const TINTS = [R, G, R, Y, K, P, G, O, B, Y, R, R, G, B, Y, B, TE, K, Y, WD];
  // Extra theme sets in the same style (viewBox 48, dark outline). Each theme has 18 pictures (enough for 6×6).
  const DK = '#231F2A', SK = '#F2C9A0', GR = '#9AA3AE', NV = '#22324F', BR = '#8A5A33', WH = '#FBF6EA';
  const eye = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 1.8) + '" fill="' + DK + '" stroke="none"/>';
  const THEMES = {
    animals: { name: T('Animals', 'Dieren'), sym: [
      // cat
      '<path d="M10 22L9 7l10 7h10l10-7-1 15c3 4 3 9 1 12-3 6-9 8-15 8s-12-2-15-8c-2-3-2-8 1-12z" fill="' + O + '"/><path d="M12 11l2 6M36 11l-2 6" fill="none"/>' + eye(18, 26) + eye(30, 26) + '<path d="M22 31h4l-2 2.5zM24 33.5v2M24 35.5c-1.5 1.5-3.5 1.5-5 0M24 35.5c1.5 1.5 3.5 1.5 5 0M8 30l7 1M8 35l7-1M40 30l-7 1M40 35l-7-1" fill="' + K + '"/>',
      // dog
      '<path d="M14 14c-6 0-9 6-8 14 1 4 4 5 6 3l3-12z" fill="' + BR + '"/><path d="M34 14c6 0 9 6 8 14-1 4-4 5-6 3l-3-12z" fill="' + BR + '"/><path d="M13 20c0-6 5-10 11-10s11 4 11 10v10c0 7-5 11-11 11s-11-4-11-11z" fill="' + WD + '"/><path d="M18 33c0-4 3-5 6-5s6 1 6 5-3 7-6 7-6-3-6-7z" fill="' + C + '"/>' + eye(19, 23) + eye(29, 23) + '<path d="M21.5 30h5l-2.5 3z" fill="' + DK + '"/><path d="M24 33v2.5c-1 1.5-3 1.5-4 .5M24 35.5c1 1.5 3 1.5 4 .5" fill="none"/>',
      // rabbit
      '<path d="M17 18c-3-6-4-13-1-14s6 6 6 12zM31 18c3-6 4-13 1-14s-6 6-6 12z" fill="' + WH + '"/><path d="M17.5 14c-1-3-1.5-6-.5-7M30.5 14c1-3 1.5-6 .5-7" fill="none" stroke="' + K + '" stroke-width="2"/><path d="M11 30c0-8 6-13 13-13s13 5 13 13-6 12-13 12-13-4-13-12z" fill="' + WH + '"/>' + eye(19, 28) + eye(29, 28) + '<path d="M22 33h4l-2 2z" fill="' + K + '"/><path d="M24 35v2M21 39h6M14 34l4-.5M34 34l-4-.5" fill="none"/>',
      // pig
      '<path d="M12 16l2-8 7 5zM36 16l-2-8-7 5z" fill="' + K + '"/><circle cx="24" cy="26" r="15" fill="#F2A7BF"/><ellipse cx="24" cy="30" rx="7" ry="5" fill="' + K + '"/><g fill="' + DK + '" stroke="none"><ellipse cx="21.5" cy="30" rx="1.3" ry="2"/><ellipse cx="26.5" cy="30" rx="1.3" ry="2"/></g>' + eye(17, 21) + eye(31, 21) + HL('M13 22a11 11 0 0 1 5-8'),
      // mouse
      '<circle cx="12" cy="15" r="8" fill="' + GR + '"/><circle cx="36" cy="15" r="8" fill="' + GR + '"/><circle cx="12" cy="15" r="4.2" fill="#F2A7BF" stroke="none"/><circle cx="36" cy="15" r="4.2" fill="#F2A7BF" stroke="none"/><path d="M11 26c0-7 6-11 13-11s13 4 13 11c0 8-8 16-13 16s-13-8-13-16z" fill="' + GR + '"/>' + eye(19, 26) + eye(29, 26) + '<circle cx="24" cy="35" r="2.4" fill="' + K + '"/><path d="M14 33l7 1M14 38l7-2M34 33l-7 1M34 38l-7-2" fill="none" stroke-width="1.4"/>',
      // bear
      '<circle cx="12" cy="13" r="6" fill="' + WDD + '"/><circle cx="36" cy="13" r="6" fill="' + WDD + '"/><circle cx="24" cy="26" r="15" fill="' + WDD + '"/><ellipse cx="24" cy="32" rx="7.5" ry="6" fill="' + WD + '"/><path d="M20.5 29.5h7L24 33z" fill="' + DK + '"/><path d="M24 33v2c-1 1.5-3 1.5-4 .5M24 35c1 1.5 3 1.5 4 .5" fill="none"/>' + eye(18, 23) + eye(30, 23),
      // fox
      '<path d="M7 10l11 8h12l11-8-2 14-15 19L9 24z" fill="' + O + '"/><path d="M11 25l13 18 13-18-6 2c-2 4-4 6-7 6s-5-2-7-6z" fill="' + WH + '"/><path d="M11 14l4 4M37 14l-4 4" fill="none"/>' + eye(18, 25) + eye(30, 25) + '<circle cx="24" cy="39" r="2.4" fill="' + DK + '"/>',
      // frog
      '<circle cx="15" cy="15" r="7" fill="' + G + '"/><circle cx="33" cy="15" r="7" fill="' + G + '"/><circle cx="15" cy="15" r="3.6" fill="#fff"/><circle cx="33" cy="15" r="3.6" fill="#fff"/>' + eye(15.5, 15.5) + eye(32.5, 15.5) + '<path d="M6 30c0-8 8-12 18-12s18 4 18 12-8 12-18 12S6 38 6 30z" fill="' + G + '"/><path d="M13 30c4 5 18 5 22 0" fill="none"/><g fill="#2F7140" stroke="none"><circle cx="12" cy="36" r="1.4"/><circle cx="36" cy="36" r="1.4"/></g>',
      // turtle
      '<path d="M37 26c3-2 7-1 8 2s-2 5-5 4" fill="' + G + '"/><path d="M10 34l-2 6h6M33 34l2 6h-6M17 35l-1 5h5M28 35l1 5h-5" fill="' + G + '"/><path d="M5 34c0-12 8-19 18-19s18 7 18 19z" fill="#6E8E3A"/><path d="M11 34c1-6 3-10 6-12M23 15v19M35 34c-1-6-3-10-6-12M7 27h32" fill="none" stroke="#3F5A20" stroke-width="1.6"/>' + eye(41, 27.5, 1.3),
      // snail
      '<path d="M4 39c4-1 8-1 12-1h22c3 0 4-3 4-7v-8" fill="' + Y + '"/><path d="M42 23c0-3 1-6 1-9M42 23c-1-3-3-6-4-8" fill="none"/><circle cx="43" cy="13" r="1.6" fill="' + DK + '" stroke="none"/><circle cx="37.5" cy="14" r="1.6" fill="' + DK + '" stroke="none"/><circle cx="21" cy="25" r="13" fill="' + TC + '"/><path d="M21 25c0-3 4-3 4 0 0 5-8 5-8 0 0-7 12-7 12 0" fill="none"/><path d="M3 41h40" fill="none" stroke-width="1.4"/>',
      // bee
      '<ellipse cx="17" cy="13" rx="7" ry="5" fill="#CFE6EE" transform="rotate(-25 17 13)"/><ellipse cx="31" cy="13" rx="7" ry="5" fill="#CFE6EE" transform="rotate(25 31 13)"/><ellipse cx="24" cy="28" rx="14" ry="11" fill="' + Y + '"/><path d="M18 18v20M25 17v22M32 18.5v19" fill="none" stroke="' + DK + '" stroke-width="3.4"/><path d="M38 28l5 0" fill="none"/>' + eye(13, 26, 1.5) + '<path d="M9 21l-3-5M12 19l-1-5" fill="none"/>',
      // butterfly
      '<path d="M24 22c-4-9-12-13-17-10-4 3-1 11 7 12-7 2-8 9-4 12 4 2 11-2 14-10z" fill="' + P + '"/><path d="M24 22c4-9 12-13 17-10 4 3 1 11-7 12 7 2 8 9 4 12-4 2-11-2-14-10z" fill="' + P + '"/><g fill="' + Y + '"><circle cx="13" cy="17" r="2.6"/><circle cx="35" cy="17" r="2.6"/><circle cx="14" cy="31" r="2"/><circle cx="34" cy="31" r="2"/></g><path d="M24 14v22" fill="none" stroke-width="3.4"/><path d="M24 14c-1-4-3-6-5-7M24 14c1-4 3-6 5-7" fill="none"/>',
      // penguin
      '<path d="M24 5c-8 0-12 7-12 16v11c0 6 5 10 12 10s12-4 12-10V21c0-9-4-16-12-16z" fill="' + NV + '"/><path d="M24 13c-5 0-7 4-7 9v10c0 5 3 7 7 7s7-2 7-7V22c0-5-2-9-7-9z" fill="' + WH + '"/>' + eye(20.5, 19) + eye(27.5, 19) + '<path d="M21.5 23h5L24 26.5z" fill="' + O + '"/><path d="M16 43h7M25 43h7" fill="none" stroke="' + O + '" stroke-width="3"/><path d="M12 22l-5 9 5 1M36 22l5 9-5 1" fill="' + NV + '"/>',
      // elephant
      '<path d="M15 14c-8-2-12 4-11 10s6 9 11 7z" fill="' + GR + '"/><path d="M33 14c8-2 12 4 11 10s-6 9-11 7z" fill="' + GR + '"/><path d="M14 22c0-8 5-12 10-12s10 4 10 12c0 5-3 8-5 9v8c0 3 2 4 4 3" fill="' + GR + '"/><path d="M14 22c0 5 2 8 5 9h10" fill="none"/><path d="M19 31v8c0 3 2 4 5 4s5-2 5-4" fill="none"/>' + eye(19.5, 21) + eye(28.5, 21) + HL('M17 16a7 7 0 0 1 4-3'),
      // whale
      '<path d="M4 26c0-8 9-12 19-12 11 0 17 7 17 14 0 6-5 10-14 10H12c-5 0-8-6-8-12z" fill="' + B + '"/><path d="M40 28c2-5 6-7 6-11-4 0-6 3-7 5-1-3-4-5-7-4 2 3 5 6 8 10" fill="' + B + '"/><path d="M8 31c6 4 16 4 26 0" fill="none"/>' + eye(13, 24) + '<path d="M22 13c0-3-2-6-4-7M22 13c0-3 2-6 4-7M22 13V7" fill="none" stroke="#7DB8F5" stroke-width="2.2"/>',
      // snake
      '<path d="M9 40c-3 0-4-4 0-5h23c5 0 6-7 0-7H16c-6 0-7-8 0-8h16c4 0 5-5 1-6" fill="none" stroke="' + DK + '" stroke-width="8.5"/><path d="M9 40c-3 0-4-4 0-5h23c5 0 6-7 0-7H16c-6 0-7-8 0-8h16c4 0 5-5 1-6" fill="none" stroke="' + G + '" stroke-width="5"/><ellipse cx="34" cy="12" rx="6" ry="4.5" fill="' + G + '"/>' + eye(35, 11, 1.3) + '<path d="M40 13l4 1-3 1" fill="none" stroke="' + R + '" stroke-width="1.6"/>',
      // chick
      '<path d="M8 34c2-8 8-12 16-12s14 4 16 12" fill="none"/><circle cx="24" cy="18" r="9" fill="' + Y + '"/><path d="M11 30c0-6 6-10 13-10s13 4 13 10-6 12-13 12-13-6-13-12z" fill="' + Y + '"/><path d="M17 30c4 0 7 2 7 5" fill="none"/>' + eye(21, 16) + eye(28, 16) + '<path d="M22.5 20h4L24.5 23z" fill="' + O + '"/><path d="M20 42v3M28 42v3M22 9c0-3 2-4 3-4" fill="none"/>',
      // hedgehog
      '<path d="M6 34L4 27l5-1-2-6 6 0-1-6 6 2 1-6 5 4 3-5 3 5 5-3 0 6 6-1-2 6 5 2-4 5 2 6z" fill="' + WDD + '"/><path d="M28 34c0-7 4-12 9-12 4 0 7 4 8 8l-3 2c-2 3-5 4-8 4z" fill="' + C + '"/><path d="M4 34h40" fill="none"/>' + eye(37, 27) + '<circle cx="44.5" cy="30.5" r="1.8" fill="' + DK + '"/>',
    ], tint: [O, WD, B, K, GR, WD, O, G, G, Y, Y, P, B, GR, B, G, Y, WD] },
    food: { name: T('Food', 'Eten'), sym: [
      // pizza slice
      '<path d="M6 12c11-5 25-5 36 0L24 44z" fill="' + Y + '"/><path d="M6 12c11-5 25-5 36 0l-2 4c-10-4-22-4-32 0z" fill="' + WD + '"/><g fill="' + R + '"><circle cx="18" cy="20" r="3.2"/><circle cx="29" cy="21" r="3.2"/><circle cx="24" cy="31" r="3"/></g><path d="M15 27l2 1M31 28l-1 2" fill="none" stroke="' + G + '" stroke-width="2"/>',
      // ice cream cone
      '<path d="M15 24h18l-9 21z" fill="' + WD + '"/><path d="M17 28l12 6M19 33l9-6M21 38l5-4" fill="none" stroke="' + WDD + '" stroke-width="1.4"/><circle cx="18" cy="19" r="7" fill="' + K + '"/><circle cx="30" cy="19" r="7" fill="#7FD37A"/><circle cx="24" cy="11" r="7" fill="' + C + '"/><circle cx="24" cy="4.5" r="2.4" fill="' + R + '"/>' + HL('M20 9a4 4 0 0 1 3-2'),
      // donut
      '<circle cx="24" cy="24" r="17" fill="' + WD + '"/><path d="M9 21c1-9 8-13 15-13s14 4 15 13c-2 2-3 0-5 2s-1 5-4 5-3-3-6-3-3 3-6 3-2-4-5-4-3 2-4-3z" fill="' + K + '"/><circle cx="24" cy="22" r="5" fill="#FBF6EA"/><g stroke="' + Y + '" stroke-width="2"><path d="M14 15l2 1M31 13l1 2M35 20l2-1M18 25l-1 2"/></g><g stroke="#7DB8F5" stroke-width="2"><path d="M22 12l2 0M28 16l1 2M13 20l2 1"/></g>',
      // hamburger
      '<path d="M7 21c0-8 8-12 17-12s17 4 17 12z" fill="' + WD + '"/><g fill="' + C + '" stroke="none"><ellipse cx="18" cy="14" rx="1" ry=".7"/><ellipse cx="25" cy="12" rx="1" ry=".7"/><ellipse cx="31" cy="15" rx="1" ry=".7"/></g><path d="M5 23c4 3 7-1 10 2s6-1 9 1 6-2 9 1 6-1 10-4v-2H5z" fill="' + G + '"/><path d="M6 25h36v5H6z" fill="#6E4A2C"/><path d="M6 30h36l-3 3H9z" fill="' + Y + '"/><path d="M7 33h34c0 5-7 8-17 8S7 38 7 33z" fill="' + WD + '"/>',
      // croissant
      '<path d="M5 30c2-9 8-14 13-15l3 15zM43 30c-2-9-8-14-13-15l-3 15z" fill="' + WD + '"/><path d="M14 33c0-12 4-21 10-21s10 9 10 21c-3 2-7 3-10 3s-7-1-10-3z" fill="' + O + '"/><path d="M19 16c2 6 2 13 1 19M29 16c-2 6-2 13-1 19" fill="none" stroke="' + WDD + '" stroke-width="1.6"/>',
      // cheese
      '<path d="M5 22l30-12 8 12z" fill="#F8DD7A"/><path d="M5 22h38v16H5z" fill="' + Y + '"/><g fill="#E0B23A"><circle cx="13" cy="30" r="3.5"/><circle cx="26" cy="33" r="2.5"/><circle cx="35" cy="27" r="3"/><ellipse cx="22" cy="17" rx="3" ry="1.4"/></g>',
      // fried egg
      '<path d="M8 25c-3-8 4-15 12-14 4-5 13-4 16 2 7 1 9 9 5 14 2 7-5 12-12 10-4 4-12 3-15-2-6 0-9-5-6-10z" fill="' + WH + '"/><circle cx="24" cy="25" r="7.5" fill="' + Y + '"/>' + HL('M20 23a4 4 0 0 1 3-3'),
      // cupcake
      '<path d="M12 27h24l-3 16H15z" fill="' + B + '"/><path d="M17 27l1 16M24 27v16M31 27l-1 16" fill="none" stroke="#22324F" stroke-width="1.4"/><path d="M10 27c-2-6 4-9 7-8 0-6 5-9 7-9s7 3 7 9c3-1 9 2 7 8z" fill="' + K + '"/><circle cx="24" cy="8" r="3" fill="' + R + '"/><g stroke="' + Y + '" stroke-width="2"><path d="M16 22l1 1M28 18l2 0M32 23l-1 1M21 16l1 1"/></g>',
      // lollipop
      '<path d="M24 26v20" fill="none" stroke="' + WD + '" stroke-width="3.2"/><circle cx="24" cy="17" r="13" fill="' + K + '"/><path d="M24 17c0-2 3-2 3 0 0 4-6 4-6 0 0-6 10-6 10 0 0 8-14 8-14 0 0-9 17-10 18-1" fill="none" stroke="#fff" stroke-width="2.6"/>',
      // baguette
      '<path d="M9 39c-4-4-3-8 2-12L33 8c5-4 9-3 10 1s-1 6-5 9L16 38c-3 3-5 3-7 1z" fill="' + WD + '"/><path d="M17 25l5 4M23 19l5 4M29 13l5 4" fill="none" stroke="' + WDD + '" stroke-width="2.2"/>' + HL('M12 31l3-3'),
      // fries
      '<path d="M15 20l-1-12 4 1 1 11M20 20V5l4 0v15M26 20l1-13 4 1-1 12M31 21l3-10 3 1-2 9" fill="' + Y + '"/><path d="M11 19h26l-4 24H15z" fill="' + R + '"/><path d="M17 26c2 2 5 3 7 3s5-1 7-3" fill="none" stroke="#fff" stroke-width="2"/><circle cx="20" cy="33" r="1" fill="#fff" stroke="none"/>',
      // slice of cake
      '<path d="M6 22l32-10 4 6v20H6z" fill="#F6E1B5"/><path d="M6 22l32-10 4 6z" fill="#fff"/><path d="M6 29h36M6 34h36" fill="none" stroke="' + K + '" stroke-width="2.6"/><circle cx="37" cy="10" r="4" fill="' + R + '"/><path d="M37 6c1-2 3-3 4-2" fill="none"/>',
      // cookie
      '<circle cx="24" cy="24" r="17" fill="' + WD + '"/><g fill="#6E4A2C"><circle cx="17" cy="17" r="2.6"/><circle cx="29" cy="15" r="2.2"/><circle cx="32" cy="26" r="2.6"/><circle cx="20" cy="30" r="2.4"/><circle cx="26" cy="34" r="1.8"/><circle cx="14" cy="25" r="1.6"/></g>' + HL('M11 20a13 13 0 0 1 5-7'),
      // tomato
      '<circle cx="24" cy="27" r="16" fill="' + R + '"/><path d="M24 13l-6-4 2 6-7 0 6 4M24 13l6-4-2 6 7 0-6 4M24 13v-6" fill="' + G + '"/>' + HL('M13 26a11 11 0 0 1 5-9'),
      // broccoli
      '<path d="M20 30l-3 14h14l-3-14z" fill="#A6C64F"/><circle cx="15" cy="22" r="8" fill="' + G + '"/><circle cx="33" cy="22" r="8" fill="' + G + '"/><circle cx="24" cy="15" r="9" fill="' + G + '"/><circle cx="24" cy="27" r="7" fill="' + G + '"/><path d="M24 30v12" fill="none" stroke="#2F7140" stroke-width="1.6"/>',
      // banana
      '<path d="M8 15c2 15 12 24 26 24 4 0 7-2 8-4-14 0-23-9-27-22z" fill="' + Y + '"/><path d="M8 15l-2-5 5 1 4 2" fill="' + WDD + '"/><path d="M42 35l2 1" fill="none" stroke-width="3"/><path d="M14 20c4 8 10 13 20 15" fill="none" stroke="#C99A1E" stroke-width="1.6"/>',
      // milk carton
      '<path d="M13 16l4-9h14l4 9v27H13z" fill="' + WH + '"/><path d="M13 16h22M31 7l4 9" fill="none"/><path d="M13 26h22v9H13z" fill="' + B + '"/><path d="M19 4h10v3H19z" fill="' + B + '"/><path d="M17 31c2-3 4-3 6 0s4 3 6 0" fill="none" stroke="#fff" stroke-width="1.8"/>',
      // pepper
      '<path d="M30 12c-6 0-10 4-12 12-2 9-6 14-11 17 9 1 17-3 21-11 3-6 5-12 2-18z" fill="' + R + '"/><path d="M30 12c1-4 4-6 7-6M28 13c2-2 5-2 7 0-1 2-4 3-7 2z" fill="' + G + '"/>' + HL('M22 22c-1 4-3 8-6 11'),
    ], tint: [Y, K, K, WD, O, Y, Y, B, K, WD, R, K, WD, R, G, Y, B, R] },
    space: { name: T('Space', 'Ruimte'), sym: [
      // rocket
      '<path d="M24 4c7 5 10 14 9 26H15c-1-12 2-21 9-26z" fill="' + WH + '"/><path d="M15 26l-6 8 2 5 5-5zM33 26l6 8-2 5-5-5z" fill="' + R + '"/><circle cx="24" cy="18" r="4.5" fill="' + B + '"/><path d="M18 30h12l-2 5h-8z" fill="' + GR + '"/><path d="M20 35l4 10 4-10z" fill="' + O + '"/><path d="M22 36l2 5 2-5z" fill="' + Y + '" stroke="none"/>',
      // ringed planet
      '<circle cx="24" cy="24" r="12" fill="' + O + '"/><path d="M14 19c4-1 9 0 13 2s8 2 9 1M13 27c5 1 10 0 14 2" fill="none" stroke="' + WDD + '" stroke-width="1.6"/><ellipse cx="24" cy="25" rx="22" ry="6" transform="rotate(-15 24 25)" fill="none" stroke="' + DK + '" stroke-width="5"/><ellipse cx="24" cy="25" rx="22" ry="6" transform="rotate(-15 24 25)" fill="none" stroke="' + Y + '" stroke-width="2.6"/><path d="M12 22a12 12 0 0 0 24 6" fill="none"/>',
      // crescent moon
      '<path d="M30 6a18 18 0 1 0 12 30A15 15 0 0 1 30 6z" fill="' + Y + '"/><g fill="#E0B23A" stroke="none"><circle cx="16" cy="22" r="2.5"/><circle cx="21" cy="33" r="2"/><circle cx="14" cy="30" r="1.4"/></g>' + eye(22, 21, 1.4) + '<path d="M17 27c2 2 5 2 7 0" fill="none"/>',
      // star
      '<path d="M24 4l5.8 12.4 13.6 1.6-10 9.4 2.6 13.4L24 34.2l-12 6.6 2.6-13.4-10-9.4 13.6-1.6z" fill="' + Y + '"/>' + eye(20, 22, 1.4) + eye(28, 22, 1.4) + '<path d="M21 27c2 1.5 4 1.5 6 0" fill="none"/>',
      // sun
      '<g fill="' + O + '">' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => '<path d="M24 2l4 8h-8z" transform="rotate(' + a + ' 24 24)"/>').join('') + '</g><circle cx="24" cy="24" r="12" fill="' + Y + '"/>' + HL('M16 22a8 8 0 0 1 5-6'),
      // comet
      '<path d="M30 20L6 8l8 10-8 4 10 2-6 10 14-6z" fill="#7DB8F5"/><path d="M28 21L12 14l5 6-5 3 7 1-3 6 10-5z" fill="#CFE6EE" stroke="none"/><circle cx="33" cy="26" r="9" fill="' + GR + '"/><g fill="#6B6372" stroke="none"><circle cx="30" cy="24" r="2"/><circle cx="36" cy="29" r="1.6"/></g>',
      // ufo
      '<path d="M15 21c0-6 4-10 9-10s9 4 9 10z" fill="#7DB8F5"/>' + HL('M18 19a6 6 0 0 1 3-4') + '<ellipse cx="24" cy="25" rx="19" ry="7" fill="' + GR + '"/><g fill="' + Y + '"><circle cx="13" cy="25" r="1.8"/><circle cx="24" cy="27" r="1.8"/><circle cx="35" cy="25" r="1.8"/></g><path d="M16 31l-4 11h24l-4-11" fill="' + Y + '" opacity=".45"/>',
      // astronaut helmet
      '<circle cx="24" cy="22" r="16" fill="' + WH + '"/><rect x="13" y="14" width="22" height="15" rx="7" fill="' + NV + '"/><path d="M17 18c2-2 5-2 7-1" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><path d="M12 36h24l2 8H10z" fill="' + GR + '"/><circle cx="9" cy="22" r="2.6" fill="' + R + '"/><circle cx="39" cy="22" r="2.6" fill="' + R + '"/>',
      // satellite
      '<path d="M3 15l10-6 7 11-10 6zM28 28l10-6 7 11-10 6z" fill="' + B + '"/><path d="M8 12l7 11M33 25l7 11M5 19l10-6M30 32l10-6" fill="none" stroke="#22324F" stroke-width="1.2"/><path d="M18 19l9-5 8 12-9 5z" fill="' + Y + '"/><path d="M22 11l-3-5M19 6l-3 1" fill="none"/><circle cx="16" cy="7" r="2" fill="' + R + '"/>',
      // telescope
      '<path d="M8 22l26-12 4 9-26 12z" fill="' + B + '"/><path d="M34 10l6-3 4 9-6 3z" fill="' + NV + '"/><path d="M5 23l3-1 4 9-3 1z" fill="' + Y + '"/><path d="M22 27l-6 16M24 27l2 16M23 27l-2 16" fill="none" stroke-width="2.4"/><path d="M14 44h14" fill="none"/>',
      // earth
      '<circle cx="24" cy="24" r="18" fill="' + B + '"/><path d="M12 13c4 0 6 2 6 5s-4 3-4 6 3 4 2 8c-3-1-8-6-9-11 1-3 3-6 5-8zM28 8c5 1 9 4 11 8-3 1-6-1-8 1s0 6-3 8-6-1-6-4 3-5 2-8 1-4 4-5zM30 33c3-1 7 0 8 2-2 3-5 5-9 6-1-3-1-6 1-8z" fill="' + G + '"/>' + HL('M10 22a14 14 0 0 1 4-8'),
      // meteorite
      '<path d="M13 10l14-3 12 8 3 13-8 12-15 1-10-10-1-13z" fill="#8D7B6A"/><g fill="#6E5E50"><circle cx="18" cy="17" r="3.4"/><circle cx="31" cy="15" r="2.6"/><circle cx="29" cy="29" r="4"/><circle cx="16" cy="31" r="2.2"/></g>' + HL('M12 21l2-6'),
      // alien
      '<path d="M18 9l-3-5M30 9l3-5" fill="none"/><circle cx="15" cy="4" r="2" fill="' + Y + '"/><circle cx="33" cy="4" r="2" fill="' + Y + '"/><path d="M24 8c-9 0-14 6-14 14s7 20 14 20 14-12 14-20-5-14-14-14z" fill="#7FD37A"/><ellipse cx="18" cy="23" rx="4" ry="5.5" transform="rotate(-25 18 23)" fill="' + DK + '"/><ellipse cx="30" cy="23" rx="4" ry="5.5" transform="rotate(25 30 23)" fill="' + DK + '"/><circle cx="17" cy="21" r="1.2" fill="#fff" stroke="none"/><circle cx="29" cy="21" r="1.2" fill="#fff" stroke="none"/><path d="M21 34c2 1 4 1 6 0" fill="none"/>',
      // mars
      '<circle cx="24" cy="24" r="17" fill="' + TC + '"/><g fill="#A8521A"><ellipse cx="17" cy="18" rx="4" ry="3"/><ellipse cx="30" cy="29" rx="5" ry="3.5"/><circle cx="29" cy="15" r="2"/><circle cx="16" cy="31" r="2.4"/></g><path d="M15 9c5-2 13-2 18 0" fill="none" stroke="#fff" stroke-width="2.4"/>',
      // constellation
      '<path d="M7 34l9-9 9 4 7-11 9-6M25 29l5 12" fill="none" stroke="#7DB8F5" stroke-width="1.8" stroke-dasharray="3 2.4"/><g fill="' + Y + '"><circle cx="7" cy="34" r="3"/><circle cx="16" cy="25" r="3.4"/><circle cx="25" cy="29" r="3"/><circle cx="32" cy="18" r="3.6"/><circle cx="41" cy="12" r="3"/><circle cx="30" cy="41" r="2.6"/></g>',
      // moon lander
      '<path d="M16 12h16l3 10H13z" fill="' + GR + '"/><circle cx="24" cy="17" r="3" fill="' + B + '"/><path d="M11 22h26v8H11z" fill="' + Y + '"/><path d="M13 30l-5 12M35 30l5 12M18 30l-2 6M30 30l2 6" fill="none" stroke-width="2.4"/><path d="M4 42h8M36 42h8" fill="none" stroke-width="2.4"/><path d="M24 12V6M21 6h6" fill="none"/>',
      // black hole
      '<circle cx="24" cy="24" r="19" fill="' + P + '"/><path d="M24 24c0-3 4-3 4 0 0 6-10 6-10 0 0-9 16-9 16 0 0 12-22 12-22 0 0-14 26-15 28-2" fill="none" stroke="#C9B8F0" stroke-width="2.2"/><circle cx="24" cy="24" r="4" fill="' + DK + '"/>',
      // shooting star
      '<path d="M4 40l18-14M8 44l16-12M12 46l14-11" fill="none" stroke="' + O + '" stroke-width="2.6"/><path d="M33 6l3.6 7.6 8.4 1-6.2 5.8 1.6 8.2L33 24.6l-7.4 4 1.6-8.2-6.2-5.8 8.4-1z" fill="' + Y + '"/>',
    ], tint: [R, O, Y, Y, O, B, B, NV, Y, B, G, GR, G, TC, B, Y, P, O] },
    traffic: { name: T('Traffic', 'Verkeer'), sym: [
      // car
      '<path d="M5 31v-6l5-2 5-8h16l6 8 6 2v6z" fill="' + R + '"/><path d="M17 17h6v6h-9zM26 17h4l5 6h-9z" fill="#CFE6EE"/><circle cx="14" cy="33" r="5" fill="' + DK + '"/><circle cx="34" cy="33" r="5" fill="' + DK + '"/><circle cx="14" cy="33" r="2" fill="' + GR + '" stroke="none"/><circle cx="34" cy="33" r="2" fill="' + GR + '" stroke="none"/><path d="M41 26h2" fill="none" stroke="' + Y + '" stroke-width="2.6"/>',
      // bicycle
      '<circle cx="12" cy="31" r="8" fill="none" stroke-width="3"/><circle cx="36" cy="31" r="8" fill="none" stroke-width="3"/><path d="M12 31l7-12h13l4 12M19 19l5 12h-12M24 31l8-12M17 15h5M32 19l-2-6h4" fill="none" stroke="' + B + '" stroke-width="3"/><path d="M12 31l7-12h13l4 12M19 19l5 12M24 31l8-12" fill="none" stroke="' + DK + '" stroke-width="1" opacity=".4"/>',
      // bus
      '<rect x="5" y="9" width="38" height="26" rx="4" fill="' + Y + '"/><path d="M8 13h8v9H8zM19 13h7v9h-7zM29 13h7v9h-7z" fill="#CFE6EE"/><path d="M38 13h3v15h-3z" fill="#CFE6EE"/><path d="M5 26h38" fill="none"/><circle cx="14" cy="36" r="4.5" fill="' + DK + '"/><circle cx="34" cy="36" r="4.5" fill="' + DK + '"/>',
      // train
      '<path d="M9 8h22v26H9z" fill="' + B + '"/><path d="M31 18h8v16h-8z" fill="' + R + '"/><path d="M12 12h7v8h-7zM22 12h6v8h-6z" fill="#CFE6EE"/><path d="M33 12h4v6h-4z" fill="' + DK + '"/><circle cx="15" cy="37" r="4.5" fill="' + DK + '"/><circle cx="27" cy="37" r="4.5" fill="' + DK + '"/><circle cx="37" cy="38" r="3.5" fill="' + DK + '"/><path d="M2 43h44" fill="none"/><path d="M35 9c0-3 3-4 5-3" fill="none" stroke="' + GR + '" stroke-width="2.4"/>',
      // aeroplane
      '<path d="M44 22c0-2-2-3-6-3H10L5 11H2l2 11-2 1 2 2 30 2c6 0 10-3 10-5z" fill="' + WH + '"/><path d="M26 19l-8-12h-5l4 12zM26 27l-8 12h-5l4-12z" fill="' + B + '"/><path d="M32 20h3M28 20h2M36 20h2" fill="none" stroke="' + B + '" stroke-width="2.4"/>',
      // traffic light
      '<path d="M22 40h4v6h-4z" fill="' + GR + '"/><rect x="15" y="3" width="18" height="38" rx="5" fill="' + NV + '"/><circle cx="24" cy="12" r="4.5" fill="' + R + '"/><circle cx="24" cy="22" r="4.5" fill="#6B6372"/><circle cx="24" cy="32" r="4.5" fill="#6B6372"/>',
      // stop sign
      '<path d="M24 40v7" fill="none" stroke="' + GR + '" stroke-width="3.4"/><path d="M16 4h16l11 11v16L32 42H16L5 31V15z" fill="' + R + '"/><path d="M17 8h14l8 8v14l-8 8H17l-8-8V16z" fill="none" stroke="#fff" stroke-width="1.8"/><text x="24" y="27.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="#fff" stroke="none" font-family="system-ui, sans-serif">STOP</text>',
      // give-way sign
      '<path d="M24 34v12" fill="none" stroke="' + GR + '" stroke-width="3.4"/><path d="M5 8h38L24 40z" fill="#fff"/><path d="M12 12h24L24 32z" fill="none" stroke="' + R + '" stroke-width="4.4"/>',
      // helicopter
      '<path d="M6 9h36M24 9v5" fill="none" stroke-width="2.6"/><path d="M10 24c0-6 5-10 13-10s13 4 13 10-5 9-13 9-13-3-13-9z" fill="' + O + '"/><path d="M23 16c5 0 9 3 10 8H23z" fill="#CFE6EE"/><path d="M10 24H3l-1-5 3 0 2 3" fill="' + O + '"/><path d="M15 33l-2 6h22l-2 6M17 39v-6M29 39v-6" fill="none"/>',
      // lorry
      '<path d="M3 10h26v22H3z" fill="' + B + '"/><path d="M29 18h9l6 7v7H29z" fill="' + R + '"/><path d="M32 21h5l4 5h-9z" fill="#CFE6EE"/><circle cx="11" cy="35" r="4.5" fill="' + DK + '"/><circle cx="35" cy="35" r="4.5" fill="' + DK + '"/><path d="M8 16h16M8 21h16" fill="none" stroke="#7DB8F5" stroke-width="2"/>',
      // tractor
      '<path d="M8 20h14l2-10h10l2 12h6v10H8z" fill="' + G + '"/><path d="M26 13h6l1 8h-8z" fill="#CFE6EE"/><path d="M12 20V12" fill="none" stroke-width="2.6"/><circle cx="14" cy="34" r="9" fill="' + DK + '"/><circle cx="14" cy="34" r="4" fill="' + Y + '"/><circle cx="38" cy="37" r="6" fill="' + DK + '"/><circle cx="38" cy="37" r="2.4" fill="' + Y + '"/>',
      // scooter
      '<path d="M30 7l5 30H13" fill="none" stroke="' + DK + '" stroke-width="5"/><path d="M30 7l5 30H13" fill="none" stroke="' + K + '" stroke-width="2.6"/><path d="M24 7h12" fill="none" stroke-width="3.4"/><circle cx="12" cy="38" r="5" fill="' + DK + '"/><circle cx="36" cy="38" r="5" fill="' + DK + '"/>',
      // traffic cone
      '<path d="M6 40h36v4H6z" fill="' + O + '"/><path d="M21 5h6l10 35H11z" fill="' + O + '"/><path d="M18.5 14h11l2 8h-15zM15 27h18l2 7H13z" fill="#fff"/>',
      // petrol pump
      '<path d="M8 8a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v35H8z" fill="' + R + '"/><path d="M12 10h12v9H12z" fill="#CFE6EE"/><path d="M5 43h26" fill="none" stroke-width="2.6"/><path d="M28 17h5c2 0 3 1 3 3v15c0 3 4 3 4 0V14l-4-4" fill="none" stroke-width="2.4"/><path d="M14 25h8v6h-8z" fill="' + Y + '"/>',
      // hot air balloon
      '<path d="M24 4c-10 0-16 7-16 15 0 9 10 15 13 19h6c3-4 13-10 13-19 0-8-6-15-16-15z" fill="' + R + '"/><path d="M24 4c-5 0-7 7-7 15 0 9 4 15 4 19M24 4c5 0 7 7 7 15 0 9-4 15-4 19" fill="' + Y + '"/><path d="M21 38l-1 3M27 38l1 3" fill="none"/><path d="M19 41h10v6H19z" fill="' + WD + '"/>',
      // ambulance
      '<path d="M3 12h28v20H3z" fill="' + WH + '"/><path d="M31 18h8l6 7v7H31z" fill="' + WH + '"/><path d="M34 21h5l4 5h-9z" fill="#CFE6EE"/><path d="M14 15h6v4h4v6h-4v4h-6v-4h-4v-6h4z" fill="' + R + '"/><path d="M3 28h42" fill="none" stroke="' + R + '" stroke-width="2.2"/><circle cx="11" cy="35" r="4.5" fill="' + DK + '"/><circle cx="37" cy="35" r="4.5" fill="' + DK + '"/><path d="M10 8h6v4h-6z" fill="' + B + '"/>',
      // steering wheel
      '<circle cx="24" cy="24" r="18" fill="none" stroke="' + DK + '" stroke-width="7"/><circle cx="24" cy="24" r="18" fill="none" stroke="' + GR + '" stroke-width="4"/><path d="M7 22c6-3 11-4 17-4s11 1 17 4M24 28v13" fill="none" stroke="' + DK + '" stroke-width="6"/><path d="M7 22c6-3 11-4 17-4s11 1 17 4M24 28v13" fill="none" stroke="' + GR + '" stroke-width="3"/><circle cx="24" cy="25" r="6" fill="' + GR + '"/><circle cx="24" cy="25" r="2.4" fill="' + R + '"/>',
      // no-entry sign
      '<path d="M24 40v7" fill="none" stroke="' + GR + '" stroke-width="3.4"/><circle cx="24" cy="22" r="18" fill="' + R + '"/><path d="M11 18.5h26v7H11z" fill="#fff"/>',
    ], tint: [R, B, Y, B, B, G, R, R, O, B, G, K, O, R, R, R, GR, R] },
  };
  THEMES.mix = { name: 'Mix', sym: SYM, tint: TINTS };
  const THEME_ORDER = ['mix', 'animals', 'food', 'space', 'traffic'];
  const SIZES = { '4x4': [4, 4], '4x6': [4, 6], '6x6': [6, 6], '3x4': [4, 3], '4x5': [4, 5], '5x6': [5, 6] };
  // Triples: the number of cards must be divisible by three.
  const TRIO = { '4x4': '3x4', '4x6': '4x6', '6x6': '6x6', '3x4': '3x4', '4x5': '3x4', '5x6': '5x6' };
  /* Sandbox values (docs/game-contract.md); the board sizes stay options. All are read where they are used. */
  const TUNE = [
    { key: 'peek', name: T('Look time', 'Kijktijd'), desc: T('How long two wrong cards stay face up.', 'Hoe lang twee verkeerde kaarten open blijven liggen.'), min: 300, max: 4000, step: 100, def: 1000, fmt: (v) => (v / 1000).toFixed(1) + ' s' },
    { key: 'lim', name: T('Move limit', 'Zettenlimiet'), desc: T('Moves per pair in the Limited variant.', 'Zetten per paar in de variant Beperkt.'), min: 1, max: 5, step: 0.1, def: 2, fmt: (v) => v.toFixed(1) + '×' },
    { key: 'every', name: T('Shuffle after', 'Schuiven na'), desc: T('In the Shuffle variant: cards swap after this many misses.', 'In de variant Schuiven: kaarten wisselen na zoveel missers.'), min: 1, max: 6, step: 1, def: 2, fmt: (v) => T(v + (v === 1 ? ' miss' : ' misses'), v + (v === 1 ? ' misser' : ' missers')) },
    { key: 'swaps', name: T('Swaps', 'Wissels'), desc: T('In the Shuffle variant: how many pairs of cards swap at a time.', 'In de variant Schuiven: hoeveel tweetallen kaarten tegelijk wisselen.'), min: 1, max: 4, step: 1, def: 1 },
  ];

  const variant = (ctx, k, d, ok) => {
    const lk = ctx.session && ctx.session.options;
    if (lk && k in lk) return ctx.option(k, d);
    if (ctx.mode !== 'solo') return d;
    const v = ctx.setting(k, d);
    return v === d || (ok && !ok.includes(v)) ? d : ctx.option(k, d);
  };
  const variantSeg = (ctx, k, opts, d) => ctx.mode !== 'solo' ? null : ctx.choice(opts, (opts.find((o) => o[0] === ctx.setting(k, d)) || [d])[0], (nv) => { ctx.setSetting(k, nv); ctx.clearSave(); ctx.restart(); }, k);

  // Levels: five worlds, each with its own theme. Ever larger boards, fewer moves, triples and shuffling cards.
  const WORLDS = [[T('Fruit basket', 'Fruitmand'), 1], [T('Zoo', 'Dierentuin'), 13], [T('Kitchen', 'Keuken'), 25], [T('Observatory', 'Sterrenwacht'), 37], [T('Rush hour', 'Spitsuur'), 49]];
  /* Endless (e): the big boards, the three modes and the five themes in turn, and the move limit tightening from
     0.82 towards 0.76 of the base (perfect memory needs about 1.6 moves per pair, so it stays within reach). */
  function levelCfg(n, e) {
    const w = Math.min(4, Math.floor((n - 1) / 12)), k = (n - 1) % 12, L = App.levels;
    const theme = e ? L.cycle(e, THEME_ORDER) : THEME_ORDER[w];
    const sizes = ['3x4', '3x4', '4x4', '4x4', '4x5', '4x5', '4x6', '4x6', '5x6', '5x6', '6x6', '6x6'];
    let size = e ? L.cycle(e, ['6x6', '5x6', '6x6', '4x6']) : sizes[Math.min(11, k + Math.min(2, w))];
    let mode = e ? L.cycle(e, ['shuffle', 'classic', 'trio']) : 'classic';
    if (!e && w >= 1 && k % 4 === 3) mode = 'shuffle';
    if (!e && w >= 2 && k % 4 === 1) mode = 'trio';
    if (mode === 'trio') size = TRIO[size];
    const [c, r] = SIZES[size];
    const G = (c * r) / (mode === 'trio' ? 3 : 2);
    const tight = e ? L.grow(e, 0.82, 0.76, 40) : 1 - (n - 1) / 59 * 0.18;
    const base = mode === 'trio' ? 3.4 : mode === 'shuffle' ? 2.5 : 2.3;
    const limit = Math.ceil(G * base * tight);
    const t2 = Math.min(limit - 1, Math.ceil(G * (mode === 'trio' ? 2.7 : 1.8))), t3 = Math.min(t2 - 1, Math.ceil(G * (mode === 'trio' ? 2.2 : 1.45)));
    const what = mode === 'trio' ? T('triples', 'drietallen') : T('pairs', 'paren');
    return {
      options: { size, mode, theme, limit },
      goal: T('Find all ' + G + ' ' + what + ' in at most ' + limit + ' moves' + (mode === 'shuffle' ? ', while cards move around' : ''), 'Vind alle ' + G + ' ' + what + ' in hoogstens ' + limit + ' zetten' + (mode === 'shuffle' ? ', terwijl kaarten schuiven' : '')),
      stars: [limit, t2, t3],
    };
  }
  const BACK = "url(\"data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="M20 4l16 16-16 16L4 20z" fill="none" stroke="#3A4C70" stroke-width="2"/><circle cx="20" cy="20" r="2.4" fill="#3A4C70"/><circle cx="0" cy="0" r="2.4" fill="#3A4C70"/><circle cx="40" cy="0" r="2.4" fill="#3A4C70"/><circle cx="0" cy="40" r="2.4" fill="#3A4C70"/><circle cx="40" cy="40" r="2.4" fill="#3A4C70"/></svg>') + "\")";
  const EMBLEM = "url(\"data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#F6EBD3" stroke="#231F2A" stroke-width="2"/><path d="M20 7l3.6 9.4L33 20l-9.4 3.6L20 33l-3.6-9.4L7 20l9.4-3.6z" fill="#F2C641" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="20" r="2.6" fill="#D6453D" stroke="#231F2A" stroke-width="1.5"/></svg>') + "\")";

  const css = `
  .mm { display: grid; gap: var(--mm-gap); width: min(100%, var(--mm-max)); touch-action: manipulation; user-select: none; -webkit-user-select: none; padding-bottom: 4px; }
  .mm-c { all: unset; box-sizing: border-box; position: relative; aspect-ratio: 1; perspective: 700px; cursor: pointer; border-radius: 10px; }
  .mm-c:focus-visible { outline: 2.5px solid var(--p-yellow); outline-offset: 3px; }
  .mm-in { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform .42s var(--ease); }
  .mm-c.up .mm-in { transform: rotateY(180deg); }
  .mm-f, .mm-b { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; display: grid; place-items: center; border: 2px solid var(--ill-ink); border-radius: 10px; box-shadow: 0 3px 0 var(--ill-shadow); }
  [data-theme="dark"] .mm-f, [data-theme="dark"] .mm-b { box-shadow: 0 3px 0 rgba(0,0,0,.55); }
  .mm-b { background-color: var(--p-navy); background-image: ${BACK}; background-size: var(--mm-pat) var(--mm-pat); background-position: center; transition: transform .15s var(--ease), box-shadow .15s; }
  .mm-b::before { content: ""; position: absolute; inset: 5px; border-radius: 6px; border: 1.5px solid #F6EBD3; opacity: .85; }
  .mm-b::after { content: ""; width: 38%; aspect-ratio: 1; background: ${EMBLEM} center / contain no-repeat; }
  @media (hover: hover) { .mm-c:not(.up):hover .mm-b { transform: translateY(-2px); box-shadow: 0 5px 0 var(--ill-shadow); } }
  .mm-c:not(.up):active .mm-in { transform: scale(.96); }
  .mm-f { background: var(--p-paper); transform: rotateY(180deg); overflow: hidden; }
  .mm-f::before { content: ""; position: absolute; width: 74%; aspect-ratio: 1; border-radius: 50%; background: color-mix(in srgb, var(--tint) 20%, var(--p-paper)); }
  .mm-f svg { position: relative; width: 74%; height: 74%; overflow: visible; }
  .mm-f.txt { container-type: size; }
  .mm-t { position: relative; font-size: 52cqmin; line-height: 1; color: #231F2A; }
  .mm-t.w { font-size: 19cqmin; font-weight: 750; line-height: 1.1; text-align: center; padding: 0 6%; overflow-wrap: break-word; letter-spacing: -.01em; }
  .mm-c.got .mm-f .mm-t { animation: bump .4s var(--ease); }
  .mm-c.got .mm-f { border-color: var(--who, var(--ill-ink)); box-shadow: 0 3px 0 var(--ill-shadow), inset 0 0 0 3px var(--who, transparent); }
  .mm-c.got .mm-f svg { animation: bump .4s var(--ease); }
  .mm-c.got { cursor: default; }
  .mm.solo .mm-c.got .mm-f { background: color-mix(in srgb, var(--p-green) 16%, var(--p-paper)); }
  .mm.solo .mm-c.got .mm-f::after { content: ""; position: absolute; right: 5%; top: 5%; width: 18%; aspect-ratio: 1; border-radius: 50%; background: var(--p-green) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 12.5l4 4 8-9' fill='none' stroke='white' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 72% no-repeat; border: 1.5px solid var(--ill-ink); animation: pop .3s var(--ease) .15s both; }
  .mm-c.miss .mm-f { animation: mmShake .35s; }
  .mm-c.swap .mm-b { animation: mmSwap .7s var(--ease); box-shadow: 0 0 0 3px var(--p-yellow), 0 3px 0 var(--ill-shadow); }
  @keyframes mmSwap { 0% { transform: none; } 25% { transform: translateY(-8px) rotate(-6deg); } 55% { transform: translateY(-8px) rotate(6deg); } 100% { transform: none; } }
  @keyframes mmShake { 0%, 100% { transform: rotateY(180deg); } 20%, 60% { transform: rotateY(180deg) translateX(-5px); } 40%, 80% { transform: rotateY(180deg) translateX(5px); } }
  .mm-pl { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; width: 100%; max-width: 560px; }
  .mm-p { display: flex; align-items: center; gap: 8px; padding: 5px 12px 5px 5px; border-radius: 99px; border: 1px solid var(--line); background: var(--surface); font-size: 13.5px; color: var(--muted); transition: border-color .2s, color .2s, box-shadow .2s, transform .2s; }
  .mm-p i { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-size: 16px; background: color-mix(in srgb, var(--pc) 22%, var(--surface)); border: 2px solid var(--pc); }
  .mm-p b { font-variant-numeric: tabular-nums; color: var(--ink); font-weight: 650; }
  .mm-p.on { border-color: var(--pc); color: var(--ink); box-shadow: 0 3px 0 var(--pc); transform: translateY(-2px); }
  `;

  /* ---------- Make: pairs of your own (js/core/creator.js) ----------
     data: { v: 1, pairs: [[a, b], ...] }: 3 to 18 pairs; a and b are an emoji or a short word, b '' = the same as a.
     Two different faces make a pair too (🐶 and 'dog'), so it also works for learning words. The board size follows
     from the number of pairs. The check is 'valid'. */
  const MP = { MIN: 3, MAX: 18, LEN: 14 };
  const MP_OK = /^[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Extended_Pictographic}\p{Emoji_Component} ]+$/u;
  // control characters and invisible direction marks (the zero-width joiner of emoji like 👩‍🚀 is fine)
  const mpCtrl = (s) => App.creator.badChars(s);
  const mpClean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const mpKey = (s) => mpClean(s).toLowerCase();
  const mpLen = (s) => Array.from(s).length;
  const EMOJI = ('🐶 🐱 🐭 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🦉 🐴 🦄 🐝 🦋 🐌 🐞 🐢 🐍 🐙 🦀 🐠 🐬 🐳 🦈 🐘 🦒 🦓 🦔 '
    + '🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🍒 🍑 🍍 🥝 🥕 🌽 🥦 🍄 🥨 🧀 🍕 🍔 🍟 🌭 🍩 🍪 🎂 🍦 🍫 🍿 '
    + '⚽ 🏀 🎾 🎲 🎯 🎸 🎹 🥁 🎨 🧩 🪁 🛹 🚲 🚗 🚌 🚒 🚜 ✈️ 🚀 ⛵ 🚂 '
    + '☀️ 🌙 ⭐ 🌈 ☁️ ⚡ ❄️ 🔥 💧 🌵 🌻 🌷 🌳 🍀 🏠 🏰 ⛺ 🎁 🎈 🔑 ⏰ 📚 ✏️ 👑 💎 ❤️ 👻 🤖 👽 🎃 🎄').split(' ');
  /** Problems of one pair, in words (also for the inline hints in the editor). */
  function pairProblems(p) {
    if (!Array.isArray(p) || p.length < 1 || p.length > 2 || p.some((x) => typeof x !== 'string')) return [T('This pair is damaged.', 'Dit paar is beschadigd.')];
    const e = [], [a, b] = p.map(mpClean);
    if (!a) e.push(T('Fill in the first card.', 'Vul de eerste kaart in.'));
    if (mpLen(a) > MP.LEN || mpLen(b || '') > MP.LEN || a.length > MP.LEN * 2 || (b || '').length > MP.LEN * 2) e.push(T(`A card can hold at most ${MP.LEN} characters.`, `Op een kaart passen maximaal ${MP.LEN} tekens.`));
    if (p.some((x) => mpCtrl(x)) || (a && !MP_OK.test(a)) || (b && !MP_OK.test(b))) e.push(T('There is a character in it that cannot go on a card.', 'Er zit een teken in dat niet op een kaart kan.'));
    return e;
  }
  function validatePairs(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.pairs)) return [T('This set is damaged.', 'Deze set is beschadigd.')];
    const e = [], n = d.pairs.length;
    if (n < MP.MIN) e.push(T(`Make at least ${MP.MIN} pairs (${n} now).`, `Maak minstens ${MP.MIN} paren (nu ${n}).`));
    if (n > MP.MAX) e.push(T(`Use at most ${MP.MAX} pairs (a 6×6 board).`, `Gebruik maximaal ${MP.MAX} paren (een bord van 6×6).`));
    const bad = [];
    d.pairs.slice(0, MP.MAX + 1).forEach((p, i) => { if (pairProblems(p).length) bad.push(i + 1); });
    if (bad.length) { e.push(T('Check pair ' + bad.slice(0, 5).join(', ') + (bad.length > 5 ? '…' : '') + '.', 'Kijk paar ' + bad.slice(0, 5).join(', ') + (bad.length > 5 ? '…' : '') + ' na.')); return e; }
    const clash = mpClash(d.pairs);
    if (clash >= 0) e.push(T(`A card of pair ${clash + 1} is also in another pair: then you can't tell which cards belong together.`, `Een kaart van paar ${clash + 1} zit ook in een ander paar: dan weet je niet welke kaarten bij elkaar horen.`));
    return e;
  }
  /** Index of the first pair that shares a face with an earlier pair, or -1. */
  function mpClash(pairs) {
    const seen = new Map();
    for (let i = 0; i < pairs.length; i++) {
      const p = pairs[i];
      if (!Array.isArray(p)) continue;
      for (const f of new Set([mpKey(p[0]), mpKey(p[1] || p[0])])) {
        if (!f) continue;
        if (seen.has(f) && seen.get(f) !== i) return i;
        seen.set(f, i);
      }
    }
    return -1;
  }
  /** Columns and rows for a number of cards: few empty spots, close to square. */
  function gridFor(cards) {
    let best = null;
    for (let c = 3; c <= 6; c++) {
      const r = Math.ceil(cards / c), score = (r * c - cards) * 10 + Math.abs(r - c) + (c > r ? 0.5 : 0);
      if (!best || score < best.s) best = { c, r, s: score };
    }
    return [best.c, best.r];
  }
  const mpEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /** A face of your own: big when it is one emoji or letter, smaller when it is a word. */
  const textFace = (t) => {
    const n = mpLen(t), word = n > 2 && !/^\p{Extended_Pictographic}/u.test(t);
    // a word shrinks with its longest part, so it breaks between words and not inside one
    const longest = Math.max(...t.split(' ').map(mpLen));
    return `<span class="mm-t${word ? ' w' : ''}"${word ? ` style="font-size:${Math.min(21, Math.max(10, 112 / Math.max(longest, 4))).toFixed(1)}cqmin"` : ''}>${mpEsc(t)}</span>`;
  };
  /** Paste: one pair per line, 'a' or 'a = b' (also | or a tab between them). */
  const parsePairs = (text) => String(text || '').split(/\r?\n/).map((l) => l.split(/\s*[=|\t]\s*/).map(mpClean)).filter((p) => p[0])
    .map((p) => [p[0], p[1] && mpKey(p[1]) !== mpKey(p[0]) ? p[1] : '']);

  function pairsEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    if (!Array.isArray(d.pairs)) d.pairs = [];
    const list = h('ol', { class: 'mm-mk-list' });
    const count = h('p', { class: 'mm-mk-count', 'aria-live': 'polite' });
    let target = null; // the card box the palette fills
    const changed = () => {
      ed.change();
      const n = d.pairs.length, [c, r] = gridFor(Math.max(2, n) * 2);
      count.textContent = T(`${n} ${n === 1 ? 'pair' : 'pairs'} · ${n * 2} cards on a ${c}×${r} board · ${MP.MIN} to ${MP.MAX} pairs`, `${n} ${n === 1 ? 'paar' : 'paren'} · ${n * 2} kaarten op een bord van ${c}×${r} · ${MP.MIN} tot ${MP.MAX} paren`);
      count.classList.toggle('bad', n < MP.MIN || n > MP.MAX);
    };
    function row(p, i) {
      const msg = h('small', { class: 'mm-mk-err', 'aria-live': 'polite' });
      const box = (k) => {
        const inp = h('input', { class: 'input', value: p[k] || '', maxlength: MP.LEN * 2, 'aria-label': T(`Pair ${i + 1}, card ${k + 1}`, `Paar ${i + 1}, kaart ${k + 1}`),
          placeholder: k ? T('Same', 'Zelfde') : T('Emoji or word', 'Emoji of woord'),
          onfocus: () => { target = { i, k, inp }; },
          oninput: () => { p[k] = inp.value.replace(/[\t\r\n]+/g, ' '); show(); changed(); },
          onchange: () => { p[k] = mpClean(inp.value); inp.value = p[k]; marks(); changed(); } });
        return inp;
      };
      const li = h('li', { class: 'mm-mk-row' },
        h('span', { class: 'mm-mk-n' }, String(i + 1)), box(0), h('span', { class: 'mm-mk-eq', 'aria-hidden': 'true' }, '='), box(1),
        h('span', { class: 'mm-mk-tools' },
          h('button', { type: 'button', class: 'icon-btn mm-mk-up', disabled: i === 0, 'aria-label': T('Move up', 'Omhoog'), onclick: () => move(i, i - 1) }, App.icon('chevD')),
          h('button', { type: 'button', class: 'icon-btn', disabled: i === d.pairs.length - 1, 'aria-label': T('Move down', 'Omlaag'), onclick: () => move(i, i + 1) }, App.icon('chevD')),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': T('Remove pair', 'Paar weg'), onclick: () => { d.pairs.splice(i, 1); target = null; changed(); render(); } }, App.icon('x'))),
        msg);
      function show() {
        let m = pairProblems(p)[0] || '';
        if (!m && (p[0] || p[1])) {
          const others = d.pairs.filter((_, j) => j !== i), mine = [mpKey(p[0]), mpKey(p[1] || p[0])].filter(Boolean);
          if (others.some((o) => Array.isArray(o) && mine.some((f) => f === mpKey(o[0]) || f === mpKey(o[1] || o[0])))) m = T('Also in another pair.', 'Zit ook in een ander paar.');
          else if ([p[0], p[1]].some((x) => x && App.creator.rude(x))) m = T('This word is not allowed.', 'Dit woord mag niet.');
        }
        if (!p[0] && !p[1]) m = '';
        msg.textContent = m; li.classList.toggle('bad', !!m);
      }
      li.show = show;
      show();
      return li;
    }
    function marks() { Array.from(list.children).forEach((li) => li.show && li.show()); }
    function move(i, to) {
      if (to < 0 || to >= d.pairs.length) return;
      const [p] = d.pairs.splice(i, 1); d.pairs.splice(to, 0, p);
      target = null; changed(); render();
    }
    function render() {
      list.replaceChildren(...d.pairs.map(row));
      empty.hidden = d.pairs.length > 0;
    }
    function addPair(a, b) {
      if (d.pairs.length >= MP.MAX) { App.toast(T('That is the maximum', 'Dat is het maximum')); return false; }
      d.pairs.push([a || '', b || '']); changed(); render();
      return true;
    }
    function pick(em) {
      // fill the card box you were in, else a new pair with this emoji on both cards
      if (target && target.inp.isConnected && d.pairs[target.i]) {
        d.pairs[target.i][target.k] = em; target.inp.value = em;
        target = null;
        marks(); changed();
      } else if (addPair(em, '')) list.lastElementChild.scrollIntoView({ block: 'nearest' });
      ed.sfx.tap();
    }
    function surprise() {
      const used = new Set(d.pairs.flatMap((p) => (Array.isArray(p) ? p.map(mpKey) : [])));
      const free = ed.shuffle(EMOJI.filter((e) => !used.has(mpKey(e))));
      const want = Math.max(1, Math.min(MP.MAX, 8) - d.pairs.length);
      let n = 0;
      while (n < want && free.length && d.pairs.length < MP.MAX) { d.pairs.push([free.pop(), '']); n++; }
      if (!n) { App.toast(T('That is the maximum', 'Dat is het maximum')); return; }
      changed(); render();
    }
    function paste() {
      App.modal((close) => {
        const ta = h('textarea', { class: 'input mm-mk-paste', rows: 8, placeholder: T('🐶 = dog\n🐱 = cat\n🍎\nhello = hallo', '🐶 = hond\n🐱 = kat\n🍎\nhello = hallo') });
        return [h('h2', null, T('Paste pairs', 'Paren plakken')),
          h('p', { class: 'sub' }, T('One pair per line. A line with one thing makes two of the same cards; "a = b" makes a pair of two different cards.', 'Eén paar per regel. Een regel met één ding geeft twee dezelfde kaarten; "a = b" geeft een paar van twee verschillende kaarten.')),
          ta,
          h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
            h('button', { class: 'btn primary', onclick: () => {
              const got = parsePairs(ta.value).slice(0, Math.max(0, MP.MAX - d.pairs.length));
              if (!got.length) { App.toast(T('Nothing to add', 'Niets om toe te voegen')); return; }
              d.pairs.push(...got); changed(); render(); close();
              App.toast(T(got.length + ' added', got.length + ' toegevoegd'));
            } }, T('Add', 'Toevoegen')))];
      }, { wide: true });
    }
    const empty = ed.hint(T('No pairs yet. Tap an emoji above, or type your own.', 'Nog geen paren. Tik hierboven op een emoji, of typ je eigen.'));
    const pal = h('div', { class: 'mm-mk-pal', role: 'group', 'aria-label': T('Emoji', 'Emoji') },
      EMOJI.map((em) => h('button', { type: 'button', class: 'mm-mk-em', 'aria-label': em, onpointerdown: (e) => e.preventDefault(), onclick: () => pick(em) }, em)));
    const acts = (...btns) => { const el = ed.tools(...btns); el.classList.add('mm-mk-acts'); return el; };
    root.append(h('div', { class: 'mm-mk' },
      ed.panel(T('Emoji', 'Emoji'),
        ed.hint(T('Tap an emoji to add it as a pair, or tap a card box first to put it there. Type words too: "🐶 = dog" or "hello = hallo" makes a pair of two different cards.', 'Tik op een emoji om hem als paar toe te voegen, of tik eerst in een kaartvak om hem daar te zetten. Woorden typen kan ook: "🐶 = hond" of "hello = hallo" geeft een paar van twee verschillende kaarten.')),
        pal),
      ed.panel(T('Pairs', 'Paren'),
        count,
        acts(
          ed.btn(T('Add pair', 'Paar toevoegen'), () => { if (addPair('', '')) { const i = list.lastElementChild.querySelector('input'); i.focus(); } }, '', 'plus'),
          ed.btn(T('Paste list', 'Lijst plakken'), paste, '', 'copy'),
          ed.btn(T('Random emoji', 'Willekeurige emoji'), surprise, '', 'bolt')),
        empty, list)));
    render();
    changed();
  }

  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, pairs: [] }),
    editor: pairsEditor,
    validate: validatePairs,
    texts: (d) => (Array.isArray(d.pairs) ? d.pairs : []).flatMap((p) => (Array.isArray(p) ? p : [])).filter((s) => typeof s === 'string' && s.trim()),
    summary: (d) => { const n = Array.isArray(d.pairs) ? d.pairs.length : 0, [c, r] = gridFor(Math.max(2, n) * 2); return T(n + (n === 1 ? ' pair' : ' pairs'), n + (n === 1 ? ' paar' : ' paren')) + ' · ' + c + '×' + r; },
    // card backs in the board's shape, two of them face up as a matching pair (shapes, never the faces themselves)
    thumb: (d) => {
      const n = Math.max(3, Math.min(MP.MAX, Array.isArray(d.pairs) ? d.pairs.length : 3)), [c, r] = gridFor(n * 2), cell = 44 / Math.max(c, r), pad = cell * 0.1;
      const ox = (48 - c * cell) / 2, oy = (48 - r * cell) / 2;
      let s = '';
      for (let i = 0; i < n * 2; i++) {
        const x = ox + (i % c) * cell + pad, y = oy + ((i / c) | 0) * cell + pad, w = cell - pad * 2, up = i === 1 || i === c + 2;
        s += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${w.toFixed(2)}" rx="${(w * 0.18).toFixed(2)}" fill="${up ? '#FBF6EA' : '#3A4C70'}" stroke="#231F2A" stroke-width="1.2"/>`;
        if (up) s += `<circle cx="${(x + w / 2).toFixed(2)}" cy="${(y + w / 2).toFixed(2)}" r="${(w * 0.24).toFixed(2)}" fill="#E0679A" stroke="#231F2A" stroke-width="1"/>`;
      }
      return s;
    },
    css: `
    .mm-mk { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 620px; margin: 0 auto; }
    .mm-mk-pal { display: grid; grid-template-columns: repeat(auto-fill, minmax(42px, 1fr)); gap: 4px; max-height: 188px; overflow-y: auto; padding: 6px; border-radius: 12px; background: var(--surface-2); overscroll-behavior: contain; }
    .mm-mk-em { height: 42px; border: 0; border-radius: 9px; background: var(--surface); font-size: 24px; line-height: 1; cursor: pointer; padding: 0; }
    .mm-mk-em:hover { background: var(--accent-soft); }
    .mm-mk-em:active { transform: scale(.92); }
    .mm-mk-count { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .mm-mk-count.bad { color: var(--bad); }
    .mm-mk-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .mm-mk-list:empty { display: none; }
    .mm-mk-row { display: grid; grid-template-columns: 22px minmax(0, 1fr) 14px minmax(0, 1fr) auto; align-items: center; gap: 6px; }
    .mm-mk-row .input { height: 44px; font-size: 18px; text-align: center; padding: 0 8px; }
    .mm-mk-row.bad .input { border-color: var(--bad); }
    .mm-mk-n { font: 800 13px var(--round); color: var(--muted); text-align: right; font-variant-numeric: tabular-nums; }
    .mm-mk-eq { color: var(--muted); text-align: center; font-weight: 700; }
    .mm-mk-tools { display: flex; gap: 0; }
    .mm-mk-tools .icon-btn { width: 32px; height: 32px; }
    .mm-mk-tools .icon-btn:disabled { opacity: .3; }
    .mm-mk-up svg { transform: rotate(180deg); }
    .mm-mk-err { grid-column: 2 / -1; color: var(--bad); font-size: 12.5px; }
    .mm-mk-err:empty { display: none; }
    @container mk-stage (max-width: 440px) {
      .mm-mk-acts > .btn:last-child { grid-column: 1 / -1; }
      .mm-mk-row { grid-template-columns: 16px minmax(0, 1fr) 8px minmax(0, 1fr) auto; gap: 4px; }
      .mm-mk-tools .icon-btn { width: 30px; height: 30px; }
    }
    .mm-mk-paste { height: auto; padding: 10px 12px; resize: vertical; font-size: 15px; margin: 10px 0; }
    `,
  };

  App.register({
    id: 'memory', name: 'Memory', cat: 'puzzle',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own sets in the editor and share them in the gallery.', 'Maak je eigen sets in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the look time, the move limit and how often and how much the cards shuffle.', 'Zandbak: speel met de kijktijd, de zettenlimiet en hoe vaak en hoeveel de kaarten schuiven.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tune: TUNE,
    desc: T('Turn over cards and find all the pairs.', 'Draai kaarten om en vind alle paren.'),
    tags: 'geheugen paren kaarten pairs cards concentration memory',
    daily: true,
    score: { unit: 'moves', better: 'min' },
    players: { min: 1, max: 4 },
    icon: '<rect x="3" y="5" width="8" height="13" rx="1.8"/><rect x="13" y="5" width="8" height="13" rx="1.8"/><path d="M7 9.5l1.2 2-1.2 2-1.2-2zM17 9.5l1.2 2-1.2 2-1.2-2z"/>',
    bestLabel: (rec) => { const v = rec.get('rec:size=4x4', null); return v != null ? T('Best ' + v + (v === 1 ? ' move' : ' moves'), 'Record ' + v + ' zetten') : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move between the cards', 'Tussen de kaarten bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a card', 'Tik op een kaart'), do: T('Turn a card over', 'Kaart omdraaien') },
    ],
    help: T(`<p>All the cards lie face down. Turn over two at a time. If they match, they stay face up; otherwise they turn back. Remember where everything is.</p>
      <h3>Solo</h3><p>Find all the pairs in as few moves as possible. Every two cards you turn over count as one move.</p>
      <h3>Together</h3><p>Take turns. Find a pair and you go again. Whoever has the most pairs wins.</p>
      <h3>Themes</h3><p>Choose pictures from Mix, Animals, Food, Space or Traffic.</p>
      <h3>Variants</h3><ul>
      <li><b>Triples</b>: find three matching cards. Keep turning until you make a mistake or the triple is complete; that's one move.</li>
      <li><b>Limited</b>: you have a fixed number of moves. When they're gone, they're gone.</li>
      <li><b>Shuffle</b>: after every second miss, two face-down cards swap places. Watch closely which ones.</li></ul>
      <h3>Levels</h3><p>Sixty levels in five themed worlds. Stay within the number of moves; fewer moves earn more stars.</p>`, `<p>Alle kaarten liggen omgekeerd. Draai er steeds twee om. Zijn ze gelijk, dan blijven ze open liggen; anders draaien ze terug. Onthoud waar alles ligt.</p>
      <h3>Solo</h3><p>Vind alle paren in zo weinig mogelijk zetten. Elke twee omgedraaide kaarten zijn één zet.</p>
      <h3>Samen</h3><p>Om de beurt draaien. Vind je een paar, dan mag je nog een keer. Wie de meeste paren heeft, wint.</p>
      <h3>Thema's</h3><p>Kies plaatjes uit Mix, Dieren, Eten, Ruimte of Verkeer.</p>
      <h3>Varianten</h3><ul>
      <li><b>Drietallen</b>: zoek drie gelijke kaarten. Draai door tot je een fout maakt of het drietal compleet is; dat is één zet.</li>
      <li><b>Beperkt</b>: je hebt een vast aantal zetten. Op is op.</li>
      <li><b>Schuiven</b>: na elke tweede misser wisselen twee dichte kaarten van plek. Let goed op welke.</li></ul>
      <h3>Levels</h3><p>Zestig levels in vijf themawerelden. Blijf binnen het aantal zetten; met minder zetten haal je meer sterren.</p>`),
    css,
    levels: { count: 60, get: levelCfg, endless: (k, n) => levelCfg(n, k), worlds: WORLDS },
    create: CREATE,
    achievements: [
      { id: 'flawless', name: T('Photographic memory', 'Fotografisch geheugen'), desc: T('Find all pairs on a 4×4 board without a single miss.', 'Vind alle paren van een 4×4-bord zonder één misser.'), icon: 'bulb', test: (e) => e.win && e.data && e.data.perfect && e.data.cards >= 16 },
      { id: 'elephant', name: T('Memory like an elephant', 'Olifantengeheugen'), desc: T('Clear a 6×6 board in at most 30 moves.', 'Speel een 6×6-bord uit in hoogstens 30 zetten.'), icon: 'crown', test: (e) => e.win && e.data && e.data.cards === 36 && e.data.mode !== 'trio' && e.score <= 30 },
      { id: 'trio', name: T('Triple champion', 'Drietalkampioen'), desc: T('Win a game of triples.', 'Win een potje drietallen.'), icon: 'star', test: (e) => e.win && e.data && e.data.mode === 'trio' },
      { id: 'unshaken', name: T('Unshaken', 'Niet van de wijs'), desc: T('Win a game with shuffling cards.', 'Win een potje met schuivende kaarten.'), icon: 'restart', test: (e) => e.win && e.data && e.data.mode === 'shuffle' },
      { id: 'lastmove', name: T('Just in time', 'Op het nippertje'), desc: T('Win with exactly zero moves left.', 'Win met precies nul zetten over.'), icon: 'clock', test: (e) => e.win && e.data && e.data.limit > 0 && e.score === e.data.limit },
      { id: 'themes', name: T('Collector', 'Verzamelaar'), desc: T('Play with all five themes.', 'Speel met alle vijf de thema\'s.'), icon: 'starFill', test: () => App.records('memory').get('stat:themes', []).length >= 5 },
      { id: 'pairs', name: T('Pair hunter', 'Parenjager'), desc: T('Find 500 pairs or triples in total.', 'Vind in totaal 500 paren of drietallen.'), icon: 'medal', test: () => App.records('memory').get('stat:found', 0) >= 500 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      // Make: pairs someone made themselves (ctx.custom); a damaged set (a hand-made link) is refused
      const custom = ctx.custom ? (validatePairs(ctx.custom).length ? false : ctx.custom) : null;
      if (custom === false) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This set is damaged and cannot be played.', 'Deze set is beschadigd en kan niet gespeeld worden.') })); return; }
      let size = ctx.option('size', '4x4');
      if (!SIZES[size]) size = '4x4';
      const multi = ctx.mode === 'local' && Array.isArray(ctx.players) && ctx.players.length > 1;
      const players = multi ? ctx.players : null;
      const isLevel = ctx.mode === 'level';
      const mode = multi || custom ? 'classic' : variant(ctx, 'mode', 'classic', ['classic', 'trio', 'limit', 'shuffle']);
      const group = mode === 'trio' ? 3 : 2;
      if (group === 3) size = TRIO[size];
      const [cols, rows] = custom ? gridFor(custom.pairs.length * 2) : SIZES[size];
      const pairs = custom ? custom.pairs.length : (cols * rows) / group;
      let themeId = custom ? 'custom' : isLevel ? ctx.option('theme', 'mix') : ctx.setting('theme', 'mix');
      if (!custom && !THEMES[themeId]) themeId = 'mix';
      // your own pairs: the text of each card (a pair can have two different faces), tinted per pair
      const own = custom ? custom.pairs.map((p) => [mpClean(p[0]), mpClean(p[1]) || mpClean(p[0])]) : null;
      const TH = custom ? { tint: own.map((_, i) => TINTS[i % TINTS.length]) } : THEMES[themeId];
      let limit = 0; // read again with every move: the Sandbox slider works at once
      const readLimit = () => { limit = isLevel ? ctx.option('limit', 0) : mode === 'limit' ? Math.max(1, Math.ceil(pairs * ctx.tune('lim'))) : 0; };
      readLimit();

      const syms = custom ? ctx.range(pairs) : ctx.shuffle(ctx.range(TH.sym.length)).slice(0, pairs);
      // which side of its pair a card shows (only differs for pairs of your own with two faces)
      const dealt = ctx.shuffle(group === 3 ? syms.concat(syms, syms).map((s, i) => [s, 0]) : syms.map((s) => [s, 0]).concat(syms.map((s) => [s, 1])));
      const deck = dealt.map((x) => x[0]), side = dealt.map((x) => x[1]);
      const what = group === 3 ? T('triples', 'drietallen') : T('pairs', 'paren');

      let first = -1, second = -1, lock = false, moves = 0, found = 0, turn = 0, done = false, misses = 0, openSet = [];
      const points = multi ? players.map(() => 0) : null;
      const got = new Uint8Array(deck.length);

      const bar = multi
        ? ctx.bar([{ key: 'm', label: T('Moves', 'Zetten'), value: 0 }, { key: 'p', label: T('Pairs', 'Paren'), value: '0/' + pairs, hl: true }])
        : ctx.bar([{ key: 'm', label: limit ? T('Moves left', 'Zetten over') : T('Moves', 'Zetten'), value: limit || 0, hl: true }, { key: 'p', label: group === 3 ? T('Triples', 'Drietallen') : T('Pairs', 'Paren'), value: '0/' + pairs }, { key: 't', label: T('Time', 'Tijd'), value: '0:00' }]);
      const timer = ctx.timer((s) => bar.set('t', ctx.fmtTime(s)));
      const showMoves = () => { readLimit(); bar.set('m', limit ? Math.max(0, limit - moves) : moves); };
      const seg = custom || (isLevel && !['4x4', '4x6', '6x6'].includes(ctx.option('size', '4x4'))) ? null : ctx.optionSeg('size', [['4x4', '4×4'], ['4x6', '4×6'], ['6x6', '6×6']], '4x4');
      const modeSeg = variantSeg(ctx, 'mode', [['classic', T('Classic', 'Klassiek')], ['trio', T('Triples', 'Drietallen')], ['limit', T('Limited', 'Beperkt')], ['shuffle', T('Shuffle', 'Schuiven')]], 'classic');
      const themeSeg = !custom && (ctx.mode === 'solo' || multi) ? ctx.choice(THEME_ORDER.map((t) => [t, THEMES[t].name]), themeId, (nv) => { ctx.setSetting('theme', nv); ctx.restart(); }, 'theme') : null;

      const plEls = multi ? players.map((p, i) => h('div', { class: 'mm-p', style: { '--pc': p.color || 'var(--accent)' } }, h('i', null, App.profile.art(p.avatar) || (p.name || '?')[0]), h('span', null, p.name), h('b', null, '0'))) : null;
      const plRow = multi ? h('div', { class: 'mm-pl', 'aria-live': 'polite' }, plEls) : null;

      const board = h('div', { class: 'mm board' + (multi ? '' : ' solo'), style: { gridTemplateColumns: `repeat(${cols}, 1fr)`, '--mm-gap': cols > 4 ? 'clamp(6px, 1.8vw, 10px)' : 'clamp(8px, 2.4vw, 14px)', '--mm-pat': cols > 4 ? '18px' : '24px', '--mm-max': `max(280px, min(${cols > 4 ? 560 : rows > 4 ? 400 : 440}px, calc((100svh - ${multi ? 300 : 250}px) * ${(cols / rows).toFixed(3)})))` } });
      const face = (s, i) => own ? textFace(own[s][side[i] || 0]) : '<svg viewBox="0 0 48 48" stroke="#231F2A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' + TH.sym[s] + '</svg>';
      const cards = deck.map((s, i) => {
        const c = h('button', { class: 'mm-c', 'aria-label': T('Card ' + (i + 1) + ', face down', 'Kaart ' + (i + 1) + ', dicht'), onclick: () => flip(i) },
          h('div', { class: 'mm-in' }, h('div', { class: 'mm-b' }), h('div', { class: 'mm-f' + (own ? ' txt' : ''), style: { '--tint': TH.tint[s] }, html: face(s, i) })));
        board.appendChild(c);
        return c;
      });
      function setFace(i) { const f = cards[i].querySelector('.mm-f'); f.style.setProperty('--tint', TH.tint[deck[i]]); f.innerHTML = face(deck[i], i); }
      // Shuffling: two face-down cards visibly swap places.
      function slide() {
        const closed = ctx.range(deck.length).filter((k) => !got[k] && !cards[k].classList.contains('up'));
        if (closed.length < 3) return;
        // the default (one swap) draws exactly as before; more swaps take further distinct cards from the same shuffle
        const mixed = ctx.shuffle(closed), moved = [];
        for (let s = 0; s < ctx.tune('swaps') && s * 2 + 1 < mixed.length; s++) {
          const a = mixed[s * 2], b = mixed[s * 2 + 1];
          [deck[a], deck[b]] = [deck[b], deck[a]];
          setFace(a); setFace(b);
          moved.push(a, b);
        }
        moved.forEach((k) => { cards[k].classList.remove('swap'); void cards[k].offsetWidth; cards[k].classList.add('swap'); });
        ctx.timeout(() => moved.forEach((k) => cards[k].classList.remove('swap')), 1400);
        ctx.tone(440, 0.06, 'triangle', 0.03); ctx.timeout(() => ctx.tone(560, 0.06, 'triangle', 0.03), 120);
      }

      function renderPlayers() {
        if (!multi) return;
        plEls.forEach((el, i) => { el.classList.toggle('on', i === turn && !done); el.lastChild.textContent = points[i]; });
      }

      function flipTrio(i) {
        if (done || lock || got[i] || openSet.includes(i)) return;
        cards[i].classList.add('up');
        cards[i].setAttribute('aria-label', T('Card ' + (i + 1) + ', face up', 'Kaart ' + (i + 1) + ', open'));
        ctx.tone(620, 0.03, 'sine', 0.025);
        timer.start();
        openSet.push(i);
        if (openSet.length === 1) return;
        if (deck[openSet[0]] !== deck[i]) {
          moves++; misses++; showMoves(); lock = true;
          const set = openSet.slice(); openSet = [];
          const peek = ctx.tune('peek');
          ctx.timeout(() => set.forEach((k) => cards[k].classList.add('miss')), Math.round(peek * 0.38));
          ctx.timeout(() => {
            set.forEach((k) => { cards[k].classList.remove('up', 'miss'); cards[k].setAttribute('aria-label', T('Card ' + (k + 1) + ', face down', 'Kaart ' + (k + 1) + ', dicht')); });
            lock = false;
            if (limit && moves >= limit) return out();
            if (mode === 'shuffle' && misses % ctx.tune('every') === 0) slide();
          }, peek);
          return;
        }
        if (openSet.length < 3) return;
        moves++; showMoves();
        openSet.forEach((k) => { got[k] = 1; cards[k].classList.add('got'); });
        openSet = []; found++;
        bar.set('p', found + '/' + pairs);
        ctx.timeout(() => ctx.sfx.good(), 120);
        if (found === pairs) end(); else if (limit && moves >= limit) out();
      }
      function out() {
        done = true; timer.stop();
        ctx.sfx.bad();
        ctx.setStat('found', ctx.stat('found', 0) + found);
        ctx.timeout(() => ctx.finish({ win: false, title: T('No moves left', 'Geen zetten meer'), text: T('Found ' + found + ' of the ' + pairs + ' ' + what + '.', found + ' van de ' + pairs + ' ' + what + ' gevonden.'), data: { mode, cards: deck.length, limit, theme: themeId }, stats: [[T('Found', 'Gevonden'), found + ' / ' + pairs], [T('Time', 'Tijd'), ctx.fmtTime(timer.get())]] }), 500);
      }
      function flip(i) {
        if (group === 3) return flipTrio(i);
        if (done || lock || got[i] || i === first) return;
        cards[i].classList.add('up');
        cards[i].setAttribute('aria-label', T('Card ' + (i + 1) + ', face up', 'Kaart ' + (i + 1) + ', open'));
        ctx.tone(620, 0.03, 'sine', 0.025);
        if (first < 0) { first = i; if (!multi) timer.start(); return; }
        second = i; moves++; if (multi) bar.set('m', moves); else showMoves();
        if (deck[first] === deck[second]) {
          const a = first, b = second;
          got[a] = got[b] = 1; found++;
          first = second = -1;
          [a, b].forEach((k) => { cards[k].classList.add('got'); if (multi) cards[k].style.setProperty('--who', players[turn].color || 'var(--accent)'); });
          if (multi) points[turn]++;
          bar.set('p', found + '/' + pairs);
          ctx.timeout(() => ctx.sfx.good(), 120);
          renderPlayers();
          if (found === pairs) end(); else if (limit && moves >= limit) out();
        } else {
          lock = true; misses++;
          const a = first, b = second;
          const peek = ctx.tune('peek');
          ctx.timeout(() => { cards[a].classList.add('miss'); cards[b].classList.add('miss'); }, Math.round(peek * 0.38));
          ctx.timeout(() => {
            [a, b].forEach((k) => { cards[k].classList.remove('up', 'miss'); cards[k].setAttribute('aria-label', T('Card ' + (k + 1) + ', face down', 'Kaart ' + (k + 1) + ', dicht')); });
            first = second = -1; lock = false;
            if (multi) { turn = (turn + 1) % players.length; renderPlayers(); }
            if (limit && moves >= limit) return out();
            if (mode === 'shuffle' && misses % ctx.tune('every') === 0) slide();
          }, peek);
        }
      }

      function end() {
        done = true; timer.stop();
        renderPlayers();
        if (!multi) {
          const t = timer.get();
          const perfect = misses === 0;
          if (!custom) {
            ctx.setStat('found', ctx.stat('found', 0) + found);
            const th = ctx.stat('themes', []);
            if (!th.includes(themeId)) ctx.setStat('themes', th.concat(themeId));
          }
          const st = [[T('Moves', 'Zetten'), moves], [T('Time', 'Tijd'), ctx.fmtTime(t)], [group === 3 ? T('Triples', 'Drietallen') : T('Pairs', 'Paren'), pairs]];
          if (limit) st.push([T('Left', 'Over'), limit - moves]);
          ctx.timeout(() => ctx.finish({ win: true, score: moves, title: perfect ? T('Flawless', 'Foutloos') : T('All ' + what + ' found', 'Alle ' + what + ' gevonden'), text: T(pairs + ' ' + what + ' in ' + moves + (moves === 1 ? ' move.' : ' moves.'), pairs + ' ' + what + ' in ' + moves + ' zetten.'), data: { perfect, mode: custom ? 'custom' : mode, cards: deck.length, limit, theme: themeId }, stats: st }), 600);
          return;
        }
        const ranking = players.map((_, i) => i).sort((a, b) => points[b] - points[a] || a - b);
        const top = points[ranking[0]];
        const tied = ranking.filter((i) => points[i] === top);
        const winner = tied.length > 1 ? -1 : ranking[0];
        const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        const title = winner < 0 ? T("It's a draw", 'Gelijkspel') : T(players[winner].name + ' wins', players[winner].name + ' wint');
        const text = winner < 0
          ? T(tied.map((i) => esc(players[i].name)).join(' and ') + ' each found ' + top + (top === 1 ? ' pair.' : ' pairs.'), tied.map((i) => esc(players[i].name)).join(' en ') + ' vonden elk ' + top + ' paren.')
          : T(esc(players[winner].name) + ' found ' + top + ' of the ' + pairs + ' pairs.', esc(players[winner].name) + ' vond ' + top + ' van de ' + pairs + ' paren.');
        ctx.timeout(() => ctx.finish({
          win: true, winner, ranking, points: points.slice(), title, text,
          stats: ranking.map((i) => [players[i].name, points[i] + (points[i] === 1 ? T(' pair', ' paar') : T(' pairs', ' paren'))]),
        }), 600);
      }

      // arrow keys move the focus across the cards
      ctx.keys((e) => {
        const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
        if (!d) return;
        e.preventDefault();
        const cur = cards.indexOf(document.activeElement);
        const next = cur < 0 ? 0 : Math.max(0, Math.min(cards.length - 1, cur + d));
        cards[next].focus();
      });

      if (multi) { const th = ctx.stat('themes', []); if (!th.includes(themeId)) ctx.setStat('themes', th.concat(themeId)); }
      root.append(...[bar, plRow, seg || modeSeg || themeSeg ? h('div', { class: 'g-row' }, seg, modeSeg, themeSeg) : null, board].filter(Boolean));
      renderPlayers();
    },
  });
})();
