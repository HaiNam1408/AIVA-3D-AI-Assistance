import { useState, useCallback } from 'react'
import { Room, RoomEvent, Track } from 'livekit-client'
import { AvatarState } from '../Avatar/useAvatarState'

export function useLiveKit(onStateChange: (state: AvatarState) => void) {
  const [room] = useState(() => new Room())
  const [connected, setConnected] = useState(false)

  const connect = useCallback(async () => {
    let micEnabled = false
    const enableMic = async () => {
      if (micEnabled) return
      micEnabled = true
      await room.localParticipant.setMicrophoneEnabled(true)
      onStateChange('listening')
    }

    // Đăng ký listener trước khi connect, tránh race với agent publish audio ngay sau khi join
    room.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) {
        const el = track.attach()
        el.style.display = 'none'
        document.body.appendChild(el)

        onStateChange('talking')
        track.on('ended', () => {
          track.detach(el)
          el.remove()
          onStateChange('idle')
        })
      }
    })

    // Chỉ bật mic sau khi agent báo đã chào xong — tránh mất câu nói đầu của user
    // trong lúc agent còn đang nói. Có fallback timeout phòng khi agent lỗi/không gửi tín hiệu.
    room.on(RoomEvent.DataReceived, (payload, _participant, _kind, topic) => {
      if (topic !== 'agent-status') return
      try {
        const msg = JSON.parse(new TextDecoder().decode(payload))
        if (msg.type === 'greeting_done') enableMic()
      } catch {
        // bỏ qua data message không đúng định dạng
      }
    })

    const res = await fetch('/api/livekit-token')
    const { token } = await res.json()

    await room.connect(process.env.NEXT_PUBLIC_LIVEKIT_URL!, token)
    setConnected(true)

    setTimeout(enableMic, 8000)
  }, [room, onStateChange])

  const disconnect = useCallback(async () => {
    await room.disconnect()
    setConnected(false)
    onStateChange('idle')
  }, [room, onStateChange])

  return { connected, connect, disconnect }
}
