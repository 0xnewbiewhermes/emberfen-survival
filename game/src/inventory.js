// Player resource pouch, unlocked tools, and 8-slot quickbar management.

export function createInventory() {
  return {
    resources: {
      timber: 5,
      flint: 3,
      reed: 3,
      ember: 1,
      berries: 3,
      rawMeat: 0,
      cookedMeat: 1,
      bandage: 0,
    },
    tools: {
      flintAxe: true,
      emberSpear: false,
      brassLantern: false,
      briarMantle: false,
    },
    selectedSlot: 0,
    selectedBlueprint: null,
    hotbar: [
      { id: 'flintAxe', kind: 'tool', label: 'Axe' },
      { id: 'emberSpear', kind: 'tool', label: 'Spear' },
      { id: 'berries', kind: 'consumable', label: 'Berry' },
      { id: 'cookedMeat', kind: 'consumable', label: 'Roast' },
      { id: 'bandage', kind: 'consumable', label: 'Poultice' },
      { id: 'campfire', kind: 'blueprint', label: 'Campfire' },
      { id: 'palisade', kind: 'blueprint', label: 'Palisade' },
      { id: 'lanternTower', kind: 'blueprint', label: 'Lantern' },
    ],
  };
}

export function addResource(inventory, resourceId, amount = 1) {
  if (!(resourceId in inventory.resources)) return;
  inventory.resources[resourceId] = Math.max(0, inventory.resources[resourceId] + amount);
}

export function hasResources(inventory, costMap) {
  for (const [key, qty] of Object.entries(costMap)) {
    if ((inventory.resources[key] ?? 0) < qty) return false;
  }
  return true;
}

export function consumeResources(inventory, costMap) {
  if (!hasResources(inventory, costMap)) return false;
  for (const [key, qty] of Object.entries(costMap)) {
    inventory.resources[key] -= qty;
  }
  return true;
}

export function selectHotbarSlot(inventory, index) {
  if (index < 0 || index >= inventory.hotbar.length) return null;
  inventory.selectedSlot = index;
  const slot = inventory.hotbar[index];
  if (slot.kind === 'blueprint') {
    inventory.selectedBlueprint = slot.id;
  } else {
    inventory.selectedBlueprint = null;
  }
  return slot;
}

export function selectBlueprintDirect(inventory, blueprintId) {
  inventory.selectedBlueprint = blueprintId;
  const match = inventory.hotbar.findIndex((s) => s.kind === 'blueprint' && s.id === blueprintId);
  if (match !== -1) inventory.selectedSlot = match;
}

export function getActiveWeaponId(inventory) {
  const slot = inventory.hotbar[inventory.selectedSlot];
  if (slot?.kind === 'tool' && inventory.tools[slot.id]) return slot.id;
  if (inventory.tools.emberSpear) return 'emberSpear';
  if (inventory.tools.flintAxe) return 'flintAxe';
  return 'hand';
}

export function getSlotBadgeCount(inventory, slot) {
  if (slot.kind === 'consumable') return inventory.resources[slot.id] ?? 0;
  if (slot.kind === 'tool') return inventory.tools[slot.id] ? 1 : 0;
  return null;
}
