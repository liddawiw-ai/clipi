import React, {useEffect, useState} from 'react';
import {Alert,InteractionManager,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import Constants from 'expo-constants';

let adSetup;
let adInitialization;

function initializeAds(sdk) {
  adInitialization ??= sdk.default().initialize().catch(error => {
    adInitialization = undefined;
    throw error;
  });
  return adInitialization;
}

function prepareAds() {
  adSetup ??= Promise.resolve().then(async () => {
    const sdk = require('react-native-google-mobile-ads');
    const consent = await sdk.AdsConsent.gatherConsent();
    if (consent.canRequestAds) await initializeAds(sdk);
    return {sdk, consent};
  }).catch(error => {
    adSetup = undefined;
    throw error;
  });
  return adSetup;
}

export default function AndroidRoomsBanner({locale}) {
  const [setup, setSetup] = useState(null);
  const [adFailed, setAdFailed] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const task = InteractionManager.runAfterInteractions(() => {
      prepareAds().then(result => {
        if (active) setSetup(result);
      }).catch(() => {});
    });
    return () => {
      active = false;
      task.cancel();
    };
  }, []);

  if (!setup) return null;
  const {sdk, consent} = setup;
  const {AdsConsent, AdsConsentPrivacyOptionsRequirementStatus, BannerAd, BannerAdSize, TestIds} = sdk;
  const showPrivacy = consent.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  const privacyLabel = locale === 'ar' ? 'خيارات خصوصية الإعلانات' : 'Ad privacy options';
  const unitId = Constants.expoConfig?.extra?.androidBannerUnitId ?? TestIds.BANNER;
  const showAd = consent.canRequestAds && !adFailed && !privacyOpen;
  if (!showAd && !showPrivacy) return null;

  async function updatePrivacy() {
    setPrivacyOpen(true);
    try {
      await AdsConsent.showPrivacyOptionsForm();
      const updatedConsent = await AdsConsent.getConsentInfo();
      if (updatedConsent.canRequestAds) await initializeAds(sdk);
      const updatedSetup = {sdk, consent: updatedConsent};
      adSetup = Promise.resolve(updatedSetup);
      setSetup(updatedSetup);
      setAdFailed(false);
    } catch {
      Alert.alert(privacyLabel, locale === 'ar' ? 'تعذّر فتح خيارات الخصوصية.' : 'Privacy options could not be loaded.');
    } finally {
      setPrivacyOpen(false);
    }
  }

  return <View style={{alignItems: 'center', marginVertical: 12}}>
    {showAd && <BannerAd
      unitId={__DEV__ ? TestIds.BANNER : unitId}
      size={BannerAdSize.BANNER}
      requestOptions={{requestNonPersonalizedAdsOnly: true}}
      onAdFailedToLoad={() => setAdFailed(true)}
    />}
    {showPrivacy && <Pressable accessibilityRole="button" disabled={privacyOpen} onPress={updatePrivacy} style={{padding: 10}}>
      <Text style={{color: '#11685c'}}>{privacyLabel}</Text>
    </Pressable>}
  </View>;
}
