// Keyboard and mouse: keys held for the helm, keys pressed once for canvas, guns and menus, and the
// mouse position that picks which broadside to aim.

export function createInput(canvas) {
  const held = new Set();
  const pressed = [];
  const mouse = { x: 0, y: 0, inside: false, clicks: [] };
  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!held.has(k)) pressed.push(k);
    held.add(k);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.clicks.push({ x: e.clientX, y: e.clientY, button: e.button });
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return {
    held: (k) => held.has(k),
    /** Keys pressed since the last call, oldest first. */
    takePressed: () => pressed.splice(0, pressed.length),
    /** Mouse clicks since the last call. */
    takeClicks: () => mouse.clicks.splice(0, mouse.clicks.length),
    mouse,
  };
}
