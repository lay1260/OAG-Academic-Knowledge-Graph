import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { getStage11GalaxyData } from '../../services/dataService'
import './Chart.css'

const PAPER_COLORS = {
  Journal: '#64B5F6',
  Conference: '#FFB74D'
}

const Galaxy3D = ({ isActive }) => {
  const canvasRef = useRef(null)
  const tooltipRef = useRef(null)
  const sceneRef = useRef(null)
  const rendererRef = useRef(null)
  const cameraRef = useRef(null)
  const controlsRef = useRef(null)
  const animationRef = useRef(null)
  const interactivesRef = useRef([])
  const labelRefs = useRef([])
  const autoRotateTimeoutRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [showLabels, setShowLabels] = useState(true)

  useEffect(() => {
    let disposed = false
    let teardown = null

    const init = async () => {
      setLoading(true)
      const data = await getStage11GalaxyData()
      if (!canvasRef.current || !data || disposed) {
        setLoading(false)
        return
      }

      const { clientWidth: width, clientHeight: height } = canvasRef.current
      const scene = new THREE.Scene()
      scene.background = new THREE.Color('#050915')

      const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 2000)
      camera.position.set(0, 120, 260)

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setSize(width, height)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      canvasRef.current.innerHTML = ''
      canvasRef.current.appendChild(renderer.domElement)

      const controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.dampingFactor = 0.08
      controls.autoRotate = true
      controls.autoRotateSpeed = 0.4

      const handleControlsStart = () => {
        controls.autoRotate = false
        if (autoRotateTimeoutRef.current) {
          clearTimeout(autoRotateTimeoutRef.current)
          autoRotateTimeoutRef.current = null
        }
      }

      const handleControlsEnd = () => {
        if (autoRotateTimeoutRef.current) {
          clearTimeout(autoRotateTimeoutRef.current)
        }
        autoRotateTimeoutRef.current = setTimeout(() => {
          controls.autoRotate = true
        }, 2000)
      }

      controls.addEventListener('start', handleControlsStart)
      controls.addEventListener('end', handleControlsEnd)

      const ambient = new THREE.AmbientLight('#9FA8DA', 0.6)
      const point = new THREE.PointLight('#90CAF9', 1.2)
      point.position.set(0, 200, 120)
      scene.add(ambient, point)

      createStarField(scene)
      buildGalaxy(scene, data, interactivesRef, labelRefs, showLabels)

      const raycaster = new THREE.Raycaster()
      const pointer = new THREE.Vector2()

      const handleMouseMove = (event) => {
        if (!tooltipRef.current || !renderer.domElement) return
        const rect = renderer.domElement.getBoundingClientRect()
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

        raycaster.setFromCamera(pointer, camera)
        const intersects = raycaster.intersectObjects(interactivesRef.current, false)
        if (intersects.length > 0) {
          const target = intersects[0].object.userData
          showTooltip(event.clientX, event.clientY, target)
        } else {
          hideTooltip()
        }
      }

      renderer.domElement.addEventListener('mousemove', handleMouseMove)

      const animate = () => {
        animationRef.current = requestAnimationFrame(animate)
        controls.update()
        scene.rotation.y += 0.0008
        renderer.render(scene, camera)
      }
      animate()

      const handleResize = () => {
        if (!canvasRef.current) return
        const { clientWidth, clientHeight } = canvasRef.current
        renderer.setSize(clientWidth, clientHeight)
        camera.aspect = clientWidth / clientHeight
        camera.updateProjectionMatrix()
      }

      window.addEventListener('resize', handleResize)

      sceneRef.current = scene
      rendererRef.current = renderer
      cameraRef.current = camera
      controlsRef.current = controls

      setLoading(false)

      return () => {
        renderer.domElement.removeEventListener('mousemove', handleMouseMove)
        window.removeEventListener('resize', handleResize)
        controls.removeEventListener('start', handleControlsStart)
        controls.removeEventListener('end', handleControlsEnd)
      }
    }

    init().then((cleanup) => {
      teardown = cleanup
    })

    return () => {
      disposed = true
      hideTooltip()
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
      if (controlsRef.current) controlsRef.current.dispose()
      if (autoRotateTimeoutRef.current) {
        clearTimeout(autoRotateTimeoutRef.current)
        autoRotateTimeoutRef.current = null
      }
      if (rendererRef.current) rendererRef.current.dispose()
      if (sceneRef.current) {
        sceneRef.current.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose()
          if (obj.material) {
            if (Array.isArray(obj.material)) {
              obj.material.forEach((mat) => mat.dispose && mat.dispose())
            } else {
              obj.material.dispose && obj.material.dispose()
            }
          }
        })
      }
      if (typeof teardown === 'function') teardown()
    }
  }, [])

  useEffect(() => {
    labelRefs.current.forEach((sprite) => {
      if (sprite && sprite.material) {
        sprite.visible = showLabels
      }
    })
  }, [showLabels])

  const showTooltip = (x, y, payload) => {
    if (!tooltipRef.current || !payload) return
    tooltipRef.current.style.display = 'block'
    tooltipRef.current.style.left = `${x + 12}px`
    tooltipRef.current.style.top = `${y + 12}px`
    tooltipRef.current.innerHTML = buildTooltip(payload)
  }

  const hideTooltip = () => {
    if (tooltipRef.current) {
      tooltipRef.current.style.display = 'none'
    }
  }

  return (
    <div className="chart-container galaxy3d-wrapper">
      {loading && <div className="chart-loading">加载星系图数据...</div>}
      <div className="galaxy3d-controls">
        <button onClick={() => setShowLabels((prev) => !prev)}>
          {showLabels ? '隐藏节点标签' : '显示节点标签'}
        </button>
      </div>
      <div
        ref={canvasRef}
        className="galaxy3d-canvas"
        style={{ height: isActive ? '620px' : '320px' }}
      />
      <div ref={tooltipRef} className="galaxy3d-tooltip" />
    </div>
  )
}

const createStarField = (scene) => {
  const starsGeometry = new THREE.BufferGeometry()
  const starCount = 1500
  const positions = new Float32Array(starCount * 3)

  for (let i = 0; i < starCount * 3; i += 3) {
    positions[i] = (Math.random() - 0.5) * 1000
    positions[i + 1] = (Math.random() - 0.5) * 1000
    positions[i + 2] = (Math.random() - 0.5) * 1000
  }

  starsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const starsMaterial = new THREE.PointsMaterial({
    color: '#ECEFF1',
    size: 1.2,
    transparent: true,
    opacity: 0.7
  })
  const starField = new THREE.Points(starsGeometry, starsMaterial)
  scene.add(starField)
}

const buildGalaxy = (scene, data, interactivesRef, labelRefs, showLabels) => {
  const nodePositions = new Map()
  interactivesRef.current = []
  labelRefs.current = []

  const paperGroup = new THREE.Group()
  const centerPapers = (data.center_papers || []).slice(0, 80)
  centerPapers.forEach((paper, idx) => {
    const angle = (idx / centerPapers.length) * Math.PI * 2
    const radius = 40 + (idx % 9) * 2
    const yOffset = (Math.random() - 0.5) * 20
    const position = new THREE.Vector3(
      Math.cos(angle) * radius,
      yOffset,
      Math.sin(angle) * radius
    )
    nodePositions.set(paper.paper_id, position)
    const mesh = createSphere(
      Math.max(4, Math.min(10, Math.sqrt(paper.n_citation || 1) / 40)),
      PAPER_COLORS[paper.venue_type] || '#7E57C2'
    )
    mesh.position.copy(position)
    mesh.userData = {
      type: 'paper',
      title: paper.title,
      n_citation: paper.n_citation,
      year: paper.year,
      venue_type: paper.venue_type
    }
    paperGroup.add(mesh)
    interactivesRef.current.push(mesh)

    const label = createTextSprite(
      [truncateText(paper.title || '论文', 22)],
      '#BBDEFB'
    )
    label.visible = showLabels
    labelRefs.current.push(label)
    label.position.copy(position.clone().add(new THREE.Vector3(0, 12, 0)))
    paperGroup.add(label)
  })
  scene.add(paperGroup)

  const coreGroup = new THREE.Group()
  const coreAuthors = (data.core_authors || []).slice(0, 160)
  coreAuthors.forEach((author, idx) => {
    const angle = (idx / coreAuthors.length) * Math.PI * 2
    const radius = 95 + (idx % 7) * 4
    const yOffset = (Math.random() - 0.5) * 30
    const position = new THREE.Vector3(
      Math.cos(angle + 0.2) * radius,
      yOffset,
      Math.sin(angle + 0.2) * radius
    )
    nodePositions.set(author.author_id, position)
    const mesh = createSphere(
      Math.max(3, Math.min(8, Math.sqrt(author.h_index || 1))),
      '#4FC3F7'
    )
    mesh.position.copy(position)
    mesh.userData = {
      type: 'core',
      name: author.name,
      hIndex: author.h_index,
      org: author.org_name || '未知机构',
      domain: author.domain,
      gravity: author.gravity_from_papers
    }
    coreGroup.add(mesh)
    interactivesRef.current.push(mesh)
  })
  scene.add(coreGroup)

  const coopGroup = new THREE.Group()
  const coopAuthors = (data.coop_authors || []).slice(0, 220)
  coopAuthors.forEach((author) => {
    const parent = nodePositions.get(author.core_author_id)
    if (!parent) return
    const angle = Math.random() * Math.PI * 2
    const radius = 25 + Math.random() * 15
    const position = parent.clone().add(
      new THREE.Vector3(
        Math.cos(angle) * radius,
        (Math.random() - 0.5) * 15,
        Math.sin(angle) * radius
      )
    )
    nodePositions.set(author.author_id, position)
    const mesh = createSphere(2.4, '#80CBC4', 0.7)
    mesh.position.copy(position)
    mesh.userData = {
      type: 'coop',
      name: author.name || '未知作者',
      coop: author.coop_count,
      avgCitation: author.avg_citations
    }
    coopGroup.add(mesh)
    interactivesRef.current.push(mesh)

    const label = createTextSprite([author.name || '合作作者'], '#E3F2FD')
    label.visible = showLabels
    labelRefs.current.push(label)
    label.position.copy(position.clone().add(new THREE.Vector3(0, 6, 0)))
    coopGroup.add(label)
  })
  scene.add(coopGroup)

  const connectionGroup = new THREE.Group()
  centerPapers.forEach((paper) => {
    (paper.core_author_ids || []).forEach((authorId) => {
      const start = nodePositions.get(paper.paper_id)
      const end = nodePositions.get(authorId)
      if (!start || !end) return
      connectionGroup.add(createLink(start, end, '#90CAF9'))
    })
  })

  coopAuthors.forEach((author) => {
    const start = nodePositions.get(author.core_author_id)
    const end = nodePositions.get(author.author_id)
    if (!start || !end) return
    connectionGroup.add(createLink(start, end, '#4DB6AC', 0.45))
  })

  scene.add(connectionGroup)
}

const createSphere = (radius, color, opacity = 1) => {
  const geometry = new THREE.SphereGeometry(radius, 24, 24)
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.2,
    transparent: opacity < 1,
    opacity
  })
  return new THREE.Mesh(geometry, material)
}

const createLink = (start, end, color, opacity = 0.6) => {
  const curve = new THREE.CatmullRomCurve3([
    start,
    start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 12, 0)),
    end
  ])
  const points = curve.getPoints(20)
  const geometry = new THREE.BufferGeometry().setFromPoints(points)
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity })
  return new THREE.Line(geometry, material)
}

const createTextSprite = (lines = [], color = '#FFFFFF') => {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = 1

  drawRoundedRect(ctx, 32, 64, canvas.width - 64, canvas.height - 128, 30, 'rgba(5,12,28,0.72)')
  ctx.strokeStyle = 'rgba(135,206,250,0.6)'
  ctx.lineWidth = 4
  ctx.stroke()

  ctx.fillStyle = color
  ctx.font = 'bold 60px "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'

  const textYStart = 135
  lines.slice(0, 2).forEach((line, index) => {
    ctx.globalAlpha = index === 0 ? 1 : 0.85
    ctx.fillText(line, canvas.width / 2, textYStart + index * 70)
  })

  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true })
  const sprite = new THREE.Sprite(material)
  sprite.scale.set(30, 15, 1)
  return sprite
}

const drawRoundedRect = (ctx, x, y, width, height, radius, fill) => {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + width - radius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
  ctx.lineTo(x + width, y + height - radius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  ctx.lineTo(x + radius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

const buildTooltip = (data) => {
  if (!data) return ''
  if (data.type === 'paper') {
    return `<strong>${data.title}</strong><br/>引用量：${data.n_citation || 0}<br/>年份：${data.year || '未知'}<br/>类型：${data.venue_type}`
  }
  if (data.type === 'core') {
    return `<strong>${data.name || '未知作者'}</strong><br/>h-index：${data.hIndex || 0}<br/>机构：${data.org}<br/>领域：${data.domain}<br/>引力：${(data.gravity || 0).toFixed(1)}`
  }
  if (data.type === 'coop') {
    return `<strong>${data.name || '合作作者'}</strong><br/>合作次数：${data.coop || 0}<br/>平均引用：${(data.avgCitation || 0).toFixed(1)}`
  }
  return ''
}

const truncateText = (text = '', maxLength = 20) => {
  if (!text) return '—'
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text
}

export default Galaxy3D


