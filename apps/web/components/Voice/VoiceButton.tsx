'use client'
import { AvatarState } from '../Avatar/useAvatarState'

interface Props {
  connected: boolean
  state: AvatarState
  onConnect: () => void
  onDisconnect: () => void
}

const STATE_LABELS: Record<AvatarState, string> = {
  idle: 'Click to talk',
  listening: 'Listening...',
  thinking: 'Thinking...',
  talking: 'Speaking...',
}

const STATE_COLORS: Record<AvatarState, string> = {
  idle: 'bg-gray-600 hover:bg-gray-500',
  listening: 'bg-green-500 animate-pulse',
  thinking: 'bg-yellow-500 animate-pulse',
  talking: 'bg-blue-500',
}

export default function VoiceButton({ connected, state, onConnect, onDisconnect }: Props) {
  return (
    <button
      onClick={connected ? onDisconnect : onConnect}
      className={`
        px-6 py-3 rounded-full text-white font-medium transition-all
        ${connected ? STATE_COLORS[state] : 'bg-indigo-600 hover:bg-indigo-500'}
      `}
    >
      {connected ? STATE_LABELS[state] : 'Start Conversation'}
    </button>
  )
}
