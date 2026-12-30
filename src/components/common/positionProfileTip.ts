export function positionProfileTip(target: HTMLElement) {
  const box = target.getBoundingClientRect();
  const area = target.closest('.solver-content')!.getBoundingClientRect();
  const label = target.querySelector<HTMLElement>('.solver-problem-tip')!;
  label.style.display = 'block';
  const center = box.left + box.width / 2;
  const pad = label.offsetWidth / 2 + 12;
  const x = Math.max(area.left + pad, Math.min(center, area.right - pad));
  label.style.setProperty('--shift', x - center + 'px');
  label.classList.toggle('below', box.top - area.top < label.offsetHeight + 12);
  label.style.removeProperty('display');
}
