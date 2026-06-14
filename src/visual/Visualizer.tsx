import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { AudioFeatures } from '../audio/analysis'

interface VisualizerProps {
  featuresRef: React.RefObject<AudioFeatures>
  particleCount: number
}

type SceneProps = VisualizerProps

export function Visualizer({ featuresRef, particleCount }: VisualizerProps) {
  const captureMode = new URLSearchParams(window.location.search).has('screenshot')

  return (
    <Canvas
      camera={{ position: [0, 0, 7], fov: 48 }}
      dpr={[1, 1.75]}
      frameloop={captureMode ? 'demand' : 'always'}
      gl={{ antialias: true, alpha: true }}
    >
      <color attach="background" args={['#070912']} />
      <fog attach="fog" args={['#070912', 7, 13]} />
      <ambientLight intensity={0.6} />
      <pointLight position={[4, 3, 5]} intensity={35} color="#6fffe9" />
      <pointLight position={[-4, -2, 3]} intensity={28} color="#ff4ecd" />
      <Scene featuresRef={featuresRef} particleCount={particleCount} />
    </Canvas>
  )
}

function Scene({ featuresRef, particleCount }: SceneProps) {
  return (
    <group>
      <ReactiveMesh featuresRef={featuresRef} />
      <ParticleField featuresRef={featuresRef} count={particleCount} />
    </group>
  )
}

function ReactiveMesh({ featuresRef }: Pick<VisualizerProps, 'featuresRef'>) {
  const meshRef = useRef<THREE.Mesh>(null)
  const materialRef = useRef<THREE.MeshStandardMaterial>(null)

  useFrame((state, delta) => {
    const mesh = meshRef.current
    const material = materialRef.current
    if (!mesh || !material) return

    const { volume, bass, mids, highs } = featuresRef.current
    const idle = Math.sin(state.clock.elapsedTime * 1.2) * 0.025
    const scale = 1 + idle + volume * 0.42 + bass * 0.35

    mesh.scale.lerp(new THREE.Vector3(scale, scale, scale), 1 - Math.exp(-delta * 10))
    mesh.rotation.x += delta * (0.12 + mids * 0.65)
    mesh.rotation.y += delta * (0.18 + highs * 0.9)
    mesh.rotation.z = Math.sin(state.clock.elapsedTime * 0.28) * 0.12

    material.emissiveIntensity = 0.3 + bass * 1.8 + volume
    material.roughness = 0.18 + (1 - highs) * 0.38
    material.color.setHSL(0.48 + highs * 0.18, 0.8, 0.5 + mids * 0.12)
    material.emissive.setHSL(0.82 - bass * 0.2, 0.9, 0.35)
  })

  return (
    <mesh ref={meshRef}>
      <icosahedronGeometry args={[1.55, 5]} />
      <meshStandardMaterial
        ref={materialRef}
        color="#6fffe9"
        emissive="#8d7cff"
        emissiveIntensity={0.4}
        metalness={0.35}
        roughness={0.42}
        wireframe
      />
    </mesh>
  )
}

interface ParticleFieldProps {
  featuresRef: React.RefObject<AudioFeatures>
  count: number
}

function ParticleField({ featuresRef, count }: ParticleFieldProps) {
  const pointsRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.PointsMaterial>(null)

  const basePositions = useMemo(() => {
    const base = new Float32Array(count * 3)
    let seed = 7

    const random = () => {
      seed = (seed * 16_807) % 2_147_483_647
      return (seed - 1) / 2_147_483_646
    }

    for (let index = 0; index < count; index += 1) {
      const radius = 2.25 + random() * 2.7
      const theta = random() * Math.PI * 2
      const phi = Math.acos(2 * random() - 1)
      const offset = index * 3
      base[offset] = radius * Math.sin(phi) * Math.cos(theta)
      base[offset + 1] = radius * Math.sin(phi) * Math.sin(theta)
      base[offset + 2] = radius * Math.cos(phi)
    }

    return base
  }, [count])

  useFrame((state, delta) => {
    const points = pointsRef.current
    const material = materialRef.current
    if (!points || !material) return

    const features = featuresRef.current
    const waveform = features.waveform
    const positionAttribute = points.geometry.attributes.position
    if (!(positionAttribute instanceof THREE.BufferAttribute)) return
    const positions = positionAttribute.array as Float32Array

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const wave = waveform[index % waveform.length] ?? 0
      const pulse = 1 + features.bass * 0.22 + Math.abs(wave) * 0.18
      positions[offset] = (basePositions[offset] ?? 0) * pulse
      positions[offset + 1] = (basePositions[offset + 1] ?? 0) * pulse
      positions[offset + 2] = (basePositions[offset + 2] ?? 0) * pulse
    }

    positionAttribute.needsUpdate = true
    points.rotation.y += delta * (0.025 + features.mids * 0.18)
    points.rotation.x = Math.sin(state.clock.elapsedTime * 0.16) * 0.08
    material.size = 0.018 + features.highs * 0.045 + features.volume * 0.025
    material.opacity = 0.42 + features.volume * 0.5
    material.color.setHSL(0.53 + features.highs * 0.23, 0.9, 0.7)
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[basePositions.slice(), 3]} />
      </bufferGeometry>
      <pointsMaterial
        ref={materialRef}
        color="#8d7cff"
        size={0.025}
        sizeAttenuation
        transparent
        opacity={0.56}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
