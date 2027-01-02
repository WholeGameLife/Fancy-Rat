'use strict'

// 每个模型独立构建配方索引。加量料理只写入本模型的 dishes 副本。
function createDiet(data, rollFromWeights) {
  const { sim } = data
  const snackIds = Object.keys(data.snacks || {})
  const ingredientIds = Object.keys(data.ingredients || {})
  const signatureDishIds = Object.keys(data.dishes).filter(id => !data.dishes[id].fallback)
  const recipeGroups = {}
  for (const baseId of signatureDishIds) {
    const base = data.dishes[baseId]
    recipeGroups[baseId] = [baseId]
    for (const [extra, name] of Object.entries(data.recipeVariants[baseId])) {
      const additions = extra.split('+').sort()
      const id = baseId + ':' + additions.join('+')
      const recipe = base.recipe.concat(additions)
      data.dishes[id] = { ...base, id, baseId, name, shortName: name, recipe, food: base.food + sim.extraFood * additions.length }
      recipeGroups[baseId].push(id)
    }
  }
  const dishIds = Object.keys(data.dishes)
  const recipeIds = dishIds.filter(id => !data.dishes[id].fallback)
  // 食谱、库存按具体菜品记录，成就和里程碑按基础配方分组计数。
  function recipeGroupCount(ids) {
    return signatureDishIds.filter(base => recipeGroups[base].some(id => ids.includes(id))).length
  }
  const validRecipeCount = count => Number.isInteger(count) && count > 0 && count <= signatureDishIds.length
  const tasteKeys = Object.keys(sim.tasteMultipliers)
  const recipeLookup = {}
  for (const id of recipeIds) {
    const key = data.dishes[id].recipe.slice().sort().join('+')
    recipeLookup[key] = id
  }

  function pickAppetiteArchetype(primaryTrait, random = Math.random) {
    const probs = {}
    for (const [id, def] of Object.entries(data.appetiteArchetypes)) probs[id] = def.prob
    for (const rule of data.appetiteAdjustments) {
      if (rule.traits.includes(primaryTrait)) {
        probs[rule.appetite] = Math.max(rule.floor, probs[rule.appetite] + rule.delta)
      }
    }
    return rollFromWeights(probs, random)
  }

  function enforceTasteGuarantees(snackTastes, dishTastes, random = Math.random) {
    for (const id of snackIds) {
      if (data.snacks[id].noDislike && snackTastes[id] === 'dislike') snackTastes[id] = 'neutral'
    }
    if (snackIds.length && !snackIds.some(id => snackTastes[id] === 'favorite')) {
      const pick = snackIds[Math.floor(random() * snackIds.length)]
      snackTastes[pick] = 'favorite'
    }
    if (signatureDishIds.length && !signatureDishIds.some(id => dishTastes[id] === 'favorite')) {
      const pick = signatureDishIds[Math.floor(random() * signatureDishIds.length)]
      dishTastes[pick] = 'favorite'
    }
  }

  function generateTastes(primaryTrait, random = Math.random) {
    const appetite = pickAppetiteArchetype(primaryTrait, random)
    const weights = data.appetiteArchetypes[appetite].weights
    const snackTastes = {}
    const dishTastes = {}
    for (const id of snackIds) {
      snackTastes[id] = rollFromWeights(weights, random)
    }
    for (const id of dishIds) {
      dishTastes[id] = rollFromWeights(weights, random)
    }
    enforceTasteGuarantees(snackTastes, dishTastes, random)
    return { appetite, snackTastes, dishTastes }
  }

  function inheritTastes(parentA, parentB, primaryTrait, random = Math.random) {
    const rollArch = random()
    const appetite = rollArch < sim.appetiteParentChance && parentA && data.appetiteArchetypes[parentA.appetite]
      ? parentA.appetite
      : rollArch < sim.appetiteParentChance * 2 && parentB && data.appetiteArchetypes[parentB.appetite]
        ? parentB.appetite
        : pickAppetiteArchetype(primaryTrait, random)
    const weights = data.appetiteArchetypes[appetite].weights
    const snackTastes = {}
    const dishTastes = {}
    for (const id of snackIds) {
      const r = random()
      snackTastes[id] = r < sim.tasteParentChance && parentA && parentA.snackTastes && parentA.snackTastes[id]
        ? parentA.snackTastes[id]
        : r < sim.tasteParentChance * 2 && parentB && parentB.snackTastes && parentB.snackTastes[id]
          ? parentB.snackTastes[id]
          : rollFromWeights(weights, random)
    }
    for (const id of dishIds) {
      const r = random()
      dishTastes[id] = r < sim.tasteParentChance && parentA && parentA.dishTastes && parentA.dishTastes[id]
        ? parentA.dishTastes[id]
        : r < sim.tasteParentChance * 2 && parentB && parentB.dishTastes && parentB.dishTastes[id]
          ? parentB.dishTastes[id]
          : rollFromWeights(weights, random)
    }
    enforceTasteGuarantees(snackTastes, dishTastes, random)
    return { appetite, snackTastes, dishTastes }
  }

  const clues = data.recipeClues

  function recipeHint(s, dishId) {
    const locked = recipeIds.filter(id => !s.recipesUnlocked.includes(id))
    if (!locked.length) return null
    const dish = data.dishes[locked.includes(dishId) ? dishId : locked[Math.abs(s.calendarDay) % locked.length]]
    const amounts = Object.entries(recipeAmounts(dish.recipe))
    return amounts.map(([id, qty], i) => {
      const name = i === amounts.length - 1 && clues[id] ? clues[id] : data.ingredients[id].shortName
      return name + (qty > 1 ? '×' + qty : '')
    }).join(' + ')
  }

  // 列表记录每份的用料，重复的 ID 代表加量，整锅份数单独计算。
  function recipeAmounts(list) {
    const amounts = {}
    for (const id of list) amounts[id] = (amounts[id] || 0) + 1
    return amounts
  }

  function matchRecipe(list) {
    if (!Array.isArray(list) || list.length < 2 || list.length > 6) return null
    if (!list.every(id => ingredientIds.includes(id))) return null
    const counts = Object.values(recipeAmounts(list))
    if (counts.length < 2 || counts.length > 3 || counts.some(n => n > 2)) return null
    const key = list.slice().sort().join('+')
    return data.dishes[recipeLookup[key] || 'homeMix']
  }

  function recipeLimit(s, list) {
    if (!matchRecipe(list)) return 0
    const limits = Object.entries(recipeAmounts(list)).map(([id, amount]) =>
      Math.floor((s.ingredients[id] || 0) / amount))
    return Math.min(...limits)
  }

  function tasteTitle(pet) {
    if (!pet) return null
    const snackDone = Array.isArray(pet.snackDiscovered) && pet.snackDiscovered.length >= snackIds.length
    const sigDishCount = recipeGroupCount(pet.dishDiscovered || [])
    const dishDone = sigDishCount >= signatureDishIds.length
    if (!snackDone && !dishDone) return null
    const pool = []
    for (const id of snackIds) pool.push(pet.snackTastes && pet.snackTastes[id])
    for (const id of signatureDishIds) pool.push(pet.dishTastes && pet.dishTastes[id])
    const fav = pool.filter(v => v === 'favorite').length
    const like = pool.filter(v => v === 'like').length
    const dislike = pool.filter(v => v === 'dislike').length
    const match = data.tasteTitles.find(rule =>
      fav + like >= rule.likes && fav >= rule.favorites && dislike >= rule.dislikes &&
      (rule.maxDislikes === undefined || dislike <= rule.maxDislikes))
    return match.name
  }

  function tasteBubble(taste, itemName, isDish) {
    const line = data.tasteLines[taste]
    return (isDish ? line.dish : line.snack).replace('{食物}', itemName)
  }

  return {
    snackIds, ingredientIds, dishIds, signatureDishIds, recipeIds, recipeGroups,
    recipeGroupCount, validRecipeCount, recipeAmounts, recipeLimit, matchRecipe, recipeHint,
    tasteKeys, generateTastes, inheritTastes, enforceTasteGuarantees, tasteTitle, tasteBubble
  }
}

if (typeof module !== 'undefined') module.exports = createDiet
