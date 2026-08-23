'use client'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useVRM } from './useVRM'

export default function AvatarCanvas() {
  const mountRef = useRef<HTMLDivElement>(null)
  const { vrmRef, status } = useVRM('/avatar.vrm')

  useEffect(() => {
    if (!mountRef.current) return
    const mount = mountRef.current

    // Scene
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(
      30,
      mount.clientWidth / mount.clientHeight,
      0.1,
      20
    )
    camera.position.set(0, 1.3, 3) // vị trí tạm, sẽ auto-frame lại khi VRM load xong

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    renderer.setPixelRatio(window.devicePixelRatio)
    mount.appendChild(renderer.domElement)

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.6))
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8)
    dirLight.position.set(1, 2, 3)
    scene.add(dirLight)

    // Resize handling
    const handleResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(mount.clientWidth, mount.clientHeight)
    }
    window.addEventListener('resize', handleResize)

    // LookAt theo chuột
    const mouse = { x: 0, y: 0 }
    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1
    }
    window.addEventListener('mousemove', handleMouseMove)

    const lookAtTarget = new THREE.Object3D()
    scene.add(lookAtTarget)
    let lookAtDistance = 3 // cập nhật lại khi auto-frame camera theo model thực tế
    const MAX_EYE_YAW = THREE.MathUtils.degToRad(20)
    const MAX_EYE_PITCH = THREE.MathUtils.degToRad(12)

    // Xoay đầu theo chuột (thêm vào eye lookAt cho chân thật hơn)
    const MAX_HEAD_YAW = THREE.MathUtils.degToRad(25)
    const MAX_HEAD_PITCH = THREE.MathUtils.degToRad(15)
    const HEAD_SMOOTHING = 6 // tốc độ head đuổi theo target, càng lớn càng nhanh
    let currentHeadYaw = 0
    let currentHeadPitch = 0
    const headWorldPos = new THREE.Vector3()
    const headToTarget = new THREE.Vector3()

    // Animation loop
    const timer = new THREE.Timer()
    let animId: number

    const animate = (timestamp: number) => {
      animId = requestAnimationFrame(animate)
      timer.update(timestamp)
      const delta = timer.getDelta()

      const vrm = vrmRef.current
      if (vrm) {
        // Add VRM to scene nếu chưa có, và auto-frame camera lần đầu
        if (!scene.children.includes(vrm.scene)) {
          scene.add(vrm.scene)
          lookAtDistance = frameCameraToVRM(camera, vrm.scene)
          if (vrm.lookAt) {
            vrm.lookAt.target = lookAtTarget
          }
        }

        // Idle: blink mỗi ~4 giây
        handleBlink(vrm, timer.getElapsed())

        // LookAt theo chuột: offset tỉ lệ theo khoảng cách camera → giữ góc nhìn ổn định dù camera xa/gần
        lookAtTarget.position.set(
          camera.position.x + Math.tan(mouse.x * MAX_EYE_YAW) * lookAtDistance,
          camera.position.y + Math.tan(mouse.y * MAX_EYE_PITCH) * lookAtDistance,
          camera.position.z
        )

        // Xoay đầu theo hướng lookAtTarget (world-space, tránh đoán sai chiều trục local của bone)
        const head = vrm.humanoid?.getNormalizedBoneNode('head')
        if (head) {
          head.getWorldPosition(headWorldPos)
          headToTarget.copy(lookAtTarget.position).sub(headWorldPos)
          const horizontalDist = Math.hypot(headToTarget.x, headToTarget.z)
          const targetYaw = THREE.MathUtils.clamp(
            Math.atan2(headToTarget.x, headToTarget.z),
            -MAX_HEAD_YAW,
            MAX_HEAD_YAW
          )
          const targetPitch = THREE.MathUtils.clamp(
            Math.atan2(headToTarget.y, horizontalDist),
            -MAX_HEAD_PITCH,
            MAX_HEAD_PITCH
          )
          const smoothT = 1 - Math.exp(-HEAD_SMOOTHING * delta)
          currentHeadYaw = THREE.MathUtils.lerp(currentHeadYaw, targetYaw, smoothT)
          currentHeadPitch = THREE.MathUtils.lerp(currentHeadPitch, targetPitch, smoothT)
          head.rotation.set(currentHeadPitch, currentHeadYaw, 0, 'YXZ')
        }

        vrm.update(delta)
      }

      renderer.render(scene, camera)
    }
    animId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('mousemove', handleMouseMove)
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [vrmRef])

  return (
    <div ref={mountRef} className="relative w-full h-full">
      {status === 'loading' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-900/70 text-white">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          <span className="text-sm">Đang tải avatar...</span>
        </div>
      )}
      {status === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/70 text-sm text-red-400">
          Không tải được avatar.
        </div>
      )}
    </div>
  )
}

// Auto-frame camera dựa trên bounding box thực tế của model, để không bị cắt hình dù avatar khác kích thước
// Trả về khoảng cách camera → model để dùng cho tính toán LookAt
function frameCameraToVRM(camera: THREE.PerspectiveCamera, object: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(object)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())

  const margin = 1.2 // chừa 20% lề
  const verticalFov = (camera.fov * Math.PI) / 180
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect)

  const distanceForHeight = (size.y * margin) / (2 * Math.tan(verticalFov / 2))
  const distanceForWidth = (size.x * margin) / (2 * Math.tan(horizontalFov / 2))
  const distance = Math.max(distanceForHeight, distanceForWidth)

  camera.position.set(center.x, center.y, center.z + distance)
  camera.lookAt(center)

  return distance
}

// Blink đơn giản
let lastBlink = 0
function handleBlink(vrm: NonNullable<ReturnType<typeof useVRM>['vrmRef']['current']>, elapsed: number) {
  if (elapsed - lastBlink > 4) {
    const expr = vrm.expressionManager
    if (expr) {
      expr.setValue('blink', 1)
      setTimeout(() => expr.setValue('blink', 0), 150)
    }
    lastBlink = elapsed
  }
}
