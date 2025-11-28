import React, { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// 修复Leaflet默认图标路径问题
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

const OrgGlobeLeaflet = ({ data = [], highlightedOrgId, onOrgSelect, isActive, viewMode = 'paper', onViewModeChange }) => {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const markersRef = useRef([])
  const tileLayerRef = useRef(null)
  const [currentViewMode, setCurrentViewMode] = useState(viewMode)

  // 初始化地图（只执行一次）
  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return

    // 创建地图实例
    mapInstance.current = L.map(mapRef.current, {
      center: [30, 120], // 默认中心点（中国中部）
      zoom: 2,
      zoomControl: true,
      attributionControl: true
    })

    // 使用国内可访问的地图服务 - 高德地图（无需key）
    try {
      tileLayerRef.current = L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
        subdomains: ['1', '2', '3', '4'],
        attribution: '© 高德地图',
        maxZoom: 18
      }).addTo(mapInstance.current)
    } catch (error) {
      console.warn('OrgGlobeLeaflet: 高德地图加载失败，使用深色背景', error)
      // 如果地图服务加载失败，使用深色背景
      if (mapRef.current) {
        mapRef.current.style.backgroundColor = 'rgba(6, 18, 35, 0.95)'
      }
    }

    // 处理窗口大小变化
    const handleResize = () => {
      if (mapInstance.current) {
        setTimeout(() => {
          mapInstance.current.invalidateSize()
        }, 100)
      }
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

  // 存储标记映射，用于高亮更新
  const markerMapRef = useRef(new Map())

  // 更新标记（当数据或viewMode变化时）
  useEffect(() => {
    if (!mapInstance.current || !data || data.length === 0) return

    console.log('OrgGlobeLeaflet: 更新标记', {
      dataLength: data.length,
      viewMode: currentViewMode,
      sampleData: data.slice(0, 3).map(d => ({
        id: d.idKey || d.org_id_or_name,
        hasLat: d.latitude !== undefined && d.latitude !== null,
        hasLon: d.longitude !== undefined && d.longitude !== null,
        lat: d.latitude,
        lon: d.longitude,
        latType: typeof d.latitude,
        lonType: typeof d.longitude
      }))
    })

    // 清除旧的标记
    markersRef.current.forEach(marker => {
      if (mapInstance.current) {
        mapInstance.current.removeLayer(marker)
      }
    })
    markersRef.current = []
    markerMapRef.current.clear()

    // 过滤有效数据
    const validData = data.filter(org => {
      const lat = typeof org.latitude === 'number' ? org.latitude : parseFloat(org.latitude)
      const lon = typeof org.longitude === 'number' ? org.longitude : parseFloat(org.longitude)
      return !isNaN(lat) && !isNaN(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180
    })

    if (validData.length === 0) {
      console.warn('OrgGlobeLeaflet: 没有有效的地理数据', {
        totalData: data.length,
        sample: data.slice(0, 3)
      })
      return
    }

    // 计算大小范围
    const sizeValues = validData.map(org => {
      const sizeValue = currentViewMode === 'paper' 
        ? org.paper_count_est || 0
        : org.citation_sum_est || 0
      return sizeValue
    })
    const maxSize = Math.max(...sizeValues, 1)
    const minSize = Math.min(...sizeValues.filter(v => v > 0), 1)

    // 添加标记
    validData.forEach(org => {
      const lat = typeof org.latitude === 'number' ? org.latitude : parseFloat(org.latitude)
      const lon = typeof org.longitude === 'number' ? org.longitude : parseFloat(org.longitude)

      const sizeValue = currentViewMode === 'paper' 
        ? org.paper_count_est || 0
        : org.citation_sum_est || 0
      
      // 归一化大小 (12-50像素)
      const normalizedSize = sizeValue > 0 && maxSize > 0
        ? ((sizeValue - minSize) / (maxSize - minSize)) * 38 + 12
        : 12

      // 创建圆形标记
      const isHighlighted = org.idKey === highlightedOrgId
      const circle = L.circleMarker([lat, lon], {
        radius: normalizedSize,
        fillColor: org.continentColor || '#F18F01',
        color: org.topDomainColor || '#FFFFFF',
        weight: isHighlighted ? 3 : 2,
        opacity: isHighlighted ? 1 : 0.9,
        fillOpacity: isHighlighted ? 1 : 0.8
      })

      // 添加弹窗（点击时显示）
      circle.bindPopup(`
        <div style="font-size: 12px; line-height: 1.6;">
          <strong style="color: #2E86AB; font-size: 13px;">${org.displayName || org.org_name || org.org_id_or_name}</strong><br/>
          <span style="color: #666;">论文数: <strong>${((org.paper_count_est || 0) / 10000).toFixed(1)}万</strong></span><br/>
          <span style="color: #666;">被引数: <strong>${((org.citation_sum_est || 0) / 10000).toFixed(1)}万</strong></span>
        </div>
      `)

      // 添加鼠标悬停提示（tooltip）
      circle.bindTooltip(`
        <div style="font-size: 11px; line-height: 1.5; text-align: center;">
          <strong>${org.displayName || org.org_name || org.org_id_or_name}</strong><br/>
          论文: ${((org.paper_count_est || 0) / 10000).toFixed(1)}万 | 引用: ${((org.citation_sum_est || 0) / 10000).toFixed(1)}万
        </div>
      `, {
        permanent: false,
        direction: 'top',
        offset: [0, -10],
        className: 'org-tooltip'
      })

      // 添加点击事件
      circle.on('click', () => {
        if (onOrgSelect) {
          onOrgSelect(org.idKey || org.org_id_or_name)
        }
      })

      circle.addTo(mapInstance.current)
      markersRef.current.push(circle)
      markerMapRef.current.set(org.idKey || org.org_id_or_name, circle)
    })

    // 调整地图视图以适应所有标记（仅在数据首次加载时）
    if (markersRef.current.length > 0) {
      // 检查是否是首次加载（地图还没有设置过bounds）
      const currentZoom = mapInstance.current.getZoom()
      const currentCenter = mapInstance.current.getCenter()
      
      // 如果地图还没有初始化视图（zoom为默认值），才调整视图
      if (currentZoom <= 2 || !currentCenter || (currentCenter.lat === 30 && currentCenter.lng === 120)) {
        // 首次加载，调整视图
        const group = new L.featureGroup(markersRef.current)
        mapInstance.current.fitBounds(group.getBounds().pad(0.1))
      }
      // 如果只是highlightedOrgId变化，不调用fitBounds，保持当前缩放
      
      console.log('OrgGlobeLeaflet: 成功添加标记', {
        markerCount: markersRef.current.length,
        validDataCount: validData.length,
        currentZoom: mapInstance.current.getZoom()
      })
    } else {
      console.warn('OrgGlobeLeaflet: 没有添加任何标记')
    }
  }, [data, currentViewMode]) // 移除highlightedOrgId和onOrgSelect依赖，避免高亮时重新渲染

  // 单独处理高亮更新（不重新渲染所有标记，保持地图缩放）
  useEffect(() => {
    if (!mapInstance.current) return

    // 更新所有标记的高亮状态，但不调整地图视图
    markerMapRef.current.forEach((marker, orgId) => {
      const isHighlighted = orgId === highlightedOrgId
      marker.setStyle({
        weight: isHighlighted ? 3 : 2,
        opacity: isHighlighted ? 1 : 0.9,
        fillOpacity: isHighlighted ? 1 : 0.8
      })
    })
  }, [highlightedOrgId]) // 只依赖highlightedOrgId，不重新渲染标记

  // 监听外部viewMode变化
  useEffect(() => {
    if (viewMode !== currentViewMode) {
      setCurrentViewMode(viewMode)
    }
  }, [viewMode])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* 视图切换按钮 */}
      {isActive && (
        <div style={{
          position: 'absolute',
          top: 10,
          right: 10,
          zIndex: 1000,
          display: 'flex',
          gap: '8px',
          flexDirection: 'column'
        }}>
          <button
            onClick={() => {
              setCurrentViewMode('paper')
              if (onViewModeChange) onViewModeChange('paper')
            }}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: '4px',
              background: currentViewMode === 'paper' ? '#2E86AB' : 'rgba(46, 134, 171, 0.3)',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px',
              whiteSpace: 'nowrap'
            }}
          >
            论文数
          </button>
          <button
            onClick={() => {
              setCurrentViewMode('citation')
              if (onViewModeChange) onViewModeChange('citation')
            }}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: '4px',
              background: currentViewMode === 'citation' ? '#2E86AB' : 'rgba(46, 134, 171, 0.3)',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px',
              whiteSpace: 'nowrap'
            }}
          >
            被引数
          </button>
        </div>
      )}
      <div
        ref={mapRef}
        style={{
          width: '100%',
          height: isActive ? '500px' : '200px',
          minHeight: isActive ? '500px' : '200px',
          borderRadius: '8px',
          overflow: 'hidden',
          backgroundColor: 'rgba(6, 18, 35, 0.95)' // 深色背景作为fallback
        }}
      />
    </div>
  )
}

export default OrgGlobeLeaflet
