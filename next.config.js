/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        hostname: '*'
      }
    ]
  },
  // Add this headers block
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Strict-Transport-Security',
            // Forces the browser to expire the HSTS cache immediately
            value: 'max-age=0; includeSubDomains',
          },
        ],
      },
    ]
  },
  rewrites: async () => {
    return {
      beforeFiles: [
        // non-numeric post ids -> 404, except the /posts/tags and /posts/authors explorer pages
        { source: '/posts/:id((?!(?:tags|authors)(?:/|$))[^0-9/]+)', destination: '/404' },
        // { source: '/tags', destination: '/posts' },
      ],
    }
  },
}

module.exports = nextConfig
