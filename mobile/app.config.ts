import type {ConfigContext, ExpoConfig} from 'expo/config';

const sampleAndroidAppId = 'ca-app-pub-3940256099942544~3347511713';

export default function config({config}: ConfigContext): ExpoConfig {
  const androidAdAppId = process.env.ADMOB_ANDROID_APP_ID || sampleAndroidAppId;
  if (!/^ca-app-pub-\d+~\d+$/.test(androidAdAppId)) throw new Error('Invalid Android AdMob app ID');
  return {
    ...config,
    name: config.name ?? "ThaiLotto Insight",
    slug: config.slug ?? "thai-lotto-insight",
    plugins: [...(config.plugins ?? []), ['react-native-google-mobile-ads', {
      androidAppId: androidAdAppId,
      delayAppMeasurementInit: true,
    }]],
    extra: {...config.extra, androidAdAppId, adPreview: process.env.ANDROID_AD_PREVIEW === 'true'},
  };
}
