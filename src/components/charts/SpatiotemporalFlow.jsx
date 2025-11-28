import React, { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { getStage11SpatiotemporalData, getOrgsGeocoded } from '../../services/dataService'
import './Chart.css'

const MAX_FLOW = 200
const TALENT_STYLE = { color: '#26C6DA', weight: 1.6, opacity: 0.9 }
const TALENT_GLOW = { color: '#26C6DA', weight: 3.2, opacity: 0.15 }
const CITATION_STYLE = { color: '#FFB74D', weight: 1.2, opacity: 0.8, dashArray: '6 6' }

const SpatiotemporalFlow = ({ isActive }) => {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const flowLayerRef = useRef({ talent: [], citation: [], arrows: [], pulses: [], orgMarkers: [] })
  const [stageData, setStageData] = useState(null)
  const [orgMap, setOrgMap] = useState({})
  const [selectedPeriod, setSelectedPeriod] = useState(null)
  const [periodIndex, setPeriodIndex] = useState(0)
  const [flowMode, setFlowMode] = useState('both')
  const [activeStat, setActiveStat] = useState('talent')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return

    mapInstance.current = L.map(mapRef.current, {
      center: [22, 15],
      zoom: 2,
      minZoom: 2,
      maxZoom: 6,
      zoomControl: true,
      attributionControl: true
    })

    try {
      L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
        subdomains: ['1', '2', '3', '4'],
        attribution: '© 高德地图',
        maxZoom: 18
      }).addTo(mapInstance.current)
    } catch (error) {
      console.warn('SpatiotemporalFlow: 高德地图加载失败', error)
      if (mapRef.current) {
        mapRef.current.style.backgroundColor = 'rgba(6, 18, 35, 0.95)'
      }
    }

    const handleResize = () => {
      if (mapInstance.current) setTimeout(() => mapInstance.current.invalidateSize(), 100)
    }
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
    }
  }, [])

  useEffect(() => {
    const loadOrgs = async () => {
      const orgs = await getOrgsGeocoded()
      const nextMap = {}
      if (Array.isArray(orgs)) {
        orgs.forEach((org) => {
          if (!org.org_id) return
          const lat = typeof org.latitude === 'number' ? org.latitude : typeof org.lat === 'number' ? org.lat : Number(org.latitude || org.lat)
          const lng = typeof org.longitude === 'number' ? org.longitude : typeof org.lng === 'number' ? org.lng : Number(org.longitude || org.lng)
          nextMap[org.org_id] = {
            name: org.org_name || org.name || org.org_id,
            lat: Number.isFinite(lat) ? lat : null,
            lng: Number.isFinite(lng) ? lng : null
          }
        })
      }
      setOrgMap(nextMap)
    }
    loadOrgs()
  }, [])

  useEffect(() => {
    let mounted = true
    const load = async () => {
      setLoading(true)
      const data = await getStage11SpatiotemporalData()
      if (!mounted) return
      setStageData(data)
      const firstPeriod = data?.time_periods?.[0] || null
      setSelectedPeriod(firstPeriod)
      setPeriodIndex(0)
      setLoading(false)
    }
    load()
    return () => {
      mounted = false
    }
  }, [isActive])

  const periodOptions = stageData?.time_periods || []

  useEffect(() => {
    if (!periodOptions.length) return
    const clampedIndex = Math.min(periodIndex, periodOptions.length - 1)
    setSelectedPeriod(periodOptions[clampedIndex])
  }, [periodIndex, periodOptions])

  const periodStats = useMemo(() => {
    if (!stageData || !selectedPeriod) return null
    return stageData.stats_by_period?.[selectedPeriod] || null
  }, [stageData, selectedPeriod])

  useEffect(() => {
    if (!mapInstance.current || !stageData || !selectedPeriod) return
    clearFlowLayers()

    const talentFlows = (stageData.talent_flows_by_period?.[selectedPeriod] || []).slice(0, MAX_FLOW)
    const citationFlows = (stageData.citation_flows_by_period?.[selectedPeriod] || []).slice(0, MAX_FLOW)

    const nextLayers = { talent: [], citation: [], arrows: [], pulses: [], orgMarkers: [] }
    const activeOrgIds = new Set()

    if (flowMode === 'both' || flowMode === 'talent') {
      talentFlows
        .filter((flow) => hasValidCoords(flow.from_lat, flow.from_lng, flow.to_lat, flow.to_lng))
        .forEach((flow) => {
          const fromCoords = getCoords(flow.from_org_id, flow.from_lat, flow.from_lng, orgMap)
          const toCoords = getCoords(flow.to_org_id, flow.to_lat, flow.to_lng, orgMap)
          if (!fromCoords || !toCoords) return
          if (flow.from_org_id) activeOrgIds.add(flow.from_org_id)
          if (flow.to_org_id) activeOrgIds.add(flow.to_org_id)
          const arcPoints = buildCurve(fromCoords, toCoords)
          const baseLayer = L.polyline(arcPoints, TALENT_STYLE)
          const glowLayer = L.polyline(arcPoints, TALENT_GLOW)
          const tooltipHtml = `<div style="font-size:11px;">
            人才流动 ${flow.year}<br/>
            ${resolveOrgName(flow.from_org_id, orgMap)} → ${resolveOrgName(flow.to_org_id, orgMap)}
          </div>`
          baseLayer.bindTooltip(tooltipHtml)
          glowLayer.bindTooltip(tooltipHtml)
          glowLayer.addTo(mapInstance.current)
          baseLayer.addTo(mapInstance.current)
          nextLayers.talent.push(glowLayer, baseLayer)

          const arrow = createArrowHead(arcPoints, TALENT_STYLE.color)
          if (arrow) {
            arrow.addTo(mapInstance.current)
            nextLayers.arrows.push(arrow)
          }
          const pulse = createAnimatedPulse(arcPoints, TALENT_STYLE.color)
          if (pulse) {
            pulse.marker.addTo(mapInstance.current)
            nextLayers.pulses.push(pulse)
          }
        })
    }

    if (flowMode === 'both' || flowMode === 'citation') {
      citationFlows
        .filter((flow) => hasValidCoords(flow.source_lat, flow.source_lng, flow.target_lat, flow.target_lng))
        .forEach((flow) => {
          const fromCoords = getCoords(flow.source_org_id, flow.source_lat, flow.source_lng, orgMap)
          const toCoords = getCoords(flow.target_org_id, flow.target_lat, flow.target_lng, orgMap)
          if (!fromCoords || !toCoords) return
          if (flow.source_org_id) activeOrgIds.add(flow.source_org_id)
          if (flow.target_org_id) activeOrgIds.add(flow.target_org_id)
          const arcPoints = buildCurve(fromCoords, toCoords, 0.15)
          const originLabel = flow.source_org_id ? resolveOrgName(flow.source_org_id, orgMap) : (flow.source_paper_id || '源论文')
          const targetLabel = flow.target_org_id ? resolveOrgName(flow.target_org_id, orgMap) : (flow.target_paper_id || '目标论文')
          const layer = L.polyline(arcPoints, CITATION_STYLE).bindTooltip(
            `<div style="font-size:11px;">
              引用传播 ${flow.citing_year}<br/>
              ${originLabel}<br/>
              → ${targetLabel}
            </div>`
          )
          layer.addTo(mapInstance.current)
          nextLayers.citation.push(layer)

          const arrow = createArrowHead(arcPoints, CITATION_STYLE.color)
          if (arrow) {
            arrow.addTo(mapInstance.current)
            nextLayers.arrows.push(arrow)
          }
          const pulse = createAnimatedPulse(arcPoints, CITATION_STYLE.color, 2600)
          if (pulse) {
            pulse.marker.addTo(mapInstance.current)
            nextLayers.pulses.push(pulse)
          }
        })

    activeOrgIds.forEach((orgId) => {
      const org = orgMap[orgId]
      if (!org || !hasValidNumber(org.lat) || !hasValidNumber(org.lng)) return
      const marker = L.circleMarker([org.lat, org.lng], {
        radius: 4,
        color: '#B3E5FC',
        weight: 1,
        fillColor: '#29B6F6',
        fillOpacity: 0.9
      }).bindTooltip(
        `<div style="font-size:11px;">
          ${org.name || orgId}<br/>
          Lat: ${org.lat.toFixed(3)} / Lng: ${org.lng.toFixed(3)}
        </div>`
      )
      marker.addTo(mapInstance.current)
      nextLayers.orgMarkers.push(marker)
    })
    }

    flowLayerRef.current = nextLayers
  }, [stageData, selectedPeriod, flowMode, orgMap])

  const hasValidCoords = (...coords) => coords.every((v) => typeof v === 'number' && !Number.isNaN(v))

  const clearFlowLayers = () => {
    const { talent, citation, arrows, pulses, orgMarkers } = flowLayerRef.current
    talent.forEach((layer) => layer.remove())
    citation.forEach((layer) => layer.remove())
    arrows.forEach((arrow) => arrow.remove())
    pulses.forEach((pulse) => {
      pulse.marker.remove()
      clearInterval(pulse.timer)
    })
    orgMarkers.forEach((marker) => marker.remove())
    flowLayerRef.current = { talent: [], citation: [], arrows: [], pulses: [], orgMarkers: [] }
  }

  const renderStats = () => {
    if (!periodStats) return null
    const metrics = [
      { key: 'talent', label: '人才流动事件', value: formatNumber(periodStats.talent_flow_count) },
      { key: 'citation', label: '引用传播事件', value: formatNumber(periodStats.citation_flow_count) },
      { key: 'cross', label: '跨领域流动占比', value: `${(periodStats.cross_domain_ratio * 100).toFixed(1)}%` }
    ]

    return (
      <div className="chart-stats-panel">
        {metrics.map((item) => (
          <button
            key={item.key}
            className={`metric-card ${activeStat === item.key ? 'active' : ''}`}
            onClick={() => setActiveStat(item.key)}
          >
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="chart-container">
      {loading && <div className="chart-loading">加载时空流动数据...</div>}
      <div className="chart-controls" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="chart-slider">
          <span style={{ color: '#87CEEB', fontSize: '12px' }}>时间窗口：</span>
          <input
            type="range"
            min="0"
            max={Math.max(periodOptions.length - 1, 0)}
            value={periodIndex}
            onChange={(e) => setPeriodIndex(Number(e.target.value))}
          />
          <strong style={{ color: '#fff', fontSize: '13px' }}>
            {selectedPeriod || '--'}
          </strong>
        </div>
        <div className="chart-pill-switch">
          <button
            className={flowMode === 'both' ? 'active' : ''}
            onClick={() => setFlowMode('both')}
          >
            全部
          </button>
          <button
            className={flowMode === 'talent' ? 'active' : ''}
            onClick={() => setFlowMode('talent')}
          >
            仅人才流
          </button>
          <button
            className={flowMode === 'citation' ? 'active' : ''}
            onClick={() => setFlowMode('citation')}
          >
            仅引用流
          </button>
        </div>
      </div>
      {renderStats()}
      <div
        ref={mapRef}
        style={{
          width: '100%',
          height: isActive ? '620px' : '320px',
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid rgba(255,255,255,0.08)'
        }}
      />
    </div>
  )
}

const buildCurve = (start, end, offsetFactor = 0.25) => {
  const [startLat, startLng] = start
  const [endLat, endLng] = end
  const latMid = (startLat + endLat) / 2
  const lngMid = (startLng + endLng) / 2
  const offset = Math.max(Math.abs(startLat - endLat), Math.abs(startLng - endLng)) * offsetFactor
  const control = [latMid + offset, lngMid - offset]
  const points = []
  const steps = 30
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const lat = quadraticBezier(startLat, control[0], endLat, t)
    const lng = quadraticBezier(startLng, control[1], endLng, t)
    points.push([lat, lng])
  }
  return points
}

const quadraticBezier = (p0, p1, p2, t) => {
  const oneMinusT = 1 - t
  return oneMinusT * oneMinusT * p0 + 2 * oneMinusT * t * p1 + t * t * p2
}

const createArrowHead = (points, color) => {
  if (!points || points.length < 2) return null
  const tip = points[points.length - 1]
  const prev = points[points.length - 2]
  if (!tip || !prev) return null
  const angle = Math.atan2(tip[0] - prev[0], tip[1] - prev[1])
  const distance = Math.sqrt((tip[0] - prev[0]) ** 2 + (tip[1] - prev[1]) ** 2)
  const size = Math.min(0.6, Math.max(0.15, distance * 4))
  const left = [
    tip[0] - size * Math.cos(angle - Math.PI / 7),
    tip[1] - size * Math.sin(angle - Math.PI / 7)
  ]
  const right = [
    tip[0] - size * Math.cos(angle + Math.PI / 7),
    tip[1] - size * Math.sin(angle + Math.PI / 7)
  ]
  return L.polygon([tip, left, right], {
    color,
    weight: 0,
    fillColor: color,
    fillOpacity: 0.85
  })
}

const createAnimatedPulse = (points, color, duration = 3200) => {
  if (!points || points.length < 2) return null
  const marker = L.circleMarker(points[0], {
    radius: 3,
    color,
    weight: 0,
    fillColor: color,
    fillOpacity: 1
  })
  let idx = 0
  const step = Math.max(1, Math.floor(points.length / 80))
  const interval = duration / (points.length / step)
  const timer = setInterval(() => {
    idx = (idx + step) % points.length
    marker.setLatLng(points[idx])
  }, Math.max(16, interval))
  return { marker, timer }
}

const resolveOrgName = (orgId, orgMap) => {
  if (!orgId) return '未知机构'
  if (orgMap[orgId]?.name) return orgMap[orgId].name
  if (orgId.startsWith('name::')) {
    const clean = orgId.replace('name::', '')
    return decodeURIComponent(clean).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  }
  return orgId
}

const getCoords = (orgId, fallbackLat, fallbackLng, orgMap) => {
  const lat = orgMap[orgId]?.lat ?? fallbackLat
  const lng = orgMap[orgId]?.lng ?? fallbackLng
  if (!hasValidNumber(lat) || !hasValidNumber(lng)) return null
  return [lat, lng]
}

const hasValidNumber = (value) => typeof value === 'number' && Number.isFinite(value)

const formatNumber = (num) => {
  if (num == null) return '--'
  if (num > 1000) return `${(num / 1000).toFixed(1)}k`
  return num.toLocaleString()
}

export default SpatiotemporalFlow
