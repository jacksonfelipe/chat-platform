import type { NextApiRequest, NextApiResponse } from 'next'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).end()
  try {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3000'
    const response = await fetch(`${apiBase}/v1/billing/create-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req.body)
    })
    const data = await response.json()
    res.status(response.status).json(data)
  } catch (e: any) {
    console.error('proxy create-checkout error', e)
    res.status(500).json({ error: 'proxy_error' })
  }
}
