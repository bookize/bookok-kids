const DEFAULT_KAKAO_NATIVE_APP_KEY = "1495f88302a5fbf70f36c44ecf7519ed";

module.exports = ({ config }) => {
  const kakaoKey = process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY || DEFAULT_KAKAO_NATIVE_APP_KEY;
  const plugins = (config.plugins ?? []).map((plugin) => {
    if (Array.isArray(plugin) && plugin[0] === "@react-native-kakao/core") {
      return [
        "@react-native-kakao/core",
        {
          ...plugin[1],
          nativeAppKey: kakaoKey,
        },
      ];
    }
    return plugin;
  });

  return {
    ...config,
    plugins,
    ios: {
      ...config.ios,
      googleServicesFile:
        process.env.GOOGLE_SERVICE_INFO_PLIST ?? config.ios?.googleServicesFile ?? "./GoogleService-Info.plist",
    },
    android: {
      ...config.android,
      googleServicesFile:
        process.env.GOOGLE_SERVICES_JSON ?? config.android?.googleServicesFile ?? "./google-services.json",
    },
    extra: {
      ...config.extra,
      kakaoNativeAppKey: kakaoKey,
    },
  };
};
