const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

const BASE_PATH = "/customer-app";

config.server = {
  ...config.server,
  rewriteRequestUrl: (url) => {
    if (url.startsWith(BASE_PATH + "/")) {
      return url.substring(BASE_PATH.length);
    }
    return url;
  },
};

module.exports = config;
