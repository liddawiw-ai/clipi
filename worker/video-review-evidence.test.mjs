import assert from 'node:assert/strict';
import test from 'node:test';
import {hasVideoReviewEvidence} from './video-review-evidence.mjs';

const frames=(evidence,times=[0,800,1600])=>times.map(atMs=>({
  track:'subject',atMs,confidence:.98,...evidence,
}));

test('smoking requires a whole conventional cigarette with a burning tip on the same track',()=>{
  const cigarette={kind:'cigarette',wholeObjectVisible:true,litTip:'attachedFlame'};
  assert.equal(hasVideoReviewEvidence('smoking',frames(cigarette)),true);
  for(const kind of ['pen','pencil','vape','smoke','steam']){
    assert.equal(hasVideoReviewEvidence('smoking',frames({...cigarette,kind})),false);
    assert.equal(hasVideoReviewEvidence('smoking',[...frames(cigarette),...frames({kind},[900])]),false);
  }
  assert.equal(hasVideoReviewEvidence('smoking',frames({...cigarette,wholeObjectVisible:false})),false);
  assert.equal(hasVideoReviewEvidence('smoking',frames({...cigarette,litTip:'nearbyFlame'})),false);
  assert.equal(hasVideoReviewEvidence('smoking',frames(cigarette,[0,0,100])),false);
  assert.equal(hasVideoReviewEvidence('smoking',frames(cigarette,[0,16_000])),false);
  assert.equal(hasVideoReviewEvidence('smoking',frames(cigarette,[0,800]).map((sample,index)=>({...sample,track:String(index)}))),false);
});

test('an apparent minor requires three clear observations with an upper age estimate below eighteen',()=>{
  const face={kind:'face',clearFace:true,ageUpperBound:15};
  assert.equal(hasVideoReviewEvidence('suspectedMinor',frames(face)),true);
  assert.equal(hasVideoReviewEvidence('suspectedMinor',frames(face,[0,800])),false);
  assert.equal(hasVideoReviewEvidence('suspectedMinor',frames({...face,clearFace:false})),false);
  assert.equal(hasVideoReviewEvidence('suspectedMinor',frames({...face,ageUpperBound:18})),false);
  assert.equal(hasVideoReviewEvidence('suspectedMinor',frames({...face,confidence:.89})),false);
  assert.equal(hasVideoReviewEvidence('suspectedMinor',[...frames(face),...frames({...face,ageUpperBound:22},[1700])]),false);
});

test('nudity requires clear evidence and ordinary visible skin or swimwear do not match',()=>{
  const nudity={kind:'explicitNudity',unobscured:true};
  assert.equal(hasVideoReviewEvidence('nudity',frames(nudity,[0,800])),true);
  assert.equal(hasVideoReviewEvidence('nudity',frames({...nudity,unobscured:false})),false);
  assert.equal(hasVideoReviewEvidence('nudity',frames({...nudity,kind:'swimwear'})),false);
  assert.equal(hasVideoReviewEvidence('nudity',frames({...nudity,kind:'skin'})),false);
  assert.equal(hasVideoReviewEvidence('nudity',[...frames(nudity),...frames({kind:'covered'},[900])]),false);
});
