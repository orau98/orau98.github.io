export const getPlantPartLabel = (plantPart, isEnglish = false) => {
  if (!isEnglish) return plantPart;
  return ({
    葉: 'Leaf',
    '葉柄・葉脈': 'Petiole and leaf veins',
    花: 'Flower',
    花蕾: 'Flower bud',
    実: 'Fruit',
    果実: 'Fruit',
    樹皮: 'Bark',
    茎: 'Stem',
    根: 'Root',
    新芽: 'Bud',
    芽: 'Bud',
  })[plantPart] || plantPart;
};
