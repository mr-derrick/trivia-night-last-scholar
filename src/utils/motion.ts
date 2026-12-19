const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

const prefersReduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function cancelInFlight(el: Element) {
  if (el && el.getAnimations) {
    el.getAnimations().forEach((a) => a.cancel());
  }
}

export function choreographEntrance(
  root: HTMLElement | null,
  { lead, support }: { lead: string; support?: string }
) {
  if (!root) return;
  const reduced = prefersReduced();
  const leadEls = Array.from(root.querySelectorAll(lead));
  const supportEls = support ? Array.from(root.querySelectorAll(support)) : [];

  if (reduced) {
    [...leadEls, ...supportEls].forEach((el) => {
      cancelInFlight(el);
      el.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 160,
        easing: 'ease-out',
        fill: 'both'
      });
    });
    return;
  }

  leadEls.forEach((el) => {
    cancelInFlight(el);
    el.animate(
      [
        { opacity: 0, transform: 'translateY(12px) scale(0.97)', filter: 'blur(2px)' },
        { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0px)' }
      ],
      { duration: 260, easing: EASE_OUT, fill: 'both' }
    );
  });

  let accDelay = 35;
  let step = 35;
  supportEls.slice(0, 12).forEach((el, idx) => {
    cancelInFlight(el);
    const delay = idx === 0 ? 35 : Math.min(140, accDelay);
    accDelay += Math.max(12, Math.round(step * 0.72));
    step = Math.max(12, Math.round(step * 0.72));

    el.animate(
      [
        { opacity: 0, transform: 'translateY(8px) scale(0.97)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' }
      ],
      { duration: 220, delay, easing: EASE_OUT, fill: 'both' }
    );
  });
}
