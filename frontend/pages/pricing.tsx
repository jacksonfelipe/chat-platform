import CheckoutButton from '../components/CheckoutButton'

export default function Pricing(){
  return (
    <main className="min-h-screen p-8">
      <h1 className="text-3xl mb-4">Pricing</h1>
      <p className="mb-4">Starter: free demo — Pro: $10/month — Enterprise: contact sales</p>
      <div className="flex gap-4">
        <div className="p-4 border rounded">
          <h3 className="font-bold">Pro</h3>
          <p>$10/month</p>
          <CheckoutButton planId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID || 'price_test'} />
        </div>
      </div>
      <a href="/" className="text-blue-600">Back</a>
    </main>
  )
}
