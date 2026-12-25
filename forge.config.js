const { FusesPlugin } = require("@electron-forge/plugin-fuses");
const { FuseV1Options, FuseVersion } = require("@electron/fuses");
const prepare = require("./electron/prepare");

// Nur diese Dateien kommen in die App
const INCLUDED = /^\/(package\.json|LICENSE|node_modules|app|electron(\/(main|preload)\.js)?$)/;

module.exports = {
  packagerConfig: {
    asar: true,
    ignore: (file) => file !== "" && !INCLUDED.test(file),
  },
  hooks: {
    generateAssets: async () => prepare(),
  },
  makers: [
    // Der Name entspricht dem der Version 1.0.1, damit diese ersetzt wird
    { name: "@electron-forge/maker-squirrel", config: { name: "zow_depv" } },
  ],
  plugins: [
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
