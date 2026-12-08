const minimumIntervalMs=500;
const evidenceWindowMs=15_000;
const minimumConfidence=0.95;
const conflictingCigaretteLabels=new Set(['pen','pencil','vape','smoke','steam']);
const rules={
  smoking:{
    count:2,
    matches:sample=>sample.kind==='cigarette'&&sample.wholeObjectVisible===true&&
      ['attachedFlame','glowingEmber'].includes(sample.litTip),
    conflicts:sample=>conflictingCigaretteLabels.has(sample.kind),
  },
  suspectedMinor:{
    count:3,
    matches:sample=>sample.kind==='face'&&sample.clearFace===true&&
      Number.isInteger(sample.ageUpperBound)&&sample.ageUpperBound>=0&&sample.ageUpperBound<18,
    conflicts:sample=>sample.kind==='face'&&Number.isInteger(sample.ageUpperBound)&&sample.ageUpperBound>=18,
  },
  nudity:{
    count:2,
    matches:sample=>sample.kind==='explicitNudity'&&sample.unobscured===true,
    conflicts:sample=>sample.kind==='covered',
  },
};

function validSample(sample){
  return sample&&typeof sample==='object'&&typeof sample.track==='string'&&
    /^[a-zA-Z0-9_-]{1,64}$/.test(sample.track)&&Number.isSafeInteger(sample.atMs)&&sample.atMs>=0&&
    Number.isFinite(sample.confidence)&&sample.confidence>=0&&sample.confidence<=1;
}

// Confidence measures the relevant judgment, such as the estimated age bound,
// separately from confidence that an object or face was detected.
export function hasVideoReviewEvidence(reason,samples){
  if(!Object.hasOwn(rules,reason)||!Array.isArray(samples)||samples.length>48||!samples.every(validSample))return false;
  const {matches,conflicts,count}=rules[reason];
  const good=samples.filter(sample=>sample.confidence>=minimumConfidence&&matches(sample))
    .sort((a,b)=>a.atMs-b.atMs);
  for(const first of good){
    const end=first.atMs+evidenceWindowMs;
    const contradiction=samples.some(sample=>sample.track===first.track&&Math.abs(sample.atMs-first.atMs)<=evidenceWindowMs&&
      sample.confidence>=0.9&&conflicts(sample));
    if(contradiction)continue;
    let found=1;
    let last=first.atMs;
    for(const sample of good){
      if(sample.track!==first.track||sample.atMs<last+minimumIntervalMs||sample.atMs>end)continue;
      if(++found===count)return true;
      last=sample.atMs;
    }
  }
  return false;
}
