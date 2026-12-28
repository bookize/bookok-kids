const { withAppDelegate } = require("expo/config-plugins");

const CONFIGURE = "FirebaseApp.configure()";
const LAUNCH_METHOD = /didFinishLaunchingWithOptions launchOptions:[^{]*\{[ \t]*\n/;

/**
 * AppDelegate 의 didFinishLaunching 맨 앞에 FirebaseApp.configure() 를 넣는다.
 *
 * @react-native-firebase/app 26.4.2 플러그인은 AppDelegate 에서 factory.startReactNative( 를 찾아 이 줄을 넣는데,
 * Expo SDK 58 은 그 호출을 SceneDelegate 로 옮겨서 경고만 남기고 건너뛴다. 그러면 iOS 앱이 켜지자마자 꺼진다.
 * 넣을 위치를 못 찾으면 꺼지는 앱이 배포되지 않도록 prebuild 를 멈춘다.
 */
function addFirebaseConfigure(contents) {
  if (contents.includes(CONFIGURE)) return contents;
  if (!LAUNCH_METHOD.test(contents)) {
    throw new Error(`AppDelegate.swift 에서 ${CONFIGURE} 를 넣을 위치를 찾지 못했습니다. plugins/withFirebaseConfigure.js 를 확인하세요.`);
  }
  const withImport = /^import FirebaseCore$/m.test(contents) ? contents : `import FirebaseCore\n${contents}`;
  return withImport.replace(LAUNCH_METHOD, (method) => `${method}    ${CONFIGURE}\n`);
}

module.exports = (config) =>
  withAppDelegate(config, (mod) => {
    mod.modResults.contents = addFirebaseConfigure(mod.modResults.contents);
    return mod;
  });
module.exports.addFirebaseConfigure = addFirebaseConfigure;
