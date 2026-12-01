// Crafting, campfire cooking, and station proximity rules for meaningful survival progression.

import { CRAFT_RECIPES } from './config.js';
import { addResource, consumeResources, hasResources, selectBlueprintDirect } from './inventory.js';
import { upgradeCampfireToBrazier } from './progression.js';

export function isNearLitCampfire(world, x, y, range = 160) {
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.kind === 'campfire' && s.fuel > 0 && Math.hypot(s.x - x, s.y - y) <= range) {
      return true;
    }
  }
  return false;
}

export function isNearWorkbench(world, x, y, range = 175) {
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.kind === 'workbench' && Math.hypot(s.x - x, s.y - y) <= range) {
      return true;
    }
  }
  return false;
}

export function isUnderShelter(world, x, y) {
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.kind === 'shelter' && Math.hypot(s.x - x, s.y - y) <= 125) {
      return true;
    }
  }
  return false;
}

export function canCraftRecipe(recipe, inventory, world, player) {
  if (!recipe) return { ok: false, reason: 'Unknown' };
  if (recipe.yield.upgrade === 'brazier') {
    const hasT1Fire = world.structures.some((s) => s.kind === 'campfire' && (s.tier ?? 1) < 2);
    if (!hasT1Fire) return { ok: false, reason: 'Upgraded' };
  }
  if (recipe.yield.tool && inventory.tools[recipe.yield.tool]) {
    return { ok: false, reason: 'Owned' };
  }
  if (recipe.requiresFire && !isNearLitCampfire(world, player.x, player.y, 175)) {
    return { ok: false, reason: 'Need Lit Fire' };
  }
  if (recipe.requiresBench && !isNearWorkbench(world, player.x, player.y, 185)) {
    return { ok: false, reason: 'Need Bench' };
  }
  if (!hasResources(inventory, recipe.cost)) {
    return { ok: false, reason: 'Low Mats' };
  }
  return { ok: true, reason: 'Ready' };
}

export function getAvailableRecipes(inventory, world, player) {
  return CRAFT_RECIPES.map((recipe) => ({
    recipe,
    status: canCraftRecipe(recipe, inventory, world, player),
  }));
}

export function craftItem(recipeId, inventory, world, player) {
  const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
  const check = canCraftRecipe(recipe, inventory, world, player);
  if (!check.ok) return { crafted: false, reason: check.reason };

  if (recipe.yield.upgrade === 'brazier') {
    const up = upgradeCampfireToBrazier(world, inventory, player);
    return up.upgraded ? { crafted: true, mode: 'upgrade', label: up.label } : { crafted: false, reason: up.reason };
  }

  // Build recipes select the blueprint for placement (costs spent on placement)
  if (recipe.yield.blueprint) {
    selectBlueprintDirect(inventory, recipe.yield.blueprint);
    return { crafted: true, mode: 'blueprint', blueprint: recipe.yield.blueprint, label: `Place ${recipe.name}` };
  }

  if (!consumeResources(inventory, recipe.cost)) {
    return { crafted: false, reason: 'Low Mats' };
  }

  if (recipe.yield.tool) {
    inventory.tools[recipe.yield.tool] = true;
    if (recipe.yield.tool === 'emberSpear') inventory.selectedSlot = 1;
    return { crafted: true, mode: 'tool', label: `Crafted ${recipe.name}!` };
  }

  if (recipe.yield.resource) {
    addResource(inventory, recipe.yield.resource, recipe.yield.amount ?? 1);
    return { crafted: true, mode: 'resource', label: `+${recipe.yield.amount ?? 1} ${recipe.name}` };
  }

  return { crafted: false, reason: 'No yield' };
}

export function cookAtCampfire(inventory, world, player) {
  return craftItem('roastMeat', inventory, world, player);
}
