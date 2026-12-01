// Keyboard, mouse, and HUD click input bindings for Emberfen.

import { selectHotbarSlot } from './inventory.js';
import { consumeItem, triggerPlayerDodge } from './player.js';
import { craftItem } from './crafting.js';
import { stokeCampfireFuel } from './building.js';
import { performWeaponSwing } from './combat.js';

function isPointInBox(box, x, y) {
  return Boolean(box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h);
}

export function createInputState(width, height) {
  return {
    keys: {},
    mouseX: width * 0.62,
    mouseY: height * 0.48,
    mouseDown: false,
  };
}

export function bindInputHandlers(canvas, stateRef, restartGame) {
  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const pt = toCanvasCoords(event);
    stateRef.current.input.mouseX = pt.x;
    stateRef.current.input.mouseY = pt.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const state = stateRef.current;
    state.audio.unlock();
    const pt = toCanvasCoords(event);
    state.input.mouseX = pt.x;
    state.input.mouseY = pt.y;

    if (event.button === 2) {
      state.inventory.selectedBlueprint = null;
      return;
    }

    if (state.screen === 'title') {
      state.screen = 'play';
      return;
    }
    if (!state.player.alive) {
      restartGame();
      return;
    }

    if (isPointInBox(state.uiHitboxes.craftToggle, pt.x, pt.y)) {
      state.craftOpen = !state.craftOpen;
      return;
    }

    for (const slotBox of state.uiHitboxes.hotbar) {
      if (isPointInBox(slotBox, pt.x, pt.y)) {
        const slot = selectHotbarSlot(state.inventory, slotBox.index);
        if (slot?.kind === 'consumable') {
          const ate = consumeItem(state.player, state.inventory, slot.id);
          if (ate) {
            state.particles.emitFloatingText(state.player.x, state.player.y - 38, ate.label, ate.color, 1.05);
            state.audio.playEatSound();
          }
        }
        return;
      }
    }

    if (state.craftOpen) {
      for (const row of state.uiHitboxes.craftRows) {
        if (isPointInBox(row, pt.x, pt.y)) {
          const res = craftItem(row.recipeId, state.inventory, state.world, state.player);
          if (res.crafted) {
            state.particles.emitFloatingText(state.player.x, state.player.y - 42, res.label, '#ffe188', 1.1);
            state.audio.playCraftChime();
            if (res.mode === 'blueprint') state.craftOpen = false;
          } else {
            state.particles.emitFloatingText(state.player.x, state.player.y - 42, res.reason, '#ff8e7a', 1.0);
          }
          return;
        }
      }
    }

    state.input.mouseDown = true;
    performWeaponSwing(state);
  });

  window.addEventListener('mouseup', () => {
    stateRef.current.input.mouseDown = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const state = stateRef.current;
    const key = event.key.toLowerCase();
    state.input.keys[key] = true;
    state.audio.unlock();

    if (state.screen === 'title' && (key === 'enter' || key === ' ')) {
      state.screen = 'play';
      return;
    }
    if (!state.player.alive && key === 'r') {
      restartGame();
      return;
    }
    if (state.screen !== 'play') return;

    if (key === 'c' || key === 'tab') {
      event.preventDefault();
      state.craftOpen = !state.craftOpen;
    } else if (key === 'escape') {
      state.craftOpen = false;
      state.inventory.selectedBlueprint = null;
    } else if (key === ' ') {
      event.preventDefault();
      const mx = (state.input.keys.d ? 1 : 0) - (state.input.keys.a ? 1 : 0);
      const my = (state.input.keys.s ? 1 : 0) - (state.input.keys.w ? 1 : 0);
      if (triggerPlayerDodge(state.player, mx, my)) {
        state.particles.emitWoodChips(state.player.x, state.player.y + 8, '#c8d6a8', 6);
      }
    } else if (key === 'f') {
      const stoked = stokeCampfireFuel(state.world, state.inventory, state.player);
      if (stoked.stoked) {
        state.particles.emitFireEmbers(stoked.fire.x, stoked.fire.y - 6, 14);
        state.particles.emitFloatingText(stoked.fire.x, stoked.fire.y - 32, `+${stoked.fuelAdded} Fuel (-1 ${stoked.used})`, '#ffbf5e', 1.05);
        state.audio.playCraftChime();
      } else {
        state.particles.emitFloatingText(state.player.x, state.player.y - 38, stoked.reason, '#f0a686', 0.95);
      }
    } else if (key === 'e') {
      const order = ['cookedMeat', 'berries', 'bandage', 'rawMeat'];
      for (const item of order) {
        const ate = consumeItem(state.player, state.inventory, item);
        if (ate) {
          state.particles.emitFloatingText(state.player.x, state.player.y - 38, ate.label, ate.color, 1.05);
          state.audio.playEatSound();
          break;
        }
      }
    } else if (key >= '1' && key <= '8') {
      const idx = Number(key) - 1;
      const slot = selectHotbarSlot(state.inventory, idx);
      if (slot?.kind === 'consumable') {
        const ate = consumeItem(state.player, state.inventory, slot.id);
        if (ate) {
          state.particles.emitFloatingText(state.player.x, state.player.y - 38, ate.label, ate.color, 1.05);
          state.audio.playEatSound();
        }
      }
    } else if (key === 'm') {
      state.audio.toggleMute();
    }
  });

  window.addEventListener('keyup', (event) => {
    stateRef.current.input.keys[event.key.toLowerCase()] = false;
  });
}
