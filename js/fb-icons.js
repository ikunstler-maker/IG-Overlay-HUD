// Facebook tab: icons drawn for this app (24×24, currentColor), not copied from Facebook.
const s = (d, extra = '') => `<svg class="fbi" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${d}</svg>`;
const st = (d) => s(`<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</g>`);

export const FBI = {
  menu: st('<path d="M4 6.5h16M4 12h16M4 17.5h16"/>'),
  plusSquare: st('<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/>'),
  search: st('<circle cx="10.8" cy="10.8" r="6.6"/><path d="m15.8 15.8 4.4 4.4"/>'),
  messenger: s('<path fill="currentColor" d="M12 2.3C6.5 2.3 2.3 6.3 2.3 11.6c0 2.8 1.1 5.2 3 6.9v3.3l3-1.7c1.1.3 2.4.5 3.7.5 5.5 0 9.7-4 9.7-9.3S17.5 2.3 12 2.3Zm1 12.4-2.5-2.6-4.8 2.6 5.3-5.6 2.5 2.6 4.8-2.6-5.3 5.6Z"/>'),
  home: s('<path fill="currentColor" d="M12.7 2.6a1.1 1.1 0 0 0-1.4 0L3.4 9.1A1.6 1.6 0 0 0 2.8 10.4V19a2.5 2.5 0 0 0 2.5 2.5h3.4a1 1 0 0 0 1-1v-4.6a2.3 2.3 0 0 1 4.6 0v4.6a1 1 0 0 0 1 1h3.4a2.5 2.5 0 0 0 2.5-2.5v-8.6c0-.5-.2-1-.6-1.3l-7.9-6.5Z"/>'),
  homeOutline: st('<path d="M4 10.2 12 3.6l8 6.6V19a1.7 1.7 0 0 1-1.7 1.7h-3.6v-5.1a2.7 2.7 0 0 0-5.4 0v5.1H5.7A1.7 1.7 0 0 1 4 19v-8.8Z"/>'),
  video: st('<rect x="3.2" y="5" width="17.6" height="15.4" rx="4"/><path d="M3.4 9.5h17.2M8.3 5.2l2.3 4.2M14 5.2l2.3 4.2"/><path d="m10.4 12.6 4 2.3-4 2.3z" fill="currentColor"/>'),
  friends: st('<circle cx="9" cy="8.3" r="3.6"/><path d="M2.8 19.6c.6-3.3 3.2-5.3 6.2-5.3s5.6 2 6.2 5.3"/><path d="M15.6 5.2a3.4 3.4 0 0 1 0 6.4M17.6 14.6c1.9.6 3.2 2.3 3.6 4.6"/>'),
  marketplace: st('<path d="M4.5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5V9.5"/><path d="M3.3 8.1 5 3.8h14l1.7 4.3a2.6 2.6 0 0 1-4.6 1.9 2.7 2.7 0 0 1-4.1 0 2.7 2.7 0 0 1-4.1 0A2.6 2.6 0 0 1 3.3 8Z"/><path d="M9.5 20.5v-5h5v5"/>'),
  bell: st('<path d="M6 16.8V11a6 6 0 0 1 12 0v5.8l1.5 1.6H4.5L6 16.8Z"/><path d="M10 20.6a2.2 2.2 0 0 0 4 0"/>'),
  globe: st('<circle cx="12" cy="12" r="8.6"/><path d="M3.6 12h16.8M12 3.4c2.4 2.4 3.4 5.4 3.4 8.6s-1 6.2-3.4 8.6c-2.4-2.4-3.4-5.4-3.4-8.6s1-6.2 3.4-8.6Z"/>'),
  friendsSmall: st('<circle cx="9" cy="9" r="3"/><path d="M4 18c.5-2.8 2.5-4.4 5-4.4s4.5 1.6 5 4.4M15 6.5a2.8 2.8 0 0 1 0 5.2M16.6 14c1.6.5 2.6 1.8 2.9 3.8"/>'),
  dots: s('<circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/>'),
  close: st('<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>'),
  like: st('<path d="M7.5 10.2v9.6H4.6a1.1 1.1 0 0 1-1.1-1.1v-7.4a1.1 1.1 0 0 1 1.1-1.1h2.9Zm0 0 3.6-6.4c.4-.7 1.3-1 2-.6a2 2 0 0 1 1 2.2l-.8 3.6h5.1a2 2 0 0 1 2 2.4l-1.4 6.8a2.4 2.4 0 0 1-2.4 1.9H7.5"/>'),
  dislike: st('<path d="M7.5 13.8V4.2H4.6a1.1 1.1 0 0 0-1.1 1.1v7.4a1.1 1.1 0 0 0 1.1 1.1h2.9Zm0 0 3.6 6.4c.4.7 1.3 1 2 .6a2 2 0 0 0 1-2.2l-.8-3.6h5.1a2 2 0 0 0 2-2.4L19 5.8a2.4 2.4 0 0 0-2.4-1.9H7.5"/>'),
  comment: st('<path d="M12 3.6c4.9 0 8.6 3.4 8.6 7.8s-3.7 7.8-8.6 7.8c-1.1 0-2.1-.2-3.1-.5l-4.3 1.7 1.1-3.8a7.4 7.4 0 0 1-2.3-5.2c0-4.4 3.7-7.8 8.6-7.8Z"/>'),
  share: st('<path d="M13.4 4.6 21 11.4l-7.6 6.9v-3.8c-4.6 0-7.6 1.4-10 4.9.6-5.4 3.6-9.6 10-10.3V4.6Z"/>'),
  shareFill: s('<path fill="currentColor" d="M13.4 3.6c.4-.2.9 0 1.2.3l7 6.4c.6.6.6 1.5 0 2.1l-7 6.4a1.1 1.1 0 0 1-1.9-.8v-3.1c-4 .2-6.8 1.6-9 4.7a.9.9 0 0 1-1.7-.6c.7-5.7 3.9-9.7 10.7-10.6V4.6c0-.4.3-.8.7-1Z"/>'),
  sound: s('<path fill="currentColor" d="M3.5 9.3h3.4l4.6-4c.6-.5 1.5 0 1.5.8v11.8c0 .8-.9 1.3-1.5.8l-4.6-4H3.5a1 1 0 0 1-1-1V10.3a1 1 0 0 1 1-1Z"/><path d="M16 8.6a5 5 0 0 1 0 6.8M18.7 6a8.6 8.6 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'),
  muted: s('<path fill="currentColor" d="M3.5 9.3h3.4l4.6-4c.6-.5 1.5 0 1.5.8v11.8c0 .8-.9 1.3-1.5.8l-4.6-4H3.5a1 1 0 0 1-1-1V10.3a1 1 0 0 1 1-1Z"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'),
  music: s('<path fill="currentColor" d="M19.5 3.2v11.6a3.1 3.1 0 1 1-1.9-2.9V7.4L9.4 9.2v7.7a3.1 3.1 0 1 1-1.9-2.9V6.6c0-.5.3-.9.8-1l10-2.3c.6-.2 1.2.3 1.2.9Z"/>'),
  verified: s('<path fill="#0866ff" d="m12 1.8 2.4 1.7 2.9-.2 1 2.8 2.5 1.5-.6 2.9 1.2 2.7-2 2.1-.2 2.9-2.8.9-1.6 2.4-2.8-.8-2.8.8-1.6-2.4-2.8-.9-.2-2.9-2-2.1 1.2-2.7-.6-2.9L5.7 5.6l1-2.8 2.9.2L12 1.8Z"/><path d="m8 12.2 2.7 2.7L16.2 9.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  book: st('<path d="M12 6.4C10.3 5 7.8 4.4 4 4.6v13.2c3.8-.2 6.3.4 8 1.8 1.7-1.4 4.2-2 8-1.8V4.6c-3.8-.2-6.3.4-8 1.8Zm0 0v13.2"/>'),
  reels: st('<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M3.8 8.6h16.4M8.6 3.8l2.4 4.8M14 3.8l2.4 4.8"/><path d="m10.4 11.6 4.2 2.4-4.2 2.4z" fill="currentColor"/>'),
  back: st('<path d="M15.5 4.5 8 12l7.5 7.5"/>'),
  chevronDown: st('<path d="m6 9.5 6 6 6-6"/>'),
  bookmark: st('<path d="M6.5 3.8h11v16.6L12 16.2l-5.5 4.2V3.8Z"/>'),
  at: st('<circle cx="12" cy="12" r="3.6"/><path d="M15.6 12v1.5a2.5 2.5 0 0 0 5 0V12a8.6 8.6 0 1 0-3.4 6.9"/>'),
  smile: st('<circle cx="12" cy="12" r="8.6"/><path d="M8.4 14.2a4.4 4.4 0 0 0 7.2 0"/><circle cx="9.2" cy="10" r=".6" fill="currentColor"/><circle cx="14.8" cy="10" r=".6" fill="currentColor"/>'),
  gif: s('<rect x="2.8" y="5.2" width="18.4" height="13.6" rx="3.4" fill="none" stroke="currentColor" stroke-width="1.9"/><text x="12" y="15.2" text-anchor="middle" font-size="7.4" font-weight="700" font-family="Arial, sans-serif" fill="currentColor">GIF</text>'),
  heartOutline: st('<path d="M12 20s-7.8-4.6-7.8-10.4A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 7.8 2.6C19.8 15.4 12 20 12 20Z"/>'),
};

/** Small round reaction badges shown next to the reactions count. */
export const REACTION = {
  like: '<svg class="fbr" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#0866ff"/><path fill="#fff" d="M5.2 8.2h1.6v5H5.2a.6.6 0 0 1-.6-.6V8.8c0-.3.3-.6.6-.6Zm2.4 5V8.1l2.1-3.4c.3-.4.8-.5 1.2-.3.4.3.6.8.5 1.3l-.5 2h2.7c.7 0 1.2.6 1.1 1.3l-.7 3.4c-.1.5-.6.9-1.2.9H7.6Z"/></svg>',
  love: '<svg class="fbr" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#f33e58"/><path fill="#fff" d="M9 13.6s-4.2-2.4-4.2-5.4A2.3 2.3 0 0 1 9 6.9a2.3 2.3 0 0 1 4.2 1.3c0 3-4.2 5.4-4.2 5.4Z"/></svg>',
  haha: '<svg class="fbr" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#f7b125"/><path fill="#6b3a00" d="M4.8 9.6h8.4a4.2 4.2 0 0 1-8.4 0Z"/><path d="M5.6 6.6l1.6.9-1.6.9M12.4 6.6l-1.6.9 1.6.9" fill="none" stroke="#6b3a00" stroke-width="1" stroke-linecap="round"/></svg>',
  wow: '<svg class="fbr" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#f7b125"/><ellipse cx="9" cy="11.6" rx="1.8" ry="2.3" fill="#6b3a00"/><circle cx="6.4" cy="7" r="1" fill="#6b3a00"/><circle cx="11.6" cy="7" r="1" fill="#6b3a00"/></svg>',
  care: '<svg class="fbr" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#f7b125"/><path fill="#f33e58" d="M9 15.2s-3.6-2-3.6-4.6A1.9 1.9 0 0 1 9 9.5a1.9 1.9 0 0 1 3.6 1.1c0 2.6-3.6 4.6-3.6 4.6Z"/><circle cx="6.4" cy="6.6" r=".9" fill="#6b3a00"/><circle cx="11.6" cy="6.6" r=".9" fill="#6b3a00"/></svg>',
};
