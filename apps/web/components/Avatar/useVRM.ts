import { useEffect, useRef, useState } from 'react'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRM, VRMUtils } from '@pixiv/three-vrm'

export type VRMLoadStatus = 'loading' | 'loaded' | 'error'

export function useVRM(url: string) {
  const vrmRef = useRef<VRM | null>(null)
  const [status, setStatus] = useState<VRMLoadStatus>('loading')

  useEffect(() => {
    setStatus('loading')

    const loader = new GLTFLoader()
    loader.register((parser) => new VRMLoaderPlugin(parser))

    loader.load(
      url,
      (gltf) => {
        const vrm = gltf.userData.vrm as VRM
        VRMUtils.removeUnnecessaryVertices(vrm.scene)
        VRMUtils.combineSkeletons(vrm.scene)
        VRMUtils.rotateVRM0(vrm) // VRM 0.x (VRoid export) quay ngược 180° so với quy ước forward của three-vrm
        vrmRef.current = vrm
        setStatus('loaded')
      },
      undefined,
      (error) => {
        console.error('Failed to load VRM:', error)
        setStatus('error')
      }
    )

    return () => {
      vrmRef.current = null
    }
  }, [url])

  return { vrmRef, status }
}
