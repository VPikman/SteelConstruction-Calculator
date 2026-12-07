# iPhone app

The app bundles the existing calculator and runs it offline. It keeps the interactive 3D model and the estimate calculation. The iOS share button exports a calculated estimate as text. The app requires iOS 17 or later.

## Build and submit

Open `ios/Calculator.xcodeproj` in Xcode on a Mac. Choose the Calculator scheme and an iPhone simulator or a device. To build a simulator version without signing, run:

```sh
xcodebuild -project ios/Calculator.xcodeproj -scheme Calculator -configuration Debug -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build
```

For distribution, select your Apple Developer team under Signing & Capabilities. Register `com.strommontazh.buildingcalculator` with that team if available, or replace the bundle ID in `Calculator.xcconfig` and use the same ID in App Store Connect.

Create the iOS app record in App Store Connect. Archive the app in Xcode for a generic iOS device and use Organizer to validate and upload it. Test the uploaded build in TestFlight. Before submitting for App Review, add the required listing information, screenshots, support URL and privacy policy URL. Verify the app privacy answers against the submitted build.
