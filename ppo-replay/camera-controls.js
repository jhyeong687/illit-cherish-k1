export function bindCameraControls(canvas, getStage, isActive, repaint) {
  let pointer;

  canvas.addEventListener('pointerdown', event => {
    if (!isActive() || !event.isPrimary || event.button !== 0) return;
    pointer = {id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({preventScroll:true});
  });
  canvas.addEventListener('pointermove', event => {
    if (!isActive() || pointer?.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    if (!pointer.moved && Math.hypot(dx,dy) < 4) return;
    pointer = {id:event.pointerId,x:event.clientX,y:event.clientY,moved:true};
    getStage().orbit(dx,dy);
    repaint();
  });
  canvas.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    if (isActive() && !pointer.moved) {
      const bounds = canvas.getBoundingClientRect();
      getStage().focus((event.clientX-bounds.left)/bounds.width, (event.clientY-bounds.top)/bounds.height);
      repaint();
    }
    pointer = null;
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; });
  canvas.addEventListener('wheel', event => {
    if (!isActive()) return;
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 160 : 1;
    getStage().zoom(event.deltaY*scale);
    repaint();
  }, {passive:false});
  canvas.addEventListener('keydown', event => {
    if (!isActive()) return;
    const arrow = {ArrowLeft:[-18,0],ArrowRight:[18,0],ArrowUp:[0,-18],ArrowDown:[0,18]}[event.key];
    if (arrow) getStage().orbit(...arrow);
    else if (event.key === '+' || event.key === '=') getStage().zoom(-100);
    else if (event.key === '-') getStage().zoom(100);
    else return;
    event.preventDefault();
    repaint();
  });
}
