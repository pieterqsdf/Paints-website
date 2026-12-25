export const demoItems=[
{id:'i1',name:'Paintballgeweer',sku:'PB-GUN',stock_type:'rental',stock_quantity:42,blocked_quantity:2,reorder_level:0,unit:'stuk',active:true},
{id:'i2',name:'Masker',sku:'PB-MASK',stock_type:'rental',stock_quantity:48,blocked_quantity:1,reorder_level:0,unit:'stuk',active:true},
{id:'i3',name:'Hopper',sku:'PB-HOP',stock_type:'rental',stock_quantity:45,blocked_quantity:0,reorder_level:0,unit:'stuk',active:true},
{id:'i4',name:'Luchtdrukfles',sku:'PB-AIR',stock_type:'rental',stock_quantity:44,blocked_quantity:1,reorder_level:0,unit:'stuk',active:true},
{id:'i5',name:'Loop',sku:'PB-BAR',stock_type:'rental',stock_quantity:45,blocked_quantity:0,reorder_level:0,unit:'stuk',active:true},
{id:'i6',name:'Doos paintballs',sku:'PB-PAINT',stock_type:'consumable',stock_quantity:86,blocked_quantity:0,reorder_level:20,unit:'doos',active:true},
{id:'i7',name:'Luchtbunker',sku:'PB-BUNKER',stock_type:'rental',stock_quantity:30,blocked_quantity:0,reorder_level:0,unit:'stuk',active:true},
{id:'i8',name:'Blower',sku:'PB-BLOW',stock_type:'rental',stock_quantity:4,blocked_quantity:0,reorder_level:0,unit:'stuk',active:true},
{id:'i9',name:'Vulstation',sku:'PB-FILL',stock_type:'rental',stock_quantity:4,blocked_quantity:0,reorder_level:0,unit:'stuk',active:true},
];
export const demoProducts=[
{id:'p1',name:'Paintballset',sku:'PROD-SET',description:'Volledige set voor Ã©Ã©n speler',unit_price:26,active:true,product_items:[{item_id:'i1',quantity:1},{item_id:'i2',quantity:1},{item_id:'i3',quantity:1},{item_id:'i4',quantity:1},{item_id:'i5',quantity:1}]},
{id:'p2',name:'Reserve paintballset',sku:'PROD-RES',description:'Reservemateriaal, niet afzonderlijk verkocht',unit_price:0,active:true,product_items:[{item_id:'i1',quantity:1},{item_id:'i2',quantity:1},{item_id:'i3',quantity:1},{item_id:'i4',quantity:1},{item_id:'i5',quantity:1}]},
{id:'p3',name:'Doos paintballs',sku:'PROD-PAINT',description:'Verbruiksdoos paintballs',unit_price:42,active:true,product_items:[{item_id:'i6',quantity:1}]},
{id:'p4',name:'Luchtbunker',sku:'PROD-BUNKER',description:'Opblaasbare bunker',unit_price:18,active:true,product_items:[{item_id:'i7',quantity:1}]},
{id:'p5',name:'Blower',sku:'PROD-BLOW',description:'Blower voor luchtbunkers',unit_price:0,active:true,product_items:[{item_id:'i8',quantity:1}]},
{id:'p6',name:'Vulstation',sku:'PROD-FILL',description:'Vulstation perslucht',unit_price:30,active:true,product_items:[{item_id:'i9',quantity:1}]}
];
export const demoPackages=[{id:'k1',name:'Standaard pakket',slug:'standaard',description:'Basis voor groepen vanaf 10 spelers',active:true,package_products:[{product_id:'p1',quantity:10},{product_id:'p3',quantity:5},{product_id:'p6',quantity:1}]}];
export const demoRules=[
{id:'r1',name:'Reserve paintballsets',source_product_id:'p1',target_product_id:'p2',active:true,dependency_rule_tiers:[{id:'t1',min_quantity:1,max_quantity:10,output_quantity:1},{id:'t2',min_quantity:11,max_quantity:20,output_quantity:2},{id:'t3',min_quantity:21,max_quantity:30,output_quantity:3}]},
{id:'r2',name:'Blowers voor luchtbunkers',source_product_id:'p4',target_product_id:'p5',active:true,dependency_rule_tiers:[{id:'t4',min_quantity:1,max_quantity:10,output_quantity:1},{id:'t5',min_quantity:11,max_quantity:30,output_quantity:2}]}
];
