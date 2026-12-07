/** Keep pointer resizing local, and always release document selection suppression. */
export function panelResize(node: HTMLElement, resize: (clientX: number) => void) {
 let pointer: number | null = null;
 const stop = () => {
  const previous = pointer;
  pointer = null;
  document.documentElement.classList.remove('panel-resizing');
  if (previous !== null && node.hasPointerCapture(previous)) node.releasePointerCapture(previous);
 };
 const start = (event: PointerEvent) => {
  if (event.button !== 0 || !event.isPrimary || pointer !== null) return;
  event.preventDefault();
  node.focus({preventScroll:true});
  node.setPointerCapture(event.pointerId);
  pointer = event.pointerId;
  document.documentElement.classList.add('panel-resizing');
 };
 const move = (event: PointerEvent) => {
  if (event.pointerId !== pointer) return;
  // Also handle engines that delay or omit lostpointercapture notification.
  if (!node.hasPointerCapture(event.pointerId)) { stop(); return; }
  resize(event.clientX);
 };
 const end = (event: PointerEvent) => { if (event.pointerId === pointer) stop(); };
 node.addEventListener('pointerdown', start);
 node.addEventListener('pointermove', move);
 node.addEventListener('pointerup', end);
 node.addEventListener('pointercancel', end);
 node.addEventListener('lostpointercapture', end);
 window.addEventListener('blur', stop);
 return {update(next: typeof resize) { resize = next; }, destroy() {
  stop();
  node.removeEventListener('pointerdown', start);
  node.removeEventListener('pointermove', move);
  node.removeEventListener('pointerup', end);
  node.removeEventListener('pointercancel', end);
  node.removeEventListener('lostpointercapture', end);
  window.removeEventListener('blur', stop);
 }};
}
