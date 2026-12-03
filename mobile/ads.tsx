import {useEffect, useState} from 'react';
import {Button, Platform, Text, View} from 'react-native';
import Constants from 'expo-constants';
import mobileAds, {
  AdEventType, AdsConsent, BannerAd, BannerAdSize, InterstitialAd, RewardedAd, RewardedAdEventType, TestIds,
} from 'react-native-google-mobile-ads';
import {loadMobileAds} from './api';

type ReadyAds = {banner?: string; preview: boolean};
let adInitialization: Promise<unknown> | undefined;

export function AndroidAds({visible}: {visible: boolean}) {
  const [ads, setAds] = useState<ReadyAds>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(()=>{
    if(Platform.OS!=='android')return;
    let active=true;
    async function prepare(){
      const {ads} = await loadMobileAds();
      const appId = Constants.expoConfig?.extra?.androidAdAppId;
      const preview = Constants.expoConfig?.extra?.adPreview === true;
      if(!preview && (!ads.enabled || ads.test_mode || !appId || appId !== ads.app_id))return;
      const consent = await AdsConsent.gatherConsent();
      if(!consent.canRequestAds || !active)return;
      adInitialization ??= mobileAds().initialize().catch(error=>{adInitialization=undefined;throw error});
      await adInitialization;
      if(active)setAds({preview,banner:preview?TestIds.BANNER:ads.banner_unit_id||undefined});
    }
    void prepare().catch(()=>{});
    return()=>{active=false};
  },[]);

  function showTestAd(rewarded: boolean){
    setMessage('');setBusy(true);
    const unsubscribers: (()=>void)[]=[];
    let earned=false;
    const finish=(text: string)=>{
      unsubscribers.forEach(unsubscribe=>unsubscribe());
      setBusy(false);setMessage(text);
    };
    const failed=()=>finish('Test ad unavailable');
    const closed=()=>finish(earned?'Test reward earned':'Test ad closed');
    if(rewarded){
      const ad=RewardedAd.createForAdRequest(TestIds.REWARDED);
      unsubscribers.push(
        ad.addAdEventListener(AdEventType.ERROR,failed),
        ad.addAdEventListener(AdEventType.CLOSED,closed),
        ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD,()=>{earned=true}),
        ad.addAdEventListener(RewardedAdEventType.LOADED,()=>void ad.show().catch(failed)),
      );
      ad.load();
    }else{
      const ad=InterstitialAd.createForAdRequest(TestIds.INTERSTITIAL);
      unsubscribers.push(
        ad.addAdEventListener(AdEventType.ERROR,failed),
        ad.addAdEventListener(AdEventType.CLOSED,closed),
        ad.addAdEventListener(AdEventType.LOADED,()=>void ad.show().catch(failed)),
      );
      ad.load();
    }
  }

  if(!visible||!ads)return null;
  return <View style={{alignItems:'center'}}>
    {ads.banner&&<BannerAd unitId={ads.banner} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}/>}
    {ads.preview&&<>
      <Button title="Test interstitial" disabled={busy} onPress={()=>showTestAd(false)}/>
      <Button title="Test rewarded ad" disabled={busy} onPress={()=>showTestAd(true)}/>
      {!!message&&<Text accessibilityLiveRegion="polite">{message}</Text>}
    </>}
  </View>;
}
