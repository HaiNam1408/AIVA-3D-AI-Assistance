export type AvatarState = 'idle' | 'listening' | 'thinking' | 'talking'

// Map state → VRM expression
export const STATE_EXPRESSIONS: Record<AvatarState, string | null> = {
  idle: null,
  listening: null, // chỉ cần attentive posture
  thinking: 'thinking', // nếu VRM có expression này
  talking: null, // mouth sẽ do lip sync xử lý sau
}
