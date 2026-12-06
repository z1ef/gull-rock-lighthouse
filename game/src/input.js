// Mouse and keyboard for The Last Light of Gull Rock. Input only reads the
// hardware and queues actions; the world decides what they mean. The mouse
// position is reported in the game's logical coordinates so the renderer can
// draw the hover label and the world can pick hotspots.
export function createInput(canvas, toLogical) {
  const queue = [];
  let mouse = { x: 640, y: 360 };
  let downAt = 0;

  function updateMouse(e) {
    mouse = toLogical(e.clientX, e.clientY);
  }

  canvas.addEventListener('mousemove', (e) => {
    updateMouse(e);
  });
  canvas.addEventListener('mousedown', (e) => {
    downAt = performance.now();
    updateMouse(e);
  });
  canvas.addEventListener('mouseup', (e) => {
    updateMouse(e);
    // A click is a short press, so dragging the window does not walk Wren.
    if (performance.now() - downAt < 600) {
      queue.push({ type: 'click', x: mouse.x, y: mouse.y });
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      queue.push({ type: 'tab', dir: e.shiftKey ? -1 : 1 });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      queue.push({ type: 'activate' });
    } else if (e.key === 'Escape') {
      queue.push({ type: 'escape' });
    } else if (e.key === '1' || e.key === '2') {
      queue.push({ type: 'select', index: Number(e.key) - 1 });
    } else if (e.key === 'ArrowLeft' || e.key === 'a') {
      queue.push({ type: 'move', dir: -1 });
    } else if (e.key === 'ArrowRight' || e.key === 'd') {
      queue.push({ type: 'move', dir: 1 });
    } else if (e.key === 'm' || e.key === 'M') {
      queue.push({ type: 'mute' });
    } else if (e.key === 'h' || e.key === 'H') {
      queue.push({ type: 'hover-toggle' });
    }
  });

  return {
    /** Drain the queued actions (and the current mouse position). */
    takeActions() {
      const actions = queue.splice(0, queue.length);
      return { actions, mouse };
    },
    get mouse() {
      return mouse;
    },
  };
}
