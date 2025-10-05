/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  webpack: (config, { isServer }) => {
    // Fallbacks for Node.js modules in the browser
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      dns: false,
      net: false,
      tls: false,
      os: false,
      crypto: false,
      stream: false,
      util: false,
      url: false,
      zlib: false,
      http: false,
      https: false,
      assert: false,
      path: false,
    }

    // Handle Cardano libraries and WASM
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      topLevelAwait: true,
      layers: true,
    }

    // Handle WASM files explicitly
    config.module.rules.push({
      test: /\.wasm$/,
      type: 'webassembly/async',
    })

    // Configure WASM output
    config.output.webassemblyModuleFilename = 'static/wasm/[modulehash].wasm'

    // External WASM-dependent modules for SSR to prevent loading issues
    if (isServer) {
      config.externals = config.externals || []
      config.externals.push({
        '@lucid-evolution/lucid': 'commonjs @lucid-evolution/lucid',
        '@anastasia-labs/cardano-multiplatform-lib-browser': 'commonjs @anastasia-labs/cardano-multiplatform-lib-browser',
        '@emurgo/cardano-message-signing-browser': 'commonjs @emurgo/cardano-message-signing-browser'
      })
    }

    // Improve dynamic import reliability for production builds
    config.optimization = {
      ...config.optimization,
      splitChunks: {
        ...config.optimization.splitChunks,
        cacheGroups: {
          ...config.optimization.splitChunks?.cacheGroups,
          lucidEvolution: {
            test: /[\\/]node_modules[\\/]@lucid-evolution[\\/]/,
            name: 'lucid-evolution',
            chunks: 'all',
            priority: 10,
          }
        }
      }
    }

    // Remove problematic alias to let Next.js use natural resolution
    // The package.json exports field will handle proper resolution

    return config
  },
}

module.exports = nextConfig