import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://127.0.0.1:3000'

export default function Chat(){
  const [messages, setMessages] = useState<string[]>([])
  const [input, setInput] = useState('')
  const socketRef = useRef<Socket | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const socket = io(WS_URL, { transports: ['websocket', 'polling'] })
    socketRef.current = socket

    socket.on('connect', () => console.info('socket connected', socket.id))
    socket.on('chat.message', (m: string) => setMessages((s) => [...s, m]))

    return () => {
      try { socket.disconnect(); } catch (e) { /* ignore */ }
      socketRef.current = null
    }
  }, [])

  // scroll to bottom whenever messages change
  useEffect(() => {
    if (!bottomRef.current) return
    try {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
    } catch (e) {
      // ignore on older browsers
      bottomRef.current?.scrollIntoView()
    }
  }, [messages.length])

  const send = () => {
    if (!socketRef.current || !input.trim()) return
    socketRef.current.emit('chat.message', input.trim())
    setMessages((s) => [...s, input.trim()])
    setInput('')
  }

  return (
    <main className="min-h-screen p-6 bg-gradient-to-b from-slate-50 to-white">
      <div className="mx-auto max-w-3xl bg-white rounded-xl shadow-md overflow-hidden">
        <header className="p-4 border-b">
          <h2 className="text-xl font-semibold">Chat Demo</h2>
          <p className="text-sm text-slate-500">Real-time messages using Socket.IO</p>
        </header>

        <div className="h-[60vh] p-4 overflow-auto bg-slate-50" id="messages" ref={containerRef}>
          {messages.length === 0 ? (
            <div className="text-center text-slate-400 mt-8">No messages yet — say hello 👋</div>
          ) : (
            <div className="flex flex-col gap-3">
              {messages.map((m, i) => (
                <div key={i} className={`max-w-[80%] bg-white p-3 rounded-lg shadow-sm border ${i % 2 === 0 ? 'self-start' : 'self-end'}`}>
                  {m}
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <div className="p-4 border-t bg-white flex gap-2">
          <input className="flex-1 border rounded-md px-3 py-2" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type a message..." />
          <button onClick={send} className="px-4 py-2 bg-blue-600 text-white rounded-md">Send</button>
        </div>
      </div>
    </main>
  )
}
