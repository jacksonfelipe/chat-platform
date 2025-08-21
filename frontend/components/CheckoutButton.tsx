import axios from 'axios'

export default function CheckoutButton({ planId }: { planId: string }){
  const start = async () => {
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3000'
      const tenantId = process.env.NEXT_PUBLIC_TENANT_ID || 'tenant_test'
      const res = await axios.post(`${apiBase}/v1/billing/create-checkout`, {
        tenant_id: tenantId,
        plan_id: planId,
        success_url: window.location.href,
        cancel_url: window.location.href
      })
      if (res.data && res.data.url) window.location.href = res.data.url
    } catch (e) { console.error(e); alert('Checkout error') }
  }

  return <button className="px-4 py-2 bg-indigo-600 text-white" onClick={start}>Checkout</button>
}
