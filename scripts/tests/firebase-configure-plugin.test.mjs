import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { addFirebaseConfigure } = require("../../plugins/withFirebaseConfigure.js");

// Expo SDK 58 템플릿: React Native 시작이 SceneDelegate 로 옮겨져 factory.startReactNative( 가 없다
const EXPO_58 = `internal import Expo
import FirebaseCore
import React

@main
class AppDelegate: ExpoAppDelegate {
  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return super.application(app, open: url, options: options)
  }
}
`;

const count = (text, part) => text.split(part).length - 1;

test("앱이 켜질 때 가장 먼저 Firebase 를 시작한다", () => {
  const out = addFirebaseConfigure(EXPO_58);
  assert.match(out, /launchOptions: \[[^\]]+\]\? = nil\n {2}\) -> Bool \{\n {4}FirebaseApp\.configure\(\)\n {4}let delegate/);
  assert.equal(count(out, "FirebaseApp.configure()"), 1);
  assert.equal(count(out, "import FirebaseCore"), 1);
});

test("이미 있으면 그대로 둔다", () => {
  const once = addFirebaseConfigure(EXPO_58);
  assert.equal(addFirebaseConfigure(once), once);
});

test("import 가 없으면 함께 넣는다", () => {
  const out = addFirebaseConfigure(EXPO_58.replace("import FirebaseCore\n", ""));
  assert.equal(count(out, "import FirebaseCore\n"), 1);
  assert.ok(out.indexOf("import FirebaseCore") < out.indexOf("@main"));
});

test("넣을 위치를 못 찾으면 빌드를 멈춘다", () => {
  assert.throws(() => addFirebaseConfigure("import Expo\nclass AppDelegate {}\n"), /FirebaseApp\.configure\(\)/);
});
