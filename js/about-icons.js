// Icon choices for the "About" cards. Shared by the client page (js/about.js)
// and the admin dashboard so the symbol picked in admin is what visitors see.
// Each entry only holds the inner SVG markup; consumers wrap it in the
// .feature-icon svg element that the site styles already target.
(function () {
  window.NIKS_ABOUT_ICONS = {
    graduation: { label: 'Graduation cap', path: '<path d="M12 3L2 8l10 5 10-5-10-5z"/><path d="M6 10v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/><path d="M22 8v6"/>' },
    home: { label: 'Home', path: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M9 21v-6h6v6"/>' },
    heart: { label: 'Heart', path: '<path d="M12 21s-7-4.35-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.65-9.5 9-9.5 9z"/>' },
    leaf: { label: 'Leaf', path: '<path d="M20 4C10 4 5 9 5 16c0 2 .8 4 .8 4s2-.8 4-.8C17 19.2 20 12 20 4z"/><path d="M5 20C7 14 11 10 16 8"/>' },
    flower: { label: 'Flower', path: '<circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="7" r="2.2"/><circle cx="17" cy="12" r="2.2"/><circle cx="12" cy="17" r="2.2"/><circle cx="7" cy="12" r="2.2"/>' },
    drop: { label: 'Drop', path: '<path d="M12 2c-3 4-5 7-5 10a5 5 0 0 0 10 0c0-3-2-6-5-10z"/>' },
    sun: { label: 'Sun', path: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' },
    moon: { label: 'Moon', path: '<path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14z"/>' },
    star: { label: 'Star', path: '<path d="M12 2l2.4 6.5L21 10l-5 4.2L17.5 21 12 17.3 6.5 21 8 14.2 3 10l6.6-1.5z"/>' },
    sparkle: { label: 'Sparkle', path: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/>' },
    gift: { label: 'Gift', path: '<rect x="3" y="9" width="18" height="12" rx="1.5"/><path d="M3 13h18M12 9v12"/><path d="M12 9C10 5 6.5 4.8 7.4 7.4 7.9 9 10 9 12 9zM12 9c2-4 5.5-4.2 4.6-1.6C16.1 9 14 9 12 9z"/>' },
    palette: { label: 'Palette', path: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s1-2 2.5-2H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9z"/><circle cx="8" cy="9.5" r=".9"/><circle cx="12" cy="7.5" r=".9"/><circle cx="15.5" cy="10" r=".9"/><circle cx="8.5" cy="14" r=".9"/>' },
    brush: { label: 'Brush', path: '<path d="M4 20s.5-3.5 3-6 7-6 9-7 2.5.5 1.5 2.5-4.5 6-7 8-6.5 2.5-6.5 2.5z"/><path d="M14 8l2 2"/>' },
    scissors: { label: 'Scissors', path: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 8l12 12M20 4L8 16"/>' },
    seedling: { label: 'Seedling', path: '<path d="M12 21v-9"/><path d="M12 12C12 8 9 6 5 6c0 4 3 6 7 6z"/><path d="M12 14c0-4 3-6 7-6 0 4-3 6-7 6z"/>' },
    award: { label: 'Award', path: '<circle cx="12" cy="9" r="5"/><path d="M9 13.4L8 22l4-2.5 4 2.5-1-8.6"/>' },
    crown: { label: 'Crown', path: '<path d="M3 18h18l-2-9-4 4-3-6-3 6-4-4z"/><path d="M3 21h18"/>' },
    feather: { label: 'Feather', path: '<path d="M20 4c-6 0-12 6-12 12v4"/><path d="M20 4c0 6-4 10-8 10H8"/>' },
    globe: { label: 'Globe', path: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3 3.5 3 14 0 18M12 3c-3 3.5-3 14 0 18"/>' },
    clock: { label: 'Clock', path: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.4l3.5 2"/>' },
    bulb: { label: 'Lightbulb', path: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.4 11c.5.4.9 1 .9 1.6v.4h5v-.4c0-.6.4-1.2.9-1.6A6 6 0 0 0 12 3z"/>' },
    book: { label: 'Book', path: '<path d="M4 4h6a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h6z"/>' },
    cup: { label: 'Cup', path: '<path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M3 21h14"/>' },
    camera: { label: 'Camera', path: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.4"/><path d="M8.5 7L10 4h4l1.5 3"/>' },
    music: { label: 'Music', path: '<circle cx="7" cy="18" r="2.5"/><circle cx="18" cy="16" r="2.5"/><path d="M9.5 18V7l11-2v11"/>' },
    rocket: { label: 'Rocket', path: '<path d="M12 3c3 3 4.5 6.5 4.5 10L12 16l-4.5-3C7.5 9.5 9 6 12 3z"/><path d="M7.5 13L4 16l1 4 4-1 3-3.5"/><circle cx="12" cy="9" r="1.5"/>' },
    smile: { label: 'Smile', path: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><circle cx="9" cy="10" r=".9"/><circle cx="15" cy="10" r=".9"/>' },
    bag: { label: 'Bag', path: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' },
    box: { label: 'Box', path: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>' },
    pin: { label: 'Location pin', path: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>' },
    key: { label: 'Key', path: '<circle cx="8" cy="8" r="4"/><path d="M11 11l9 9M17 17l2-2M14 14l2-2"/>' },
    ring: { label: 'Ring', path: '<circle cx="12" cy="15" r="5"/><path d="M9 8l3-5 3 5"/>' },
    flame: { label: 'Flame', path: '<path d="M12 3c3 4 6 6.5 6 11a6 6 0 0 1-12 0c0-2 1-4 3-6 0 2 1 3 2 3s1-4 1-8z"/>' },
    cloud: { label: 'Cloud', path: '<path d="M7 18h10a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.6A3.5 3.5 0 0 0 7 18z"/>' },
    check: { label: 'Check badge', path: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.6 2.5L16 9.5"/>' },
    coin: { label: 'Coin', path: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10"/><path d="M14.6 9.4a2.6 2.6 0 0 0-5.2.2c0 2.6 5.2 1.4 5.2 4a2.6 2.6 0 0 1-5.2 0"/>' },
    calendar: { label: 'Calendar', path: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
    hands: { label: 'Hands', path: '<path d="M12 20c4-2.5 6-5.5 6-8.5a3.5 3.5 0 0 0-6.5-1.8A3.5 3.5 0 0 0 5 11.5c0 3 2 6 7 8.5z"/>' }
  };
})();
