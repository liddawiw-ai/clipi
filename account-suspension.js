import {Alert} from 'react-native';
import auth from '@react-native-firebase/auth';
import {ui} from './interface-language.mjs';

let signingOut=null;
export function enforceAccountSuspension(result,user){
  if(result?.code!=='ACCOUNT_SUSPENDED'||!user||auth().currentUser?.uid!==user.uid||signingOut===user.uid)return;
  signingOut=user.uid;
  Alert.alert(ui('الحساب موقوف'),ui(result.error));
  void auth().signOut().catch(()=>{}).finally(()=>{if(signingOut===user.uid)signingOut=null;});
}
