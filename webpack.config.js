const CopyWebpackPlugin = require("copy-webpack-plugin");
const { DefinePlugin } = require("webpack");
const path = require("path");

module.exports = {
  entry: "./src/js/index.js",
  experiments: {
    asyncWebAssembly: true,
  },
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "index.js",
  },
  resolve: {
    extensions: [".ts", ".tsx", ".js", ".wasm", ".css"],
    // pkg/ is uncommitted wasm-pack output, so an alias and not a `file:` dependency,
    // which Dependabot cannot fetch.
    alias: { galaxy_gen_backend: path.resolve(__dirname, "pkg") },
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx|ts|tsx)$/,
        loader: "babel-loader",
        exclude: /node_modules|[\\/]pkg[\\/]/,
      },
      { resourceQuery: /raw/, type: "asset/source" },
      {
        test: /\.(css)$/,
        use: [{ loader: "style-loader" }, { loader: "css-loader" }, { loader: "postcss-loader" }],
      },
    ],
  },
  plugins: [
    new DefinePlugin({ "process.env.SENTRY_DSN": JSON.stringify(process.env.SENTRY_DSN || "") }),
    new CopyWebpackPlugin({
      patterns: [{ from: "src/js/index.html" }, { from: "src/js/favicon.svg" }],
    }),
  ],
  mode: "development",
  devtool: "eval-cheap-module-source-map",
  watchOptions: {
    ignored: ["**/node_modules/**"],
    aggregateTimeout: 200,
  },
  devServer: {
    hot: true,
    liveReload: true,
    // 8081, not 8080: a local nginx service reclaims 8080 on every restart.
    // GALAXY_DEV_PORT overrides when a sibling repo already holds 8081.
    port: Number(process.env.GALAXY_DEV_PORT) || 8081,
    host: "127.0.0.1",
    allowedHosts: "all",
    static: {
      directory: path.resolve(__dirname, "src/js"),
      watch: true,
    },
    // Watch the wasm-pack output so a `cargo watch`-driven rebuild
    // triggers a page reload automatically.
    watchFiles: ["pkg/**/*"],
    client: {
      overlay: { errors: true, warnings: false },
    },
  },
};
