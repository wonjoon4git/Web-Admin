const fs = require("fs");
const path = require("path");

let patchCount = 0;

const routerFile = path.join(
  __dirname,
  "..",
  "node_modules",
  "expo-router",
  "build",
  "fork",
  "getStateFromPath-forks.js"
);

if (fs.existsSync(routerFile)) {
  let content = fs.readFileSync(routerFile, "utf8");
  if (content.includes("if (process.env.NODE_ENV !== 'development')")) {
    content = content.replace(
      /function stripBaseUrl\(path, baseUrl = process\.env\.EXPO_BASE_URL\) \{\s*if \(process\.env\.NODE_ENV !== 'development'\) \{\s*if \(baseUrl\) \{/,
      "function stripBaseUrl(path, baseUrl = process.env.EXPO_BASE_URL) {\n    if (true) {\n        if (baseUrl) {"
    );
    fs.writeFileSync(routerFile, content, "utf8");
    console.log("Patched expo-router stripBaseUrl for dev mode baseUrl support");
    patchCount++;
  } else {
    console.log("expo-router stripBaseUrl already patched");
  }
} else {
  console.log("expo-router not found, skipping router patch");
}

const metroFile = path.join(
  __dirname,
  "..",
  "node_modules",
  "@expo",
  "cli",
  "build",
  "src",
  "start",
  "server",
  "metro",
  "instantiateMetro.js"
);

if (fs.existsSync(metroFile)) {
  let content = fs.readFileSync(metroFile, "utf8");
  if (content.includes("config.transformer.publicPath = '/assets/?unstable_path=.';")) {
    const appJsonPath = path.join(__dirname, "..", "app.json");
    let baseUrl = "";
    try {
      const appJson = JSON.parse(fs.readFileSync(appJsonPath, "utf8"));
      baseUrl = (appJson.expo && appJson.expo.experiments && appJson.expo.experiments.baseUrl) || "";
    } catch (e) {}

    if (baseUrl) {
      content = content.replace(
        "config.transformer.publicPath = '/assets/?unstable_path=.';",
        `config.transformer.publicPath = '${baseUrl}/assets/?unstable_path=.';`
      );
      fs.writeFileSync(metroFile, content, "utf8");
      console.log(`Patched Metro publicPath to include baseUrl: ${baseUrl}`);
      patchCount++;
    } else {
      console.log("No baseUrl configured, skipping Metro publicPath patch");
    }
  } else {
    console.log("Metro publicPath already patched");
  }
} else {
  console.log("@expo/cli not found, skipping Metro patch");
}

console.log(`Done: ${patchCount} patch(es) applied`);
