/**
 * The exhibit strip underlines the exhibit being read: the last one whose top has reached the
 * place where a strip link lands it (its scroll-margin-top). Exhibits 2 and 3 stand side by side
 * on a wide screen and reach that place together; then the one the reader jumped to is marked,
 * or else the first of the two.
 */
export function trackExhibitStrip(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.exhibit-strip-item'));
  const targets = links.map((link) => document.getElementById(link.hash.slice(1)));
  let frame = 0;
  const update = (): void => {
    frame = 0;
    const tops = targets.map((target) =>
      target ? target.getBoundingClientRect().top - parseFloat(getComputedStyle(target).scrollMarginTop) : Infinity,
    );
    let current = -1;
    tops.forEach((top, index) => {
      if (top > 8) return;
      const sameRow = current >= 0 && Math.abs(top - tops[current]!) < 1;
      if (!sameRow || links[index]!.hash === location.hash) current = index;
    });
    links.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('hashchange', schedule);
  update();
}
