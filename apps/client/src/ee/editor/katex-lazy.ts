// Keeps katex (+ mhchem) out of the entry bundle; the CSS is still imported statically by the views.
export const loadKatex = () =>
  Promise.all([import("katex"), import("katex/contrib/mhchem")]).then(
    ([k]) => k.default,
  );
