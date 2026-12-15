import {standardNumber} from './identity.mjs';
import {piDisplayNumber} from './pi-number-store.mjs';
import {isAppOwner} from './app-owners.mjs';
import {marketPayment} from './market-payment.mjs';
import {isSuspended} from './moderation.mjs';

export const marketplaceSchema=[
  `CREATE TABLE IF NOT EXISTS market_product (
    id TEXT PRIMARY KEY, seller TEXT NOT NULL, seller_name TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
    city TEXT NOT NULL, price INTEGER NOT NULL, photo TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL DEFAULT(unixepoch()), country TEXT, delivery TEXT
  )`,
  'CREATE INDEX IF NOT EXISTS market_seller_products ON market_product(seller,hidden,created DESC)',
  'CREATE INDEX IF NOT EXISTS market_visible_products ON market_product(hidden,created DESC)',
  'CREATE TABLE IF NOT EXISTS market_feature (seller TEXT PRIMARY KEY, product TEXT NOT NULL)',
  `CREATE TABLE IF NOT EXISTS market_order (
    id TEXT PRIMARY KEY, product TEXT NOT NULL, buyer TEXT NOT NULL, buyer_name TEXT NOT NULL, seller TEXT NOT NULL,
    seller_name TEXT NOT NULL, title TEXT NOT NULL, price INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'requested',
    created INTEGER NOT NULL DEFAULT(unixepoch()), buyer_number TEXT, listed_price INTEGER
  )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS market_one_open_order ON market_order(buyer,product) WHERE status IN ('requested','accepted','sent')",
  'CREATE INDEX IF NOT EXISTS market_seller_orders ON market_order(seller,created DESC)',
  'CREATE INDEX IF NOT EXISTS market_buyer_orders ON market_order(buyer,created DESC)',
  `CREATE TABLE IF NOT EXISTS market_file (
    product TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, purpose TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS market_file_checkout (
    order_id TEXT PRIMARY KEY, payment TEXT UNIQUE, txid TEXT UNIQUE, paid INTEGER,
    settled INTEGER, settlement_reference TEXT UNIQUE
  )`,
  `CREATE TRIGGER IF NOT EXISTS market_file_delivered AFTER UPDATE OF paid ON market_file_checkout
    WHEN OLD.paid IS NULL AND NEW.paid IS NOT NULL
    BEGIN UPDATE market_order SET status='received' WHERE id=NEW.order_id; END`,
];

export async function upgradeMarketplace(db,q){
  const additions={
    market_order:{buyer_number:'TEXT',listed_price:'INTEGER'},
    market_product:{country:'TEXT',delivery:'TEXT'},
  };
  const missingColumns=async()=>{
    const missing=[];
    for(const [table,columns] of Object.entries(additions)){
      const {results}=await q(`PRAGMA table_info(${table})`).all();
      for(const [name,type] of Object.entries(columns)){
        if(!results.some(row=>row.name===name))missing.push(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
      }
    }
    return missing;
  };
  const missing=await missingColumns();
  if(!missing.length)return;
  try{
    await db.batch(missing.map(sql=>db.prepare(sql)));
  }catch(error){
    if(!/duplicate column name/i.test(error.message)||(await missingColumns()).length)throw error;
  }
}

async function buyerNumber(q,uid){
  const displayed=await q(`SELECT ${piDisplayNumber('subject.uid')} AS number FROM (SELECT ? AS uid) subject`,uid).first();
  return displayed?.number??(await standardNumber(q,uid))?.number;
}

const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);
const piId=id=>typeof id==='string'&&/^pi:[\w-]{1,128}$/.test(id);
const field=(value,max)=>typeof value==='string'&&value.trim().length<=max?value.trim():'';
const photoOk=photo=>typeof photo==='string'&&photo.length<=150000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo);
const pageSize=9;
const deliveryMethods=new Set(['pickup','local','international','local_or_pickup']);
const visibleSeller=`NOT EXISTS(SELECT 1 FROM pi_account_deletion WHERE uid=p.seller)
  AND NOT EXISTS(SELECT 1 FROM case_action WHERE target=p.seller AND action='suspend' AND lifted_by IS NULL)
  AND NOT EXISTS(SELECT 1 FROM account_freeze WHERE target=p.seller AND (expires IS NULL OR expires>unixepoch()))`;
const noBlock=`NOT EXISTS(SELECT 1 FROM direct_block WHERE blocked=1 AND ((uid=? AND peer=p.seller) OR (uid=p.seller AND peer=?)))`;
const transitions={
  reject:{role:'seller',from:['requested'],to:'rejected'},
  accept:{role:'seller',from:['requested'],to:'accepted'},
  ship:{role:'seller',from:['accepted'],to:'sent'},
  receive:{role:'buyer',from:['sent'],to:'received'},
  cancel:{role:null,from:['requested','accepted'],to:'cancelled'},
};

const fileProjection='mf.name AS file_name,mf.mime AS file_mime,mf.size AS file_size,mf.purpose AS file_purpose';

export async function marketplace(q,uid,identity,input,json,owner,{db,env,file,store}={}){
  const {op,id}=input;
  const name=field(identity.displayName,35)||'مستخدم كليبي';
  const missing=()=>json({error:'المنتج غير متاح'},404);
  if(op==='marketList'){
    const seller=input.seller??'';
    if(seller&&!piId(seller))return missing();
    const offset=Number.isInteger(input.offset)?Math.min(900,Math.max(0,input.offset)):0;
    const search=field(input.search,80).toLowerCase();
    const category=['digital','physical'].includes(input.category)?input.category:'';
    const {results}=await q(`SELECT p.*,f.product IS NOT NULL AS featured,${fileProjection} FROM market_product p
      LEFT JOIN market_file mf ON mf.product=p.id
      LEFT JOIN market_feature f ON f.seller=p.seller AND f.product=p.id
      WHERE p.hidden=0 AND (?='' OR p.seller=?) AND ${visibleSeller} AND ${noBlock}
      AND (?='' OR (?='digital' AND mf.product IS NOT NULL) OR (?='physical' AND mf.product IS NULL))
      AND (?='' OR instr(lower(p.title||' '||p.description||' '||p.seller_name||' '||coalesce(p.city,'')||' '||coalesce(p.country,'')||' '||
        coalesce(mf.name,'')||' '||coalesce(mf.purpose,'')),?)>0)
      ORDER BY p.created DESC,p.rowid DESC LIMIT ? OFFSET ?`,
      seller,seller,uid,uid,category,category,category,search,search,pageSize+1,offset).all();
    return json({products:results.slice(0,pageSize),more:results.length>pageSize});
  }
  if(op==='marketProduct'){
    if(!uuid(id))return missing();
    const product=await q(`SELECT p.*,f.product IS NOT NULL AS featured,${fileProjection} FROM market_product p
      LEFT JOIN market_file mf ON mf.product=p.id
      LEFT JOIN market_feature f ON f.seller=p.seller AND f.product=p.id
      WHERE p.id=? AND p.hidden=0 AND ${visibleSeller} AND ${noBlock}`,id,uid,uid).first();
    if(!product)return missing();
    if(product.file_name){
      const purchased=await q(`SELECT o.id FROM market_order o JOIN market_file_checkout c ON c.order_id=o.id
        WHERE o.product=? AND o.buyer=? AND c.paid IS NOT NULL`,id,uid).first();
      product.downloadable=product.seller===uid||Boolean(purchased);
    }
    return json({product});
  }
  if(op==='marketFeatured'){
    if(!piId(input.seller))return missing();
    const product=await q(`SELECT p.id,p.title,p.price,p.seller FROM market_feature f JOIN market_product p ON p.id=f.product AND p.seller=f.seller
      WHERE f.seller=? AND p.hidden=0 AND ${visibleSeller} AND ${noBlock}`,input.seller,uid,uid).first();
    return json({product:product??null});
  }
  if(op==='marketSave'){
    const title=field(input.title,70),description=field(input.description,600),city=field(input.city,50);
    const country=field(input.country,60),purpose=field(input.purpose??input.file_purpose,400);
    const {price,photo,delivery}=input;
    if((id!=null&&!uuid(id))||!title||!description||!photoOk(photo)||!Number.isSafeInteger(price)||price<=0||price>1e10)
      return json({error:'تحقق من تفاصيل المنتج والصورة والسعر'},400);
    const existing=id&&await q(`SELECT f.product FROM market_file f JOIN market_product p ON p.id=f.product
      WHERE p.id=? AND p.seller=? AND p.hidden=0`,id,uid).first();
    if(file||existing){
      if(!purpose)return json({error:'اكتب استخدام الملف وطريقة تعديله'},400);
      if(existing){
        const saved=await q(`UPDATE market_product SET title=?,description=?,price=?,photo=? WHERE id=? AND seller=? AND hidden=0`,
          title,description,price,photo,id,uid).run();
        if(!saved.meta.changes)return missing();
        await q('UPDATE market_file SET purpose=? WHERE product=?',purpose,id).run();
        return json({id});
      }
      const productId=crypto.randomUUID();
      const remove=await store(productId);
      const [saved]=await db.batch([
        db.prepare(`INSERT INTO market_product(id,seller,seller_name,title,description,city,price,photo)
          SELECT ?,?,?,?,?,'',?,? WHERE (SELECT COUNT(*) FROM market_product WHERE seller=? AND hidden=0)<20`)
          .bind(productId,uid,name,title,description,price,photo,uid),
        db.prepare(`INSERT INTO market_file(product,name,mime,size,purpose)
          SELECT id,?,?,?,? FROM market_product WHERE id=?`).bind(file.name,file.mime,file.size,purpose,productId)
      ]);
      if(!saved.meta.changes){await remove();return json({error:'الحد الأقصى 20 منتجًا منشورًا'},409);}
      return json({id:productId});
    }
    if(input.digital===true)return json({error:'اختر الملف الأصلي'},400);
    if(!country||!city||!deliveryMethods.has(delivery))
      return json({error:'أدخل بلد السلعة واختر طريقة التوصيل'},400);
    if(id){
      const saved=await q(`UPDATE market_product SET title=?,description=?,city=?,price=?,photo=?,country=?,delivery=?
        WHERE id=? AND seller=? AND hidden=0`,title,description,city,price,photo,country,delivery,id,uid).run();
      return saved.meta.changes?json({id}):missing();
    }
    const productId=crypto.randomUUID();
    const saved=await q(`INSERT INTO market_product(id,seller,seller_name,title,description,city,price,photo,country,delivery)
      SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM market_product WHERE seller=? AND hidden=0)<20`,
      productId,uid,name,title,description,city,price,photo,country,delivery,uid).run();
    return saved.meta.changes?json({id:productId}):json({error:'الحد الأقصى 20 منتجًا منشورًا'},409);
  }
  if(op==='marketHide'||op==='marketFeature'){
    if(!uuid(id))return missing();
    const result=op==='marketHide'?await q('UPDATE market_product SET hidden=1,photo=\'\' WHERE seller=? AND id=? AND hidden=0',uid,id).run():
      await q(`INSERT INTO market_feature(seller,product) SELECT seller,id FROM market_product WHERE seller=? AND id=? AND hidden=0
        ON CONFLICT(seller) DO UPDATE SET product=excluded.product`,uid,id).run();
    return result.meta.changes?json({id}):missing();
  }
  if(op==='marketUnfeature'){
    await q('DELETE FROM market_feature WHERE seller=?',uid).run();
    return json({ok:true});
  }
  if(op==='marketBuyer'){
    const number=await buyerNumber(q,uid);
    return number?json({name,number}):json({error:'تعذّر تحميل آي دي كليبي'},503);
  }
  if(op==='marketOrders'){
    const offset=Number.isSafeInteger(input.offset)?Math.max(0,input.offset):0;
    const {results}=await q(`SELECT o.*,mf.product IS NOT NULL AS digital,c.payment,c.paid,c.settled
      FROM market_order o LEFT JOIN market_file mf ON mf.product=o.product
      LEFT JOIN market_file_checkout c ON c.order_id=o.id
      WHERE o.seller=? OR o.buyer=? ORDER BY o.created DESC,o.rowid DESC LIMIT 51 OFFSET ?`,uid,uid,offset).all();
    return json({orders:results.slice(0,50),more:results.length>50,owner:await isAppOwner(q,uid,owner)});
  }
  if(op==='marketSales'||op==='marketRecordSettlement'){
    if(!await isAppOwner(q,uid,owner))return json({error:'غير مصرح'},403);
    if(op==='marketSales'){
      const offset=Number.isSafeInteger(input.offset)?Math.max(0,input.offset):0;
      const {results}=await q(`SELECT o.id,o.title,o.seller_name,o.seller,o.price,c.paid,c.payment,c.settled
        FROM market_file_checkout c JOIN market_order o ON o.id=c.order_id
        WHERE c.paid IS NOT NULL AND o.seller<>? AND NOT EXISTS(SELECT 1 FROM clipi_app_owner a WHERE a.uid=o.seller)
        ORDER BY c.paid DESC,o.rowid DESC LIMIT 31 OFFSET ?`,owner??'',offset).all();
      return json({sales:results.slice(0,30),more:results.length>30});
    }
    const receipt=typeof input.receipt==='string'?input.receipt.trim().toLowerCase():'';
    if(!uuid(id)||!(/^[a-f0-9]{64}$/.test(receipt)))return json({error:'أدخل معرّف معاملة التحويل إلى البائع'},400);
    const result=await q(`UPDATE OR IGNORE market_file_checkout SET settled=unixepoch(),settlement_reference=?
      WHERE order_id=? AND paid IS NOT NULL AND settled IS NULL AND txid<>?`,receipt,id,receipt).run();
    return result.meta.changes?json({ok:true}):json({error:'تعذّر تسجيل التسوية'},409);
  }
  if(['marketPayQuote','marketPayApprove','marketPayComplete','marketPayRestore','marketPayCancel'].includes(op))
    return marketPayment(q,uid,input,env,json);
  if(op==='marketOrder'){
    if(!uuid(id)||!Number.isSafeInteger(input.price))return missing();
    const buyerName=input.buyerName===undefined?name:field(input.buyerName,60);
    const offer=input.offerPrice;
    if(!buyerName)return json({error:'أدخل اسم المشتري'},400);
    if(offer!==undefined&&(!Number.isSafeInteger(offer)||offer<=0||offer>=input.price))
      return json({error:'أدخل عرضًا أقل من السعر المعلن وأكبر من صفر'},400);
    const listing=await q('SELECT seller FROM market_product WHERE id=? AND hidden=0',id).first();
    if(!listing||listing.seller===uid||await isSuspended(q,listing.seller,owner))return missing();
    const number=await buyerNumber(q,uid);
    if(!number)return json({error:'تعذّر تحميل آي دي كليبي'},503);
    const created=await q(`INSERT OR IGNORE INTO market_order(id,product,buyer,buyer_name,seller,seller_name,title,price,buyer_number,listed_price,status)
      SELECT ?,p.id,?,?,p.seller,p.seller_name,p.title,COALESCE(?,p.price),?,p.price,
        CASE WHEN mf.product IS NOT NULL AND ? IS NULL THEN 'accepted' ELSE 'requested' END
      FROM market_product p LEFT JOIN market_file mf ON mf.product=p.id
      WHERE p.id=? AND p.hidden=0 AND p.price=? AND ${visibleSeller} AND ${noBlock}
      AND (mf.product IS NULL OR NOT EXISTS(SELECT 1 FROM market_order prev WHERE prev.product=p.id AND prev.buyer=? AND prev.status='received'))
      AND (SELECT COUNT(*) FROM market_order WHERE buyer=? AND status IN ('requested','accepted','sent'))<20`,
      crypto.randomUUID(),uid,buyerName,offer??null,number,offer??null,id,input.price,uid,uid,uid,uid).run();
    return created.meta.changes?json({ok:true}):json({error:'الطلب موجود بالفعل أو تغيّر توفر المنتج أو السعر'},409);
  }
  if(op==='marketOrderState'){
    const step=Object.hasOwn(transitions,input.action)?transitions[input.action]:null;
    if(!step||!uuid(id))return json({error:'طلب غير صالح'},400);
    const access=step.role?step.role+'=?':'(buyer=? OR seller=?)';
    const params=step.role?[uid]:[uid,uid];
    const restriction=input.action==='ship'?'AND NOT EXISTS(SELECT 1 FROM market_file WHERE product=market_order.product)':
      input.action==='cancel'?'AND NOT EXISTS(SELECT 1 FROM market_file_checkout WHERE order_id=market_order.id AND payment IS NOT NULL)':'';
    const result=await q(`UPDATE market_order SET status=? WHERE id=? AND ${access} AND status IN (${step.from.map(()=>'?').join(',')}) ${restriction}`,
      step.to,id,...params,...step.from).run();
    return result.meta.changes?json({ok:true}):json({error:'تعذّر تحديث حالة الطلب'},409);
  }
  return json({error:'طلب غير صالح'},400);
}
