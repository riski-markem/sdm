const BOM_RECIPES_AWAL = [
  {
    id: 'BOM-01',
    jenis: 'cairan',
    produkJadiId: 'ITM-06',
    bulkId: 'BB-001',
    takaranKg: 0.45,
    botolId: 'ITM-13',
    qtyBotol: 1,
    stickerId: 'ITM-24',
    qtySticker: 1,
  },
  {
    id: 'BOM-02',
    jenis: 'cairan',
    produkJadiId: 'ITM-09',
    bulkId: 'BB-001',
    takaranKg: 0.63,
    botolId: 'ITM-08',
    qtyBotol: 1,
    stickerId: null,
    qtySticker: 0,
  },
  {
    id: 'BOM-03',
    jenis: 'cairan',
    produkJadiId: 'ITM-04',
    bulkId: 'BB-001',
    takaranKg: 0.9,
    botolId: 'ITM-05',
    qtyBotol: 1,
    stickerId: 'ITM-22',
    qtySticker: 1,
  },
  {
    id: 'BOM-04',
    jenis: 'perakitan',
    produkJadiId: 'ITM-28',
    komponen: [
      { itemId: 'ITM-02', qty: 1 },
      { itemId: 'ITM-12', qty: 1 },
      { itemId: 'ITM-25', qty: 1 },
    ],
  },
  {
    id: 'BOM-05',
    jenis: 'perakitan',
    produkJadiId: 'ITM-29',
    komponen: [
      { itemId: 'ITM-02', qty: 1 },
      { itemId: 'ITM-15', qty: 1 },
      { itemId: 'ITM-26', qty: 1 },
    ],
  },
  {
    id: 'BOM-06',
    jenis: 'perakitan',
    produkJadiId: 'ITM-30',
    komponen: [
      { itemId: 'ITM-02', qty: 1 },
      { itemId: 'ITM-23', qty: 1 },
      { itemId: 'ITM-27', qty: 1 },
    ],
  },
];

function getBomRecipesAwal() {
  return JSON.parse(JSON.stringify(BOM_RECIPES_AWAL));
}

export { getBomRecipesAwal };
