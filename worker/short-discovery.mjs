// Opt-in discovery ranks only one bounded eligible chronological page. It
// consumes the requesting account's existing follow/like/reaction state and
// neither stores derived interests nor records new viewing/activity signals.
export const shortDiscoverySchema=[
  // Rowid is implicit in this SQLite index: equality on uid and descending
  // traversal give the most recent existing likes without a table scan.
  'CREATE INDEX IF NOT EXISTS short_like_by_viewer ON short_like(uid)'
];
const PAGE_SIZE=30,RECENT_LIKES=100;
export const validDiscoveryMode=mode=>mode==='forYou'||mode==='following';
export function validDiscoveryInput(input,withCursor=false){
  const before=input.before??Number.MAX_SAFE_INTEGER;
  return validDiscoveryMode(input.mode)&&(input.personalize===undefined||typeof input.personalize==='boolean')&&
    (!withCursor||(Number.isSafeInteger(before)&&before>=1));
}
const source='visible_short_clips';
function eligibility(uid,mode){
  // Every page and explicit-mode lookup checks current owner/viewer status.
  // A verified published clip need not already have an indexed profile or
  // personal public number. Preserve legitimate legacy publishers.
  return {sql:`
    AND length(${source}.owner) BETWEEN 1 AND 128
    AND ${source}.owner=trim(${source}.owner) AND instr(${source}.owner,char(0))=0
    AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=${source}.owner)
    AND NOT EXISTS(SELECT 1 FROM case_action a WHERE a.target=${source}.owner AND a.action='suspend' AND a.lifted_by IS NULL)
    AND NOT EXISTS(SELECT 1 FROM account_freeze f WHERE f.target=${source}.owner AND (f.expires IS NULL OR f.expires>unixepoch()))
    AND NOT EXISTS(SELECT 1 FROM short_hidden h WHERE h.viewer=? AND h.clip=${source}.id)
    AND NOT EXISTS(SELECT 1 FROM direct_block b WHERE b.uid=? AND b.peer=${source}.owner AND b.blocked=1)
    AND NOT EXISTS(SELECT 1 FROM direct_block b WHERE b.uid=${source}.owner AND b.peer=? AND b.blocked=1)
    ${mode==='following'?`AND ${source}.owner IN (SELECT f.owner FROM visible_short_follow f WHERE f.viewer=?)`:''}`,
    args:[uid,uid,uid,...(mode==='following'?[uid]:[])]};
}
function blendPage(page,interested){
  if(!interested.size)return page;
  const familiar=page.filter(row=>interested.has(row.owner));
  const discovery=page.filter(row=>!interested.has(row.owner));
  if(!familiar.length||!discovery.length)return page;
  const result=[];let i=0,j=0;
  while(i<familiar.length&&j<discovery.length){
    result.push(familiar[i++]);
    if(i<familiar.length)result.push(familiar[i++]);
    result.push(discovery[j++]);
  }
  return result.concat(familiar.slice(i),discovery.slice(j));
}
// columns/mediaFilter are server-owned projection fragments from shortAccount,
// not caller text. The cursor is raw chronological order, not recommendation
// order. The 31st eligible row is used only as a sentinel.
export async function shortDiscoveryPage(q,uid,input,columns,mediaFilter){
  const {sql,args}=eligibility(uid,input.mode),before=input.before??Number.MAX_SAFE_INTEGER;
  const chronological=`SELECT ${columns} rowid AS cursor,id,title,owner FROM ${source}
    WHERE object_key IS NOT NULL ${mediaFilter} AND length(id)=36 AND rowid<? ${sql}
    ORDER BY rowid DESC LIMIT ${PAGE_SIZE+1}`;
  const personalized=input.mode==='forYou'&&input.personalize===true;
  // A personalized page also uses exactly one D1 request. Materialize the
  // eligible 31-row window first, and the latest 100 existing likes before
  // joining author/reaction signals. The final sort is only the page window.
  const {results}=personalized?await q(`WITH page AS MATERIALIZED (${chronological}),
    recent AS MATERIALIZED (
      SELECT clip FROM short_like WHERE uid=? ORDER BY rowid DESC LIMIT ${RECENT_LIKES}
    ),
    interested AS MATERIALIZED (
      SELECT c.owner AS owner FROM recent l
        JOIN visible_short_clips c ON c.id=l.clip
        LEFT JOIN short_reaction r ON r.clip=l.clip AND r.uid=?
        WHERE COALESCE(r.kind,'like') IN ('like','love')
          AND c.owner IN (SELECT owner FROM page WHERE owner<>?)
          AND NOT EXISTS(SELECT 1 FROM short_hidden h WHERE h.viewer=? AND h.clip=c.id)
      UNION
      SELECT f.owner FROM visible_short_follow f
        WHERE f.viewer=? AND f.owner IN (SELECT owner FROM page WHERE owner<>?)
    )
    SELECT page.*,EXISTS(SELECT 1 FROM interested i WHERE i.owner=page.owner) AS interested
    FROM page ORDER BY cursor DESC`,before,...args,uid,uid,uid,uid,uid,uid).all()
    :await q(chronological,before,...args).all();
  const raw=results.slice(0,PAGE_SIZE);
  const nextCursor=results.length>PAGE_SIZE?raw.at(-1).cursor:null;
  const interested=new Set(raw.filter(row=>row.interested===1).map(row=>row.owner));
  const page=personalized?blendPage(raw,interested):raw;
  // Never expose the derived ranking signal, even to the querying account.
  return {clips:page.map(({interested:_private,...row})=>({...row,allowDownload:row.allowDownload!==0,canDelete:row.owner===uid})),nextCursor};
}
export async function shortDiscoveryLookup(q,uid,input,columns,mediaFilter){
  const {sql,args}=eligibility(uid,input.mode);
  return q(`SELECT ${columns} id,title,owner FROM ${source}
    WHERE id=? AND object_key IS NOT NULL ${mediaFilter} ${sql}`,input.clip,...args).first();
}
