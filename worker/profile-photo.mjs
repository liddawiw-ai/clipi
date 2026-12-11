export const profilePhotoSchema = `CREATE TABLE IF NOT EXISTS pi_profile_photo(
  uid TEXT PRIMARY KEY NOT NULL, avatar TEXT NOT NULL, revision TEXT NOT NULL)`;

function isJpeg(value,max){
  return typeof value==='string'&&value.length<=max&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(value);
}

export async function profilePhoto(q,db,uid,input,json){
  if(input.op==='profilePhotoRead'){
    const current=await q('SELECT avatar FROM pi_profile_photo WHERE uid=?',uid).first();
    return json({avatar:current?.avatar??null});
  }

  const {avatar,thumbnail}=input;
  const name=typeof input.name==='string'?input.name.trim().slice(0,35):'';
  const emoji=typeof avatar==='string'&&/^[\p{Extended_Pictographic}\uFE0F]{1,4}$/u.test(avatar);
  if(!name||(emoji?thumbnail!==avatar:!isJpeg(avatar,620000)||!isJpeg(thumbnail,36000)))
    return json({error:'صورة الحساب غير صالحة'},400);

  await db.batch([
    q(`INSERT INTO pi_profile_photo(uid,avatar,revision) VALUES(?,?,?)
      ON CONFLICT(uid) DO UPDATE SET avatar=excluded.avatar,revision=excluded.revision`,uid,avatar,crypto.randomUUID()),
    q(`INSERT INTO short_profile(uid,name,avatar) VALUES(?,?,?)
      ON CONFLICT(uid) DO UPDATE SET avatar=excluded.avatar`,uid,name,thumbnail),
    q(`INSERT INTO gift_avatar(uid,avatar) VALUES(?,?)
      ON CONFLICT(uid) DO UPDATE SET avatar=excluded.avatar`,uid,avatar)
  ]);
  return json({saved:true});
}
