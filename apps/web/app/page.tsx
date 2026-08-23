'use client'
import { useState } from 'react'
import dynamic from 'next/dynamic'
import VoiceButton from '@/components/Voice/VoiceButton'
import { useLiveKit } from '@/components/Voice/useLiveKit'
import type { AvatarState } from '@/components/Avatar/useAvatarState'

// Dynamic import để tránh SSR với Three.js
const AvatarCanvas = dynamic(() => import('@/components/Avatar/AvatarCanvas'), {
  ssr: false,
})

export default function Home() {
  const [avatarState, setAvatarState] = useState<AvatarState>('idle')
  const { connected, connect, disconnect } = useLiveKit(setAvatarState)

  return (
    <main
      className="flex flex-col items-center justify-center min-h-screen bg-gray-900"
      suppressHydrationWarning
    >
      <div className="w-full max-w-lg h-[600px]" suppressHydrationWarning>
        <AvatarCanvas />
      </div>

      <div className="mt-6 flex flex-col items-center gap-3">
        <VoiceButton
          connected={connected}
          state={avatarState}
          onConnect={connect}
          onDisconnect={disconnect}
        />
        <p className="text-gray-500 text-sm">
          {connected ? 'Connected to AIVA' : 'Not connected'}
        </p>
      </div>
    </main>
  )
}
