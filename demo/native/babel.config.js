// React Native's preset does not enable `allowDeclareFields`, so without this, the build fails at the
// `declare` fields in @loyc/hydral/src/holders/holders.ts: "The 'declare' modifier is only allowed when
// the 'allowDeclareFields' option of @babel/plugin-transform-flow-strip-types or @babel/preset-flow is
// enabled."
const stripTypes = '@babel/plugin-transform-typescript';

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  overrides: [
    { test: /\.ts$/, plugins: [[stripTypes, { allowDeclareFields: true }]] },
    { test: /\.tsx$/, plugins: [[stripTypes, { allowDeclareFields: true, isTSX: true }]] },
  ],
};
