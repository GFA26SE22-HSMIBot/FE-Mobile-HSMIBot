const { withGradleProperties } = require('expo/config-plugins');

// With the current Android dependencies R8 removes the no-argument
// WorkDatabase_Impl constructor required by WorkManager at application startup.
// Keep this setting across Expo prebuilds until a minified cold start is verified.
module.exports = function withAndroidBackgroundWork(config) {
  return withGradleProperties(config, (result) => {
    const key = 'android.enableMinifyInReleaseBuilds';
    const props = result.modResults.filter((item) => item.type !== 'property' || item.key !== key);
    props.push({type: 'property', key, value: 'false'});
    result.modResults = props;
    return result;
  });
};
