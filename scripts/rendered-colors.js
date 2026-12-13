// Paste into agent-browser eval --stdin; measurements are computed from browser styles.
(() => {
  const probes = {
    menu: '[data-slot="dropdown-menu-radio-item"]',
    menuLabel: '[data-slot="dropdown-menu-label"]',
    title: "h1",
    description: ".skill-card [data-slot=card-description]",
    pack: ".pack-line",
    metadata: ".agent-label",
    scope: ".scope-line [data-slot=badge]",
    state: ".state-badge",
    navigation: ".nav-selected",
    primary: ".page-actions [data-variant=default]",
    input: "#search",
    filter: "[data-slot=select-trigger]",
    secondary: ".page-heading p",
    footer: ".library-footer",
    inspector: "[data-slot=sheet-description]",
    tab: "[data-slot=tabs-trigger][data-state=active]",
  };
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const rgba = (s) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, 1, 1);
    const [r,g,b,a] = ctx.getImageData(0,0,1,1).data;
    return [r,g,b,a/255];
  };
  const over = (fg, bg) => {
    const a = fg[3] + bg[3] * (1 - fg[3]);
    return [
      ...[0, 1, 2].map(
        (i) => (fg[i] * fg[3] + bg[i] * bg[3] * (1 - fg[3])) / a,
      ),
      a,
    ];
  };
  const bg = (el) => {
    const chain = [];
    for (let p = el; p; p = p.parentElement) chain.unshift(p);
    let result = [255, 255, 255, 1];
    for (const p of chain)
      result = over(rgba(getComputedStyle(p).backgroundColor), result);
    return result;
  };
  return Object.entries(probes).flatMap(([name, selector]) => {
    const el = document.querySelector(selector);
    if (!el) return [];
    const style = getComputedStyle(el);
    const backdrop = bg(el);
    const fg = rgba(style.color);
    let opacity = 1;
    for (let p = el; p; p = p.parentElement)
      opacity *= Number(getComputedStyle(p).opacity);
    fg[3] *= opacity;
    return [
      {
        name,
        foreground: over(fg, backdrop).slice(0, 3),
        background: backdrop.slice(0, 3),
        opacity,
      },
    ];
  });
})();
