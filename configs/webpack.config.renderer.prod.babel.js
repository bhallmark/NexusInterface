/**
 * Webpack config for production electron renderer process
 */

import path from 'path';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import { BundleAnalyzerPlugin } from 'webpack-bundle-analyzer';
import { merge } from 'webpack-merge';

import baseRendererConfig from './webpack.config.base.renderer.babel';
import prodConfig from './webpack.config.base.prod.babel';
import { rendererBabelConfig } from './babelLoaderConfig.babel';

export default merge(baseRendererConfig, prodConfig, {
  entry: {
    'renderer.prod': './src/index.js',
    'keyboard.prod': './src/keyboard/index.tsx',
  },

  output: {
    path: path.join(process.cwd(), 'build'),
    filename: '[name].js',
  },

  optimization: {
    // The current JS minimizer produces a renderer that mounts an empty React
    // root. Keep production mode/tree shaking, but preserve executable JS.
    // Re-enable only after the production Electron smoke test passes.
    minimizeOptions: { javascript: false },
  },

  module: {
    rules: [
      ...rendererBabelConfig(),
      {
        test: /\.woff2(\?v=\d+\.\d+\.\d+)?$/,
        use: {
          loader: 'url-loader',
          options: {
            limit: 10000,
            mimetype: 'font/woff2',
            outputPath: 'fonts',
          },
        },
      },
    ],
  },

  plugins: [
    ...['app', 'keyboard'].map((name) => new HtmlWebpackPlugin({
      filename: `${name}.html`,
      template: 'assets/static/production.html',
      title: name === 'app' ? 'Nexus' : 'Virtual keyboard',
      chunks: [name === 'app' ? 'renderer.prod' : 'keyboard.prod'],
      publicPath: './',
    })),
    new BundleAnalyzerPlugin({
      analyzerMode:
        process.env.OPEN_ANALYZER === 'true' ? 'server' : 'disabled',
      openAnalyzer: process.env.OPEN_ANALYZER === 'true',
    }),
  ],
});
