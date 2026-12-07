import {diamondBalance} from './diamond-wallet.mjs';
import {phoneTrialBalance} from './phone-trial-wallet.mjs';

const cte = `WITH paid_users AS (
  SELECT uid FROM diamond_purchase WHERE payment GLOB 'store:*' OR payment GLOB 'native:*'
    OR payment GLOB 'phone-points:*' OR payment GLOB 'owner-recharge:*' OR payment GLOB 'agent-recharge:*'
  UNION SELECT sender FROM paid_room_gift WHERE wallet_scope='phone' AND sender IS NOT NULL
  UNION SELECT uid FROM game_cosmetic_purchase WHERE wallet_scope='phone'
  UNION SELECT uid FROM owner_diamond_deduction
), trial_users AS (
  SELECT uid FROM phone_trial_grant
  UNION SELECT sender FROM phone_trial_gift
  UNION SELECT uid FROM phone_wheel_bet
), users AS (
  SELECT uid FROM paid_users
  UNION SELECT uid FROM trial_users
  UNION SELECT uid FROM phone_diamond_balance_reset
), totals AS (
  SELECT users.uid,
    (${diamondBalance(true).replaceAll('?', 'users.uid')}) AS paid,
    (${diamondBalance(true,true).replaceAll('?', 'users.uid')}) AS store,
    (${phoneTrialBalance.replaceAll('?', 'users.uid')}) AS trial
  FROM users
)`;
const pending = `SELECT 1 FROM phone_wheel_bet b
  WHERE NOT EXISTS (SELECT 1 FROM phone_wheel_round r WHERE r.round=b.round)`;
const resetId = 'android-wallet-reset-2026-12-07';
export const preview = `${cte}
SELECT count(CASE WHEN paid<>0 THEN 1 END) AS paid_accounts,
  COALESCE(SUM(paid),0) AS paid_total,
  count(CASE WHEN store<>0 THEN 1 END) AS store_accounts,
  count(CASE WHEN trial<>0 THEN 1 END) AS trial_accounts,
  COALESCE(SUM(trial),0) AS trial_total,
  EXISTS(${pending}) AS unsettled,
  (SELECT COUNT(*) FROM phone_diamond_balance_reset WHERE reset_id='${resetId}') AS reset_entries
FROM totals;`;
export const apply = `${cte}
INSERT INTO phone_diamond_balance_reset(uid,reset_id,paid_delta,store_delta,trial_delta)
SELECT uid,'${resetId}',paid,store,trial FROM totals
WHERE (paid<>0 OR store<>0 OR trial<>0)
  AND NOT EXISTS (${pending})
  AND NOT EXISTS (SELECT 1 FROM phone_diamond_balance_reset WHERE reset_id='${resetId}');`;
