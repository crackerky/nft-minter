// Development environment API route - redirect to Netlify Function
export default async function handler(req, res) {
  // This is a development-only fallback
  if (process.env.NODE_ENV === 'development') {
    // Import and use the same handler as the Netlify Function
    const { handler: netlifyHandler } = require('../../netlify/functions/mint-nft')
    
    // Convert Next.js request to Netlify Function format
    const event = {
      httpMethod: req.method,
      headers: req.headers,
      body: req.method === 'POST' ? JSON.stringify(req.body) : null
    }
    
    const context = {}
    
    try {
      const result = await netlifyHandler(event, context)
      
      // Set headers from Netlify Function response
      if (result.headers) {
        Object.entries(result.headers).forEach(([key, value]) => {
          res.setHeader(key, value)
        })
      }
      
      res.status(result.statusCode || 200)
      res.end(result.body || '')
    } catch (error) {
      console.error('Dev API error:', error)
      res.status(500).json({ error: 'Internal server error' })
    }
  } else {
    // In production, this shouldn't be reached due to static export
    res.status(404).json({ error: 'Not found' })
  }
}